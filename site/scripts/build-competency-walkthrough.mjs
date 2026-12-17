import assert from 'node:assert/strict';
import {prepareReview} from '../src/competency-walkthrough/review-data.mjs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';

const source = new URL('../src/competency-walkthrough/', import.meta.url);
const target = new URL('../public/practice/competencies/', import.meta.url);
const names = ['walkthrough.html', 'walkthrough.css', 'walkthrough.mjs', 'table-import.mjs',
  'narrative.json', 'PROVENANCE.md'];
const [template, styles, walkthrough, importer, narrativeText, provenanceIntro] = await Promise.all(
  names.map(name => readFile(new URL(name, source), 'utf8')),
);
const narrative = JSON.parse(narrativeText);
const atlas = JSON.parse(await readFile(new URL('../public/competencies/downloads/framework.json', import.meta.url), 'utf8'));
const {version, domains, stages, responsibilities} = atlas;
const domainIds = new Set(domains.map(d => d.id));
assert.deepEqual(new Set(Object.keys(narrative.profiles)), domainIds);
assert.deepEqual(narrative.case.stages.map(s => s.id), stages.map(s => s.id));
assert.deepEqual(narrative.case.responsibilities.map(r => r.id), responsibilities.map(r => r.id));
for (const step of narrative.case.stages) assert.ok(step.domains.every(id => domainIds.has(id)));
const systemFlow = JSON.parse(await readFile(new URL('../public/competencies/downloads/system-flow.json', import.meta.url), 'utf8'));
const prepared = prepareReview(atlas, systemFlow, 'https://lecommons.org/competencies/', narrative.maps);

function writeSourceIndex() {
  const index = ['## Statement-by-statement sources', ''];
  for (const domain of domains) {
    index.push(`### ${domain.label}`, '',
      '| Competency | Matrix wording | Original comparison references | O*NET comparison and catalog sources |',
      '| --- | --- | --- | --- |');
    for (const row of prepared.competencies.filter(row => row.domain === domain.id)) {
      const {matrix, comparisons} = row.sources;
      const {onet: task, catalog, row: workbookRow} = row.roleCriteria;
      const links = comparisons.map(r => `[${r.title}](${r.url})${r.accessNote ? ' †' : ''}`);
      const taskLink = [`[${task.id} · ${task.fit} · ${task.occupation}](${task.url})`, ...catalog.map(c => `[${c.label}](${c.url})`)].join('<br>');
      index.push(`| ${row.label} | [${row.id}](${matrix})${workbookRow ? `<br>Criteria · row ${workbookRow}` : ''} | ${links.join(' · ') || 'None recorded'} | ${taskLink} |`);
    }
    index.push('');
  }
  index.push('† The American Evaluation Association may restrict access to its PDF.', '');
  return index.join('\n');
}

const data = {version, domains, stages, responsibilities, ...prepared, narrative, atlasBase: '/competencies/',
  storageKey: 'learning-engineering-competencies-presentation-table'};
const parserImport = "import {parseCompetencyTable} from './table-import.mjs';";
assert.ok(walkthrough.startsWith(parserImport));
const inlineScript = importer + walkthrough.slice(parserImport.length);
assert.ok(!/<\/script/i.test(inlineScript));
const updated = atlas.lastUpdated;
const lastUpdated = updated ? `<span>Last updated <time datetime="${updated}">${new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'America/New_York',
}).format(new Date(updated))} ET</time></span>` : '';
const html = template.replace('<!-- LAST_UPDATED -->', () => lastUpdated)
  .replace('/* WALKTHROUGH_STYLES */', () => styles)
  .replace('WALKTHROUGH_DATA', () => JSON.stringify(data).replace(/</g, '\\u003c'))
  .replace('/* WALKTHROUGH_SCRIPT */', () => inlineScript);
await mkdir(target, {recursive:true});
await Promise.all([
  writeFile(new URL('index.html', target), html),
  writeFile(new URL('PROVENANCE.md', target), `${provenanceIntro.trimEnd().replace('ATLAS_VERSION', version)}\n\n${writeSourceIndex()}`),
]);
