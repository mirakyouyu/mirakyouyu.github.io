// 里山フルワールド(家の前の小川):地平線まで続く丘・曲がりくねる小川・太鼓橋・民家・手前の桟橋。
// ホーム画面と釣り中(待機)画面で同じ3D世界を共有し、昼→夕暮れ→ランタンと星の夜へなめらかに変化する。
import * as THREE from 'three';
import { geo, lambert, soft, basic } from '../sharedAssets.js';
import { markShared } from '../dispose.js';
import { mountGlbAsset } from '../glbProp.js';
import { requestRender } from '../stage3d.js';
import * as P from '../builders/propBuilder.js';

// 小川の中心線(手前 z=+8 から奥 z=-42 へゆるやかに蛇行)
export function brookCenterX(z) {
  return Math.sin((z - 1.5) * 0.14) * 1.45 - Math.max(0, (-z - 10) * 0.06);
}
export function brookHalfWidth(z) {
  return 1.85 + Math.sin(z * 0.21) * 0.25 - Math.max(0, (-z - 12) * 0.025);
}

// 連続地形(草地＋砂の川岸＋川底)を1枚のなめらかなメッシュで生成(切れ目なし)
function buildSatoyamaTerrain() {
  const w = 52, d = 60, segX = 76, segZ = 84;
  const g = new THREE.PlaneGeometry(w, d, segX, segZ);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -18);

  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cGrassA = new THREE.Color('#84c864');
  const cGrassB = new THREE.Color('#6fb454');
  const cBank = new THREE.Color('#e2c896');
  const cBed = new THREE.Color('#6ca8b4');
  const cPath = new THREE.Color('#dfbe88');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const cx = brookCenterX(z);
    const hw = brookHalfWidth(z);
    const dist = Math.abs(x - cx);

    // 川のくぼみ(岸辺から川底へ丸くなめらかに下がる)
    let y = 0;
    let isBed = 0, isBank = 0;
    if (dist < hw) {
      const k = dist / hw; // 0=中央, 1=岸の縁
      y = -0.68 * (1 - k * k * k);
      isBed = 1 - Math.pow(k, 2.2);
      isBank = Math.pow(k, 2.2);
    } else if (dist < hw + 0.72) {
      const k = (dist - hw) / 0.72;
      const s = k * k * (3 - 2 * k);
      y = s * 0.34;
      isBank = 1 - s;
    } else {
      y = 0.34;
      // 岸から離れるほど穏やかな里山のうねり
      const side = Math.min(1, (dist - hw - 0.72) / 10);
      y += side * (0.55 + Math.sin(x * 0.16 + 0.5) * 0.45 + Math.cos(z * 0.13) * 0.35);
    }

    // 奥(z < -16)でなだらかな里山の丘が地平線まで盛り上がる
    if (z < -15) {
      const hk = Math.min(1, (-15 - z) / 26);
      const hill = (2.6 + Math.sin(x * 0.18 + 1.2) * 1.45 + Math.cos(x * 0.09 - 0.7) * 1.2) * hk * hk;
      // 川筋の奥も自然に丘の裏へ消える
      y += hill * (dist < hw + 1.2 ? 0.55 : 1.0);
    }

    // 民家のまわり(x: 2.8..6.8, z: -12..-7)を少し平らに整える
    const houseD = Math.hypot((x - 4.5) / 2.8, (z + 9.4) / 2.6);
    if (houseD < 1.3 && dist > hw + 0.6) {
      const fk = Math.max(0, 1 - houseD / 1.3);
      y = y * (1 - fk * 0.75) + 0.42 * (fk * 0.75);
    }

    pos.setY(i, y);

    // 頂点カラー(おもちゃ調の明るい芝生＋砂岸＋民家への小道)
    const patch = 0.5 + 0.5 * Math.sin(x * 0.38 + z * 0.27);
    tmp.copy(cGrassA).lerp(cGrassB, patch * 0.55);
    if (isBed > 0.01) tmp.lerp(cBed, isBed);
    if (isBank > 0.01) tmp.lerp(cBank, isBank * 0.92);
    // 橋から民家への土の小道
    const pathD = Math.abs((z + 5.8) - (x - 1.4) * -0.95);
    if (x > 1.2 && x < 4.8 && z > -9.2 && z < -5.2 && pathD < 0.72 && dist > hw + 0.35) {
      const pk = 1 - pathD / 0.72;
      tmp.lerp(cPath, pk * 0.8);
    }

    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }

  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// 遠くの地平線丘(うっすら霞む2段目の里山シルエット)
