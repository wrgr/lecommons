import data from './data.js?v=6eea80db892f';
import {cyclePlacement} from './cycle-view.js?v=6eea80db892f';
import {renderPerformanceStatements,renderCompetencyRequirements,relationshipLabel} from './performance-view.js?v=6eea80db892f';
import {inventory,domainLabels,flywheelStages,inventoryLinks} from './model.js?v=6eea80db892f';
const wrap=(label,max=29)=>{
 const lines=[''];for(const word of label.split(' ')){const i=lines.length-1;if((lines[i]+' '+word).trim().length>max&&lines[i])lines.push(word);else lines[i]=(lines[i]+' '+word).trim();}return lines;
};
export function competencyGraphLayout(selected,scope,visible=inventory,options={}){
 const row=visible.find(c=>c.id===selected)||visible[0];
 if(!row)return {row:null,nodes:[],groups:[],width:0,height:0,links:[]};
 const links=inventoryLinks.filter(e=>!options.relation||options.relation==='all'||e.relation===options.relation);
 const peerIds=new Set(links.filter(e=>e.a===row.id||e.b===row.id).flatMap(e=>[e.a,e.b]));
 const rows=visible.filter(c=>scope==='all'||peerIds.has(c.id)||c.id===row.id);
 const nodes=rows.map(c=>({...c,lines:wrap(c.label),width:280,priority:options.priorities?.get(c.id)}));
 for(const n of nodes)n.height=Math.max(82,n.lines.length*18+38)+(n.priority!==undefined?20:0);
 const groups=[];let width,height;
 if(scope==='all'){
  const domains=Object.keys(domainLabels).map(id=>({id,rows:nodes.filter(n=>n.domain===id)})).filter(g=>g.rows.length);
  // Place each domain in the column with the most space available.
  const columns=Math.min(4,domains.length||1),bottoms=Array(columns).fill(24);width=columns*336;
  domains.sort((a,b)=>b.rows.length-a.rows.length);
  for(const group of domains){
   const col=bottoms.indexOf(Math.min(...bottoms)),x=col*336+168,top=bottoms[col];let y=top+64;
   for(const n of group.rows){n.x=x;n.y=y+n.height/2;y+=n.height+16;}
   groups.push({id:group.id,label:domainLabels[group.id],x:col*336+10,y:top,width:316,height:y-top+4});bottoms[col]=y+40;
  }
  height=Math.max(400,...bottoms);
 }else{
  width=1240;
  const peers=nodes.filter(n=>n.id!==row.id),columns=[[],[]];peers.forEach((n,i)=>columns[i%2].push(n));
  height=Math.max(420,...columns.map(col=>col.reduce((sum,n)=>sum+n.height+24,120)));
  for(const [i,col] of columns.entries()){
   const total=col.reduce((sum,n)=>sum+n.height+24,0)-24;let y=(height-total)/2;
   for(const n of col){n.x=i?1050:190;n.y=y+n.height/2;y+=n.height+24;}
  }
  const focus=nodes.find(n=>n.id===row.id);if(focus){focus.x=620;focus.y=height/2;}
 }
 const ids=new Set(nodes.map(n=>n.id));
 return {row,nodes,groups,width,height,links:links.filter(e=>ids.has(e.a)&&ids.has(e.b)&&(scope==='all'||e.a===row.id||e.b===row.id))};
}
function connectionDetails(row, links, byId, escape) {
 const edges=links.filter(edge=>edge.a===row.id||edge.b===row.id);
 if(!edges.length)return '<p class="muted">No connections match the current filters.</p>';
 return `<ul>${edges.map(edge=>{
  const target=byId.get(edge.a===row.id?edge.b:edge.a);
  return `<li><strong>${escape(relationshipLabel(edge,row.id))}</strong> · <button class="text-button" data-inventory-node-type="competency" data-inventory-node-value="${target.id}">${escape(target.label)}</button><p>${escape(edge.note)}</p><p class="muted">${escape(edge.scopeNote)}</p></li>`;
 }).join('')}</ul>`;
}
export function renderCompetencyGraph(selected,scope,visible,escape,_coreIds,_highlightCore,options={}){
 const {row,nodes,groups,width,height,links}=competencyGraphLayout(selected,scope,visible,options),byId=new Map(nodes.map(n=>[n.id,n]));
 if(!row)return '<p class="muted">No competencies match the current filters.</p>';
 const names={overlap:'Overlaps with',support:'Supports',prerequisite:'Is a prerequisite for'};
 const lines=links.map(e=>{
  const a=byId.get(e.a),b=byId.get(e.b),active=e.a===row.id||e.b===row.id;
  let d;
  if(a.x===b.x){const x=a.x+a.width/2+5;d=`M${x},${a.y} C${x+24},${a.y} ${x+24},${b.y} ${x},${b.y}`;}
  else{const sign=b.x>a.x?1:-1,start=a.x+sign*(a.width/2+5),end=b.x-sign*(b.width/2+9),mid=(start+end)/2;d=`M${start},${a.y} C${mid},${a.y} ${mid},${b.y} ${end},${b.y}`;}
  const marker=e.relation==='overlap'?'':`marker-end="url(#graph-${e.relation}-arrow)"`;
  return `<path d="${d}" class="inventory-graph-edge related-link ${e.relation} ${active?'active':''}" ${marker}><title>${escape(a.label+' · '+names[e.relation]+' · '+b.label+' · '+e.scopeNote)}</title></path>`;
 }).join('');
 const zoom=options.zoom??'fit',size=zoom==='fit'?`min(100%, ${72*width/height}vh)`:`${width*Number(zoom)}px`;
 const context=`<div class="graph-context"><button data-inventory-node-type="domain" data-inventory-node-value="${row.domain}">${escape(row.domainLabel)}</button><span>/</span><button data-inventory-node-type="subdomain" data-inventory-node-value="${escape(row.domain+'|'+row.subdomain)}">${escape(row.subdomain)}</button></div>`;
 return `<section class="inventory-graph compact-graph"><div class="graph-caption"><h3>${scope==='all'?'Competencies by domain':'Selected competency and its connections'}</h3><span>${nodes.length} competencies · ${links.length} connections</span></div>${context}
 <div class="graph-legend"><span>Solid arrow · prerequisite</span><span>Dotted arrow · support</span><span>Dashed line · overlap</span></div>
 <div class="core-network-scroll inventory-graph-scroll" data-graph-key="${escape([selected,scope,options.relation,zoom,visible.map(c=>c.id).join(',')].join('|'))}" tabindex="0" role="region" aria-label="Competency connections">
 <svg xmlns="http://www.w3.org/2000/svg" style="width:${size};min-width:0;max-height:none;margin-inline:auto" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="inventory-network-svg" role="group" aria-label="${scope==='all'?'Competencies grouped by domain':'Selected competency centered between related competencies'}">
 <style>.inventory-network-svg .inventory-graph-edge.related-link.support{stroke:#25685c;stroke-dasharray:2 4}.inventory-network-svg .inventory-graph-edge.related-link.prerequisite{stroke:#74428b}.inventory-network-svg .inventory-graph-edge.related-link.overlap{stroke:#a4482a;stroke-dasharray:6 4}</style>
 <defs>${[['prerequisite','#74428b'],['support','#25685c']].map(([type,color])=>`<marker id="graph-${type}-arrow" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" viewBox="0 0 8 8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${color}"/></marker>`).join('')}</defs>
 ${groups.map(g=>`<g class="graph-domain-frame"><rect x="${g.x}" y="${g.y}" width="${g.width}" height="${g.height}" rx="10"/><text x="${g.x+14}" y="${g.y+23}" class="graph-heading">${wrap(g.label,31).map((l,i)=>`<tspan x="${g.x+14}" dy="${i?18:0}">${escape(l)}</tspan>`).join('')}</text></g>`).join('')}${lines}
 ${nodes.map(n=>`<g class="inventory-graph-node competency ${n.id===row.id?'active':''}" role="button" tabindex="0" data-inventory-node-type="competency" data-inventory-node-value="${n.id}" aria-label="${escape(n.label)}" aria-pressed="${n.id===row.id}" transform="translate(${n.x} ${n.y})"><title>${escape(n.label)} · ${escape(n.domainLabel)}</title><rect x="${-n.width/2}" y="${-n.height/2}" width="${n.width}" height="${n.height}" rx="7"/><text text-anchor="middle" class="graph-node-id" x="0" y="${-n.height/2+19}">${n.id.toUpperCase()}${n.id===row.id?' · SELECTED':''}</text><text text-anchor="middle">${n.lines.map((l,i)=>`<tspan x="0" y="${-n.height/2+43+i*18}">${escape(l)}</tspan>`).join('')}</text>${n.priority!==undefined?`<text class="graph-priority-label" x="0" y="${n.height/2-9}" text-anchor="middle">Priority ${n.priority.toFixed(1)} / 100</text>`:''}</g>`).join('')}
 </svg></div>
 <details class="graph-performance-statements"><summary>Connections for ${escape(row.label)}</summary>${connectionDetails(row,links,byId,escape)}</details>
 <div class="graph-stage-context"><strong>Cycle placements</strong>${row.stages.map(id=>`<button data-inventory-node-type="stage" data-inventory-node-value="${id}">${escape(flywheelStages.find(stage=>stage.id===id).label)} · ${escape(cyclePlacement(row,'step',id).label)}</button>`).join('')}
 ${row.responsibilities.map(id=>`<a href="#cycle/${id}">${escape(data.responsibilities.find(role=>role.id===id).label)} · ${escape(cyclePlacement(row,'responsibility',id).label)}</a>`).join(' · ')}</div>
 <details class="graph-performance-statements"><summary>Performance statements and criteria</summary>${renderPerformanceStatements(row,escape)}</details>${renderCompetencyRequirements(row,escape)}
 </section>`;
}
