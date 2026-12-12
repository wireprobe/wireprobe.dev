// Checks what public/ holds against the site's promises. Node 20 or newer; `npm ci` once, for
// the Markdown reader the build uses.
//
//   node check.mjs                          everything below
//   node check.mjs --docs --extension <dir> --companion <dir>
//                                           also compare src/docs/ with the docs folder of each
//                                           checkout, byte for byte, and the recorded dates
//   node check.mjs --links                  also list every address the pages link to, with
//                                           where it leads
//   node check.mjs --links --extension <dir> --companion <dir>
//                                           and look for each file and heading those addresses
//                                           name in a checkout of that repository
//
// 1. public/ is exactly what `node build.mjs` writes: no stale page, no stray file.
// 2. No page carries a script, an inline event handler, an inline style, a frame or a form, and
//    every page states the policy that makes its browser refuse anything from elsewhere.
// 3. Nothing is loaded from another origin: every stylesheet, font and image is a file in public/.
// 4. Every file a page refers to exists, and every heading a link names is in the page it names.
// 5. The font's licence is served beside the font.
// 6. Every page states its own address on this site, once. The not-found page has none.
// 7. Every page has one h1, and a title and a description no other page has, of a length a
//    search result shows whole.
// 8. The sitemap names every page that states an address, and no other; robots.txt names the
//    sitemap and closes nothing.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITEMAP, copies, pages, texts } from './build.mjs';
import { DOCS, REPOS, anchor } from './docs.mjs';
import config from './src/config.mjs';
import { RECORD, given, record, snapshot } from './sync.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'public');
const failures = [];
const fail = (message) => failures.push(message);
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));

// 1. public/ matches a fresh build.
const built = { ...pages(), ...texts() };
const copied = copies();
const expected = new Set([...Object.keys(built), ...copied.map(([, path]) => path)]);
const present = existsSync(out) ? walk(out).map((f) => relative(out, f)) : [];
for (const path of expected) if (!present.includes(path)) fail(`public/${path} is missing: run node build.mjs`);
for (const path of present) if (!expected.has(path)) fail(`public/${path} is not part of the build: remove it or add it to the build`);
for (const [path, html] of Object.entries(built)) {
  if (present.includes(path) && readFileSync(join(out, path), 'utf8') !== html) fail(`public/${path} is stale: run node build.mjs`);
}
for (const [file, path] of copied) {
  if (present.includes(path) && !readFileSync(file).equals(readFileSync(join(out, path)))) fail(`public/${path} differs from its file in src/: run node build.mjs`);
}

