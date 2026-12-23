// Builds the site: plain files in public/, from src/. Node 20 or newer, and one dependency, the
// Markdown reader docs.mjs uses: `npm ci` once.
//
//   node build.mjs          write public/
//   node check.mjs          verify what public/ holds (see that file)
//   node sync.mjs           copy the documentation from its two repositories (see that file)
//
// The pages carry no script. Everything they load comes from public/ itself, and each page tells
// the browser so: its Content-Security-Policy allows the site's own stylesheet, images and font
// and nothing else, so even a mistake in a page could not make a browser fetch from elsewhere.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDEXES, PAGES, REPOS, changedOn, docImages, render, rootOf, sourceOf } from './docs.mjs';
import config from './src/config.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const src = (p) => join(here, 'src', p);
const { links } = config;

// ── pieces every page shares ───────────────────────────────────────────────────────────────────
const lockupSvg = readFileSync(src('partials/lockup.svg'), 'utf8').trim();
// The lockup appears twice on a page; each copy needs its own clip-path id.
const lockup = (place) => lockupSvg.replaceAll('wp-tile', `wp-tile-${place}`);

// The wire as the mark draws it, uncropped: 2 units thick, the W between 3 and 13. One unit is 7 px.
const wire = `<div class="wire" aria-hidden="true"><span></span><svg width="112" height="70" viewBox="0 3 16 10"><path d="M-2 5H3L5.5 11.5 8 6.5 10.5 11.5 13 5H18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span></div>`;

