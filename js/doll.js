import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildStand, TOP } from './stand.js';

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
// Where her face sits, as fractions of the doll height (tuned on doll-hq.glb).
const FACE = { y: 0.86, h: 0.2 };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Scroll-driven hero: face close-up -> full figure on her stand -> slides aside for the card.
// The scroll progress comes from the closest .hero section; it publishes --reveal (0..1) on it.
export async function initHero(canvas) {
  let renderer;
  try {
    renderer = baseRenderer(canvas);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch { showFallback(); return { setReducedMotion() {} }; }
  const section = canvas.closest('.hero') || document.body;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  addEnv(scene, renderer);
  softLight(scene, true);
  scene.traverse((o) => { if (o.isDirectionalLight) o.intensity *= 0.55; if (o.isHemisphereLight) o.intensity = 0.6; });
  scene.environmentIntensity = 0.5;
  scene.add(buildStand(THREE, maxAniso));

  const rig = new THREE.Group();
  rig.position.y = TOP; // soles rest exactly on the plate
  scene.add(rig);
  let model = null;
  for (const url of HERO_URLS) {
    try { model = await load(newLoader(), url); break; } catch { /* next */ }
  }
  try {
    rig.add(prepModel(model || await load(newLoader(), FALLBACK_URL), DOLL_H, maxAniso, model ? FACE_YAW : 0));
  } catch { showFallback(); return { setReducedMotion() {} }; }

  const sparkles = makeSparkles(scene, 60, 2.6);
  sparkles.points.position.y = 0.2;
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // scroll progress, smoothed
  let target = 0, prog = 0;
  function readScroll() {
    const r = section.getBoundingClientRect();
    const span = Math.max(1, r.height - window.innerHeight);
    target = clamp01(-r.top / span);
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', readScroll);
  readScroll();
  prog = target;

  // drag to turn her a little; she eases back
  let dragYaw = 0, dragging = false, lastX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return; // touch keeps page scrolling
    dragging = true; lastX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dragYaw = Math.max(-0.9, Math.min(0.9, dragYaw + (e.clientX - lastX) * 0.008));
    lastX = e.clientX;
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('dblclick', () => sparkles.burst(1));

  const look = new THREE.Vector3();
  function place(p, t) {
    const zoom = smooth(0.02, 0.62, p);
    const slide = smooth(0.58, 0.92, p);
    section.style.setProperty('--reveal', slide.toFixed(3));
    section.dataset.card = slide > 0.5 ? 'on' : 'off';
    section.style.setProperty('--intro', (1 - smooth(0, 0.08, p)).toFixed(3));
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const a = camera.aspect;
    const narrow = a < 0.9;
    // close: the face fills the frame; far: whole figure + stand with air around it
    const faceY = DOLL_H * FACE.y + TOP;
    // never blow the head up past ~520 css px: the source texture has no more detail than that
    const hPx = renderer.domElement.clientHeight || 800;
    const faceHalf = Math.max(DOLL_H * FACE.h * (narrow ? 0.55 : 0.6), (DOLL_H * FACE.h * hPx) / (2 * 520));
    const dNear = Math.max(faceHalf / tanV, (faceHalf * 0.9) / (tanV * a));
    const allHalf = (DOLL_H + TOP) / 2 * (narrow ? 1.32 : 1.22);
    const dFar = Math.max(allHalf / tanV, 0.62 / (tanV * a));
    const dist = Math.exp(lerp(Math.log(dNear), Math.log(dFar), zoom));
    const y = lerp(faceY, (DOLL_H + TOP) / 2 - 0.06 + (narrow ? -0.12 : 0), zoom);
    // slide: desktop moves her to the left third; phones lift her up so the card sits below
    const halfW = dist * tanV * a;
    const dx = narrow ? 0 : halfW * 0.45 * slide;
    const dy = narrow ? dist * tanV * 0.08 * slide : 0;
    look.set(dx, y + dy, 0);
    camera.position.set(dx, y + dy + lerp(0, 0.18, zoom), dist);
    camera.lookAt(look);
    rig.rotation.y = lerp(0.12, 0.42, zoom) - slide * 0.12 + dragYaw + (reduced ? 0 : Math.sin(t * 0.5) * 0.04);
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(canvas);
  fitCanvas(renderer, camera);
  new ResizeObserver(() => { fitCanvas(renderer, camera); readScroll(); }).observe(canvas);
  const clock = new THREE.Clock();
  let first = true;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const t = clock.elapsedTime;
    prog += (target - prog) * (reduced ? 1 : Math.min(1, dt * 7));
    if (!dragging) dragYaw *= 1 - Math.min(1, dt * 2.5);
    place(prog, t);
    if (!reduced) sparkles.tick(t, dt);
    renderer.render(scene, camera);
    if (first) { first = false; hideLoading(); }
  }
  frame();
  return { setReducedMotion(b) { reduced = !!b; } };
}
