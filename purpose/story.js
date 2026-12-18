// The document keeps normal scrolling. All drawing is derived from the
// current scroll position so that every transition works in both directions.
const story = document.querySelector('.story');
const cover = document.querySelector('.cover');
const firstDot = cover.querySelector('.first-dot');
const chapters = [...story.querySelectorAll('section')];
const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 500px)');
const network = document.querySelector('#researchers canvas');
const label = network.nextElementSibling;
const caption = label.textContent;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = x => Math.min(1, Math.max(0, x));
function smooth(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

let drawGraph, frame = 0;
function requestDraw() {
  if (!frame) frame = requestAnimationFrame(render);
}

function surface(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  const ctx = canvas.getContext('2d');
  if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = '#111';
  return {ctx, w, h};
}

function dot(ctx, x, y, r) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// A single person stays at the center of the first hundred. Pull back
// through successive groups of 100, without changing the unit of measure.
const talent = document.querySelector('#talent');
const scaleCanvas = talent.querySelector('canvas');
const scaleHeading = talent.querySelector('h2');
const output = document.querySelector('#output');
const outputCanvas = output.querySelector('canvas');
const counter = talent.querySelector('h2 span');
const number = new Intl.NumberFormat('en-US');
const milestones = [1, 10, 100, 1000, 10000, 50000];

function centerOut(columns, rows, aspect) {
  const positions = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const dx = x - Math.floor(columns / 2);
      const dy = y - Math.floor(rows / 2);
      positions.push({x: dx, y: dy, distance: Math.max(Math.abs(dx) / aspect, Math.abs(dy))});
    }
  }
  return positions.sort((a, b) => a.distance - b.distance ||
    Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
}

// Offset alternate rows by half a step for six equally spaced neighbours.
const rowStep = Math.sqrt(3) / 2;
const hundred = centerOut(10, 10, 1).map(({x, y}) => ({
  x: x + (y % 2 ? .5 : 0),
  y: y * rowStep
}));
const midX = -.25, midY = -.5 * rowStep;
const tile = document.createElement('canvas');
let tileStep;
function prepareTile(pitch) {
  const step = Math.round(pitch * 10) / 10;
  if (tileStep === step) return;
  tileStep = step;
  // Include the extra half-step so the outermost dots aren't clipped.
  tile.width = Math.ceil(10.5 * step);
  tile.height = Math.ceil(10 * rowStep * step);
  const ink = tile.getContext('2d');
  ink.fillStyle = '#111';
  for (const {x, y} of hundred) {
    dot(ink, tile.width / 2 + (x - midX) * step, tile.height / 2 + (y - midY) * step, step * .3);
  }
  ink.fill();
}

let field;
function layout(w, h) {
  // Account for the shorter rows in the hexagonal lattice.
  const aspect = w * rowStep / h;
  const columns = Math.round(Math.sqrt(500 * aspect));
  const rows = Math.ceil(500 / columns);
  const blocks = centerOut(columns, rows, aspect);
  // The animation starts on a block, but even grids are centered between
  // blocks. Trim mirrored groups of four, taking opposite corners first.
  const corners = blocks.map(block => {
    const x = block.x + (columns % 2 ? 0 : .5);
    const y = block.y + (rows % 2 ? 0 : .5);
    return {block, radius: Math.hypot(x / columns, y / rows), inset: Math.abs(x), diagonal: x * y};
  });
  corners.sort((a, b) => b.radius - a.radius || b.inset - a.inset || b.diagonal - a.diagonal);
  const omit = new Set(corners.slice(0, blocks.length - 500).map(corner => corner.block));
  const points = [];
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const block of blocks) {
    if (omit.has(block)) continue;
    for (const point of hundred) {
      const x = block.x * 11.5 + point.x;
      const y = block.y * 11.5 * rowStep + point.y;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      points.push({x, y, left, right, top, bottom});
    }
  }
  return {w, h, points};
}

