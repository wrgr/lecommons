import data from './data.js?v=25072f208051';

export const inventory = data.competencies;
export const domainLabels = Object.fromEntries(data.domains.map(d => [d.id, d.label]));
export const flywheelStages = data.stages;
export const inventoryLinks = data.relationships;
export const byId = new Map(inventory.map(c => [c.id, c]));
export const byReviewId = new Map(inventory.map(c => [c.reviewId, c]));
export const performanceStatementsFor = row => row.performanceStatements;
export const relatedTo = id => inventoryLinks.filter(edge => edge.a === id || edge.b === id);
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));

export function relationLabel(edge, id) {
  if (edge.relation === 'overlap') return 'Overlaps with';
  if (edge.relation === 'support') return edge.a === id ? 'Supports' : 'Supported by';
  return edge.a === id ? 'Prerequisite for' : 'Requires first';
}

export function placementLabel(primary) {
  if (primary.kind === 'step') return data.stages.find(s => s.id === primary.id).label;
  if (primary.kind === 'responsibility') return data.responsibilities.find(r => r.id === primary.id).label;
  return 'Across steps (no single primary step)';
}

export function filterInventory({domain = '', stage = '', term = ''} = {}) {
  const words = term.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return inventory.filter(row => {
    if (domain && row.domain !== domain) return false;
    if (stage && !row.stages.includes(Number(stage)) && !row.responsibilities.includes(stage)) return false;
    const text = [row.id, row.reviewId, row.label, row.statement, row.subdomain, row.domainLabel, ...row.roleCriteria.member, ...row.roleCriteria.engineer, row.roleCriteria.sources].join(' ').toLocaleLowerCase();
    return words.every(word => text.includes(word));
  });
}

export const domainColors=['#517fa4','#438b94','#59936b','#9a719d','#bc8647','#5377ac','#a97666','#538d83'];
export const domainColor = Object.fromEntries(['d001','d002','d003','d004','d005','d006','d009'].map((id, i) => [id, domainColors[i]]));
