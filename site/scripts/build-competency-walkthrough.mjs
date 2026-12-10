import assert from 'node:assert/strict';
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
const references = new Map(atlas.references.map(reference => [reference.id, reference]));
const tasks = new Map(atlas.onetTasks.map(task => [task.id, task]));
const competencies = atlas.competencies.map(row => {
  const {id, domain, subdomain, label, statement, sourceRow} = row;
  assert.ok(domainIds.has(domain) && label && statement);
  const comparisons = row.referenceIds.map(referenceId => {
    const reference = references.get(referenceId);
    assert.ok(reference, `Missing comparison reference ${referenceId} for ${id}`);
    return {title: reference.title.replace('Framework,2nd', 'Framework, 2nd'), url: reference.documentUrl ?? reference.url,
      accessNote: referenceId === 'aea-evaluator' ? 'Publisher access may be restricted.' : undefined};
  });
  const [performance] = row.performanceStatements;
  const task = performance ? tasks.get(performance.taskId) : null;
  if (performance) {
    assert.ok(task, `Missing O*NET task ${performance.taskId} for ${id}`);
    assert.equal(task.code, performance.occupationCode);
    assert.match(task.id, /^\d+$/);
    assert.match(task.code, /^\d\d-\d{4}\.\d\d$/);
  }
  return {id, domain, subdomain, label, statement, sourceRow, sources: {
    matrix: `https://lecommons.org/competencies/#explore/${encodeURIComponent(id)}`,
    workbookRow: atlas.competencySource && sourceRow ? `${atlas.competencySource.file} · ${atlas.competencySource.sheet} row ${sourceRow}` : undefined,
    comparisons, task: task ? {id: task.id, occupation: task.occupation,
      url: `https://www.onetonline.org/link/moreinfo/task/${task.id}?r=details&j=${task.code}`} : null,
  }};
});

function writeSourceIndex() {
  const index = ['## Statement-by-statement sources', ''];
  for (const domain of domains) {
    index.push(`### ${domain.label}`, '',
      '| Competency | Matrix wording | Original comparison references | O*NET task for the criterion |',
      '| --- | --- | --- | --- |');
    for (const row of competencies.filter(row => row.domain === domain.id)) {
      const {matrix, comparisons, task, workbookRow} = row.sources;
      const links = comparisons.map(r => `[${r.title}](${r.url})${r.accessNote ? ' †' : ''}`);
      const taskLink = task ? `[${task.id} · ${task.occupation}](${task.url})` : 'Pending review';
      index.push(`| ${row.label} | [${row.id}](${matrix})${workbookRow ? `<br>${workbookRow}` : ''} | ${links.join(' · ') || 'None recorded'} | ${taskLink} |`);
    }
    index.push('');
  }
  index.push('† The American Evaluation Association may restrict access to its PDF.', '');
  return index.join('\n');
}

const data = {version, domains, stages, responsibilities, competencies, narrative};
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
