/**
 * Canonical authored-model manifest, shared by the runtime preloader and the
 * Blender export/verification scripts. File names intentionally retain legacy
 * contracts such as `dairy-*`.
 */
export const GLB_MODEL_BASE_NAMES = [
  'coop-l1',
  'coop-l2',
  'coop-l3',
  'barn-l1',
  'barn-l2',
  'barn-l3',
  'datacenter-l1',
  'datacenter-l2',
  'datacenter-l3',
  'datacenter-l4',
  'datacenter-l5',
  'silo-l1',
  'silo-l2',
  'silo-l3',
  'dairy-l1',
  'dairy-l2',
  'dairy-l3',
  'bakery',
  'stand',
  'trash',
  'worker',
  'employee-l1',
  'employee-l2',
  'employee-l3',
  'employee-l4',
  'employee-l5',
  'customer-l1',
  'customer-l2',
  'customer-l3',
  'customer-l4',
  'weasel',
  'cow',
  'wheat',
  'harvester',
] as const;

/** Every authored GLB served from `/assets/egg-tower/models/`. */
export const GLB_MODEL_NAMES: readonly string[] = GLB_MODEL_BASE_NAMES.map(
  (name) => `${name}.glb`,
);
