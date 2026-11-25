// book-scenes.js — the four scenes of the hero pop-up book.
// Everything here is a PLACEHOLDER drawn in code, in a pencil-and-cut-paper style, so the
// folding can be judged before the real illustrations exist. Swap any surface for an image
// with fromImage(src) (walls and floor) or cutout(src) (cards) once Boyi's art is ready.

const INK = '#4a3b30';
const FONT = '"Patrick Hand", "Comic Sans MS", cursive';

function rng(seed) { let s = (seed * 9301 + 49297) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function sheet(size, seed, clear) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  if (!clear) { x.fillStyle = '#fbf6ec'; x.fillRect(0, 0, size, size); }
  return { c, p: new Pen(x, size, seed) };
}

class Pen {
  constructor(x, s, seed) { this.x = x; this.s = s; this.r = rng(seed); }
  n(a) { return (this.r() - 0.5) * a; }
  path(pts, close, jit) {
    const { x, s } = this;
    const q = pts.map(([a, b]) => [(a + this.n(jit)) * s, (b + this.n(jit)) * s]);
    x.beginPath(); x.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length; i++) x.lineTo(q[i][0], q[i][1]);
    if (close) x.closePath();
  }
  stroke(pts, { w = 2.6, col = INK, close = false, jit = 0.004 } = {}) {
    const { x, s } = this;
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col;
    for (let pass = 0; pass < 2; pass++) {
      x.globalAlpha = pass ? 0.45 : 0.85; x.lineWidth = (pass ? 1.4 : w) * s / 1024;
      this.path(wobble(pts, close), close, jit);
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  fill(pts, col, alpha = 0.9) {
    const { x } = this;
    x.fillStyle = col; x.globalAlpha = alpha;
    this.path(wobble(pts, true), true, 0.003); x.fill();
    x.globalAlpha = alpha * 0.35; this.path(wobble(pts, true), true, 0.012); x.fill();
    x.globalAlpha = 1;
  }
  shape(pts, col, o) { if (col) this.fill(pts, col); this.stroke(pts, { close: true, ...o }); }
  line(a, b, c, d, o) { this.stroke([[a, b], [c, d]], o); }
  text(t, cx, cy, px, col = INK) {
    const { x, s } = this; x.fillStyle = col; x.font = `${px * s / 1024}px ${FONT}`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx * s, cy * s);
  }
  grad(top, bottom) {
    const { x, s } = this; const g = x.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, s, s);
  }
  grain(alpha = 0.05) {
    const { x, s } = this; x.fillStyle = INK;
    for (let i = 0; i < 2200; i++) { x.globalAlpha = alpha * this.r(); x.fillRect(this.r() * s, this.r() * s, 1.4, 1.4); }
    x.globalAlpha = 1;
  }
  hatch(x0, y0, x1, y1, gap = 0.03, col = INK) {
    for (let t = x0 - (y1 - y0); t < x1; t += gap) this.stroke([[Math.max(x0, t), y0 + Math.max(0, x0 - t)], [Math.min(x1, t + (y1 - y0)), Math.min(y1, y0 + (x1 - t))]], { w: 1.2, col });
  }
}
// break straight edges into short wobbly segments
function wobble(pts, close) {
  const out = [];
  const list = close ? [...pts, pts[0]] : pts;
  for (let i = 0; i < list.length - 1; i++) {
    const [a, b] = list[i], [c, d] = list[i + 1];
    const k = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 0.06));
    for (let j = 0; j < k; j++) out.push([a + (c - a) * j / k, b + (d - b) * j / k]);
  }
  if (!close) out.push(list[list.length - 1]);
  return out;
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ring = (cx, cy, rx, ry = rx, k = 22) => Array.from({ length: k }, (_, i) => [cx + Math.cos(i / k * 6.283) * rx, cy + Math.sin(i / k * 6.283) * ry]);

