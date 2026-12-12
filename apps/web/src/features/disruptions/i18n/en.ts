export default {
  screensaver: {
    exitClick: 'Click anywhere to exit screensaver',
    exitTap: 'Tap anywhere to exit screensaver',
  },
  stickyVideoPlayer: {
    promoLabel: 'Game teaser',
    openLabel: 'See the Egg Tower game',
  },
  experiments: {
    items: {
      screensaver: {
        label: 'Screensaver',
        hint: 'Triggers a user selected screensaver after the specified period of total inactivity.',
        short: 'SCR',
        variant: {
          label: 'Variant',
          options: {
            bouncingLogo: 'Bouncing Logo',
            maze: '3D Maze 95',
          },
        },
        timer: {
          label: 'Show screensaver after',
          options: {
            '15': '15 seconds',
            '30': '30 seconds',
            '60': '1 minute',
            '300': '5 minutes',
            '900': '15 minutes',
          },
        },
      },
      deadPixel: {
        label: 'Dead pixels',
        hint: 'Places a few fake "dead" pixels on your screen to annoy you.',
        short: 'PXL',
      },
      possessedCursor: {
        label: 'Possessed cursor',
        hint: 'Replaces your pointer with old-school OS cursors. Every so often it changes shape, and the old cursor wanders off on its own.',
        short: 'CUR',
      },
      stickyVideo: {
        label: 'Sticky video player',
        hint: 'Shows a sticky game teaser that follows you as you scroll.',
        short: 'VID',
      },
      disableContextMenu: {
        label: 'Disable context (right click) menu',
        hint: 'Prevents you from using the right-click menu and displays an alert instead.',
        short: 'RBT',
      },
      clipboardMarker: {
        label: 'Clipboard branding mark',
        hint: 'Adds a "Read more at..." link when you copy text from the website.',
        short: 'CPY',
      },
      historySpam: {
        label: 'Browser History spam',
        hint: "Fills your browser history with fake entries so you can't easily go back. This can make it inconvenient to get back to search engine results.",
        short: 'HST',
      },
      exitPrompt: {
        label: 'Exit prompt',
        hint: 'Shows a "Are you sure you want to leave?" prompt when trying to close the tab or navigate away.',
        short: 'EXT',
      },
      pageTitleInactiveArrayPaged: {
        label: 'Alternating title when tab is inactive',
        hint: 'Changes the tab title to something attention-grabbing when the tab is inactive.',
        short: 'TTL',
      },
    },
  },
};