// Carry the opening dot to the first point of the canvas. Split its fill
// exactly at the section edge, including when scrolling back up.
function moveFirstDot(top, rect) {
  const moving = !still.matches && top > 0;
  firstDot.style.visibility = moving || still.matches ? '' : 'hidden';
  scaleCanvas.style.visibility = moving ? 'hidden' : '';
  if (!moving) {
    scaleHeading.style.opacity = '';
    firstDot.style.transform = '';
    firstDot.style.removeProperty('--edge');
    return;
  }

  const t = clamp(scrollY / (scrollY + top));
  const radius = firstDot.offsetWidth / 2;
  const start = cover.getBoundingClientRect().top + firstDot.offsetTop + radius;
  const end = rect.top + rect.height / 2;
  const y = mix(start, end, t) + Math.sin(t * Math.PI) * rect.height * .12;
  const size = Math.min(1, Math.min(rect.width, rect.height) * .15 / radius);
  firstDot.style.transform = `translateY(${y - start}px) scale(${size})`;
  firstDot.style.setProperty('--edge', `${radius + (top - y) / size}px`);

  // Let the dot pass through the space reserved for the incoming text.
  const clear = y - radius * size - scaleHeading.getBoundingClientRect().bottom;
  scaleHeading.style.opacity = smooth(clear / Math.min(100, rect.height * .28));
}

function revealProgress(section, bounds) {
  const travel = bounds.height - section.firstElementChild.offsetHeight;
  const progress = still.matches || travel <= 0 ? 1 : clamp(-bounds.top / travel);
  const reveal = smooth((progress - .87) / .09);
  const caption = section.querySelector('figcaption');
  caption.style.opacity = reveal;
  caption.style.transform = `translateY(${(1 - reveal) * 10}px)`;
  return progress;
}

function drawTalent() {
  const bounds = talent.getBoundingClientRect();
  const rect = scaleCanvas.getBoundingClientRect();
  moveFirstDot(bounds.top, rect);
  if (bounds.top > innerHeight || bounds.bottom <= 0) return;
  // Work in device pixels so each hundred has identical coverage, including
  // on high-density screens and at fractional browser zoom levels.
  const scale = devicePixelRatio;
  const w = Math.round(rect.right * scale) - Math.round(rect.left * scale);
  const h = Math.round(rect.bottom * scale) - Math.round(rect.top * scale);
  if (!w || !h) return;
  if (!field || field.w !== w || field.h !== h) {
    scaleCanvas.width = w;
    scaleCanvas.height = h;
    field = layout(w, h);
  }

  const progress = revealProgress(talent, bounds);
  const stage = clamp(progress / .86) * (milestones.length - 1);
  const i = Math.min(milestones.length - 2, Math.floor(stage));
  const k = smooth((stage - i) / .96);
  const zoom = milestones[i] * Math.pow(milestones[i + 1] / milestones[i], k);
  if (zoom === field.zoom) return;
  field.zoom = zoom;
  const count = Math.round(zoom);
  counter.textContent = number.format(count) + (count === 50000 ? '+' : '');

  const ctx = scaleCanvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#111';
  // Look a little ahead so the camera moves continuously before a new
  // row or block appears, even when scrolling the sequence in reverse.
  let left = 0, right = 0, top = 0, bottom = 0;
  for (let j = 0; j < 32; j++) {
    const index = Math.min(49999, Math.round(zoom + (zoom - 1) * j / 80) - 1);
    const bounds = field.points[index];
    left += bounds.left / 32;
    right += bounds.right / 32;
    top += bounds.top / 32;
    bottom += bounds.bottom / 32;
  }
  const pitch = Math.min(w / (right - left + 2), h / (bottom - top + 2), 135 * scale);
  const ox = (w - pitch * (left + right)) / 2;
  const oy = (h - pitch * (top + bottom)) / 2;
  // Stamp the tile at native resolution. Scaling it or placing it between
  // pixels creates interference bands across the grid.
  const complete = count < 500 ? 0 : count - count % 100;
  if (complete) prepareTile(pitch);
  for (let n = 0; n < complete; n += 100) {
    const {x, y} = field.points[n];
    ctx.drawImage(tile, Math.round(ox + (x + midX) * pitch - tile.width / 2),
                        Math.round(oy + (y + midY) * pitch - tile.height / 2));
  }
  ctx.beginPath();
  for (let n = complete; n < count; n++) {
    const {x, y} = field.points[n];
    dot(ctx, ox + x * pitch, oy + y * pitch, pitch * .3);
  }
  ctx.fill();
}

// Reveal a square of 100 rings from the center out, finishing at bottom right.
const rings = centerOut(10, 10, 1).map(({x, y}) => ({x: x + .5, y: y + .5}));
rings.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y) || a.y - b.y || a.x - b.x);

