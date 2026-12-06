import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildFigureBox } from './box.js';

// Flip to Math.PI if QA finds the model faces away from camera.
export const FRONT_FIX = 0;
// Her face lies along model ±X; R_y(-90°) sends +X to +Z, so -π/2 faces her forward — flip sign if QA sees her back.
export const FACE_YAW = -Math.PI / 2;

const HEAD_URLS = [
  'assets/models/head-1.glb', 'assets/models/head-2.glb',
  'assets/models/head-3.glb', 'assets/models/head-4.glb',
];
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
function prepModel(obj, targetHeight, maxAniso, yaw = FRONT_FIX) {
  obj.rotation.y = yaw; // rotate first so the recentering sees the final pose
  normalize(obj, targetHeight);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = maxAniso; }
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
// A dark studio with a few strip lights: the glass reflects only these crisp bars,
// which slide across the window as the box turns.
function stripEnv(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x000000);
  const lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.08, 1.08), side: THREE.DoubleSide });
  const strips = [[-7.2, 0.6, 8, 0.5, 16], [-6.1, 0.6, 8.2, 0.12, 16], [2.5, 0.6, 9.5, 0.22, 16], [6.5, 1.5, 6.5, 0.45, 16]];
  for (const [x, y, z, w, h] of strips) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lightMat);
    strip.position.set(x, y, z);
    strip.lookAt(0, 0, 0);
    studio.add(strip);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(studio, 0).texture;
  pmrem.dispose();
  return tex;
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
// Distance so half-height hy / half-width hx fill the frame with headroom.
function fitDistance(hy, hx, fov, aspect, headroom) {
  const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2) || 1;
  return Math.max((hy * headroom) / t, (hx * headroom) / (t * (aspect || 1)));
}
// Level-on frame: vertical center from the box (plus fractional lift), distance
// from bounds so headroom alone sets the top/bottom margins.
function frameModel(camera, box, headroom, lift = 0) {
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const y = c.y + s.y * lift;
  camera.position.set(0, y, fitDistance(s.y / 2, Math.max(s.x, s.z) / 2, camera.fov, camera.aspect, headroom));
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
}
function stub() {
  return { setReducedMotion() {}, happySpin() {}, setMood() {}, toggleBox() {} };
}

