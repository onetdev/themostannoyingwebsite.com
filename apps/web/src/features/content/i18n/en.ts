export default {
  paywall: {
    overlay: {
      title:
        'You either gotta pay {price}/hour with 24 months of commitment in order to see the next paragraph or need to keep clicking the secondary button.',
      disclaimer:
        "it might not be as secure and legit but that doesn't matter because you can't actually pay on this website.",
      confirm: 'Pay! 100% legit and secure',
      cancel: 'Give me free stuff for free',
    },
  },
  article: {
    coverImage: 'Cover image',
    published: 'Published at {date}',
    readingTime: '{minutes} min read',
    viewAllArticles: 'View all articles',
  },
  articles: {
    headline: 'Articles',
    description:
      'Every single thing we have ever published, sorted from newest to oldest. Yes, there is more than what fits on the home page.',
    pageInfo: 'Showing {from}–{to} of {total} articles',
    carousel: {
      previous: 'Previous articles',
      next: 'Next articles',
    },
    emptyTitle: 'No articles yet',
    emptyDescription:
      'The archive is empty in this language. Check back later or switch to another language.',
    pagination: {
      navigation: 'Article pagination',
    },
  },
  author: {
    byline: 'By <linkTag>{name}</linkTag>',
    articlesTitle: 'Articles by {name}',
    shortsTitle: 'Shorts by {name}',
    emptyTitle: 'No articles yet',
    emptyDescription:
      'This author has not published any articles in this language yet.',
  },
  hotkeys: {
    focusSearch: 'Focus search',
    focusSearchDescription:
      'On small screens this opens the search page first.',
    video: {
      playPause: 'Play or pause',
      seekBack: 'Seek back 10 seconds',
      seekForward: 'Seek forward 10 seconds',
      seekBackShort: 'Seek back 5 seconds',
      seekForwardShort: 'Seek forward 5 seconds',
      volumeUp: 'Volume up',
      volumeDown: 'Volume down',
      mute: 'Mute or unmute',
      captions: 'Toggle captions',
      fullscreen: 'Toggle fullscreen',
      next: 'Next short',
      previous: 'Previous short',
      close: 'Close the player',
    },
  },
  search: {
    placeholder: 'Search...',
    emptyTitle: 'Search the site',
    emptyDescription:
      'Type a keyword above to find articles, pages, and shorts.',
    noResults: 'No results found',
    resultMeta: 'Search for "{query}" took {time}ms and found {count} results',
    error: 'Search failed, please try again later',
    peopleAlsoSearched: 'People also searched for:',
    loadMore: 'Load more results',
    loadingMore: 'Loading more…',
    filters: {
      label: 'Search result types',
      all: 'All',
      article: 'Articles',
      short: 'Shorts',
      page: 'Pages',
    },
    types: {
      article: 'Article',
      short: 'Short',
      page: 'Page',
    },
  },
  loading: {
    fallback: 'Loading…',
  },
  shorts: {
    playerLabel: 'Short video player',
    play: 'Play',
    pause: 'Pause',
    seek: 'Seek',
    mute: 'Mute',
    unmute: 'Unmute',
    tapToUnmute: 'Tap to hear sound',
    captionsOn: 'Turn on captions',
    captionsOff: 'Turn off captions',
    enterFullscreen: 'Enter fullscreen',
    exitFullscreen: 'Exit fullscreen',
    closePlayer: 'Close player',
    like: 'Like',
    unlike: 'Unlike',
    aiAssisted: 'AI-assisted',
    playbackFailed: 'Video playback failed',
    archiveTitle: 'Shorts',
    homeDescription:
      'Short-form clips built to keep you locked in and bedrotting. Open a tile for the full vertical player; on desktop, hover for a muted preview.',
    archiveDescription:
      'A wall of short-form clips. Open a tile to watch the full vertical player; on desktop, hover for a muted preview.',
    emptyTitle: 'No shorts yet',
    emptyDescription:
      'There are no shorts in this language yet. Check back later or switch to another language.',
    shortLabel: 'Short',
    aiBadge: 'AI',
    count: '{count, plural, one {# short} other {# shorts}}',
    playLabel: 'Play {title}',
    viewAll: 'View all shorts',
    browseAll: 'Browse all shorts',
    scrollPrevious: 'Previous shorts',
    scrollNext: 'Next shorts',
    pagination: {
      navigation: 'Shorts pagination',
    },
  },
  hotThings: {
    playVideo: 'Play video',
    videoPlaybackFailed: 'Video playback failed',
    pictureOfYou: 'Picture of you',
  },
  experiments: {
    items: {
      searchDelay: {
        label: 'Artificial search delay',
        hint: 'Adds a fake, long loading delay to all searches.',
        short: 'SRC',
      },
      contentPaywall: {
        label: 'Content paywall',
        hint: 'Shows a fake paywall overlay on some content, you can still reveal the content for free.',
        short: 'PAY',
      },
    },
  },
};
