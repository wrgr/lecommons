import data from './data.js?v=877cedd4d746';
export {relationLabel as relationshipLabel} from './model.js';

const byCompetency = new Map(data.competencies.map(row => [row.id, row]));
const byTask = new Map(data.onetTasks.map(task => [String(task.id), task]));
const bySpecialist = new Map(data.specialists.map(role => [role.id, role]));

export function renderPerformanceContent(item, escape) {
  const task = byTask.get(String(item.taskId));
  return `<p>${escape(item.statement)}</p>
    <div class="performance-criteria"><strong>Performance criterion</strong>
    <ul>${item.criteria.map(criterion => `<li>${escape(criterion)}</li>`).join('')}</ul></div>
    <p><strong>Example evidence</strong> · ${escape(item.evidence)}</p>
    <details><summary>Occupational basis · O*NET task ${escape(item.taskId)}</summary>
      ${task ? `<blockquote>${escape(task.statement)}</blockquote>` : ''}
      <p>${escape(item.fit)} mapping · ${escape(item.mappingBasis)}</p>
      <p><a href="${escape(item.occupationUrl)}">${escape(item.occupation)} (${escape(item.occupationCode)}) · O*NET OnLine</a>${task ? ` · <a href="#onet/${escape(task.id)}">View task mapping in the Atlas</a>` : ''}</p>
    </details>`;
}

export function renderPerformanceStatements(row, escape) {
  const published = row.performanceStatements.map(item =>
    `<section data-performance-id="${escape(item.id)}" class="performance-group"><h4>Performance statement</h4>${renderPerformanceContent(item, escape)}</section>`
  ).join('');
  const draft = row.draftCriterion ? `<h4>Draft performance criterion</h4><p>${escape(row.draftCriterion)}</p><p class="muted">Source · ${escape(row.criterionSource)} No O*NET task is mapped.</p>` : '';
  const discussed = row.discussedCriterion ? `<h4>Team-discussed criterion</h4><p>${escape(row.discussedCriterion)}</p>` : '';
  const role = row.draftRoleNote ? `<h4>Draft role note</h4><p>${escape(row.draftRoleNote)}</p>` : '';
  return `<div class="performance-statements">${published}${draft}${discussed}${role}</div>`;
}

function prerequisitesFor(row) {
  return data.relationships.filter(edge => edge.relation === 'prerequisite' && edge.b === row.id);
}

export const knowledgeText = row => row.requiredKnowledge.join('\n');
export const prerequisitesText = row => prerequisitesFor(row).map(edge =>
  `${edge.a.toUpperCase()} · ${byCompetency.get(edge.a).label}\n${edge.note}\n${edge.scopeNote}`
).join('\n\n');
export const performanceText = row => row.performanceStatements.map(item =>
  [item.statement, ...item.criteria, item.evidence, `O*NET task ${item.taskId} · ${item.occupation}`].join('\n')
).join('\n\n');

export function renderKnowledge(row, escape) {
  return `<ul>${row.requiredKnowledge.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
}

export function renderPrerequisites(row, escape) {
  const edges = prerequisitesFor(row);
  if (!edges.length) return '<p class="muted">The Atlas records no prerequisite for this competency.</p>';
  return `<ul>${edges.map(edge => `<li>
    <button class="text-button" data-select="${edge.a}">${escape(byCompetency.get(edge.a).label)}</button>
    <p>${escape(edge.note)}</p><p class="muted">${escape(edge.scopeNote)}</p></li>`).join('')}</ul>`;
}

export function renderCompetencyRequirements(row, escape, {external = true} = {}) {
  const roles = (row.specialistIds ?? []).map(id => bySpecialist.get(id)).filter(Boolean);
  const specialists = external && roles.length ? `<details><summary>Specialist contributions</summary>
    <ul>${roles.map(role => `<li><strong>${escape(role.label)}</strong>${role.description ? ` · ${escape(role.description)}` : ''}</li>`).join('')}</ul>
    <a href="#references/${row.domain}">Domain expertise and references</a></details>` : '';
  const ownership = row.ownership ? `<p><strong>Role of the learning engineer</strong> · ${escape(row.ownership)}</p>` : '';
  return `${ownership}<details><summary>Required knowledge</summary>${renderKnowledge(row, escape)}</details>
    <details><summary>Scoped prerequisites</summary>${renderPrerequisites(row, escape)}</details>${specialists}`;
}
