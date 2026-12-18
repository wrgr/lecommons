import {domainColor} from './model.js?v=25072f208051';
import data from './data.js?v=25072f208051';
export {relationLabel as relationshipLabel} from './model.js?v=25072f208051';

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
  const fields=[['Competency provenance',row.catalogProvenance],['Applications and papers',row.practiceExamples]];
  return fields.filter(([,text])=>text).map(([label,text])=>{
    const lines=text.split('\n').map(line=>/^https?:\/\/[^\s]+$/.test(line)?`<a href="${escape(line)}">Open cited source</a>`:escape(line));
    return `<details><summary>${label}</summary><p class="source-lines">${lines.join('<br>')}</p></details>`;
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
  return `<section><h4>Earlier team target · F${row.sourceRow}</h4><p>${targetText(row, escape)}</p></section>`;
}

export function renderWorkbookNotes(row, escape, includeTarget = true) {
  const draft = row.draftCriterion ? `<section><h4>Draft performance criterion</h4><p>${escape(row.draftCriterion)}</p><small>Atlas criterion · H${row.sourceRow}</small></section>` : '';
  const role = row.draftRoleNote ? `<section><h4>Draft role note</h4><p>${escape(row.draftRoleNote)}</p></section>` : '';
  return (includeTarget ? renderReviewTarget(row, escape) : '') + draft + role + atlasSource(row, escape) + historical(row, escape);
}

export function roleBlocks(row, escape) {
  const {member,engineer} = row.roleCriteria;
  const block = (title, lines, part) => lines.length ?
    `<div class="role-block ${part}"><strong>${title}</strong><ul>${lines.map(t=>`<li>${escape(t)}</li>`).join('')}</ul></div>` : '';
  return `<div class="role-pair">${block('New team member',member,'member')}${block('Learning engineer',engineer,'engineer')}</div>`;
}

export function roleSources(row, escape) {
  const {onet, catalog} = row.roleCriteria;
  return `<details class="role-source"><summary>O*NET and sources · ${escape(onet.fit)} comparison</summary>
    <p><a href="#onet/${onet.id}">O*NET task ${onet.id} · ${escape(onet.occupation)}</a></p>
    <p>${escape(onet.basis)}</p>
    <ul>${catalog.map(c=>`<li><a href="${escape(c.url)}">${escape(c.label)}</a></li>`).join('')}</ul>
    ${renderCatalogReferences(row,escape)}</details>`;
}

export function renderPerformanceStatements(row, escape) {
  const reference = row.performanceStatements.map(item =>
    `<section data-performance-id="${escape(item.id)}" class="performance-group"><h4>Performance statement</h4>${renderPerformanceContent(item, escape)}</section>`
  ).join('');
  return `<div class="performance-statements">${roleBlocks(row,escape)}${classification(row,escape)}${roleSources(row,escape)}
    <details class="role-history"><summary>December 11 evidence and review history</summary>
    ${reference}${renderWorkbookNotes(row,escape)}</details></div>`;
}

const proposal = data.classificationReview;
const classifications = proposal.groups.map(group=>({
  ...group, matches:row=>row.roleCriteria.proposedClassification===group.label
}));

function classification(row, escape) {
  const group=classifications.find(g=>g.matches(row));
  return `<a class="proposed-class ${group.id}" href="#performance/${group.id}">Proposed · ${escape(group.label)}</a>`;
}

function hiringGuide(filter, escape) {
  const selected = classifications.find(g=>g.id===filter);
  const categories = classifications.map(g=>{
    const n=data.competencies.filter(g.matches).length;
    return `<a class="proposed-class ${g.id}" href="#performance/${g.id}" ${g===selected?'aria-current="page"':''}>
      <strong>${escape(g.label)} · ${n}</strong><span>${escape(g.description)}</span></a>`;
  }).join('');
  return `<section class="hiring-guide">
    <nav aria-label="Proposed classifications">${categories}</nav>
    <p><strong>Delphi review</strong> · ${escape(proposal.question)}</p>
    <details ${selected?'':'open'}><summary>Example job requirements for a learning engineer</summary>
      <p>Ask candidates for an example of how they worked with others to improve learning. These five requirements bring together the proposed core.</p>
      <ul>
        <li>Frame a learning challenge in terms of learners, their setting and the performance they need to achieve.</li>
        <li>Apply learning sciences and human-centered engineering design to develop learning solutions.</li>
        <li>Define measurable outcomes and use evidence to evaluate and improve solutions.</li>
        <li>Coordinate contributions across disciplines and explain how they interact in the learning system.</li>
        <li>Exercise ethical judgment and justify decisions when evidence is incomplete.</li>
      </ul>
      <p>Add requirements for the work this person will own. A measurement role might include planning instrumentation (LE-007). A systems integration role might include coordinating integration (LE-086). Applicable ethical and legal duties always apply.</p>
    </details>
    <p><a href="#performance/hiring">Review the proposed core together</a> · <a href="#performance/all">All performance criteria</a></p>
  </section>`;
}

const reviewGroups = [
  ...classifications,
  {id:'hiring', label:'Proposed core', matches:r=>classifications.slice(0,2).some(g=>g.matches(r))},
  {id:'all', label:'All competencies', matches:()=>true},
  {id:'member', label:'Shared onboarding', matches:r=>r.roleCriteria.member.length},
  {id:'assigned',label:'No shared onboarding criterion', matches:r=>!r.roleCriteria.member.length},
  {id:'draft',label:'Proposed O*NET comparisons', matches:r=>r.roleCriteria.onet.fit==='Proposed'}
];

export function renderPerformanceReview(filter, escape) {
  const active = reviewGroups.find(g=>g.id===filter) ?? reviewGroups.find(g=>g.id==='all');
  const rows = data.competencies.filter(active.matches);
  const hiring = active.id==='hiring' || classifications.includes(active);
  const nav = reviewGroups.filter(g=>!classifications.includes(g)).map(g=>`<a href="#performance/${g.id}" ${active===g?'aria-current="page"':''}>${g.label} <b>${data.competencies.filter(g.matches).length}</b></a>`).join('');
  return `<main class="review-criteria"><header class="section-intro"><p class="eyebrow">${hiring?escape(proposal.status):'Draft for review'}</p><h1>${hiring?'Which competencies belong in a job description?':'Performance criteria by role'}</h1>
    ${hiring?`<p>Start with the eight competencies that define the practice and the four professional expectations. Select additional competencies to fit the position. This proposal has yet to be validated for hiring.</p>
    <p>Column I concerns learning engineer roles. Column F separately describes onboarding for new team members.</p>`:`
    <p>Start with the competency statement. What should a new team member understand and why? What does the learning engineer manage?</p>
    <p>Every competency has learning engineer criteria. A new team member section appears only for shared onboarding expectations. Other responsibilities depend on the assignment.</p>`}
    <div class="atlas-view-actions"><a href="${escape(data.roleReview.download)}" download>Review workbook · Excel</a><a href="downloads/performance-review.csv" download>Criteria and sources · CSV</a><a href="#onet">O*NET crosswalk</a></div></header>
    ${hiring ? hiringGuide(filter,escape) + `<h2>${escape(active.label)} · ${rows.length}</h2>` : `<nav class="review-filters" aria-label="Filter performance criteria">${nav}</nav>`}
    <nav class="review-domains" aria-label="Jump to domain">${data.domains.filter(d=>rows.some(r=>r.domain===d.id)).map(d=>`<button type="button" class="text-button" data-review-jump="role-${d.id}">${escape(d.label)}</button>`).join('')}</nav>
    ${data.domains.map(d=>{
      const group=rows.filter(r=>r.domain===d.id);
      return group.length ? `<section class="role-domain" style="--accent:${domainColor[d.id]}"><h2 tabindex="-1" id="role-${d.id}">${escape(d.label)}</h2>
        <div class="review-records">${group.map(r=>`<article>
          <header><small>${r.id.toUpperCase()} · ${escape(r.subdomain)}</small><h3><a href="#explore/${r.id}">${escape(r.label)}</a></h3></header>
          <p class="role-statement">${escape(r.statement)}</p>
          ${roleBlocks(r,escape)}${classification(r,escape)}${roleSources(r,escape)}
        </article>`).join('')}</div></section>` : '';
    }).join('')}</main>`;
}

function prerequisitesFor(row) {
  return data.relationships.filter(edge => edge.relation === 'prerequisite' && edge.b === row.id);
}

export const knowledgeText = row => row.requiredKnowledge.join('\n');
export const prerequisitesText = row => prerequisitesFor(row).map(edge =>
  `${edge.a.toUpperCase()} · ${byCompetency.get(edge.a).label}\n${edge.note}\n${edge.scopeNote}`
).join('\n\n');
export const performanceText = row => [
  ...row.roleCriteria.member.map(t=>'New team member · '+t),
  ...row.roleCriteria.engineer.map(t=>'Learning engineer · '+t),
  row.roleCriteria.sources
].join('\n');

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
