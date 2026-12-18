// Scroll position drives the reversible transitions. The force layouts
// continue only until their nodes settle.
const story = document.querySelector('.story');
const firstDot = document.querySelector('.first-dot');
const chapters = [...story.querySelectorAll('section')];
const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 500px)');
const fadeNetwork = matchMedia('(max-width: 700px), (pointer: coarse)');
const researchers = document.querySelector('#researchers');
const researcherStage = researchers.querySelector('.researcher-stage');
const mask = researchers.querySelector('.researcher-mask');
const researcherView = researchers.querySelector('.researcher-view');
const network = researcherView.querySelector('canvas');
const label = researcherView.querySelector('.researcher-label');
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
  ink.fillStyle = '#eee';
  for (const {x, y} of hundred) {
    dot(ink, tile.width / 2 + (x - midX) * step, tile.height / 2 + (y - midY) * step, step * .3);
  }
  ink.fill();
}

// Prefix bounds let a partial tile use the same zoom as the full field.
// Store one pattern of 100 dots and one origin per tile.
const partial = [];
for (const {x, y} of hundred) {
  const prev = partial.at(-1);
  partial.push({
    left: Math.min(prev?.left ?? 0, x), right: Math.max(prev?.right ?? 0, x),
    top: Math.min(prev?.top ?? 0, y), bottom: Math.max(prev?.bottom ?? 0, y)
  });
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
  const tiles = [];
  const full = partial[99];
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const block of blocks) {
    if (omit.has(block)) continue;
    const x = block.x * 11.5, y = block.y * 11.5 * rowStep;
    tiles.push({x, y, left, right, top, bottom});
    left = Math.min(left, x + full.left);
    right = Math.max(right, x + full.right);
    top = Math.min(top, y + full.top);
    bottom = Math.max(bottom, y + full.bottom);
  }
  return {w, h, tiles};
}

// Sticky positioning handles motion. Measure the destination only when
// the canvas layout changes, not as the panel scrolls into view.
let intro;
function measureIntro() {
  const panel = talent.firstElementChild.getBoundingClientRect();
  const rect = scaleCanvas.getBoundingClientRect();
  const radius = firstDot.offsetWidth / 2;
  const y = rect.top - panel.top + rect.height / 2;
  const size = Math.min(1, Math.min(rect.width, rect.height) * .15 / radius);
  const headingBottom = scaleHeading.getBoundingClientRect().bottom - panel.top;
  intro = {y, radius: radius * size, headingBottom, fade: Math.min(100, rect.height * .28)};
  firstDot.style.setProperty('--pin', `${y - radius}px`);
  firstDot.style.transform = size < 1 ? `scale(${size})` : '';
}

function drawIntro(top) {
  const {y, radius, headingBottom, fade} = intro;
  if (scaleCanvas.style.visibility !== 'hidden') {
    // Reset the hidden network on entry, including jumps back to the top.
    revealResearchers(0);
    firstDot.style.visibility = '';
    scaleCanvas.style.visibility = 'hidden';
    counter.textContent = '1';
    talent.style.removeProperty('--reveal');
    if (field) field.zoom = field.count = null;
  }
  // Only change the fill while the boundary crosses the dot.
  const edge = clamp((top - y + radius) / (2 * radius));
  firstDot.style.setProperty('--edge', `${edge * 100}%`);
  scaleHeading.style.opacity = smooth((y - radius - top - headingBottom) / fade);
}

function setReveal(section, value) {
  if (section.style.getPropertyValue('--reveal') !== String(value)) {
    section.style.setProperty('--reveal', value);
  }
}

