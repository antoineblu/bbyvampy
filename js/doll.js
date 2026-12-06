import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Flip to Math.PI if QA finds the model faces away from camera.
export const FRONT_FIX = 0;

const HEAD_URLS = [
  'assets/models/head-1.glb',
  'assets/models/head-2.glb',
  'assets/models/head-3.glb',
  'assets/models/head-4.glb',
];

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
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box.min.y;
  const s = targetHeight / (size.y || 1);
  obj.scale.multiplyScalar(s);
  return obj;
}

function baseRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const wide = window.innerWidth >= 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, wide ? 2 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;
  return renderer;
}

function softLight(scene, tint = 0xffffff) {
  scene.add(new THREE.HemisphereLight(0xffd6ec, 0x8a7a99, 0.9));
  const key = new THREE.DirectionalLight(tint, 2.2);
  key.position.set(2.5, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc9b8ff, 1.1);
  rim.position.set(-3, 2, -2.5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff0f5, 0.5);
  fill.position.set(0, 1, 4);
  scene.add(fill);
}

let _starTex = null;
function starSprite() {
  if (_starTex) return _starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,220,240,0.9)');
  g.addColorStop(1, 'rgba(255,180,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _starTex = new THREE.CanvasTexture(c);
  return _starTex;
}

function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(60,20,45,0.42)');
  g.addColorStop(1, 'rgba(60,20,45,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.001;
  return mesh;
}

