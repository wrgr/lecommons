import {mountGraph, summarizeHandoffs, roleDefinitions} from './system-flow-graph.js?v=mapped-handoffs';

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

function mount({domains, stages, responsibilities, nodes, edges, externalInputs, springLayout}) {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const {degrees, median} = summarizeHandoffs(nodes, edges);
  const domainLabels = new Map(domains.map(domain => [domain.id, domain.label]));
  const competency = document.querySelector('#competency');
  const domain = document.querySelector('#domain');
  const legend = document.querySelector('#legend');
  const trace = document.querySelector('#trace');
  const traceCount = document.querySelector('#trace-count');
  const buttons = new Map();
  const graphView = document.querySelector('#graph-view');
  const traceView = document.querySelector('#trace-view');
  const startTab = document.querySelector('#start-tab');
  const exploreTab = document.querySelector('#explore-tab');
  const startPanel = document.querySelector('#start-panel');
  const explorePanel = document.querySelector('#explore-panel');
  const viewGraph = document.querySelector('#view-graph');
  const viewTrace = document.querySelector('#view-trace');
  const dialog = document.querySelector('#graph-details');
  let graph;

  function showTab(explore) {
    startPanel.hidden = explore;
    explorePanel.hidden = !explore;
    for (const [tab, selected] of [[startTab, !explore], [exploreTab, explore]]) {
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
  }

  function switchView(full) {
    showTab(true);
    graphView.hidden = !full;
    traceView.hidden = full;
    viewGraph.setAttribute('aria-pressed', String(full));
    viewTrace.setAttribute('aria-pressed', String(!full));
    if (full) {
      graph ??= mountGraph({nodes, edges, degrees, externalInputs, springLayout, domainLabels, onSelect: select});
      graph.show();
      history.replaceState(null, '', '#graph');
    } else {
      history.replaceState(null, '', '#' + competency.value);
    }
  }

  startTab.addEventListener('click', () => {
    showTab(false);
    history.replaceState(null, '', location.pathname + location.search);
  });
  exploreTab.addEventListener('click', () => switchView(!graphView.hidden));
  for (const tab of [startTab, exploreTab]) {
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = event.key === 'Home' ? startTab : event.key === 'End' ? exploreTab
        : tab === startTab ? exploreTab : startTab;
      target.click();
      target.focus();
    });
  }
  document.querySelector('#open-graph').addEventListener('click', () => {
    switchView(true);
    exploreTab.focus();
  });
  viewTrace.addEventListener('click', () => switchView(false));
  viewGraph.addEventListener('click', () => switchView(true));
  document.querySelector('#trace-graph-selection').addEventListener('click', () => {
    dialog.close();
    switchView(false);
    competency.focus();
  });
  for (const shortcut of startPanel.querySelectorAll('[data-trace]')) {
    shortcut.addEventListener('click', () => {
      switchView(false);
      select(shortcut.dataset.trace);
      competency.focus();
    });
  }

  for (const entry of domains) {
    domain.add(new Option(entry.label, entry.id));
    const item = element('li', entry.label);
    item.dataset.domain = entry.id;
    legend.append(item);
  }
  for (const entry of domains) {
    const group = element('optgroup');
    group.label = entry.label;
    for (const node of nodes.filter(node => node.domain === entry.id)) {
      group.append(new Option(node.title, node.id));
    }
    competency.append(group);
  }

  function lane(container, label, group) {
    const section = element('section', '', 'lane');
    section.append(element('h3', label));
    for (const node of group) {
      const button = element('button', '', 'node card');
      button.type = 'button';
      button.dataset.domain = node.domain;
      button.setAttribute('aria-pressed', 'false');
      button.append(element('span', node.title), element('small', domainLabels.get(node.domain)));
      button.addEventListener('click', () => {
        select(node.id);
        document.querySelector('#trace-title').scrollIntoView({block: 'start'});
        competency.focus({preventScroll: true});
      });
      buttons.set(node.id, button);
      section.append(button);
    }
    container.append(section);
  }

  for (const stage of stages) {
    lane(document.querySelector('#cycle'), stage.label,
      nodes.filter(node => node.primary.kind === 'step' && node.primary.id === stage.id));
  }
  const continuing = document.querySelector('#continuing');
  for (const duty of responsibilities) {
    lane(continuing, duty.label, nodes.filter(node => node.primary.kind === 'responsibility' && node.primary.id === duty.id));
  }
  lane(continuing, 'Across the cycle', nodes.filter(node => node.primary.kind === 'across'));

  function card(node) {
    const item = element('article', '', 'card');
    item.dataset.domain = node.domain;
    item.append(element('small', domainLabels.get(node.domain)));
    return item;
  }

  function handoff(edge, counterpart) {
    const item = card(counterpart);
    const link = element('button', counterpart.title, 'card-title');
    link.type = 'button';
    link.addEventListener('click', () => {
      select(counterpart.id);
      competency.focus({preventScroll: true});
    });
    item.append(link, element('p', 'Output · ' + byId.get(edge.from).output),
      element('p', (edge.direct ? 'Supplies input · ' : 'Informs input · ') + edge.input));
    if (edge.inferred) item.append(element('p', '◇ Editorial inference', 'inferred-label'));
    if (edge.note) item.append(element('p', edge.note, 'note'));
    if (edge.revisitsEarlierStep) item.append(element('p', '↶ Revisits an earlier step', 'earlier'));
    return item;
  }

  function column(role, label, cards) {
    const box = element('section', '', 'trace-column');
    box.dataset.role = role;
    box.append(element('h3', label));
    if (cards.length) box.append(...cards);
    else box.append(element('p', 'No handoffs mapped here yet.', 'note'));
    return box;
  }

  document.querySelector('#degree-summary').textContent =
    `Median degree ${median.total} · median incoming ${median.incoming} · median outgoing ${median.outgoing}`;
  const ranked = [...degrees.values()].sort((a, b) => b.total - a.total || a.node.id.localeCompare(b.node.id));
  const hubTable = document.querySelector('#degree-hubs');
  const cutoff = ranked[Math.min(5, ranked.length - 1)]?.total ?? 0;
  const leaders = ranked.filter(row => row.total === ranked[0].total && row.total);
  if (leaders.length) document.querySelector('#leading-hub').textContent =
    ' · ' + leaders.map(({node, total}) => `${node.id.slice(3)} ${node.title} (${total})`).join(', ');
  for (const {node, incoming, outgoing, total} of ranked.filter(row => row.total >= cutoff)) {
    const row = element('tr');
    const heading = element('th');
    heading.scope = 'row';
    const link = element('a', node.id.slice(3) + ' · ' + node.title);
    link.href = '#' + node.id;
    link.addEventListener('click', event => {
      event.preventDefault();
      switchView(false);
      select(node.id);
      competency.focus();
    });
    heading.append(link);
    row.append(heading, ...[incoming, outgoing, total].map(value => element('td', String(value))));
    hubTable.append(row);
  }

  function externalCard(labels) {
    const item = element('article', '', 'external-input');
    item.append(element('h3', 'External inputs'));
    const list = element('ul');
    for (const label of labels) list.append(element('li', label));
    item.append(list);
    return item;
  }

  function select(id) {
    if (!byId.has(id)) return;
    competency.value = id;
    if (!explorePanel.hidden && !graphView.hidden) graph?.highlight(id);
    const current = byId.get(id);
    const incoming = edges.filter(edge => edge.to === id);
    const outgoing = edges.filter(edge => edge.from === id);
    const neighbors = new Set([...incoming.map(edge => edge.from), ...outgoing.map(edge => edge.to)]);
    const center = card(current);
    center.append(element('h3', current.title), element('p', 'Inputs'));
    const inputs = element('ul');
    const original = new Set(current.inputs.map(input => input.toLowerCase()));
    const additional = incoming.map(edge => edge.input).filter(input => !original.has(input.toLowerCase()));
    const products = new Map([...current.inputs, ...additional].map(input => [input.toLowerCase(), input]));
    for (const input of products.values()) inputs.append(element('li', input));
    const detail = element('a', 'Open the competency’s Flow view');
    detail.href = 'flow.html#row-' + current.row;
    center.append(inputs, element('p', 'Output · ' + (current.output || 'Pending flow review.')), detail);
    const inputCards = incoming.map(edge => handoff(edge, byId.get(edge.from)));
    if (externalInputs[id]) inputCards.push(externalCard(externalInputs[id]));
    trace.replaceChildren(
      column('incoming', 'Incoming handoffs', inputCards),
      column('current', 'Selected competency', [center]),
      column('outgoing', 'Outgoing handoffs', outgoing.map(edge => handoff(edge, byId.get(edge.to)))),
    );
    traceCount.textContent = `${roleDefinitions[degrees.get(id).role].singular} · ${incoming.length} incoming · ${outgoing.length} outgoing`;
    for (const [key, button] of buttons) {
      button.setAttribute('aria-pressed', String(key === id));
      button.toggleAttribute('data-connected', neighbors.has(key));
    }
    if (!explorePanel.hidden && !traceView.hidden) history.replaceState(null, '', '#' + id);
  }

  domain.addEventListener('change', () => {
    for (const [id, button] of buttons) {
      button.hidden = Boolean(domain.value && byId.get(id).domain !== domain.value);
    }
  });
  competency.addEventListener('change', () => select(competency.value));
  function route() {
    const hash = location.hash.slice(1);
    if (byId.has(hash)) {
      switchView(false);
      select(hash);
    } else if (hash === 'stats') {
      switchView(true);
      const stats = document.querySelector('#graph-stats');
      stats.open = true;
      stats.querySelector('summary').focus();
      history.replaceState(null, '', '#stats');
    } else if (hash === 'graph') {
      switchView(true);
    } else {
      showTab(false);
    }
  }
  select(byId.has('le-099') ? 'le-099' : nodes[0].id);
  document.querySelector('#status').textContent = `${nodes.length} competencies · ${edges.length} proposed handoffs`;
  document.querySelector('#explorer').hidden = false;
  route();
  addEventListener('hashchange', route);
}

try {
  const response = await fetch('downloads/system-flow.json?v=mapped-handoffs');
  if (!response.ok) throw new Error('System flow data unavailable');
  mount(await response.json());
} catch {
  document.querySelector('#status').textContent = 'The System flow could not load. Refresh the page to try again.';
}
