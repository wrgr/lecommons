import {cycleSVG} from './cycle-view.js?v=92ec40bb59d7';
import {renderPublicCycleExplorer as renderCycleExplorer} from './cycle-explorer.js?v=92ec40bb59d7';
import {renderPerformanceStatements,renderCompetencyRequirements,relationshipLabel} from './performance-view.js?v=92ec40bb59d7';
import data from './data.js?v=92ec40bb59d7';
export const domainColors=['#517fa4','#438b94','#59936b','#9a719d','#bc8647','#5377ac','#a97666','#538d83'];
const domainColor = Object.fromEntries(['d001','d002','d003','d004','d005','d006','d009'].map((id, i) => [id, domainColors[i]]));
export const flowerLevels=['Domains','Subdomains','Competencies'];
const point=(r,a)=>({x:r*Math.cos(a*Math.PI/180),y:r*Math.sin(a*Math.PI/180)});
function wrap(label,max){
 const lines=[];
 for(const word of label.split(' ')){
  const last=lines.at(-1);
  if(last&&(last+' '+word).length<=max)lines[lines.length-1]=last+' '+word;
  else lines.push(word);
 }
 return lines;
}
function sector(r1,r2,a0,a1){
 const p1=point(r1,a0),p2=point(r2,a0),p3=point(r2,a1),p4=point(r1,a1);
 return `M${p1.x},${p1.y} L${p2.x},${p2.y} A${r2},${r2} 0 0 1 ${p3.x},${p3.y} L${p4.x},${p4.y} A${r1},${r1} 0 0 0 ${p1.x},${p1.y} Z`;
}
export function flowerContext(domain,options={}){
 const rows=data.competencies.filter(c=>c.domain===domain);
 const subdomains=[...new Set(rows.map(c=>c.subdomain))];
 const subdomain=subdomains.includes(options.subdomain)?options.subdomain:'';
 const competencies=subdomain?rows.filter(c=>c.subdomain===subdomain):rows;
 const competency=competencies.find(c=>c.id===options.competency);
 return {subdomains,subdomain,competencies,competency};
}

const hierarchy = data.domains.map(domain => ({
 id: domain.id, label: domain.label, short: domain.short || domain.label, color: domainColor[domain.id],
 children: data.subdomains.filter(subdomain => subdomain.domain === domain.id).map(subdomain => ({
  id: subdomain.name, label: subdomain.name, code: subdomain.id.toUpperCase(),
  children: data.competencies.filter(row => row.subdomainId === subdomain.id).map(row => ({...row, children: []}))
 }))
}));
const tiers=[[],[],[]];
function layout(node,level,start,end,domain,parent){
 const entry={...node,start,end,angle:(start+end)/2,domain,parent,lines:wrap(node.label,22)};
 entry.height=entry.lines.length*22+16;
 tiers[level].push(entry);
 const weight=item=>item.children.length?item.children.reduce((sum,child)=>sum+weight(child),0):1;
 const total=weight(node);
 let boundary=start;
 for(const child of node.children){
  const next=boundary+(end-start)*weight(child)/total;
  layout(child,level+1,boundary,next,domain,entry);
  boundary=next;
 }
}
hierarchy.forEach((d,i)=>{
 const step=360/hierarchy.length,a=-90+i*step;
 layout(d,0,a-step/2,a+step/2,d);
});
// Fixed bands reveal detail in place; labels never push a ring outward.
export const flowerBands=[
 {inner:201,outer:330,radius:265},
 {inner:342,outer:404,radius:373},
 {inner:426,outer:520,radius:473}
];
const bands=flowerBands;
export const flowerExtent=542;
tiers[2].forEach(n=>n.code=n.id.toUpperCase());
const subdomainCodes=new Map(tiers[1].map(n=>[n.domain.id+'|'+n.id,n.code]));
const competencyNodes=new Map(tiers[2].map(node=>[node.id,node]));
const rotationFor=angle=>((angle+360)%360>90&&(angle+360)%360<270)?angle+180:angle;
const wedgeDepth=(options,id)=>Math.max(0,Math.min(2,options.wedges?.[id]??options.depth??0));
const visibleTiers=options=>tiers.map((tier,level)=>tier.filter(node=>wedgeDepth(options,node.domain.id)>=level));
const visibleDepth=options=>Math.max(...hierarchy.map(d=>wedgeDepth(options,d.id)));

