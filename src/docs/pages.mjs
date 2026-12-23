// The documentation pages: which file each one is, and where it lives on the site.
//
// The text of a page is its Markdown file, copied from the repository that owns it into
// src/docs/<repo>/ by `node sync.mjs` (see that file). What is written here is what the files
// do not carry: the page's address, its title and description for search results, and for a
// guide its tags and the day it was published on this site. The order here is the order of the
// lists on the index pages.
//
// A guide's page shows `published`, and the day its text or a capture in it last changed when
// that is later: the second day is read from the repository by `node sync.mjs`, not written here.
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
    title: 'Install Wireprobe in Chrome, Edge or Firefox · Wireprobe docs',
    description: 'Install the Wireprobe DevTools extension for Livewire from the Chrome Web Store or Firefox Add-ons, from a release archive, or by building it from source.',
  },
  {
    repo: 'extension',
    file: 'getting-started.md',
    path: 'docs/getting-started/',
    title: 'Getting started: the panel on a Livewire app · Wireprobe docs',
    description: 'How Wireprobe detects Livewire on a page, where its panel is in DevTools, what survives a navigation, and how to move between the tabs.',
  },
  {
    repo: 'extension',
    file: 'components.md',
    path: 'docs/components/',
    title: 'Inspect Livewire components and live state · Wireprobe docs',
    description: 'The Components tab: the Livewire component tree with live state and uncommitted values. Find a component, refresh it, call a method, read Alpine scopes.',
  },
  {
    repo: 'extension',
    file: 'events.md',
    path: 'docs/events/',
    title: 'See every Livewire event and where it came from · Wireprobe docs',
    description: 'The Events tab lists every Livewire event and DOM CustomEvent the page produced, with the component behind each. Fire one again, filter the list, or clear it.',
  },
  {
    repo: 'extension',
    file: 'timeline.md',
    path: 'docs/timeline/',
    title: 'Timeline of Livewire commits and actions · Wireprobe docs',
    description: 'The Timeline tab shows commits, morphs, events and Livewire 4 actions in one stream: what ran, whether it finished, failed or was skipped, and how long it took.',
  },
  {
    repo: 'extension',
    file: 'requests.md',
    path: 'docs/requests/',
    title: 'Inspect Livewire requests and what each changed · Wireprobe docs',
    description: 'The Requests tab shows each Livewire request from four sides: what it was, what changed, what the server did, and what came back.',
  },
  {
    repo: 'extension',
    file: 'server.md',
    path: 'docs/server/',
    title: 'Livewire queries and server timings per request · Wireprobe docs',
    description: 'The Server tab shows the database queries, lifecycle timings and effects of each response, measured by the optional companion package.',
  },
  {
    repo: 'extension',
    file: 'companion.md',
    path: 'docs/companion/',
    title: 'The companion: a Laravel package for server data · Wireprobe docs',
    description: 'The Wireprobe companion is an optional Laravel package. What it adds to the panel, how the panel behaves without it, how to install it, and its versions.',
  },
  {
    repo: 'extension',
    file: 'diagnostics.md',
    path: 'docs/diagnostics/',
    title: 'Diagnostics: versions, coverage, connection log · Wireprobe docs',
    description: 'The Diagnostics tab: the Livewire and Alpine versions detected, the extension, the companion, runtime coverage and the connection log, ready for a bug report.',
  },
  {
    repo: 'extension',
    file: 'keyboard.md',
    path: 'docs/keyboard/',
    title: 'Keyboard navigation in the panel · Wireprobe docs',
    description: 'Use the Wireprobe panel without the mouse: getting into a list, moving through its rows, and how the detail follows the cursor.',
  },
  {
    repo: 'extension',
    file: 'troubleshooting.md',
    path: 'docs/troubleshooting/',
    title: 'Troubleshooting Wireprobe: gray icon, panel not connecting',
    description: 'What to do about a gray toolbar icon, a panel that does not connect, a missing component or an empty Server tab, and how to report a bug.',
  },
  {
    repo: 'extension',
    file: 'privacy.md',
    path: 'privacy/',
    title: 'Privacy · Wireprobe',
    description: 'What Wireprobe reads, what it never does, and what the optional companion package sends. No network requests of its own, no telemetry, empty permissions.',
  },

  // ── the companion ──
  {
    repo: 'companion',
    file: 'gate.md',
    path: 'docs/companion/gate/',
    title: 'The viewWireprobe gate: who gets server data · Wireprobe docs',
    description: 'Outside the local environment the companion sends its data only for requests that pass a Laravel gate, viewWireprobe, which your application defines.',
  },
  {
    repo: 'companion',
    file: 'what-is-sent.md',
    path: 'docs/companion/what-is-sent/',
    title: 'What the companion sends, and what it leaves out · Wireprobe docs',
    description: 'What the Wireprobe companion puts in a response and what it leaves out. Read it before enabling the package anywhere but your own machine.',
  },
  {
    repo: 'companion',
    file: 'limits.md',
    path: 'docs/companion/limits/',
    title: 'Companion overhead and limits · Wireprobe docs',
    description: 'The time the Wireprobe companion adds to each request it measures, the size limit of what it sends, and what is cut first when a payload is too large.',
  },
  {
    repo: 'companion',
    file: 'troubleshooting.md',
    path: 'docs/companion/troubleshooting/',
    title: 'Server tab empty? Troubleshooting the companion · Wireprobe docs',
    description: 'The companion is installed and the Server tab stays empty: the command to run first, each answer it gives, and what to do about it.',
  },

  // ── the guides ──
  {
    repo: 'companion',
    file: 'guides/queries.md',
    path: 'guides/livewire-n-plus-one-queries/',
    guide: true,
    published: '2026-12-12',
    tags: ['queries', 'debugging'],
    title: 'Find N+1 and repeated queries in Livewire · Wireprobe',
    description: 'How to find N+1 and repeated queries in a Livewire app: read each statement, its variants and where it first ran in Wireprobe’s Server tab, then a worked fix.',
  },
  {
    repo: 'companion',
    file: 'guides/performance.md',
    path: 'guides/slow-livewire-components/',
    guide: true,
    published: '2026-12-12',
    tags: ['performance', 'debugging'],
    title: 'Find what makes a Livewire component slow · Wireprobe',
    description: 'How to find where a slow Livewire component spends its server time: lifecycle phases, the view inside Render, totals and memory in Wireprobe, then a worked fix.',
  },
  {
    repo: 'companion',
    file: 'guides/filament.md',
    path: 'guides/debugging-filament-panels/',
    guide: true,
    published: '2026-12-18',
    tags: ['filament', 'debugging'],
    title: 'Debug a Filament panel: state, requests, queries · Wireprobe',
    description: 'How to debug a Filament panel with Wireprobe: the Livewire components of a page, what a table filter sends, a form before it is saved, the queries behind it.',
  },
];

// The two pages that list the others. They have no file: the build writes them from the table.
export const INDEXES = {
  docs: {
    path: 'docs/',
    title: 'Wireprobe docs: inspect and debug Livewire 3 and 4 apps',
    description: 'Install the Wireprobe browser extension, learn each tab of its DevTools panel, add the optional companion package, and use the guides to read its numbers.',
    heading: 'Documentation',
  },
  guides: {
    path: 'guides/',
    title: 'Livewire debugging guides: queries, speed, Filament · Wireprobe',
    description: 'Step-by-step guides to finding N+1 queries and slow components in a Livewire app, and to debugging a Filament panel, with Wireprobe and its companion package.',
    heading: 'Guides',
  },
};
