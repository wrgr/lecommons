import data from './data.js?v=b959d65b8f32';
import bookmarkTargets from './bookmarks.js?v=b959d65b8f32';
import {inventory, byId, byReviewId, domainLabels, filterInventory, escape} from './model.js?v=b959d65b8f32';
import {renderHome} from './home-view.js?v=b959d65b8f32';
import {renderMatrix,renderInventory,renderInspector,linkToRow,coreCSV,coreTSV,option} from './matrix.js?v=b959d65b8f32';
import {renderPerformanceReview} from './performance-view.js?v=b959d65b8f32';
import {renderOntology} from './ontology-view.js?v=b959d65b8f32';
import {renderOnetView,mountOnetView} from './onet-view.js?v=b959d65b8f32';
import {renderTools,renderSources,renderNotes,renderCoverage} from './current-tools.js?v=b959d65b8f32';
import {renderFlower,flowerExportSVG,flowerExtent} from './flower.js?v=b959d65b8f32';
import {createFlowerCamera,mountFlowerCamera} from './flower-camera.js?v=b959d65b8f32';
import {cycleContext,cycleSVG,renderCycleWork} from './cycle-view.js?v=b959d65b8f32';
import {updatePublicCycleSelectors} from './cycle-explorer.js?v=b959d65b8f32';
import {renderCompetencyGraph} from './competency-graph.js?v=b959d65b8f32';
import {renderScenarios,renderPriorities,renderReferences,handlePracticeEvent,exportPracticeState} from './practice.js?v=b959d65b8f32';