// ---------- shared pieces ----------
function wall(p, col) { p.x.fillStyle = col; p.x.fillRect(0, 0, p.s, p.s); p.grain(); }
function baseboard(p, col = '#e9dcc6') { p.shape(rect(-0.01, 0.92, 1.01, 1.01), col); }
function cloud(p, cx, cy, w) { p.fill(ring(cx, cy - w * 0.08, w * 0.62, w * 0.24), '#ffffff', 0.95); [[-0.3, 0], [0, -0.12], [0.3, 0]].forEach(([a, b]) => p.shape(ring(cx + a * w, cy + b * w, w * 0.26, w * 0.18), '#ffffff', { w: 2 })); }
function plane(p, cx, cy, w) { p.shape([[cx - w, cy], [cx + w, cy - w * 0.12], [cx + w * 1.1, cy], [cx - w, cy + w * 0.12]], '#ffffff'); p.shape([[cx - w * 0.1, cy], [cx + w * 0.25, cy - w * 0.5], [cx + w * 0.35, cy - w * 0.45], [cx + w * 0.2, cy]], '#d8dde6'); p.line(cx - w * 1.6, cy + 0.01, cx - w * 1.1, cy + 0.005, { w: 1.4 }); }

/** A placeholder pop-up card: a cut-paper sticker with a label of what goes there. */
function card(seed, label, col, { person = false, h = 0.82 } = {}) {
  const { c, p } = sheet(512, seed, true);
  const top = 1 - h;
  const blob = [[0.1, top + 0.06], [0.5, top], [0.9, top + 0.06], [0.93, 0.99], [0.07, 0.99]];
  p.fill(blob.map(([a, b]) => [a + (a < 0.5 ? -0.03 : 0.03), b - 0.03]), '#ffffff', 1); // paper rim
  p.shape(blob, col);
  if (person) {
    const y = top + 0.22;
    p.shape(ring(0.5, y, 0.07), '#f4d9bf');
    p.shape([[0.38, y + 0.2], [0.5, y + 0.08], [0.62, y + 0.2], [0.6, y + 0.4], [0.4, y + 0.4]], '#f3d27a');
  }
  p.text('placeholder', 0.5, top + (person ? 0.56 : 0.24) + h * 0.05, 30, '#8a7a6b');
  const words = label.split(' '); const lines = ['']; words.forEach((w) => { if ((lines[lines.length - 1] + ' ' + w).length > 16) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); });
  lines.forEach((l, i) => p.text(l, 0.5, top + (person ? 0.66 : 0.36) + h * 0.05 + i * 0.085, 44));
  return c;
}

// ---------- scene 1: the office ----------
function officeRight() { const { c, p } = sheet(1024, 11); wall(p, '#f1e4cd');
  p.shape(rect(0.12, 0.40, 0.66, 0.425), '#c9a77f');
  [[0.15, 0.25, '#c96b4f'], [0.22, 0.29, '#7d93b8'], [0.28, 0.23, '#e3b35a'], [0.35, 0.31, '#8fa77a'], [0.44, 0.27, '#d48f7a']].forEach(([x0, y0, col], i) => p.shape(rect(x0, y0, x0 + 0.055, 0.4), col));
  p.shape(ring(0.8, 0.24, 0.075), '#ffffff'); p.line(0.8, 0.24, 0.8, 0.185); p.line(0.8, 0.24, 0.84, 0.25);
  p.shape(rect(0.62, 0.55, 0.9, 0.74), '#fff7e6'); p.text('to do', 0.76, 0.6, 34); p.line(0.66, 0.66, 0.86, 0.66, { w: 1.6 }); p.line(0.66, 0.7, 0.82, 0.7, { w: 1.6 });
  baseboard(p); p.hatch(0, 0, 0.05, 0.92, 0.025); return c; }
