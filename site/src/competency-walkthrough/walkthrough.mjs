import {parseCompetencyTable} from './table-import.mjs';

const paradoxTitle = 'Connections to LE Paradox, Wagner 2026';
const chapters = [
  ['domains', 'The domains'],
  ['systems', 'The systems approach'],
  ['meaning', 'What each domain does'],
  ['competencies', 'The competencies'],
  ['together', 'Worked example'],
  ['maps', 'Read the maps'],
  ['wagner-2026', paradoxTitle]
];
const defaultAccents = ['#427150','#4c6895','#4d7582','#326c76','#825f86','#896631','#497a6e'];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option = (value, label, current) => `<option value="${escape(value)}"${String(value) === String(current) ? ' selected' : ''}>${escape(label)}</option>`;

export function bootWalkthrough(doc, win, data) {
  const storageKey = data.storageKey;
  const base = win.location.protocol === 'file:' && data.atlasUrl ? data.atlasUrl : data.atlasBase;
  const atlasLink = (path, label) => `<a href="${escape(base + path)}">${escape(label)}</a>`;
  const atlasHome = doc.getElementById('atlas-link');
  if (atlasHome) atlasHome.href = base + '#home';
  const chapter = doc.getElementById('chapter');
  const navigation = doc.getElementById('chapter-nav');
  const previous = doc.getElementById('previous');
  const next = doc.getElementById('next');
  const progress = doc.getElementById('progress');
  const fullscreen = doc.getElementById('fullscreen');
  const domains = new Map(data.domains.map((d, i) => [d.id, {...d, accent: defaultAccents[i]}]));
  const state = {index: 0, domain: data.domains[0].id, competency: 0, step: 0, exampleStep: 0,
                 rows: data.competencies, pasted: '', draft: '', importOpen: false, message: '', scan: false};
  try {
    const saved = win.localStorage.getItem(storageKey);
    if (saved) {
      state.rows = parseCompetencyTable(saved, data.domains);
      state.pasted = saved;
    }
  } catch { /* The reference table works when storage is unavailable. */ }
  if (fullscreen && doc.fullscreenEnabled) {
    fullscreen.hidden = false;
    fullscreen.addEventListener('click', async () => {
      try {
        if (doc.fullscreenElement) await doc.exitFullscreen();
        else await doc.documentElement.requestFullscreen();
      } catch {
        fullscreen.hidden = true;
      }
    });
    doc.addEventListener('fullscreenchange', () => {
      fullscreen.textContent = doc.fullscreenElement ? 'Exit full screen' : 'Full screen';
    });
  }
  const chapterPicker = `<label class="chapter-picker">Chapter<select id="chapter-choice">${chapters.map(([key, label], i) => option(key, (i + 1) + '. ' + label, chapters[0][0])).join('')}</select></label>`;
  navigation.innerHTML = chapterPicker + chapters.map(([key, label], i) => `<a href="#${key}"><span class="step-number" aria-hidden="true">${i + 1}</span>${label}</a>`).join('');

  const chapterChoice = doc.getElementById('chapter-choice');
  chapterChoice.addEventListener('change', () => { win.location.hash = '#' + chapterChoice.value; });

  function intro(title, description) {
    return `<header class="chapter-header"><h1 id="chapter-heading" tabindex="-1">${escape(title)}</h1><p>${escape(description)}</p></header>`;
  }
  function opening() {
    return `<div class="opening"><div class="hero"><h1 id="chapter-heading" tabindex="-1">Seven domains, one learning system.</h1>
      <p>Follow a support team as it helps trainees handle difficult calls. Choose a domain to see its part in the pilot, or start with the learning cycle.</p>
      <a class="start-chapter" href="#systems">Start the walkthrough</a>
      <a class="hero-review-link" href="#competencies">Review the ${data.competencies.length} competencies</a></div>
      <nav class="domain-index" aria-label="Explore a domain">${[...domains.values()].map(d => `<a href="#meaning/${d.id}" style="--accent:${d.accent}"><strong>${escape(d.label)}</strong><span>${escape(data.narrative.profiles[d.id].question)}</span></a>`).join('')}</nav></div>`;
  }
  function track(selected, use) {
    return `<ol class="cycle-track" aria-label="Six technical steps">${data.stages.map(s => `<li><button id="${use}-${s.id}" class="cycle-step" type="button" data-${use}="${s.id}" aria-pressed="${s.id === selected}"><span class="number" aria-hidden="true">${s.id + 1}</span><span>${escape(s.label)}</span></button></li>`).join('')}</ol>`;
  }
  function bands(example) {
    const plain = {lead: 'Make ownership and handoffs clear at every step.', responsible: 'Carry learner rights, access, and safeguards through every decision.'};
    return `<div class="two-bands" aria-label="Continuing responsibilities">${data.responsibilities.map(r => `<div class="responsibility"><strong>${escape(r.label)}</strong><span>${escape(example ? data.narrative.case.responsibilities.find(item => item.id === r.id).text : plain[r.id])}</span></div>`).join('')}</div>`;
  }
  function systems() {
    const step = data.stages[state.step];
    return `${intro('The systems approach', 'Choose a step to see the decision the team faces and what it passes on. Leadership and responsible practice run through all six steps.')}
      ${track(step.id, 'cycle-step')}${bands(false)}
      <article class="detail step-detail" aria-label="Selected technical step" aria-live="polite">
        <div><p class="kicker">Step ${step.id + 1} of ${data.stages.length}</p><h2>${escape(step.label)}</h2><p>${escape(step.question)}</p></div>
        <div><p class="kicker">What the team carries forward</p><p>${escape(step.outcome)}</p></div></article>
      <p class="iteration-note">Return to an earlier step when new evidence changes a decision.</p>`;
  }
  function meaning() {
    const d = domains.get(state.domain);
    const profile = data.narrative.profiles[d.id];
    return `${intro('What each domain does', 'Choose a domain to see what it contributes to the pilot and who shares the work.')}
      <div class="domain-layout"><div class="domain-choices" aria-label="Choose a domain">${[...domains.values()].map(item => `<button id="profile-${item.id}" class="choice" type="button" data-domain="${item.id}" style="--accent:${item.accent}" aria-pressed="${item.id === d.id}">${escape(item.label)}</button>`).join('')}</div>
      <article class="detail domain-detail" aria-live="polite" style="--accent:${d.accent}"><h2>${escape(d.label)}</h2><p>${escape(profile.contribution)}</p>
        <dl><div><dt>Example from the training pilot</dt><dd>${escape(profile.example)}</dd></div><div><dt>Where roles meet</dt><dd>${escape(profile.boundary)}</dd></div></dl></article></div>`;
  }
  function statementSources(row) {
    if (!row.sources) return '';
    const {comparisons, task, workbookRow} = row.sources;
    const comparisonLinks = comparisons.map(reference => `<li><a href="${escape(reference.url)}">${escape(reference.title)}</a>${reference.accessNote ? ` <small>${escape(reference.accessNote)}</small>` : ''}</li>`).join('');
    return `<details class="statement-sources"><summary aria-label="Sources for ${escape(row.label)}">Sources</summary>
      <dl><div><dt>Exact wording</dt><dd>${atlasLink('#explore/' + row.id, 'Reference matrix · ' + row.id.toUpperCase())}${workbookRow ? `<br>${escape(workbookRow)}` : ''}</dd></div>
      <div><dt>Comparison sources</dt><dd>${comparisonLinks ? `<ul>${comparisonLinks}</ul>` : 'None recorded for this competency.'}</dd></div>
      <div><dt>Occupational source task</dt><dd>${task ? `<a href="${escape(task.url)}">O*NET task ${escape(task.id)} · ${escape(task.occupation)}</a>` : 'No O*NET task is mapped to this draft criterion.'}</dd></div></dl></details>`;
  }
  function supportingText(label, text) {
    if (!text) return '';
    const linked = text.split(/(https?:\/\/(?:[^\s<>()\[\]]|\([^\s()]*\))+)/gu).map(part => {
      if (!/^https?:\/\//u.test(part)) return escape(part);
      const url = part.replace(/[.,;]+$/u, '');
      return `<a href="${escape(url)}">${escape(url)}</a>${escape(part.slice(url.length))}`;
    }).join('');
    return `<details><summary>${escape(label)}</summary><p class="source-provenance">${linked}</p></details>`;
  }
  function performance(row) {
    if (!row.sources) return '';
    const items = row.performance.map(item => `<h3>Atlas performance criterion · H</h3>
      <ul>${item.criteria.map(text => `<li>${escape(text)}</li>`).join('')}</ul>`).join('');
    const ai = row.workbookSuggestions;
    const source = row.atlasSource || row.criterionSource;
    return `<section class="review-evidence" aria-label="Evidence for ${escape(row.label)}">
      <h3>Team target criterion · F${escape(row.sourceRow)}</h3>
      <p>${row.discussedCriterion ? escape(row.discussedCriterion) : 'Open for team review.'}</p>
      ${items}${row.draftCriterion ? `<h3>Draft Atlas criterion · H</h3><p>${escape(row.draftCriterion)}</p>` : ''}
      ${row.draftRoleNote ? `<h3>Draft role note · H</h3><p>${escape(row.draftRoleNote)}</p>` : ''}
      ${source ? `<details><summary>Criterion source · I${escape(row.sourceRow)}</summary><p class="source-provenance">${escape(source)}</p>
      ${row.performance.map(item => `<a href="${escape(item.task.url)}">O*NET task ${escape(item.task.id)}</a>`).join(' · ')}</details>` : ''}
      ${supportingText('Competency source · J' + row.sourceRow, row.catalogProvenance)}
      ${supportingText('Example cases and papers · K' + row.sourceRow, row.practiceExamples)}
      ${ai.length ? `<details><summary>Historical AI suggestions · G (${ai.length})</summary><ol>${ai.map(text => `<li>${escape(text)}</li>`).join('')}</ol></details>` : ''}
      </section>`;
  }
  function linkedCompetency(id, label) {
    const row = data.competencies.find(item => item.id === id);
    return `<a href="#competencies/${escape(id)}" title="${escape(row.label)}">${escape(label ?? row.label)} (${escape(id.toUpperCase())})</a>`;
  }
  function handoffs(row) {
    if (!row.id) return '';
    const incoming = data.flow.edges.filter(edge => edge.to === row.id);
    const outgoing = data.flow.edges.filter(edge => edge.from === row.id);
    const external = data.flow.externalInputs[row.id] ?? [];
    const list = (edges, endpoint) => edges.map(edge => `<li>${linkedCompetency(edge[endpoint])} · ${escape(edge.input)}
      ${edge.inferred ? '<span class="flow-kind"> · Inferred</span>' : ''}${edge.note ? `<p class="flow-use">${escape(edge.note)}</p>` : ''}</li>`).join('');
    return `<details class="review-handoffs"><summary>System handoffs · ${incoming.length} in, ${outgoing.length} out</summary>
      ${external.length ? `<p><strong>External inputs</strong> · ${external.map(escape).join(' · ')}</p>` : ''}
      ${incoming.length ? `<h3>Receives from</h3><ul>${list(incoming, 'from')}</ul>` : ''}
      ${data.flow.outputs[row.id] ? `<p><strong>Output</strong> · ${escape(data.flow.outputs[row.id])}</p>` : ''}
      ${outgoing.length ? `<h3>Feeds into</h3><ul>${list(outgoing, 'to')}</ul>` : ''}
      <p>${atlasLink('system-flow.html#' + row.id, 'Trace this competency in System flow')}</p></details>`;
  }
  function competencyMaps(row) {
    if (!row.cycleChoices) return '';
    const wheelLinks = row.cycleChoices.map(place => atlasLink('#cycle/' + place.id, place.label));
    const graphLinks = [
      ['#flower/' + row.domain + '//' + row.id, 'Domain wedge'],
      ['flow.html#row-' + row.sourceRow, 'Flow card'],
      ['system-flow.html#' + row.id, 'System flow'],
      ['#graph/' + row.id, 'Knowledge graph'],
      ['#ontology/' + row.id + '/ScopedConnection', 'Ontology'],
      ['evidence.html#' + row.id, 'Evidence map'],
    ];
    return `<details class="guide-note"><summary>Open this competency in the maps</summary>
      <p><strong>Cycle wheel</strong> · ${wheelLinks.join(' · ')}</p>
      <div class="guide-links">${graphLinks.map(([path, label]) => atlasLink(path, label)).join('')}</div>
      <p>${row.scopedClaims ? `${row.scopedClaims} scoped ${row.scopedClaims === 1 ? 'relationship' : 'relationships'} recorded in the ontology.` : 'No scoped relationship has been recorded for this competency.'}</p></details>`;
  }
  function reviewIndex() {
    const r = data.review;
    return `<details class="review-index"><summary>Review the workbook columns</summary>
      <p><strong>F · Team target.</strong> ${atlasLink('#performance/target', 'Review all ' + data.competencies.length + ' targets')}. ${data.competencies.length - r.discussed} remain open. ${atlasLink('#performance/discussed', 'See recorded targets (' + r.discussed + ')')}.</p>
      <p><strong>H · Atlas reference.</strong> Consult ${atlasLink('#performance/mapped', r.mapped + ' criteria with O*NET mappings')}, ${atlasLink('#performance/draft', r.drafts + ' draft criteria')} and ${atlasLink('#performance/roles', r.roles + ' draft role notes')}. Column I identifies the source for each criterion. Open J for source provenance and K for example cases or papers.</p>
      <p><strong>G · History.</strong> ${atlasLink('#performance/suggestions', r.suggestions + ' historical AI suggestions')} remain available for reference.</p>
      <p>${atlasLink(data.review.workbook, 'Download the source workbook (.xlsx)')}</p></details>`;
  }
  function scanRows(domain, rows) {
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.subdomain)) groups.set(row.subdomain, []);
      groups.get(row.subdomain).push(row);
    }
    return `<section class="detail matrix-scan" style="--accent:${domain.accent}" aria-label="${escape(domain.label)} competency list">
      ${[...groups].map(([subdomain, items]) => `<section class="scan-group"><h2>${escape(subdomain)}</h2><ul>${items.map(row => `<li><strong>${row.id ? `<a href="#competencies/${escape(row.id)}">${escape(row.label)}</a>` : escape(row.label)}</strong><div><p>${escape(row.statement)}</p>${statementSources(row)}</div></li>`).join('')}</ul></section>`).join('')}</section>`;
  }
  function matrix() {
    const d = domains.get(state.domain);
    const rows = state.rows.filter(row => row.domain === d.id);
    const row = rows[state.competency];
    const position = state.rows.indexOf(row);
    const choices = rows.map((c, i) => {
      const repeated = rows.some(other => other !== c && other.label === c.label);
      const label = c.id ? c.id.toUpperCase() + ' · ' + c.label : c.label;
      return option(i, repeated ? `${label} · row ${c.sourceRow ?? i + 1}` : label, state.competency);
    }).join('');
    return `${intro('The competencies', 'For each competency, compare the team’s target (column F) with the Atlas criterion (H) and its source (I). Record decisions in the workbook.')}
      <div class="table-status"><p class="source-line">${state.rows.length} ${state.rows.length === 1 ? 'competency' : 'competencies'} · ${state.pasted ? 'Pasted meeting table' : 'Reference matrix'}</p>
        <div class="view-options" aria-label="Competency view"><button id="show-statement" type="button" data-matrix-view="statement" aria-pressed="${!state.scan}">One statement</button><button id="show-domain" type="button" data-matrix-view="domain" aria-pressed="${state.scan}">Whole domain</button></div></div>
      <div class="matrix-controls">
        <label>Domain<select id="matrix-domain">${[...domains.values()].map(item => option(item.id, item.label, state.domain)).join('')}</select></label>
        ${!state.scan ? `<label>Competency<select id="matrix-item"${rows.length ? '' : ' disabled'}>${choices || '<option>No competencies in this domain</option>'}</select></label>` : ''}
      </div>
      ${!row ? `<p class="matrix-statement empty">The meeting table has no entries for ${escape(d.label)}.</p>` : state.scan ? scanRows(d, rows) : `<article class="detail matrix-statement" style="--accent:${d.accent}" aria-live="polite"><p class="subdomain">${row.id ? escape(row.id.toUpperCase()) + ' · ' : ''}${escape(row.subdomain)}</p>
        <h2 id="matrix-title" tabindex="-1">${escape(row.label)}</h2><div class="statement-content"><p>${escape(row.statement)}</p>${statementSources(row)}</div>${performance(row)}${handoffs(row)}${competencyMaps(row)}
        <div class="matrix-pagination"><button id="previous-competency" type="button" class="secondary" data-skip="-1"${position > 0 ? '' : ' disabled'}>Previous competency</button>
          <span>${position + 1} of ${state.rows.length} · ${escape(d.label)}</span>
          <button id="next-competency" type="button" class="secondary" data-skip="1"${position < state.rows.length - 1 ? '' : ' disabled'}>Next competency</button></div></article>`}
      ${state.pasted ? '' : reviewIndex()}
      <p id="import-result" class="import-message" role="status">${escape(state.message)}</p>
      <details class="importer" id="table-import"${state.importOpen ? ' open' : ''}>
        <summary>Use a different table</summary>
        <form id="replace-table"><p>Copy the four columns from Excel or Sheets with the header row. A pasted table stays in this browser when local storage is available.</p>
          <label for="table-text">Paste the matrix</label><textarea id="table-text" placeholder="Domain, Subdomain, Competency title, Competency statement">${escape(state.draft)}</textarea>
          <div class="import-actions"><button class="primary" type="submit">Use this table</button>${state.pasted ? '<button id="restore-table" class="secondary" type="button">Restore reference table</button>' : ''}</div>
          <p id="import-message" class="import-message error" role="alert"></p>
        </form>
      </details>`;
  }
  function together() {
    const example = data.narrative.case;
    const step = example.stages[state.exampleStep];
    return `${intro(example.title, example.intro)}
      ${track(step.id, 'example-step')}
      <article class="detail case-detail" aria-live="polite"><div><h2>Decision</h2><p>${escape(step.decision)}</p></div>
        <div class="case-handoff"><h2>Handoff</h2><p>${escape(step.handoff)}</p>
          ${data.flow.managementExample && step.id === 5 ? atlasLink('system-flow.html#le-100', 'Trace the management handoffs') : ''}</div>
        <ul class="case-domains" aria-label="Contributing domains">${step.domains.map(id => {
          const d = domains.get(id);
          return `<li style="--accent:${d.accent}">${escape(d.label)}</li>`;
        }).join('')}</ul></article>
      ${bands(true)}<p class="discussion"><strong>For discussion</strong> · ${escape(example.discussion)} <a href="#wagner-2026">Consider the next shift with fewer coaches</a></p>`;
  }
  function maps() {
    const map = data.maps.find(item => item.id === state.map) || data.maps[0];
    const wheel = map.id === 'wheel' ? `<a class="wheel-preview" href="${escape(base + map.links[0][0])}" aria-label="Explore the learning cycle wheel"><img src="${escape(base + 'downloads/learning-engineering-cycle.svg')}" alt="" width="640" height="640"></a>` : '';
    return `${intro('Read the maps', 'Choose a question to find the map that answers it. Each example follows the same support-team pilot.')}
      <div class="map-guide">
        <label class="map-picker" for="map-choice">What do you want to know?<select id="map-choice">${data.maps.map(item => option(item.id, item.question, map.id)).join('')}</select></label>
        <section class="guide-example" aria-labelledby="guide-question">
          <div><h2 id="guide-question">${escape(map.title)}</h2><p>${escape(map.read)}</p><p>${escape(map.example)}</p>
          <div class="guide-links">${map.links.map(([route, label]) => atlasLink(route, label)).join('')}</div></div>${wheel}
        </section>
        ${data.flow.managementExample ? `<details class="guide-note"><summary>Managing the rollout</summary><p>${linkedCompetency('le-098', 'Agreed scope')} and ${linkedCompetency('le-031', 'owner commitments')} feed ${linkedCompetency('le-100', 'delivery management')}. The plan tells rollout owners what can be delivered and when. ${atlasLink('system-flow.html#le-100', 'Trace the management handoffs')}</p></details>` : ''}
        <p class="discussion"><strong>A handoff can succeed while the learning claim fails.</strong> <a href="#wagner-2026">${paradoxTitle}</a></p>
      </div>`;
  }
  function paradox() {
    return `<article class="paradox-chapter">
      ${intro(paradoxTitle, 'Wagner asks whether a finding about learning still holds as it moves from research into design and then into use at scale.')}
      <p class="source-line"><a href="https://doi.org/10.68597/a.142978">Ellen Wagner, <cite>Resolving the Learning Engineering Paradox</cite>, table 3</a></p>
      <section class="paradox-pilot" aria-labelledby="paradox-takeaway">
        <h2 id="paradox-takeaway">A handoff can succeed while the learning claim fails.</h2>
        <p>A team can deliver the design as specified and still lose the conditions that made it effective.</p>
        <p>In the walkthrough pilot, trainees improved with coaching. <strong>What evidence would justify expecting the same result on a shift with fewer coaches?</strong></p>
      </section>
      <dl class="paradox-questions">
        <dt>${linkedCompetency('le-017', 'Evaluation')}</dt>
        <dd>Can the evaluator say which learners benefited, under what conditions, and what outcome needs to be checked again after rollout?</dd>
        <dt>${linkedCompetency('le-100', 'Management')}</dt>
        <dd>Has someone been given the time and authority to run that check and act on the result?</dd>
        <dt>${atlasLink('#ontology/le-038/ScopedConnection', 'Ontology (LE-038 → LE-014)')}</dt>
        <dd>For the claim that research adaptation supports design, can reviewers name the finding, the learner group, and the condition that makes the finding applicable?</dd>
      </dl></article>`;
  }
  const renderers = [opening, systems, meaning, matrix, together, maps, paradox];

  function render(focusId) {
    chapter.innerHTML = renderers[state.index]();
    for (const [index, link] of [...navigation.querySelectorAll('a')].entries()) {
      if (index === state.index) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    }
    chapterChoice.value = chapters[state.index][0];
    previous.disabled = state.index === 0;
    const last = state.index === chapters.length - 1;
    next.textContent = last ? 'Back to start' : 'Next chapter';
    next.setAttribute('aria-label', last ? 'Back to start' : `Next chapter · ${chapters[state.index+1][1]}`);
    progress.textContent = `Chapter ${state.index + 1} of ${chapters.length}`;
    if (focusId) {
      const target = doc.getElementById(focusId);
      (target && !target.disabled ? target : doc.getElementById('matrix-item'))?.focus({preventScroll: true});
    }
  }
  function selectRow(row) {
    state.domain = row.domain;
    state.competency = state.rows.filter(item => item.domain === row.domain).indexOf(row);
  }
  function showRoute(focus) {
    const [page, domain] = win.location.hash.slice(1).split('/');
    state.index = Math.max(0, chapters.findIndex(([id]) => id === page));
    if (page === 'maps') state.map = data.maps.some(map => map.id === domain) ? domain : data.maps[0].id;
    if (page === 'meaning' && domains.has(domain)) {
      state.domain = domain;
      state.competency = 0;
    }
    if (page === 'competencies' && domain) {
      if (state.pasted && data.competencies.some(item => item.id === domain)) {
        state.pasted = '';
        state.rows = data.competencies;
      }
      const row = state.rows.find(item => item.id === domain);
      if (row) { selectRow(row); state.scan = false; }
    }
    const pickingMap = focus && page === 'maps' && doc.activeElement?.id === 'map-choice';
    render(pickingMap ? 'map-choice' : focus ? 'chapter-heading' : undefined);
    if (focus && !pickingMap) win.scrollTo(0, 0);
  }
  function updateMatrixUrl() {
    const row = state.rows.filter(item => item.domain === state.domain)[state.competency];
    const target = !state.scan && row?.id ? '#competencies/' + row.id : '#competencies';
    if (win.location.hash !== target) win.history.replaceState(null, '', target);
  }
  function navigate(index) {
    const id = chapters[index]?.[0];
    if (id && win.location.hash !== '#'+id) win.location.hash = '#'+id;
  }
  function chooseDomain(domain) {
    if (!domains.has(domain) || state.domain === domain) return false;
    state.domain = domain;
    state.competency = 0;
    return true;
  }
  function chooseCompetency(index, focus) {
    const total = state.rows.filter(row => row.domain === state.domain).length;
    if (!Number.isInteger(index) || index < 0 || index >= total || index === state.competency) return;
    state.competency = index;
    updateMatrixUrl();
    render(focus);
  }
  function replaceRows(rows, pasted) {
    state.rows = rows;
    state.pasted = pasted;
    state.competency = 0;
    if (!rows.some(row => row.domain === state.domain)) state.domain = rows[0].domain;
    state.importOpen = false;
    state.draft = '';
    state.scan = false;
    const domainCount = new Set(rows.map(r=>r.domain)).size;
    state.message = `${rows.length} ${rows.length === 1 ? 'competency' : 'competencies'} loaded across ${domainCount} ${domainCount === 1 ? 'domain' : 'domains'}.`;
    try {
      if (pasted) win.localStorage.setItem(storageKey, pasted);
      else win.localStorage.removeItem(storageKey);
    } catch {
      state.message += ' This table is available for the current page session.';
    }
    updateMatrixUrl();
    render('matrix-domain');
    win.scrollTo(0, 0);
  }

  previous.addEventListener('click', () => navigate(state.index - 1));
  next.addEventListener('click', () => navigate((state.index + 1) % chapters.length));
  chapter.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {cycleStep,exampleStep,domain,skip,matrixView} = button.dataset;
    if (cycleStep !== undefined && Number(cycleStep) !== state.step) {
      state.step = Number(cycleStep);
      render(button.id);
    } else if (exampleStep !== undefined && Number(exampleStep) !== state.exampleStep) {
      state.exampleStep = Number(exampleStep);
      render(button.id);
    } else if (domain && chooseDomain(domain)) {
      win.history.replaceState(null, '', '#meaning/' + domain);
      render(button.id);
    }
    else if (matrixView && state.scan !== (matrixView === 'domain')) {
      state.scan = matrixView === 'domain';
      updateMatrixUrl();
      render(button.id);
    } else if (skip) {
      const current = state.rows.filter(row => row.domain === state.domain)[state.competency];
      const adjacent = state.rows[state.rows.indexOf(current) + Number(skip)];
      if (adjacent) {
        selectRow(adjacent);
        updateMatrixUrl();
        render('matrix-title');
        doc.getElementById('matrix-title').scrollIntoView({block: 'start'});
      }
    }
    else if (button.id === 'restore-table') replaceRows(data.competencies, '');
  });
  chapter.addEventListener('change', event => {
    const {id, value} = event.target;
    if (id === 'map-choice') win.location.hash = '#maps/' + value;
    if (id === 'matrix-domain' && chooseDomain(value)) { updateMatrixUrl(); render(id); }
    if (id === 'matrix-item') chooseCompetency(Number(value), id);
  });
  chapter.addEventListener('input', event => {
    if (event.target.id === 'table-text') state.draft = event.target.value;
  });
  chapter.addEventListener('toggle', event => {
    if (event.target.id === 'table-import') state.importOpen = event.target.open;
  }, true);
  chapter.addEventListener('submit', event => {
    if (event.target.id !== 'replace-table') return;
    event.preventDefault();
    const pasted = doc.getElementById('table-text').value;
    try { replaceRows(parseCompetencyTable(pasted, data.domains), pasted); }
    catch (error) {
      doc.getElementById('import-message').textContent = error.message;
    }
  });
  doc.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented ||
        event.target.closest('button,a,input,select,textarea,summary,[contenteditable]')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    navigate(state.index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  win.addEventListener('hashchange', () => showRoute(true));
  showRoute(false);
}

if (typeof document !== 'undefined') {
  bootWalkthrough(document, window, JSON.parse(document.getElementById('walkthrough-data').textContent));
}
