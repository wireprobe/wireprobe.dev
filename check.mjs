// Checks what public/ holds against the site's promises. No dependencies; Node 20 or newer.
//
//   node check.mjs                          everything below
//   node check.mjs --privacy <file>         also compare src/privacy.md with the extension's
//                                           docs/privacy.md, byte for byte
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
// 4. Every file a page refers to exists.
// 5. The font's licence is served beside the font.
// 6. Every page states its own address on this site, once. The not-found page has none.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS, ROOT, pages } from './build.mjs';
import config from './src/config.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'public');
const failures = [];
const fail = (message) => failures.push(message);
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));

// 1. public/ matches a fresh build.
const built = pages();
const copied = [...walk(join(here, 'src', ASSETS)).map((f) => [f, join(ASSETS, relative(join(here, 'src', ASSETS), f))]), ...walk(join(here, 'src', ROOT)).map((f) => [f, relative(join(here, 'src', ROOT), f)])];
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
const local = (from, ref) => {
  const clean = ref.split('#')[0].split('?')[0];
  if (!clean) return;
  const target = clean.startsWith('/') ? join(out, clean) : join(dirname(join(out, from)), clean);
  const file = clean.endsWith('/') || (existsSync(target) && statSync(target).isDirectory()) ? join(target, 'index.html') : target;
  if (!existsSync(file)) fail(`${from}: refers to ${ref}, which is not in public/`);
};
for (const path of present.filter((p) => p.endsWith('.html'))) {
  const html = readFileSync(join(out, path), 'utf8');
  for (const [pattern, what] of [
    [/<script\b/i, 'a script'],
    [/<(iframe|frame|object|embed|form)\b/i, 'a frame, an embed or a form'],
    [/\son[a-z]+\s*=/i, 'an inline event handler'],
    [/<meta[^>]+http-equiv\s*=\s*["']?refresh/i, 'a redirect'],
    [/<base\b/i, 'a base address'],
  ]) if (pattern.test(html)) fail(`${path}: carries ${what}`);
  // The page's own address. It names this site and makes the browser fetch nothing.
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
  const address = `${config.url}/${path.replace(/index\.html$/, '')}`;
  if (path === '404.html') {
    if (canonical.length) fail(`${path}: states an address, and it has none of its own`);
  } else if (canonical.length !== 1 || canonical[0] !== address) fail(`${path}: must state its address once, as ${address}`);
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

// 5. The licence travels with the font.
for (const path of present.filter((p) => /\.woff2?$/.test(p))) if (!present.includes(join(dirname(path), 'OFL.txt'))) fail(`${path}: its licence text is not beside it`);

// --privacy <file>: the mirror's source is the extension's file, byte for byte.
const at = process.argv.indexOf('--privacy');
if (at !== -1) {
  const canonical = process.argv[at + 1];
  if (!canonical || !existsSync(canonical)) fail(`--privacy: no file at ${canonical}`);
  else if (!readFileSync(canonical).equals(readFileSync(join(here, 'src/privacy.md')))) fail(`src/privacy.md differs from ${canonical}: copy the file again and rebuild`);
  else console.log(`src/privacy.md is ${canonical}, byte for byte`);
}

// --links: every outside address, and where it leads. An address into one of the two
// repositories names a page, a folder, or a file and perhaps a heading in it. Given a checkout
// (--extension <dir>, --companion <dir>), the folder, the file and the heading must be there.
if (process.argv.includes('--links')) {
  const given = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
  const repos = [
    { base: config.links.repo, name: 'the extension\u2019s repository', dir: given('--extension') },
    { base: config.links.companion, name: 'the companion\u2019s repository', dir: given('--companion') },
  ];
  for (const repo of repos) if (repo.dir && !existsSync(join(repo.dir, '.git'))) fail(`--links: ${repo.dir} is not a checkout of ${repo.name}`);
  // A heading's anchor as GitHub writes it: lower case, punctuation dropped, spaces to hyphens.
  const anchor = (heading) => heading.replace(/`|\*/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
  const leadsTo = (url) => {
    const store = config.stores.find((s) => s.live && s.url === url);
    if (store) return `the listing at ${store.name}: not looked at`;
    const repo = repos.find((r) => url === r.base || url.startsWith(`${r.base}/`));
    if (!repo) return 'another site: not looked at';
    const rest = url.slice(repo.base.length);
    if (rest === '') return `the page of ${repo.name}`;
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
    if (heading && !readFileSync(target, 'utf8').split('\n').some((line) => /^#{1,6}\s/.test(line) && anchor(line.replace(/^#+\s/, '')) === heading)) {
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
