// Reads the documentation: the Markdown files in src/docs/ and the page table beside them,
// into the pieces build.mjs puts on a page. One dependency, `marked`, which reads the Markdown;
// the HTML is written here.
//
// A page is its file, word for word. Four things change on the way:
//   - a link to another documentation file, in either repository, becomes the address of that
//     page on this site, with the heading it names;
//   - a capture is served from this site, with its size stated, and is a link to its own file;
//   - a heading is followed by a # that links to it;
//   - the line that says which documentation a file is part of is left out: on the site the
//     list of pages beside the text says so.
// The build knows the Markdown the files use today and stops on anything else, so a page cannot
// show something the stylesheet has no rule for.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import config from './src/config.mjs';
import { INDEXES, PAGES, REPOS } from './src/docs/pages.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const DOCS = join(here, 'src', 'docs');
export const IMAGES = 'images';
export { INDEXES, PAGES, REPOS };

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A heading's anchor as GitHub writes it: lower case, punctuation dropped, spaces to hyphens.
// The files link to each other's headings by these, so the pages carry the same ones.
export const anchor = (heading) => heading.replace(/`|\*/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

// ── the table, held to its own rules ───────────────────────────────────────────────────────────
const byFile = new Map(PAGES.map((p) => [`${p.repo}:${p.file}`, p]));
{
  const paths = [...PAGES, ...Object.values(INDEXES)].map((p) => p.path);
  for (const p of PAGES) {
    if (!REPOS[p.repo]) throw new Error(`src/docs/pages.mjs: ${p.file} names a repository this site does not know: ${p.repo}`);
    if (Boolean(p.guide) !== Boolean(p.tags)) throw new Error(`src/docs/pages.mjs: ${p.file}: a guide has tags, and only a guide has them`);
    if (Boolean(p.guide) !== (p.published !== undefined)) throw new Error(`src/docs/pages.mjs: ${p.file}: a guide has the day it was published, and only a guide has one`);
    if (p.guide && (!/^\d{4}-\d{2}-\d{2}$/.test(p.published) || Number.isNaN(Date.parse(p.published)))) throw new Error(`src/docs/pages.mjs: ${p.file}: published is a day, as 2026-12-18`);
  }
  for (const path of paths) if (!/^([a-z0-9-]+\/)+$/.test(path)) throw new Error(`src/docs/pages.mjs: ${path} is not an address this site can serve`);
  if (new Set(paths).size !== paths.length) throw new Error('src/docs/pages.mjs: two pages share an address');
  if (byFile.size !== PAGES.length) throw new Error('src/docs/pages.mjs: one file is listed twice');
}

// From a page to the site's root, as the pages write their own addresses.
export const rootOf = (path) => '../'.repeat(path.split('/').filter(Boolean).length);
// The file's address in its repository, for the line that names a page's source.
export const sourceOf = (page) => `${config.links[REPOS[page.repo].key]}/blob/main/docs/${page.file}`;

// ── captures ───────────────────────────────────────────────────────────────────────────────────
// Where a capture named by a file is: `target` is its path inside the repository's docs folder.
const imageTarget = (page, href) => {
  const target = posix.normalize(posix.join(posix.dirname(page.file), href));
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || !target.startsWith(`${IMAGES}/`) || !target.endsWith('.webp')) throw new Error(`docs/${page.file}: a picture this build does not know: ${href} (a WebP file under docs/${IMAGES}/ is what it serves)`);
  return target;
};
const publicImage = (repo, target) => `assets/docs/${repo}/${target.slice(IMAGES.length + 1)}`;
// The size a WebP file states in its first bytes.
export const webpSize = (bytes) => {
  if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP') return null;
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (kind === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  return null;
};
// Every capture the copies hold, as [its file, its path in public/].
const walk = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)])) : []);
export const docImages = () => Object.keys(REPOS).flatMap((repo) => walk(join(DOCS, repo, IMAGES)).map((file) => [file, publicImage(repo, posix.join(IMAGES, relative(join(DOCS, repo, IMAGES), file).split('\\').join('/')))]));

// ── what a file names ──────────────────────────────────────────────────────────────────────────
const each = (tokens, visit) => {
  for (const t of tokens ?? []) {
    visit(t);
    each(t.tokens, visit);
    for (const item of t.items ?? []) each(item.tokens, visit);
    for (const cell of [...(t.header ?? []), ...(t.rows ?? []).flat()]) each(cell.tokens, visit);
  }
};
// The captures a Markdown text shows, as paths inside its repository's docs folder.
export const imagesOf = (page, md) => {
  const found = new Set();
  each(marked.lexer(md), (t) => t.type === 'image' && found.add(imageTarget(page, t.href)));
  return [...found];
};

// The day a page's text last changed in its repository: its file's day or a later one of a
// capture it shows, as `node sync.mjs` recorded them.
let recorded;
export const changedOn = (page) => {
  recorded ??= JSON.parse(readFileSync(join(DOCS, 'source.json'), 'utf8'));
  const days = recorded[page.repo]?.files ?? {};
  const all = [page.file, ...imagesOf(page, readFileSync(join(DOCS, page.repo, page.file), 'utf8'))].map((file) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(days[file] ?? '')) throw new Error(`src/docs/source.json has no day for ${page.repo}/${file}: run node sync.mjs`);
    return days[file];
  });
  return all.sort().at(-1);
};

// ── links ──────────────────────────────────────────────────────────────────────────────────────
// The address of a documentation file on this site, from the page that links to it.
const toPage = (from, repo, file, hash, href) => {
  const target = byFile.get(`${repo}:${file}`) ?? (repo === 'extension' && file === 'README.md' ? INDEXES.docs : null);
  if (!target) throw new Error(`docs/${from.file}: links to ${href}, and ${file} has no page in src/docs/pages.mjs`);
  return target === from ? hash || '#content' : `${rootOf(from.path)}${target.path}${hash}`;
};
const link = (from, href) => {
  if (href.startsWith('#')) return href;
  for (const [repo, { key }] of Object.entries(REPOS)) {
    const docs = `${config.links[key]}/blob/main/docs/`;
    if (href.startsWith(docs)) {
      const [file, hash = ''] = href.slice(docs.length).split(/(?=#)/);
      return toPage(from, repo, file, hash, href);
    }
  }
  if (/^https:\/\//.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/')) throw new Error(`docs/${from.file}: a link this build does not know: ${href}`);
  const [path, hash = ''] = href.split(/(?=#)/);
  const target = posix.normalize(posix.join(posix.dirname(from.file), path));
  // Out of the docs folder: a file of the repository itself, which stays where it is.
  if (target.startsWith('../')) {
    if (target.startsWith('../../')) throw new Error(`docs/${from.file}: a link that leaves the repository: ${href}`);
    return `${config.links[REPOS[from.repo].key]}/blob/main/${target.slice(3)}${hash}`;
  }
  return toPage(from, from.repo, target, hash, href);
};

// The line a file opens with to say where it belongs, on GitHub, where no list stands beside it.
const PART_OF = /^Part of the \[[^\]]+\]\(\.\.\/README\.md\) documentation\.$/;

// ── Markdown to HTML ───────────────────────────────────────────────────────────────────────────
// Thirteen kinds of block and inline, which is what the files use. Anything else stops the build.
const unknown = (page, t) => new Error(`docs/${page.file}: ${t.type === 'html' ? 'raw HTML' : `a ${t.type}`} is not something this build has a style for: ${JSON.stringify((t.raw ?? '').slice(0, 60))}`);

export const render = (page) => {
  const file = join(DOCS, page.repo, page.file);
  if (!existsSync(file)) throw new Error(`src/docs/${page.repo}/${page.file} is missing: run node sync.mjs`);
  const root = rootOf(page.path);
  const headings = [];
  let heading = '';

  const shot = (t) => {
    const target = imageTarget(page, t.href);
    const copy = join(DOCS, page.repo, target);
    if (!existsSync(copy)) throw new Error(`src/docs/${page.repo}/${target} is missing: run node sync.mjs`);
    const size = webpSize(readFileSync(copy));
    if (!size) throw new Error(`src/docs/${page.repo}/${target}: its size cannot be read`);
    // Every capture is taken at twice the size it is shown at.
    const src = `${root}${publicImage(page.repo, target)}`;
    return { src, img: `<img src="${src}" width="${Math.round(size.width / 2)}" height="${Math.round(size.height / 2)}" alt="${esc(t.text)}" loading="lazy">` };
  };
  const image = (t) => shot(t).img;
  // A capture on a line of its own is a figure, and a link to its file: at full size the panel's
  // own text is readable, which on a phone it is not.
  const figure = (t) => `<figure><a href="${shot(t).src}">${shot(t).img}</a></figure>`;
  const inline = (tokens) =>
    tokens
      .map((t) => {
        if (t.type === 'text') return t.escaped ? t.text : esc(t.text);
        if (t.type === 'strong') return `<strong>${inline(t.tokens)}</strong>`;
        if (t.type === 'em') return `<em>${inline(t.tokens)}</em>`;
        if (t.type === 'codespan') return `<code>${esc(t.text)}</code>`;
        if (t.type === 'link') return `<a href="${esc(link(page, t.href))}"${t.title ? ` title="${esc(t.title)}"` : ''}>${inline(t.tokens)}</a>`;
        if (t.type === 'image') return image(t);
        throw unknown(page, t);
      })
      .join('');
  const cell = (tag, c) => {
    if (c.align) throw new Error(`docs/${page.file}: a table column with an alignment, which this build has no style for`);
    return `<${tag}>${inline(c.tokens)}</${tag}>`;
  };
  const blocks = (tokens, top = false) =>
    tokens
      .map((t, i) => {
        if (t.type === 'space') return '';
        if (t.type === 'heading') {
          if (t.depth === 1) {
            if (!top || i !== 0) throw new Error(`docs/${page.file}: the h1 is the first line of a file, and a file has one`);
            heading = inline(t.tokens);
            return '';
          }
          if (t.depth > 3 || !top) throw new Error(`docs/${page.file}: a heading this build has no style for: ${t.text}`);
          const id = anchor(t.text);
          if (!id || headings.some((h) => h.id === id)) throw new Error(`docs/${page.file}: two headings make the anchor #${id}`);
          headings.push({ depth: t.depth, id, html: inline(t.tokens) });
          // The # after a heading is its own address, for the pointer; the list above the text
          // serves the keyboard.
          return `<h${t.depth} id="${id}">${inline(t.tokens)} <a class="hash" href="#${id}" aria-hidden="true" tabindex="-1">#</a></h${t.depth}>`;
        }
        if (t.type === 'paragraph' && top && PART_OF.test(t.raw.trim())) return '';
        if (t.type === 'paragraph') return t.tokens.length === 1 && t.tokens[0].type === 'image' ? figure(t.tokens[0]) : `<p>${inline(t.tokens)}</p>`;
        // The words of a list item that has no blank line in it.
        if (t.type === 'text' && !top) return inline(t.tokens);
        if (t.type === 'list') {
          if (t.items.some((item) => item.task)) throw new Error(`docs/${page.file}: a task list, which this build has no style for`);
          const tag = t.ordered ? 'ol' : 'ul';
          return `<${tag}${t.ordered && t.start !== 1 ? ` start="${t.start}"` : ''}>${t.items.map((item) => `<li>${blocks(item.tokens)}</li>`).join('\n')}</${tag}>`;
        }
        if (t.type === 'table') return `<div class="table"><table><thead><tr>${t.header.map((c) => cell('th', c)).join('')}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c) => cell('td', c)).join('')}</tr>`).join('\n')}</tbody></table></div>`;
        if (t.type === 'code') return `<pre${t.lang ? ` data-lang="${esc(t.lang)}"` : ''}><code>${esc(t.text)}</code></pre>`;
        if (t.type === 'blockquote') return `<blockquote>${blocks(t.tokens)}</blockquote>`;
        throw unknown(page, t);
      })
      .filter(Boolean)
      .join('\n');

  const html = blocks(marked.lexer(readFileSync(file, 'utf8')), true);
  if (!heading) throw new Error(`docs/${page.file}: no h1`);
  return { heading, html, headings };
};
