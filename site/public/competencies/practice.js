import data from './data.js?v=ca75afd4d098';
import walkthroughs from './downloads/scenario-walkthroughs.json' with { type: 'json' };

const competencies = new Map(data.competencies.map(row => [row.id, row]));
const stages = new Map(data.stages.map(row => [row.id, row]));
const roles = new Map(data.responsibilities.map(row => [row.id, row]));
const caseIndex = new Map(walkthroughs.cases.map(row => [row.id, row]));
const storageKey = 'le-atlas-practice-reviewed-matrix-v1';
const previousCaseKey = 'le-atlas-walkthroughs-v1';
const previousWeightsKey = 'le-atlas-objectives-applied-20261130';
let localPractice;
let storageAvailable = true;

export const objectives = [
  { id: 'capitalism', label: 'Economic value', question: 'How closely does the work address cost, value or viable delivery?' },
  { id: 'flourishing', label: 'Human flourishing', question: 'How closely does the work address learner agency, dignity or well-being?' },
  { id: 'system', label: 'System performance', question: 'How closely does the work address reliable operation of the whole system?' },
  { id: 'learning', label: 'Learning and transfer', question: 'How closely does the work address learning and its use in the intended setting?' },
  { id: 'hire', label: 'Staffing a team', question: 'How closely does the work match a capability this role or team needs?' },
];
const objectiveIds = new Set(objectives.map(row => row.id));
const scale = ['No relevance', 'Slight', 'Moderate', 'Substantial', 'Direct'];
const defaultWeights = () => Object.fromEntries(objectives.map(goal => [goal.id, 20]));

