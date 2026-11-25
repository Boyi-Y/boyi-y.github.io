// popup-book.js
// A carousel pop-up book written for this portfolio (idea inspired by "unfold" by Dksie09;
// no code from it is used). Every page is hinged on one vertical spine. Two neighbouring
// pages are the walls of a scene, and opened fully the pages close into a ring of 360 degrees,
// so the book turns round forever. Each floor is a square creased on its diagonal, so it lies
// flat when its walls are at 90 degrees and rises like a tent as they close.
import * as THREE from 'three';

const RIGHT = Math.PI / 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const dir = (a) => new THREE.Vector3(Math.cos(a), 0, Math.sin(a));

/**
 * Angle of every page for openness 0..1. The book is a full ring: when open, the n scenes share
 * 360 degrees equally (four scenes -> a right angle each, so every floor lies flat), and the last
 * page meets the first. Turning a page never changes these angles; the camera walks round instead.
 */
export function fanAngles(n, open) {
  return Array.from({ length: n + 1 }, (_, k) => k * (2 * Math.PI / n) * open);
}

/** Tip of the creased floor between walls at angles a < b (page width 1). */
export function floorTip(a, b) {
  const th = Math.min(b - a, RIGHT);
  const out = 1 / Math.cos(th / 2);            // the far corner keeps its distance from both walls
  const up = Math.sqrt(Math.max(0, 2 - out * out)); // and the crease keeps its length, sqrt(2)
  return dir((a + b) / 2).multiplyScalar(out).setY(up);
}

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Scenes away from the front read as pencil sketches; the one in front is in full colour.
const FRAG = /* glsl */`
  uniform sampler2D map; uniform float reveal; uniform float shade; uniform float seed; uniform float cutout;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a < (cutout > 0.5 ? 0.04 : 0.5)) discard;
    float g = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    vec3 sketch = mix(vec3(0.976, 0.957, 0.918), vec3(0.33, 0.27, 0.22), smoothstep(0.9, 0.3, g));
    vec3 col = mix(sketch, c.rgb, reveal);
    col *= shade * (0.975 + 0.025 * hash(floor(vUv * 700.0)));
    gl_FragColor = vec4(col, cutout > 0.5 ? c.a : 1.0);
  }`;

function paper(tex, seed, both, cutout) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, reveal: { value: 0 }, shade: { value: 1 }, seed: { value: seed }, cutout: { value: cutout ? 1 : 0 } },
    vertexShader: VERT, fragmentShader: FRAG, side: both ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!cutout,
  });
}
function texture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * scenes: [{ title, build: async () => ({ left, right, floor, cards: [{ canvas, at: [s, t], size }] }) }]
 *   left / right / floor are square canvases. Left wall: its corner is the right edge.
 *   Right wall: its corner is the left edge. Floor: the corner is top-left, the right wall runs
 *   along the top edge, the left wall down the left edge; the crease is the top-left to
 *   bottom-right diagonal. Cards stand on their bottom edge; at = [along right wall, along left wall].
 */