function buildFarHills() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#78b56c' });
  const specs = [
    [-18, -42, 16, 7.5], [-3, -46, 20, 8.8], [15, -43, 18, 8.0],
    [-28, -36, 14, 6.2], [28, -38, 15, 6.8],
  ];
  for (const [x, z, r, h] of specs) {
    const m = new THREE.Mesh(geo('farHill', () => new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mat);
    m.position.set(x, -0.5, z);
    m.scale.set(r, h, r * 0.65);
    g.add(m);
  }
  return { group: g, mat };
}

// 動くきらめき水面(小川に沿って手前から奥へ敷く)
function buildBrookWater() {
  const g = new THREE.PlaneGeometry(14, 52, 26, 72);
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.14, -15);
  const pos = g.attributes.position;
  // 中心を小川に沿って少し寄せる
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    pos.setX(i, pos.getX(i) * 0.55 + brookCenterX(z));
  }
  const baseY = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) baseY[i] = pos.getY(i);

  const mat = new THREE.MeshStandardMaterial({
    color: '#52bfd6',
    roughness: 0.14,
    metalness: 0.06,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 0.8,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;

  // 水面をゆっくり流れる光の筋
  const sparkles = new THREE.Group();
  const sGeo = new THREE.PlaneGeometry(0.36, 0.06);
  sGeo.rotateX(-Math.PI / 2);
  const sMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, depthWrite: false });
  const strips = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(sGeo, sMat);
    const z0 = -18 + (i / 24) * 23;
    const off = Math.sin(i * 4.7) * 0.85;
    m.scale.set(0.6 + (i % 3) * 0.35, 1, 0.8 + (i % 2) * 0.4);
    m.renderOrder = 2;
    m.userData = { z0, off };
    sparkles.add(m);
    strips.push(m);
  }

  const update = (t) => {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, baseY[i] + Math.sin(z * 1.1 - t * 1.35 + x * 0.5) * 0.022 + Math.cos(x * 1.4 + t * 0.85) * 0.012);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    for (const s of strips) {
      let z = s.userData.z0 + ((t * 0.42) % 23);
      if (z > 5.0) z -= 23;
      const hw = brookHalfWidth(z);
      s.position.set(brookCenterX(z) + s.userData.off * (hw * 0.62), -0.105, z);
    }
  };
  return { mesh, mat, sparkles, sMat, update };
}

// 手前の木の桟橋(ランタン・バケツ・釣り竿の土台)
function buildForegroundPier() {
  const g = new THREE.Group();
  const woodA = new THREE.MeshStandardMaterial({ color: '#c48a58', roughness: 0.78 });
  const woodB = new THREE.MeshStandardMaterial({ color: '#b87d4c', roughness: 0.80 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#a86e42', roughness: 0.82 });
  const plankGeo = new THREE.BoxGeometry(3.8, 0.14, 0.42);
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(plankGeo, i % 2 ? woodA : woodB);
    p.position.set(0, 0.42, 3.45 + i * 0.46);
    p.castShadow = true; p.receiveShadow = true;
    g.add(p);
  }
  const postGeo = new THREE.CylinderGeometry(0.18, 0.2, 1.35, 14);
  for (const x of [-1.72, 1.72]) {
    for (const z of [3.42, 5.1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, 0.05, z);
      post.castShadow = true; post.receiveShadow = true;
      g.add(post);
    }
  }
  return g;
}

// ふわふわの丸いおもちゃ雲(昼・夕暮れに浮かぶ)
function buildClayClouds() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0 });
  const cGeo = new THREE.SphereGeometry(1, 16, 12);
  const defs = [
    [-7.5, 10.5, -24, 1.8], [5.8, 12.2, -28, 2.2], [1.2, 8.8, -32, 1.3], [11.5, 9.6, -26, 1.5],
  ];
  const clouds = [];
  for (const [x, y, z, s] of defs) {
    const cg = new THREE.Group();
    for (const [ox, oy, oz, r] of [[0, 0, 0, 1.0], [-0.85, -0.22, 0.05, 0.72], [0.85, -0.2, 0.05, 0.74], [0.15, 0.35, -0.05, 0.65]]) {
      const b = new THREE.Mesh(cGeo, mat);
      b.position.set(ox, oy, oz);
      b.scale.set(r, r * 0.78, r * 0.72);
      cg.add(b);
    }
    cg.position.set(x, y, z);
    cg.scale.setScalar(s);
    cg.userData = { x0: x, s };
    g.add(cg);
    clouds.push(cg);
  }
  return { group: g, mat, clouds };
}