const app=document.querySelector('#app');
const noteKey='le-atlas-matrix45-notes-v1';
const preferenceKey='le-atlas-matrix45-ring-v1';
const previousKeys=['le-atlas-review-v1','le-atlas-walkthroughs-v1','le-atlas-objectives-applied-20261130'];
const ringDefaults={links:false,relationships:true,performance:false,external:true,relation:'all'};
const camera=createFlowerCamera(flowerExtent);
let mountedCamera=null, previousHash='', detailReturn='#explore', detailSource='', touchPan=false;
const scrollPositions=new Map();
function readLocal(key) {
  try { const s=JSON.parse(localStorage.getItem(key)); return s && typeof s==='object' && !Array.isArray(s)?s:{}; } catch {return {};}
}
function storeLocal(key,value) {
  try {localStorage.setItem(key,JSON.stringify(value)); return true;} catch {return false;}
}
const notes=readLocal(noteKey);
const storedPrefs=readLocal(preferenceKey);
const prefs={...ringDefaults};
for (const key of ['links','relationships','performance','external']) if (typeof storedPrefs[key]==='boolean') prefs[key]=storedPrefs[key];
if (['support','overlap','prerequisite','all'].includes(storedPrefs.relation)) prefs.relation=storedPrefs.relation;
const ring={wedges:{},level:2,domain:'',subdomain:'',competency:'',step:'',role:'',trail:[],cycleScope:false,cycleDomain:''};
export const state={domain:'',stage:'',term:'',scope:'neighborhood',relation:'',zoom:'fit',matrixDetail:false,groupedOpen:false};
export const filteredRows=()=>filterInventory(state);
const aliases={matrix:'explore',network:'graph',model:'ontology',review:'coverage','next-review':'notes',boundaries:'coverage','scope-review':'references',compare:'objectives',lens:'objectives',leaveout:'core'};
function readRoute() {
  const parts=location.hash.slice(1).split('/').map(value=>{try{return decodeURIComponent(value);}catch{return value;}});
  const [name='home',id='',segment='',leaf='']=parts;
  return {name:aliases[name]||name||'home',id,segment,leaf};
}
function file(name,content,type) {
  const href=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function status(msg) {document.querySelector('#save-state').textContent=msg;}
function getOldNotes(){return Object.fromEntries(previousKeys.map(k=>[k,readLocal(k)]).filter(([,record])=>Object.keys(record).length));}
function navigate(hash) {if(location.hash!==hash)location.hash=hash;}
function ringHash(){return ring.domain?`#flower/${ring.domain}/${ring.step}${ring.competency?'/'+ring.competency:''}`:'#flower';}
function ringChange() {previousHash=ringHash();history.replaceState(null,'',previousHash);render();}
function pickRing(id,remember=false,showDetails=true) {
  const row=byId.get(id); if(!row)return;
  if(remember&&ring.competency&&ring.competency!==id)ring.trail.push(ring.competency);
  Object.assign(ring,{domain:row.domain,subdomain:row.subdomain,competency:id,level:2});
  ring.wedges[row.domain]=2;
  for(const k of Object.keys(ring.wedges))ring.wedges[k]=2;
  ringChange();
  if(showDetails) reveal('#flower-rel-heading');
}
function toggleWedge(id) {
  if(!Object.hasOwn(domainLabels,id))return;
  if(ring.wedges[id]){delete ring.wedges[id];if(ring.domain===id)Object.assign(ring,{domain:'',subdomain:'',competency:''});}
  else{ring.wedges[id]=ring.level;Object.assign(ring,{domain:id,subdomain:'',competency:''});}
  if(!Object.keys(ring.wedges).length)ring.cycleScope=false;
  ring.trail=[];ringChange();
}
function readRingRoute(route) {
  if(route.name==='cycle'){
    const {step,role}=cycleContext(route.id,route.id);
    ring.role=role?.id||'';
    if(!role)ring.step=String(step.id);
    return;
  }
  if(Object.hasOwn(domainLabels,route.id)){
    if(ring.domain!==route.id)Object.assign(ring,{competency:'',subdomain:''});
    ring.domain=route.id;ring.wedges[route.id]??=ring.level;
    if(route.segment!==''&&data.stages.some(s=>String(s.id)===route.segment))ring.step=route.segment;
    const c=byId.get(route.leaf);
    if(c?.domain===route.id){ring.wedges[route.id]=2;Object.assign(ring,{competency:c.id,subdomain:c.subdomain,level:2});}
    else if(!route.leaf && ring.competency){ring.competency='';ring.subdomain='';}
  }
}
function ringOptions(name){return {...prefs,...ring,stage:ring.step,responsibility:ring.role,mode:name==='cycle'?'cycle':'domains'};}
function syncControls(name,detail) {
  const groups={core:'atlas',flower:'atlas',cycle:'atlas',references:'atlas',explore:'views',graph:'views',ontology:'views',onet:'views',performance:'views'};
  const group=groups[name]||(name==='home'?'home':'tools');
  const mapGuides={flower:'wedges',cycle:'wheel',graph:'knowledge-graph',ontology:'ontology',coverage:'coverage',onet:'onet'};
  const guide=mapGuides[name];
  const guideLink=guide?`<a href="/practice/competencies/#maps/${guide}">Read this map</a>`:'';
  const tabs=group==='atlas'?[['core','Competencies'],['flower','Ring & wedges'],['cycle','Learning cycle'],['references','Specialist references']]:group==='views'?[['explore','Matrix'],['performance','Performance criteria'],['graph','Knowledge graph'],['ontology','Ontology'],['onet','O*NET']]:[['tools','All tools'],['coverage','Cycle coverage'],['scenarios','Scenarios'],['sources','Downloads'],['notes','Review notes']];
  document.querySelectorAll('[data-group]').forEach(el=>{if(el.dataset.group===group)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  document.querySelector('#context-nav').innerHTML=group==='home'?'':`<nav class="context-tabs" aria-label="Related views">${tabs.map(([url,label])=>`<a data-context-view="${url}" href="${url==='flower'?ringHash():url==='cycle'?'#cycle/'+(ring.role||ring.step||'0'):'#'+url}" ${name===url?'aria-current="page"':''}>${escape(label)}</a>`).join('')}${guideLink}</nav>`;
  const strip=document.querySelector('.framework-strip');strip.hidden=['home','cycle','flower'].includes(name);
  strip.innerHTML=[[data.domains.length,'Domains'],[data.subdomains.length,'Subdomains'],[inventory.length,'Competencies']].map(([n,label])=>`<div><strong>${n}</strong><span>${label}</span></div>`).join('');
  const filters=document.querySelector('.filters');filters.hidden=!['core','explore','graph'].includes(name)||detail;
  if(filters.hidden)return;
  const search=document.querySelector('#search');if(search.value!==state.term)search.value=state.term;
  document.querySelector('#domain').innerHTML=option('','All domains',state.domain)+data.domains.map(d=>option(d.id,d.label,state.domain)).join('');
  document.querySelector('#stage').innerHTML=option('','All placements',state.stage)+[...data.stages,...data.responsibilities].map(s=>option(s.id,s.label,state.stage)).join('');
}
function unresolved(id) {
  const targets=(bookmarkTargets[id]||[]).map(id=>byId.get(id)).filter(Boolean);
  return `<main class="sources-page"><h1>Competency bookmark</h1><p>The current matrix has no entry with the identifier ${escape(id.toUpperCase())}.</p>${targets.length?`<h2>Related work in the current matrix</h2><ul>${targets.map(c=>`<li>${linkToRow(c)}</li>`).join('')}</ul>`:''}<a href="#explore">Open the current matrix</a></main>`;
}
function graph(id, rows) {
  if(!rows.length)return '<main class="sources-page"><h1>Knowledge graph</h1><p>No matching competencies.</p><button class="text-button" id="empty-reset">Reset filters</button></main>';
  const row=rows.find(r=>r.id===id)||rows[0];
  return `<main class="explorer-main"><div class="section-intro"><h1>Knowledge graph</h1><p>Choose a competency to see which capabilities support it, overlap with it, or are needed first under stated conditions. Open <a href="system-flow.html">System flow</a> to trace the work exchanged between competencies.</p></div><div class="view-toolbar">
    <label>Selected competency<select id="graph-example">${rows.map(c=>option(c.id,c.label,row.id)).join('')}</select></label>
    <label>Scope<select id="scope">${option('neighborhood','Selected and related',state.scope)}${option('all','All filtered competencies',state.scope)}</select></label>
    <label>Relationship<select id="relation">${[['','All types'],['support','Support'],['overlap','Overlap'],['prerequisite','Scoped prerequisite']].map(([v,l])=>option(v,l,state.relation)).join('')}</select></label>
    <label>Zoom<select id="zoom">${[['fit','Fit graph'],['1','100%'],['1.25','125%']].map(([v,l])=>option(v,l,state.zoom)).join('')}</select></label></div>
    ${renderCompetencyGraph(row.id,state.scope,rows,escape,new Set(),false,{relation:state.relation,zoom:state.zoom})}<p>${linkToRow(row)} · competency details</p></main>`;
}
function page(route) {
  const {name,id,segment,leaf}=route;
  const matched=byId.get(id)||byReviewId.get(id.toUpperCase());
  const identifiable=['explore','graph','ontology','core','flower'].includes(name);
  const target=name==='flower'?leaf:id;
  if(identifiable && /^(le-\d+|r\d+)$/i.test(target) && !(byId.has(target)||byReviewId.has(target.toUpperCase())))return unresolved(target);
  if(name==='explore'&&matched)return renderInspector(matched,notes[matched.id],detailReturn);
  if(name==='explore')return renderMatrix(filteredRows(),state.matrixDetail);
  if(name==='core'&&matched)return renderInspector(matched,notes[matched.id],'#core');
  if(name==='core')return renderInventory(filteredRows(),state.groupedOpen||Boolean(state.term||state.domain||state.stage));
  if(name==='graph')return graph(matched?.id,filteredRows());
  if(name==='performance')return renderPerformanceReview(id,escape);
  if(name==='ontology')return renderOntology(matched?.id,segment);
  if(name==='onet')return renderOnetView(id);
  if(name==='coverage')return renderCoverage(Object.hasOwn(domainLabels,id)?id:'',segment);
  if(name==='flower'||name==='cycle')return renderFlower(ring.domain,ring.step,escape,ringOptions(name));
  if(name==='tools')return renderTools();
  if(name==='sources')return renderSources();
  if(name==='notes')return renderNotes(notes,Object.keys(getOldNotes()).length);
  if(name==='scenarios')return renderScenarios(escape,{caseId:id,step:Number(segment)||0});
  if(name==='objectives')return renderPriorities(escape,undefined,inventory);
  if(name==='references')return renderReferences(escape,Object.hasOwn(domainLabels,id)?id:'');
  return renderHome(data,escape);
}
const openPanels=new Map();
function savePanels(container) {
  for(const panel of container.querySelectorAll('[data-preserve-open]'))openPanels.set(panel.dataset.preserveOpen,panel.open);
}
function restorePanels(container) {
  for(const panel of container.querySelectorAll('[data-preserve-open]'))if(openPanels.has(panel.dataset.preserveOpen))panel.open=openPanels.get(panel.dataset.preserveOpen);
}
function reveal(selector) {
  const target=app.querySelector(selector);
  target?.focus({preventScroll:true});
  target?.scrollIntoView?.({block:'nearest'});
}
function focusReplacement(active) {
  if(!active || active.isConnected!==false)return;
  if(active.id){document.getElementById(active.id)?.focus({preventScroll:true});return;}
  const focusFields=['flowerDomain','flowerSubdomain','flowerCompetency','wedgeToggle','flowerLevel','flowerFollow'];
  const key=focusFields.find(field=>active.dataset?.[field]);
  if(!key)return;
  const attr=key.replace(/[A-Z]/g,part=>'-'+part.toLowerCase());
  const replacement=[...app.querySelectorAll(`[data-${attr}]`)].find(node=>node.tagName===active.tagName && node.dataset[key]===active.dataset[key]);
  replacement?.focus({preventScroll:true});
}
function updateCycleWork(container) {
  const {selection}=cycleContext(ring.step,ring.role);
  savePanels(container);
  container.dataset.cycleContext=selection;
  container.innerHTML=renderCycleWork(ring.step,ring.role,escape,ringOptions('cycle'));
  restorePanels(container);
  const announcement=app.querySelector('#cycle-announcement');
  const heading=container.querySelector('#cycle-work-heading');
  const counts=container.querySelector('.cycle-results-count');
  if(announcement&&heading&&counts)announcement.textContent=heading.textContent+'. '+counts.textContent;
  updatePublicCycleSelectors(app, selection, ring.cycleScope ? 'wedges' : ring.cycleDomain);
}
export function render() {
  const route=readRoute();
  if(['flower','cycle'].includes(route.name))readRingRoute(route);
  const active=document.activeElement;
  savePanels(app);
  mountedCamera?.disconnect();mountedCamera=null;
  syncControls(route.name,['explore','core'].includes(route.name)&&Boolean(route.id));
  app.innerHTML=page(route);
  document.title=(app.querySelector('h1')?.textContent||'Learning Engineering Atlas').replace(/\s+/g,' ').trim();
  if(!document.title.endsWith('Atlas'))document.title+=' · Learning Engineering Atlas';
  restorePanels(app);
  const onet=app.querySelector('#onet-browser');
  if(onet)mountOnetView(onet);
  const viewport=app.querySelector('.hierarchy-canvas');
  if(viewport)mountedCamera=mountFlowerCamera(viewport,camera,level=>{
    const value=app.querySelector('#flower-zoom-value');
    if(value)value.textContent=level==='fit'?'Fit':`${Math.round(level*100)}%`;
    const pan=app.querySelector('[data-camera="pan"]');
    if(pan){
      if(!(level>1))touchPan=false;
      pan.hidden=!(level>1);
      pan.textContent=touchPan?'Finish panning':'Drag to pan';
      pan.setAttribute('aria-pressed',String(touchPan));
      viewport.classList.toggle('touch-pan',touchPan);
    }
    const zoomOut=app.querySelector('[data-camera="-1"]'),zoomIn=app.querySelector('[data-camera="1"]');
    if(zoomOut)zoomOut.setAttribute('aria-disabled',String(!(level>1)));
    if(zoomIn)zoomIn.setAttribute('aria-disabled',String(level>=4));
  });
  focusReplacement(active);
}
function changeRoute() {
  const r=readRoute();
  const fromCycle=previousHash.startsWith('#cycle');
  const fromExplorer=fromCycle||previousHash.startsWith('#flower')||previousHash.startsWith('#onet');
  const toExplorer=['cycle','flower','onet'].includes(r.name);
  if ('scrollRestoration' in history) history.scrollRestoration=toExplorer||fromExplorer&&r.name==='explore'?'manual':'auto';
  const returningFromDetail=toExplorer&&previousHash.startsWith('#explore/')&&location.hash===detailReturn;
  const currentScroll=window.scrollY||0;
  if(fromExplorer&&location.hash!==previousHash){
    scrollPositions.set(previousHash,{top:currentScroll,focus:detailSource||document.activeElement?.id});
  }
  const explicit=byId.get(r.id)||byReviewId.get(r.id.toUpperCase());
  if(r.name==='graph' && explicit && !filteredRows().includes(explicit))Object.assign(state,{domain:'',stage:'',term:''});
  if(r.name==='explore'&&r.id && !previousHash.startsWith('#explore/') && /^#(?:flower|cycle|core|scenarios|onet|ontology|performance)(?:\/|$)/.test(previousHash))detailReturn=previousHash;
  else if(r.name==='explore'&&(!r.id||!previousHash.startsWith('#explore/')))detailReturn='#explore';
  previousHash=location.hash;
  detailSource='';
  const cycleWork=fromCycle&&r.name==='cycle'&&app.querySelector('#cycle-work');
  if(cycleWork){
    readRingRoute(r);
    updateCycleWork(cycleWork);
    document.querySelector('[data-context-view="cycle"]')?.setAttribute('href','#cycle/'+(ring.role||ring.step));
    window.scrollTo?.(0,currentScroll);
    return;
  }
  render();
  const saved=(returningFromDetail||fromExplorer&&toExplorer)&&scrollPositions.get(location.hash);
  if(returningFromDetail&&saved?.focus)document.getElementById(saved.focus)?.focus({preventScroll:true});
  window.scrollTo?.(0,saved?.top||0);
}
function chooseCycleDomain(value) {
  ring.cycleScope=value==='wedges';
  ring.cycleDomain=Object.hasOwn(domainLabels,value)?value:'';
  const content=app.querySelector('#cycle-work');
  if(content)updateCycleWork(content);
  else render();
}
function exportNotes(){file('learning-engineering-review-notes.json',JSON.stringify({framework:data.version,notes,practice:exportPracticeState()},null,2),'application/json');}
function saveNote(field){const id=field.dataset.decision||field.dataset.notes;if(!byId.has(id))return;const item=notes[id]??={};if(field.dataset.decision)item.status=field.value;else item.notes=field.value;status(storeLocal(noteKey,notes)?'Review saved in this browser.':'Browser storage unavailable. Download your notes before closing.');}
function applyFilters(){
  const r=readRoute();
  if(r.name==='graph' && r.id){
    const visible=filteredRows();
    if(!visible.some(c=>c.id===r.id || c.reviewId===r.id.toUpperCase())){
      previousHash=visible.length?'#graph/'+visible[0].id:'#graph';
      history.replaceState(null,'',previousHash);
    }
  }
  render();
}
function resetFilters(){Object.assign(state,{domain:'',stage:'',term:''});applyFilters();}
document.addEventListener('click', async event=>{
  if(handlePracticeEvent(event,render))return;
  const node=event.target.closest('[data-flower-domain], [data-flower-subdomain], [data-flower-competency], [data-cycle-responsibility], [data-flower-stage], [data-inventory-node-type], [data-review-jump], button');
  if(!node)return;
  const d=node.dataset;
  if(d.cycleDomain!==undefined){chooseCycleDomain(d.cycleDomain);return;}
  if(d.reviewJump){
    const target=document.getElementById(d.reviewJump);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start'});
    return;
  }
  if(d.flowerDomain||d.wedgeToggle){toggleWedge(d.flowerDomain||d.wedgeToggle);return;}
  if(d.flowerCompetency||d.flowerFollow){pickRing(d.flowerCompetency||d.flowerFollow,Boolean(d.flowerFollow),node.tagName?.toLowerCase()!=='g');return;}
  if(d.flowerSubdomain){
    const subdomain=data.subdomains.find(s=>s.domain===d.nodeDomain&&s.name===d.flowerSubdomain);
    Object.assign(ring,{domain:d.nodeDomain,subdomain:d.flowerSubdomain,competency:''});ringChange();
    if(subdomain)reveal('#flower-group-'+subdomain.id);
    return;
  }
  if(d.flowerStage!==undefined || d.cycleResponsibility){navigate('#cycle/'+(d.cycleResponsibility||d.flowerStage));return;}
  if(d.select||d.inventoryPick){detailSource=node.id||'';navigate('#explore/'+(d.select||d.inventoryPick));return;}
  if(d.inventoryNodeType){const v=d.inventoryNodeValue;if(d.inventoryNodeType==='competency')navigate('#graph/'+v);else if(d.inventoryNodeType==='stage')navigate('#cycle/'+v);else if(d.inventoryNodeType==='responsibility')navigate('#cycle/'+v);else{state.domain=v.split('|')[0];state.term=d.inventoryNodeType==='subdomain'?v.split('|')[1]:'';navigate('#explore');}return;}
  if(d.flowerLevel){ring.level=Number(d.flowerLevel);for(const k of Object.keys(ring.wedges))ring.wedges[k]=ring.level;if(ring.level<2)Object.assign(ring,{competency:'',trail:[]});ringChange();return;}
  if(d.camera){
    if(node.getAttribute?.('aria-disabled')==='true')return;
    if(d.camera==='pan')touchPan=!touchPan;
    else if(d.camera==='fit')camera.zoomTo('fit');
    else camera.step(Number(d.camera));
    mountedCamera?.draw();return;
  }
  switch(node.id){
    case 'reset':case 'empty-reset':resetFilters();break;
    case 'grouped-open':state.groupedOpen=!state.groupedOpen;render();break;
    case 'csv-matrix':file('competency-matrix.csv',coreCSV(filteredRows(),state.matrixDetail),'text/csv;charset=utf-8');break;
    case 'copy-matrix':{const tsv=coreTSV(filteredRows(),state.matrixDetail);try{await navigator.clipboard.writeText(tsv);node.textContent='Copied visible rows';status('Visible matrix rows copied.');}catch{file('competency-matrix.tsv',tsv,'text/tab-separated-values;charset=utf-8');status('Saved the visible rows as tab-separated text.');}break;}
    case 'export-notes':exportNotes();break;
    case 'export-previous':file('previous-learning-engineering-browser-notes.json',JSON.stringify(getOldNotes(),null,2),'application/json');break;
    case 'flower-select-all':if(Object.keys(ring.wedges).length===data.domains.length)Object.assign(ring,{wedges:{},domain:'',subdomain:'',competency:'',trail:[]});else for(const domain of data.domains)ring.wedges[domain.id]=ring.level;if(!Object.keys(ring.wedges).length)ring.cycleScope=false;ringChange();break;
    case 'flower-default-options':Object.assign(prefs,ringDefaults);storeLocal(preferenceKey,prefs);render();break;
    case 'flower-back':{const last=ring.trail.pop();if(last)pickRing(last);break;}
    case 'flower-browse':Object.assign(ring,{competency:'',subdomain:'',trail:[]});ringChange();reveal('#flower-list-heading');break;
    case 'flower-reset':Object.assign(ring,{wedges:{},domain:'',subdomain:'',competency:'',step:'',role:'',trail:[],level:2,cycleScope:false});camera.zoomTo('fit');ringChange();break;
    case 'flower-download':file('domain-flower.svg',flowerExportSVG(ring.domain,ring.step,escape,ringOptions('flower')),'image/svg+xml');break;
    case 'cycle-jump':reveal('#cycle-work-heading');break;
    case 'cycle-clear-domain':chooseCycleDomain('');app.querySelector('#cycle-domain')?.focus();break;
    case 'flower-jump':reveal(ring.competency?'#flower-rel-heading':'#flower-list-heading');break;
    case 'cycle-download':file('learning-engineering-cycle.svg',cycleSVG(ring.step,ring.role,escape),'image/svg+xml');break;
  }
});
document.addEventListener('change', event=>{
  if(handlePracticeEvent(event,render))return;
  const f=event.target,r=readRoute();
  if(f.dataset.decision){saveNote(f);return;}
  if(['domain','stage'].includes(f.id)){state[f.id]=f.value;applyFilters();return;}
  if(['scope','relation','zoom'].includes(f.id)){state[f.id]=f.value;render();return;}
  if(f.id==='matrix-detail'){state.matrixDetail=f.checked;render();return;}
  if(f.id==='ontology-field'){navigate(`#ontology/${r.id||'le-085'}/${f.value}`);return;}
  if(f.id==='ontology-example'){navigate(`#ontology/${f.value}/${r.segment||'Competency'}`);return;}
  if(f.id==='graph-example'){navigate('#graph/'+f.value);return;}
  if(f.id==='cycle-context'){navigate('#cycle/'+f.value);return;}
  if(f.id==='cycle-domain'){chooseCycleDomain(f.value);return;}
  const key=f.id?.startsWith('flower-')?f.id.slice(7):'';
  if(Object.hasOwn(prefs,key)){prefs[key]=key==='relation'?f.value:f.checked;storeLocal(preferenceKey,prefs);render();}
});
document.addEventListener('input',event=>{
  if(handlePracticeEvent(event,render))return;
  if(event.target.id==='search'){state.term=event.target.value;applyFilters();}
  if(event.target.dataset.notes)saveNote(event.target);
});
document.addEventListener('keydown',event=>{
  if(!['Enter',' '].includes(event.key))return;
  const node=event.target.closest('g[role="button"]');if(node){event.preventDefault();node.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
});
window.addEventListener('hashchange',changeRoute);
changeRoute();
