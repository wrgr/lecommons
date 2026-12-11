import data from './data.js?v=d41752bcde76';
import {byId, relatedTo, relationLabel, placementLabel, escape} from './model.js?v=d41752bcde76';
import {linkToRow, option} from './matrix.js?v=d41752bcde76';
import {renderPerformanceStatements} from './performance-view.js?v=d41752bcde76';

const performances = data.competencies.flatMap(c => c.performanceStatements);
const classes = [
  ['Domain','Domain',data.domains.length,'An area of learning engineering practice. Each subdomain belongs to one domain.',r=>[r.domainLabel]],
  ['Subdomain','Subdomain',data.subdomains.length,'A group of competencies with a shared purpose. Each competency has one primary subdomain.',r=>[r.subdomain,r.subdomainDescription]],
  ['Competency','Competency',data.competencies.length,'A capability the learning engineer can demonstrate. The row reference locates it in the workbook. Its Atlas identifier follows the capability across edits.',r=>[r.reviewId+' · '+r.id,r.label,r.statement]],
  ['PerformanceStatement','Performance statement',performances.length,'An observable demonstration of one competency, paired with a quality criterion and an example of evidence.',r=>r.performanceStatements.flatMap(p=>[p.statement,p.criteria[0],p.evidence])],
  ['CycleStep','Cycle step',data.stages.length,'A step where the work is applied. Each placement records the reason for including that competency.',r=>r.stagePlacements.map(p=>data.stages.find(s=>s.id===p.id).label+' · '+p.note)],
  ['ContinuingResponsibility','Continuing responsibility',data.responsibilities.length,'A responsibility that spans the full cycle. Competencies may contribute to it directly or alongside technical work.',r=>r.responsibilityPlacements.map(p=>data.responsibilities.find(s=>s.id===p.id).label+' · '+p.note)],
  ['ScopedConnection','Competency relationship',data.relationships.length,'A scoped connection between two current competencies. Support and prerequisite links have a direction. Overlap can be read from either end.',r=>relatedTo(r.id).map(e=>relationLabel(e,r.id)+' · '+byId.get(e.a===r.id?e.b:e.a).label+' · '+e.scopeNote)],
  ['SpecialistRole','Specialist role',data.specialists.length,'Expertise the learning engineer can bring in for work requiring specialist judgment or authority.',r=>r.specialistIds.map(id=>data.specialists.find(s=>s.id===id).label)],
  ['CycleMapping','Cycle application',data.competencies.reduce((n,c)=>n+c.stagePlacements.length+c.responsibilityPlacements.length,0),'Each documented application pairs the competency with a step or responsibility and explains its use there.',r=>[...r.stagePlacements.map(p=>[data.stages.find(s=>s.id===p.id).label,p.note]),...r.responsibilityPlacements.map(p=>[data.responsibilities.find(s=>s.id===p.id).label,p.note])].map(([label,note])=>label+' · '+note)],
  ['FrameworkReference','External reference',data.references.length,'An external document with expertise relevant to a competency or collaborating role.',r=>r.referenceIds.map(id=>data.references.find(ref=>ref.id===id).title)],
  ['Occupation','O*NET occupation',new Set(data.onetTasks.map(t=>t.code)).size,'The occupation in which O*NET describes the source task.',r=>r.performanceStatements.map(p=>p.occupationCode+' · '+p.occupation)],
  ['OccupationalTask','O*NET source task',data.onetTasks.length,'An occupational task that informed a performance statement. The mapping records how the Atlas adapted it to learning engineering.',r=>r.performanceStatements.flatMap(p=>{const t=data.onetTasks.find(task=>task.id===p.taskId);return ['O*NET task '+t.id+' · '+t.occupation,t.statement,p.fit+' · '+p.mappingBasis];})]
];
export function renderOntology(id, type='Competency') {
  const row = byId.get(id) || byId.get('le-085') || data.competencies[0];
  const currentType = {FlywheelStage:'CycleStep',RelationshipProposal:'ScopedConnection'}[type] || type;
  const active = classes.find(c=>c[0]===currentType) || classes[2];
  const isReview = currentType==='WorkbookNotes';
  const example = active[4](row);
  const target = field => `#ontology/${row.id}/${field}`;
  const items = relatedTo(row.id);
  const examplePath = [
    ['Domain',row.domainLabel,'Domain'],['Subdomain',row.subdomain,'Subdomain'],
    ['Competency',row.label,'Competency'],
    row.draftCriterion ? ['Evidence','Draft performance criterion','WorkbookNotes'] : ['Evidence','Performance statement','PerformanceStatement']
  ];
  const connection = items.find(e=>e.relation==='support') ?? items[0];
  const peer = connection && byId.get(connection.a===row.id ? connection.b : connection.a);
  const mapping = row.performanceStatements[0];
  return `<main class="ontology-page"><section class="ontology-view"><div class="section-intro"><h1>Learning Engineering Ontology</h1>
    <p>The ontology names the parts of the framework and records how they relate. Use it to ask where a competency belongs, what evidence demonstrates it, and when another capability supports it.</p></div>
    <label class="ontology-example-control">Follow a competency<select id="ontology-example">${data.domains.map(d=>`<optgroup label="${escape(d.label)}">${data.competencies.filter(c=>c.domain===d.id).map(c=>option(c.id,c.label,row.id)).join('')}</optgroup>`).join('')}</select></label>
    <nav class="ontology-path" aria-label="Path through the selected competency">${examplePath.map(([kind,label,key])=>`<a href="${target(key)}" ${currentType===key?'aria-current="true"':''}><small>${kind}</small><strong>${escape(label)}</strong></a>`).join('')}</nav>
    <div class="ontology-example-story"><p><b>${escape(row.id.toUpperCase())}</b> · ${escape(row.statement)}</p>
      ${peer?`<p><strong>Scoped connection</strong> · ${escape(relationLabel(connection,row.id))} <a href="#ontology/${peer.id}/Competency">${escape(peer.label)}</a>. ${escape(connection.scopeNote)}</p>`:'<p>No scoped competency relationship is recorded for this entry.</p>'}
      <p><strong>Primary placement</strong> · ${escape(placementLabel(row.primary))}</p>
      <p>${mapping?`<a href="#onet/${mapping.taskId}">Inspect the O*NET source task</a> · `:''}<a href="${target('WorkbookNotes')}">Review F against the Atlas criterion</a> · <a href="system-flow.html#${row.id}">Trace incoming and outgoing work</a></p></div>
    <label class="ontology-example-control">Inspect a field or relationship<select id="ontology-field">${classes.map(([key,label])=>option(key,label,isReview?'WorkbookNotes':active[0])).join('')}${option('WorkbookNotes','Workbook criteria and role notes',isReview?'WorkbookNotes':active[0])}</select></label>
    <article class="ontology-definition" aria-live="polite"><h2>${isReview?'Workbook criteria and role notes':escape(active[1])}</h2><h3>${linkToRow(row)}</h3>
    ${isReview?`<p>F records the team’s review target. H gives the Atlas criterion and any draft role note. I identifies the source. G preserves the earlier suggestions.</p>${renderPerformanceStatements(row,escape)}`: `<p>${escape(active[3])}</p>${example.length?`<ul>${example.map(s=>`<li>${escape(s)}</li>`).join('')}</ul>`:'<p>No record of this type is attached to the selected competency.</p>'}`}</article>
    <details><summary>Framework vocabulary and counts</summary><div class="ontology-class-grid">${classes.map(([id,label,count])=>`<a href="${target(id)}" class="ontology-class"><small>${count} ${count===1?'instance':'instances'}</small><strong>${escape(label)}</strong></a>`).join('')}</div></details>
    <details><summary>How to read the links</summary><p><strong>Belongs to</strong> places a competency in its subdomain. <strong>Supports</strong> describes how one capability helps with another under the stated conditions. <strong>Prerequisite</strong> identifies something needed first for a specific task. <strong>Overlap</strong> describes shared work in either direction.</p>
    <p>In <a href="system-flow.html">System flow</a>, an arrow follows an input or output between activities. For example, readiness testing can supply verification and validation results to evaluation. <a href="#graph/${row.id}">Open the knowledge graph</a> to explore the scoped capability relationships.</p></details>
    <details class="current-visual-guide"><summary>Worked example and downloads</summary><p>Follow “Define the target learner capability” through its evidence, occupational source and scoped relationship.</p><a href="downloads/ontology-visual-guide.pdf" download>Download the visual guide · PDF</a><img src="downloads/ontology-visual-guide.png" alt="Worked ontology example for Define the target learner capability" loading="lazy"></details>
    <div class="atlas-view-actions"><a class="atlas-primary" download href="downloads/learning-engineering-ontology-kit.zip">Download ontology kit</a><a href="downloads/ontology.ttl" download>Turtle</a><a href="downloads/ontology.jsonld" download>JSON-LD</a><a href="downloads/shapes.ttl" download>SHACL shapes</a><a href="downloads/ontology-guide.html">Guide</a><a href="downloads/ontology-validation.json">Structural checks</a></div></section></main>`;
}