// 夜の星空とホタル
function buildNightAtmosphere() {
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 65; i++) {
    const a = (i * 1.618 % 1) * Math.PI * 2;
    const r = 18 + (i * 37 % 16);
    starPos.push((Math.sin(i * 12.3) * 26), 9 + (i * 7.7 % 14), -24 - (i * 5.3 % 18));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff8d8', size: 0.24, transparent: true, opacity: 0, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);

  // 夕陽の光の輪(夕暮れに地平線奥でほわっと光る)
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: '#ffe59e', transparent: true, opacity: 0, depthWrite: false });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), sunDiscMat);
  sunDisc.position.set(-1.5, 4.6, -46);

  // ホタル(夜になると小川と橋のまわりを舞う)
  const fireflies = [];
  const fGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const fMat = new THREE.MeshBasicMaterial({ color: '#e9ff88', transparent: true, opacity: 0 });
  const fGroup = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Mesh(fGeo, fMat);
    f.userData = { phase: i * 1.9, x0: (i - 4.5) * 0.9, z0: -1.5 - (i % 5) * 1.8, y0: 0.65 + (i % 3) * 0.45 };
    fGroup.add(f);
    fireflies.push(f);
  }
  return { stars, starMat, sunDisc, sunDiscMat, fGroup, fMat, fireflies };
}

// 空のグラデーションキャンバス(時間帯で動的に描き替え)
function createDynamicSky() {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 128;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const paint = (topHex, midHex, botHex) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, topHex);
    g.addColorStop(0.55, midHex);
    g.addColorStop(1, botHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    tex.needsUpdate = true;
  };
  return { tex, paint };
}

