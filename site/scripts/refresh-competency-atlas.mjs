import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const checkout = process.argv[2];
assert.ok(checkout, 'Pass the path to the Learning Engineering Atlas checkout.');
const git = (...args) => execFileSync('git', ['-C', resolve(checkout), ...args]);
const revision = process.argv[3] ?? git('rev-parse', 'HEAD').toString().trim();
assert.match(revision, /^[a-f0-9]{40}$/);
const overlay = new URL('../src/competency-atlas/', import.meta.url);
const supported = new Set(JSON.parse(await readFile(new URL('public-files.json', overlay), 'utf8')));
const files = git('ls-tree', '-r', '--name-only', '-z', revision, '--', 'dist/').toString().split('\0')
  .filter(file => supported.has(file.slice('dist/'.length)) || /^dist\/downloads\/domain-d\d+\.html$/.test(file));
const manifest = JSON.parse(git('show', `${revision}:.openai/hosting.json`));
assert.equal(manifest.static.directory, 'dist');
const required = ['index.html', 'data.js', 'downloads/framework.json', 'downloads/core-competency-matrix.xlsx',
  'downloads/learning-engineering-framework.xlsx', 'downloads/performance-statements.csv', 'downloads/onet-tasks.csv'];
assert.ok(required.every(file => files.includes(`dist/${file}`)), 'Atlas build files are missing.');

const framework = JSON.parse(git('show', `${revision}:dist/downloads/framework.json`));
const canonicalWalkthrough = git('show', `${revision}:dist/ccc.html`).toString();
const walkthroughSource = new URL('../src/competency-walkthrough/', import.meta.url);
// Both sites use the same navigation, map definitions, and rendering code. LE Commons supplies its own page shell.
const sharedFiles = ['walkthrough.mjs', 'walkthrough.css', 'table-import.mjs', 'review-data.mjs', 'narrative.json'];
const sharedAssets = sharedFiles.map(name => [name, git('show', `${revision}:scripts/ccc/${name}`)]);
const shell = new URL('walkthrough.html', walkthroughSource);
const publicTemplate = await readFile(shell, 'utf8');
const canonicalTemplate = git('show', `${revision}:scripts/ccc/walkthrough.html`).toString();
const reviewLayout = /<\/header>([\s\S]*?)<footer\b/;
const sharedLayout = canonicalTemplate.match(reviewLayout);
assert.ok(sharedLayout && reviewLayout.test(publicTemplate), 'Cannot locate walkthrough layout between masthead and footer.');
sharedAssets.push(['walkthrough.html', publicTemplate.replace(reviewLayout, () => sharedLayout[0])]);
const browserModel = git('show', `${revision}:dist/data.js`).toString().match(/^export default (.+);\s*$/m);
assert.equal(framework.title, 'Learning Engineering Atlas');
assert.ok(browserModel, 'Atlas browser model is missing.');
assert.deepEqual(JSON.parse(browserModel[1]), framework, 'Rebuild the Atlas exports and browser model before publication.');
const roleFile = framework.roleReview.download;
const originalWorkbook = git('show', `${revision}:dist/${roleFile}`);
const digest = contents => createHash('sha256').update(contents).digest('hex');
assert.equal(digest(originalWorkbook), framework.roleReview.sha256);
const workbook = execFileSync('python3', [fileURLToPath(new URL('./public-role-workbook.py', import.meta.url))],
  {input: originalWorkbook});
framework.roleReview.sha256 = digest(workbook);
const [home, homeStyles, cycleExplorer, cycleStyles] = await Promise.all(
  ['home-view.js', 'home.css', 'cycle-explorer.js', 'cycle.css'].map(file => readFile(new URL(file, overlay), 'utf8')),
);
const assetVersion = createHash('sha256').update([revision, home, homeStyles, cycleExplorer, cycleStyles].join('\n')).digest('hex').slice(0, 12);
const versionModules = content => content.replace(/(^(?:import|export)\s.+?\sfrom\s['"]\.\/[^'"]+\.js)(['"])/gm, `$1?v=${assetVersion}$2`);

function replaceRequired(content, original, replacement) {
  assert.ok(content.includes(original), `The Atlas public view could not find ${original}.`);
  return content.replace(original, replacement);
}

