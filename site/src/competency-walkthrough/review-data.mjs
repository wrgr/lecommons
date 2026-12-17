// Assemble the reviewer evidence and counts from the same release as the matrix.
import assert from 'node:assert/strict';

export function prepareReview(atlas, flow, base, guide) {
  const references = new Map(atlas.references.map(item => [item.id, item]));
  const tasks = new Map(atlas.onetTasks.map(item => [item.id, item]));
  const competencies = atlas.competencies.map(row => {
    const {id, domain, subdomain, label, statement, sourceRow, draftCriterion, draftRoleNote, discussedCriterion, criterionSource} = row;
    const comparisons = row.referenceIds.map(key => {
      const item = references.get(key);
      assert.ok(item, `Missing reference ${key} for ${id}`);
      return {title: item.title.replace('Framework,2nd', 'Framework, 2nd'), url: item.documentUrl ?? item.url,
        accessNote: key === 'aea-evaluator' ? 'Publisher access may be restricted.' : undefined};
    });
    const performance = row.performanceStatements.map(item => {
      const task = tasks.get(item.taskId);
      assert.ok(task, `Missing O*NET task ${item.taskId} for ${id}`);
      assert.equal(task.code, item.occupationCode);
      assert.match(task.id, /^\d+$/);
      assert.match(task.code, /^\d\d-\d{4}\.\d\d$/);
      return {criteria: item.criteria, fit: item.fit, task: {id: task.id, occupation: task.occupation,
        url: `https://www.onetonline.org/link/moreinfo/task/${task.id}?r=details&j=${task.code}`}};
    });
    const cycleChoices = row.primary.kind === 'across'
      ? atlas.stages.filter(step => row.stages.includes(step.id))
      : [...atlas.stages, ...atlas.responsibilities].filter(place => place.id === row.primary.id);
    assert.ok(cycleChoices.length, 'Missing cycle placement for ' + id);
    return {id, domain, subdomain, label, statement, sourceRow, roleCriteria: row.roleCriteria, performance, draftCriterion, criterionSource,
      cycleChoices: cycleChoices.map(({id, label}) => ({id, label})),
      scopedClaims: atlas.relationships.filter(edge => edge.a === id || edge.b === id).length,
      atlasSource: row.atlasSource, catalogProvenance: row.catalogProvenance, practiceExamples: row.practiceExamples,
      draftRoleNote, discussedCriterion, workbookSuggestions: row.workbookSuggestions ?? [],
      sources: {comparisons, task: performance[0]?.task, matrix: base + '#explore/' + id,
        workbookRow: `${atlas.competencySource.sheet.trim()} · row ${sourceRow}`}};
  });
  const sample = flow.edges.find(edge => edge.from === 'le-047' && edge.to === 'le-017');
  assert.ok(sample, 'The readiness-to-evaluation example must be present in the published handoffs.');
  assert.deepEqual(new Set(competencies.map(row => row.id)), new Set(flow.nodes.map(row => row.id)));
  const nodeIds = new Set(flow.nodes.map(row => row.id));
  for (const edge of flow.edges) assert.ok(nodeIds.has(edge.from) && nodeIds.has(edge.to), 'A handoff points outside the matrix.');
  const flowEdges = flow.edges.map(({from, to, input, inferred, note}) => ({from, to, input, inferred, note}));
  const managementPath = [['le-098', 'le-100'], ['le-031', 'le-100'], ['le-100', 'le-087']];
  const readiness = atlas.competencies.find(row => row.id === 'le-047');
  assert.equal(readiness.primary.kind, 'step');
  assert.ok(atlas.stages.some(s => s.id === readiness.primary.id && s.label === 'Verify and Validate'));
  assert.ok(atlas.competencies.find(row => row.id === 'le-100')?.responsibilities.includes('lead'));
  const claims = atlas.relationships.filter(edge => edge.a === 'le-043' && edge.b === readiness.id);
  for (const type of ['support', 'prerequisite']) assert.ok(claims.some(e => e.relation === type && e.scopeNote));
  const fields = {domain: readiness.domain, step: readiness.primary.id, row: readiness.sourceRow,
    task: readiness.performanceStatements[0]?.taskId, product: sample.input,
    handoffs: flow.edges.length, relationships: atlas.relationships.length};
  const resolve = text => text.replace(/\{(\w+)\}/gu, (_, key) => {
    assert.ok(fields[key] !== undefined, 'Missing map guide field: ' + key);
    return String(fields[key]);
  });
  assert.equal(new Set(guide.map(map => map.id)).size, guide.length, 'Each map needs a distinct bookmark.');
  const maps = guide.map(map => ({...map, example: resolve(map.example),
    links: map.links.map(([route, label]) => [resolve(route), resolve(label)])}));
  return {competencies, maps, flow: {
    edges: flowEdges,
    outputs: Object.fromEntries(flow.nodes.map(node => [node.id, node.output])),
    externalInputs: flow.externalInputs,
    managementExample: managementPath.every(([from, to]) => flow.edges.some(edge => edge.from === from && edge.to === to)),
  }, review: {
    mapped: competencies.filter(row => row.performance.length).length,
    drafts: competencies.filter(row => row.draftCriterion).length,
    discussed: competencies.filter(row => row.discussedCriterion).length,
    roles: competencies.filter(row => row.draftRoleNote).length,
    suggestions: competencies.reduce((total, row) => total + row.workbookSuggestions.length, 0),
    handoffs: flow.edges.length, inferredHandoffs: flow.edges.filter(edge => edge.inferred).length,
    relationships: atlas.relationships.length, handoffExample: sample.input,
    workbook: atlas.roleReview.download,
    shared: competencies.filter(c => c.roleCriteria.member.length).length,
  }};
}
