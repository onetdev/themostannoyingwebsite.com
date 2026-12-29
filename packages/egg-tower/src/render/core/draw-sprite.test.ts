import {
  drawFootprintLayer,
  drawPlotBillboardLabel,
  FOOTPRINT_PIXELS_PER_TILE,
  type LabelCanvas,
} from './draw-sprite';
import { SPRITE_POSITIONS, SPRITE_UVS } from './sprite-geometry';

interface RecordedCall {
  method: string;
  args: unknown[];
}

function recordingCanvas(width: number, height: number) {
  const calls: RecordedCall[] = [];
  const state: {
    fillStyle?: string;
    strokeStyle?: string;
    lineWidth?: number;
    globalAlpha?: number;
    dash?: number[];
    font?: string;
  } = {};
  const alphaStack: number[] = [];
  const record =
    (method: string) =>
    (...args: unknown[]) => {
      calls.push({ method, args });
      if (method === 'save') {
        alphaStack.push(state.globalAlpha ?? 1);
      } else if (method === 'restore') {
        state.globalAlpha = alphaStack.pop() ?? 1;
      } else if (method === 'setLineDash') {
        state.dash = args[0] as number[];
      }
    };
  const ctx = {
    get fillStyle() {
      return state.fillStyle;
    },
    set fillStyle(value) {
      state.fillStyle = value;
      calls.push({ method: 'fillStyle', args: [value] });
    },
    get strokeStyle() {
      return state.strokeStyle;
    },
    set strokeStyle(value) {
      state.strokeStyle = value;
      calls.push({ method: 'strokeStyle', args: [value] });
    },
    get lineWidth() {
      return state.lineWidth;
    },
    set lineWidth(value) {
      state.lineWidth = value;
      calls.push({ method: 'lineWidth', args: [value] });
    },
    get globalAlpha() {
      return state.globalAlpha;
    },
    set globalAlpha(value) {
      state.globalAlpha = value;
      calls.push({ method: 'globalAlpha', args: [value] });
    },
    get font() {
      return state.font ?? '';
    },
    set font(value) {
      state.font = value;
      calls.push({ method: 'font', args: [value] });
    },
    clearRect: record('clearRect'),
    save: record('save'),
    restore: record('restore'),
    beginPath: record('beginPath'),
    roundRect: record('roundRect'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillText: record('fillText'),
    strokeText: record('strokeText'),
    arc: record('arc'),
    translate: record('translate'),
    scale: record('scale'),
    setLineDash: record('setLineDash'),
    measureText(text: string) {
      // Proportional measure so fitText can shrink long labels.
      const font: string = state.font ?? '';
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 40);
      return { width: text.length * size * 0.5 };
    },
  };
  const canvas = {
    width,
    height,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
  return {
    label: { canvas, ctx } as unknown as LabelCanvas,
    calls,
    state,
  };
}

const SURFACE = { border: '#7a3a18', fill: 'rgba(158, 79, 37, 0.95)' };

describe('building plot footprint layer', () => {
  it('fills a rounded rect semi-opaquely and strokes a thin dashed border', () => {
    const width = 5 * FOOTPRINT_PIXELS_PER_TILE;
    const height = 4 * FOOTPRINT_PIXELS_PER_TILE;
    const { label, calls, state } = recordingCanvas(width, height);
    drawFootprintLayer(label, { surface: SURFACE });

    const roundRect = calls.find((call) => call.method === 'roundRect');
    expect(roundRect).toBeDefined();
    // Rounded corners, but still a small radius relative to the footprint.
    expect(roundRect?.args[4]).toBeGreaterThan(14);
    expect(roundRect?.args[4]).toBeLessThan(width / 4);
    expect(state.fillStyle).toBe(SURFACE.fill);
    expect(state.strokeStyle).toBe(SURFACE.border);
    // Translucent placeholder fill and fainter dashed border.
    expect(
      calls.some(
        (call) => call.method === 'globalAlpha' && call.args[0] === 0.28,
      ),
    ).toBe(true);
    expect(
      calls.some(
        (call) => call.method === 'globalAlpha' && call.args[0] === 0.55,
      ),
    ).toBe(true);
    expect(state.globalAlpha).toBe(1);
    expect(state.lineWidth).toBe(5);
    const dash = calls.find((call) => call.method === 'setLineDash');
    expect(dash?.args[0]).toEqual([14, 10]);
    expect(calls.some((call) => call.method === 'fill')).toBe(true);
    expect(calls.some((call) => call.method === 'stroke')).toBe(true);
    expect(state.dash).toEqual([]);
  });

  it('raises fill and border opacity while the worker dwells and funds the plot', () => {
    const width = 5 * FOOTPRINT_PIXELS_PER_TILE;
    const height = 4 * FOOTPRINT_PIXELS_PER_TILE;
    const { label, calls } = recordingCanvas(width, height);
    drawFootprintLayer(label, { surface: SURFACE, engaged: true });
    expect(
      calls.some(
        (call) => call.method === 'globalAlpha' && call.args[0] === 0.55,
      ),
    ).toBe(true);
    expect(
      calls.some(
        (call) => call.method === 'globalAlpha' && call.args[0] === 0.95,
      ),
    ).toBe(true);
  });
});

describe('building plot billboard label', () => {
  beforeEach(() => {
    class FakePath2D {
      constructor(public readonly path: string) {}
    }
    (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;
  });

  it('centres the whole stack on the canvas and includes a progress strip', () => {
    const { label, calls } = recordingCanvas(512, 512);
    drawPlotBillboardLabel(label, {
      title: 'Bakery',
      cost: '$180',
      icon: {
        icon: [512, 512, [], null, 'M0 0h512v512H0z'],
      } as never,
      surface: SURFACE,
      progress: 0.5,
      progressState: 'progress',
    });
    const texts = calls
      .filter(
        (call) =>
          call.method === 'fillText' && typeof call.args[0] === 'string',
      )
      .map((call) => call.args[0]);
    expect(texts).toContain('Bakery');
    expect(texts).toContain('$180');
    // Progress strip is drawn on the same canvas (track + half-width fill).
    const progressRects = calls.filter(
      (call) => call.method === 'roundRect' && Number(call.args[3]) === 22,
    );
    expect(progressRects).toHaveLength(2);
    expect(Number(progressRects[1]?.args[2])).toBeCloseTo(160, 5);
    // Icon badge + title + cost + progress strip are centred on 256.
    const iconArc = calls.find((call) => call.method === 'arc');
    const iconTop = Number(iconArc?.args[1]) - Number(iconArc?.args[2]);
    const stripTop = Number(progressRects[0]?.args[1]);
    const contentBottom = stripTop + 22;
    expect((iconTop + contentBottom) / 2).toBeCloseTo(256, 5);
    // Horizontal centre follows the canvas centre.
    const titleCall = calls.find(
      (call) => call.method === 'fillText' && call.args[0] === 'Bakery',
    );
    expect(Number(titleCall?.args[1])).toBe(256);
  });

  it('keeps the stack centred without the optional progress or locked rows', () => {
    const { label, calls } = recordingCanvas(512, 512);
    drawPlotBillboardLabel(label, {
      title: 'Bakery',
      cost: '$180',
      surface: SURFACE,
      progress: 0,
      progressState: 'idle',
    });
    expect(
      calls.filter(
        (call) => call.method === 'roundRect' && Number(call.args[2]) === 320,
      ),
    ).toHaveLength(0);
    const textYs = calls
      .filter((call) => call.method === 'fillText')
      .map((call) => Number(call.args[2]));
    // No icon, no note, no strip: title (base size 82) and cost (base size 94)
    // boxes are symmetric around 256.
    expect(((textYs[0] ?? 0) - 41 + (textYs[1] ?? 0) + 47) / 2).toBeCloseTo(
      256,
      5,
    );
  });

  it('hides the progress strip when idle and flashes the full state', () => {
    const full = recordingCanvas(512, 512);
    drawPlotBillboardLabel(full.label, {
      title: 'Bakery',
      cost: '$180',
      surface: SURFACE,
      progress: 1,
      progressState: 'full',
      flash: true,
    });
    expect(full.state.fillStyle).toBe('#e23a3a');
  });
});

describe('sprite geometry', () => {
  it('keeps UVs aligned with the quad corners so labels render upright', () => {
    const corners = [
      { position: [-0.5, -0.5], uv: [0, 0] },
      { position: [0.5, -0.5], uv: [1, 0] },
      { position: [0.5, 0.5], uv: [1, 1] },
      { position: [-0.5, 0.5], uv: [0, 1] },
    ];

    corners.forEach((corner, index) => {
      expect(SPRITE_POSITIONS[index * 3]).toBe(corner.position[0]);
      expect(SPRITE_POSITIONS[index * 3 + 1]).toBe(corner.position[1]);
      expect(SPRITE_UVS[index * 2]).toBe(corner.uv[0]);
      expect(SPRITE_UVS[index * 2 + 1]).toBe(corner.uv[1]);
    });
  });
});
