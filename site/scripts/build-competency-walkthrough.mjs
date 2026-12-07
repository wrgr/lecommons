import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';

const source = new URL('../src/competency-walkthrough/', import.meta.url);
const target = new URL('../public/practice/competencies/', import.meta.url);
const names = ['walkthrough.html', 'walkthrough.css', 'walkthrough.mjs', 'table-import.mjs',
  'narrative.json', 'framework.json', 'provenance.json', 'PROVENANCE.md'];
const [template, styles, walkthrough, importer, narrativeText, frameworkText, provenanceText, provenanceIntro] = await Promise.all(
  names.map(name => readFile(new URL(name, source), 'utf8')),
);
const framework = JSON.parse(frameworkText);
const narrative = JSON.parse(narrativeText);
const provenance = JSON.parse(provenanceText);
const atlas = JSON.parse(await readFile(new URL('../public/competencies/downloads/framework.json', import.meta.url), 'utf8'));
assert.equal(framework.version, atlas.version, 'The walkthrough and public Atlas must use the same release.');
assert.deepEqual(framework.competencies, atlas.competencies.map(({id, domain, subdomain, label, statement}) =>
  ({id, domain, subdomain, label, statement})));
const domainIds = new Set(framework.domains.map(d => d.id));
assert.deepEqual(new Set(Object.keys(narrative.profiles)), domainIds);
assert.deepEqual(narrative.case.stages.map(s => s.id), framework.stages.map(s => s.id));
assert.deepEqual(narrative.case.responsibilities.map(r => r.id), framework.responsibilities.map(r => r.id));
for (const step of narrative.case.stages) assert.ok(step.domains.every(id => domainIds.has(id)));
assert.equal(provenance.version, framework.version);
assert.deepEqual(new Set(Object.keys(provenance.statements)), new Set(framework.competencies.map(row => row.id)));
for (const row of atlas.competencies) {
  assert.ok(domainIds.has(row.domain) && row.label && row.statement);
  const sources = provenance.statements[row.id];
  assert.match(sources.matrixLines, /^L\d+-L\d+$/);
  assert.ok(sources.comparisonReferences.every(id => Object.hasOwn(provenance.references, id)));
  assert.match(sources.onetTask.id, /^\d+$/);
  assert.match(sources.onetTask.code, /^\d\d-\d{4}\.\d\d$/);
  const [performance] = row.performanceStatements;
  assert.equal(sources.onetTask.id, performance.taskId);
  assert.equal(sources.onetTask.code, performance.occupationCode);
}

const competencies = framework.competencies.map(row => {
  const sources = provenance.statements[row.id];
  const task = sources.onetTask;
  return {...row, sources: {
    matrix: `${provenance.matrixSnapshot}#${sources.matrixLines}`,
    comparisons: sources.comparisonReferences.map(id => provenance.references[id]),
    task: {...task, url: `https://www.onetonline.org/link/moreinfo/task/${task.id}?r=details&j=${task.code}`},
  }};
});

function writeSourceIndex() {
  const index = ['## Statement-by-statement sources', ''];
  for (const domain of framework.domains) {
    index.push(`### ${domain.label}`, '',
      '| Competency | Matrix wording | Original comparison references | O*NET task for the criterion |',
      '| --- | --- | --- | --- |');
    for (const row of competencies.filter(row => row.domain === domain.id)) {
      const {matrix, comparisons, task} = row.sources;
      const links = comparisons.map(r => `[${r.title}](${r.url})${r.accessNote ? ' †' : ''}`);
      index.push(`| ${row.label} | [${row.id}](${matrix}) | ${links.join(' · ') || 'None recorded'} | [${task.id} · ${task.occupation}](${task.url}) |`);
    }
    index.push('');
  }
  index.push('† The American Evaluation Association may restrict access to its PDF.', '');
  return index.join('\n');
}

const data = {...framework, competencies, narrative};
const parserImport = "import {parseCompetencyTable} from './table-import.mjs';";
assert.ok(walkthrough.startsWith(parserImport));
const inlineScript = importer + walkthrough.slice(parserImport.length);
assert.ok(!/<\/script/i.test(inlineScript));
const html = template.replace('/* WALKTHROUGH_STYLES */', () => styles)
  .replace('WALKTHROUGH_DATA', () => JSON.stringify(data).replace(/</g, '\\u003c'))
  .replace('/* WALKTHROUGH_SCRIPT */', () => inlineScript);
await mkdir(target, {recursive:true});
await Promise.all([
  writeFile(new URL('index.html', target), html),
  writeFile(new URL('PROVENANCE.md', target), `${provenanceIntro.trimEnd()}\n\n${writeSourceIndex()}`),
]);
