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

// One field of 500 dots stands for 50,000 people. The second uses
// a denominator of 100 to show India's share of global output.
function drawField(canvas, progress, share) {
  const {ctx, w, h} = surface(canvas);
  const cols = share ? 10 : 25;
  const rows = share ? 10 : 20;
  const unit = Math.min(w / cols, h / rows);
  ctx.beginPath();
  for (let i = 0; i < rows * cols; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    const arrive = smooth((progress - .18 * col / cols - .15 * row / rows) / .67);
    const x = w / 2 + (col - (cols - 1) / 2) * unit;
    const y = h / 2 + (row - (rows - 1) / 2) * unit;
    const r = share ? .31 : .225;
    dot(ctx, mix(0, x, arrive), mix(h / 2, y, arrive), r * unit * arrive);
  }
  if (share) {
    ctx.strokeStyle = '#aaa';
    ctx.stroke();
    ctx.beginPath();
    dot(ctx, mix(0, unit / 2, smooth(progress / .67)), mix(h / 2, unit / 2, smooth(progress / .67)), .33 * unit);
  }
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

const tables = chapters.slice(4).map(section => [...section.querySelectorAll('td')].map(cell => ({
  cell, fraction: parseInt(cell.textContent, 10) / 100
})));

function render() {
  frame = 0;
  bend = still.matches ? 0 : mix(bend, pointer, .14);
  if (!still.matches && Math.abs(bend - pointer) > .001) requestDraw();
  drawCover();
  const box = story.getBoundingClientRect();
  const read = still.matches ? 1 : clamp((innerHeight * .65 - box.top) / box.height);
  story.style.setProperty('--read', read * 100 + '%');
  chapters.forEach((section, i) => {
    const bounds = section.getBoundingClientRect();
    if (bounds.top > innerHeight || bounds.bottom < 0) return;
    const canvas = section.querySelector('canvas');
    const element = canvas || section.querySelector('table');
    const rect = element.getBoundingClientRect();
    const progress = still.matches ? 1 : clamp((innerHeight - rect.top) / Math.min(innerHeight * .42, rect.height * .85));
    if (i < 2) drawField(canvas, progress, i === 1);
    else if (i === 2) drawGraph(progress);
    else if (i === 3) drawCollaborators(progress);
    else tables[i - 4].forEach(({cell, fraction}, row) => {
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