export async function createBook(el, scenes, opts = {}) {
  const n = scenes.length;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  // The cover needs no downloads, so the book renders at once. Every wall and floor starts as plain
  // paper and its picture is swapped in when it arrives: scene 0 first, then the rest one by one.
  const PAPER = document.createElement('canvas'); PAPER.width = PAPER.height = 4;
  { const x = PAPER.getContext('2d'); x.fillStyle = '#f4ecdd'; x.fillRect(0, 0, 4, 4); }
  // A texture keeps the size of its first upload, so a picture that arrives later gets a new texture,
  // and every material that showed the paper placeholder is pointed at it.
  const slot = () => ({ t: texture(PAPER), mats: [] });
  const tex = scenes.map(() => ({ left: slot(), right: slot(), floor: slot() }));
  const use = (sl, ...args) => { const m = paper(sl.t, ...args); sl.mats.push(m); return m; };
  const loaded = scenes.map(() => false);
  el.appendChild(renderer.domElement);

  const plane = new THREE.PlaneGeometry(1, 1);
  const coverTex = texture(opts.cover);
  const pages = [];
  for (let k = 0; k <= n; k++) {
    const g = new THREE.Group(); scene.add(g);
    const a = new THREE.Mesh(plane, k < n ? use(tex[k].right, k * 7 + 1) : paper(coverTex, k * 7 + 1));
    a.position.set(0.5, 0.5, 0.0025); g.add(a);
    // page 0's back is the left wall of the last scene, so the ring closes; page n is the front page while folded
    const b = new THREE.Mesh(plane, use(tex[(k + n - 1) % n].left, k * 7 + 2));
    b.rotation.y = Math.PI; b.position.set(0.5, 0.5, -0.0025); g.add(b);
    pages.push({ g, a: a.material, b: b.material });
  }

  const floors = scenes.map((s, i) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]), 2));
    const mat = use(tex[i].floor, 50 + i, true);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
    return { geo, mat };
  });

  function makeCard(c, i, j) {
    const asp = c.canvas.width / c.canvas.height;
    const geo = new THREE.PlaneGeometry(c.size * asp, c.size); geo.translate(0, c.size / 2, 0);
    const mat = paper(texture(c.canvas), 90 + i * 5 + j, true, true);
    const tilt = new THREE.Group(); tilt.add(new THREE.Mesh(geo, mat));
    const base = new THREE.Group(); base.add(tilt); scene.add(base);
    return { base, tilt, mat, at: c.at, lift: c.lift || 0 };
  }
  const cards = scenes.map(() => []);
  function fill(i, s) {
    const t = tex[i];
    [['left', s.left], ['right', s.right], ['floor', s.floor]].forEach(([k, c]) => {
      const sl = t[k], old = sl.t; sl.t = texture(c);
      sl.mats.forEach((m) => { m.uniforms.map.value = sl.t; });
      old.dispose();
    });
    s.cards.forEach((c, j) => cards[i].push(makeCard(c, i, j)));
    loaded[i] = true;
  }
  let firstReady;
  const first = new Promise((ok) => { firstReady = ok; });
  (async () => {
    for (let i = 0; i < n; i++) {
      try { fill(i, await scenes[i].build()); } catch (e) { console.warn('Pop-up book: scene ' + i + ' did not load', e); }
      if (i === 0) firstReady();
    }
  })();

  const LIGHT = new THREE.Vector3(-0.45, 0, 0.9).normalize();
  const held = opts.hold && !reduce;
  const st = { f: 0, fT: 0, open: held ? 0 : reduce ? 1 : 0.22, openT: held ? 0 : 1, dist: 4, pop: reduce ? 1 : 0 };
  const STEP = 2 * Math.PI / n;
  const ring = (d) => Math.abs((((d % n) + n + n / 2) % n) - n / 2); // distance round the ring
  const focus = (i) => ease(1 - ring(i - st.f));
  const O = new THREE.Vector3();

  // Height of the creased floor (triangles O-A-C and O-C-B, C raised) above the point p on the ground.
  function tentHeight(p, A, B, C) {
    const solve = (U, V) => { // p = u U + v V in the ground plane
      const det = U.x * V.z - U.z * V.x; if (Math.abs(det) < 1e-9) return null;
      return [(p.x * V.z - p.z * V.x) / det, (U.x * p.z - U.z * p.x) / det];
    };
    let k = solve(A, C); if (k && k[0] >= -1e-6 && k[1] >= -1e-6) return k[1] * C.y;
    k = solve(C, B); if (k && k[0] >= -1e-6 && k[1] >= -1e-6) return k[0] * C.y;
    return 0;
  }

  function layout() {
    const phi = fanAngles(n, st.open);
    for (let k = 0; k <= n; k++) {
      const p = pages[k];
      p.g.rotation.y = -phi[k];
      p.g.position.z = (k - n) * 0.012 * (1 - ease(st.open * 3)); // folded sheets sit a hair apart, front page on top
      p.g.visible = k < n || st.open < 0.995; // once the ring closes, the last page lies exactly on the first
      const nrm = new THREE.Vector3(-Math.sin(phi[k]), 0, Math.cos(phi[k]));
      const sh = 0.78 + 0.22 * Math.abs(nrm.dot(LIGHT));
      const ra = k < n ? focus(k) : 1, rb = focus((k + n - 1) % n);
      p.a.uniforms.reveal.value = ra; p.a.uniforms.shade.value = sh + (1 - sh) * ra;
      p.b.uniforms.reveal.value = rb; p.b.uniforms.shade.value = sh + (1 - sh) * rb;
    }
    for (let i = 0; i < n; i++) {
      const A = dir(phi[i]), B = dir(phi[i + 1]), C = floorTip(phi[i], phi[i + 1]);
      const pos = floors[i].geo.attributes.position;
      [O, A, C, O, C, B].forEach((v, k) => pos.setXYZ(k, v.x, v.y + 0.0015, v.z));
      pos.needsUpdate = true;
      const r = focus(i);
      floors[i].mat.uniforms.reveal.value = r;
      floors[i].mat.uniforms.shade.value = 0.9 + 0.1 * r;
      // Cards fold up off the floor the same way every time: on the first opening they wait (st.pop)
      // until the walls are nearly square, and until the floor lies flat they stand on its surface.
      const stand = ease(st.pop) * ease(r * 1.4);
      const beta = (phi[i] + phi[i + 1]) / 2;
      cards[i].forEach((c) => {
        c.base.visible = stand > 0.002;
        c.base.position.copy(A).multiplyScalar(c.at[0]).addScaledVector(B, c.at[1]);
        c.base.position.y = 0.003 + tentHeight(c.base.position, A, B, C) + c.lift * stand;
        c.base.rotation.y = Math.PI / 2 - beta;
        c.tilt.rotation.x = -(1 - stand) * RIGHT;
        c.mat.uniforms.reveal.value = r;
      });
    }
    // folded: a three-quarter view of the front page; open: stand in front of scene f, any number of turns round
    const w = ease((st.open - 0.04) / 0.5);
    const closedAt = RIGHT - 0.42;
    const u = dir(closedAt + ((st.f + 0.5) * STEP - closedAt) * w);
    const target = u.clone().multiplyScalar(0.55).setY(0.36).lerp(new THREE.Vector3(0.5, 0.5, 0), 1 - w);
    const pitch = 0.2 + 0.14 * w;
    camera.position.copy(target).addScaledVector(u, Math.cos(pitch) * st.dist);
    camera.position.y = target.y + Math.sin(pitch) * st.dist;
    camera.lookAt(target);
  }

  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    st.dist = 3.05 * Math.max(1, (opts.fit || 1.25) / camera.aspect);
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(el);

  // Where the front-right edge of the room in front lands on screen, so a caption can be written along it.
  // Sets --edge-x/--edge-y (px, just outside the edge's midpoint) and --edge-a (deg) on the container.
  const P = new THREE.Vector3();
  const toPx = (v) => { P.copy(v).project(camera); return [(P.x + 1) / 2 * el.clientWidth, (1 - P.y) / 2 * el.clientHeight]; };
  function edgeMark() {
    const i = ((Math.round(st.f) % n) + n) % n;
    const phi = fanAngles(n, st.open);
    const O2 = toPx(new THREE.Vector3()), A2 = toPx(dir(phi[i])), B2 = toPx(dir(phi[i + 1])), C2 = toPx(floorTip(phi[i], phi[i + 1]));
    const far = A2[0] > B2[0] ? A2 : B2;                       // the wall end on the right
    let [x0, y0] = C2, [x1, y1] = far;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    let nx = -(y1 - y0), ny = x1 - x0; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
    const cx = (O2[0] + A2[0] + B2[0] + C2[0]) / 4, cy = (O2[1] + A2[1] + B2[1] + C2[1]) / 4;
    if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; } // point away from the room
    const off = opts.edgeOffset ?? 16;
    let ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
    if (ang > 90) ang -= 180; if (ang < -90) ang += 180;        // keep the writing left to right
    (opts.edgeTarget || el).style.setProperty('--edge-x', (mx + nx * off).toFixed(1) + 'px');
    (opts.edgeTarget || el).style.setProperty('--edge-y', (my + ny * off).toFixed(1) + 'px');
    (opts.edgeTarget || el).style.setProperty('--edge-a', ang.toFixed(2) + 'deg');
  }

  let last = performance.now(), running = true, drawn = false;
  // While folded, the cover drifts up and down (opts.float px, one rise every opts.floatPeriod s);
  // the drift fades out as the book opens. --lift on the container lets CSS move the shadow with it.
  const FLOAT = reduce ? 0 : (opts.float || 0), FLOAT_T = opts.floatPeriod || 1.8, born = performance.now();
  let lift = -1;
  function float(now) {
    const k = 1 - Math.min(1, st.open * 1.6);
    const y = FLOAT * k * k * (0.5 - 0.5 * Math.cos((now - born) / 1000 * 2 * Math.PI / FLOAT_T));
    if (Math.abs(y - lift) < 0.05) return;
    lift = y;
    renderer.domElement.style.transform = y > 0.05 ? 'translateY(' + (-y).toFixed(2) + 'px)' : '';
    el.style.setProperty('--lift', y.toFixed(2));
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    st.f += (st.fT - st.f) * (reduce ? 1 : 1 - Math.exp(-dt * 4.5));
    st.open += (st.openT - st.open) * (reduce ? 1 : 1 - Math.exp(-dt * 2.4));
    if (FLOAT) float(now);
    if (st.pop < 1 && st.open > 0.95) st.pop = Math.min(1, st.pop + dt / 0.75);
    layout(); renderer.render(scene, camera);
    if (!drawn) { drawn = true; el.classList.add('live'); }
    if (st.open > 0.9) edgeMark();
    if (running) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  // Off screen (or in a hidden tab) the frames stop, so the autoplay stops too: otherwise it keeps
  // queuing turns, and on return the book would spin through all of them to catch up.
  function wake() {
    st.f = st.fT - clamp(st.fT - st.f, -1, 1); // never more than one turn behind
    last = performance.now(); requestAnimationFrame(tick);
  }
  let inView = true;
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    const was = running; running = inView && !document.hidden;
    if (running && !was) wake();
    running ? resumeAuto() : pauseAuto();
  }).observe(el);
  document.addEventListener('visibilitychange', () => {
    const was = running; running = inView && !document.hidden;
    if (running && !was) wake();
    running ? resumeAuto() : pauseAuto();
  });

  // controls
  let pos = 0; // counts every turn, so the book can go round in either direction forever
  const listeners = [];
  const index = () => ((pos % n) + n) % n;
  function go(p, fromUser) {
    pos = p; st.fT = pos;
    if (fromUser) stopAuto();
    listeners.forEach((fn) => fn(index()));
  }
  let auto = null, autoOn = false; // autoOn: should advance by itself (off once the visitor takes over)
  function pauseAuto() { if (auto) { clearInterval(auto); auto = null; } }
  function resumeAuto() { if (autoOn && !auto && running) auto = setInterval(() => { if (loaded[(((pos + 1) % n) + n) % n]) go(pos + 1); }, opts.autoplay); }
  function stopAuto() { autoOn = false; pauseAuto(); }
  function startAuto() { if (!reduce && opts.autoplay) { autoOn = true; resumeAuto(); } }
  function openBook() { if (st.openT >= 1) return; if (!loaded[0]) { first.then(openBook); return; } st.openT = 1; startAuto(); if (opts.onOpen) opts.onOpen(); }
  if (!opts.hold) startAuto();

  const cv = renderer.domElement;
  cv.style.touchAction = 'pan-y';
  cv.style.cursor = 'grab';
  let drag = null;
  cv.addEventListener('pointerdown', (e) => { if (st.openT < 0.5) { openBook(); return; } drag = { x: e.clientX, f: st.fT }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; stopAuto(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    st.fT = drag.f + (e.clientX - drag.x) / (el.clientWidth * 0.5);
  });
  const end = () => { if (!drag) return; drag = null; cv.style.cursor = 'grab'; go(Math.round(st.fT), true); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && st.openT < 0.5) { openBook(); e.preventDefault(); return; }
    if (e.key === 'ArrowRight') { go(pos + 1, true); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(pos - 1, true); e.preventDefault(); }
  });

  return {
    open: () => openBook(),
    go: (i) => go(pos + ((((i - index()) % n) + n + n / 2) % n) - n / 2, true), // shortest way round
    next: () => go(pos + 1, true), prev: () => go(pos - 1, true),
    onChange: (fn) => listeners.push(fn), get index() { return index(); }, count: n,
  };
}
