export function mountGraph({stages, responsibilities, nodes, edges, externalInputs, domainLabels, onSelect}) {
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
    document.querySelector('#graph-detail-output').textContent = node.output;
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

  function lane(id, label, kind, placement) {
    const section = document.createElement('section');
    section.className = 'graph-lane';
    const heading = document.createElement('h3');
    heading.textContent = label;
    section.append(heading);
    for (const node of nodes.filter(node => node.primary.kind === kind &&
         (kind === 'across' || node.primary.id === placement))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'node card';
      button.dataset.domain = node.domain;
      button.setAttribute('aria-pressed', 'false');
      const number = node.id.toUpperCase();
      button.textContent = number;
      button.setAttribute('aria-label', number + ' · ' + node.title);
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('pointerenter', () => showName(button, node));
      button.addEventListener('pointerleave', hideName);
      button.addEventListener('focus', () => showName(button, node));
      button.addEventListener('blur', hideName);
      button.addEventListener('click', () => {
        onSelect(node.id);
        showDetails(node);
      });
      const inputs = externalInputs[node.id];
      if (inputs) {
        const group = document.createElement('div');
        group.className = 'graph-entry';
        const source = document.createElement('div');
        source.className = 'external-input';
        source.id = 'external-' + node.id;
        const label = document.createElement('strong');
        label.textContent = 'External inputs';
        const description = document.createElement('span');
        description.textContent = inputs.join(' · ');
        source.append(label, description);
        button.setAttribute('aria-describedby', source.id);
        group.append(source, button);
        section.append(group);
      } else {
        section.append(button);
      }
      buttons.set(node.id, button);
    }
    document.querySelector(id).append(section);
  }

  for (const stage of stages) lane('#graph-stages', stage.label, 'step', stage.id);
  for (const duty of responsibilities) lane('#graph-continuing', duty.label, 'responsibility', duty.id);
  lane('#graph-continuing', 'Across the cycle', 'across');

  function draw() {
    if (view.hidden || panel.hidden || !context) return;
    const width = layout.offsetWidth;
    const height = layout.offsetHeight;
    const density = window.devicePixelRatio || 1;
    canvas.width = width * density;
    canvas.height = height * density;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.scale(density, density);
    const frame = layout.getBoundingClientRect();
    const positions = new Map([...buttons].map(([id, button]) => {
      const rect = button.getBoundingClientRect();
      return [id, {left: (rect.left - frame.left) / zoom, right: (rect.right - frame.left) / zoom,
        y: (rect.top + rect.height / 2 - frame.top) / zoom}];
    }));

    function connect(edge, highlighted) {
      const start = positions.get(edge.from);
      const end = positions.get(edge.to);
      const sameColumn = Math.abs(start.left - end.left) < 4;
      const rightward = end.left > start.left || sameColumn;
      const x1 = rightward ? start.right : start.left;
      const x2 = sameColumn || !rightward ? end.right + 3 : end.left - 3;
      const offset = Math.max(12, Math.min(85, Math.abs(x2 - x1) * .32));
      const c1 = x1 + (rightward ? offset : -offset);
      const c2 = x2 + (sameColumn || !rightward ? offset : -offset);
      const color = edge.revisitsEarlierStep ? '#82538b' : '#35695e';

      context.globalAlpha = highlighted ? .92 : active ? .12 : .52;
      context.strokeStyle = context.fillStyle = color;
      context.lineWidth = highlighted ? 2.25 : 1.25;
      context.setLineDash(edge.revisitsEarlierStep ? [4, 4] : []);
      context.beginPath();
      context.moveTo(x1, start.y);
      context.bezierCurveTo(c1, start.y, c2, end.y, x2, end.y);
      context.stroke();

      const arrow = sameColumn || !rightward ? 6 : -6;
      context.beginPath();
      context.moveTo(x2, end.y);
      context.lineTo(x2 + arrow, end.y - 3);
      context.lineTo(x2 + arrow, end.y + 3);
      context.fill();
    }

    const highlighted = edge => edge.from === active || edge.to === active;
    for (const edge of edges) if (!highlighted(edge)) connect(edge, false);
    for (const edge of edges) if (highlighted(edge)) connect(edge, true);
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
    setZoom(Math.min(1, viewport.clientWidth / layout.offsetWidth));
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
