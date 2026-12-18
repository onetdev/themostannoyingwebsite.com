export default {
  title: 'Egg Tower',
  description:
    'Run a wobbly farm: gather eggs, sell them to hungry customers, cook the rest and let automation take over.',
  game: {
    regionLabel: 'Egg Tower farm game',
    canvasLabel: 'Interactive 3D egg farm',
    loading: 'Waking up the chickens…',
    fallback: 'This game needs WebGL, but it could not start on this device.',
    controls:
      'Move with WASD or arrow keys, or tap the ground to walk there. Walk close to stations to act. Drop spare eggs on the queue stand to keep the line moving.',
    restart: 'Start over',
    resetConfirmTitle: 'Reset the farm?',
    resetConfirmDescription:
      'This clears your coins, upgrades and automation progress.',
  },
  hud: {
    coins: 'Coins',
    rawEggs: 'Raw',
    cookedEggs: 'Cooked',
    carrying: 'Carrying {count} / {capacity}',
    customer: 'Front customer wants {remaining} eggs',
    noCustomer: 'Next customer is on the way',
    queue: 'Queue {count} / {capacity}',
    stand: 'Stand {count} / {capacity}',
    starCustomer: 'Star customer',
  },
  stations: {
    coop: 'Coop',
    kitchen: 'Kitchen',
    market: 'Market',
    stand: 'Queue stand',
  },
  progress: {
    title: 'Farm progress',
    eggsLaid: 'Eggs laid',
    eggsCollected: 'Collected',
    eggsCooked: 'Cooked',
    eggsSold: 'Sold',
    customersServed: 'Customers served',
  },
  upgrades: {
    title: 'Farm upgrades',
    show: 'Show',
    hide: 'Hide',
    level: 'Level {level}',
    maxed: 'Maxed out',
    buyFor: 'Upgrade for {cost}',
    coop: {
      label: 'Coops',
      description: 'More chickens, faster laying and bigger nests.',
    },
    worker: {
      label: 'Worker',
      description: 'Faster boots and a bigger egg basket.',
    },
    market: {
      label: 'Market stall',
      description: 'Bigger orders, better prices and faster customers.',
    },
    kitchen: {
      label: 'Kitchen',
      description: 'Faster cooking and tastier cooked-egg prices.',
    },
    queue: {
      label: 'Queue',
      description:
        'Longer line, more patience, faster arrivals and a bigger stand.',
    },
  },
  automation: {
    title: 'Automation',
    locked: 'Locked',
    unlockFor: 'Unlock for {cost}',
    requirement: 'Need {current} / {target} {stat}',
    active: 'Running',
    autoCollector: {
      label: 'Auto collector',
      description: 'Gathers eggs from coops into the kitchen without a trip.',
    },
    autoCook: {
      label: 'Auto cook',
      description: 'Keeps the kitchen cooking even while you are away.',
    },
    marketRunner: {
      label: 'Market runner',
      description: 'Carries raw and cooked eggs to customers automatically.',
    },
  },
  announcements: {
    customerServed: 'Customer served for {coins} coins.',
    upgradeBought: '{name} upgraded to level {level}.',
    automationUnlocked: '{name} unlocked.',
    farmReset: 'Farm reset. Fresh eggs await.',
  },
};
