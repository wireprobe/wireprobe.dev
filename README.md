<p>
  <img src="public/assets/wireprobe-lockup-any.svg" alt="Wireprobe" height="66">
</p>

# wireprobe.dev

The site of [Wireprobe](https://github.com/wireprobe/wireprobe), the browser DevTools
extension for Laravel Livewire. Two pages: what Wireprobe is, and its privacy page.

## What the site promises

- **Plain files.** `public/` is the whole site: three HTML pages, one stylesheet, one font
  file, and the captures of the panel.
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
| `src/privacy.md` | The privacy page's text: a copy of `docs/privacy.md` from the extension's repository. |
| `src/assets/` | The stylesheet, the heading font with its licence, the captures. Copied to `public/` as they are. |
| `src/partials/lockup.svg` | The mark with the word Wireprobe, drawn in the text colour around it, for the pages. |
| `src/assets/wireprobe-lockup.svg`, `-dark.svg` | The same as files, for light and for dark grounds. |
| `src/assets/wireprobe-lockup-any.svg` | The same in one file for a ground that may be light or dark, on a light plate. This README's header. |
| `build.mjs` | Writes `public/`. No dependencies. |
| `check.mjs` | Checks `public/`. No dependencies. |
| `.github/workflows/pages.yml` | Runs the check on every push and pull request, and deploys `public/` from `main`. |

## Changing something

You need Node 20 or newer, and nothing else.

```bash
node build.mjs     # write public/
node check.mjs     # verify it
```

Commit `src/` and `public/` together. `check.mjs` fails when `public/` is not what a fresh
build would write.

**When a store listing goes live:** in `src/config.mjs`, set that store's `live: true` and its
`url`, then build. Its button changes from "in review" to a link. The two stores are
independent.

**When the privacy text changes:** the canonical text is
[`docs/privacy.md`](https://github.com/wireprobe/wireprobe/blob/main/docs/privacy.md) in the
extension's repository. Copy that file over `src/privacy.md`, build, and check the copy:

```bash
node check.mjs --privacy /path/to/wireprobe/docs/privacy.md
```

The page is that file, word for word. The build understands the Markdown it uses today
(headings, paragraphs, bullet lists, bold, italic, code and links) and stops on anything else,
so the page cannot drift from the file without someone noticing.

**To see every address the pages link to,** and where each one leads:

```bash
node check.mjs --links
node check.mjs --links --extension /path/to/wireprobe --companion /path/to/companion
```

With a checkout of each repository, the check also looks for every file and heading the links
name, and fails if one is missing.

## Deploying

The site is served by GitHub Pages at `https://wireprobe.dev`. A push to `main` runs
`node check.mjs` and, when it passes, uploads `public/` as it is committed. Nothing is built at
deploy, and there is no `CNAME` file: the address is set in the repository's Pages settings.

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
