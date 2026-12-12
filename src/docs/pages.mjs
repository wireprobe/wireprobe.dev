// The documentation pages: which file each one is, and where it lives on the site.
//
// The text of a page is its Markdown file, copied from the repository that owns it into
// src/docs/<repo>/ by `node sync.mjs` (see that file). What is written here is what the files
// do not carry: the page's address, its title and description for search results, and for a
// guide its tags. The order here is the order of the lists on the index pages.
//
// `path` is the page's address on the site, without the leading slash. An address is hard to
// change once a search engine knows it: add pages, do not move them.

// The two repositories. `docs` is the folder the files are copied from.
export const REPOS = {
  extension: { key: 'repo', name: 'the extension’s repository', where: 'The extension' },
  companion: { key: 'companion', name: 'the companion’s repository', where: 'The companion' },
};

export const PAGES = [
  // ── the extension ──
  {
    repo: 'extension',
    file: 'installation.md',
    path: 'docs/installation/',
    title: 'Installation · Wireprobe docs',
    description: 'Install Wireprobe in Chrome, Edge or Firefox: browser support, the stores, release archives, and building and loading from source.',
  },
  {
    repo: 'extension',
    file: 'getting-started.md',
    path: 'docs/getting-started/',
    title: 'Getting started · Wireprobe docs',
    description: 'How Wireprobe detects Livewire, where its DevTools panel is, what survives a navigation, and how to move between the tabs.',
  },
  {
    repo: 'extension',
    file: 'components.md',
    path: 'docs/components/',
    title: 'Components · Wireprobe docs',
    description: 'The Components tab: the Livewire component tree, live state and uncommitted values, refreshing, calling a method, and Alpine scopes.',
  },
  {
    repo: 'extension',
    file: 'events.md',
    path: 'docs/events/',
    title: 'Events · Wireprobe docs',
    description: 'The Events tab: every Livewire event and DOM CustomEvent on the page, where each came from, firing one again, filtering and clearing.',
  },
  {
    repo: 'extension',
    file: 'timeline.md',
    path: 'docs/timeline/',
    title: 'Timeline · Wireprobe docs',
    description: 'The Timeline tab: commits on Livewire 3, and actions, skips and cancellations on Livewire 4, with filters and clearing.',
  },
  {
    repo: 'extension',
    file: 'requests.md',
    path: 'docs/requests/',
    title: 'Requests · Wireprobe docs',
    description: 'The Requests tab: each Livewire request from four sides: what it was, what changed, what the server did, and what came back.',
  },
  {
    repo: 'extension',
    file: 'server.md',
    path: 'docs/server/',
    title: 'Server · Wireprobe docs',
    description: 'The Server tab: database queries, lifecycle timings and effects for each response, from the optional companion package.',
  },
  {
    repo: 'extension',
    file: 'companion.md',
    path: 'docs/companion/',
    title: 'The companion package · Wireprobe docs',
    description: 'The Wireprobe companion, an optional Laravel package: what it adds to the panel, how the panel behaves without it, installing it, and versions.',
  },
  {
    repo: 'extension',
    file: 'diagnostics.md',
    path: 'docs/diagnostics/',
    title: 'Diagnostics · Wireprobe docs',
    description: 'The Diagnostics tab: what the panel knows about the page, the extension, the companion and its own connection.',
  },
  {
    repo: 'extension',
    file: 'keyboard.md',
    path: 'docs/keyboard/',
    title: 'Keyboard navigation · Wireprobe docs',
    description: 'Keyboard navigation in the Wireprobe panel: moving through the lists and opening a row’s details without the mouse.',
  },
  {
    repo: 'extension',
    file: 'troubleshooting.md',
    path: 'docs/troubleshooting/',
    title: 'Troubleshooting · Wireprobe docs',
    description: 'What to do about a gray icon, a panel that does not connect, a missing component or an empty Server tab, and how to report a bug.',
  },
  {
    repo: 'extension',
    file: 'privacy.md',
    path: 'privacy/',
    title: 'Privacy · Wireprobe',
    description: 'What Wireprobe reads, what it never does, and what the optional companion package sends.',
  },

  // ── the companion ──
  {
    repo: 'companion',
    file: 'gate.md',
    path: 'docs/companion/gate/',
    title: 'The gate · Wireprobe companion docs',
    description: 'Outside the local environment the companion sends its payload only for requests that pass a Laravel gate, viewWireprobe, which your application defines.',
  },
  {
    repo: 'companion',
    file: 'what-is-sent.md',
    path: 'docs/companion/what-is-sent/',
    title: 'What is sent, and what is not · Wireprobe companion docs',
    description: 'What the Wireprobe companion puts in a response and what it leaves out. Read it before enabling the package anywhere but your own machine.',
  },
  {
    repo: 'companion',
    file: 'limits.md',
    path: 'docs/companion/limits/',
    title: 'Limits · Wireprobe companion docs',
    description: 'What the Wireprobe companion adds to each request it measures, and the cap on every list it sends.',
  },
  {
    repo: 'companion',
    file: 'troubleshooting.md',
    path: 'docs/companion/troubleshooting/',
    title: 'Troubleshooting · Wireprobe companion docs',
    description: 'The companion is installed and the Server tab stays empty: the command to run first, each answer it gives, and what to do about it.',
  },

  // ── the guides ──
  {
    repo: 'companion',
    file: 'guides/queries.md',
    path: 'guides/reading-the-queries-view/',
    guide: true,
    tags: ['queries', 'debugging'],
    title: 'N+1 and repeated queries in Livewire · Wireprobe guides',
    description: 'A guide to the Queries view of Wireprobe’s Server tab: statements and their variants, the N+1 and repeated-query labels, and a worked fix.',
  },
  {
    repo: 'companion',
    file: 'guides/performance.md',
    path: 'guides/reading-the-performance-view/',
    guide: true,
    tags: ['performance'],
    title: 'Server time and memory in Livewire · Wireprobe guides',
    description: 'A guide to the Performance view of Wireprobe’s Server tab: the lifecycle phases, the view inside Render, totals, memory, and a worked fix.',
  },
];

// The two pages that list the others. They have no file: the build writes them from the table.
export const INDEXES = {
  docs: {
    path: 'docs/',
    title: 'Documentation · Wireprobe',
    description: 'Wireprobe’s documentation: installing the extension, each tab of the panel, the optional companion package, and guides to reading its numbers.',
    heading: 'Documentation',
  },
  guides: {
    path: 'guides/',
    title: 'Guides · Wireprobe',
    description: 'Guides to finding slow queries and slow components in a Livewire app with Wireprobe and its companion package.',
    heading: 'Guides',
  },
};
