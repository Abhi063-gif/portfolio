// three.js hero: chrome knot (the "o" in Portfolio) + wireframe orb that follows the cursor.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hero = document.querySelector('.hero');
const sculpture = document.getElementById('sculpture');

function webglOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

if (hero && webglOk()) {
  knot();
  orb();
}

/* ---------------- chrome knot ---------------- */
function knot() {
  const canvas = document.getElementById('knot');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  window.__hero3d = true; // tells main.js not to start the 2D fallback knot
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50); camera.position.set(0, 0, 6.3);

  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 });
  const lime = new THREE.MeshPhysicalMaterial({ color: 0xc4ff32, metalness: 0.2, roughness: 0.28, emissive: 0x5e8c00, emissiveIntensity: 0.55, clearcoat: 1 });

  const group = new THREE.Group(); scene.add(group);
  const outer = new THREE.Mesh(new THREE.TorusKnotGeometry(1.0, 0.4, 320, 72, 2, 3), chrome);
  group.add(outer);
  // lime core that shows through the knot's openings, like the reference
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 5), lime); core.position.set(-0.28, -0.3, 0.2);
  group.add(core);

  const key = new THREE.PointLight(0xc4ff32, 90, 0, 2); key.position.set(3, -2.5, 3.5); scene.add(key);
  const rim = new THREE.PointLight(0xffffff, 40, 0, 2); rim.position.set(-3, 3, 4); scene.add(rim);

  function size() {
    const w = canvas.clientWidth || 260, h = canvas.clientHeight || w;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  size(); new ResizeObserver(size).observe(canvas);

  let spin = 0.4, spinV = 0.4, tx = 0, ty = 0, visible = true, t0 = performance.now();
  sculpture?.addEventListener('pointerenter', () => { spinV = 2.6; });
  sculpture?.addEventListener('click', () => { spinV = 8; });
  hero.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ty = clamp((e.clientX - (r.left + r.width / 2)) / innerWidth, -.5, .5) * 0.9;
    tx = clamp((e.clientY - (r.top + r.height / 2)) / innerHeight, -.5, .5) * 0.9;
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  function frame(now) {
    const dt = Math.min((now - t0) / 1000, .05); t0 = now;
    if (visible) {
      spinV += (0.4 - spinV) * Math.min(1, dt * 1.6); spin += spinV * dt;
      group.rotation.y = spin; group.rotation.x += ((.45 + tx) - group.rotation.x) * .06; group.rotation.z += (ty - group.rotation.z) * .06;
      group.position.y = Math.sin(now * .0011) * .05;
      renderer.render(scene, camera);
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  if (reduce) { group.rotation.set(.45, .7, 0); renderer.render(scene, camera); } else requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { t0 = performance.now(); });
}

/* ---------------- wireframe orb ---------------- */
function orb() {
  const canvas = document.getElementById('orb'); if (!canvas) return;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -2000, 2000); // pixel space, y down

  const group = new THREE.Group(); scene.add(group);
  const RINGS = 44, SEG = 120;
  const rings = [];
  for (let i = 0; i <= RINGS; i++) {
    const v = (i / RINGS) * 2 - 1, r = Math.sqrt(Math.max(0, 1 - v * v));
    if (r < .03) continue;
    const base = new Float32Array(SEG * 3), pos = new Float32Array(SEG * 3);
    for (let k = 0; k < SEG; k++) { const a = (k / SEG) * Math.PI * 2; base.set([Math.cos(a) * r, v, Math.sin(a) * r], k * 3); }
    pos.set(base);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xc4ff32, transparent: true, opacity: .16 + (1 - Math.abs(v)) * .5, blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.LineLoop(g, m); group.add(line); rings.push({ line, base, pos, v });
  }
  // a few drifting motes around the orb
  const N = 70, pp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, rr = 1.05 + Math.random() * .5; pp.set([Math.cos(a) * rr, (Math.random() * 2 - 1) * 1.1, Math.sin(a) * rr], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  group.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd8ff6a, size: 2, sizeAttenuation: false, transparent: true, opacity: .7, depthWrite: false })));

  let W = 1, H = 1;
  function size() {
    W = hero.clientWidth; H = hero.clientHeight; renderer.setSize(W, H, false);
    camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = H; camera.updateProjectionMatrix();
  }
  size(); new ResizeObserver(size).observe(hero);

  const R = () => Math.min(W * .19, H * .42);
  const pos = { x: 0, y: 0, tx: 0, ty: 0 }; let pointer = null, last = { x: 0, y: 0 }, vx = 0, visible = true, t0 = performance.now(), init = false;
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); pointer = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  hero.addEventListener('pointerleave', () => { pointer = null; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  function frame(now) {
    const dt = Math.min((now - t0) / 1000, .05); t0 = now;
    if (visible) {
      const t = now * .001, idle = { x: W * (.22 + Math.sin(t * .25) * .03), y: H * (.98 + Math.cos(t * .21) * .02) };
      const goal = pointer || idle;
      if (!init) { pos.x = idle.x; pos.y = idle.y; init = true; }
      pos.x += (goal.x - pos.x) * Math.min(1, dt * 2.2); pos.y += (goal.y - pos.y) * Math.min(1, dt * 2.2);
      vx += ((pos.x - last.x) - vx) * .1; last.x = pos.x; last.y = pos.y;
      const rad = R();
      group.position.set(pos.x, pos.y, 0); group.scale.setScalar(rad);
      group.rotation.y = t * .22 + vx * .02; group.rotation.x = .38 + Math.sin(t * .3) * .08; group.rotation.z = -.25 + vx * .006;
      // gentle ripple through the rings
      for (const { line, base, pos: p, v } of rings) {
        for (let k = 0; k < SEG; k++) { const w = Math.sin(k * .21 + t * .9 + v * 5) * .018; p[k * 3] = base[k * 3] * (1 + w); p[k * 3 + 2] = base[k * 3 + 2] * (1 + w); p[k * 3 + 1] = base[k * 3 + 1] + Math.sin(k * .15 + t * .6) * .012; }
        line.geometry.attributes.position.needsUpdate = true;
      }
      renderer.render(scene, camera);
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  if (reduce) { group.position.set(W * .22, H * .98, 0); group.scale.setScalar(R()); group.rotation.set(.38, .6, -.25); renderer.render(scene, camera); } else requestAnimationFrame(frame);
}