function officeLeft() { const { c, p } = sheet(1024, 12); wall(p, '#f1e4cd');
  p.shape(rect(0.14, 0.16, 0.74, 0.62), '#d9ecf4');
  p.stroke([[0.16, 0.6], [0.16, 0.48], [0.24, 0.48], [0.24, 0.4], [0.32, 0.4], [0.32, 0.52], [0.42, 0.52], [0.42, 0.34], [0.5, 0.34], [0.5, 0.5], [0.6, 0.5], [0.6, 0.44], [0.72, 0.44], [0.72, 0.6]], { w: 2 });
  p.line(0.44, 0.16, 0.44, 0.62); p.line(0.14, 0.39, 0.74, 0.39); p.shape(rect(0.11, 0.62, 0.77, 0.65), '#e9dcc6');
  baseboard(p); p.hatch(0.95, 0, 1, 0.92, 0.025); return c; }
function planks(seed, col, line = '#b99872') { const { c, p } = sheet(1024, seed); p.x.fillStyle = col; p.x.fillRect(0, 0, 1024, 1024); p.grain(0.06);
  for (let y = 0.125; y < 1; y += 0.125) p.line(0, y, 1, y, { w: 1.8, col: line });
  for (let y = 0; y < 1; y += 0.125) { const x = 0.15 + p.r() * 0.7; p.line(x, y, x, y + 0.125, { w: 1.4, col: line }); }
  return c; }

// ---------- scene 2: the living room ----------
function livingRight() { const { c, p } = sheet(1024, 21); wall(p, '#dfe7d3');
  p.shape(rect(0.16, 0.2, 0.42, 0.46), '#fff8ea'); p.stroke([[0.19, 0.42], [0.26, 0.3], [0.31, 0.37], [0.35, 0.29], [0.4, 0.42]], { w: 2 });
  p.shape(rect(0.5, 0.26, 0.68, 0.44), '#fff8ea'); p.shape(ring(0.59, 0.35, 0.045), '#f1b65a');
  p.shape(rect(0.74, 0.5, 0.9, 0.92), '#c9a77f'); p.shape(ring(0.82, 0.46, 0.06, 0.04), '#f4e3b8');
  baseboard(p, '#e6e3d2'); p.hatch(0, 0, 0.05, 0.92, 0.025); return c; }
function livingLeft() { const { c, p } = sheet(1024, 22); wall(p, '#dfe7d3');
  p.shape(rect(0.24, 0.14, 0.7, 0.66), '#dcedf6'); cloud(p, 0.4, 0.32, 0.16); p.line(0.47, 0.14, 0.47, 0.66);
  p.shape([[0.14, 0.1], [0.27, 0.1], [0.25, 0.72], [0.12, 0.74]], '#e9b7a6'); p.shape([[0.67, 0.1], [0.8, 0.1], [0.82, 0.74], [0.69, 0.72]], '#e9b7a6');
  p.line(0.1, 0.1, 0.84, 0.1, { w: 3 });
  baseboard(p, '#e6e3d2'); p.hatch(0.95, 0, 1, 0.92, 0.025); return c; }
function rugFloor() { const c = planks(23, '#e8d3b2'); const p = new Pen(c.getContext('2d'), 1024, 24);
  p.shape(ring(0.55, 0.55, 0.34), '#d98b6f'); p.stroke(ring(0.55, 0.55, 0.26), { close: true, w: 2 }); p.stroke(ring(0.55, 0.55, 0.16), { close: true, w: 2 }); return c; }

// ---------- scene 3: under the sea ----------
function sea(seed, mirror) { const { c, p } = sheet(1024, seed); p.grad('#cdeaf1', '#6fb4c9'); p.grain(0.04);
  for (let i = 0; i < 4; i++) { const x = 0.1 + i * 0.24 + p.n(0.05); p.fill([[x, 0], [x + 0.08, 0], [x + 0.2, 0.8], [x + 0.05, 0.8]], '#ffffff', 0.18); }
  for (let i = 0; i < 14; i++) { const x = p.r(), y = 0.1 + p.r() * 0.6; p.stroke(ring(x, y, 0.008 + p.r() * 0.012, undefined, 10), { close: true, w: 1.4, col: '#ffffff' }); }
  for (let i = 0; i < 5; i++) { const x = (mirror ? 0.1 : 0.2) + i * 0.17; const pts = []; for (let y = 1; y > 0.55 + p.r() * 0.15; y -= 0.05) pts.push([x + Math.sin(y * 18 + i) * 0.02, y]); p.stroke(pts, { w: 4, col: '#4f8f5e' }); }
  return c; }