function drawShare() {
  const bounds = output.getBoundingClientRect();
  if (bounds.top > innerHeight || bounds.bottom < 0) return;
  const progress = revealProgress(output, bounds);
  const {ctx, w, h} = surface(outputCanvas);
  const growth = smooth(progress / .72);
  // The radius grows with the square root of the number of visible rings.
  const span = Math.min(10, 2 + 10 * Math.sqrt(growth));
  const unit = Math.min(135, Math.min(w, h) / span);
  const spread = smooth(growth / .14);
  const fill = smooth((progress - .74) / .11);
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = Math.max(1, unit * .034);
  ctx.beginPath();
  rings.forEach(({x, y}, i) => {
    const size = i === 0 ? 1 : smooth((growth - i / 110) * 10);
    if (!size) return;
    const dx = (x - rings[0].x * (1 - spread)) * unit;
    const dy = (y - rings[0].y * (1 - spread)) * unit;
    dot(ctx, dx, dy, .31 * unit * size);
  });
  ctx.stroke();
  if (fill) {
    const last = rings[rings.length - 1];
    ctx.beginPath();
    dot(ctx, last.x * unit, last.y * unit, (.31 * unit + ctx.lineWidth / 2) * fill);
    ctx.fill();
  }
}

// Simulate in a fixed coordinate space so resizing doesn't restart the layout.
function researcherGraph(data) {
  const nodes = data.nodes.map(([x, y, name]) => ({
    x: (x - .5) * 960, y: (y - .5) * 1728, vx: 0, vy: 0, name, links: []
  }));
  const edges = data.edges.map(([i, j]) => {
    const a = nodes[i], b = nodes[j];
    a.links.push(b);
    b.links.push(a);
    return [a, b];
  });
  let selected, dragged, scale;
  let steps = 140;

  function tick() {
    // Springs pull collaborators together. Divide the load at busy hubs.
    for (const [a, b] of edges) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const force = .24 * (length - 26) / length;
      const pullA = force / a.links.length, pullB = force / b.links.length;
      a.vx += dx * pullA;
      a.vy += dy * pullA;
      b.vx -= dx * pullB;
      b.vy -= dy * pullB;
    }

    // Only check neighbouring cells for short-range repulsion.
    const cells = new Map();
    for (const a of nodes) {
      const cell = Math.floor(a.x / 48) + 32 * Math.floor(a.y / 48);
      for (let row = -32; row <= 32; row += 32) {
        for (let column = -1; column <= 1; column++) {
          const others = cells.get(cell + row + column);
          if (!others) continue;
          for (const b of others) {
            const dx = a.x - b.x, dy = a.y - b.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d >= 48 || !d) continue;
            const push = (.045 * (48 - d) + .5 * Math.max(0, 21 - d)) / d;
            a.vx += dx * push;
            a.vy += dy * push;
            b.vx -= dx * push;
            b.vy -= dy * push;
          }
        }
      }
      if (!cells.has(cell)) cells.set(cell, []);
      cells.get(cell).push(a);
    }
    for (const node of nodes) {
      if (node === dragged) {
        node.vx = node.vy = 0;
        continue;
      }
      node.vx = (node.vx - node.x * .00065) * .64;
      node.vy = (node.vy - node.y * .00065) * .64;
      place(node, node.x + node.vx, node.y + node.vy);
    }
  }

  function place(node, x, y) {
    const limit = Math.max(1, Math.hypot(x, y) / 483);
    node.x = x / limit;
    node.y = y / limit;
  }

  function select(node) {
    if (node === selected) return;
    selected = node;
    network.style.cursor = node && !still.matches ? 'grab' : '';
    label.textContent = node ? node.name : caption;
    requestDraw();
  }

  function point(event) {
    const rect = network.getBoundingClientRect();
    return [(event.clientX - rect.left - rect.width / 2) / scale,
            (event.clientY - rect.top - rect.height / 2) / scale];
  }

  function nearest(event) {
    if (!scale) return;
    const [x, y] = point(event);
    let closest, distance = 15 / scale;
    for (const node of nodes) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < distance) { closest = node; distance = d; }
    }
    return closest;
  }

  network.addEventListener('pointermove', event => {
    if (dragged) {
      place(dragged, ...point(event));
      steps = 80;
      requestDraw();
    } else if (event.pointerType !== 'touch') select(nearest(event));
  });
  network.addEventListener('pointerleave', event => {
    if (!dragged && event.pointerType !== 'touch') select();
  });
  network.addEventListener('pointerdown', event => {
    if (event.button || event.pointerType === 'touch') return;
    select(nearest(event));
    if (!selected || still.matches) return;
    dragged = selected;
    network.style.cursor = 'grabbing';
    network.setPointerCapture(event.pointerId);
  });
  network.addEventListener('lostpointercapture', () => {
    if (!dragged) return;
    dragged = null;
    network.style.cursor = 'grab';
    steps = 100;
    requestDraw();
  });
  network.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    const node = nearest(event);
    select(node === selected ? null : node);
  });

  return function draw(t) {
    if (t === 0) return;
    const iterations = still.matches ? steps : Math.min(steps, 2);
    for (let i = 0; i < iterations; i++) tick();
    steps -= iterations;
    if (steps) requestDraw();

    const {ctx, w, h} = surface(network);
    scale = Math.min(w, h) / 1000 * smooth(t);
    const radius = 7.5 * scale;
    ctx.translate(w / 2, h / 2);
    ctx.lineWidth = Math.max(1, scale * 1.85);
    ctx.strokeStyle = selected ? '#48484a' : '#878789';
    ctx.beginPath();
    for (const [a, b] of edges) {
      ctx.moveTo(a.x * scale, a.y * scale);
      ctx.lineTo(b.x * scale, b.y * scale);
    }
    ctx.stroke();
    ctx.fillStyle = selected ? '#616163' : '#eee';
    ctx.beginPath();
    for (const n of nodes) dot(ctx, n.x * scale, n.y * scale, radius);
    ctx.fill();
    if (selected) {
      ctx.fillStyle = ctx.strokeStyle = '#fcfbf7';
      ctx.lineWidth = Math.max(1, scale * 2.2);
      ctx.beginPath();
      for (const n of selected.links) {
        ctx.moveTo(selected.x * scale, selected.y * scale);
        ctx.lineTo(n.x * scale, n.y * scale);
      }
      ctx.stroke();
      ctx.beginPath();
      for (const n of selected.links) dot(ctx, n.x * scale, n.y * scale, radius);
      ctx.fill();
      ctx.beginPath();
      dot(ctx, selected.x * scale, selected.y * scale, radius * 1.55);
      ctx.strokeStyle = '#303032';
      ctx.lineWidth = Math.max(1.5, scale * 4);
      ctx.stroke();
      ctx.fill();
    }
  };
}