export function flowerRelationships(id,mode='all'){
 return data.relationships.filter(edge =>
  (edge.a === id || edge.b === id) && (mode === 'all' || edge.relation === mode)
 ).map(edge => ({...edge, target: competencyNodes.get(edge.a === id ? edge.b : edge.a),
  direction: relationshipLabel(edge, id)}));
}

function relationshipMarks(id,options,escape){
 const focus=competencyNodes.get(id);
 if(!focus||wedgeDepth(options,focus.domain.id)<2)return {paths:'',targets:new Set()};
 const edges=options.relationships===false?[]:flowerRelationships(id,options.relation);
 const targets=new Set(edges.filter(({target})=>wedgeDepth(options,target.domain.id)<2).map(({target})=>target.domain.id));
 const marks=new Map();
 for(const edge of edges){
  const {target}=edge,visible=wedgeDepth(options,target.domain.id)>=2;
  const proxy=tiers[0].find(n=>n.id===target.domain.id);
  const endpoint=visible?target:proxy;
  const key=[endpoint.id,edge.relation,edge.direction].join('|');
  const mark=marks.get(key)??{edge,endpoint,visible,labels:[]};
  mark.labels.push(target.label);
  marks.set(key,mark);
 }
 const paths=[...marks.values()].map(({edge,endpoint,visible,labels})=>{
  // Route around the flywheel, in the gap before the competency band.
  const incoming=edge.b===id;
  const from={angle:focus.angle,r:bands[2].inner-3};
  const to={angle:endpoint.angle,r:visible?bands[2].inner-3:bands[0].outer+3};
  const [start,end]=incoming?[to,from]:[from,to];
  const a=point(start.r,start.angle),b=point(end.r,end.angle),r=415;
  const p=point(r,start.angle),q=point(r,end.angle);
  const delta=((end.angle-start.angle+540)%360)-180;
  const arc=Math.abs(delta)<.01?`L${q.x},${q.y}`:`A${r},${r} 0 0 ${delta>=0?1:0} ${q.x},${q.y}`;
  const arrow=edge.relation==='overlap'?'':` marker-end="url(#flower-${edge.relation}-arrow)"`;
  return `<path class="flower-relationship ${edge.relation}" d="M${a.x},${a.y} L${p.x},${p.y} ${arc} L${b.x},${b.y}"${arrow}><title>${escape(edge.direction)} · ${escape(labels.join(', '))}</title></path>`;
 }).join('');
 return {paths,targets};
}

function renderRelationships(ctx,options,escape){
 if(!ctx.competency)return '';
 const mode=options.relation??'all',edges=flowerRelationships(ctx.competency.id,mode);
 return `<section class="flower-relationship-panel" aria-label="Competency relationships">
 <h3>Follow a relationship</h3><p class="muted">Each link describes a relationship in context. Select a competency to open its wedge.</p>
 <div class="flower-relationship-options"><label>Relationship type <select id="flower-relation">
 ${[['all','All relationships'],['support','Supports'],['prerequisite','Prerequisites'],['overlap','Overlaps']].map(([value,label])=>`<option value="${value}" ${value===mode?'selected':''}>${label}</option>`).join('')}
 </select></label><span>Solid arrow · prerequisite</span><span>Dotted arrow · support</span><span>Dashed line · overlap</span></div>
 ${edges.length?`<ul>${edges.map(({target,direction,note,scopeNote})=>`<li>
 <div><strong>${direction}</strong> · ${escape(target.domain.short)}${wedgeDepth(options,target.domain.id)<2?' · opens wedge':''}</div>
 <button class="text-button" data-flower-follow="${target.id}">${escape(target.label)}</button>
 <details><summary>Reason and scope</summary><p>${escape(note)}</p>${scopeNote?`<p>${escape(scopeNote)}</p>`:''}</details></li>`).join('')}</ul>`:'<p>No relationships match this selection.</p>'}
 </section>`;
}

