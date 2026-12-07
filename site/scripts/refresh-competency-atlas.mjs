import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir, readdir, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const checkout = process.argv[2];
assert.ok(checkout, 'Pass the path to the Learning Engineering Atlas checkout.');
const git = (...args) => execFileSync('git', ['-C', resolve(checkout), ...args]);
const revision = git('rev-parse', 'HEAD').toString().trim();
const files = git('ls-tree', '-r', '--name-only', '-z', revision, '--', 'dist/').toString().split('\0').filter(Boolean);
const manifest = JSON.parse(git('show', `${revision}:.openai/hosting.json`));
assert.equal(manifest.static.directory, 'dist');
assert.ok(files.includes('dist/downloads/framework.json') && files.includes('dist/index.html'), 'Atlas build files are missing.');

const target = fileURLToPath(new URL('../public/competencies/', import.meta.url));
const origin = 'https://lecommons.org';
const atlasUrl = `${origin}/competencies/`;
const walkthroughUrl = `${origin}/practice/competencies/`;
const assets = new Map(files.map(file => {
  const name = file.slice('dist/'.length);
  let content = git('show', `${revision}:${file}`);
  if (name === 'index.html') {
    content = content.toString().replace('</head>', `<link rel="canonical" href="${atlasUrl}">\n<meta name="atlas-source-commit" content="${revision}">\n</head>`)
      .replace('<footer><span>Learning Engineering Atlas</span>', `<footer><a href="${origin}/">Learning Engineering Commons</a>`);
  }
  if (name === 'home-view.js') {
    content = content.toString().replace('href="ccc.html">Open CCC walkthrough</a>',
      `href="${walkthroughUrl}">Open CCC walkthrough</a><a class="atlas-secondary" href="#onet">Browse O*NET criteria</a>`);
  }
  if (name === 'ccc.html') {
    content = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Competency walkthrough</title><meta http-equiv="refresh" content="0;url=${walkthroughUrl}"><link rel="canonical" href="${walkthroughUrl}"></head><body><a href="${walkthroughUrl}">Open the guided competency walkthrough</a></body></html>\n`;
  }
  return [name, content];
}));

await mkdir(target, {recursive: true});
for (const [name, content] of assets) {
  const path = join(target, name);
  await mkdir(dirname(path), {recursive: true});
  await writeFile(path, content);
}
for (const item of await readdir(target, {recursive: true, withFileTypes: true})) {
  if (!item.isDirectory()) {
    const path = join(item.parentPath, item.name);
    if (!assets.has(path.slice(target.length))) await rm(path);
  }
}
console.log(`Refreshed ${assets.size} public Atlas files from ${revision}.`);
