/**
 * @jest-environment jsdom
 */
import {
  clampTreeZoom,
  TREE_MAX_ZOOM,
  TREE_MIN_ZOOM,
  useTreeViewStore,
} from './tree-view';

describe('tree view zoom store', () => {
  beforeEach(() => {
    useTreeViewStore.setState({ scale: null });
  });

  it('starts unset so the first open can fit the whole tree', () => {
    expect(useTreeViewStore.getState().scale).toBeNull();
  });

  it('clamps the zoom between the min and max scale', () => {
    const store = useTreeViewStore.getState();
    store.setScale(99);
    expect(useTreeViewStore.getState().scale).toBe(TREE_MAX_ZOOM);
    store.setScale(0);
    expect(useTreeViewStore.getState().scale).toBe(TREE_MIN_ZOOM);
    store.setScale(1.4);
    expect(useTreeViewStore.getState().scale).toBeCloseTo(1.4, 5);
    expect(clampTreeZoom(Number.NaN)).toBe(1);
  });
});
