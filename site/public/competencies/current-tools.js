import data from './data.js?v=b959d65b8f32';
import {byId, escape} from './model.js?v=b959d65b8f32';
import {linkToRow} from './matrix.js?v=b959d65b8f32';

const links = [
  ['/practice/competencies/','CCC walkthrough','Step through the domains, cycle, and competencies with a worked example.'],
  ['#cycle','Learning engineering cycle','Explore six technical steps and two continuing responsibilities.'],
  ['#coverage','Cycle coverage','Compare primary and additional placements by domain.'],
  ['#graph','Competency connections','Follow support, overlap, and scoped prerequisites.'],
  ['#references','Specialist references','Find external expertise and the competencies it informs.'],
  ['#scenarios','Practice scenarios','Work through decisions using competencies and their evidence.'],
  ['#objectives','Priority explorer','Set your priorities for a particular project.'],
  ['#performance','Performance criteria','Compare the two roles and inspect the sources for each competency.'],
  ['system-flow.html','System flow','Trace incoming and outgoing work on the full graph.'],
  ['flow.html','Flow','Look up the inputs and outputs of one competency.'],
  ['#ontology','Ontology','Inspect relationships, identifiers, and validation rules.'],
  ['#onet','O*NET task crosswalk','Find the occupational tasks behind the Atlas’s performance statements.'],
  ['#sources','Sources and downloads','Access the current framework, source tasks, and exports.'],
  ['#notes','Your review notes','Review and export notes saved in this browser.']
];
export function renderTools() {
  return `<main class="tools-page"><div class="section-intro"><h1>Atlas tools</h1></div><div class="current-tools-grid">${links.map(([url,title,desc])=>`<a href="${url}"><strong>${title}</strong><span>${desc}</span></a>`).join('')}</div></main>`;
}
export function renderCoverage(domain, stage) {
  const contexts = [...data.stages.map(s=>({...s,kind:'step'})), ...data.responsibilities.map(s=>({...s,kind:'responsibility'}))];
  const belongs=(c,x)=>x.kind==='step'?c.stages.includes(x.id):c.responsibilities.includes(x.id);
  const primary=(c,x)=>c.primary.kind===x.kind&&c.primary.id===x.id;
  const selected=contexts.find(x=>String(x.id)===String(stage));
  const subset=domain?data.competencies.filter(c=>c.domain===domain):data.competencies;
  const rows=selected?subset.filter(c=>belongs(c,selected)):[];
  const foundations=data.competencies.filter(c=>c.primary.kind==='across');
  return `<main class="coverage-page"><div class="section-intro"><h1>Cycle coverage</h1><p>Each cell gives the number of primary placements followed by all applicable competencies. Select a cell to inspect its members and their rationale.</p></div><div class="atlas-view-actions"><a href="#cycle">Explore the cycle</a><a href="downloads/cycle-realignment.xlsx" download>Download crosswalk</a></div>
    <div class="flat-sheet-scroll"><table class="flat-sheet current-coverage"><thead><tr><th scope="col">Domain</th>${contexts.map(x=>`<th scope="col"><a href="#coverage/all/${x.id}">${escape(x.label)}</a></th>`).join('')}</tr></thead><tbody>${[...data.domains,{id:'all',label:'All domains'}].map(d=>{
      const group=data.competencies.filter(c=>d.id==='all'||c.domain===d.id);
      return `<tr><th scope="row">${escape(d.label)}</th>${contexts.map(x=>`<td><a href="#coverage/${d.id}/${x.id}" aria-label="${escape(d.label+' · '+x.label)}">${group.filter(c=>primary(c,x)).length} / ${group.filter(c=>belongs(c,x)).length}</a></td>`).join('')}</tr>`;
    }).join('')}</tbody></table></div><p class="muted">${foundations.length} competencies have their primary placement across the cycle and count only in the steps where an application is documented.</p>
    ${selected?`<section><h2>${escape(data.domains.find(d=>d.id===domain)?.label||'All domains')} · ${escape(selected.label)}</h2>${rows.length?`<ul>${rows.map(c=>{const p=(selected.kind==='step'?c.stagePlacements:c.responsibilityPlacements).find(p=>p.id===selected.id);return `<li>${linkToRow(c)} · ${primary(c,selected)?'Primary':c.primary.kind==='across'&&selected.kind==='step'?'Across-cycle foundation':'Additional application'}<p>${escape(p.note)}</p></li>`;}).join('')}</ul>`:'<p>No placement is recorded for this combination.</p>'}</section>`:''}
    <details><summary>Foundations used throughout the cycle</summary><ul>${foundations.map(c=>`<li>${linkToRow(c)}</li>`).join('')}</ul></details></main>`;
}
export function renderSources() {
  const files=[['role-criteria.xlsx','Performance criteria by role and sources · Excel'],['onet-comparisons.csv','O*NET comparisons including proposals · CSV'],['learning-engineering-competencies-dec-2026.xlsx','December 11 working group baseline · Excel'],['core-competency-matrix.xlsx','Competency matrix · Excel'],['core-competency-matrix.tsv','Matrix · tab-separated text'],['core-competency-matrix.csv','Matrix · CSV'],['learning-engineering-framework.xlsx','Full framework · Excel'],['framework.json','Framework · JSON'],['performance-review.csv','Performance criteria by role and sources · CSV'],['performance-statements.csv','O*NET-mapped performance statements · CSV'],['onet-tasks.csv','O*NET source tasks · CSV'],['cycle-realignment.xlsx','Cycle crosswalk · Excel'],['learning-engineering-ontology-kit.zip','Ontology kit · ZIP'],['ontology-visual-guide.pdf','Ontology visual guide · PDF']];
  return `<main class="sources-page"><div class="section-intro"><h1>Sources and downloads</h1></div><p><a href="#onet">Browse the O*NET task crosswalk</a></p><h2>Current framework</h2><ul>${files.map(([file,label])=>`<li><a href="downloads/${file}" download>${label}</a></li>`).join('')}</ul><h2>Sources</h2>${data.sources.map(s=>`<article><h3>${escape(s.title)}</h3><p>${escape(s.note)}</p>${s.url?`<a href="${escape(s.url)}">View source</a>`:''}</article>`).join('')}
  <h2>Domain documents</h2><ul>${data.domains.map(d=>`<li><a href="downloads/domain-${d.id}.html">${escape(d.label)}</a></li>`).join('')}</ul></main>`;
}
export function renderNotes(notes, earlier) {
  const entries=Object.entries(notes).filter(([id,n])=>byId.has(id)&&(n.notes||n.status&&n.status!=='Open'));
  return `<main class="sources-page"><div class="section-intro"><h1>Your review notes</h1><p>Notes are saved in this browser. Open a competency to record a review decision or observation.</p></div>${entries.length?`<ul>${entries.map(([id,n])=>`<li>${linkToRow(byId.get(id))} · ${escape(n.status||'Open')}<p>${escape(n.notes)}</p></li>`).join('')}</ul>`:'<p>You have no notes on the current matrix in this browser.</p>'}<button class="outline" id="export-notes">Download your notes</button>${earlier?'<p><button class="text-button" id="export-previous">Download your earlier browser notes separately</button></p>':''}</main>`;
}
