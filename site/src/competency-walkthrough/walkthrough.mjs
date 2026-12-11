import {parseCompetencyTable} from './table-import.mjs';

const chapters = [
  ['domains', 'The domains'],
  ['systems', 'The systems approach'],
  ['meaning', 'What each domain does'],
  ['competencies', 'The competencies'],
  ['together', 'Worked example'],
  ['maps', 'Read the maps']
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
  navigation.innerHTML = chapters.map(([key, label], i) => `<a href="#${key}"><span class="step-number" aria-hidden="true">${i + 1}</span>${label}</a>`).join('');

  function intro(title, description) {
    return `<header class="chapter-header"><h1 id="chapter-heading" tabindex="-1">${escape(title)}</h1><p>${escape(description)}</p></header>`;
  }
  function opening() {
    return `<div class="opening"><div class="hero"><h1 id="chapter-heading" tabindex="-1">Seven domains, one learning system.</h1>
      <p>Each domain answers a question about the work. Follow one learning system from the first problem to the evidence that tells a team what to change.</p>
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
    return `${intro('The systems approach', 'Six technical steps connect a learning need to requirements, design, and evidence. Two responsibilities continue throughout.')}
      ${track(step.id, 'cycle-step')}${bands(false)}
      <article class="detail step-detail" aria-label="Selected technical step" aria-live="polite">
        <div><p class="kicker">Step ${step.id + 1} of ${data.stages.length}</p><h2>${escape(step.label)}</h2><p>${escape(step.question)}</p></div>
        <div><p class="kicker">What the team carries forward</p><p>${escape(step.outcome)}</p></div></article>
      <p class="iteration-note">Evidence can reopen an earlier decision. Revisit a step when the findings change what the team knows.</p>`;
  }
  function meaning() {
    const d = domains.get(state.domain);
    const profile = data.narrative.profiles[d.id];
    return `${intro('What each domain does', 'Choose a domain to see the work it contributes and where it relies on other roles.')}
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
      <div><dt>Original comparison references</dt><dd>${comparisonLinks ? `<ul>${comparisonLinks}</ul>` : 'None recorded for this competency.'}</dd></div>
      <div><dt>Original task behind the performance criterion</dt><dd>${task ? `<a href="${escape(task.url)}">O*NET task ${escape(task.id)} · ${escape(task.occupation)}</a>` : 'No O*NET task is mapped to this draft criterion.'}</dd></div></dl></details>`;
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
      ${supportingText('Source provenance · J' + row.sourceRow, row.catalogProvenance)}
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
      return option(i, repeated ? `${c.label} · row ${c.sourceRow ?? i + 1}` : c.label, state.competency);
    }).join('');
    return `${intro('The competencies', 'A competency describes what someone can demonstrate in practice. Review the team target in F. Consult the Atlas criterion in H and its source in I when deciding what would demonstrate the competency.')}
      <div class="table-status"><p class="source-line">${state.rows.length} ${state.rows.length === 1 ? 'competency' : 'competencies'} · ${state.pasted ? 'Pasted meeting table' : 'Reference matrix'}</p>
        <div class="view-options" aria-label="Competency view"><button id="show-statement" type="button" data-matrix-view="statement" aria-pressed="${!state.scan}">One statement</button><button id="show-domain" type="button" data-matrix-view="domain" aria-pressed="${state.scan}">Whole domain</button></div></div>
      <div class="matrix-controls">
        <label>Domain<select id="matrix-domain">${[...domains.values()].map(item => option(item.id, item.label, state.domain)).join('')}</select></label>
        ${!state.scan ? `<label>Competency<select id="matrix-item"${rows.length ? '' : ' disabled'}>${choices || '<option>No competencies in this domain</option>'}</select></label>` : ''}
      </div>
      ${!row ? `<p class="matrix-statement empty">The meeting table has no entries for ${escape(d.label)}.</p>` : state.scan ? scanRows(d, rows) : `<article class="detail matrix-statement" style="--accent:${d.accent}" aria-live="polite"><p class="subdomain">${row.id ? escape(row.id.toUpperCase()) + ' · ' : ''}${escape(row.subdomain)}</p>
        <h2 id="matrix-title">${escape(row.label)}</h2><div class="statement-content"><p>${escape(row.statement)}</p>${statementSources(row)}</div>${performance(row)}${handoffs(row)}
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
          ${data.flow.managementExample && step.id === 5 ? '<a href="#maps">Trace the management handoffs</a>' : ''}</div>
        <ul class="case-domains" aria-label="Contributing domains">${step.domains.map(id => {
          const d = domains.get(id);
          return `<li style="--accent:${d.accent}">${escape(d.label)}</li>`;
        }).join('')}</ul></article>
      ${bands(true)}<p class="discussion"><strong>For discussion</strong> · ${escape(example.discussion)}</p>`;
  }
  function maps() {
    const readiness = data.competencies.find(row => row.id === 'le-047');
    return `${intro('Read the maps', 'Use the support rehearsal to follow a result from testing into a decision about the design.')}
      <div class="map-guide">
      <section><h2>Flow</h2><p>The team verifies the system against its requirements and asks trainees to handle an unfamiliar case. Read the inputs and output for “Judge readiness for use.”</p>
        ${atlasLink('flow.html#row-' + readiness.sourceRow, 'Open the readiness flow card')}</section>
      <section><h2>System flow</h2><p>Follow “${escape(data.review.handoffExample)}” from readiness (LE-047) to evaluation (LE-017). Evaluators use those results to recommend keeping, revising or discontinuing the design.</p>
        ${data.review.inferredHandoffs ? `<p>${data.review.inferredHandoffs} handoffs are marked as inferred. Open one to see how the receiving competency could use that piece of work.</p>` : ''}
        ${atlasLink('system-flow.html#le-047', 'Trace readiness in System flow')} · ${atlasLink('system-flow.html#graph', 'See all ' + data.review.handoffs + ' handoffs')} · ${atlasLink('system-flow.html#stats', 'Check graph statistics')}</section>
      <section><h2>Ontology and competency relationships</h2><p>Tracing a requirement (LE-043) supports a readiness judgment (LE-047). For verification of a named requirement in a specified configuration, the trace is also a prerequisite. The ontology records the type and scope of each claim.</p>
        ${atlasLink('#ontology/le-043/ScopedConnection', 'Inspect the scoped claims')} · ${atlasLink('#graph/le-043', 'Explore ' + data.review.relationships + ' competency relationships')}</section>
      ${data.flow.managementExample ? `<section><h2>Managing the rollout</h2><p>${linkedCompetency('le-098', 'Agreed scope')} and ${linkedCompetency('le-031', 'owner commitments')} feed ${linkedCompetency('le-100', 'delivery management')}. The team uses its delivery plan to agree what can roll out and when with ${linkedCompetency('le-087', 'system implementation')}.</p>
        ${atlasLink('system-flow.html#le-100', 'Trace the management handoffs')}</section>` : ''}
      </div>`;
  }
  const renderers = [opening, systems, meaning, matrix, together, maps];

  function render(focusId) {
    chapter.innerHTML = renderers[state.index]();
    for (const [index, link] of [...navigation.querySelectorAll('a')].entries()) {
      if (index === state.index) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    }
    previous.disabled = state.index === 0;
    const last = state.index === chapters.length - 1;
    next.textContent = last ? 'Restart' : 'Next chapter';
    next.setAttribute('aria-label', last ? 'Restart' : `Next chapter · ${chapters[state.index+1][1]}`);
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
    render(focus ? 'chapter-heading' : undefined);
    if (focus) win.scrollTo(0, 0);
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
    } else if (domain && chooseDomain(domain)) render(button.id);
    else if (matrixView && state.scan !== (matrixView === 'domain')) {
      state.scan = matrixView === 'domain';
      updateMatrixUrl();
      render(button.id);
    } else if (skip) {
      const current = state.rows.filter(row => row.domain === state.domain)[state.competency];
      const adjacent = state.rows[state.rows.indexOf(current) + Number(skip)];
      if (adjacent) { selectRow(adjacent); updateMatrixUrl(); render(button.id); }
    }
    else if (button.id === 'restore-table') replaceRows(data.competencies, '');
  });
  chapter.addEventListener('change', event => {
    const {id, value} = event.target;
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
