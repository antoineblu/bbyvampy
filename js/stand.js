// A collectible figure stand: a pink lacquer plinth under a clear acrylic plate
// with a printed top. The plate's top surface is y = TOP, where the shoes rest.
export const STAND = { W: 0.98, PLINTH: 0.07, PLATE: 0.045 };
export const TOP = STAND.PLINTH + STAND.PLATE;

function roundedSlab(THREE, w, d, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r);
  s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d);
  s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: h - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3, curveSegments: 10,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.01, 0);
  return g;
}

function printCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(214,92,136,0.55)';
  ctx.lineWidth = 8;
  ctx.setLineDash([22, 16]);
  ctx.strokeRect(64, 64, 896, 896);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(214,92,136,0.75)';
  ctx.textAlign = 'center';
  ctx.font = '800 64px "Arial Rounded MT Bold", "Nunito", sans-serif';
  ctx.fillText('bbyvampy ♡', 512, 900);
  ctx.font = '700 34px "Arial Rounded MT Bold", "Nunito", sans-serif';
  ctx.fillText('no. 001 · 1/7 scale', 512, 150);
  return c;
}

export function buildStand(THREE, maxAniso = 8) {
  const group = new THREE.Group();
  const { W, PLINTH, PLATE } = STAND;
  const plinth = new THREE.Mesh(
    roundedSlab(THREE, W, W, PLINTH, 0.12),
    new THREE.MeshPhysicalMaterial({
      color: 0xff9fb7, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12,
      sheen: 0.4, sheenColor: 0xffd3df, emissive: 0xff9fb7, emissiveIntensity: 0.22,
    }),
  );
  plinth.receiveShadow = true;
  group.add(plinth);

  const plate = new THREE.Mesh(
    roundedSlab(THREE, W - 0.04, W - 0.04, PLATE, 0.1),
    new THREE.MeshPhysicalMaterial({
      color: 0xfff2f5, roughness: 0.04, metalness: 0, transmission: 0.6, thickness: 0.05,
      ior: 1.49, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.9,
    }),
  );
  plate.position.y = PLINTH;
  plate.receiveShadow = true;
  group.add(plate);

  const tex = new THREE.CanvasTexture(printCanvas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const print = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.1, W - 0.1),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.3, depthWrite: false }),
  );
  print.rotation.x = -Math.PI / 2;
  print.position.y = PLINTH + 0.004;
  group.add(print);

  // soft contact shadow catcher on the plate top
  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.06, W - 0.06),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = TOP + 0.001;
  catcher.receiveShadow = true;
  group.add(catcher);
  return group;
}
