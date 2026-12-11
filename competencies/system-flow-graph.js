export const roleDefinitions = {
  source: {singular: 'Source', label: 'Sources', definition: 'Outgoing only'},
  sink: {singular: 'Sink', label: 'Sinks', definition: 'Incoming only'},
  isolate: {singular: 'Isolate', label: 'Isolates', definition: 'No internal handoffs'},
  through: {singular: 'Receives and sends', label: 'Receive and send', definition: 'Both directions'},
};

export function summarizeHandoffs(nodes, edges) {
  const degrees = new Map(nodes.map(node => [node.id, {node, incoming: 0, outgoing: 0}]));
  for (const edge of edges) {
    degrees.get(edge.from).outgoing++;
    degrees.get(edge.to).incoming++;
  }
  for (const row of degrees.values()) {
    row.total = row.incoming + row.outgoing;
    if (row.incoming && row.outgoing) row.role = 'through';
    else if (row.outgoing) row.role = 'source';
    else if (row.incoming) row.role = 'sink';
    else row.role = 'isolate';
  }
  const median = {};
  for (const field of ['incoming', 'outgoing', 'total']) {
    const values = [...degrees.values()].map(row => row[field]).sort((a, b) => a - b);
    median[field] = values.length ? (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2 : 0;
  }
  return {degrees, median};
}

export function mountGraph({nodes, edges, degrees, externalInputs, springLayout, domainLabels, onSelect}) {
  const view = document.querySelector('#graph-view');
  const panel = document.querySelector('#full-graph');
  const viewport = document.querySelector('#graph-scroll');
  const layout = document.querySelector('#graph-layout');
  const canvas = document.querySelector('#graph-edges');
  const context = canvas.getContext('2d');
  const clear = document.querySelector('#clear-highlight');
  const inferenceFocus = document.querySelector('#highlight-inferred');
  const inferredCount = edges.filter(edge => edge.inferred).length;
  document.querySelector('#inference-control').hidden = !inferredCount;
  document.querySelector('#inference-count').textContent = `(${inferredCount})`;
  const status = document.querySelector('#graph-selection');
  const buttons = new Map();
  const byId = new Map(nodes.map(node => [node.id, node]));
  const tooltip = document.querySelector('#graph-tooltip');
  const details = document.querySelector('#graph-details');

  function hideName() {
    tooltip.hidden = true;
  }

  function showName(button, node) {
    if (details.open) return;
    const box = button.getBoundingClientRect();
    tooltip.textContent = node.title + ' · ' + roleDefinitions[degrees.get(node.id).role].singular;
    tooltip.hidden = false;
    const left = Math.max(8, Math.min(box.left, window.innerWidth - tooltip.offsetWidth - 8));
    const below = box.bottom + 6;
    tooltip.style.left = left + 'px';
    tooltip.style.top = (below + tooltip.offsetHeight < window.innerHeight
      ? below : Math.max(8, box.top - tooltip.offsetHeight - 6)) + 'px';
  }

  function showDetails(node) {
    hideName();
    details.dataset.domain = node.domain;
    document.querySelector('#graph-detail-domain').textContent = node.id.toUpperCase() + ' · ' + domainLabels.get(node.domain);
    document.querySelector('#graph-detail-title').textContent = node.title;
    document.querySelector('#graph-detail-statement').textContent = node.statement;
    document.querySelector('#graph-detail-output').textContent = node.output || 'Pending flow review.';
    document.querySelector('#graph-detail-atlas').href = './#explore/' + node.id;
    const row = degrees.get(node.id);
    document.querySelector('#graph-detail-degree').textContent =
      `${roleDefinitions[row.role].singular} · ${row.incoming} incoming · ${row.outgoing} outgoing`;
    const external = document.querySelector('#graph-detail-external');
    const labels = externalInputs[node.id] ?? [];
    external.hidden = !labels.length;
    external.querySelector('ul').replaceChildren(...labels.map(label => {
      const item = document.createElement('li');
      item.textContent = label;
      return item;
    }));
    const inputs = new Map(node.inputs.map(input => [input.toLowerCase(), input]));
    for (const edge of edges.filter(edge => edge.to === node.id)) {
      if (!inputs.has(edge.input.toLowerCase())) inputs.set(edge.input.toLowerCase(), edge.input);
    }
    if (!inputs.size) inputs.set('', 'Pending flow review.');
    document.querySelector('#graph-detail-inputs').replaceChildren(...[...inputs.values()].map(input => {
      const item = document.createElement('li');
      item.textContent = input;
      return item;
    }));
    const inferred = edges.filter(edge => edge.inferred && (edge.from === node.id || edge.to === node.id));
    const inferenceList = document.querySelector('#graph-detail-inferences');
    inferenceList.hidden = !inferred.length;
    inferenceList.open = false;
    inferenceList.querySelector('summary').textContent = `Editorially inferred handoffs (${inferred.length})`;
    inferenceList.querySelector('ul').replaceChildren(...inferred.map(edge => {
      const other = byId.get(edge.from === node.id ? edge.to : edge.from);
      const direction = edge.from === node.id ? 'To' : 'From';
      const item = document.createElement('li');
      item.textContent = `${direction} ${other.id.slice(3)} · ${other.title} — ${edge.note || edge.input}`;
      return item;
    }));
    details.showModal();
  }

  window.addEventListener('scroll', hideName, true);
  window.addEventListener('resize', hideName);
  let active;
  let group = 'all';
  const groupButtons = new Map();
  let zoom = 1;

  const {width, height, positions} = springLayout;
  const nodeLayer = document.querySelector('#graph-nodes');
  const radius = 19;
  const edgeKeys = new Set(edges.map(edge => edge.from + '/' + edge.to));
  layout.style.width = width + 'px';
  layout.style.height = height + 'px';

  for (const node of nodes) {
    const button = document.createElement('button');
    const [x, y] = positions[node.id];
    button.type = 'button';
    button.className = 'node graph-node';
    button.dataset.domain = node.domain;
    button.style.left = x + 'px';
    button.style.top = y + 'px';
    const role = degrees.get(node.id).role;
    button.dataset.role = role;
    const number = document.createElement('span');
    number.textContent = node.id.split('-').at(-1);
    button.append(number);
    button.setAttribute('aria-label', node.id.toUpperCase() + ' · ' + node.title + ' · ' + roleDefinitions[role].singular);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('pointerenter', () => showName(button, node));
    button.addEventListener('pointerleave', hideName);
    button.addEventListener('focus', () => showName(button, node));
    button.addEventListener('blur', hideName);
    button.addEventListener('click', () => {
      if (group !== 'all' && group !== role) setGroup('all');
      onSelect(node.id);
      showDetails(node);
    });
    buttons.set(node.id, button);
    nodeLayer.append(button);
  }

  const controls = document.querySelector('#role-controls');
  for (const [key, entry] of Object.entries({all: {label: 'All', definition: 'Every competency'}, ...roleDefinitions})) {
    const size = key === 'all' ? nodes.length : [...degrees.values()].filter(row => row.role === key).length;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.role = key;
    button.setAttribute('aria-pressed', String(key === group));
    const name = document.createElement('strong');
    name.textContent = `${entry.label} · ${size}`;
    const definition = document.createElement('small');
    definition.textContent = entry.definition;
    button.append(name, definition);
    button.addEventListener('click', () => setGroup(key));
    groupButtons.set(key, button);
    controls.append(button);
  }

  function setGroup(key) {
    group = key;
    for (const [role, control] of groupButtons) control.setAttribute('aria-pressed', String(role === key));
    const matches = document.querySelector('#role-matches');
    matches.replaceChildren();
    for (const [id, button] of buttons) {
      button.classList.toggle('context-node', key !== 'all' && key !== degrees.get(id).role);
    }
    if (key !== 'all') {
      const members = nodes.filter(node => degrees.get(node.id).role === key);
      if (!members.length) matches.textContent = 'No competencies in this group.';
      let list = matches;
      if (members.length > 9) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = `Names of the ${members.length} competencies`;
        list = document.createElement('div');
        list.className = 'group-link-list';
        details.append(summary, list);
        matches.append(details);
      }
      for (const node of members) {
        const link = document.createElement('button');
        link.type = 'button';
        link.textContent = `${node.id.slice(3)} · ${node.title}`;
        link.addEventListener('click', () => {
          onSelect(node.id);
          showDetails(node);
        });
        list.append(link);
      }
    }
    highlight();
  }

  function arrow(x, y, angle) {
    const size = 7;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - size * Math.cos(angle) + 3 * Math.sin(angle),
      y - size * Math.sin(angle) - 3 * Math.cos(angle));
    context.lineTo(x - size * Math.cos(angle) - 3 * Math.sin(angle),
      y - size * Math.sin(angle) + 3 * Math.cos(angle));
    context.fill();
  }

  function paintLink(start, end, {color, opacity, dashed, bend = 0, focused = false, inferred = false}) {
    const [x1, y1] = start;
    const [x2, y2] = end;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const cx = (x1 + x2) / 2 - bend * Math.sin(angle);
    const cy = (y1 + y2) / 2 + bend * Math.cos(angle);
    context.globalAlpha = opacity;
    context.strokeStyle = context.fillStyle = color;
    context.lineWidth = focused ? 2.4 : 1.15;
    context.setLineDash(dashed ? [4, 4] : []);
    context.beginPath();
    context.moveTo(x1, y1);
    context.quadraticCurveTo(cx, cy, x2, y2);
    context.stroke();
    arrow(x2, y2, Math.atan2(y2 - cy, x2 - cx));
    if (inferred) {
      // Mark the midpoint of the curve without changing the feedback line pattern.
      const x = (x1 + 2 * cx + x2) / 4;
      const y = (y1 + 2 * cy + y2) / 4;
      const size = focused ? 5 : 4;
      context.beginPath();
      context.moveTo(x, y - size);
      context.lineTo(x + size, y);
      context.lineTo(x, y + size);
      context.lineTo(x - size, y);
      context.closePath();
      context.setLineDash([]);
      context.fillStyle = '#fffaf0';
      context.fill();
      context.strokeStyle = '#734912';
      context.lineWidth = 1.7;
      context.stroke();
    }
  }

  function draw() {
    if (view.hidden || panel.hidden || !context) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.scale(density, density);

    const selected = edge => active ? edge.from === active || edge.to === active
      : group !== 'all' && (degrees.get(edge.from).role === group || degrees.get(edge.to).role === group);
    const ordered = [...edges.filter(edge => !selected(edge)), ...edges.filter(selected)];
    for (const edge of ordered) {
      const [x1, y1] = positions[edge.from];
      const [x2, y2] = positions[edge.to];
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const dx = Math.cos(angle) * (radius + 2);
      const dy = Math.sin(angle) * (radius + 2);
      const focused = selected(edge);
      const color = edge.revisitsEarlierStep ? '#82538b' : focused
        ? (edge.to === active ? '#166b91' : '#216c51') : '#425a60';
      paintLink([x1 + dx, y1 + dy], [x2 - dx, y2 - dy], {
        color, opacity: inferenceFocus.checked && !edge.inferred ? .08
          : focused ? .95 : active || group !== 'all' ? .10 : inferenceFocus.checked ? 1 : .5, focused,
        dashed: edge.revisitsEarlierStep, inferred: edge.inferred,
        bend: edgeKeys.has(edge.to + '/' + edge.from) ? 17 : 0,
      });
    }

    for (const id of Object.keys(externalInputs)) {
      const [x, y] = positions[id];
      const angle = Math.atan2(y - height / 2, x - width / 2);
      const point = distance => [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
      paintLink(point(radius + 31), point(radius + 3), {
        color: '#596971', opacity: !inferenceFocus.checked && (active ? active === id : group === 'all' || group === degrees.get(id).role) ? .9 : .12,
        dashed: true, focused: active === id,
      });
    }
  }

  function highlight(id) {
    active = id;
    const current = nodes.find(node => node.id === id);
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id));
    clear.disabled = !current && group === 'all' && !inferenceFocus.checked;
    if (current) {
      const {incoming, outgoing, role} = degrees.get(id);
      status.textContent = `${current.title} · ${roleDefinitions[role].singular} · ${incoming} incoming · ${outgoing} outgoing`;
    } else {
      status.textContent = group !== 'all' ? 'Highlighted group · ' + roleDefinitions[group].label
        : inferenceFocus.checked ? `${inferredCount} editorially inferred handoffs highlighted` : 'Showing all handoffs';
    }
    draw();
  }

  function setZoom(level) {
    zoom = Math.max(.2, Math.min(1.4, level));
    layout.style.zoom = zoom;
    document.querySelector('#zoom-level').textContent = Math.round(zoom * 100) + '%';
    draw();
  }
  function fit() {
    setZoom(Math.min(1, viewport.clientWidth / width, parseFloat(getComputedStyle(viewport).maxHeight) / height));
    viewport.scrollTo(0, 0);
  }
  document.querySelector('#zoom-out').addEventListener('click', () => setZoom(zoom - .15));
  document.querySelector('#zoom-in').addEventListener('click', () => setZoom(zoom + .15));
  document.querySelector('#fit-graph').addEventListener('click', fit);
  inferenceFocus.addEventListener('change', () => highlight(active));
  clear.addEventListener('click', () => {
    inferenceFocus.checked = false;
    setGroup('all');
    document.querySelector('#fit-graph').focus();
  });
  new ResizeObserver(draw).observe(layout);
  return {highlight, show() {
    if (!layout.style.zoom) {
      if (viewport.clientWidth < 600) {
        setZoom(.9);
        viewport.scrollTo((layout.scrollWidth * zoom - viewport.clientWidth) / 2, 0);
      } else fit();
    }
    highlight(active);
  }};
}
