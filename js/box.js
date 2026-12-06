export function buildFigureBox(THREE) {
  const W = 2.2, H = 3.0, D = 2.2, T = 0.07;
  const Z0 = D / 2 - 0.55; // doll stands close behind the window
  const OX0 = 0.125, OX1 = 0.875, OY0 = 0.18, OY1 = 0.88;
  const DEEP = '#b13c6e', INK = '#a34a6e', CREAM = '#fff6ee';

  const group = new THREE.Group();
  const maxAniso = 8;

  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }
  function tex(c) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }
  function gingham(ctx, w, h) {
    ctx.fillStyle = '#fff7f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,143,184,0.30)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 32, h);
    for (let y = 0; y < h; y += 64) ctx.fillRect(0, y, w, 32);
  }
  function bow(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = '#c98a5e';
    ctx.lineWidth = 5 * s;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * 0.32);
      ctx.beginPath();
      ctx.rect(dir > 0 ? 0 : -150 * s, -38 * s, 150 * s, 76 * s);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 30 * s, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function bigHeart(ctx, x, y, s, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.7, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.4, y, x, y + s * 0.9);
    ctx.fill();
    ctx.restore();
  }

  function bandCanvas() {
    const [c, ctx] = cv(1024, 96);
    gingham(ctx, 1024, 96);
    return c;
  }
  function logoCanvas() {
    const [c, ctx] = cv(1024, 256);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = '900 148px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN",sans-serif';
    ctx.fillStyle = '#ffc4d6';
    ctx.fillText('bbyvampy', 518, 158);
    ctx.lineWidth = 30;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('bbyvampy', 512, 152);
    ctx.fillStyle = DEEP;
    ctx.fillText('bbyvampy', 512, 152);
    ctx.font = '700 46px "Arial Rounded MT Bold",sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeText('1/7 scale figure ♡ series 01', 512, 222);
    ctx.fillStyle = DEEP;
    ctx.fillText('1/7 scale figure ♡ series 01', 512, 222);
    return c;
  }
  function barcode(ctx, x, y, w, h) {
    // EAN-13 look: guard bars + pseudo-random modules, digits below
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 24, y - 20, w + 48, h + 86);
    const digits = '4580590173019';
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const unit = w / 95;
    ctx.fillStyle = '#3a2430';
    let cx = x;
    const bars = [];
    const guard = [1, 0, 1];
    const push = (arr, tall) => arr.forEach((b) => { if (b) bars.push([cx, tall]); cx += unit; });
    push(guard, true);
    for (let i = 0; i < 42; i++) push([rnd() > 0.5 ? 1 : 0], false);
    push([0, 1, 0, 1, 0], true);
    for (let i = 0; i < 42; i++) push([rnd() > 0.5 ? 1 : 0], false);
    push(guard, true);
    for (const [bx, tall] of bars) ctx.fillRect(bx, y, unit * 1.02, tall ? h + 18 : h);
    ctx.font = '600 40px "Menlo","Courier New",monospace';
    ctx.textAlign = 'center';
    ctx.fillText(digits[0], x - 14, y + h + 44);
    ctx.fillText(digits.slice(1, 7).split('').join(' '), x + w * 0.27, y + h + 44);
    ctx.fillText(digits.slice(7).split('').join(' '), x + w * 0.73, y + h + 44);
  }
  function sideCanvas() {
    const h = 2048, w = Math.round(h * (D - 0.06) / (H - 0.06));
    const [c, ctx] = cv(w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffe1ec');
    g.addColorStop(1, '#ffc6da');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // gingham strips top and bottom like the front
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, 110); ctx.rect(0, h - 470, w, 70); ctx.clip();
    gingham(ctx, w, h); ctx.restore();
    // maker logo
    ctx.textAlign = 'center';
    ctx.fillStyle = DEEP;
    ctx.font = '800 54px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('bby♡works', w / 2, 200);
    // big vertical title
    ctx.save();
    ctx.translate(w / 2 + 40, 640);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '900 170px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN",sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 26; ctx.strokeStyle = '#ffffff';
    ctx.strokeText('bbyvampy', 0, 0);
    ctx.fillStyle = DEEP; ctx.fillText('bbyvampy', 0, 0);
    ctx.font = '700 70px "Hiragino Maru Gothic ProN","Arial Rounded MT Bold",sans-serif';
    ctx.lineWidth = 12; ctx.strokeText('ベビーヴァンピー', 0, -210);
    ctx.fillStyle = INK; ctx.fillText('ベビーヴァンピー', 0, -210);
    ctx.restore();
    // spec plate
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.roundRect(90, h - 920, w - 180, 380, 36); ctx.fill();
    ctx.fillStyle = INK; ctx.textAlign = 'left';
    ctx.font = '700 46px "Arial Rounded MT Bold",sans-serif';
    ['1/7 scale · painted figure', 'series 01 · no. 001', 'height approx. 24 cm', 'PVC · ABS · lots of love'].forEach((t, i) => ctx.fillText(t, 140, h - 840 + i * 84));
    // age mark
    ctx.strokeStyle = INK; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(90, h - 380, 150, 150, 18); ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = '900 64px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('3+', 165, h - 280);
    ctx.font = '700 30px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('♡ handle with love', 165, h - 190);
    barcode(ctx, w - 660, h - 360, 560, 190);
    return c;
  }
  function backCanvas() {
    const w = 1536, h = 2048;
    const [c, ctx] = cv(w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffeef5');
    g.addColorStop(1, '#ffc9de');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    bigHeart(ctx, 420, 620, 200, DEEP, 0.14);
    bigHeart(ctx, 1120, 1050, 260, DEEP, 0.12);
    bigHeart(ctx, 700, 1560, 170, INK, 0.14);
    bigHeart(ctx, 1180, 380, 130, INK, 0.15);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 10;
    for (let x = 40; x < w; x += 56) {
      ctx.beginPath(); ctx.arc(x, 40, 26, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, h - 40, 26, Math.PI, 0); ctx.stroke();
    }
    for (let y = 40; y < h; y += 56) {
      ctx.beginPath(); ctx.arc(40, y, 26, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(w - 40, y, 26, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    }
    return c;
  }
  function streakCanvas() {
    const [c, ctx] = cv(128, 256);
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    return c;
  }

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xffb9d4, roughness: 0.6 });
  function panel(wdt, hgt, dep, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wdt, hgt, dep), shellMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  panel(W, H, T, 0, H / 2, -(D / 2 - T / 2));
  panel(T, H, D, -(W / 2 - T / 2), H / 2, 0);
  panel(T, H, D, W / 2 - T / 2, H / 2, 0);
  panel(W + 0.04, T, D + 0.04, 0, H + T / 2, 0);
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.02, 0.1, D + 0.02),
    new THREE.MeshStandardMaterial({ color: 0xffe3ee, roughness: 0.7 }),
  );
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  group.add(floor);

  const backPrint = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.15, H - 0.25),
    new THREE.MeshStandardMaterial({ map: tex(backCanvas()), roughness: 0.8 }),
  );
  backPrint.position.set(0, H / 2, -D / 2 + T + 0.003);
  group.add(backPrint);

  const sideT = tex(sideCanvas());
  for (const dir of [1, -1]) {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(D - 0.06, H - 0.06),
      new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.55 }),
    );
    p.rotation.y = dir * Math.PI / 2;
    p.position.set(dir * (W / 2 + 0.003), H / 2, 0);
    group.add(p);
  }

  const wl = W * OX0, wr = W * (1 - OX1), hb = H * OY0, ht = H * (1 - OY1);
  const ow = W - wl - wr, oh = H * (OY1 - OY0), midY = H * (OY0 + OY1) / 2;
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff6ee, roughness: 0.5 });
  const windowFrame = new THREE.Group();
  windowFrame.position.set(-W / 2 + wl, 0, D / 2);
  group.add(windowFrame);
  function bar(wdt, hgt, x, y) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wdt, hgt, T), creamMat);
    m.position.set(x, y, 0);
    m.castShadow = true;
    windowFrame.add(m);
  }
  const doorX = (absX) => absX + W / 2 - wl;
  bar(W, hb, doorX(0), hb / 2);
  bar(W, ht, doorX(0), H - ht / 2);
  bar(wl, oh, doorX(-W / 2 + wl / 2), midY);
  bar(wr, oh, doorX(W / 2 - wr / 2), midY);

  const bandT = tex(bandCanvas());
  bandT.wrapS = bandT.wrapT = THREE.RepeatWrapping;
  bandT.repeat.set(2, 1);
  const bandMat = new THREE.MeshStandardMaterial({ map: bandT, roughness: 0.6 });
  for (const y of [hb * 0.82, H - ht / 2]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(W, y < H / 2 ? hb * 0.2 : Math.min(hb, ht) * 0.42, 0.02), bandMat);
    band.position.set(doorX(0), y, T / 2 + 0.012);
    windowFrame.add(band);
  }
  function footCanvas() {
    const [c, ctx] = cv(2048, 300);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = DEEP; ctx.textAlign = 'left';
    ctx.font = '800 64px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('bby\u2661works', 60, 150);
    ctx.textAlign = 'center';
    ctx.font = '900 92px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN",sans-serif';
    ctx.lineJoin = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#fff';
    ctx.strokeText('\u30d9\u30d3\u30fc\u30f4\u30a1\u30f3\u30d4\u30fc', 1024, 130);
    ctx.fillText('\u30d9\u30d3\u30fc\u30f4\u30a1\u30f3\u30d4\u30fc', 1024, 130);
    ctx.font = '700 44px "Arial Rounded MT Bold",sans-serif';
    ctx.fillStyle = INK; ctx.fillText('bbyvampy \u00b7 sweater ver.', 1024, 230);
    ctx.fillStyle = DEEP;
    ctx.beginPath(); ctx.roundRect(1700, 70, 290, 160, 80); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 76px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('1/7', 1845, 155);
    return c;
  }
  const foot = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.94, W * 0.94 * 300 / 2048),
    new THREE.MeshStandardMaterial({ map: tex(footCanvas()), transparent: true, roughness: 0.5 }),
  );
  foot.position.set(doorX(0), hb * 0.36, T / 2 + 0.025);
  windowFrame.add(foot);
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.3),
    new THREE.MeshStandardMaterial({ map: tex(logoCanvas()), transparent: true, roughness: 0.5 }),
  );
  logo.position.set(doorX(0), H - ht / 2, T / 2 + 0.025);
  windowFrame.add(logo);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xcaa08a, metalness: 0.8, roughness: 0.3 });
  const trimT = 0.035;
  function trim(wdt, hgt, x, y) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wdt, hgt, T + 0.02), trimMat);
    m.position.set(x, y, 0);
    windowFrame.add(m);
  }
  trim(ow + trimT * 2, trimT, doorX(0), midY + oh / 2);
  trim(ow + trimT * 2, trimT, doorX(0), midY - oh / 2);
  trim(trimT, oh, doorX(0) - ow / 2, midY);
  trim(trimT, oh, doorX(0) + ow / 2, midY);

  const glassMat = new THREE.MeshPhysicalMaterial({
    transparent: true, opacity: 0.07, roughness: 0.03, metalness: 0,
    clearcoat: 1, envMapIntensity: 0.8, ior: 1.5, depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(ow, oh), glassMat);
  glass.position.set(doorX(0), midY, 0.005);
  glass.renderOrder = 2;
  windowFrame.add(glass);

  const streakTex = tex(streakCanvas());
  streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping;
  const streakMat = new THREE.MeshBasicMaterial({
    map: streakTex, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.08, oh * 0.96), streakMat);
  streak.position.set(doorX(0) - ow * 0.18, midY, 0.02);
  streak.renderOrder = 3;
  windowFrame.add(streak);

  function setOpen(t) {
    windowFrame.rotation.y = -t * THREE.MathUtils.degToRad(100);
  }

  function roundedSlab(wdt, dep, hgt, r) {
    const s = new THREE.Shape();
    const x = -wdt / 2, y = -dep / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + wdt - r, y);
    s.absarc(x + wdt - r, y + r, r, -Math.PI / 2, 0);
    s.lineTo(x + wdt, y + dep - r);
    s.absarc(x + wdt - r, y + dep - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + dep);
    s.absarc(x + r, y + dep - r, r, Math.PI / 2, Math.PI);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: hgt, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    return g;
  }
  const trayMesh = new THREE.Mesh(
    roundedSlab(1.35, 1.15, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xfff5f0, roughness: 0.35 }),
  );
  trayMesh.position.set(0, H * OY0 - 0.2, Z0 + 0.23);
  trayMesh.castShadow = trayMesh.receiveShadow = true;
  group.add(trayMesh);

  const BASE = 0.74, BASE_H = 0.07;
  const baseDisc = new THREE.Mesh(
    new THREE.BoxGeometry(BASE, BASE_H, BASE),
    new THREE.MeshPhysicalMaterial({
      color: 0xffe6ef, transparent: true, opacity: 0.55,
      roughness: 0.05, metalness: 0, clearcoat: 1, envMapIntensity: 1.4,
    }),
  );
  baseDisc.position.set(0, H * OY0 + BASE_H / 2, Z0);
  baseDisc.castShadow = baseDisc.receiveShadow = true;
  group.add(baseDisc);
  function basePrint() {
    const [c, ctx] = cv(512, 512);
    ctx.strokeStyle = 'rgba(177,60,110,0.55)'; ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, 460, 460);
    ctx.fillStyle = 'rgba(177,60,110,0.7)'; ctx.textAlign = 'center';
    ctx.font = '800 54px "Arial Rounded MT Bold",sans-serif';
    ctx.fillText('bby\u2661works', 256, 470);
    return c;
  }
  const baseTop = new THREE.Mesh(
    new THREE.PlaneGeometry(BASE * 0.98, BASE * 0.98),
    new THREE.MeshStandardMaterial({ map: tex(basePrint()), transparent: true, roughness: 0.2, depthWrite: false }),
  );
  baseTop.rotation.x = -Math.PI / 2;
  baseTop.position.set(0, H * OY0 + BASE_H + 0.002, Z0);
  group.add(baseTop);
  const basePos = new THREE.Vector3(0, H * OY0 + 0.07, Z0);

  const bowMat = new THREE.MeshPhysicalMaterial({
    color: 0xff9fb7, roughness: 0.45, metalness: 0, sheen: 1,
    sheenColor: 0xffc4d6, sheenRoughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.35,
  });
  const bow3d = new THREE.Group();
  for (const dir of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 16, 40), bowMat);
    loop.position.set(dir * 0.16, 0.02, 0);
    loop.rotation.z = dir * 0.4;
    loop.scale.set(1, 0.72, 0.55);
    loop.castShadow = true;
    bow3d.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.025), bowMat);
    tail.position.set(dir * 0.09, -0.24, -0.03);
    tail.rotation.z = -dir * 0.28;
    bow3d.add(tail);
  }
  bow3d.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 18), bowMat));
  bow3d.position.set(0, H + T / 2 + 0.02, D / 2 - 0.02);
  group.add(bow3d);

  return { group, windowFrame, setOpen, glassMat, streakMat, trayMesh, basePos, windowInner: { w: ow, h: oh } };
}