export function createSatoyamaWorld(scene, renderer, { includePierProps = true } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  const sky = createDynamicSky();
  scene.background = sky.tex;
  const fog = new THREE.Fog('#c6ecf2', 18, 56);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#eaf8ff', '#8ea868', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4dc', 2.0);
  sun.position.set(-7, 13, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 2, far: 40 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // 地形・奥の山・水面・手前の桟橋
  root.add(buildSatoyamaTerrain());
  const farHills = buildFarHills();
  root.add(farHills.group);
  const brook = buildBrookWater();
  root.add(brook.mesh);
  root.add(brook.sparkles);
  const pier = buildForegroundPier();
  root.add(pier);

  // 新立体アセット群(太鼓橋・民家・桟橋のランタン＆バケツ)
  const bridgeZ = -5.6;
  const bridgeX = brookCenterX(bridgeZ);
  mountGlbAsset(root, './assets/models/props/bridge_arch.glb', {
    position: [bridgeX, 0.24, bridgeZ],
    rotation: [0, 0.12, 0],
    scale: 1.0,
    onReady: () => { renderer.shadowMap.needsUpdate = true; requestRender(); },
  });

  mountGlbAsset(root, './assets/models/props/house_satoyama.glb', {
    position: [4.4, 0.38, -9.5],
    rotation: [0, -0.45, 0],
    scale: 1.0,
    onReady: () => { renderer.shadowMap.needsUpdate = true; requestRender(); },
  });

  if (includePierProps) {
    mountGlbAsset(root, './assets/models/props/pier_props.glb', {
      position: [-1.18, 0.49, 3.62],
      rotation: [0, 0.25, 0],
      scale: 1.0,
      onReady: () => { renderer.shadowMap.needsUpdate = true; requestRender(); },
    });
  }

  // 桟橋ランタン＆民家の窓明かり(夕暮れ〜夜にぽっと灯る!)
  const lanternLight = new THREE.PointLight('#ffb95a', 0, 7.5, 1.5);
  lanternLight.position.set(-1.35, 1.05, 3.65);
  root.add(lanternLight);

  const houseLight = new THREE.PointLight('#ffd07a', 0, 9.0, 1.4);
  houseLight.position.set(3.9, 1.35, -8.4);
  root.add(houseLight);

  // おもちゃ風の丸い木・川辺の岩・色とりどりの野花
  const treeDefs = [
    [-4.3, -1.6, 2.2, '#62b04e', false], [-4.8, -5.2, 2.5, '#5aa448', false],
    [-6.5, -10.5, 2.7, '#58a048', true], [4.8, -2.4, 2.1, '#68b452', false],
    [1.8, -11.4, 2.4, '#5da84c', false], [7.4, -10.0, 2.6, '#4d9044', true],
    [-2.5, -14.8, 2.8, '#4e9246', true], [-8.8, -17.5, 2.5, '#58a048', false],
    [9.2, -16.2, 2.8, '#4a8c44', true],
  ];
  for (const [x, z, h, c, pine] of treeDefs) {
    const t = pine ? P.softPine({ h, color: c }) : P.softTree({ h, color: c });
    t.position.set(x, 0.34, z);
    t.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(t);
  }

  // 川岸の丸い石
  const rockDefs = [
    [-2.15, 0.15, 0.9, 0.42], [-2.55, 0.22, -0.5, 0.48], [2.1, 0.15, -2.5, 0.38],
    [-2.2, 0.12, -9.2, 0.45], [2.25, 0.18, -3.9, 0.32], [-1.9, 0.08, -11.8, 0.36],
  ];
  for (const [x, y, z, s] of rockDefs) {
    const r = P.softRock({ s, color: '#9ca4a8' });
    r.position.set(brookCenterX(z) + (x > 0 ? brookHalfWidth(z) + 0.12 : -brookHalfWidth(z) - 0.12), y, z);
    r.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(r);
  }

  // 野花(黄・ピンク・空色)
  const flowerColors = ['#ffe055', '#ff92b4', '#84d0ff', '#fff6dc'];
  const flowerSpots = [
    [-2.8, -3.5], [-3.2, -4.1], [-2.5, -4.5], [2.9, -1.2], [3.4, -0.7], [2.7, -0.2],
    [3.3, -1.7], [2.2, -7.8], [2.7, -8.3], [-3.1, 0.8],
  ];
  flowerSpots.forEach(([x, z], idx) => {
    const f = P.flower({ color: flowerColors[idx % flowerColors.length] });
    f.position.set(x, 0.36, z);
    f.scale.setScalar(1.45);
    root.add(f);
  });

  const clouds = buildClayClouds();
  root.add(clouds.group);
  const night = buildNightAtmosphere();
  root.add(night.stars);
  root.add(night.sunDisc);
  root.add(night.fGroup);

  // 時間帯(p: 0=昼, 0.5=夕暮れ, 1.0=静かな夜)
  const cDaySkyT = new THREE.Color('#84d2e6'), cDaySkyM = new THREE.Color('#bdeaf2'), cDaySkyB = new THREE.Color('#e8f8f5');
  const cSetSkyT = new THREE.Color('#5a6d9c'), cSetSkyM = new THREE.Color('#e89e72'), cSetSkyB = new THREE.Color('#ffd898');
  const cNgtSkyT = new THREE.Color('#091326'), cNgtSkyM = new THREE.Color('#132444'), cNgtSkyB = new THREE.Color('#1e365c');
  const cDayFog = new THREE.Color('#c8eef2'), cSetFog = new THREE.Color('#f4bc8a'), cNgtFog = new THREE.Color('#162846');
  const cDayWat = new THREE.Color('#4ec0d8'), cSetWat = new THREE.Color('#5f8fa0'), cNgtWat = new THREE.Color('#143554');
  const cDaySun = new THREE.Color('#fff4dc'), cSetSun = new THREE.Color('#ffaa5e'), cNgtSun = new THREE.Color('#7da8e6');
  const cDayHill = new THREE.Color('#78b56c'), cSetHill = new THREE.Color('#9e7c58'), cNgtHill = new THREE.Color('#182a3e');
  const cDayCld = new THREE.Color('#ffffff'), cSetCld = new THREE.Color('#ffdfc4'), cNgtCld = new THREE.Color('#2a3e60');
  const t1 = new THREE.Color(), t2 = new THREE.Color(), t3 = new THREE.Color();

  let currentTod = -1;
  function setTimeOfDay(p) {
    p = Math.max(0, Math.min(1, p));
    if (Math.abs(p - currentTod) < 0.002) return;
    currentTod = p;
    const isSunset = p <= 0.5;
    const k = isSunset ? p / 0.5 : (p - 0.5) / 0.5;
    const blend = (a, b, c, out) => (isSunset ? out.copy(a).lerp(b, k) : out.copy(b).lerp(c, k));

    blend(cDaySkyT, cSetSkyT, cNgtSkyT, t1);
    blend(cDaySkyM, cSetSkyM, cNgtSkyM, t2);
    blend(cDaySkyB, cSetSkyB, cNgtSkyB, t3);
    sky.paint(t1.getStyle(), t2.getStyle(), t3.getStyle());

    blend(cDayFog, cSetFog, cNgtFog, fog.color);
    blend(cDayWat, cSetWat, cNgtWat, brook.mat.color);
    blend(cDaySun, cSetSun, cNgtSun, sun.color);
    blend(cDayHill, cSetHill, cNgtHill, farHills.mat.color);
    blend(cDayCld, cSetCld, cNgtCld, clouds.mat.color);

    // 太陽の高さと明るさ
    sun.intensity = isSunset ? 2.0 - k * 0.45 : 1.55 - k * 1.0;
    sun.position.set(-7 + p * 5, isSunset ? 13 - k * 8.5 : 4.5 + k * 5.5, isSunset ? 6 - k * 20 : -14);
    hemi.intensity = isSunset ? 1.1 - k * 0.25 : 0.85 - k * 0.48;
    hemi.color.copy(t2);

    // 夕陽の太陽ディスク(p=0.5前後で最大)
    const sunsetPeak = Math.max(0, 1 - Math.abs(p - 0.5) / 0.28);
    night.sunDiscMat.opacity = sunsetPeak * 0.85;
    night.sunDisc.position.y = 3.2 + (1 - Math.min(1, p * 2)) * 4.5;

    // 星空・ホタル・ランタン＆民家の窓灯り
    const nightK = Math.max(0, (p - 0.45) / 0.55);
    night.starMat.opacity = nightK * 0.9;
    night.fMat.opacity = nightK * 0.92;
    lanternLight.intensity = Math.max(0, (p - 0.35) / 0.65) * 3.8;
    houseLight.intensity = Math.max(0, (p - 0.35) / 0.65) * 3.2;
    clouds.group.visible = p < 0.88;
    brook.sMat.opacity = isSunset ? 0.42 - k * 0.1 : 0.32 - k * 0.16;
  }
  setTimeOfDay(0);

  function update(t) {
    brook.update(t);
    for (const c of clouds.clouds) {
      c.position.x = c.userData.x0 + Math.sin(t * 0.05 + c.userData.s) * 1.4;
    }
    if (lanternLight.intensity > 0.05) {
      lanternLight.intensity *= 1; // ゆらぎは基準値へ別加算
      const flick = Math.sin(t * 6.5) * 0.12 + Math.sin(t * 11.3) * 0.08;
      lanternLight.intensity = Math.max(0, (currentTod - 0.35) / 0.65) * (3.8 + flick);
    }
    if (night.fMat.opacity > 0.05) {
      for (const f of night.fireflies) {
        const d = f.userData;
        f.position.set(
          d.x0 + Math.sin(t * 0.45 + d.phase) * 0.85,
          d.y0 + Math.sin(t * 0.9 + d.phase * 1.3) * 0.28,
          d.z0 + Math.cos(t * 0.38 + d.phase) * 0.75,
        );
      }
    }
  }

  function dispose() {
    sky.tex.dispose();
    sun.shadow?.dispose();
  }

  return { root, setTimeOfDay, update, dispose };
}