function sand() { const { c, p } = sheet(1024, 33); p.x.fillStyle = '#efe1c0'; p.x.fillRect(0, 0, 1024, 1024); p.grain(0.1);
  [[0.78, 0.18, '#e88d7a'], [0.88, 0.32, '#f2b35b'], [0.18, 0.8, '#d97aa0'], [0.3, 0.9, '#e88d7a']].forEach(([x, y, col]) => p.shape(ring(x, y, 0.06, 0.04), col));
  for (let i = 0; i < 30; i++) p.shape(ring(p.r(), p.r(), 0.008), '#d8c49a', { w: 1 }); return c; }

// ---------- scene 4: in the sky ----------
function sky(seed, withPlane) { const { c, p } = sheet(1024, seed); p.grad('#b9dcf2', '#eef7fc'); p.grain(0.03);
  cloud(p, 0.3, 0.6, 0.2); cloud(p, 0.72, 0.4, 0.16); cloud(p, 0.55, 0.82, 0.24);
  if (withPlane) plane(p, 0.42, 0.2, 0.09); return c; }
function fields() { const { c, p } = sheet(1024, 43); const cols = ['#a9c48a', '#d9cf86', '#8fb07a', '#c7d79a', '#e2c98a', '#9cbd84'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.shape([[i / 4 + 0.01, j / 4 + 0.01], [(i + 1) / 4 - 0.01, j / 4 + 0.02], [(i + 1) / 4, (j + 1) / 4 - 0.01], [i / 4, (j + 1) / 4]], cols[(i * 3 + j) % cols.length], { w: 1.6 });
  p.stroke([[0, 0.62], [0.4, 0.58], [1, 0.7]], { w: 5, col: '#f6efe0' }); return c; }

function cover() { const { c, p } = sheet(1024, 5); p.x.fillStyle = '#e7d6bb'; p.x.fillRect(0, 0, 1024, 1024); p.grain(0.08); return c; }

// The front page of the folded paper: cream card, a wobbly indigo border, Boyi's name.
const INDIGO = '#283569';
export async function COVER() {
  try { await Promise.all([document.fonts.load('500 120px "Space Grotesk"'), document.fonts.load('400 40px "Space Grotesk"')]); } catch (e) {}
  const { c, p } = sheet(1024, 7);
  const x = p.x;
  x.fillStyle = '#fbf7ef'; x.fillRect(0, 0, 1024, 1024); p.grain(0.05);
  p.stroke(rect(0.06, 0.06, 0.94, 0.94), { close: true, col: INDIGO, w: 3 });
  p.stroke(rect(0.08, 0.08, 0.92, 0.92), { close: true, col: INDIGO, w: 1.4 });
  x.fillStyle = INDIGO; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.font = '500 118px "Space Grotesk", sans-serif'; x.fillText('Boyi', 0.15 * 1024, 0.43 * 1024);
  x.fillText('Yang', 0.15 * 1024, 0.56 * 1024);
  p.stroke([[0.15, 0.6], [0.52, 0.595]], { col: INDIGO, w: 3 });
  x.font = '400 38px "Space Grotesk", sans-serif'; x.fillStyle = '#5b6386';
  x.fillText('Work, music, sea and sky.', 0.15 * 1024, 0.69 * 1024);
  x.fillText('A pop-up in four scenes.', 0.15 * 1024, 0.74 * 1024);
  // small star and a dotted paper-plane path, echoing the sky wall
  const star = (cx, cy, r) => p.stroke(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }), { close: true, col: INDIGO, w: 2.2 });
  star(0.8, 0.2, 0.035);
  for (let i = 0; i < 9; i++) { const t = i / 8; x.fillStyle = INDIGO; x.globalAlpha = 0.7; x.beginPath(); x.arc((0.56 + t * 0.26) * 1024, (0.86 - Math.sin(t * 2.4) * 0.07) * 1024, 4, 0, 6.283); x.fill(); }
  x.globalAlpha = 1;
  p.stroke([[0.84, 0.77], [0.9, 0.75], [0.86, 0.8], [0.84, 0.77]], { close: true, col: INDIGO, w: 2.2 });
  return c;
}
export const PLACEHOLDER_SCENES = [
  { title: 'At my desk', build: async () => ({ left: officeLeft(), right: officeRight(), floor: planks(13, '#e6cfac'),
    cards: [{ canvas: card(101, 'Boyi at her laptop, thinking', '#f3dcae', { person: true }), at: [0.42, 0.42], size: 0.6 },
            { canvas: card(102, 'Desk plant', '#cfe0b8', { h: 0.6 }), at: [0.82, 0.22], size: 0.3 }] }) },
  { title: 'At home, with the violin', build: async () => ({ left: livingLeft(), right: livingRight(), floor: rugFloor(),
    cards: [{ canvas: card(201, 'Boyi playing the violin', '#e7a9a0', { person: true }), at: [0.38, 0.5], size: 0.6 },
            { canvas: card(202, 'Bengal cat, sitting', '#e6c08a', { h: 0.55 }), at: [0.78, 0.62], size: 0.3 }] }) },
  { title: 'Under the sea', build: async () => ({ left: sea(31, false), right: sea(32, true), floor: sand(),
    cards: [{ canvas: card(301, 'Boyi diving with a GoPro', '#9cc7e6', { person: true }), at: [0.45, 0.45], size: 0.6, lift: 0.12 },
            { canvas: card(302, 'Coral and fish', '#f0a48f', { h: 0.6 }), at: [0.2, 0.78], size: 0.32 }] }) },
  { title: 'In the sky', build: async () => ({ left: sky(41, true), right: sky(42, false), floor: fields(),
    cards: [{ canvas: card(401, 'Boyi skydiving, parachute open', '#f2b98a', { person: true, h: 0.95 }), at: [0.45, 0.45], size: 0.7, lift: 0.2 },
            { canvas: card(402, 'Cloud', '#ffffff', { h: 0.5 }), at: [0.82, 0.25], size: 0.3, lift: 0.3 }] }) },
];
export async function fontsReady() { try { await document.fonts.load(`40px ${FONT}`); } catch (e) {} }

