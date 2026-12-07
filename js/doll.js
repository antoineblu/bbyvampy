import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildStand, TOP } from './stand.js?v=10';

// Her face lies along model ±X; R_y(-90°) sends +X to +Z, so -π/2 faces her forward — flip sign if QA sees her back.
export const FACE_YAW = -Math.PI / 2;

const HERO_URLS = ['assets/models/doll-hq.glb', 'assets/models/full-body.glb'];
const FALLBACK_URL = 'assets/models/small-figure-1.glb';

function newLoader() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}
function load(loader, url) {
  return loader.loadAsync(url).then((gltf) => gltf.scene);
}
// Scale to targetHeight, recenter XZ, rest min-Y on ground (y=0).
function normalize(obj, targetHeight) {
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  obj.scale.multiplyScalar(targetHeight / (size.y || 1));
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box.min.y;
  return obj;
}
function prepModel(obj, targetHeight, maxAniso, yaw = 0) {
  obj.rotation.y = yaw; // rotate first so the recentering sees the final pose
  normalize(obj, targetHeight);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.map) continue;
      m.map.colorSpace = THREE.SRGBColorSpace;
      m.map.anisotropy = maxAniso;
      // Tripo bakes the shading into the colour map. Its normal and metal maps only add
      // lumpy noise, so render it like a painted figure: matte, partly self-lit.
      m.normalMap = null; m.metalnessMap = null; m.roughnessMap = null;
      m.metalness = 0; m.roughness = 0.9;
      m.emissiveMap = m.map; m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = 0.42;
      m.needsUpdate = true;
    }
  });
  return obj;
}
function baseRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;
  return renderer;
}
function addEnv(scene, renderer, intensity = 0.55) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = intensity;
  pmrem.dispose();
}
function softLight(scene, shadows = false) {
  scene.add(new THREE.HemisphereLight(0xffe3ee, 0x9a7f8f, 0.55));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.0);
  key.position.set(-3, 3, 5);
  if (shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 15 });
    key.shadow.bias = -0.0005;
  }
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff9ec4, 1.2);
  rim.position.set(2.5, 2.5, -3.5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff7f0, 1.0);
  fill.position.set(1.5, 0.4, 5);
  scene.add(fill);
}
let _starTex = null;
function starSprite() {
  if (_starTex) return _starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,220,240,0.9)'], [1, 'rgba(255,180,220,0)']]) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _starTex = new THREE.CanvasTexture(c);
  return _starTex;
}
// Drifting sparkle points around the origin; burst() flings them outward.
function makeSparkles(scene, count, spread, size = 0.09) {
  const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 1] = Math.random() * spread * 0.9 + 0.1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    seed[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    map: starSprite(), size, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffcfe8,
  }));
  scene.add(points);
  let energy = 0;
  return {
    points,
    burst(v = 1) {
      energy = Math.min(energy + v, 2.5);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random();
        vel[i * 3] = Math.cos(a) * sp * v;
        vel[i * 3 + 1] = (0.8 + Math.random() * 1.4) * v;
        vel[i * 3 + 2] = Math.sin(a) * sp * v;
      }
    },
    tick(t, dt) {
      energy *= 1 - Math.min(dt * 1.6, 0.9);
      const p = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        if (energy > 0.02) {
          p[i * 3] += vel[i * 3] * dt; p[i * 3 + 1] += vel[i * 3 + 1] * dt; p[i * 3 + 2] += vel[i * 3 + 2] * dt;
          vel[i * 3 + 1] -= dt * 1.2;
        } else {
          p[i * 3 + 1] += Math.sin(t * 0.8 + seed[i]) * dt * 0.08;
          p[i * 3] += Math.cos(t * 0.5 + seed[i]) * dt * 0.05;
          if (p[i * 3 + 1] < 0.05) p[i * 3 + 1] = spread * 0.9;
          if (p[i * 3 + 1] > spread) p[i * 3 + 1] = 0.1;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
function hideLoading() {
  const el = document.getElementById('loading');
  if (el) el.style.display = 'none';
}
function showFallback() {
  const el = document.getElementById('webgl-fallback');
  if (el) el.removeAttribute('hidden');
}
function fitCanvas(renderer, camera) {
  const w = renderer.domElement.clientWidth || 1, h = renderer.domElement.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const DOLL_H = 2.0;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const REST_YAW = 0.32; // a gentle three-quarter turn, like a figure on a shelf

// Centre of the soles (x, z) and the back of the skirt (z), in the model's parent space.
function measure(model) {
  model.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let fx0 = Infinity, fx1 = -Infinity, fz0 = Infinity, fz1 = -Infinity, back = Infinity;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.y < DOLL_H * 0.035) {
        fx0 = Math.min(fx0, v.x); fx1 = Math.max(fx1, v.x);
        fz0 = Math.min(fz0, v.z); fz1 = Math.max(fz1, v.z);
      } else if (v.y > DOLL_H * 0.55 && v.y < DOLL_H * 0.6) back = Math.min(back, v.z);
    }
  });
  return { x: (fx0 + fx1) / 2, z: (fz0 + fz1) / 2, back };
}

// A clear pink support rod from the stand up behind her skirt, like real figures have.
function supportRod(x, z, h) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffb3c7, roughness: 0.08, transmission: 0.5, thickness: 0.03, ior: 1.49,
    clearcoat: 1, transparent: true, opacity: 0.85,
  });
  const g = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h, 20), mat);
  rod.position.set(x, h / 2, z);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24), mat);
  cup.position.set(x, 0.01, z);
  g.add(rod, cup);
  return g;
}

