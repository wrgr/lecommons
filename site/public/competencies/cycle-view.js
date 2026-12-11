import data from './data.js?v=d41752bcde76';
import {renderPerformanceContent, renderWorkbookNotes} from './performance-view.js?v=d41752bcde76';

const point = (radius, angle) => [radius * Math.cos(angle * Math.PI / 180), radius * Math.sin(angle * Math.PI / 180)];
function sector(inner, outer, start, end) {
  return `M${point(inner, start)} L${point(outer, start)} A${outer},${outer} 0 0 1 ${point(outer, end)} L${point(inner, end)} A${inner},${inner} 0 0 0 ${point(inner, start)} Z`;
}
function wrap(text, width) {
  const lines = [];
  for (const word of text.split(' ')) {
    if (lines.length && lines.at(-1).length + word.length < width) lines[lines.length - 1] += ' ' + word;
    else lines.push(word);
  }
  return lines;
}

export function cycleSVG(step, role, escape, {compact = false, prefix = 'cycle'} = {}) {
  const text = (x, y, lines, size) => `<text x="${x}" y="${y - (lines.length - 1) * size * .61}" text-anchor="middle" dominant-baseline="middle" style="font-size:${size}px">${lines.map((line, i) => `<tspan x="${x}" dy="${i ? size * 1.22 : 0}">${escape(line)}</tspan>`).join('')}</text>`;
  const wedges = data.stages.map(stage => {
    const angle = -90 + stage.id * 60;
    const [x, y] = point(151, angle);
    const active = !role && step !== '' && String(stage.id) === String(step);
    const lines = wrap(stage.shortLabel || stage.label, 16);
    return `<g class="cycle-pick" role="button" tabindex="0" data-flower-stage="${stage.id}" aria-pressed="${active}" aria-label="Step ${stage.id + 1} · ${escape(stage.label)}"><title>${stage.id + 1}. ${escape(stage.label)}</title>
      <path class="cycle-wedge-face" d="${sector(62, 227, angle - 28, angle + 28)}" stroke-width="2"/>
      ${text(x, y - 38, [String(stage.id + 1)], 19)}${text(x, y + 9, lines, 18)}
      <path d="M${point(234, angle - 22)} A234,234 0 0 1 ${point(234, angle + 22)}" fill="none" stroke="#607f89" stroke-width="1.5" marker-end="url(#${prefix}-arrow)"/></g>`;
  }).join('');
  const rings = data.responsibilities.map((responsibility, i) => {
    const radius = 254 + i * 36;
    const active = responsibility.id === role;
    return `<g class="cycle-pick" role="button" tabindex="0" data-cycle-responsibility="${responsibility.id}" aria-pressed="${active}" aria-label="Throughout all six steps · ${escape(responsibility.label)}"><title>Throughout the cycle · ${escape(responsibility.label)}</title>
      <circle r="${radius}" fill="none" stroke="${i ? '#e6d9ec' : '#d4e8df'}" stroke-width="28"/>
      <circle r="${radius - 14}" fill="none" class="cycle-band-edge" stroke="${i ? '#aa8ab3' : '#7fa99a'}"/>
      <circle r="${radius + 14}" fill="none" class="cycle-band-edge" stroke="${i ? '#aa8ab3' : '#7fa99a'}"/>
      <defs><path id="${prefix}-role-${i}" d="M${-radius},0 A${radius},${radius} 0 1 1 ${radius},0 A${radius},${radius} 0 1 1 ${-radius},0"/></defs>
      <text style="font-size:16px" dominant-baseline="middle"><textPath href="#${prefix}-role-${i}" startOffset="25%" text-anchor="middle">${escape(responsibility.label)}</textPath></text>
      <text style="font-size:14px" x="0" y="${radius}" text-anchor="middle" dominant-baseline="middle">Throughout all six steps</text></g>`;
  }).join('');
  const dimensions = compact ? 'x="-198" y="-198" width="396" height="396"' : 'class="cycle-wheel" width="640" height="640"';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${dimensions} viewBox="-320 -320 640 640" role="group" aria-label="Learning Engineering Cycle with six steps and two continuing responsibilities">
    <style>.cycle-wheel text,.cycle-content text{font-family:Arial,sans-serif;fill:#173c49;font-weight:600;pointer-events:none}.cycle-pick{cursor:pointer}.cycle-wedge-face{fill:#e9f2f4;stroke:#9ebac5}.cycle-band-edge{stroke-width:1}.cycle-pick[aria-pressed=true] .cycle-wedge-face{fill:#c0e6db;stroke:#256b60}.cycle-pick[aria-pressed=true] .cycle-band-edge{stroke:#294d50;stroke-width:3}.cycle-pick:focus-visible path,.cycle-pick:focus-visible circle{stroke:#102e35;stroke-width:5}</style>
    <defs><marker id="${prefix}-arrow" markerUnits="userSpaceOnUse" markerWidth="5" markerHeight="5" viewBox="0 0 5 5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 Z" fill="#607f89"/></marker></defs>
    <g class="cycle-content">${wedges}<circle r="54" fill="#fff" stroke="#c2d4da"/>${text(0, -5, ['Learning', 'Engineering'], 14)}${text(0, 27, ['Cycle'], 14)}${rings}</g></svg>`;
}

export function cycleRows(step, role, {wedges = {}, cycleScope = false, cycleDomain = ''} = {}) {
  return data.competencies.filter(row => {
    if (cycleDomain && row.domain !== cycleDomain) return false;
    if (cycleScope && !(wedges[row.domain] > 0)) return false;
    return role ? row.responsibilities.includes(role) : row.stages.includes(Number(step));
  });
}

export function cycleContext(stepId, roleId) {
  const step = data.stages.find(item => String(item.id) === String(stepId)) || data.stages[0];
  const role = data.responsibilities.find(item => item.id === roleId);
  return {step, role, selection: role?.id ?? String(step.id)};
}

export function cyclePlacement(row, kind, id) {
  const places = kind === 'step' ? row.stagePlacements : row.responsibilityPlacements;
  const note = places.find(place => String(place.id) === String(id))?.note || '';
  if (row.primary.kind === kind && String(row.primary.id) === String(id)) return {label: 'Primary', note};
  if (row.primary.kind === 'across' && kind === 'step') return {label: 'Cross-cycle', note};
  return {label: 'Secondary', note};
}

function renderApplication(row, step, responsibility, escape) {
  const kind = responsibility ? 'responsibility' : 'step';
  const id = responsibility?.id ?? step.id;
  const placement = cyclePlacement(row, kind, id);
  const performance = row.performanceStatements.filter(item => responsibility ? item.responsibilities.includes(id) : item.cycleSteps.includes(id));
  return `<details class="cycle-work-item" data-preserve-open="cycle-${id}-${row.id}"><summary><span>${escape(row.label)}</span><small>${escape(placement.label)}</small></summary>
    <p>${escape(row.statement)}</p>${placement.note ? `<p><strong>Why it applies here</strong> · ${escape(placement.note)}</p>` : ''}
    ${performance.map(item => `<section><h4>Performance statement</h4>${renderPerformanceContent(item, escape)}</section>`).join('')}
    <details><summary>Workbook criteria and review notes for this competency</summary>${renderWorkbookNotes(row, escape) || '<p>No additional workbook notes.</p>'}</details>
    <button class="text-button" id="cycle-detail-${row.id}" data-select="${row.id}">Open competency details</button></details>`;
}

export function renderCycleWork(stepId, roleId, escape, options = {}) {
  const {step, role} = cycleContext(stepId, roleId);
  const rows = cycleRows(step.id, role?.id, options);
  const kind = role ? 'responsibility' : 'step';
  const id = role?.id ?? step.id;
  const counts = new Map();
  for (const row of rows) {
    const {label} = cyclePlacement(row, kind, id);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const countsText = ['Primary', 'Secondary', 'Cross-cycle'].filter(label => counts.has(label))
    .map(label => `${counts.get(label)} ${label.toLowerCase()}`).join(' · ');
  const scopeLabel = options.cycleScope
    ? data.domains.filter(d=>options.wedges?.[d.id]>0).map(d=>d.label).join(', ')
    : data.domains.find(d => d.id === options.cycleDomain)?.label || 'all domains';
  const groups = data.domains.map(domain => {
    const inDomain = rows.filter(row => row.domain === domain.id);
    return inDomain.length ? `<section class="cycle-domain"><h3>${escape(domain.label)}</h3>${inDomain.map(row => renderApplication(row, step, role, escape)).join('')}</section>` : '';
  }).join('');
  return `<header class="cycle-work-header"><p class="cycle-context">${role ? 'Continuing responsibility' : 'Step ' + (step.id + 1) + ' of ' + data.stages.length}</p>
    <h2 id="cycle-work-heading" tabindex="-1">${escape(role?.label || step.label)}</h2>
    ${!role && step.question ? `<p class="cycle-question">${escape(step.question)}</p>` : ''}<p>${escape(role ? role.outcome : step.outcome)}</p></header>
    <p class="cycle-results-count">${rows.length} ${rows.length === 1 ? 'competency' : 'competencies'} · ${escape(scopeLabel)}${countsText ? ` · ${escape(countsText)}` : ''}</p>
    ${groups || `<div class="cycle-empty"><p>No competencies are mapped to this ${role ? 'responsibility' : 'step'} for the selected domains.</p><button class="text-button" id="cycle-clear-domain">Show all domains</button></div>`}`;
}

export function renderCycleExplorer(stepId, roleId, escape, options = {}) {
  const {step, role, selection} = cycleContext(stepId, roleId);
  const hasWedges = data.domains.some(domain => options.wedges?.[domain.id] > 0);
  const scope = options.cycleScope ? 'wedges' : options.cycleDomain || '';
  const option = (id, label, selected) => `<option value="${id}"${String(id) === selected ? ' selected' : ''}>${escape(label)}</option>`;
  return `<section class="cycle-explorer" aria-label="Explore the Learning Engineering Cycle"><div class="cycle-layout">
      <div class="cycle-picker" aria-label="Cycle filters">
        <label for="cycle-context">Step or responsibility<select id="cycle-context">
          <optgroup label="Technical steps">${data.stages.map(s => option(s.id, `${s.id + 1}. ${s.label}`, selection)).join('')}</optgroup>
          <optgroup label="Continuing responsibilities">${data.responsibilities.map(r => option(r.id, r.label, selection)).join('')}</optgroup>
        </select></label>
        <label for="cycle-domain">Domain<select id="cycle-domain">
          ${option('', 'All domains', scope)}${hasWedges ? option('wedges', 'Selected ring domains', scope) : ''}
          ${data.domains.map(d => option(d.id, d.label, scope)).join('')}
        </select></label>
      </div>
    <aside class="cycle-overview" aria-label="Cycle overview"><figure class="cycle-diagram">
      ${cycleSVG(String(step.id), role?.id, escape)}
      <figcaption>Evidence can reopen an earlier decision at any step.</figcaption>
      <button class="text-button cycle-jump" id="cycle-jump">View selected work</button>
    </figure>
    <details class="cycle-audit-links" data-preserve-open="cycle-sources"><summary>Sources and downloads</summary>
      <p>Jodi Lis and William Gray-Roncal describe the six steps and two continuing responsibilities in “The Integrated Learning Engineering Cycle,” in <em>From Parts to Purpose: A Systems Approach to Learning Engineering</em>.</p>
      <ul><li><button class="text-button" id="cycle-download">Download the selected wheel (SVG)</button></li><li><a href="downloads/cycle-realignment.xlsx" download>Download cycle mappings (Excel)</a></li><li><a href="#coverage">See cycle coverage</a></li></ul>
    </details></aside>
    <div class="cycle-content-column">
      <p class="cycle-announcement" id="cycle-announcement" role="status"></p>
      <section id="cycle-work" class="cycle-work" aria-labelledby="cycle-work-heading" data-cycle-context="${selection}">${renderCycleWork(stepId, roleId, escape, options)}</section>
    </div></div></section>`;
}
