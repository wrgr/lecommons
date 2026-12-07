import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const source = new URL('../src/competency-walkthrough/', import.meta.url);
const target = new URL('../public/practice/competencies/', import.meta.url);
const names = ['walkthrough.html','walkthrough.css','walkthrough.mjs','table-import.mjs','narrative.json','framework.json'];
const [template, styles, walkthrough, importer, narrativeText, frameworkText] = await Promise.all(
  names.map(name => readFile(new URL(name, source), 'utf8')),
);
const framework = JSON.parse(frameworkText);
const narrative = JSON.parse(narrativeText);
const domainIds = new Set(framework.domains.map(d => d.id));
assert.deepEqual(new Set(Object.keys(narrative.profiles)), domainIds);
assert.deepEqual(narrative.case.stages.map(s => s.id), framework.stages.map(s => s.id));
assert.deepEqual(narrative.case.responsibilities.map(r => r.id), framework.responsibilities.map(r => r.id));
for (const step of narrative.case.stages) assert.ok(step.domains.every(id => domainIds.has(id)));
for (const row of framework.competencies) assert.ok(domainIds.has(row.domain) && row.label && row.statement);
const data = {...framework, narrative};
const parserImport = "import {parseCompetencyTable} from './table-import.mjs';";
assert.ok(walkthrough.startsWith(parserImport));
const inlineScript = importer + walkthrough.slice(parserImport.length);
assert.ok(!/<\/script/i.test(inlineScript));
const html = template.replace('/* WALKTHROUGH_STYLES */', () => styles)
  .replace('WALKTHROUGH_DATA', () => JSON.stringify(data).replace(/</g, '\\u003c'))
  .replace('/* WALKTHROUGH_SCRIPT */', () => inlineScript);
await mkdir(target, {recursive:true});
await writeFile(new URL('index.html', target), html);
