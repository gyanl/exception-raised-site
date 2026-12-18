// The document keeps normal scrolling. All drawing is derived from the
// current scroll position so that every transition works in both directions.
const story = document.querySelector('.story');
const cover = document.querySelector('.cover');
const opening = cover.parentElement;
const chapters = [...story.querySelectorAll('section')];
const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 500px)');
const narrow = matchMedia('(max-width: 700px)');
const network = document.querySelector('#researchers canvas');
const label = network.nextElementSibling;
const caption = label.textContent;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = x => Math.min(1, Math.max(0, x));
function smooth(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

let graph, focus = -1, frame = 0;
let pointer = 0, bend = 0;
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

function drawCover() {
  const box = cover.getBoundingClientRect();
  if (box.bottom < 0) return;
  const {ctx, w, h} = surface(cover.querySelector('canvas'));
  // Continue folding while the first chapter enters beneath the cover.
  const t = still.matches ? 0 : clamp(scrollY / (opening.offsetHeight * .78));
  const fold = smooth(t);
  const mx = w / 2, my = h * .52;
  const top = cover.querySelector('h1').offsetHeight + (narrow.matches ? 73 : 92);
  const span = Math.max(30, my - top);
  const count = narrow.matches ? 15 : 27;
  const axis = narrow.matches ? 5 : mx;
  const center = mx + bend * w * .07 * (1 - fold);

  cover.querySelector('h1').style.opacity = cover.querySelector('a').style.opacity = 1 - smooth(t * 2);
  ctx.lineWidth = .95;
  for (let i = 0; i < count; i++) {
    const u = i * 2 / (count - 1) - 1;
    const x = mix(mx + (mx - 6) * u, center, fold);
    const y = span * (1 - fold);
    const opposite = mix(w - mx - (mx - 6) * u, center, fold);
    const pinch = (u * u * .45 + .45) * y;
    const twist = (1 - fold) * (u * .14 + bend * .05) * w;
    ctx.beginPath();
    ctx.moveTo(x, my - y);
    ctx.bezierCurveTo(x, my - pinch, center + twist, my, center, my);
    ctx.bezierCurveTo(center - twist, my, opposite, my + pinch,
                      opposite, my + y);
    ctx.stroke();
    ctx.beginPath();
    dot(ctx, x, my - y, 3);
    dot(ctx, opposite, my + y, 3);
    ctx.fill();
  }
  const length = smooth((t - .2) / .38);
  ctx.beginPath();
  ctx.moveTo(center, my);
  const end = mix(my, h, length);
  ctx.bezierCurveTo(center, mix(my, end, .65), axis, mix(my, end, .35), mix(center, axis, length), end);
  ctx.stroke();
  ctx.beginPath();
  dot(ctx, center, my, 4);
  ctx.fill();
}

// A single person stays at the center of the first hundred. Pull back
// through successive groups of 100, without changing the unit of measure.
const talent = document.querySelector('#talent');
const scaleCanvas = talent.querySelector('canvas');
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

function drawTalent() {
  const bounds = talent.getBoundingClientRect();
  if (bounds.top > innerHeight || bounds.bottom <= 0) return;
  // Work in device pixels so each hundred has identical coverage, including
  // on high-density screens and at fractional browser zoom levels.
  const rect = scaleCanvas.getBoundingClientRect();
  const scale = devicePixelRatio;
  const w = Math.round(rect.right * scale) - Math.round(rect.left * scale);
  const h = Math.round(rect.bottom * scale) - Math.round(rect.top * scale);
  if (!w || !h) return;
  if (!field || field.w !== w || field.h !== h) {
    scaleCanvas.width = w;
    scaleCanvas.height = h;
    field = layout(w, h);
  }

  const travel = bounds.height - talent.firstElementChild.offsetHeight;
  const progress = still.matches || travel <= 0 ? 1 : clamp(-bounds.top / travel);
  const stage = clamp(progress / .93) * (milestones.length - 1);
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

function drawShare(canvas, progress) {
  const {ctx, w, h} = surface(canvas);
  const unit = Math.min(w, h) / 10;
  ctx.beginPath();
  for (let i = 0; i < 100; i++) {
    const col = i % 10, row = Math.floor(i / 10);
    const arrive = smooth((progress - .018 * col - .015 * row) / .67);
    const x = w / 2 + (col - 4.5) * unit;
    const y = h / 2 + (row - 4.5) * unit;
    dot(ctx, mix(0, x, arrive), mix(h / 2, y, arrive), .31 * unit * arrive);
  }
  ctx.strokeStyle = '#aaa';
  ctx.stroke();
  ctx.beginPath();
  dot(ctx, mix(0, unit / 2, smooth(progress / .67)), mix(h / 2, unit / 2, smooth(progress / .67)), .33 * unit);
  ctx.fill();
}

function drawGraph(progress) {
  if (!graph) return;
  const {ctx, w, h} = surface(network);
  const xy = graph.nodes.map(([x, y], i) => {
    const k = smooth((progress - (i % 11) / 54) / .8);
    return [mix(.5, x, k) * w, mix(.5, .5 + (y - .5) * 1.8, k) * h];
  });
  const near = new Set([focus]);
  ctx.strokeStyle = focus < 0 ? '#999' : '#ddd';
  ctx.lineWidth = .7;
  ctx.beginPath();
  for (const [a, b] of graph.edges) {
    ctx.moveTo(...xy[a]);
    ctx.lineTo(...xy[b]);
    if (a === focus) near.add(b);
    if (b === focus) near.add(a);
  }
  ctx.stroke();
  ctx.beginPath();
  for (const [x, y] of xy) dot(ctx, x, y, Math.max(1.25, w * .0034));
  ctx.fillStyle = focus < 0 ? '#111' : '#aaa';
  ctx.fill();
  if (focus >= 0) {
    ctx.fillStyle = ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const i of near) {
      ctx.moveTo(...xy[focus]);
      ctx.lineTo(...xy[i]);
    }
    ctx.stroke();
    ctx.beginPath();
    for (const i of near) dot(ctx, ...xy[i], i === focus ? 5 : 3);
    ctx.fill();
  }
}

function highlight(event) {
  if (!graph) return;
  const {clientWidth, clientHeight} = network;
  const {offsetX, offsetY} = event;
  let closest = -1, distance = 15;
  if (event.type !== 'pointerleave') {
    graph.nodes.forEach(([x, y], i) => {
      const d = Math.hypot(offsetX - x * clientWidth,
        offsetY - (.5 + (y - .5) * 1.8) * clientHeight);
      if (d < distance) { closest = i; distance = d; }
    });
  }
  if (focus === closest) return;
  focus = closest;
  label.textContent = focus < 0 ? caption : graph.nodes[focus][2];
  requestDraw();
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

const tables = chapters.slice(3).map(section => [...section.querySelectorAll('td')].map(cell => ({
  cell, fraction: parseInt(cell.textContent, 10) / 100
})));

function render() {
  frame = 0;
  bend = still.matches ? 0 : mix(bend, pointer, .14);
  if (!still.matches && Math.abs(bend - pointer) > .001) requestDraw();
  drawCover();
  drawTalent();
  chapters.forEach((section, i) => {
    const bounds = section.getBoundingClientRect();
    if (bounds.top > innerHeight || bounds.bottom < 0) return;
    const canvas = section.querySelector('canvas');
    const element = canvas || section.querySelector('table');
    const rect = element.getBoundingClientRect();
    const progress = still.matches ? 1 : clamp((innerHeight - rect.top) / Math.min(innerHeight * .42, rect.height * .85));
    if (i === 0) drawShare(canvas, progress);
    else if (i === 1) drawGraph(progress);
    else if (i === 2) drawCollaborators(progress);
    else tables[i - 3].forEach(({cell, fraction}, row) => {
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
window.addEventListener('pointermove', event => {
  if (scrollY > innerHeight || still.matches || event.pointerType !== 'mouse') return;
  pointer = event.clientX / innerWidth * 2 - 1;
  requestDraw();
});
network.addEventListener('pointermove', highlight);
network.addEventListener('pointerleave', highlight);
still.addEventListener('change', requestDraw);
document.fonts.ready.then(requestDraw);
fetch('network.json').then(r => r.json()).then(data => {
  graph = data;
  requestDraw();
}).catch(() => network.parentElement.hidden = true);
requestDraw();