// Hero: the figure on her stand, framed in the space left of the profile card. On desktop the
// canvas is fixed, and scrolling walks her to the right of the content, a bit smaller, facing it.
// Drag (mouse or touch) turns figure and stand together; she eases back to her pose.
export async function initHero(canvas) {
  let renderer;
  try {
    renderer = baseRenderer(canvas);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch { showFallback(); return { setReducedMotion() {} }; }
  const section = canvas.closest('.hero') || document.body;
  const card = section.querySelector('.hero-card');
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  addEnv(scene, renderer);
  softLight(scene, true);
  scene.traverse((o) => { if (o.isDirectionalLight) o.intensity *= 0.55; if (o.isHemisphereLight) o.intensity = 0.6; });
  scene.environmentIntensity = 0.5;

  const figure = new THREE.Group(); // stand + doll turn as one piece
  scene.add(figure);
  figure.add(buildStand(THREE, maxAniso));
  const rig = new THREE.Group();
  rig.position.y = TOP; // soles rest exactly on the plate
  figure.add(rig);
  let model = null;
  for (const url of HERO_URLS) {
    try { model = await load(newLoader(), url); break; } catch { /* next */ }
  }
  try {
    model = prepModel(model || await load(newLoader(), FALLBACK_URL), DOLL_H, maxAniso, model ? FACE_YAW : 0);
    rig.add(model);
  } catch { showFallback(); return { setReducedMotion() {} }; }
  // stand her soles in the middle of the stand, not her hair/skirt bounding box
  const m = measure(model);
  model.position.x -= m.x;
  model.position.z -= m.z;
  if (Number.isFinite(m.back)) figure.add(supportRod(0, m.back - m.z + 0.03, TOP + DOLL_H * 0.57));

  const sparkles = makeSparkles(scene, 60, 2.6);
  sparkles.points.position.y = 0.2;
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let dragYaw = 0, dragging = false, lastX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dragYaw = Math.max(-1.1, Math.min(1.1, dragYaw + (e.clientX - lastX) * 0.008));
    lastX = e.clientX;
  });
  const stop = () => { dragging = false; };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('dblclick', () => sparkles.burst(1));

  const center = new THREE.Vector3(0, (DOLL_H + TOP) / 2, 0);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const HALF = (DOLL_H + TOP) / 2 * 1.24;
  const STAND_R = 0.75; // stand half-diagonal, plus some air
  // A framing puts the figure in the horizontal band [l, r] (canvas px) at a size set by half.
  const fit = (l, r, half, w, h) => ({
    dist: Math.max(half / tanV, STAND_R / (tanV * (Math.max(80, r - l) / h))),
    ndc: ((l + r) / 2) / w * 2 - 1,
  });
  let start = { dist: 5, ndc: 0 }, end = start, scrollMode = false;
  function frameHero() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const kr = canvas.getBoundingClientRect();
    // start: everything left of the card when it sits beside the figure
    const cr = card?.getBoundingClientRect();
    const beside = cr && cr.width && cr.left > kr.left + w * 0.4;
    start = fit(0, beside ? cr.left - kr.left : w, HALF, w, h);
    // after scrolling (desktop, fixed canvas): the free strip right of the content, a bit smaller
    scrollMode = getComputedStyle(canvas).position === 'fixed';
    const content = section.parentElement?.querySelector(':scope > section:not(.hero)');
    const right = content ? content.getBoundingClientRect().right - kr.left + 10 : w * 0.7;
    end = scrollMode ? fit(right, w, HALF * 1.3, w, h) : start;
  }
  let prog = 0;
  const scrollTarget = () => (scrollMode ? clamp01(window.scrollY / Math.max(1, section.offsetHeight * 0.7)) : 0);
  function place(p) {
    const k = p * p * (3 - 2 * p);
    const dist = Math.exp(lerp(Math.log(start.dist), Math.log(end.dist), k));
    const dx = -lerp(start.ndc, end.ndc, k) * dist * tanV * camera.aspect;
    camera.position.set(center.x + dx, center.y + 0.12, center.z + dist);
    camera.lookAt(center.x + dx, center.y - 0.1, center.z);
    return k;
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(canvas);
  const refit = () => { fitCanvas(renderer, camera); frameHero(); };
  refit();
  new ResizeObserver(refit).observe(canvas);
  if (card) new ResizeObserver(refit).observe(card);
  prog = scrollTarget();
  const clock = new THREE.Clock();
  let first = true;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const t = clock.elapsedTime;
    prog += (scrollTarget() - prog) * (reduced ? 1 : Math.min(1, dt * 6));
    const k = place(prog);
    if (!dragging) dragYaw *= 1 - Math.min(1, dt * 2.2);
    // she turns from the card (right) to the content on the left as you scroll
    figure.rotation.y = lerp(REST_YAW, -0.62, k) + dragYaw + (reduced ? 0 : Math.sin(t * 0.5) * 0.04);
    if (!reduced) sparkles.tick(t, dt);
    renderer.render(scene, camera);
    if (first) { first = false; hideLoading(); }
  }
  frame();
  return { setReducedMotion(b) { reduced = !!b; } };
}