export function flowerSVG(domain,stage,escape,options={}){
 const ctx=flowerContext(domain,options),depth=visibleDepth(options),visible=visibleTiers(options);
 const related=relationshipMarks(ctx.competency?.id,options,escape);
 const outer=flowerExtent;
 const text=(p,lines,cls,lineHeight=22)=>`<text x="${p.x}" y="${p.y-(lines.length-1)*lineHeight/2+5}" text-anchor="middle" class="${cls}">${lines.map((t,j)=>`<tspan x="${p.x}" dy="${j?lineHeight:0}">${escape(t)}</tspan>`).join('')}</text>`;
 const rings=bands.map(({inner,outer},i)=>{
  if(i===0)return `<circle class="flower-band" r="${(inner+outer)/2}" stroke-width="${outer-inner}" stroke="#f2f6f8"/><circle class="flower-band-edge" r="${outer}"/>`;
  return `<circle class="flower-empty-band" r="${(inner+outer)/2}" stroke-width="${outer-inner}"/>`+tiers[0].filter(n=>wedgeDepth(options,n.id)>=i).map(n=>
   `<path class="flower-wedge-band" fill="${n.domain.color}" fill-opacity="${i%2?.14:.08}" stroke="${n.domain.color}" stroke-opacity=".28" d="${sector(inner,outer,n.start,n.end)}"/>`).join('');
 }).join('');
 const links=[],nodes=[];
 const key=['domain','subdomain','competency'];
 for(const [level,tier] of visible.entries()){
  const {radius}=bands[level];
  for(const n of tier){
   const p=point(radius,n.angle),color=n.domain.color;
   const selected=[domain===n.id,domain===n.domain.id&&ctx.subdomain===n.id,ctx.competency?.id===n.id][level];
   if(level&&options.links!==false){
    const q=point(bands[level-1].radius,n.parent.angle);
    links.push(`<path class="flower-hierarchy-link" stroke="${color}" d="M${q.x},${q.y} L${p.x},${p.y}"/>`);
   }
   const open=`<g class="flower-hierarchy-node ${key[level]} ${selected?'selected':''}" role="button" tabindex="0" data-flower-${key[level]}="${escape(n.id)}" data-node-domain="${n.domain.id}" aria-pressed="${level?selected:!!wedgeDepth(options,n.id)}" aria-label="${escape(n.label)}${level?'':wedgeDepth(options,n.id)?' · Collapse wedge':' · Open wedge'}"><title>${escape(n.label)}</title>`;
   if(!level){
    nodes.push(`${open}<path d="${sector(205,326,n.start+1.5,n.end-1.5)}" fill="${color}" fill-opacity="${wedgeDepth(options,n.id)?.38:.17}" stroke="${related.targets.has(n.id)?'#74428b':color}" stroke-width="${related.targets.has(n.id)?6:selected?4:2}"/>${text(p,n.domain.id==='d001'?wrap(n.short.replace('–','– '),10):wrap(n.short,14),'flower-domain-label',20)}</g>`);
    continue;
   }
   const rotation=rotationFor(n.angle),band=bands[level];
   const code=n.code;
   const gap=.22;
   nodes.push(`${open}<path class="flower-cell" d="${sector(band.inner+2,band.outer-2,n.start+gap,n.end-gap)}" fill="${selected?'#d1ebe3':color}" fill-opacity="${selected?1:.16}" stroke="${selected?'#173f3b':color}" stroke-width="${selected?2.5:.8}"/><text class="flower-code flower-code-${level}" transform="translate(${p.x} ${p.y}) rotate(${rotation})" text-anchor="middle" dominant-baseline="central">${escape(code)}</text></g>`);

  }
 }
 const stages=cycleSVG(stage,options.responsibility,escape,{compact:true,prefix:'ring-cycle'});
 return `<svg xmlns="http://www.w3.org/2000/svg" class="flower-svg hierarchy-flower" width="${outer*2}" height="${outer*2}" viewBox="${-outer} ${-outer} ${outer*2} ${outer*2}" role="group" aria-label="Learning Engineering Cycle and hierarchy through ${flowerLevels[depth].toLowerCase()}"><style>.flower-band{fill:none}.flower-empty-band{fill:none;stroke:#f5f7f8}.hierarchy-flower .flower-code{font-family:Arial,sans-serif;font-weight:600;font-size:19px;pointer-events:none}.hierarchy-flower .flower-code-3{font-size:13px}.flower-band-edge{fill:none;stroke:#c7d6df;stroke-width:1.5}.flower-hierarchy-link{fill:none;stroke-width:1;opacity:.3}.hierarchy-flower text{fill:#203746;font-family:DM Sans,sans-serif}.hierarchy-flower .flower-node-label{font-size:18px;font-weight:600}.hierarchy-flower .flower-domain-label{font-size:19px;font-weight:700}.hierarchy-flower .flower-inner-stage{font-size:17px;font-weight:600}.hierarchy-flower .flower-center{font-size:19px;font-weight:700}.hierarchy-flower .flower-cell-count{font-size:15px;font-weight:700}.flower-hierarchy-node:focus-visible path,.flower-hierarchy-node:focus-visible rect,.flower-stage:focus-visible path{stroke:#132e3e;stroke-width:5}.flower-hierarchy-node,.flower-stage{cursor:pointer}.flower-relationship{fill:none;stroke-width:1.8;stroke-linecap:round;pointer-events:none}.flower-relationship.prerequisite{stroke:#74428b}.flower-relationship.support{stroke:#25685c;stroke-dasharray:2 4}.flower-relationship.overlap{stroke:#a4482a;stroke-dasharray:5 4}</style><defs><marker id="flower-arrow" markerUnits="userSpaceOnUse" markerWidth="6" markerHeight="6" viewBox="0 0 7 7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#718c98"/></marker><marker id="flower-prerequisite-arrow" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" viewBox="0 0 8 8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#74428b"/></marker><marker id="flower-support-arrow" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" viewBox="0 0 8 8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#25685c"/></marker></defs>${rings}${links.join('')}${related.paths}${nodes.join('')}${stages}</svg>`;
}