function drawTalent(progress) {
  setReveal(talent, smooth((progress - .87) / .09));
  const rect = page.field;
  // Work in device pixels so each hundred has identical coverage, including
  // on high-density screens and at fractional browser zoom levels.
  const scale = devicePixelRatio;
  const w = Math.round(rect.width * scale);
  const h = Math.round(rect.height * scale);
  if (!w || !h) return;
  if (!field || field.w !== w || field.h !== h) {
    scaleCanvas.width = w;
    scaleCanvas.height = h;
    field = layout(w, h);
  }

  const stage = clamp(progress / .86) * (milestones.length - 1);
  const i = Math.min(milestones.length - 2, Math.floor(stage));
  const k = smooth((stage - i) / .96);
  const zoom = milestones[i] * Math.pow(milestones[i + 1] / milestones[i], k);
  if (zoom === field.zoom) return;
  field.zoom = zoom;
  const count = Math.round(zoom);
  if (field.count !== count) {
    field.count = count;
    counter.textContent = number.format(count) + (count === 50000 ? '+' : '');
  }

  const ctx = scaleCanvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#eee';
  // Look a little ahead so the camera moves continuously before a new
  // row or block appears, even when scrolling the sequence in reverse.
  let left = 0, right = 0, top = 0, bottom = 0;
  for (let j = 0; j < 32; j++) {
    const index = Math.min(49999, Math.round(zoom + (zoom - 1) * j / 80) - 1);
    const block = field.tiles[Math.floor(index / 100)];
    const part = partial[index % 100];
    left += Math.min(block.left, block.x + part.left) / 32;
    right += Math.max(block.right, block.x + part.right) / 32;
    top += Math.min(block.top, block.y + part.top) / 32;
    bottom += Math.max(block.bottom, block.y + part.bottom) / 32;
  }
  const pitch = Math.min(w / (right - left + 2), h / (bottom - top + 2), 135 * scale);
  const ox = (w - pitch * (left + right)) / 2;
  const oy = (h - pitch * (top + bottom)) / 2;
  // Stamp the tile at native resolution. Scaling it or placing it between
  // pixels creates interference bands across the grid.
  const complete = count < 500 ? 0 : count - count % 100;
  if (complete) prepareTile(pitch);
  for (let n = 0; n < complete; n += 100) {
    const {x, y} = field.tiles[n / 100];
    ctx.drawImage(tile, Math.round(ox + (x + midX) * pitch - tile.width / 2),
                        Math.round(oy + (y + midY) * pitch - tile.height / 2));
  }
  ctx.beginPath();
  for (let n = complete; n < count; n++) {
    const block = field.tiles[Math.floor(n / 100)];
    const point = hundred[n % 100];
    dot(ctx, ox + (block.x + point.x) * pitch, oy + (block.y + point.y) * pitch, pitch * .3);
  }
  ctx.fill();
}

// A complete five-ring hexagon has 91 dots. Distribute the remaining
// nine along the two outer rings to keep one of exactly 100 at the center.
const rings = [{x: 0, y: 0}];
const ringSizes = [[6, 1], [12, 2], [18, 3], [27, 4.15], [36, 5.4]];
for (const [count, radius] of ringSizes) {
  for (let i = 0; i < count; i++) {
    const side = i * 6 / count;
    const a = Math.floor(side) * Math.PI / 3;
    const b = a + Math.PI / 3;
    const t = side % 1;
    rings.push({
      x: radius * mix(Math.cos(a), Math.cos(b), t),
      y: radius * mix(Math.sin(a), Math.sin(b), t)
    });
  }
}

function sharePitch(w, h, growth) {
  // Reach the full span just before the outermost hexagon starts to appear.
  const span = Math.sqrt(clamp(growth / .58));
  return Math.min(135, w / (2 + 10 * span), h / (2 + 8.5 * span));
}

