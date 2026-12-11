import data from './data.js?v=d41752bcde76';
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

function atlasSource(row, escape) {
  const task = row.performanceStatements[0]?.taskId;
  return `<details class="atlas-source"><summary>Atlas source · I${row.sourceRow}</summary><p class="source-lines">${escape(row.atlasSource)}</p>
    ${task?`<a href="#onet/${task}">Inspect O*NET task ${escape(task)}</a>`:''}</details>`;
}

export function renderCatalogReferences(row, escape) {
  const fields=[['J','Competency provenance',row.catalogProvenance],['K','Applications and papers',row.practiceExamples]];
  return fields.filter(([, ,text])=>text).map(([column,label,text])=>{
    const lines=text.split('\n').map(line=>/^https?:\/\/[^\s]+$/.test(line)?`<a href="${escape(line)}">Open cited source</a>`:escape(line));
    return `<details><summary>${label} · ${column}${row.sourceRow}</summary><p class="source-lines">${lines.join('<br>')}</p></details>`;
  }).join('');
}

function targetText(row, escape) {
  return row.discussedCriterion ? escape(row.discussedCriterion) : '<em>Open for team review</em>';
}

function historical(row, escape) {
  const suggestions = row.workbookSuggestions ?? [];
  return suggestions.length ? `<details><summary>Historical suggestions · G${row.sourceRow}</summary>
    <p>AI-generated material retained from the earlier draft.</p><ol>${suggestions.map(text=>`<li>${escape(text)}</li>`).join('')}</ol></details>` : '';
}

function renderReviewTarget(row, escape) {
  return `<section><h4>Team review target · F${row.sourceRow}</h4><p>${targetText(row, escape)}</p></section>`;
}

export function renderWorkbookNotes(row, escape, includeTarget = true) {
  const draft = row.draftCriterion ? `<section><h4>Draft performance criterion</h4><p>${escape(row.draftCriterion)}</p><small>Atlas criterion · H${row.sourceRow}</small></section>` : '';
  const role = row.draftRoleNote ? `<section><h4>Draft role note</h4><p>${escape(row.draftRoleNote)}</p></section>` : '';
  return (includeTarget ? renderReviewTarget(row, escape) : '') + draft + role + atlasSource(row, escape) + renderCatalogReferences(row, escape) + historical(row, escape);
}

export function renderPerformanceStatements(row, escape) {
  const published = row.performanceStatements.map(item =>
    `<section data-performance-id="${escape(item.id)}" class="performance-group"><h4>Performance statement</h4>${renderPerformanceContent(item, escape)}</section>`
  ).join('');
  return `<div class="performance-statements">${renderReviewTarget(row, escape)}${published}${renderWorkbookNotes(row, escape, false)}</div>`;
}

const reviewGroups = [
  {id:'target', label:'Team targets · F', matches:()=>true},
  {id:'discussed', label:'Recorded targets · F', matches:r=>Boolean(r.discussedCriterion)},
  {id:'draft', label:'Draft Atlas criteria · H', matches:r=>Boolean(r.draftCriterion)},
  {id:'mapped', label:'O*NET-mapped · H', matches:r=>r.performanceStatements.length>0},
  {id:'roles', label:'Draft role notes · H', matches:r=>Boolean(r.draftRoleNote)},
  {id:'suggestions', label:'Historical · G', matches:r=>r.workbookSuggestions?.length>0}
];

export function renderPerformanceReview(filter, escape) {
  const active = reviewGroups.find(g=>g.id===filter) ?? reviewGroups[0];
  const rows = data.competencies.filter(active.matches);
  const recorded = data.competencies.filter(r=>r.discussedCriterion).length;
  const nav = reviewGroups.map(g=>`<a href="#performance/${g.id}" ${active===g?'aria-current="page"':''}>${g.label} <b>${data.competencies.filter(g.matches).length}</b></a>`).join('');
  return `<main class="review-criteria"><header class="section-intro"><h1>Performance criteria</h1>
    <p>Record the team’s target in <strong>F</strong>. Compare the Atlas criterion in <strong>H</strong> with its source in <strong>I</strong>. Column G preserves historical suggestions.</p>
    <p><b>${recorded} of ${data.competencies.length} targets recorded</b> · ${data.competencies.length-recorded} open for review. <a href="${escape(data.competencySource.download)}" download>Download the review workbook</a></p></header>
    <nav class="review-filters" aria-label="Criterion status">${nav}</nav>
    <h2>${escape(active.label)}</h2>
    ${active.id==='suggestions'?'<p>These AI-generated suggestions are historical. Open a row to read the earlier wording.</p>':''}
    <div class="review-records">${rows.map(r=>{
      const criterion = r.draftCriterion ?? r.performanceStatements[0]?.criteria.join(' ') ?? '';
      return `<article><header><small>${escape(r.id.toUpperCase())} · ${escape(r.domainLabel)} · Row ${r.sourceRow}</small><h3><a href="#explore/${r.id}">${escape(r.label)}</a></h3></header>
        ${active.id==='suggestions'?historical(r,escape):`<section><strong>F${r.sourceRow} · Team review target</strong><p>${targetText(r,escape)}</p></section>
        <section><strong>H${r.sourceRow} · ${r.draftCriterion?'Draft Atlas criterion':'Atlas criterion'}</strong><p>${escape(criterion)}</p>
        ${r.draftRoleNote?`<p><b>Draft role note</b> · ${escape(r.draftRoleNote)}</p>`:''}${atlasSource(r,escape)}${renderCatalogReferences(r,escape)}</section>`}</article>`;
    }).join('')}</div>
    <p><a href="downloads/performance-review.csv" download>Download the column-by-column review (CSV)</a></p></main>`;
}

function prerequisitesFor(row) {
  return data.relationships.filter(edge => edge.relation === 'prerequisite' && edge.b === row.id);
}

export const knowledgeText = row => row.requiredKnowledge.join('\n');
export const prerequisitesText = row => prerequisitesFor(row).map(edge =>
  `${edge.a.toUpperCase()} · ${byCompetency.get(edge.a).label}\n${edge.note}\n${edge.scopeNote}`
).join('\n\n');
export const performanceText = row => [
  `Team review target · ${row.discussedCriterion || 'Open for team review'}`,
  ...row.performanceStatements.map(item => [item.statement, ...item.criteria, item.evidence].join('\n')),
  row.draftCriterion && `Draft Atlas criterion · ${row.draftCriterion}`,
  row.atlasSource, row.draftRoleNote && `Draft role note · ${row.draftRoleNote}`,
  ...(row.workbookSuggestions ?? []).map(text=>`Historical suggestion · ${text}`)
].filter(Boolean).join('\n\n');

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