function renderWedgeList(opened,options,escape){
 return `<section class="flower-browser" aria-label="Readable wedge contents"><h2 id="flower-list-heading" tabindex="-1">Explore the selected wedges</h2>
 <p>${opened.length?'Choose a competency to read its statement and follow its relationships.':'Select a domain above or in the ring to begin.'}</p>
 ${opened.map(d=>`<section class="flower-list-domain" style="--wedge-color:${d.color}"><h3>${escape(d.label)}</h3>${options.external!==false?`<a class="domain-expertise-link" href="#references/${d.id}">Domain core expertise &amp; frameworks</a>`:''}
 ${d.children.map(sd=>`<div class="flower-list-subdomain"><h4 id="flower-group-${sd.code.toLowerCase()}" tabindex="-1">${escape(subdomainCodes.get(d.id+'|'+sd.id))} · ${escape(sd.label)}</h4><p class="subdomain-description">${escape(sd.children[0].subdomainDescription)}</p>${wedgeDepth(options,d.id)>=2?`<ul>${sd.children.map(c=>`<li><button class="flower-list-pick" data-flower-competency="${c.id}"><span>${escape(c.label)}</span><small>${c.id.toUpperCase()}</small></button>${options.performance?renderPerformanceStatements(c,escape):''}</li>`).join('')}</ul>`:'<p class="muted">Choose the Competencies level to explore this subdomain.</p>'}</div>`).join('')}</section>`).join('')}</section>`;
}

