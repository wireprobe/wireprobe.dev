<p>
  <img src="public/assets/wireprobe-lockup-any.svg" alt="Wireprobe" height="66">
</p>

# wireprobe.dev

The site of [Wireprobe](https://github.com/wireprobe/wireprobe), the browser DevTools
extension for Laravel Livewire: what Wireprobe is, its documentation and guides, and its
privacy page.

## What the site promises

- **Plain files.** `public/` is the whole site: HTML pages, one stylesheet, one font file, the
  captures of the panel, and `sitemap.xml` and `robots.txt` for search engines.
- **No script.** Not one line of JavaScript runs on any page.
- **Nothing from anywhere else.** No analytics, no cookie, no font service, no CDN. Every file a
  page loads is in `public/`. Each page also says so to the browser: its
  Content-Security-Policy allows the site's own stylesheet, images and font and nothing else.
- **Light and dark** follow the reader's system. The pages work at phone width.

`node check.mjs` verifies all of this, and fails if any of it stops being true.

## Layout

| Path | What it is |
|---|---|
| `public/` | The built site, committed. What is here is what is served; no build runs at deploy. |
| `src/config.mjs` | The things that change: the two store buttons, the links, the footer's optional lines. |
| `src/docs/extension/`, `src/docs/companion/` | The documentation's text and captures: copies of the `docs/` folders of the extension's and the companion's repositories, made by `sync.mjs`. Not edited here. |
| `src/docs/pages.mjs` | Which file is which page: its address, and its title and description for search results. |
| `src/docs/source.json` | The commit each copy was made at, and the day each file last changed. Written by `sync.mjs`. |
| `src/assets/` | The stylesheet, the heading font with its licence, the captures. Copied to `public/` as they are. |
| `src/partials/lockup.svg` | The mark with the word Wireprobe, drawn in the text colour around it, for the pages. |
| `src/assets/wireprobe-lockup.svg`, `-dark.svg` | The same as files, for light and for dark grounds. |
| `src/assets/wireprobe-lockup-any.svg` | The same in one file for a ground that may be light or dark, on a light plate. This README's header. |
| `build.mjs` | Writes `public/`: the pages, `sitemap.xml` and `robots.txt`. |
| `docs.mjs` | Reads a documentation file into a page's heading and text. |
| `sync.mjs` | Copies the documentation from a checkout of each repository. |
| `check.mjs` | Checks `public/`. |
| `.github/workflows/pages.yml` | Runs the check on every push and pull request, and deploys `public/` from `main`. |

## Changing something

You need Node 20 or newer. The build has one dependency,
[marked](https://github.com/markedjs/marked), which reads the documentation's Markdown; it is
pinned to one version. The pages it helps write still carry no script.

```bash
npm ci             # once
node build.mjs     # write public/
node check.mjs     # verify it
```

Commit `src/` and `public/` together. `check.mjs` fails when `public/` is not what a fresh
build would write.

**When a store listing goes live:** in `src/config.mjs`, set that store's `live: true` and its
`url`, then build. Its button changes from "in review" to a link. The two stores are
independent.

**When the documentation changes:** the text lives in the `docs/` folder of
[the extension's repository](https://github.com/wireprobe/wireprobe/tree/main/docs) and of
[the companion's](https://github.com/wireprobe/companion/tree/main/docs), and is changed there.
With a checkout of each, at its `origin/main`:

```bash
node sync.mjs --extension /path/to/wireprobe --companion /path/to/companion
node build.mjs
node check.mjs --docs --extension /path/to/wireprobe --companion /path/to/companion
```

The sitemap gives each documentation page the day its file, or a capture it shows, last
changed in its repository; `sync.mjs` records those days.

A guide's page shows two days under its heading: the day it was published on the site, which
is `published` in `src/docs/pages.mjs`, and the day it last changed, the sitemap's day, when
that is later.

`sync.mjs` copies the files `src/docs/pages.mjs` lists and the captures they show. A new
Markdown file in either `docs/` folder stops it until the file has a line in
`src/docs/pages.mjs`. `check.mjs --docs` fails when a copy differs from its file by one byte.

A page is its file, word for word; the privacy page is `docs/privacy.md` of the extension.
Links between the files become links between the pages, and the line a companion file opens
with ("Part of the Wireprobe companion documentation.") is left out, since the list of pages
beside the text says so. The build understands the Markdown the
files use today (headings to the third level, paragraphs, lists, tables, code blocks, quotes,
captures, bold, italic, code and links) and stops on anything else, raw HTML included, so a
page cannot show something the stylesheet has no rule for.

**To see every address the pages link to,** and where each one leads:

```bash
node check.mjs --links
node check.mjs --links --extension /path/to/wireprobe --companion /path/to/companion
```

With a checkout of each repository, the check also looks for every file and heading the links
name, and fails if one is missing. A link from one page of the site to another is always
checked, with the heading it names.

## Deploying

The site is served by GitHub Pages at `https://wireprobe.dev`. A push to `main` runs `npm ci`
and `node check.mjs` and, when they pass, uploads `public/` as it is committed. Nothing is
built at deploy, and there is no `CNAME` file: the address is set in the repository's Pages
settings.

## The captures

Every picture of the panel is a real capture of Wireprobe over a demo application, taken at
twice its size and stored as lossless WebP. Below 600 px a page shows the panel's own narrow
layout instead of the wide one scaled down. None of them is a drawing.

## The font

Headings are set in [Outfit](https://github.com/Outfitio/Outfit-Fonts), weight 600, under the
SIL Open Font License 1.1. The file is served from the site itself, and its licence text is
beside it in `assets/fonts/OFL.txt`. Running text and code use the reader's system fonts.

## Disclaimer

Wireprobe is an independent project and an original work. It is not affiliated with Laravel or
Livewire.

## License

MIT — see [LICENSE](LICENSE).