// Mobile uses the final dot positions from the start. Crossing a threshold
// fades one ring without resizing or repainting the canvas on every swipe.
function createShareRings() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('share-rings');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '-6 -5.25 12 10.5');
  const outline = ({x, y}) =>
    `<circle cx="${x}" cy="${y}" r=".31" fill="none" stroke="#aaa" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  let start = 1;
  const groups = ringSizes.map(([count]) => {
    const dots = rings.slice(start, start + count);
    start += count;
    return `<g>${dots.map(outline).join('')}</g>`;
  });
  svg.innerHTML = outline(rings[0]) + groups.join('') +
    '<g><circle r=".31" fill="currentColor" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></g>';
  outputCanvas.after(svg);
  return [...svg.querySelectorAll('g')];
}

let mobileRings;
function drawMobileShare(progress) {
  if (lastShare === progress) return;
  lastShare = progress;
  mobileRings.forEach((group, i) => {
    const threshold = i === ringSizes.length ? .73 : .035 + i * .135;
    if (progress >= threshold || progress < threshold - .025) {
      group.classList.toggle('visible', progress >= threshold);
    }
  });
  setReveal(output, progress >= .86 ? 1 : 0);
}

let lastGrowth;
function networkProgress(distance) {
  if (still.matches) return 1;
  if (!fadeNetwork.matches) return smooth((distance - .06) / .8);
  // Separate forward and reverse thresholds prevent a flicker on small swipes.
  if (distance >= .16) return 1;
  if (distance <= .05) return 0;
  return researcherStage.classList.contains('is-open') ? 1 : 0;
}

function revealResearchers(growth) {
  if (growth === lastGrowth) return;
  lastGrowth = growth;
  researchers.inert = growth < 1;
  researcherStage.classList.toggle('is-open', fadeNetwork.matches && growth === 1);
  if (still.matches || fadeNetwork.matches || !growth) {
    mask.style.transform = researcherView.style.transform = '';
    return;
  }
  // On desktop the inverse transform keeps the graph fixed inside the circle.
  const scale = mix(page.dotRatio, 1, growth);
  mask.style.transform = `scale(${scale})`;
  researcherView.style.transform = `scale(${1 / scale})`;
}

let lastShare;
function drawShare(progress) {
  // The finished rings stay still underneath the expanding background.
  if (lastShare === progress) return;
  lastShare = progress;
  const {ctx, w, h} = surface(outputCanvas);
  const growth = smooth(progress / .72);
  const unit = sharePitch(w, h, growth);
  const fill = smooth((progress - .74) / .11);
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = Math.max(1, unit * .034);
  ctx.beginPath();
  rings.forEach(({x, y}, i) => {
    const size = i === 0 ? 1 : smooth((growth - i / 110) * 10);
    if (!size) return;
    dot(ctx, x * unit, y * unit, .31 * unit * size);
  });
  ctx.stroke();
  if (fill) {
    ctx.beginPath();
    dot(ctx, 0, 0, (.31 * unit + ctx.lineWidth / 2) * fill);
    ctx.fill();
  }
}

// Use the same short-range repulsion for the researcher network and the
// smaller country graphs. Increase separation when dots start to crowd.
function repel(a, b, range, spacing) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d >= range || !d) return;
  const push = (.045 * (range - d) + .5 * Math.max(0, spacing - d)) / d;
  a.vx += dx * push;
  a.vy += dy * push;
  b.vx -= dx * push;
  b.vy -= dy * push;
}

// network.json stores settled coordinates normalized to the square plot.
// Only dragging a node starts the live force simulation.
function researcherGraph(data) {
  const nodes = data.nodes.map(([x, y, name]) => ({
    x: (x - .5) * 1000, y: (y - .5) * 1000, vx: 0, vy: 0, name, links: []
  }));
  const edges = data.edges.map(([i, j]) => {
    const a = nodes[i], b = nodes[j];
    a.links.push(b);
    b.links.push(a);
    return [a, b];
  });
  // Keep the full network on its own canvas. Hover only repaints the
  // selected node and its immediate neighbours on a transparent layer.
  const overlay = network.cloneNode(false);
  overlay.style.visibility = 'hidden';
  network.after(overlay);
  const cells = Array.from({length: 32 * 24}, () => []);
  let selected, dragged, scale, active, pending, pixelRatio;
  let steps = 0, labelGap = 18;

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
    for (const cell of cells) cell.length = 0;
    for (const a of nodes) {
      const cell = Math.floor(a.x / 48) + 12 + 32 * (Math.floor(a.y / 48) + 12);
      for (let row = -32; row <= 32; row += 32) {
        for (let column = -1; column <= 1; column++) {
          const others = cells[cell + row + column];
          for (const b of others) repel(a, b, 48, 21);
        }
      }
      cells[cell].push(a);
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

  function select(node, touch = false) {
    if (node === selected) return;
    selected = node;
    network.style.cursor = node && !still.matches ? 'grab' : '';
    network.style.opacity = node ? '.26' : '';
    overlay.style.visibility = node ? '' : 'hidden';
    labelGap = touch ? 38 : 18;
    label.textContent = node?.name || '';
    label.hidden = !node;
    queueGraph();
  }

  function point(event) {
    const rect = network.getBoundingClientRect();
    const zoom = rect.width / 1000;
    return [(event.clientX - rect.left - rect.width / 2) / zoom,
            (event.clientY - rect.top - rect.height / 2) / zoom];
  }

  function nearest(event) {
    if (!scale) return;
    const [x, y] = point(event);
    let closest, distance = (15 / scale) ** 2;
    for (const node of nodes) {
      const d = (node.x - x) ** 2 + (node.y - y) ** 2;
      if (d < distance) { closest = node; distance = d; }
    }
    return closest;
  }

  network.addEventListener('pointermove', event => {
    if (dragged) {
      place(dragged, ...point(event));
      steps = 80;
      queueGraph();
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
    queueGraph();
  });
  network.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    const node = nearest(event);
    select(node === selected ? null : node, true);
  });

  document.addEventListener('pointerdown', event => {
    if (selected && event.target !== network) select();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') select();
  });

  function queueGraph() {
    if (active && !pending) pending = requestAnimationFrame(paint);
  }

  function paint() {
    pending = 0;
    if (!active) return;
    const iterations = still.matches ? steps : Math.min(steps, 2);
    for (let i = 0; i < iterations; i++) tick();
    steps -= iterations;
    if (steps) queueGraph();
    const size = Math.min(network.clientWidth, network.clientHeight) / 1000;
    if (iterations || size !== scale || pixelRatio !== devicePixelRatio) {
      scale = size;
      pixelRatio = devicePixelRatio;
      paintNetwork();
    }
    if (!selected) return;
    const {ctx, w, h} = surface(overlay);
    const x = w / 2 + selected.x * scale;
    const y = h / 2 + selected.y * scale;
    const left = Math.max(0, Math.min(w - label.offsetWidth, x - label.offsetWidth / 2));
    const above = y - labelGap - label.offsetHeight;
    label.style.left = `${left}px`;
    label.style.top = `${above + network.getBoundingClientRect().top < 6 ? y + labelGap : above}px`;
    ctx.translate(w / 2, h / 2);
    const radius = 7.5 * scale;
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

  function paintNetwork() {
    const {ctx, w, h} = surface(network);
    const radius = 7.5 * scale;
    ctx.translate(w / 2, h / 2);
    ctx.lineWidth = Math.max(1, scale * 1.85);
    ctx.strokeStyle = '#878789';
    ctx.beginPath();
    for (const [a, b] of edges) {
      ctx.moveTo(a.x * scale, a.y * scale);
      ctx.lineTo(b.x * scale, b.y * scale);
    }
    ctx.stroke();
    ctx.fillStyle = '#eee';
    ctx.beginPath();
    for (const n of nodes) dot(ctx, n.x * scale, n.y * scale, radius);
    ctx.fill();
  }

  return function draw(visible, interactive) {
    active = visible;
    if (selected && (!interactive || !active)) select();
    if (!active) return;
    if (steps || page.plotSize !== Math.round(scale * 1000) || pixelRatio !== devicePixelRatio) queueGraph();
  };
}

// Each country's average is a fixed hub. Only connect the individual
// collaborators to that hub, since the table doesn't describe other links.
function countryGraph(cell, row) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const nodes = Array.from({length: Number(cell.textContent)}, (_, i) => {
    const group = document.createElementNS(svg.namespaceURI, 'g');
    group.innerHTML = '<line stroke="currentColor"/><circle r="5"/>';
    svg.append(group);
    const angle = i * 2.4 + row * 1.3;
    return {
      group, line: group.firstElementChild, circle: group.lastElementChild,
      x: Math.cos(angle) * 24, y: Math.sin(angle) * 24, vx: 0, vy: 0,
      rest: 34 + 5 * Math.sin(4 * i + row)
    };
  });
  cell.prepend(svg);
  let dragged, previous, steps = 0;

  function place(node, x, y) {
    const d = Math.hypot(x, y);
    if (!d) return;
    const factor = Math.min(44, Math.max(29, d)) / d;
    node.x = x * factor;
    node.y = y * factor;
  }

  function tick() {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < i; j++) repel(nodes[i], nodes[j], 42, 16);
    }
    for (const node of nodes) {
      if (node === dragged) {
        node.vx = node.vy = 0;
        continue;
      }
      const spring = .18 * (node.rest / Math.hypot(node.x, node.y) - 1);
      node.vx = (node.vx + node.x * spring) * .74;
      node.vy = (node.vy + node.y * spring) * .74;
      place(node, node.x + node.vx, node.y + node.vy);
    }
  }

  // Settle each small layout once. Only the staggered scale changes
  // during the scroll reveal. A drag restarts the springs.
  for (let i = 0; i < 100; i++) tick();

  svg.addEventListener('pointerdown', event => {
    if (still.matches || event.button || dragged) return;
    dragged = nodes.find(node => node.circle === event.target);
    if (dragged) dragged.circle.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', event => {
    if (!dragged?.circle.hasPointerCapture(event.pointerId)) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(dragged.group.getScreenCTM().inverse());
    place(dragged, point.x, point.y);
    steps = 80;
    requestDraw();
  });
  svg.addEventListener('lostpointercapture', () => {
    if (!dragged) return;
    dragged = null;
    steps = 100;
    requestDraw();
  });

  return function draw(progress) {
    const t = smooth((progress - row * .06) / .73);
    if (t === previous && (!steps || t <= .55)) return;
    const growing = previous !== t;
    previous = t;
    if (growing) svg.style.visibility = t ? '' : 'hidden';
    if (!t) return;
    const moving = t > .55 && steps > 0;
    if (moving) {
      const iterations = still.matches ? steps : Math.min(steps, 2);
      for (let i = 0; i < iterations; i++) tick();
      steps -= iterations;
      if (steps) requestDraw();
    }
    nodes.forEach(({group, circle, line, x, y}, i) => {
      if (growing) group.setAttribute('transform', 'scale(' + smooth((t - i * .025) / .77) + ')');
      if (!moving && line.hasAttribute('x2')) return;
      line.setAttribute('x2', x);
      line.setAttribute('y2', y);
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
    });
  };
}

const countries = [...document.querySelectorAll('#collaboration td')].map(countryGraph);

const tables = chapters.slice(2).map(section => [...section.querySelectorAll('td')].map(cell => ({
  cell, fraction: parseInt(cell.textContent, 10) / 100
})));

const flowers = document.querySelector('.flowers');
const charts = chapters.slice(1).map(section => section.querySelector('table'));
let page;

// Measure layout separately from scrolling. The pinned panel is 100svh,
// independent of mobile toolbar movement. The backdrop covers 100lvh.
function measurePage() {
  if (fadeNetwork.matches && !still.matches) mobileRings ??= createShareRings();
  document.body.classList.toggle('fade-network', fadeNetwork.matches);
  const top = element => element.getBoundingClientRect().top + scrollY;
  const panel = output.firstElementChild.getBoundingClientRect();
  const dots = outputCanvas.getBoundingClientRect();
  const height = panel.height;
  const width = document.documentElement.clientWidth;
  const stageHeight = researcherStage.offsetHeight;
  const y = dots.top - panel.top + dots.height / 2;
  const radius = Math.ceil(Math.hypot(width / 2, Math.max(y, stageHeight - y))) + 1;
  page = {
    height, visible: Math.max(height, stageHeight), dpr: devicePixelRatio,
    talent: top(talent), output: top(output), outputEnd: top(output) + output.offsetHeight,
    network: top(researchers),
    end: top(researchers) + researchers.offsetHeight, flowers: top(flowers),
    field: scaleCanvas.getBoundingClientRect(),
    dotRatio: sharePitch(dots.width, dots.height, 1) * .31 / radius,
    plotSize: network.clientWidth,
    charts: charts.map(table => ({
      top: top(table), travel: Math.min(height * .42, table.offsetHeight * .85)
    }))
  };
  measureIntro();
  researcherStage.style.setProperty('--inset', `${panel.left}px`);
  researcherStage.style.setProperty('--stage-width', `${width}px`);
  researcherStage.style.setProperty('--origin-y', `${y}px`);
  researcherStage.style.setProperty('--mask-radius', `${radius}px`);
  lastShare = lastGrowth = undefined;
  requestDraw();
}

function render() {
  frame = 0;
  const y = scrollY;
  const {height, visible} = page;
  if (!still.matches && y < page.talent) {
    drawIntro(page.talent - y);
    return;
  }
  if (scaleCanvas.style.visibility || firstDot.style.visibility !== (still.matches ? '' : 'hidden')) {
    firstDot.style.visibility = still.matches ? '' : 'hidden';
    scaleCanvas.style.visibility = '';
    scaleHeading.style.opacity = '';
    firstDot.style.removeProperty('--edge');
  }
  if (y < page.output && y + visible >= page.talent) {
    drawTalent(still.matches ? 1 : clamp((y - page.talent) / (page.output - page.talent - height)));
  }

  const growth = networkProgress((y - page.network) / height);
  if (y + visible >= page.output && y < page.outputEnd) {
    const progress = still.matches ? 1 : clamp((y - page.output) / (page.network - page.output));
    if (fadeNetwork.matches && !still.matches) {
      drawMobileShare(progress);
    } else {
      const fade = still.matches ? 1 : 1 - smooth((growth - .04) / .17);
      setReveal(output, smooth((progress - .87) / .09) * fade);
      drawShare(progress);
    }
  }
  revealResearchers(growth);
  drawGraph?.(y + visible > page.network && y < page.end, growth === 1);
  if (y + visible < page.end) return;

  page.charts.forEach((chart, i) => {
    const progress = still.matches ? 1 : clamp((y + height - chart.top) / chart.travel);
    if (i === 0) {
      if (y + visible > chart.top && y < page.charts[1].top) countries.forEach(draw => draw(progress));
    } else if (progress !== chart.previous) {
      chart.previous = progress;
      tables[i - 1].forEach(({cell, fraction}, row) => {
        cell.style.setProperty('--fill', fraction * smooth((progress - row * .06) / .75));
      });
    }
  });
  const gray = still.matches ? 0 : smooth(((page.flowers - y) / height - .5) * 3);
  if (gray !== page.gray) {
    page.gray = gray;
    flowers.style.filter = `grayscale(${gray})`;
  }
}

document.body.classList.add('draw');
measurePage();
const resize = new ResizeObserver(measurePage);
for (const element of [document.querySelector('header'), document.querySelector('.cover'),
  talent, scaleCanvas, output, outputCanvas, researcherStage, network, story, ...charts]) {
  resize.observe(element);
}
window.addEventListener('scroll', requestDraw, {passive: true});
window.addEventListener('resize', () => {
  if (page.dpr !== devicePixelRatio) measurePage();
});
still.addEventListener('change', measurePage);
fadeNetwork.addEventListener('change', measurePage);
document.fonts.ready.then(measurePage);
fetch('network.json').then(r => r.json()).then(data => {
  drawGraph = researcherGraph(data);
  requestDraw();
}).catch(() => network.parentElement.hidden = true);