export function renderFlower(domain,stage,escape,options={}){
 const ctx=flowerContext(domain,options),depth=visibleDepth(options);
 const visible=visibleTiers(options),opened=hierarchy.filter(d=>wedgeDepth(options,d.id)>0);
 const chosenDepth=options.level??(depth||2);
 const allOpen=opened.length===hierarchy.length;
 const references=domain?hierarchy.filter(d=>d.id===domain):hierarchy;
 if(options.mode==='cycle')return `<main class="flower-page cycle-page"><header class="section-intro"><h1>Learning Engineering Cycle</h1><p>Choose a step and a domain to see the competencies that apply. <a href="/practice/competencies/#systems">Open the guided walkthrough</a></p></header>${renderCycleExplorer(stage,options.responsibility,escape,options)}</main>`;
 return `<main class="flower-page">
 <div class="section-intro"><h1>Ring &amp; wedges</h1><p>Choose domains in the ring or the domain list to show their subdomains and competencies. <a href="/practice/competencies/">Open the guided walkthrough</a></p></div>
 <div class="flower-visual">
 <section class="flower-map" aria-label="Ring overview"><div class="flower-map-toolbar"><h2>Ring overview</h2>
 <div class="flower-camera-controls" role="group" aria-label="Ring zoom">
   <button class="outline" type="button" data-camera="-1" aria-label="Zoom out">−</button>
   <output id="flower-zoom-value" aria-label="Zoom level">Fit</output>
   <button class="outline" type="button" data-camera="1" aria-label="Zoom in">+</button>
   <button class="outline" type="button" data-camera="fit">Fit ring</button>
   <button class="outline flower-touch-pan" type="button" data-camera="pan" aria-pressed="false" hidden>Drag to pan</button>
 </div></div>
 <div class="flower-canvas hierarchy-canvas" tabindex="0" aria-label="Interactive ring diagram" aria-describedby="flower-map-hint">${flowerSVG(domain,stage,escape,options)}</div>
 <p id="flower-map-hint" class="flower-map-hint">Use the zoom buttons or Ctrl/⌘ + scroll. When zoomed, drag with a mouse or use the arrow keys.</p>
 <button class="text-button flower-jump" id="flower-jump">${ctx.competency?'View selected competency':'View domains and competencies'}</button>
 ${options.external!==false?`<p class="flower-domain-reference"><a href="#references${domain?'/'+domain:''}">${domain?escape(hierarchy.find(d=>d.id===domain)?.short)+' · ':''}Domain core expertise &amp; frameworks</a></p>`:''}
 <details class="flower-map-options" data-preserve-open="flower-key"><summary>Ring key and export</summary><ol class="flower-ring-key" aria-label="Rings from center outward"><li>Learning Engineering Cycle · 6 + 2</li>${flowerLevels.map((label,i)=>`<li class="${visible[i].length?'':'hidden-ring'}">${label}</li>`).join('')}</ol><p>Labels in the ring match the wedge list. Solid arrows show prerequisites. Dotted arrows show support. Dashed lines show overlap.</p><button class="text-button" id="flower-download">Download ring and label key · SVG</button></details></section>
 <div class="flower-workspace-side">
 <fieldset class="flower-selection"><legend>Choose domains</legend><div class="flower-wedge-picker">${hierarchy.map(d=>`<button style="--wedge-color:${d.color}" aria-pressed="${!!wedgeDepth(options,d.id)}" data-wedge-toggle="${d.id}"><span aria-hidden="true">${wedgeDepth(options,d.id)?'✓':'+'}</span> ${escape(d.short)}</button>`).join('')}</div></fieldset>
 <div class="flower-level-bar">
 <div class="flower-level-buttons" role="group" aria-label="Level of detail">${flowerLevels.slice(1).map((label,i)=>`<button data-flower-level="${i+1}" aria-pressed="${chosenDepth===i+1}">${label}</button>`).join('')}</div>
 <div class="flower-depth-controls"><button class="text-button" id="flower-select-all">${allOpen?'Clear wedges':'Select all domains'}</button><button class="text-button" id="flower-reset">Reset view</button></div></div>
 <details class="flower-config" data-preserve-open="flower-config"><summary>View options</summary>
   <div class="flower-display-toggles">
     <label><input type="checkbox" id="flower-links" ${options.links!==false?'checked':''}> Hierarchy lines</label>
     <label><input type="checkbox" id="flower-relationships" ${options.relationships!==false?'checked':''}> Relationship lines</label>
     <label><input type="checkbox" id="flower-performance" ${options.performance?'checked':''}> Performance evidence</label>
     <label><input type="checkbox" id="flower-external" ${options.external!==false?'checked':''}> Specialist references</label>
     <button class="text-button" id="flower-default-options">Restore default options</button>
   </div>
 </details>
 <p class="flower-branch-summary" role="status">${opened.length?`${opened.length} of ${hierarchy.length} wedges selected · ${visible[2].length} competencies visible.`:'All domains are shown. Choose a wedge to reveal its contents.'}</p>
 <aside class="flower-side-panel" data-side-key="${escape(ctx.competency?.id||domain||'wedges')}" aria-label="Wedge exploration">
 ${ctx.competency?`<div class="flower-detail-nav"><button class="text-button" id="flower-browse">← Selected wedges</button>${options.trail?.length?'<button class="text-button" id="flower-back">← Previous competency</button>':''}</div><section class="flower-selected-capability"><p class="eyebrow">${escape(hierarchy.find(d=>d.id===domain)?.short)} · ${ctx.competency.id.toUpperCase()}</p><h2 id="flower-rel-heading" tabindex="-1">${escape(ctx.competency.label)}</h2><p>${escape(ctx.competency.statement)}</p><button class="text-button" data-select="${ctx.competency.id}">Full evidence & competency details →</button>${options.performance?`<section class="flower-performance-detail"><h3>Performance statements and criteria</h3>${renderPerformanceStatements(ctx.competency,escape)}</section>`:''}${renderCompetencyRequirements(ctx.competency,escape,{external:options.external!==false})}</section>${renderRelationships(ctx,options,escape)}`:renderWedgeList(opened,options,escape)}
 </aside></div></div>
 <details class="flower-gap-tests" data-preserve-open="flower-documents"><summary>Supporting documents and downloads</summary><p><a href="downloads/core-competency-matrix.xlsx" download>Download the competency matrix</a> · <a href="downloads/performance-rollup.json" download>Download active performance statements and criteria · JSON</a></p>
 <details class="flower-specialists" data-preserve-open="flower-specialists"><summary>Domain documents & specialist references</summary><ul>${references.map(d=>`<li>${escape(d.label)} · <a href="downloads/domain-${d.id}.html">Competencies</a> · <a href="#references/${d.id}">Specialist references</a></li>`).join('')}</ul></details></details></main>`;
}