export async function initHero(canvas) {
  let renderer;
  try {
    renderer = baseRenderer(canvas);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  } catch { showFallback(); return stub(); }
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  addEnv(scene, renderer);
  softLight(scene, true);
  const box = buildFigureBox(THREE);
  box.group.traverse((o) => {
    if (o.isMesh && o.material && o.material.map) o.material.map.anisotropy = maxAniso;
  });
  box.glassMat.envMap = stripEnv(renderer);
  scene.add(box.group);
  const rig = new THREE.Group();
  const FEET_SINK = 0.1; // mesh has a little empty margin under the soles
  rig.position.copy(box.basePos); rig.position.y -= FEET_SINK;
  box.group.add(rig);
  let model = null;
  for (const url of HERO_URLS) {
    try { model = await load(newLoader(), url); break; }
    catch { /* try next URL silently */ }
  }
  if (model) {
    const ds = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    console.info('[doll] Box3 size', ds.x.toFixed(2), ds.y.toFixed(2), ds.z.toFixed(2), 'faceYaw', FACE_YAW);
    rig.add(prepModel(model, box.windowInner.h * 0.98, maxAniso, FACE_YAW + 0.4));
  }
  else {
    try { rig.add(prepModel(await load(newLoader(), FALLBACK_URL), 1.5, maxAniso)); }
    catch { showFallback(); return stub(); }
  }
  const baseScale = model.scale.x;
  const sparkles = makeSparkles(scene, 70, 3.0);
  sparkles.points.position.y = 1.2;
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true, openT = 0, openTarget = 0, openFrom = 0, openStart = 0;
  let boxYaw = 0, yawVel = 0, dollYaw = 0, extraSpin = 0;
  let dragging = false, lastX = 0, hopY = 0, hopV = 0, squash = 0;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const heroBox = new THREE.Box3().setFromObject(box.group);
  const viewDir = new THREE.Vector3(0.62, 0.06, 1).normalize();
  function frameHero() {
    // fit the bounding sphere so no corner is ever cropped, even while the box turns
    const sphere = heroBox.getBoundingSphere(new THREE.Sphere());
    const vHalf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const dist = (sphere.radius * 0.9) / Math.sin(Math.min(vHalf, hHalf));
    camera.position.copy(sphere.center).addScaledVector(viewDir, dist);
    camera.lookAt(sphere.center);
    camera.updateProjectionMatrix();
  }
  function toggleBox(force) {
    openTarget = typeof force === 'boolean' ? (force ? 1 : 0) : (openTarget > 0.5 ? 0 : 1);
    openFrom = openT;
    openStart = performance.now();
    if (reduced) { openT = openTarget; renderStatic(); }
  }
  function happySpin() {
    extraSpin += Math.PI * 4;
    if (hopV === 0 && hopY === 0) hopV = 2.4;
    sparkles.burst(1.2);
  }
  window.addEventListener('pointermove', (e) => {
    tilt.tx = (e.clientX / window.innerWidth - 0.5) * 0.28;
    tilt.ty = -(e.clientY / window.innerHeight - 0.5) * 0.24;
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    if (openT > 0.5) dollYaw += dx * 0.012;
    else { boxYaw = Math.max(-0.7, Math.min(0.7, boxYaw + dx * 0.006)); yawVel = dx * 0.006; }
  });
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('dblclick', () => {
    if (hopV === 0 && hopY === 0) hopV = 2.6;
    sparkles.burst(1);
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(canvas);
  fitCanvas(renderer, camera);
  frameHero();
  new ResizeObserver(() => { fitCanvas(renderer, camera); frameHero(); }).observe(canvas);
  const clock = new THREE.Clock();
  let firstFrame = true, raf = 0, running = false;
  function frame() {
    running = true;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const t = clock.elapsedTime, now = performance.now();
    if (openT !== openTarget) {
      const k = Math.min(1, (now - openStart) / 800), e = 1 - Math.pow(1 - k, 3);
      openT = openFrom + (openTarget - openFrom) * e;
      if (k >= 1) openT = openTarget;
      box.setOpen(openT);
    }
    if (!dragging && openT <= 0.5) {
      boxYaw += yawVel; yawVel *= 0.94;
      boxYaw = Math.max(-0.75, Math.min(0.75, boxYaw + (0 - boxYaw) * 0.06));
    }
    if (extraSpin > 0) { const step = Math.min(extraSpin, dt * 9); dollYaw += step; extraSpin -= step; }
    const idle = dragging || now - openStart < 1200 ? 0 : 1;
    tilt.x += (Math.max(-0.14, Math.min(0.14, tilt.tx)) - tilt.x) * 0.05;
    tilt.y += (Math.max(-0.12, Math.min(0.12, tilt.ty)) - tilt.y) * 0.05;
    box.group.rotation.y = boxYaw + tilt.x;
    box.group.rotation.x = tilt.y + Math.sin(t * 0.6) * 0.03 * idle;
    rig.rotation.y = dollYaw;
    if (hopV !== 0 || hopY !== 0) {
      hopY += hopV * dt; hopV -= 7.5 * dt;
      if (hopY <= 0) { hopY = 0; hopV = 0; squash = 1; }
    }
    squash *= 1 - Math.min(dt * 8, 0.9);
    rig.position.y = box.basePos.y - FEET_SINK + hopY;
    const breathe = 1 + Math.sin(t * 1.6) * 0.005 - squash * 0.12;
    model.scale.set(baseScale, baseScale * breathe, baseScale);
    sparkles.tick(t, dt);
    renderer.render(scene, camera);
    if (firstFrame) { firstFrame = false; hideLoading(); }
  }
  function renderStatic() {
    box.setOpen(openT);
    renderer.render(scene, camera);
    hideLoading();
  }
  if (reduced) renderStatic();
  else frame();
  return {
    happySpin, toggleBox,
    setReducedMotion(b) {
      reduced = !!b;
      if (reduced) { running = false; cancelAnimationFrame(raf); renderStatic(); }
      else if (!running) { clock.getDelta(); frame(); }
    },
  };
}

export async function initBusts(canvas) {
  let renderer;
  try { renderer = baseRenderer(canvas); }
  catch { showFallback(); return stub(); }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.15, 2.6);
  camera.lookAt(0, 0, 0);
  addEnv(scene, renderer, 0.4);
  softLight(scene);
  const heads = [];
  let current = 0, popT = 1;
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sparkles = makeSparkles(scene, 25, 1.6, 0.07);
  const bustBox = new THREE.Box3();
  const frameBusts = () => frameModel(camera, bustBox, 1.1, 0.05);
  try {
    const models = await Promise.all(HEAD_URLS.map((u) => load(newLoader(), u)));
    models.forEach((m) => {
      const g = new THREE.Group();
      m.rotation.y = FACE_YAW; // busts come from the original sheet, which faces +X
      g.add(normalize(m, 1.05));
      const cc = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
      g.position.set(-cc.x, -cc.y, -cc.z);
      g.userData.baseY = g.position.y;
      g.visible = false;
      scene.add(g);
      heads.push(g);
    });
    if (heads[0]) heads[0].visible = true;
    heads.forEach((g) => bustBox.expandByObject(g));
  } catch { showFallback(); return stub(); }
  function setMood(i) {
    if (!heads.length || i === current) return;
    heads[current].visible = false;
    current = ((i % heads.length) + heads.length) % heads.length;
    heads[current].visible = true;
    popT = 0;
  }
  fitCanvas(renderer, camera);
  frameBusts();
  new ResizeObserver(() => { fitCanvas(renderer, camera); frameBusts(); }).observe(canvas);
  const clock = new THREE.Clock();
  let raf = 0;
  hideLoading();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (popT < 1) {
      popT = Math.min(1, popT + dt / 0.35);
      const k = 1 - Math.pow(1 - popT, 3);
      heads[current].scale.setScalar(0.6 + 0.4 * k + Math.sin(popT * Math.PI) * 0.06);
    }
    const h = heads[current];
    if (h) {
      h.position.y = h.userData.baseY + Math.sin(t * 1.4) * 0.02;
      h.rotation.y = FRONT_FIX + Math.sin(t * 0.7) * 0.1;
    }
    sparkles.tick(t, dt);
    renderer.render(scene, camera);
  }
  if (reduced) renderer.render(scene, camera);
  else frame();
  return {
    setMood,
    setReducedMotion(b) {
      reduced = !!b;
      if (reduced) cancelAnimationFrame(raf);
      else { clock.getDelta(); frame(); }
    },
  };
}

export async function makeThumb(url, size = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const renderer = baseRenderer(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(size, size, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  addEnv(scene, renderer, 0.4);
  softLight(scene);
  try {
    const model = await load(newLoader(), url);
    normalize(model, 1.6);
    scene.add(model);
    frameModel(camera, new THREE.Box3().setFromObject(model), 1.1);
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  } finally {
    renderer.dispose();
  }
}
