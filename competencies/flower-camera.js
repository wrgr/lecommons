const fit = 'fit';
const limits = [1, 1.25, 1.5, 2, 3, 4];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function createFlowerCamera(extent) {
  let zoom = fit, x = 0, y = 0, width = 1, height = 1;
  const units = () => 2 * extent / Math.min(width, height) / (zoom === fit ? 1 : zoom);
  function constrain() {
    const availableX = Math.max(0, extent - width * units() / 2);
    const availableY = Math.max(0, extent - height * units() / 2);
    x = clamp(x, -availableX, availableX);
    y = clamp(y, -availableY, availableY);
  }
  function setZoom(value, px = width / 2, py = height / 2) {
    const previous = units();
    zoom = value === fit ? fit : clamp(Number(value), limits[0], limits.at(-1));
    if (zoom === fit || zoom === 1) { zoom=fit; x = 0; y = 0; }
    else {
      x += (px - width / 2) * (previous - units());
      y += (py - height / 2) * (previous - units());
    }
    constrain();
  }
  return {
    resize(w, h) { if (w > 0 && h > 0) { width = w; height = h; constrain(); } },
    zoomTo: setZoom,
    get zoom() { return zoom; },
    step(direction) {
      const current = zoom === fit ? 1 : zoom;
      const next = direction > 0 ? limits.find(v => v > current + .001) : limits.findLast(v => v < current - .001);
      if (next !== undefined) setZoom(next);
    },
    pan(dx, dy) { x -= dx * units(); y -= dy * units(); constrain(); },
    viewBox() {
      const w = width * units(), h = height * units();
      return [x - w / 2, y - h / 2, w, h];
    },
  };
}

export function mountFlowerCamera(viewport, camera, controls) {
  const svg = viewport.querySelector('svg');
  const pointers = new Map();
  let dragging = false, ignoreClickUntil = 0;
  const draw = () => {
    camera.resize(viewport.clientWidth, viewport.clientHeight);
    svg.setAttribute('viewBox', camera.viewBox().join(' '));
    viewport.classList.toggle('can-pan', camera.zoom > 1);
    viewport.classList.toggle('is-panning', dragging);
    controls(camera.zoom);
  };
  const relative = (x, y) => {
    const rect = viewport.getBoundingClientRect();
    return [x - rect.left, y - rect.top];
  };
  viewport.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !(camera.zoom > 1)) return;
    if (e.pointerType === 'touch' && !viewport.classList.contains('touch-pan')) return;
    ignoreClickUntil = 0;
    pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (pointers.size > 1) dragging = true;
  });
  viewport.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const p = pointers.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dragging && Math.hypot(dx,dy) < 5) return;
    dragging = true;
    if (!viewport.hasPointerCapture?.(e.pointerId)) viewport.setPointerCapture?.(e.pointerId);
    const peer = [...pointers.entries()].find(([id]) => id !== e.pointerId)?.[1];
    if (peer) {
      const before = Math.hypot(p.x - peer.x, p.y - peer.y);
      const after = Math.hypot(e.clientX - peer.x, e.clientY - peer.y);
      if (before > 0) {
        camera.zoomTo((Number(camera.zoom) || 1) * after / before, ...relative((p.x+peer.x)/2,(p.y+peer.y)/2));
        camera.pan(dx/2,dy/2);
      }
    } else camera.pan(dx,dy);
    pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
    draw();
  });
  const end = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (dragging) ignoreClickUntil = Date.now() + 400;
    if (!pointers.size) dragging = false;
    draw();
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(event,end);
  viewport.addEventListener('pointerleave',e => {
    if (!viewport.hasPointerCapture?.(e.pointerId)) end(e);
  });
  viewport.addEventListener('click', e => {
    if (e.detail && Date.now() < ignoreClickUntil) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  viewport.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const multiplier = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? viewport.clientHeight : 1;
    camera.zoomTo((Number(camera.zoom) || 1) * Math.exp(-e.deltaY * multiplier / 420), ...relative(e.clientX,e.clientY));
    e.preventDefault();
    draw();
  }, {passive:false});
  viewport.addEventListener('focusin', e => {
    if (!(camera.zoom > 1) || !e.target.matches('g[role="button"]:focus-visible')) return;
    const node = e.target.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    const centerX = (node.left + node.right) / 2;
    const centerY = (node.top + node.bottom) / 2;
    const dx = clamp(centerX, frame.left + 24, frame.right - 24) - centerX;
    const dy = clamp(centerY, frame.top + 24, frame.bottom - 24) - centerY;
    if (dx || dy) { camera.pan(dx, dy); draw(); }
  });
  viewport.addEventListener('keydown', e => {
    const pan = {ArrowLeft:[52,0],ArrowRight:[-52,0],ArrowUp:[0,52],ArrowDown:[0,-52]};
    if (pan[e.key]) {
      if ((Number(camera.zoom) || 1) <= 1) return;
      camera.pan(...pan[e.key]);
    }
    else if (e.key === '+' || e.key === '=') camera.step(1);
    else if (e.key === '-') camera.step(-1);
    else if (e.key === '0') camera.zoomTo(fit);
    else return;
    e.preventDefault();
    draw();
  });
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : null;
  resize?.observe(viewport);
  draw();
  return { draw, disconnect: () => resize?.disconnect() };
}
