import data from './data.js?v=25072f208051';
import {escape, byId, relationLabel, relatedTo, placementLabel} from './model.js?v=25072f208051';
import {renderPerformanceStatements,renderCompetencyRequirements} from './performance-view.js?v=25072f208051';

const headings = ['Domain','Subdomain','Competency title','Competency statement'];
export const coreRows = (rows, detail=false) => [
  detail ? [...headings,'New team member','Learning engineer','O*NET & sources','Proposed classification'] : headings,
  ...rows.map(row => {
    const base = [row.domainLabel,row.subdomain,row.label,row.statement];
    const {member,engineer,sources} = row.roleCriteria;
    const bullets = lines=>lines.map(t=>'• '+t).join('\n');
    return detail ? [...base,bullets(member),bullets(engineer),sources,row.roleCriteria.proposedClassification] : base;
  })
];
export const coreCSV = (rows, detail=false) => coreRows(rows,detail).map(values => values.map(s => '"' + s.replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n';
export const coreTSV = (rows, detail=false) => coreRows(rows,detail).map(values => values.map(s => /[\t\r\n"]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s).join('\t')).join('\n') + '\n';
export const option = (value, label, current) => `<option value="${escape(value)}"${String(value) === String(current) ? ' selected' : ''}>${escape(label)}</option>`;
export const linkToRow = row => `<a href="#explore/${row.id}">${escape(row.label)}</a>`;

export function renderMatrix(rows, detail = false) {
  return `<main class="explorer-main current-matrix"><div class="section-intro"><h1>Competency matrix</h1></div>
    <section class="flat-matrix"><div class="sheet-caption"><span>${rows.length} of ${data.competencies.length} competencies</span><a href="downloads/role-criteria.xlsx" download>Role criteria and sources</a><a href="downloads/core-competency-matrix.xlsx" download>Excel</a><button class="text-button" id="copy-matrix">Copy visible rows</button><button class="text-button" id="csv-matrix">Download visible CSV</button></div>
    <label class="matrix-detail-toggle"><input id="matrix-detail" type="checkbox" ${detail?'checked':''}> Show role criteria and sources</label>
    <div class="flat-sheet-scroll hierarchy-matrix-scroll" tabindex="0" role="region" aria-label="Competency matrix"><table class="flat-sheet competency-sheet current-sheet"><thead><tr>${headings.map(h=>`<th scope="col">${h}</th>`).join('')}${detail?'<th scope="col">Role criteria and sources</th>':''}</tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${escape(r.domainLabel)}</td><td>${escape(r.subdomain)}</td><th scope="row">${linkToRow(r)}</th><td>${escape(r.statement)}</td>${detail?`<td>${renderPerformanceStatements(r,escape)}</td>`:''}</tr>`).join('')}</tbody></table></div>
    ${rows.length?'':'<p class="empty">No competencies match these filters. <button id="empty-reset" class="text-button">Reset filters</button></p>'}</section></main>`;
}

export function renderInventory(rows, groupedOpen = false) {
  return `<main class="core-page current-core"><div class="section-intro"><h1>Competencies by domain</h1><p>Select a competency for its role criteria, evidence, and connections.</p></div>
  <div class="atlas-view-actions"><a href="#explore">View as a matrix</a><button class="text-button" id="grouped-open">${groupedOpen?'Collapse domains':'Expand domains'}</button></div>
  ${data.domains.map(d=>{
    const group = rows.filter(r=>r.domain===d.id);
    if (!group.length) return '';
    return `<details class="current-domain" ${groupedOpen?'open':''}><summary><span>${escape(d.label)}</span><small>${group.length} competencies</small></summary><p>${escape(d.description)}</p>${data.subdomains.filter(s=>s.domain===d.id).map(s=>{
      const member=group.filter(r=>r.subdomainId===s.id);
      return member.length?`<section><h3>${escape(s.name)}</h3><p class="muted">${escape(s.description)}</p><ul>${member.map(r=>`<li>${linkToRow(r)}<p>${escape(r.statement)}</p></li>`).join('')}</ul></section>`:'';
    }).join('')}</details>`;
  }).join('')}${rows.length?'':'<p>No matching competencies.</p>'}</main>`;
}

export function renderInspector(row, decision = {}, returnHash = '#explore') {
  const decisionOptions = ['Open','Keep','Revise','Merge candidate','Needs evidence'];
  const placements = (items, all, kind) => items.map(p=>{
    const label=all.find(item=>item.id===p.id).label;
    const type=row.primary.kind===kind&&row.primary.id===p.id?'Primary':row.primary.kind==='across'&&kind==='step'?'Across-cycle foundation':'Additional application';
    return `<li><a href="#cycle/${p.id}">${escape(label)}</a> · ${type}<p>${escape(p.note)}</p></li>`;
  }).join('');
  const edges=relatedTo(row.id);
  const links=edges.map(edge=>{
    const other=byId.get(edge.a===row.id?edge.b:edge.a);
    return `<li><strong>${relationLabel(edge,row.id)}</strong> · ${linkToRow(other)}<p>${escape(edge.note)}</p><p class="muted">${escape(edge.scopeNote)}</p></li>`;
  }).join('');
  return `<main class="current-inspector"><a href="${escape(returnHash)}">← Back to ${returnHash.startsWith('#flower')?'ring and wedges':returnHash.startsWith('#scenarios')?'scenario':returnHash.startsWith('#cycle')?'learning cycle':returnHash.startsWith('#core')?'competency list':returnHash.startsWith('#onet')?'O*NET crosswalk':returnHash.startsWith('#performance')?'performance criteria':returnHash.startsWith('#ontology')?'ontology':'matrix'}</a>
    <header class="section-intro"><p class="eyebrow">${escape(row.domainLabel)} · ${escape(row.subdomain)}</p><h1>${escape(row.label)}</h1><p class="definition">${escape(row.statement)}</p><small>${row.id.toUpperCase()} · ${row.reviewId}</small></header>
    <section><h2>Performance criteria by role</h2>${renderPerformanceStatements(row,escape)}</section>${renderCompetencyRequirements(row,escape)}
    <section><h2>Cycle placement</h2><p>Primary placement · ${escape(placementLabel(row.primary))}</p><ul>${placements(row.stagePlacements,data.stages,'step')}${placements(row.responsibilityPlacements,data.responsibilities,'responsibility')}</ul></section>
    <p><a href="evidence.html#${escape(row.id)}">Open catalog passages and applications for this competency</a></p>
    <section><h2>Related competencies</h2>${links?`<ul>${links}</ul>`:'<p>No scoped connections are recorded.</p>'}<a href="#graph/${row.id}">Open the knowledge graph</a> · <a href="#ontology/${row.id}/Competency">Inspect the ontology</a></section>
    <details class="review-editor"><summary>Your review notes</summary><label>Decision<select data-decision="${row.id}">${decisionOptions.map(v=>option(v,v,decision.status||'Open')).join('')}</select></label><label>Notes<textarea data-notes="${row.id}">${escape(decision.notes)}</textarea></label><button id="export-notes" class="text-button">Download your notes</button></details></main>`;
}