// ---------- the real scenes (illustrations by Boyi, made with Jimeng) ----------
// phones get 640px textures; the book is never wider than the screen there
const ART = 'media/Home/book-art/' + (matchMedia('(max-width: 760px)').matches ? 'm/' : '');
function load(src) {
  return new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => fail(new Error('missing ' + src)); im.src = src; });
}
async function surface(src) {
  const im = await load(ART + src);
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  c.getContext('2d').drawImage(im, 0, 0); return c;
}
// cut-out cards: fully transparent pixels are set to white so the paper rim never picks up a dark fringe
async function cutout(src) {
  const c = await surface(src); const x = c.getContext('2d');
  const d = x.getImageData(0, 0, c.width, c.height); const a = d.data;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3] === 0) { a[i] = a[i + 1] = a[i + 2] = 255; }
  x.putImageData(d, 0, 0); return c;
}
function scene(key, title, card) {
  return { title, build: async () => {
    const [left, right, floor, person] = await Promise.all([surface(key + '-left.webp'), surface(key + '-right.webp'), surface(key + '-floor.webp'), cutout(key + '-person.webp')]);
    return { left, right, floor, cards: [{ canvas: person, ...card }] };
  } };
}
export const SCENES = [
  scene('work', 'Turn chaos into clarity', { at: [0.5, 0.5], size: 0.6 }),
  scene('art', 'Play to one cat', { at: [0.5, 0.48], size: 0.72 }),
  scene('dive', 'Connect with deep blue', { at: [0.48, 0.48], size: 0.44, lift: 0.26 }),
  scene('fly', 'Fall into open sky', { at: [0.5, 0.5], size: 0.74, lift: 0.14 }),
];