// 2–4. What the pages and the stylesheet contain.
const links = new Map();
// The anchors a page offers: every id in it.
const idsOf = new Map();
const ids = (file) => idsOf.get(file) ?? idsOf.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))).get(file);
const local = (from, ref) => {
  const [before, heading] = ref.split('#');
  const clean = before.split('?')[0];
  const target = !clean ? join(out, from) : clean.startsWith('/') ? join(out, clean) : join(dirname(join(out, from)), clean);
  const file = clean.endsWith('/') || (existsSync(target) && statSync(target).isDirectory()) ? join(target, 'index.html') : target;
  if (!existsSync(file)) fail(`${from}: refers to ${ref}, which is not in public/`);
  else if (heading && file.endsWith('.html') && !ids(file).has(heading)) fail(`${from}: links to ${ref}, and that page has nothing named #${heading}`);
};
const addresses = [];
const titles = new Map();
const descriptions = new Map();
for (const path of present.filter((p) => p.endsWith('.html'))) {
  const html = readFileSync(join(out, path), 'utf8');
  for (const [pattern, what] of [
    [/<script\b/i, 'a script'],
    [/<(iframe|frame|object|embed|form)\b/i, 'a frame, an embed or a form'],
    [/<[a-z][^>]*\son[a-z]+\s*=/i, 'an inline event handler'],
    [/<meta[^>]+http-equiv\s*=\s*["']?refresh/i, 'a redirect'],
    [/<base\b/i, 'a base address'],
  ]) if (pattern.test(html)) fail(`${path}: carries ${what}`);
  // The page's own address. It names this site and makes the browser fetch nothing.
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
  const address = `${config.url}/${path.replace(/index\.html$/, '')}`;
  if (path === '404.html') {
    if (canonical.length) fail(`${path}: states an address, and it has none of its own`);
  } else if (canonical.length !== 1 || canonical[0] !== address) fail(`${path}: must state its address once, as ${address}`);
  else addresses.push(address);
  // One heading for the page; a title and a description of its own.
  if ((html.match(/<h1\b/g) ?? []).length !== 1) fail(`${path}: a page has one h1`);
  for (const [what, seen, pattern, min, max] of [
    ['title', titles, /<title>([^<]*)<\/title>/, 10, 65],
    ['description', descriptions, /<meta name="description" content="([^"]*)">/, 50, 160],
  ]) {
    const text = pattern.exec(html)?.[1];
    if (!text) fail(`${path}: no ${what}`);
    else if (seen.has(text)) fail(`${path}: its ${what} is also the ${what} of ${seen.get(text)}`);
    else if (path !== '404.html' && (text.length < min || text.length > max)) fail(`${path}: its ${what} is ${text.length} characters, outside ${min} to ${max}`);
    if (text) seen.set(text, path);
  }
  // Everything the browser fetches by itself: stylesheets, preloads, images.
  for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
    if (m[0].startsWith('<link rel="canonical" ')) continue;
    if (/^(https?:)?\/\//.test(m[1])) fail(`${path}: loads ${m[1]} from another origin`);
    else local(path, m[1]);
  }
  for (const m of html.matchAll(/\b(?:src|srcset)="([^"]+)"/g)) {
    for (const ref of m[1].split(',').map((part) => part.trim().split(/\s+/)[0])) (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') ? fail(`${path}: loads ${ref.slice(0, 60)} from outside public/`) : local(path, ref));
  }
  // The social preview is named by its full address; the file must be the site's own.
  for (const m of html.matchAll(/<meta property="og:(?:image|url)" content="([^"]+)"/g)) {
    if (!m[1].startsWith(config.url + '/')) fail(`${path}: ${m[1]} is not an address of this site`);
    else local(path, m[1].slice(config.url.length));
  }
  if (/\sstyle="/i.test(html)) fail(`${path}: carries an inline style, which the page's own policy would block`);
  if (!/<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">/.test(html)) fail(`${path}: its Content-Security-Policy is missing or has changed`);
  // Links a person follows: local ones must exist, the rest are listed.
  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    if (/^https:\/\//.test(m[1])) links.set(m[1], [...(links.get(m[1]) ?? []), path]);
    else if (/^[a-z]+:/i.test(m[1])) fail(`${path}: links to ${m[1]}, which is neither https nor a page of this site`);
    else local(path, m[1]);
  }
}
for (const path of present.filter((p) => p.endsWith('.css'))) {
  const css = readFileSync(join(out, path), 'utf8');
  if (/@import/i.test(css)) fail(`${path}: imports another stylesheet`);
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) (/^(https?:)?\/\//.test(m[1]) || m[1].startsWith('data:') ? fail(`${path}: loads ${m[1].slice(0, 60)} from outside public/`) : local(path, m[1]));
}

// 8. The sitemap and robots.txt, read as a search engine reads them.
if (present.includes(SITEMAP)) {
  const named = [...readFileSync(join(out, SITEMAP), 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  for (const address of addresses) if (!named.includes(address)) fail(`${SITEMAP}: does not name ${address}`);
  for (const address of named) if (!addresses.includes(address)) fail(`${SITEMAP}: names ${address}, which no page states as its address`);
  if (new Set(named).size !== named.length) fail(`${SITEMAP}: names an address twice`);
}
if (present.includes('robots.txt')) {
  const robots = readFileSync(join(out, 'robots.txt'), 'utf8');
  if (!robots.split('\n').includes(`Sitemap: ${config.url}/${SITEMAP}`)) fail(`robots.txt: does not name ${config.url}/${SITEMAP}`);
  if (/^Disallow:\s*\S/m.test(robots)) fail('robots.txt: closes part of the site to search engines');
}

// 5. The licence travels with the font.
for (const path of present.filter((p) => /\.woff2?$/.test(p))) if (!present.includes(join(dirname(path), 'OFL.txt'))) fail(`${path}: its licence text is not beside it`);

// --docs: src/docs/ is the docs folder of each repository, byte for byte: every file a page is
// made from and every capture it shows, no file more, and the day each one last changed.
if (process.argv.includes('--docs')) {
  const snapshots = {};
  for (const repo of Object.keys(REPOS)) {
    const dir = given(`--${repo}`);
    if (!dir || !existsSync(join(dir, '.git'))) {
      fail(`--docs: --${repo} <dir> must be a checkout of ${REPOS[repo].name}`);
      continue;
    }
    snapshots[repo] = snapshot(repo, dir);
    for (const problem of snapshots[repo].problems) fail(problem);
    const held = existsSync(join(DOCS, repo)) ? walk(join(DOCS, repo)).map((f) => relative(join(DOCS, repo), f).split('\\').join('/')) : [];
    for (const [path, { bytes }] of snapshots[repo].files) {
      if (!held.includes(path)) fail(`src/docs/${repo}/${path} is missing: run node sync.mjs`);
      else if (!bytes.equals(readFileSync(join(DOCS, repo, path)))) fail(`src/docs/${repo}/${path} differs from ${dir}/docs/${path}: run node sync.mjs`);
    }
    for (const path of held) if (!snapshots[repo].files.has(path)) fail(`src/docs/${repo}/${path} is not a file the pages use: run node sync.mjs`);
  }
  if (Object.keys(snapshots).length === Object.keys(REPOS).length) {
    const now = JSON.parse(record(snapshots));
    const kept = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : {};
    for (const repo of Object.keys(REPOS)) {
      if (JSON.stringify(now[repo].files) !== JSON.stringify(kept[repo]?.files)) fail(`src/docs/source.json: the dates recorded for ${REPOS[repo].name} are not the ones its history gives: run node sync.mjs`);
    }
    if (!failures.length) console.log('src/docs/ is the two docs folders, byte for byte, with the dates their histories give');
  }
}

// --links: every outside address, and where it leads. An address into one of the two
// repositories names a page, a folder, or a file and perhaps a heading in it. Given a checkout
// (--extension <dir>, --companion <dir>), the folder, the file and the heading must be there.
if (process.argv.includes('--links')) {
  const repos = [
    { base: config.links.repo, name: 'the extension\u2019s repository', dir: given('--extension') },
    { base: config.links.companion, name: 'the companion\u2019s repository', dir: given('--companion') },
  ];
  for (const repo of repos) if (repo.dir && !existsSync(join(repo.dir, '.git'))) fail(`--links: ${repo.dir} is not a checkout of ${repo.name}`);
  const headingIn = (file, heading) => existsSync(file) && readFileSync(file, 'utf8').split('\n').some((line) => /^#{1,6}\s/.test(line) && anchor(line.replace(/^#+\s/, '')) === heading);
  const leadsTo = (url) => {
    const store = config.stores.find((s) => s.live && s.url === url);
    if (store) return `the listing at ${store.name}: not looked at`;
    const repo = repos.find((r) => url === r.base || url.startsWith(`${r.base}/`) || url.startsWith(`${r.base}#`));
    if (!repo) return 'another site: not looked at';
    const rest = url.slice(repo.base.length);
    if (rest === '') return `the page of ${repo.name}`;
    // A heading of the README, which the repository's page shows.
    if (rest.startsWith('#')) {
      const what = `the README of ${repo.name}, at the heading ${rest}`;
      if (!repo.dir) return `${what}: not looked for (no checkout given)`;
      if (headingIn(join(repo.dir, 'README.md'), rest.slice(1))) return `${what}: found`;
      fail(`${url}: the README has no heading that makes the anchor ${rest}`);
      return `${what}: the heading is MISSING`;
    }
    if (rest === '/issues') return `the issue tracker of ${repo.name}`;
    if (rest === '/releases') return `the releases of ${repo.name}`;
    const m = /^\/(blob|tree)\/main\/([^#]+)(?:#(.+))?$/.exec(rest);
    if (!m) return `an address in ${repo.name} this check does not know: not looked at`;
    const [, kind, file, heading] = m;
    const what = `${kind === 'tree' ? 'the folder' : 'the file'} ${file} in ${repo.name}${heading ? `, at the heading #${heading}` : ''}`;
    if (!repo.dir) return `${what}: not looked for (no checkout given)`;
    const target = join(repo.dir, file);
    if (!existsSync(target) || statSync(target).isDirectory() !== (kind === 'tree')) {
      fail(`${url}: ${repo.dir} has no ${kind === 'tree' ? 'folder' : 'file'} ${file}`);
      return `${what}: MISSING`;
    }
    if (heading && !headingIn(target, heading)) {
      fail(`${url}: ${file} has no heading that makes the anchor #${heading}`);
      return `${what}: the file is there, the heading is MISSING`;
    }
    return `${what}: found`;
  };
  console.log('\nAddresses the pages link to:');
  for (const [url, from] of [...links].sort()) console.log(`  ${url}\n      from ${[...new Set(from)].join(', ')}\n      leads to ${leadsTo(url)}`);
}

if (failures.length) {
  console.error(`\n${failures.length} problem${failures.length === 1 ? '' : 's'}:\n` + failures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log(`public/ holds ${present.length} files and keeps the site's promises: no script, nothing from another origin, every file in place.`);
