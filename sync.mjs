// Copies the documentation from the two repositories that own it into src/docs/.
//
//   node sync.mjs --extension <dir> --companion <dir>
//
// Each <dir> is a checkout of that repository. The copy is every file src/docs/pages.mjs lists
// and every capture those files show, byte for byte, into src/docs/extension/ and
// src/docs/companion/. src/docs/source.json records the commit each copy was made at and the
// day each file last changed there, which is the date the site states for the page.
//
// The site shows what the repositories show, so a checkout must be at its origin/main with no
// change under docs/. A Markdown file in a docs folder that has no page stops the copy: add it
// to src/docs/pages.mjs, so a new document is never left off the site without anyone deciding so.
//
// Then: node build.mjs, node check.mjs, and commit src/ and public/ together.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOCS, PAGES, REPOS, imagesOf } from './docs.mjs';

export const RECORD = join(DOCS, 'source.json');
// The one Markdown file with no page of its own: the site writes its own index.
const NO_PAGE = { extension: ['README.md'], companion: [] };

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]));

// What one repository's docs folder holds for the site: each file's bytes and the day it last
// changed, by its path inside the folder. `problems` says what stops a copy.
export const snapshot = (repo, dir) => {
  const docs = join(dir, 'docs');
  const files = new Map();
  const problems = [];
  const add = (path, from) => {
    if (files.has(path)) return true;
    if (!existsSync(join(docs, path))) return problems.push(`${dir} has no docs/${path}${from ? `, which docs/${from} shows` : ', which src/docs/pages.mjs lists'}`) && false;
    files.set(path, { bytes: readFileSync(join(docs, path)), date: git(dir, 'log', '-1', '--format=%cs', '--', `docs/${path}`) });
    return true;
  };
  for (const page of PAGES.filter((p) => p.repo === repo)) {
    if (!add(page.file)) continue;
    for (const picture of imagesOf(page, files.get(page.file).bytes.toString('utf8'))) add(picture, page.file);
  }
  for (const file of existsSync(docs) ? walk(docs) : []) {
    const path = relative(docs, file).split('\\').join('/');
    if (path.endsWith('.md') && !files.has(path) && !NO_PAGE[repo].includes(path)) problems.push(`docs/${path} in ${REPOS[repo].name} has no page: add it to src/docs/pages.mjs`);
  }
  return { commit: git(dir, 'rev-parse', 'HEAD'), files, problems };
};

// The record as it is written: sorted, so the same copy always writes the same file.
export const record = (snapshots) => `${JSON.stringify(Object.fromEntries(Object.keys(REPOS).map((repo) => [repo, { commit: snapshots[repo].commit, files: Object.fromEntries([...snapshots[repo].files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, { date }]) => [path, date])) }])), null, 2)}\n`;

export const given = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = [];
  const snapshots = {};
  for (const repo of Object.keys(REPOS)) {
    const dir = given(`--${repo}`);
    if (!dir || !existsSync(join(dir, '.git'))) {
      problems.push(`--${repo} <dir>: a checkout of ${REPOS[repo].name} is needed${dir ? `, and ${dir} is not one` : ''}`);
      continue;
    }
    if (git(dir, 'status', '--porcelain', '--', 'docs')) problems.push(`${dir}: docs/ has changes that are not committed`);
    if (git(dir, 'rev-parse', 'HEAD') !== git(dir, 'rev-parse', 'refs/remotes/origin/main')) problems.push(`${dir}: it is not at origin/main, so its docs may not be what the repository shows`);
    snapshots[repo] = snapshot(repo, dir);
    problems.push(...snapshots[repo].problems);
  }
  if (problems.length) {
    console.error(`nothing copied. ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n` + problems.map((p) => `  - ${p}`).join('\n'));
    process.exit(1);
  }
  for (const repo of Object.keys(REPOS)) {
    rmSync(join(DOCS, repo), { recursive: true, force: true });
    for (const [path, { bytes }] of snapshots[repo].files) {
      mkdirSync(dirname(join(DOCS, repo, path)), { recursive: true });
      writeFileSync(join(DOCS, repo, path), bytes);
    }
    console.log(`${repo}: ${snapshots[repo].files.size} files from ${snapshots[repo].commit.slice(0, 7)}`);
  }
  writeFileSync(RECORD, record(snapshots));
  console.log('src/docs/ is the two docs folders. Next: node build.mjs, then node check.mjs');
}