function readStored(key) {
  try {
    const value = JSON.parse(globalThis.localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

function practiceState() {
  if (!localPractice) {
    const earlier = readStored(previousCaseKey);
    const stored = readStored(storageKey);
    const oldWeights = readStored(previousWeightsKey).weights ?? {};
    const retainedWeights = Object.fromEntries(objectives.filter(goal => Number.isFinite(oldWeights[goal.id]) && oldWeights[goal.id] >= 0 && oldWeights[goal.id] <= 100).map(goal => [goal.id, oldWeights[goal.id]]));
    localPractice = {
      answers: { ...earlier.answers, ...stored.answers },
      notes: { ...earlier.notes, ...stored.notes },
      weights: { ...defaultWeights(), ...retainedWeights, ...stored.weights },
      ratings: { ...stored.ratings },
      activeId: competencies.has(stored.activeId) ? stored.activeId : data.competencies[0].id,
    };
  }
  return localPractice;
}

function writePractice() {
  try {
    globalThis.localStorage.setItem(storageKey, JSON.stringify(practiceState()));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

export function exportPracticeState() {
  return JSON.parse(JSON.stringify(practiceState()));
}

const saveMessage = () => storageAvailable ? 'Saved in this browser.' : 'Changes are available for this session. Export your review to keep a copy.';
const caseLink = (id, step) => `#scenarios/${id}/${step}`;
const competencyLink = row => `#explore/${row.id}`;
const selectOption = (escape, value, text, selected) => `<option value="${escape(String(value))}"${selected ? ' selected' : ''}>${escape(String(text))}</option>`;

function storageFeedback() {
  globalThis.document?.querySelectorAll('[data-practice-save-status]').forEach(node => { node.textContent = saveMessage(); });
}

export function handlePracticeEvent(event, rerender) {
  const control = event.target.closest?.('[data-practice-case], [data-practice-answer], [data-practice-note], [data-practice-weight], [data-practice-rating], [data-practice-current]');
  if (!control) return false;
  const attrs = control.dataset;
  const state = practiceState();
  if (event.type === 'change' && 'practiceCase' in attrs && caseIndex.has(control.value)) {
    globalThis.location.hash = caseLink(control.value, 0);
    return true;
  }
  const teachingCase = caseIndex.get(attrs.case);
  const step = teachingCase?.steps[Number(attrs.step)];
  const caseKey = `${attrs.case}|${attrs.step}`;
  if (event.type === 'click' && 'practiceAnswer' in attrs && step?.choices.some(choice => choice.id === attrs.practiceAnswer)) {
    state.answers[caseKey] = attrs.practiceAnswer;
  } else if (event.type === 'input' && 'practiceNote' in attrs && step) {
    state.notes[caseKey] = control.value;
    writePractice();
    storageFeedback();
    return true;
  } else if (event.type === 'change' && objectiveIds.has(attrs.practiceWeight)) {
    const weight = control.valueAsNumber;
    if (!Number.isInteger(weight) || weight < 0 || weight > 100) { control.reportValidity(); return true; }
    state.weights[attrs.practiceWeight] = weight;
  } else if (event.type === 'change' && 'practiceCurrent' in attrs && competencies.has(control.value)) {
    state.activeId = control.value;
  } else if (event.type === 'change' && objectiveIds.has(attrs.practiceRating) && competencies.has(attrs.competency)) {
    const ratings = state.ratings[attrs.competency] ??= {};
    if (control.value === '') delete ratings[attrs.practiceRating];
    else if (/^[0-4]$/.test(control.value)) ratings[attrs.practiceRating] = Number(control.value);
    else return false;
  } else {
    return false;
  }
  writePractice();
  rerender?.();
  return true;
}

function cycleLinks(step, escape) {
  const steps = step.stages.map(id => `<a href="#cycle/${id}">${escape(stages.get(id).label)}</a>`);
  const continuing = step.responsibilities.map(id => `<a href="#cycle/${id}">${escape(roles.get(id).label)}</a>`);
  return `<p><strong>Cycle work</strong> ${steps.join(' · ')}</p><p><strong>Continuing responsibilities</strong> ${continuing.join(' · ')}</p>`;
}

function usesCards(step, escape) {
  return step.uses.map(use => {
    const row = competencies.get(use.id);
    const performance = row.performanceStatements[0];
    return `<article><small>${escape(row.domainLabel)}</small><h4><a href="${competencyLink(row)}">${escape(row.label)}</a></h4>
      <p>${escape(use.contribution)}</p>${performance ? `<details><summary>Performance and evidence</summary><p>${escape(performance.statement)}</p>
      <p><strong>Evidence</strong> ${escape(performance.evidence)}</p><p>${escape(performance.criteria[0])}</p></details>` : ''}</article>`;
  }).join('');
}

function caseCoverage(teachingCase, escape) {
  const used = new Set(teachingCase.steps.flatMap(step => step.uses.map(row => row.id)));
  const rows = data.competencies.filter(row => used.has(row.id));
  const headers = teachingCase.steps.map((_, i) => `<th scope="col"><a aria-label="Open decision ${i + 1}" href="${caseLink(teachingCase.id, i)}">${i + 1}</a></th>`).join('');
  const body = rows.map(row => `<tr><th scope="row"><a href="${competencyLink(row)}">${escape(row.label)}</a></th>${teachingCase.steps.map((step, i) => `<td>${step.uses.some(use => use.id === row.id) ? `<a href="${caseLink(teachingCase.id, i)}" aria-label="${escape(row.label)} at decision ${i + 1}">●</a>` : '—'}</td>`).join('')}</tr>`).join('');
  return `<details class="review-fold"><summary>Where the ${rows.length} competencies recur in this case</summary><div class="scenario-coverage-scroll"><table class="scenario-coverage"><thead><tr><th scope="col">Competency</th>${headers}</tr></thead><tbody>${body}</tbody></table></div></details>`;
}

function allCaseCoverage(escape) {
  const used = new Set(walkthroughs.cases.flatMap(teachingCase => teachingCase.steps.flatMap(step => step.uses.map(use => use.id))));
  const remaining = data.competencies.filter(row => !used.has(row.id));
  const body = remaining.length ? `<p>These competencies have no worked example in the cases.</p>${relatedCompetencies(remaining, escape)}` : '';
  return `<details class="review-fold"><summary>Coverage across all ${walkthroughs.cases.length} cases</summary><p>The cases illustrate ${used.size} of the ${data.competencies.length} competencies in the matrix.</p>${body}</details>`;
}

export function renderScenarios(escape, options = {}) {
  const teachingCase = caseIndex.get(options.caseId) ?? walkthroughs.cases[0];
  const givenIndex = Number(options.step ?? 0);
  const index = Number.isInteger(givenIndex) ? Math.max(0, Math.min(teachingCase.steps.length - 1, givenIndex)) : 0;
  const step = teachingCase.steps[index];
  const key = `${teachingCase.id}|${index}`;
  const state = practiceState();
  const answer = step.choices.find(choice => choice.id === (options.answers ?? state.answers)[key]);
  const note = (options.notes ?? state.notes)[key] ?? '';
  const chooser = walkthroughs.cases.map(item => selectOption(escape, item.id, item.title, item.id === teachingCase.id)).join('');
  const episodes = teachingCase.steps.map((episode, i) => `<a class="outline" href="${caseLink(teachingCase.id, i)}" ${i === index ? 'aria-current="step"' : ''}>${i + 1}. ${escape(episode.title)}</a>`).join('');
  const choices = step.choices.map(choice => `<button type="button" data-practice-answer="${escape(choice.id)}" data-case="${teachingCase.id}" data-step="${index}" aria-pressed="${choice.id === answer?.id}">${escape(choice.label)}</button>`).join('');
  return `<main class="scenario-page"><div class="section-intro"><h1>Practice cases</h1><p>Explore a learning engineering decision, inspect the evidence and see how the work is shared.</p></div>
    <label class="scenario-picker">Choose a case<select data-practice-case>${chooser}</select></label>
    <section class="scenario-brief"><small>Fictional case</small><h2>${escape(teachingCase.title)}</h2><p>${escape(teachingCase.brief)}</p><p><strong>Capability to investigate</strong> ${escape(teachingCase.success)}</p></section>
    <nav class="scenario-stages" aria-label="Case decisions">${episodes}</nav>
    <section class="scenario-decision"><p class="eyebrow">Decision ${index + 1} of ${teachingCase.steps.length}</p><h2>${escape(step.title)}</h2><p>${escape(step.context)}</p>${cycleLinks(step, escape)}
    <div class="scenario-observations"><h3>Evidence available</h3><ul>${step.evidence.map(item => `<li>${escape(item)}</li>`).join('')}</ul></div>
    <h3>${escape(step.question)}</h3><div class="scenario-choices">${choices}</div>
    ${answer ? `<div class="scenario-response" role="status"><strong>Reasoning to examine</strong><p>${escape(answer.feedback)}</p></div>` : ''}
    <h3>Who does the work?</h3><p><strong>Learning engineer</strong> ${escape(step.owner)}</p><p><strong>Partners and specialists</strong> ${escape(step.specialist)}</p>
    <h3>Competencies used together</h3><p>${escape(step.artifact)} brings these decisions together.</p><div class="scenario-competencies">${usesCards(step, escape)}</div>
    <div class="scenario-gap"><h3>${escape(step.reflection)}</h3><label>Your observation<textarea data-practice-note data-case="${teachingCase.id}" data-step="${index}">${escape(String(note))}</textarea></label><small data-practice-save-status>${saveMessage()}</small></div>
    <nav class="walk-controls" aria-label="Adjacent decisions">${index > 0 ? `<a href="${caseLink(teachingCase.id, index - 1)}">← Previous decision</a>` : '<span></span>'}${index < teachingCase.steps.length - 1 ? `<a href="${caseLink(teachingCase.id, index + 1)}">Next decision →</a>` : '<span></span>'}</nav></section>
    ${caseCoverage(teachingCase, escape)}${allCaseCoverage(escape)}<p><a href="downloads/scenario-walkthroughs.json" download>Download the cases and their competency links</a></p></main>`;
}

export function priorityScore(id, weights, ratings) {
  const active = objectives.filter(goal => Number.isFinite(weights[goal.id]) && weights[goal.id] > 0);
  const row = ratings[id] ?? {};
  if (!active.length || !active.every(goal => Number.isInteger(row[goal.id]) && row[goal.id] >= 0 && row[goal.id] <= 4)) return null;
  const totalWeight = active.reduce((sum, goal) => sum + weights[goal.id], 0);
  return active.reduce((sum, goal) => sum + weights[goal.id] * row[goal.id], 0) / totalWeight;
}

export function renderPriorities(escape, weights, visible = data.competencies) {
  const state = practiceState();
  const goalWeights = { ...state.weights, ...weights };
  const available = visible.filter(row => competencies.has(row.id));
  const selected = available.find(row => row.id === state.activeId) ?? available[0];
  const fields = objectives.map(goal => `<label class="objective-weight">${escape(goal.label)}<input type="number" min="0" max="100" step="1" required value="${escape(String(goalWeights[goal.id]))}" data-practice-weight="${goal.id}" aria-label="Weight for ${escape(goal.label)}"></label>`).join('');
  const ranked = available.map(row => ({ row, score: priorityScore(row.id, goalWeights, state.ratings) })).filter(item => item.score !== null).sort((a, b) => b.score - a.score);
  const ranking = ranked.length ? `<ol>${ranked.map(({ row, score }) => `<li><a href="${competencyLink(row)}">${escape(row.label)}</a> · ${score.toFixed(2)} / 4</li>`).join('')}</ol>` : '<p>A competency appears here after you rate it for every objective with a positive weight.</p>';
  let editor = '<p>No competencies match the current filters.</p>';
  if (selected) {
    const rowRatings = state.ratings[selected.id] ?? {};
    const selector = available.map(row => selectOption(escape, row.id, `${row.domainLabel} · ${row.label}`, row.id === selected.id)).join('');
    const ratings = objectives.map(goal => `<label class="objective-weight">${escape(goal.label)}<small>${escape(goal.question)}</small><select data-practice-rating="${goal.id}" data-competency="${selected.id}">${selectOption(escape, '', 'Choose a rating', rowRatings[goal.id] === undefined)}${scale.map((label, i) => selectOption(escape, i, `${i} · ${label}`, rowRatings[goal.id] === i)).join('')}</select></label>`).join('');
    editor = `<label class="scenario-picker">Competency<select data-practice-current>${selector}</select></label><p>${escape(selected.statement)} <a href="${competencyLink(selected)}">View evidence</a></p><div class="objective-sliders">${ratings}</div>`;
  }
  return `<main class="scenario-page"><div class="section-intro"><h1>Set priorities for your team</h1><p>Weight the objectives that matter to a specific decision, then rate how closely each competency serves them in your setting.</p></div>
    <section><h2>Objective weights</h2><p>Enter a weight from 0 to 100 for each objective. Zero excludes that objective.</p><div class="objective-sliders">${fields}</div></section>
    <section><h2>Rate a competency</h2>${editor}<small data-practice-save-status>${saveMessage()}</small></section>
    <section><h2>Your ranking</h2><p>Each score is the weighted average of your relevance ratings, on a scale of 0 to 4.</p>${ranking}</section></main>`;
}

function relatedCompetencies(items, escape) {
  return `<ul>${items.map(row => `<li><a href="${competencyLink(row)}">${escape(row.label)}</a></li>`).join('')}</ul>`;
}

export function renderReferences(escape, domainId = '') {
  const activeDomain = data.domains.find(row => row.id === domainId);
  const rows = data.competencies.filter(row => !activeDomain || row.domain === activeDomain.id);
  const availableRoles = (data.specialists ?? []).filter(role => rows.some(row => row.specialistIds.includes(role.id)));
  const availableRefs = (data.references ?? []).filter(ref => rows.some(row => row.referenceIds.includes(ref.id)));
  const domainLinks = data.domains.map(domain => `<a href="#references/${domain.id}" ${domain.id === activeDomain?.id ? 'aria-current="page"' : ''}>${escape(domain.label)}</a>`);
  const roleCards = availableRoles.map(role => `<details class="reference-item"><summary>${escape(role.label)}</summary><div><p>${escape(role.description)}</p>${relatedCompetencies(rows.filter(row => row.specialistIds.includes(role.id)), escape)}</div></details>`).join('');
  const references = availableRefs.map(ref => {
    const linked = rows.filter(row => row.referenceIds.includes(ref.id));
    const metadata = [ref.issuer ?? ref.provider, ref.type, ref.version].filter(Boolean).map(escape).join(' · ');
    const urls = [[ref.url, 'Publisher'], [ref.documentUrl, 'Publication']].filter(([url], index, items) => /^https?:\/\//.test(url ?? '') && items.findIndex(([seen]) => seen === url) === index);
    const sourceLinks = urls.map(([url, label]) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`).join(' · ');
    return `<details class="reference-item"><summary>${escape(ref.title ?? ref.label)}</summary><div><p>${metadata}</p>${ref.audience ? `<p><strong>Intended audience</strong> ${escape(ref.audience)}</p>` : ''}${sourceLinks ? `<p>${sourceLinks}</p>` : ''}<h3>Related competencies</h3>${relatedCompetencies(linked, escape)}</div></details>`;
  }).join('');
  return `<main class="reference-page"><div class="section-intro"><h1>Specialists and reference documents</h1><p>Find the expertise a learning engineer brings into the work and the external documents associated with each competency.</p></div>
    <nav class="reference-filters" aria-label="Filter references by domain"><a href="#references" ${activeDomain ? '' : 'aria-current="page"'}>All domains</a>${domainLinks.join(' ')}</nav>
    ${activeDomain ? `<h2>${escape(activeDomain.label)}</h2>` : ''}<section><h2>Specialist contributions</h2>${roleCards || '<p>No specialist roles are linked to this selection.</p>'}</section>
    <section><h2>External references</h2><p>These links identify documents to consult for additional depth. The publishers define the scope and audience of each document.</p>${references || '<p>No external references are linked to this selection.</p>'}</section></main>`;
}