const target = fileURLToPath(new URL('../public/competencies/', import.meta.url));
const origin = 'https://lecommons.org';
const atlasUrl = `${origin}/competencies/`;
const walkthroughPath = '/practice/competencies/';
const walkthroughUrl = origin + walkthroughPath;
const assets = new Map(files.map(file => {
  const name = file.slice('dist/'.length);
  let content = git('show', `${revision}:${file}`);
  if (name === roleFile) content = workbook;
  if (name === 'downloads/framework.json') content = JSON.stringify(framework, null, 2) + '\n';
  if (name === 'data.js') content = content.toString().replace(/^(export default ).+;$/m, (_, prefix) => prefix + JSON.stringify(framework) + ';');
  if (name === 'index.html') {
    content = content.toString().replace(/(style\.css|app\.js)\?v=[^\"]+/g, `$1?v=${assetVersion}`)
      .replace('</head>', `<link rel="canonical" href="${atlasUrl}">\n<meta name="atlas-source-commit" content="${revision}">\n</head>`)
      .replace('<footer><span>Learning Engineering Atlas</span>', `<footer><a href="${origin}/">Learning Engineering Commons</a>`);
  }
  if (name === 'home-view.js') content = home;
  if (name === 'style.css') content = `${content}\n${homeStyles}\n${cycleStyles}`;
  if (name === 'flower.js') {
    content = replaceRequired(content.toString(), "import {cycleSVG,renderCycleExplorer} from './cycle-view.js';",
      "import {cycleSVG} from './cycle-view.js';\nimport {renderPublicCycleExplorer as renderCycleExplorer} from './cycle-explorer.js';");
    content = replaceRequired(content, 'Six technical steps and two continuing responsibilities. Select a segment to see the competencies and evidence for that work. <a href="ccc.html#systems">',
      'Choose a step and a domain to see the competencies that apply. <a href="/practice/competencies/#systems">');
  }
  if (name === 'app.js') {
    content = replaceRequired(content.toString(), "import {cycleContext,cycleSVG,renderCycleWork} from './cycle-view.js';",
      "import {cycleContext,cycleSVG,renderCycleWork} from './cycle-view.js';\nimport {updatePublicCycleSelectors} from './cycle-explorer.js';");
    content = replaceRequired(content, `  const context=app.querySelector('#cycle-context');if(context)context.value=selection;
  const domain=app.querySelector('#cycle-domain');if(domain)domain.value=ring.cycleScope?'wedges':ring.cycleDomain;
  for(const node of app.querySelectorAll('.cycle-wheel [data-flower-stage], .cycle-wheel [data-cycle-responsibility]')) {
    node.setAttribute('aria-pressed',String((node.dataset.cycleResponsibility??node.dataset.flowerStage)===selection));
  }`,
      "  updatePublicCycleSelectors(app, selection, ring.cycleScope ? 'wedges' : ring.cycleDomain);");
    content = replaceRequired(content, '  const d=node.dataset;',
      "  const d=node.dataset;\n  if(d.cycleDomain!==undefined){chooseCycleDomain(d.cycleDomain);return;}");
  }
  if (name === 'ccc.html') {
    content = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Competency walkthrough</title><link rel="canonical" href="${walkthroughUrl}"><script>location.replace("${walkthroughPath}" + location.search + location.hash);</script><noscript><meta http-equiv="refresh" content="0;url=${walkthroughPath}"></noscript></head><body><a href="${walkthroughPath}">Open the guided competency walkthrough</a></body></html>\n`;
  } else if (name.endsWith('.html') || (name.endsWith('.js') && name !== 'data.js')) {
    // Atlas links can carry a specific map or chapter. Send public visitors straight to that same view.
    content = content.toString().replace(/(["'`])(?:\.\/)?ccc\.html(?=[#?"'`])/g, `$1${walkthroughPath}`);
  }
  return [name, name.endsWith('.js') && name !== 'data.js' ? versionModules(content.toString()) : content];
}));
assets.set('cycle-explorer.js', versionModules(cycleExplorer));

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
await Promise.all(sharedAssets.map(([name, contents]) => writeFile(new URL(name, walkthroughSource), contents)));
execFileSync(process.execPath, [fileURLToPath(new URL('./build-competency-walkthrough.mjs', import.meta.url))]);
const publicWalkthrough = await readFile(new URL('../public/practice/competencies/index.html', import.meta.url), 'utf8');

// Release-specific content and navigation must agree across hosts. Only the URL, storage key and shell are local.
function sharedWalkthroughData(html) {
  const match = html.match(/<script type="application\/json" id="walkthrough-data">([\s\S]*?)<\/script>/);
  assert.ok(match, 'Missing embedded walkthrough data.');
  const {atlasUrl, atlasBase, storageKey, version, ...data} = JSON.parse(match[1]);
  for (const row of data.competencies) {
    if (row.sources?.matrix) row.sources.matrix = new URL(row.sources.matrix, 'https://example.org/').hash;
  }
  return data;
}
assert.ok(isDeepStrictEqual(sharedWalkthroughData(canonicalWalkthrough), sharedWalkthroughData(publicWalkthrough)),
  'Walkthrough data differs from the selected Atlas commit. Check its prepared model and rebuild the canonical release.');
for (const section of [/<style>([\s\S]*?)<\/style>/, /<script type="module">([\s\S]*?)<\/script>/]) {
  const canonical = canonicalWalkthrough.match(section);
  assert.ok(canonical && canonical[1] === publicWalkthrough.match(section)?.[1],
    'Walkthrough navigation or styles differ from the canonical build.');
}
console.log(`Refreshed ${assets.size} public Atlas files from ${revision}.`);