// Drifting sparkle points around the origin; burst() flings them outward.
function makeSparkles(scene, count, spread, size = 0.09) {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 1] = Math.random() * spread * 0.9 + 0.1;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    seed[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: starSprite(),
    size,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffcfe8,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  let energy = 0;
  return {
    points,
    burst(v = 1) {
      energy = Math.min(energy + v, 2.5);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        vel[i * 3] = Math.cos(a) * (0.6 + Math.random()) * v;
        vel[i * 3 + 1] = (0.8 + Math.random() * 1.4) * v;
        vel[i * 3 + 2] = Math.sin(a) * (0.6 + Math.random()) * v;
      }
    },
    tick(t, dt) {
      energy *= 1 - Math.min(dt * 1.6, 0.9);
      const p = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        if (energy > 0.02) {
          p[i * 3] += vel[i * 3] * dt;
          p[i * 3 + 1] += vel[i * 3 + 1] * dt;
          p[i * 3 + 2] += vel[i * 3 + 2] * dt;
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

function showFallback(err) {
  const el = document.getElementById('webgl-fallback');
  if (el) el.removeAttribute('hidden');
  console.warn('[doll] 3D failed, showing fallback', err);
}

function fitCanvas(renderer, camera) {
  const w = renderer.domElement.clientWidth || 1;
  const h = renderer.domElement.clientHeight || 1;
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
  const s = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const y = c.y + s.y * lift;
  camera.position.set(0, y, fitDistance(s.y / 2, Math.max(s.x, s.z) / 2, camera.fov, camera.aspect, headroom));
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
}

function stub() {
  return { setReducedMotion() {}, happySpin() {}, setMood() {} };
}

export async function initHero(canvas) {
  let renderer;
  try {
    renderer = baseRenderer(canvas);
  } catch (err) {
    showFallback(err);
    return stub();
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.15, 4.2);
  camera.lookAt(0, 1.0, 0);
  softLight(scene);

  const doll = new THREE.Group();
  doll.rotation.y = FRONT_FIX;
  scene.add(doll);
  const shadow = contactShadow();
  scene.add(shadow);
  const sparkles = makeSparkles(scene, 70, 2.4);

  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let baseYaw = FRONT_FIX;
  let spinVel = 0;
  let extraSpin = 0;
  let dragging = false;
  let lastDrag = 0;
  let lastX = 0;
  let hopY = 0;
  let hopV = 0;
  let squash = 0;
  const look = { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0 };
  const heroBox = new THREE.Box3();
  const frameHero = () => frameModel(camera, heroBox, 1.1);

  try {
    const model = await load(newLoader(), 'assets/models/full-body.glb');
    doll.add(normalize(model, 2.2));
    heroBox.copy(new THREE.Box3().setFromObject(doll));
  } catch (err) {
    showFallback(err);
    return stub();
  }

  function happySpin() {
    extraSpin += Math.PI * 4;
    if (hopV === 0 && hopY === 0) hopV = 2.4;
    sparkles.burst(1.2);
  }

  window.addEventListener('pointermove', (e) => {
    look.tYaw = (e.clientX / window.innerWidth - 0.5) * 0.5;
    look.tPitch = -(e.clientY / window.innerHeight - 0.5) * 0.24;
  });
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    spinVel = dx * 0.008;
    baseYaw += spinVel;
    lastDrag = performance.now();
  });
  window.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('dblclick', () => {
    if (hopV === 0 && hopY === 0) hopV = 2.6;
    sparkles.burst(1);
  });
  window.addEventListener('bby:follow', happySpin);

  fitCanvas(renderer, camera);
  frameHero();
  new ResizeObserver(() => { fitCanvas(renderer, camera); frameHero(); }).observe(canvas);

  const clock = new THREE.Clock();
  let firstFrame = true;
  let raf = 0;
  let running = false;

  function frame() {
    running = true;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (!dragging) {
      baseYaw += spinVel;
      spinVel *= 0.95;
    }
    if (extraSpin > 0) {
      const step = Math.min(extraSpin, dt * 9);
      baseYaw += step;
      extraSpin -= step;
    }
    const idle = dragging || performance.now() - lastDrag < 1200 ? 0 : 1;
    const sway = Math.sin(t * 0.9) * 0.08 * idle;
    doll.rotation.y = baseYaw + sway;
    doll.position.y = Math.sin(t * 1.6) * 0.02 + hopY;
    look.yaw += (Math.max(-0.25, Math.min(0.25, look.tYaw)) - look.yaw) * 0.05;
    look.pitch += (Math.max(-0.12, Math.min(0.12, look.tPitch)) - look.pitch) * 0.05;
    doll.rotation.x = look.pitch;
    const breathe = 1 + Math.sin(t * 1.6) * 0.005 - squash * 0.12;
    doll.scale.set(1, breathe, 1);

    if (hopV !== 0 || hopY !== 0) {
      hopY += hopV * dt;
      hopV -= 7.5 * dt;
      if (hopY <= 0) {
        hopY = 0; hopV = 0; squash = 1;
      }
    }
    squash *= 1 - Math.min(dt * 8, 0.9);
    shadow.scale.setScalar(1 + hopY * 0.35);
    shadow.material.opacity = Math.max(0.25, 1 - hopY * 0.45);

    sparkles.tick(t, dt);
    renderer.render(scene, camera);
    if (firstFrame) { firstFrame = false; hideLoading(); }
  }

  function renderStatic() {
    renderer.render(scene, camera);
    hideLoading();
  }

  if (reduced) renderStatic();
  else frame();

  return {
    happySpin,
    setReducedMotion(b) {
      reduced = !!b;
      if (reduced) { running = false; cancelAnimationFrame(raf); renderStatic(); }
      else if (!running) { clock.getDelta(); frame(); }
    },
  };
}

export async function initBusts(canvas) {
  let renderer;
  try {
    renderer = baseRenderer(canvas);
  } catch (err) {
    showFallback(err);
    return stub();
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.15, 2.6);
  camera.lookAt(0, 0, 0);
  softLight(scene, 0xfff5fa);

  const heads = [];
  let current = 0;
  let popT = 1;
  let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sparkles = makeSparkles(scene, 25, 1.6, 0.07);
  const bustBox = new THREE.Box3();
  const frameBusts = () => frameModel(camera, bustBox, 1.1, 0.05);

  try {
    const loader = newLoader();
    const models = await Promise.all(HEAD_URLS.map((u) => load(loader, u)));
    models.forEach((model) => {
      const g = new THREE.Group();
      g.add(normalize(model, 1.05));
      const bb = new THREE.Box3().setFromObject(g);
      const cc = bb.getCenter(new THREE.Vector3());
      g.position.set(-cc.x, -cc.y, -cc.z);
      g.userData.baseY = g.position.y;
      g.visible = false;
      g.rotation.y = FRONT_FIX;
      scene.add(g);
      heads.push(g);
    });
    if (heads[0]) heads[0].visible = true;
    heads.forEach((g) => bustBox.expandByObject(g));
  } catch (err) {
    showFallback(err);
    return stub();
  }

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
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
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
