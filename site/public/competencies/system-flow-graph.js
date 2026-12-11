export function mountGraph({nodes, edges, externalInputs, springLayout, domainLabels, onSelect}) {
  const view = document.querySelector('#graph-view');
  const panel = document.querySelector('#full-graph');
  const viewport = document.querySelector('#graph-scroll');
  const layout = document.querySelector('#graph-layout');
  const canvas = document.querySelector('#graph-edges');
  const context = canvas.getContext('2d');
  const clear = document.querySelector('#clear-highlight');
  const status = document.querySelector('#graph-selection');
  const buttons = new Map();
  const tooltip = document.querySelector('#graph-tooltip');
  const details = document.querySelector('#graph-details');

  function hideName() {
    tooltip.hidden = true;
  }

  function showName(button, node) {
    if (details.open) return;
    const box = button.getBoundingClientRect();
    tooltip.textContent = node.title;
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
    const inputs = new Map(node.inputs.map(input => [input.toLowerCase(), input]));
    for (const edge of edges.filter(edge => edge.to === node.id)) {
      if (!inputs.has(edge.input.toLowerCase())) inputs.set(edge.input.toLowerCase(), edge.input);
    }
    document.querySelector('#graph-detail-inputs').replaceChildren(...[...inputs.values()].map(input => {
      const item = document.createElement('li');
      item.textContent = input;
      return item;
    }));
    details.showModal();
  }

  window.addEventListener('scroll', hideName, true);
  window.addEventListener('resize', hideName);
  let active;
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
    button.textContent = node.id.split('-').at(-1);
    button.setAttribute('aria-label', node.id.toUpperCase() + ' · ' + node.title);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('pointerenter', () => showName(button, node));
    button.addEventListener('pointerleave', hideName);
    button.addEventListener('focus', () => showName(button, node));
    button.addEventListener('blur', hideName);
    button.addEventListener('click', () => {
      onSelect(node.id);
      showDetails(node);
    });
    buttons.set(node.id, button);
    nodeLayer.append(button);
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

  function paintLink(start, end, {color, opacity, dashed, bend = 0, focused = false}) {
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
  }

  function draw() {
    if (view.hidden || panel.hidden || !context) return;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.scale(density, density);

    const selected = edge => edge.from === active || edge.to === active;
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
        color, opacity: focused ? .95 : active ? .13 : .5, focused,
        dashed: edge.revisitsEarlierStep,
        bend: edgeKeys.has(edge.to + '/' + edge.from) ? 17 : 0,
      });
    }

    for (const id of Object.keys(externalInputs)) {
      const [x, y] = positions[id];
      const angle = Math.atan2(y - height / 2, x - width / 2);
      const point = distance => [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
      paintLink(point(radius + 31), point(radius + 3), {
        color: '#596971', opacity: !active || active === id ? .85 : .18,
        dashed: true, focused: active === id,
      });
    }
  }

  function highlight(id) {
    active = id;
    const current = nodes.find(node => node.id === id);
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id));
    clear.disabled = !current;
    if (current) {
      const incoming = edges.filter(edge => edge.to === id).length;
      const outgoing = edges.filter(edge => edge.from === id).length;
      status.textContent = `${current.title} · ${incoming} incoming · ${outgoing} outgoing`;
    } else {
      status.textContent = 'Showing all handoffs';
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
  clear.addEventListener('click', () => {
    highlight();
    document.querySelector('#fit-graph').focus();
  });
  new ResizeObserver(draw).observe(layout);
  return {highlight, show() {
    if (!layout.style.zoom) fit();
    highlight(active);
  }};
}