// One ring per researcher, with one connected dot per domestic collaborator.
// The existing numeric table is the source for both the diagram and its label.
const hubs = [...document.querySelectorAll('#collaboration td')].map(cell => {
  const count = Number(cell.textContent);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const spokes = Array.from({length: count}, (_, i) => {
    const group = document.createElementNS(svg.namespaceURI, 'g');
    group.setAttribute('transform', 'rotate(' + (i + .5) * 360 / count + ')');
    group.innerHTML = '<path d="M0 0V-43" stroke="currentColor"/><circle cy="-43" r="4.2"/>';
    svg.append(group);
    return group;
  });
  cell.prepend(svg);
  return spokes;
});

function drawCollaborators(progress) {
  hubs.forEach((spokes, row) => {
    spokes.forEach((group, i) => {
      const grow = smooth((progress - row * .055 - i * .022) / .57);
      group.style.scale = grow;
    });
  });
}

const tables = chapters.slice(2).map(section => [...section.querySelectorAll('td')].map(cell => ({
  cell, fraction: parseInt(cell.textContent, 10) / 100
})));

function render() {
  frame = 0;
  drawTalent();
  drawShare();
  chapters.forEach((section, i) => {
    const bounds = section.getBoundingClientRect();
    if (bounds.top > innerHeight || bounds.bottom < 0) return;
    const canvas = section.querySelector('canvas');
    const element = canvas || section.querySelector('table');
    const rect = element.getBoundingClientRect();
    const progress = still.matches ? 1 : clamp((innerHeight - rect.top) / Math.min(innerHeight * .42, rect.height * .85));
    if (i === 0) drawGraph?.(progress);
    else if (i === 1) drawCollaborators(progress);
    else tables[i - 2].forEach(({cell, fraction}, row) => {
      cell.style.setProperty('--fill', fraction * smooth((progress - row * .06) / .75));
    });
  });
  const flowers = document.querySelector('.flowers');
  const y = flowers.getBoundingClientRect().top;
  flowers.style.filter = 'grayscale(' + (still.matches ? 0 : smooth((y / innerHeight - .5) * 3)) + ')';
}

document.body.classList.add('draw');
window.addEventListener('scroll', requestDraw, {passive: true});
window.addEventListener('resize', requestDraw);
still.addEventListener('change', requestDraw);
document.fonts.ready.then(requestDraw);
fetch('network.json').then(r => r.json()).then(data => {
  drawGraph = researcherGraph(data);
  requestDraw();
}).catch(() => network.parentElement.hidden = true);
requestDraw();
