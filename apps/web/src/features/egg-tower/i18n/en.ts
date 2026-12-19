export default {
  title: 'Egg Tower',
  description:
    'Run a wobbly farm: gather eggs, sell them to hungry customers, cook the rest and pay off the barn loan.',
  game: {
    fallback: 'This game needs WebGL, but it could not start on this device.',
    controls:
      'Move with WASD or arrow keys, or tap the ground to walk there. Walk close to stations to act. Stop on a purchase pad or coop plot for 666 ms to fund its remaining amount; the longer you stay, the faster it fills. Pay off the loan to unlock the skyscraper.',
    mapHint:
      'Upgrades, new coops, per-coop hens and speed, hired help and the post-loan skyscraper are bought on the farm map: stop on a pad for 666 ms and your cash fills its remaining balance automatically, speeding up the longer you stand there.',
    restart: 'Start over',
    gameOverTitle: 'Game over',
    gameOverDescription:
      'The wallet stayed negative for three days in a row. Start over to try a fresh farm.',
    resetConfirmTitle: 'Reset the farm?',
    resetConfirmDescription:
      'This clears your wallet, loan progress, hens, upgrades and automation.',
  },
  hud: {
    coins: 'Cash',
    debt: 'Loan {remaining}',
    paid: 'Paid {paid} of {principal}',
    feed: 'Feed {cost}/day',
    payroll: 'Wages {cost}/day',
    unpaidFeed: 'Feed unpaid — hens are not laying',
    unpaidPayroll: 'Wages unpaid — staff is idle',
    negativeStreak: 'Negative balance days: {count} of 3',
    rawEggs: 'Raw',
    cookedEggs: 'Cooked',
    carrying: 'Carrying {count} / {capacity}',
    customer: 'Front customer wants {remaining} eggs',
    noCustomer: 'Next customer is on the way',
    queue: 'Queue {count} / {capacity}',
    stand: 'Stand {count} / {capacity}',
  },
  loan: {
    title: 'Barn + land loan',
    remaining: '{remaining} left',
    principal: '{principal} borrowed',
    garnish: 'Every sale sends {rate}% straight to the bank.',
    milestoneReached: 'Milestone reached: {name}',
    milestone: {
      coopYard: 'Coop yard',
      pond: 'Pond',
      barn: 'Barn',
      land: 'Land',
    },
    paidOff: 'Loan paid off — you keep 100% of sales.',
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
    saveProgress: 'Stand on the pad to save up {cost}',
    worker: {
      label: 'Worker',
      description: 'Faster boots and a bigger egg basket.',
    },
    market: {
      label: 'Sales stall',
      description: 'Bigger orders, better prices and faster customers.',
    },
    kitchen: {
      label: 'Barn kitchen',
      description: 'Faster cooking and tastier cooked-egg prices.',
    },
    queue: {
      label: 'Queue',
      description:
        'Longer line, more patience, faster arrivals and a bigger stand.',
    },
  },
  plots: {
    title: 'Coop plots',
    active: 'Coop {number}',
    locked: 'Locked plot {number}',
    hens: '{count} / {capacity} hens',
    quota: 'Quota {level}',
    storage: 'Storage {level}',
    eggs: '{count} / {capacity} eggs',
  },
  automation: {
    title: 'Hired help',
    locked: 'Locked',
    hireCost: 'Stand on the pad to hire for {cost}',
    requirement: 'Need {current} / {target} {stat}',
    active: 'Running',
    wage: '{wage}/day wage',
    autoCollector: {
      label: 'Egg picker',
      description: 'Gathers eggs from the coops and carries them to the barn.',
    },
    autoCook: {
      label: 'Cook',
      description: 'Stays at the barn window and cooks raw eggs into meals.',
    },
    marketRunner: {
      label: 'Stand carrier',
      description:
        'Hauls cooked and raw eggs from the barn to the sales stand.',
    },
  },
  skyscraper: {
    title: 'Skyscraper',
    level: 'Floor {level} / {max}',
    locked: 'Pay off the loan to start building the skyscraper.',
    saveProgress: 'Stand on the tower pad to save up {cost}',
    maxed: 'Topped out — all 5 stories built.',
  },
  announcements: {
    farmReset: 'Farm reset. Fresh eggs await.',
    cheatMotherload: 'Cheat activated: $50,000 added to your wallet.',
    cheatHesoyam: 'Cheat activated: $250,000 added to your wallet.',
    cheatIddqd: 'God mode toggled.',
    cheatToobigtofail: 'Cheat activated: the loan has been erased.',
    cheatRedpillOn: 'Red pill taken: debug overlay shown.',
    cheatRedpillOff: 'Back to the matrix: debug overlay hidden.',
    storyBuilt: 'Skyscraper level {level} built.',
  },
};
