import atlas from './data.js';
const claims = [
 ['expertise','Are we preserving human expertise?','005 088 089 005',
 'A faster team misses a critical error',
 'In a simulation, analysts finish faster with AI than on matched unaided cases. Two analysts accept a plausible but unsafe recommendation. Nobody has repeated the exercise after a delay.',
 'The observed speed gain applies to assisted work. The missed exceptions warrant review. We cannot infer that AI caused a decline or that judgment has been retained.',
 'The safety lead should keep human review in place and compare detection and explanations on new, matched exceptions now and after 30 days against a pre-use baseline. Repeat after a model change.'],
 ['learning','Did learning improve?','077 017 092 014',
 'The pilot had twice as many coaches',
 'Trainees improved during coached practice. The night shift has fewer coaches and no follow-up results. The delivery team confirms that both shifts received the same materials.',
 'The pilot supports a claim about coached performance. Equal materials leave transfer to the night shift unresolved.',
 'Before expanding, the evaluator should compare delayed performance on unfamiliar tasks by shift, prior skill and coaching received. Management must protect time for retesting and act if a group falls behind.'],
 ['research','Does the research apply here?','038 014 076 077 017',
 'A design preserves the quiz but loses the feedback',
 'A study tested quizzes with immediate explanations for novices. The local course copies the questions but delays explanations until Friday. Completion rises.',
 'The course adopted part of the intervention. Completion cannot establish learning or show whether feedback timing matters.',
 'The design lead should trace the study conditions to the build, compare feedback schedules on delayed transfer for similar novices and send contradictory findings back for research review.'],
 ['ai','Is the division of work with AI responsible?','081 002 082 005 088',
 'A person can override the system on paper',
 'A review policy permits overrides. Logs show no overrides, including during a known error.',
 'Silence could reflect trust, a missed error or an inaccessible control.',
 'The operations lead should simulate a faulty recommendation on each shift, verify intervention and appeal routes, and restrict automation if operators cannot stop harm.'],
 ['coverage','Can the team cover critical responsibilities?','031 100 087',
 'The only specialist goes on leave',
 'Every responsibility has a name beside it. The backup cannot access the approval queue.',
 'The roster establishes assignments. The failed drill exposes a gap in coverage.',
 'The manager should verify authority, time and minimum access. Rehearse the handoff before leave and after staffing changes.'],
 ['adaptation','Can we adapt when conditions change?','087 043 047 087',
 'A site loses reliable connectivity',
 'Readiness tests passed online. A new site loses learner records during outages.',
 'The original release decision covered a narrower environment.',
 'The release lead should revise the requirement, test offline recovery and block rollout until records reconcile. Recheck at each site change.'],
 ['practice','Are we improving how we do learning engineering?','072 098 100',
 'The team revises its review process',
 'A postmortem introduces an assumption check. One later project detects a staffing issue before launch.',
 'The team used the new method once. Its effect on recurring failures remains uncertain.',
 'The practice lead should compare missed assumptions and rework across similar projects before and after the change. Revisit the method after two further releases.']
];
const el=id=>document.getElementById(id);
const fields=['Claim, population and context','Critical human judgment and backup','Evidence source, comparison and date','Assumptions and contrary observations','What can we conclude?','Uncertainty and limits','Next test and decision rule','Owner, authority and recheck date or trigger'];
const notes = {};
const choice=el('claim');
for(const [key,title] of claims)choice.add(new Option(title,key));
const controls=fields.map(name=>{
 const label=document.createElement('label'),area=document.createElement('textarea');
 label.textContent=name;label.append(area);el('fields').append(label);
 area.oninput=()=>{notes[choice.value]=controls.map(x=>x.value)};
 return area;
});
const report=()=>[choice.selectedOptions[0].text,...fields.map((name,i)=>name+'\n'+(controls[i].value.trim()||'Open'))].join('\n\n');
window.onbeforeprint=()=>{el('written').textContent=report()};
el('save').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([report()],{type:'text/plain;charset=utf-8'}));
 a.download='review-'+choice.value+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
const flows=await fetch('downloads/system-flow.json').then(r=>r.ok?r.json():null).catch(()=>null);
function show(){
 const [key,title,route,headline,observation,limit,next]=claims[choice.selectedIndex];
 controls.forEach((area,i)=>area.value=notes[key]?.[i]||'');
 const ids=route.split(' ').map(n=>'le-'+n);
 const path=ids.map(id=>'<a href="system-flow.html#'+id+'">'+id.toUpperCase()+'</a>').join(' → ');
 const links=ids.slice(1).map((b,i)=>{
  const a=ids[i],edge=flows?.edges.find(x=>x.from===a&&x.to===b);
  const matches=atlas.relationships.filter(x=>x.a===a&&x.b===b);
  return '<li><b>'+a.toUpperCase()+' → '+b.toUpperCase()+'</b> · '+(edge?edge.input+(edge.inferred?' (inferred)':' (proposed)'):'Handoff unavailable')+'<br>'+(matches.map(x=>x.relation+' · '+x.note+' '+x.scopeNote).join('<br>')||'No separate assertion in this direction. Ask when this input would be useful.')+'</li>';
 }).join('');
 const rows=[...new Set(ids)].map(id=>{
  const x=atlas.competencies.find(x=>x.id===id);
  return '<li><a href="./#explore/'+id+'">'+id.toUpperCase()+' · '+x.label+'</a> · <a href="./#ontology/'+id+'/Competency">Ontology</a><br>'+(x.performanceStatements.flatMap(p=>p.criteria).join(' ') || 'Proposed learning engineer criteria · '+x.roleCriteria.engineer.join(' '))+'</li>';
 }).join('');
 el('case').innerHTML='<small>ILLUSTRATIVE CASE · '+(choice.selectedIndex+1)+' / '+claims.length+'</small><h2>'+headline+'</h2><p>'+observation+'</p><dl><dt>What the evidence supports</dt><dd class="note">'+limit+'</dd><dt>Who acts next?</dt><dd>'+next+'</dd></dl><h3>Follow the work</h3><p class="path">'+path+'</p><p>Open a number to inspect its handoffs. This is one possible route. The arrows describe proposed exchanges, not causal effects.</p><details><summary>What moves between these competencies?</summary><ul>'+links+'</ul></details><details><summary>Inspect performance criteria and ontology</summary><ul>'+rows+'</ul></details><div class="bar"><a href="./#cycle/0">Cycle wheel</a><a href="./#performance/all">Role criteria</a><a href="system-flow.html#graph">Full graph</a></div>';
}
choice.onchange=()=>{history.replaceState(null,'','#'+choice.value);show()};
function route(){
 const id=location.hash.slice(1);
 if(claims.some(c=>c[0]===id)){choice.value=id;show()}
 if(['audit','validation'].includes(id)){el(id).open=true;el(id).scrollIntoView()}
}
show();route();window.addEventListener('hashchange',route);
