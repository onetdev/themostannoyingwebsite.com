import { type CorridorActor, resolveCorridorQueue } from './corridor-queue';

const actor = (position: number, desired: number): CorridorActor => ({
  position,
  desired,
});

describe('corridor queue', () => {
  it('handles empty and single-actor corridors', () => {
    expect(resolveCorridorQueue([], { direction: 1, minGap: 1 })).toEqual({
      positions: [],
      exited: [],
    });
    const single = resolveCorridorQueue([actor(2, 3)], {
      direction: 1,
      minGap: 1,
    });
    expect(single.positions).toEqual([3]);
    expect(single.exited).toEqual([]);
  });

  it('keeps actors in order without overtaking and clamps followers behind leaders', () => {
    // Eastbound: actor 1 is ahead of actor 0 and stopped at 5; actor 0 would
    // walk straight through it to 5.5.
    const resolved = resolveCorridorQueue([actor(2, 5.5), actor(5, 5)], {
      direction: 1,
      minGap: 1,
    });
    expect(resolved.positions).toEqual([4, 5]);
  });

  it('walks westbound followers behind their leader with the same rules', () => {
    // Westbound (-X): the smaller X is further along the corridor, so the
    // actor at 5 is the leader and the actor at 7 trails behind it.
    const resolved = resolveCorridorQueue([actor(5, 3.5), actor(7, 4)], {
      direction: -1,
      minGap: 1,
    });
    expect(resolved.positions[0]).toBeCloseTo(3.5, 6);
    // Follower wanted 4 but must stay at least 1 behind leader at 3.5.
    expect(resolved.positions[1]).toBeCloseTo(4.5, 6);
  });

  it('cascades a leader backing up through every trailing actor', () => {
    // Eastbound leader at 4 reverses to 3. Followers were parked bumper to
    // bumper at 3, 2, 1 (gap 1). All must move back together by 1.
    const resolved = resolveCorridorQueue(
      [actor(4, 3), actor(3, 3), actor(2, 2), actor(1, 1)],
      { direction: 1, minGap: 1 },
    );
    expect(resolved.positions).toEqual([3, 2, 1, 0]);
  });

  it('leaves spaced followers waiting when the leader reverses without contact', () => {
    const resolved = resolveCorridorQueue([actor(4, 3), actor(1, 1)], {
      direction: 1,
      minGap: 1,
    });
    expect(resolved.positions).toEqual([3, 1]);
  });

  it('blocks entry into a closed stop region but lets actors inside walk out', () => {
    const stopRegions = [{ from: 0, to: 2, closed: true }];
    // Eastbound walker approaching from -1 would reach 0.5: held at entry 0.
    const approaching = resolveCorridorQueue([actor(-1, 0.5)], {
      direction: 1,
      minGap: 0.5,
      stopRegions,
    });
    expect(approaching.positions).toEqual([0]);

    // Eastbound actor already on the strip keeps walking east out of it.
    const inside = resolveCorridorQueue([actor(0.5, 1.5)], {
      direction: 1,
      minGap: 0.5,
      stopRegions,
    });
    expect(inside.positions).toEqual([1.5]);

    // Once the gate opens, the approaching walker crosses.
    const open = resolveCorridorQueue([actor(-1, 0.5)], {
      direction: 1,
      minGap: 0.5,
      stopRegions: [{ from: 0, to: 2, closed: false }],
    });
    expect(open.positions).toEqual([0.5]);
  });

  it('clamps westbound entry at the region upper edge', () => {
    const stopRegions = [{ from: -5, to: -3, closed: true }];
    const approaching = resolveCorridorQueue([actor(-2, -4)], {
      direction: -1,
      minGap: 0.5,
      stopRegions,
    });
    expect(approaching.positions).toEqual([-3]);
    const inside = resolveCorridorQueue([actor(-3.5, -4.5)], {
      direction: -1,
      minGap: 0.5,
      stopRegions,
    });
    expect(inside.positions).toEqual([-4.5]);
  });

  it('holds approaching actors at the configured entry margin', () => {
    const stopRegions = [{ from: 0, to: 2, closed: true, entryMargin: 0.55 }];
    const approaching = resolveCorridorQueue([actor(-0.2, 0.04)], {
      direction: 1,
      minGap: 0.55,
      stopRegions,
    });
    expect(approaching.positions).toEqual([-0.55]);
    // Actors already on the strip are exempt and keep walking out.
    const inside = resolveCorridorQueue([actor(0.1, 0.34)], {
      direction: 1,
      minGap: 0.55,
      stopRegions,
    });
    expect(inside.positions).toEqual([0.34]);
  });

  it('reports actors pushed or driven past the corridor bounds', () => {
    // Eastbound: the actor at 11 leads; it drives past max (12 > 11).
    const resolved = resolveCorridorQueue([actor(10, 11), actor(11, 12)], {
      direction: 1,
      minGap: 1,
      min: 0,
      max: 11,
    });
    // Leader crosses max; follower lands at 11 (still inside the bound).
    expect(resolved.positions).toEqual([11, 12]);
    expect(resolved.exited).toEqual([1]);

    const backward = resolveCorridorQueue([actor(1, 0), actor(2, 2)], {
      direction: 1,
      minGap: 1,
      min: 1,
      max: 10,
    });
    // The actor at 1 backs to 0 (exited at min); the leader at 2 stays put.
    expect(backward.exited).toEqual([0]);
    expect(backward.positions).toEqual([0, 2]);
  });

  it('keeps tied positions stable by caller index order', () => {
    const resolved = resolveCorridorQueue([actor(2, 4), actor(2, 4)], {
      direction: 1,
      minGap: 1,
    });
    // On ties the earlier caller index is treated as the leader.
    expect(resolved.positions).toEqual([4, 3]);
  });
});