// A standalone export uses the same geometry and includes a full label key.
export function flowerExportSVG(domain,stage,escape,options={}){
 const visible=visibleTiers(options),width=flowerExtent*2;
 const entries=visible.flatMap((tier,level)=>tier.map(n=>({text:level===0?n.label:n.code+' · '+n.label,color:n.domain.color,level})));
 const columns=3,columnWidth=(width-60)/3,pages=Array.from({length:columns},()=>[]);
 const perColumn=Math.ceil(entries.length/columns);
 entries.forEach((entry,i)=>pages[Math.floor(i/perColumn)].push(entry));
 const keyStart=width+140;
 let bottom=keyStart;
 const key=pages.map((entries,col)=>{
  let y=keyStart;
  const items=entries.map(entry=>{
   const lines=wrap(entry.text,41),x=30+col*columnWidth;
   const text=`<g><rect x="${x}" y="${y-11}" width="4" height="15" fill="${entry.color}"/><text x="${x+12}" y="${y}" font-family="Arial,sans-serif" font-size="14" fill="#203746">${lines.map((line,i)=>`<tspan x="${x+12}" dy="${i?19:0}">${escape(line)}</tspan>`).join('')}</text></g>`;
   y+=lines.length*19+12;return text;
  }).join('');bottom=Math.max(bottom,y);return items;
 }).join('');
 const ring=flowerSVG(domain,stage,escape,options).replace('<svg ','<svg x="0" y="80" ');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${bottom+24}" viewBox="0 0 ${width} ${bottom+24}"><title>Learning Engineering Atlas — selected wedges</title><desc>Solid arrows point from prerequisite to dependent. Dotted arrows point from a supporting competency to the one it supports. Dashed lines show overlap. The label key lists every visible item.</desc><rect width="100%" height="100%" fill="white"/><text x="30" y="34" font-family="Arial,sans-serif" font-size="23" fill="#203746">Learning Engineering Atlas</text><text x="30" y="61" font-family="Arial,sans-serif" font-size="15" fill="#365362">Solid arrow · prerequisite   |   Dotted arrow · support   |   Dashed line · overlap   |   S · subdomain   |   LE · competency</text>${ring}<text x="30" y="${keyStart-30}" font-family="Arial,sans-serif" font-size="20" font-weight="bold" fill="#203746">Label key</text>${key}</svg>`;
}