// `canonical` is off for the one page that has no address of its own.
const head = ({ title, description, root, path, canonical = true }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<meta name="description" content="${description}">${canonical ? `\n<link rel="canonical" href="${config.url}${path}">` : ''}
<link rel="icon" href="${root}favicon.ico" sizes="32x32">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wireprobe">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${config.url}${path}">
<meta property="og:image" content="${config.url}/assets/social.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="Wireprobe: the Requests tab of the panel and the Timeline, beside the words “See a Livewire app from the inside”.">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="${root}assets/fonts/outfit-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/site.css">
</head>
<body>
<a class="skip" href="#content">Skip to the content</a>`;

// `part` is the part of the site a page belongs to, when it is the docs or the guides.
const DOCS_HOME = INDEXES.docs.path;
const GUIDES_HOME = INDEXES.guides.path;
const partOf = (path) => [DOCS_HOME, GUIDES_HOME].find((home) => path.startsWith(home));
const siteHead = (root, part) => `<header class="wrap site-head">
  <a class="lockup" href="${root || './'}" aria-label="Wireprobe, home">${lockup('head')}</a>
  <nav aria-label="Site">${[[DOCS_HOME, 'Docs'], [GUIDES_HOME, 'Guides']].map(([home, word]) => `<a href="${root}${home}"${part === home ? ' aria-current="true"' : ''}>${word}</a>`).join('')}<a href="${links.repo}">GitHub</a></nav>
</header>`;

const siteFoot = (root) => `<footer class="site-foot">
  <div class="wrap cols">
    <div>
      <div class="lockup">${lockup('foot')}</div>
      <p>Free and open source, under the MIT licence. Questions and bug reports go to <a href="${links.issues}">GitHub issues</a>.</p>
      <p class="small">Wireprobe is an independent project and an original work. It is not affiliated with Laravel or Livewire.</p>${config.publisher ? `\n      <p>${config.publisher}</p>` : ''}${config.sponsor.live ? `\n      <p><a href="${config.sponsor.url}">${config.sponsor.label}</a></p>` : ''}
    </div>
    <div>
      <nav aria-label="More"><a href="${root}${DOCS_HOME}">Docs</a><a href="${root}${GUIDES_HOME}">Guides</a><a href="${links.repo}">Extension source</a><a href="${links.companion}">Companion source</a><a href="${links.issues}">Issues</a><a href="${root}privacy/">Privacy</a></nav>
      <p class="small">wireprobe.dev © ${config.year}</p>
    </div>
  </div>
</footer>
</body>
</html>
`;

// ── the store buttons ──────────────────────────────────────────────────────────────────────────
const stores = () => {
  for (const s of config.stores) if (s.live && !/^https:\/\//.test(s.url)) throw new Error(`src/config.mjs: ${s.name} is live but has no https address`);
  const buttons = config.stores.map((s) => (s.live ? `<a class="btn" href="${s.url}">${s.add}</a>` : `<span class="btn wait"><b>${s.name}</b> in review</span>`)).join('');
  const waiting = config.stores.filter((s) => !s.live);
  const source = `<a href="${at('installation.md')}#from-source">install from source</a>`;
  const note =
    waiting.length === 0
      ? ''
      : waiting.length === config.stores.length
        ? `\n        <p class="stores-note">The store listings are in review. Until they are live, ${source}.</p>`
        : `\n        <p class="stores-note">The ${waiting.map((s) => s.name).join(' and ')} listing is in review. Until it is live, ${source}.</p>`;
  return `<div class="btns">${buttons}</div>${note}`;
};

// ── captures ───────────────────────────────────────────────────────────────────────────────────
// Every capture is the real panel, at twice its size in CSS pixels. A capture follows the page's
// theme; below 600 px a page shows the panel's own narrow layout instead of the wide one shrunk.
const img = (name) => `assets/img/${name}.webp`;
const shot = (name, alt) => `<figure>
          <picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="${img(`${name}-dark-narrow`)}" width="420" height="640"><source media="(max-width: 600px)" srcset="${img(`${name}-light-narrow`)}" width="420" height="640"><source media="(prefers-color-scheme: dark)" srcset="${img(`${name}-dark`)}"><img class="shot" src="${img(`${name}-light`)}" width="1280" height="720" alt="${alt}" loading="lazy"></picture>
        </figure>`;
// One piece of the first screen's collage. `against` shows the theme opposite to the page's.
const piece = (cls, name, w, h, against = false) => {
  const [normal, other] = against ? ['dark', 'light'] : ['light', 'dark'];
  const file = (theme) => img(name.replace('THEME', theme));
  return `<picture class="${cls}"><source media="(prefers-color-scheme: dark)" srcset="${file(other)}"><img src="${file(normal)}" width="${w}" height="${h}" alt=""></picture>`;
};
const collage = `<div class="collage" role="img" aria-label="Three views of the Wireprobe panel: the Requests tab with one request open, the Timeline in the panel’s narrow layout and dark theme, and the Components tab in its narrow layout.">
        ${piece('wide', 'requests-THEME', 1280, 720)}
        ${piece('near one', 'timeline-THEME-narrow', 420, 640, true)}
        ${piece('near two', 'components-THEME-narrow', 420, 640)}
      </div>`;

// ── the landing page ───────────────────────────────────────────────────────────────────────────
// The words are the ones the extension's README and docs and the companion's README carry.
const LEAD = 'Wireprobe is a browser extension that shows a Livewire app from the inside: its components and their live state, every event, a timeline of commits, and each request with what it changed. For Livewire 3 and 4, in Chrome, Edge and Firefox.';
// A documentation page's address from the home page, by the file it is made from.
const at = (file, repo = 'extension') => {
  const page = PAGES.find((p) => p.repo === repo && p.file === file);
  if (!page) throw new Error(`the home page links to docs/${file}, which has no page in src/docs/pages.mjs`);
  return page.path;
};
// A tab: its name, what it shows, and the file of its page.
const TABS = {
  components: ['Components', 'The component hierarchy, live state with uncommitted values marked, editing, and Alpine state inside Livewire components.', 'components.md'],
  events: ['Events', 'Every event the page produced, in one place: server-dispatched Livewire events and DOM CustomEvents fired inside components. Any of them can be fired again.', 'events.md'],
  timeline: ['Timeline', 'Commits, morphs, dispatched events and Livewire 4 action spans in one stream. Pick a row to read it in full.', 'timeline.md'],
  requests: ['Requests', 'Each Livewire request: its payload and response sizes, the captured data, and the state it changed.', 'requests.md'],
  server: ['Server', 'With the optional companion package: queries, lifecycle timings, memory, and the jobs, mail and notifications a request dispatched.', 'server.md'],
};
const TRUST = [
  ['No network requests', 'Wireprobe makes none of its own: no telemetry, no analytics, no update pings, no accounts. There is nothing to opt out of.'],
  ['Empty permissions', 'The extension’s permissions list is empty: no storage, no webRequest, no tabs. Its only footprint is the content script that listens for Livewire on the pages you visit, the same approach as Vue and React DevTools.'],
  ['Open source', 'The full source is there to audit, and the built manifests are verified in CI to keep the permissions empty.'],
  ['Free', 'The extension and the companion are both free, under the MIT licence.'],
];
const COMPANION_TEXT = 'The extension works on its own: it reads what a Livewire app already has in the browser. The companion is an optional Laravel package. Installed in your application, it measures each Livewire request on the server and hands the result to the extension.';
const COMPANION_SENDS = 'Nothing is stored and nothing is sent anywhere else. The data rides inside the response your application was already sending to the browser that asked for it.';
const requirements = `<dl class="reqs">${[['PHP', '8.1 or newer'], ['Laravel', '10, 11, 12 or 13'], ['Livewire', '3.4.5 or newer, or 4']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const STATIONS = [
  {
    where: 'In the browser',
    title: 'The page, from the inside',
    text: 'What a Livewire app already holds, read through Livewire’s own public JavaScript APIs. No setup: open DevTools on any Livewire app.',
    key: 'browser',
    views: [
      { tab: TABS.components, shot: shot('components', 'The Components tab: the tree of eleven Livewire components on the page, and the selected harbor-master component with its live state.') },
      { tab: TABS.events, shot: shot('events', 'The Events tab: the roll-call event the server dispatched, with the component and commit it came from and a button to dispatch it again.') },
    ],
  },
  {
    where: 'On the wire',
    title: 'Every request, in context',
    text: 'What travels between the page and your application, and what each trip changed.',
    key: 'wire',
    views: [
      { tab: TABS.requests, shot: shot('requests', 'The Requests tab of the Wireprobe panel: a list of seven Livewire requests, and the selected countCargo() call with its time, server time, query count and sizes.') },
      { tab: TABS.timeline, shot: shot('timeline', 'The Timeline tab: the commits, method calls and morphs of one session in a single stream, with one commit opened beside it.') },
    ],
  },
  {
    where: 'On the server, if you want it',
    title: 'The server’s side of each request',
    text: COMPANION_TEXT,
    key: 'server',
    views: [{ tab: TABS.server, shot: shot('server', 'The Server tab: the queries of one response, with one statement opened to show where it ran.') }],
    extra: `<pre class="cmd">composer require --dev wireprobe/companion</pre>${requirements}<p class="sends">${COMPANION_SENDS} <a href="${at('companion.md')}">The companion package</a></p><p class="sends">Two guides show how to read its numbers: <a href="${at('guides/queries.md', 'companion')}">finding N+1 and repeated queries</a> and <a href="${at('guides/performance.md', 'companion')}">finding what makes a component slow</a>.</p>`,
  },
];

// One place of the page. With two captures the place shows one at a time: the two names above it
// are the switch, and the one in front is marked. It works without a script: each name is the
// label of a radio input, and the stylesheet shows the capture whose input is checked.
const station = (s) => {
  const many = s.views.length > 1;
  const id = (i) => `show-${s.key}-${s.views[i].tab[0].toLowerCase()}`;
  const inputs = many ? s.views.map((v, i) => `<input class="pick-input" type="radio" name="show-${s.key}" id="${id(i)}"${i === 0 ? ' checked' : ''}>`).join('') : '';
  const docs = (v) => `<a href="${at(v.tab[2])}">${v.tab[0]} docs</a>`;
  const tabs = s.views.map((v, i) => (many ? `<div class="tab"><h3><label for="${id(i)}">${v.tab[0]}</label></h3><p>${v.tab[1]}</p>${docs(v)}</div>` : `<div><h3>${v.tab[0]}</h3><p>${v.tab[1]}</p>${docs(v)}</div>`)).join('');
  const views = many
    ? `<div class="views">
          ${s.views.map((v) => v.shot.replace('<figure>', '<figure class="view">')).join('\n          ')}
          <div class="marks" aria-hidden="true">${s.views.map((v, i) => `<label for="${id(i)}">${v.tab[0]}</label>`).join('')}</div>
        </div>`
    : s.views[0].shot;
  return `<section class="station">
      <p class="where">${s.where}</p>
      <div${many ? ` class="pick" role="group" aria-label="${s.views.map((v) => v.tab[0]).join(' or ')}: which capture to show"` : ''}>
        <h2>${s.title}</h2>
        <p class="text">${s.text}</p>
        ${inputs}
        <div class="tabs">${tabs}</div>
        ${s.extra ?? ''}
        ${views}
      </div>
    </section>`;
};

const landing = () => `${head({ title: 'Wireprobe: DevTools for Livewire', description: 'A free, open-source browser extension that shows a Livewire app from the inside. Empty permissions; nothing leaves your browser.', root: '', path: '/' })}
${siteHead('')}
<main id="content">
  <div class="hero">
    <div class="wrap">
      <div class="say">
        <h1>See a Livewire app from the inside</h1>
        <p class="lead">${LEAD}</p>
        ${stores()}
      </div>
      ${collage}
    </div>
  </div>
  ${wire}
  <div class="wrap stations">
    ${STATIONS.map(station).join('\n    ')}
    <section class="end">
      <p class="where">And no further</p>
      <div>
        <h2>The wire ends in your browser</h2>
        <ul>${TRUST.map(([n, t]) => `<li><h3>${n}</h3><p>${t}</p></li>`).join('')}</ul>
        <p class="more"><a href="privacy/">Read the privacy page</a></p>
      </div>
    </section>
  </div>
</main>
${siteFoot('')}`;

// ── the documentation: the files in src/docs/, each on a page of its own ───────────────────────
// docs.mjs reads a file into its heading and its text; src/docs/pages.mjs says where the page
// lives and what a search result says about it. A page names the file it is.
const PRIVACY = 'privacy/';
const guides = PAGES.filter((p) => p.guide);
const name = (page) => render(page).heading;
// The pages in the order a reader takes them, in three groups; a group's `home` is the page that
// stands for it. The privacy page is beside them: it is listed, and it is nobody's next page.
const COMPANION = 'docs/companion/';
const GROUPS = [
  { name: REPOS.extension.where, pages: PAGES.filter((p) => p.path.startsWith('docs/') && !p.path.startsWith(COMPANION)) },
  { name: REPOS.companion.where, home: COMPANION, pages: PAGES.filter((p) => p.path.startsWith(COMPANION)) },
  { name: 'Guides', home: INDEXES.guides.path, pages: guides },
];
const ORDER = GROUPS.flatMap((g) => g.pages);
const privacy = PAGES.find((p) => p.path === PRIVACY);
const tags = (page) => (page.tags ? `<ul class="tags" aria-label="Tags">${page.tags.map((t) => `<li>${t}</li>`).join('')}</ul>` : '');
// A guide says when it was published here, and when its text or a capture in it last changed
// if that was later, in the code face: the second day is read from the repository, not written.
// The months are written out: 03/04 is two different days to two readers.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (iso) => `<time datetime="${iso}">${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}</time>`;
const dates = (page) => {
  if (!page.guide) return '';
  const changed = changedOn(page);
  return `<p class="dates"><span>Published ${day(page.published)}</span>${changed > page.published ? ` <span class="updated">Updated ${day(changed)}</span>` : ''}</p>`;
};

// The list of pages beside the text, with the page it is on marked. Below 860 px it is folded
// above the text behind its own name; no script: the name is the label of a checkbox.
const pageList = (page, root) => {
  const item = (p) => `<li><a href="${p === page ? '#content' : root + p.path}"${p === page ? ' aria-current="page"' : ''}>${name(p)}</a></li>`;
  return `<nav class="pages-nav" aria-label="Documentation">
      <input class="pick-input pages-open" type="checkbox" id="pages-open"><label for="pages-open">All pages</label>
      <div class="list">
        ${GROUPS.map((g) => `<p class="group">${g.name}</p>\n        <ul>${g.pages.map(item).join('')}</ul>`).join('\n        ')}
        <ul class="alone">${item(privacy)}</ul>
      </div>
    </nav>`;
};
// Where a page is: the documentation's index, then its group.
const crumbs = (page, root) => {
  const group = GROUPS.find((g) => g.pages.includes(page));
  if (!group) return '';
  const here = group.home && group.home !== page.path ? `<a href="${root}${group.home}">${group.name}</a>` : group.name;
  const steps = page.guide ? [here] : [`<a href="${root}${INDEXES.docs.path}">${INDEXES.docs.heading}</a>`, here];
  return `<nav aria-label="Where this page is"><ol class="crumbs">${steps.map((s) => `<li>${s}</li>`).join('')}</ol></nav>\n    `;
};
// The page's own sections, when it has enough of them to lose one's place in.
const onThisPage = (doc) => {
  const sections = doc.headings.filter((h) => h.depth === 2);
  return sections.length < 3 ? '' : `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${sections.map((h) => `<li><a href="#${h.id}">${h.html.replace(/<\/?a\b[^>]*>/g, '')}</a></li>`).join('')}</ul></nav>\n      `;
};
const step = (page, root) => {
  const i = ORDER.indexOf(page);
  if (i < 0) return '';
  const to = (p, cls, word) => (p ? `<a class="${cls}" href="${root}${p.path}"><span>${word}</span><b>${name(p)}</b></a>` : '');
  return `\n      <nav class="step" aria-label="Previous and next page">${to(ORDER[i - 1], 'prev', 'Previous')}${to(ORDER[i + 1], 'next', 'Next')}</nav>`;
};
const docPage = (page) => {
  const doc = render(page);
  const root = rootOf(page.path);
  const source = `<a href="${sourceOf(page)}"><code>docs/${page.file}</code></a> in ${REPOS[page.repo].name}`;
  // The privacy page says so before its text: that file is the one that holds.
  const mirrors = page === privacy;
  return `${head({ title: page.title, description: page.description, root, path: `/${page.path}` })}
${siteHead(root, partOf(page.path))}
<main id="content">
  <div class="wrap doc-top">
    ${crumbs(page, root)}<h1>${doc.heading}</h1>${mirrors ? `\n    <p>This page mirrors ${source}, word for word. That file is the canonical text; if the two ever differ, it is the one that holds.</p>` : ''}${tags(page) && `\n    ${tags(page)}`}${dates(page) && `\n    ${dates(page)}`}
  </div>
  ${wire}
  <div class="wrap docs">
    ${pageList(page, root)}
    <article>
      ${onThisPage(doc)}<div class="prose">
${doc.html}
      </div>${step(page, root)}${mirrors ? '' : `\n      <p class="source">This page is ${source}.</p>`}
    </article>
  </div>
</main>
${siteFoot(root)}`;
};

// The two pages that list the others, written from the table: a page's name is its own heading.
const listed = (root, list) => `<ul class="pages">${list.map((p) => `<li><a href="${root}${p.path}">${name(p)}</a>${tags(p)}<p>${p.description}</p></li>`).join('\n')}</ul>`;
const indexPage = (index, sections) => {
  const root = rootOf(index.path);
  return `${head({ title: index.title, description: index.description, root, path: `/${index.path}` })}
${siteHead(root, index.path)}
<main id="content">
  <div class="wrap page-top">
    <h1>${index.heading}</h1>
    <p>${index.description}</p>
  </div>
  ${wire}
  <div class="wrap">
    ${sections.map(([where, list]) => `<section class="sheet">
      <h2 class="where">${where}</h2>
      ${listed(root, list)}
    </section>`).join('\n    ')}
  </div>
</main>
${siteFoot(root)}`;
};
const docsIndex = () => indexPage(INDEXES.docs, GROUPS.map((g, i) => [g.name, i === 0 ? [...g.pages, privacy] : g.pages]));
const guidesIndex = () => indexPage(INDEXES.guides, [['Guides', guides]]);

// ── the page for an address that does not exist ────────────────────────────────────────────────
// Served from the site's root by the host, at any depth: its addresses are absolute.
const lost = () => `${head({ title: 'Not found · Wireprobe', description: 'This page does not exist.', root: '/', path: '/', canonical: false })}
${siteHead('/')}
<main id="content">
  <div class="wrap lost">
    <h1>There is nothing at this address</h1>
    <p>Start again from <a href="/">what Wireprobe is</a>, <a href="/${DOCS_HOME}">the documentation</a> or <a href="/${GUIDES_HOME}">the guides</a>.</p>
  </div>
  ${wire}
</main>
${siteFoot('/')}`;

// ── what the site is: every file public/ holds, by path ────────────────────────────────────────
let written;
export const pages = () => (written ??= { 'index.html': landing(), ...Object.fromEntries(PAGES.map((p) => [`${p.path}index.html`, docPage(p)])), [`${INDEXES.docs.path}index.html`]: docsIndex(), [`${INDEXES.guides.path}index.html`]: guidesIndex(), '404.html': lost() });
// The two files a search engine reads first. The sitemap names every page that has an address,
// in the order a reader meets them, with the day its text last changed where the build knows
// it; so the same sources always write the same file.
const sitemap = () => {
  const listed = [['', null], [DOCS_HOME, null], ...GROUPS[0].pages.map((p) => [p.path, changedOn(p)]), ...GROUPS[1].pages.map((p) => [p.path, changedOn(p)]), [GUIDES_HOME, null], ...guides.map((p) => [p.path, changedOn(p)]), [privacy.path, changedOn(privacy)]];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map(([path, day]) => `  <url><loc>${config.url}/${path}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
};
export const SITEMAP = 'sitemap.xml';
export const texts = () => ({ [SITEMAP]: sitemap(), 'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${config.url}/${SITEMAP}\n` });
// The files copied as they are, as [the file, its path in public/]: the assets, the files served
// from the site's root (the icon browsers ask for by its old address), the documentation's captures.
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));
export const copies = () => [...walk(src('assets')).map((f) => [f, join('assets', relative(src('assets'), f))]), ...walk(src('root')).map((f) => [f, relative(src('root'), f)]), ...docImages()];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(here, 'public');
  const write = (path, bytes) => {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), bytes);
  };
  for (const [path, text] of Object.entries({ ...pages(), ...texts() })) write(path, text);
  for (const [file, path] of copies()) write(path, readFileSync(file));
  console.log(`built ${Object.keys(pages()).length} pages, ${Object.keys(texts()).join(' and ')}, and ${copies().length} files beside them into public/`);
}
