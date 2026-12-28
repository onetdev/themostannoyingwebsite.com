import { buildingsConfig } from './buildings';
import { clockConfig } from './clock';
import { customersConfig } from './customers';
import { economyConfig } from './economy';
import { farmConfig } from './farm';
import { persistenceConfig } from './persistence';
import { productionConfig } from './production';
import { renderConfig } from './render';
import { simulationConfig } from './simulation';
import { truckConfig } from './truck';
import { uiConfig } from './ui';
import { weaselsConfig } from './weasels';
import { worldConfig } from './world';

export { buildingsConfig } from './buildings';
export { clockConfig } from './clock';
export { customersConfig } from './customers';
export { economyConfig } from './economy';
export { farmConfig } from './farm';
export { persistenceConfig } from './persistence';
export { productionConfig } from './production';
export { renderConfig } from './render';
export { simulationConfig } from './simulation';
export { truckConfig } from './truck';
export { uiConfig } from './ui';
export { weaselsConfig } from './weasels';
export { worldConfig } from './world';

/** Central tunables for Egg Tower, composed from the focused config modules. */
export const EGG_TOWER_CONFIG = {
  clock: clockConfig,
  economy: economyConfig,
  buildings: buildingsConfig,
  production: productionConfig,
  farm: farmConfig,
  customers: customersConfig,
  truck: truckConfig,
  weasels: weaselsConfig,
  simulation: simulationConfig,
  world: worldConfig,
  persistence: persistenceConfig,
  ui: uiConfig,
  render: renderConfig,
};
