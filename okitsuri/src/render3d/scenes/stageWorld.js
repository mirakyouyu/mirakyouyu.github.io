// 全釣り場(2〜9)共通の連続ホライズン3D世界:
// 古い浮いた四角い箱庭を完全廃止し、地平線まで続く自然地形＋新立体ランドマーク・木・岩・花で構築する。
// ホーム画面・釣り中(昼→夕暮れ→夜)の両方で共通利用でき、スマホでも軽快に動く。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { geo, lambert } from '../sharedAssets.js';
import { mountGlbAsset } from '../glbProp.js';
import { grassGrainTexture, cedarWoodTexture, waterBumpTexture, warmGlowTexture } from '../miniatureTex.js';
import { requestRender } from '../stage3d.js';

const PROP = {
  treeRound: './assets/models/props/tree_round.glb?v=4',
  treePine: './assets/models/props/tree_pine.glb?v=4',
  rockMoss: './assets/models/props/rock_moss.glb?v=4',
  flowerPatch: './assets/models/props/flower_patch.glb?v=4',
  pierProps: './assets/models/props/pier_props.glb?v=4',
  boat: './assets/models/props/boat_toy.glb?v=4',
  pondShrine: './assets/models/props/pond_shrine.glb?v=4',
  streamFalls: './assets/models/props/stream_falls.glb?v=4',
  mountainCabin: './assets/models/props/mountain_cabin.glb?v=4',
  shoreLighthouse: './assets/models/props/shore_lighthouse.glb?v=4',
  legendTorii: './assets/models/props/legend_torii.glb?v=4',
};

const STAGE_CFG = {
  forest_pond: {
    mode: 'pond',
    grassA: '#68b252', grassB: '#4f9442', bank: '#bfa97e', bed: '#2f6a5c',
    water: '#368a7a', skyTop: '#76b8a2', skyMid: '#b5dfd0', skyBot: '#e4f5ec', fog: '#bfe3d4', hill: '#4b864a',
    landmark: { url: PROP.pondShrine, pos: [-2.6, 0.12, -5.6], rot: [0, 0.45, 0], scale: 1.15 },
    trees: [
      [PROP.treeRound, -5.2, 0.28, -3.2, 1.35], [PROP.treeRound, -6.2, 0.35, -8.5, 1.5],
      [PROP.treePine, -1.2, 0.35, -11.5, 1.45], [PROP.treeRound, 4.6, 0.3, -4.0, 1.3],
      [PROP.treePine, 6.2, 0.38, -9.2, 1.55], [PROP.treeRound, 2.2, 0.35, -12.0, 1.4],
    ],
    rocks: [[-3.1, 0.05, -2.0, 0.85], [3.2, 0.05, -3.1, 0.9], [2.4, 0.05, -7.2, 1.0]],
    flowers: [[-3.6, 0.25, -0.4, 0.9], [3.6, 0.28, -1.6, 0.95], [1.4, 0.28, -8.5, 1.0]],
  },
  stream: {
    mode: 'river',
    grassA: '#70b462', grassB: '#589852', bank: '#c4ba9e', bed: '#3f8a8e',
    water: '#43b2ba', skyTop: '#7ec6d6', skyMid: '#bbe6ee', skyBot: '#e8f8fa', fog: '#c2eaef', hill: '#4f8862',
    landmark: { url: PROP.streamFalls, pos: [0.2, 0.0, -10.5], rot: [0, 0.05, 0], scale: 1.35 },
    trees: [
      [PROP.treePine, -4.6, 0.35, -2.8, 1.4], [PROP.treePine, -5.8, 0.42, -8.4, 1.6],
      [PROP.treeRound, 4.4, 0.32, -3.2, 1.25], [PROP.treePine, 5.6, 0.42, -8.8, 1.55],
      [PROP.treePine, -3.2, 0.55, -13.5, 1.7], [PROP.treePine, 3.8, 0.55, -13.0, 1.65],
    ],
    rocks: [[-2.3, 0.06, -1.4, 0.95], [2.4, 0.06, -2.6, 1.05], [-2.5, 0.08, -6.4, 1.15], [2.5, 0.08, -7.0, 1.1]],
    flowers: [[-3.4, 0.3, -0.2, 0.85], [3.2, 0.3, -1.2, 0.9]],
  },
  mountain_lake: {
    mode: 'pond',
    grassA: '#72b66a', grassB: '#5c9a58', bank: '#d4c8a8', bed: '#3675a6',
    water: '#459ad4', skyTop: '#78b8ea', skyMid: '#b6dcf8', skyBot: '#e8f5ff', fog: '#c4e4fa', hill: '#6a8ea6',
    landmark: { url: PROP.mountainCabin, pos: [3.8, 0.32, -8.6], rot: [0, -0.55, 0], scale: 1.15 },
    trees: [
      [PROP.treePine, -5.0, 0.35, -3.6, 1.45], [PROP.treePine, -6.5, 0.42, -9.0, 1.7],
      [PROP.treePine, -2.5, 0.45, -12.5, 1.6], [PROP.treePine, 6.8, 0.38, -7.8, 1.55],
      [PROP.treeRound, 1.2, 0.35, -11.5, 1.25],
    ],
    rocks: [[-3.2, 0.06, -2.2, 0.9], [3.0, 0.06, -3.6, 0.95], [-2.2, 0.08, -8.0, 1.05]],
    flowers: [[-3.8, 0.3, -0.5, 0.9], [3.4, 0.3, -1.4, 0.85]],
  },
  rocky_shore: {
    mode: 'coast',
    grassA: '#d8c494', grassB: '#c8b080', bank: '#e6d6aa', bed: '#2e7ba8',
    water: '#3696cc', skyTop: '#6ec0ea', skyMid: '#b0e2f8', skyBot: '#e8f7ff', fog: '#bce8fa', hill: '#8b9ba6',
    landmark: { url: PROP.shoreLighthouse, pos: [3.6, 0.05, -8.8], rot: [0, -0.4, 0], scale: 1.25 },
    trees: [[PROP.treePine, -5.6, 0.35, -7.5, 1.15]],
    rocks: [[-3.4, 0.0, -3.2, 1.35], [-4.2, 0.05, -6.8, 1.55], [2.8, 0.0, -4.4, 1.25], [-1.2, -0.05, -9.2, 1.3]],
    flowers: [],
  },
  offshore: {
    mode: 'ocean',
    water: '#2b86c8', skyTop: '#68b8f0', skyMid: '#b0dffb', skyBot: '#e6f6ff', fog: '#b6e2fb',
    boatPos: [-2.6, 0.02, -5.8], boatScale: 1.15, darkBase: false,
  },
  open_sea: {
    mode: 'ocean',
    water: '#1e66a8', skyTop: '#5694c8', skyMid: '#96c2e4', skyBot: '#d8ebf8', fog: '#9ec8e6',
    boatPos: [2.8, 0.02, -6.8], boatScale: 1.05, darkBase: false,
  },
  deep_sea: {
    mode: 'ocean',
    water: '#122f5e', skyTop: '#0a1630', skyMid: '#182c52', skyBot: '#243d6b', fog: '#192d54',
    boatPos: [-2.4, 0.02, -6.2], boatScale: 1.0, darkBase: true,
  },
  legendary: {
    mode: 'pond',
    grassA: '#82cc8e', grassB: '#6eb482', bank: '#ead4b0', bed: '#2ea894',
    water: '#36c8ae', skyTop: '#d6909e', skyMid: '#f4bca6', skyBot: '#ffe6c4', fog: '#f6c8b2', hill: '#9e8cb8',
    landmark: { url: PROP.legendTorii, pos: [0.0, 0.05, -7.6], rot: [0, 0, 0], scale: 1.35 },
    trees: [
      [PROP.treeRound, -4.8, 0.3, -4.2, 1.3], [PROP.treeRound, 4.8, 0.3, -4.2, 1.3],
      [PROP.treePine, -5.8, 0.38, -9.6, 1.45], [PROP.treePine, 5.8, 0.38, -9.6, 1.45],
    ],
    rocks: [[-3.1, 0.06, -2.5, 0.95], [3.1, 0.06, -2.5, 0.95]],
    flowers: [[-3.2, 0.28, -0.5, 1.05], [3.2, 0.28, -0.5, 1.05], [-2.2, 0.28, -6.5, 1.0], [2.2, 0.28, -6.5, 1.0]],
  },
};

function createDynamicSky() {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 128;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const paint = (t, m, b) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, t); g.addColorStop(0.55, m); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 128);
    tex.needsUpdate = true;
  };
  return { tex, paint };
}

function buildTerrainForMode(spotId, cfg) {
  const g = geo(`stageTerr_${spotId}`, () => {
    const plane = new THREE.PlaneGeometry(52, 56, 32, 36);
    plane.rotateX(-Math.PI / 2);
    plane.translate(0, 0, -16);
    const pos = plane.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(cfg.grassA);
    const cB = new THREE.Color(cfg.grassB);
    const cBank = new THREE.Color(cfg.bank);
    const cBed = new THREE.Color(cfg.bed);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let y = 0.34, isBed = 0, isBank = 0;

      if (cfg.mode === 'pond') {
        const d = Math.hypot(x / 3.9, (z + 2.6) / 5.4);
        if (d < 1.0) {
          y = -0.66 * (1 - d * d * d);
          isBed = 1 - Math.pow(d, 2.2);
          isBank = Math.pow(d, 2.2);
        } else if (d < 1.24) {
          const k = (d - 1.0) / 0.24;
          const s = k * k * (3 - 2 * k);
          y = s * 0.34;
          isBank = 1 - s;
        } else {
          y = 0.34 + Math.min(1, (d - 1.24) / 2.2) * (0.65 + Math.sin(x * 0.18) * 0.4 + Math.cos(z * 0.15) * 0.35);
        }
      } else if (cfg.mode === 'river') {
        const cx = Math.sin((z - 1.0) * 0.15) * 1.15;
        const hw = 2.0;
        const dist = Math.abs(x - cx);
        if (dist < hw) {
          const k = dist / hw;
          y = -0.68 * (1 - k * k * k);
          isBed = 1 - Math.pow(k, 2.2);
          isBank = Math.pow(k, 2.2);
        } else if (dist < hw + 0.75) {
          const k = (dist - hw) / 0.75;
          const s = k * k * (3 - 2 * k);
          y = s * 0.38;
          isBank = 1 - s;
        } else {
          y = 0.38 + Math.min(1, (dist - hw - 0.75) / 8) * (0.9 + Math.sin(x * 0.18) * 0.45);
        }
      } else if (cfg.mode === 'coast') {
        // 手前が砂浜＆岩場、奥(z < 1.2)が海へなだらかに下る
        const edge = 2.0 + Math.sin(x * 0.25) * 0.75;
        if (z < edge) {
          const k = Math.min(1, (edge - z) / 2.6);
          y = 0.34 - k * 1.05;
          isBed = Math.min(1, k * 1.2);
          isBank = Math.max(0, 1 - k * 1.3);
        } else {
          y = 0.34 + Math.min(1, (z - edge) / 5) * 0.35;
          isBank = 0.65;
        }
      }

      if (cfg.mode !== 'coast' && z < -14) {
        const hk = Math.min(1, (-14 - z) / 26);
        y += (2.8 + Math.sin(x * 0.17 + 0.8) * 1.5) * hk * hk;
      }

      pos.setY(i, y);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.35 + z * 0.28);
      tmp.copy(cA).lerp(cB, patch * 0.55);
      if (isBed > 0.01) tmp.lerp(cBed, isBed);
      if (isBank > 0.01) tmp.lerp(cBank, isBank * 0.9);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }

    plane.setAttribute('color', new THREE.BufferAttribute(col, 3));
    plane.computeVertexNormals();
    return plane;
  });
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: grassGrainTexture() }));
}

function buildPier() {
  const g = new THREE.Group();
  const woodTex = cedarWoodTexture();
  const woodA = new THREE.MeshPhongMaterial({ color: '#cc925c', map: woodTex, specular: '#423020', shininess: 26 });
  const woodB = new THREE.MeshPhongMaterial({ color: '#be834e', map: woodTex, specular: '#3b2a1c', shininess: 24 });
  const postMat = new THREE.MeshPhongMaterial({ color: '#a86e42', map: woodTex, specular: '#322216', shininess: 18 });
  const plankGeo = geo('pierPlank', () => new THREE.BoxGeometry(3.8, 0.14, 0.42));
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(plankGeo, i % 2 ? woodA : woodB);
    p.position.set(0, 0.42, 3.45 + i * 0.46);
    g.add(p);
  }
  const postGeo = geo('pierPost', () => new THREE.CylinderGeometry(0.18, 0.2, 1.35, 10));
  for (const x of [-1.72, 1.72]) for (const z of [3.42, 5.1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 0.05, z);
    g.add(post);
  }
  return g;
}

export function createStageWorld(scene, renderer, spotId, { includePierProps = true } = {}) {
  const cfg = STAGE_CFG[spotId] || STAGE_CFG.forest_pond;
  const spot = spotById(spotId);
  const root = new THREE.Group();
  scene.add(root);

  const sky = createDynamicSky();
  scene.background = sky.tex;
  const fog = new THREE.Fog(cfg.fog, 16, 54);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#e4f4ff', spot.visual.ground, cfg.darkBase ? 0.65 : 0.96);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(cfg.darkBase ? '#9ab6f2' : '#ffefd2', cfg.darkBase ? 1.05 : 1.8);
  sun.position.set(-7, 13, 6);
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#d0ecff', cfg.darkBase ? 0.45 : 0.62);
  rim.position.set(6, 7, -14);
  scene.add(rim);

  const onReady = () => requestRender();

  // 地形 & 遠景の丘(海ステージ以外は連続地面を敷く)
  let farHillMat = null;
  if (cfg.mode !== 'ocean') {
    root.add(buildTerrainForMode(spotId, cfg));
    if (cfg.hill) {
      farHillMat = new THREE.MeshLambertMaterial({ color: cfg.hill });
      const hillGeo = geo('farHill', () => new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2));
      for (const [x, z, r, h] of [[-18, -40, 16, 7.2], [0, -44, 21, 8.6], [18, -40, 17, 7.6]]) {
        const m = new THREE.Mesh(hillGeo, farHillMat);
        m.position.set(x, -0.5, z);
        m.scale.set(r, h, r * 0.65);
        root.add(m);
      }
    }
  }

  // つややかな透明水面(さざ波バンプ＋光沢ハイライト)
  const watGeo = geo('stageWaterPlane', () => {
    const p = new THREE.PlaneGeometry(54, 54, 1, 1);
    p.rotateX(-Math.PI / 2);
    return p;
  });
  const watBump = waterBumpTexture().clone();
  watBump.needsUpdate = true;
  watBump.wrapS = watBump.wrapT = THREE.RepeatWrapping;
  watBump.repeat.set(7, 7);
  const watMat = new THREE.MeshPhongMaterial({
    color: cfg.water,
    specular: '#fff4d8',
    shininess: 105,
    bumpMap: watBump,
    bumpScale: 0.045,
    transparent: cfg.mode !== 'ocean',
    opacity: cfg.mode === 'ocean' ? 1.0 : 0.83,
  });
  const watMesh = new THREE.Mesh(watGeo, watMat);
  watMesh.position.set(0, -0.14, -14);
  root.add(watMesh);

  // 水面を流れる光の筋
  const sparkles = new THREE.Group();
  const sGeo = geo('brookSparkleStrip', () => {
    const p = new THREE.PlaneGeometry(0.42, 0.06);
    p.rotateX(-Math.PI / 2);
    return p;
  });
  const sMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.36, depthWrite: false });
  const strips = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(sGeo, sMat);
    const z0 = -16 + (i / 14) * 20;
    const x0 = Math.sin(i * 5.3) * (cfg.mode === 'ocean' ? 6.5 : 2.2);
    m.scale.set(0.7 + (i % 3) * 0.4, 1, 1);
    m.userData = { x0, z0 };
    sparkles.add(m);
    strips.push(m);
  }
  root.add(sparkles);

  // 手前の桟橋(海ステージは小舟の縁風プラットフォーム)＋ランタン＆バケツ(接地影＋光の輪)
  root.add(buildPier());
  if (includePierProps) {
    mountGlbAsset(root, PROP.pierProps, { position: [-1.18, 0.49, 3.62], rotation: [0, 0.25, 0], scale: 1.0, castShadow: false, receiveShadow: false, shadow: [0.58, 0.42, 0.48, 0.015], onReady });
  }
  const lanternHaloMat = new THREE.SpriteMaterial({
    map: warmGlowTexture(),
    color: '#ffd884',
    transparent: true,
    opacity: cfg.darkBase ? 0.75 : 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lanternHalo = new THREE.Sprite(lanternHaloMat);
  lanternHalo.position.set(-1.38, 0.88, 3.62);
  lanternHalo.scale.set(0.95, 0.95, 1);
  if (includePierProps) root.add(lanternHalo);

  // 各ステージ固有の立体ランドマーク・木・岩・花(全点に足元接地影つき)
  let boatRef = null;
  if (cfg.landmark) {
    mountGlbAsset(root, cfg.landmark.url, {
      position: cfg.landmark.pos,
      rotation: cfg.landmark.rot || [0, 0, 0],
      scale: cfg.landmark.scale || 1.0,
      castShadow: false, receiveShadow: false,
      shadow: [2.2, 2.0, 0.52, 0.03],
      onReady,
    });
  }
  if (cfg.boatPos) {
    boatRef = mountGlbAsset(root, PROP.boat, {
      position: cfg.boatPos,
      rotation: [0, 0.55, 0],
      scale: cfg.boatScale || 1.0,
      castShadow: false, receiveShadow: false, onReady,
    });
  }
  for (const [url, x, y, z, s] of (cfg.trees || [])) {
    mountGlbAsset(root, url, { position: [x, y, z], rotation: [0, (x * 1.7 + z) % 6.28, 0], scale: s, castShadow: false, receiveShadow: false, shadow: [1.1, 1.1, 0.5, 0.03], onReady });
  }
  for (const [x, y, z, s] of (cfg.rocks || [])) {
    mountGlbAsset(root, PROP.rockMoss, { position: [x, y, z], rotation: [0, (x * 2.1) % 6.28, 0], scale: s, castShadow: false, receiveShadow: false, shadow: [0.68, 0.68, 0.45, 0.02], onReady });
  }
  for (const [x, y, z, s] of (cfg.flowers || [])) {
    mountGlbAsset(root, PROP.flowerPatch, { position: [x, y, z], rotation: [0, (x * 3.1) % 6.28, 0], scale: s, castShadow: false, receiveShadow: false, shadow: [0.58, 0.58, 0.38, 0.02], onReady });
  }

  // 雲と夜の星・ランタン灯り
  const cloudGroup = new THREE.Group();
  const cldMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const cGeo = geo('clayCloudBall', () => new THREE.SphereGeometry(1, 10, 8));
  const clouds = [];
  for (const [x, y, z, s] of [[-7.2, 10.2, -24, 1.7], [5.8, 11.6, -28, 2.0], [0.8, 8.8, -32, 1.3]]) {
    const cg = new THREE.Group();
    for (const [ox, oy, oz, r] of [[0, 0, 0, 1], [-0.85, -0.22, 0, 0.72], [0.85, -0.2, 0, 0.74]]) {
      const b = new THREE.Mesh(cGeo, cldMat);
      b.position.set(ox, oy, oz); b.scale.set(r, r * 0.78, r * 0.72);
      cg.add(b);
    }
    cg.position.set(x, y, z); cg.scale.setScalar(s); cg.userData = { x0: x, s };
    cloudGroup.add(cg); clouds.push(cg);
  }
  root.add(cloudGroup);

  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for (let i = 0; i < 56; i++) sp.push(Math.sin(i * 12.3) * 26, 8 + (i * 7.7 % 14), -24 - (i * 5.3 % 18));
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff8d8', size: 0.24, transparent: true, opacity: cfg.darkBase ? 0.85 : 0, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.visible = !!cfg.darkBase;
  root.add(stars);

  const lanternLight = new THREE.PointLight('#ffb95a', cfg.darkBase ? 3.2 : 0, 7.5, 1.5);
  lanternLight.position.set(-1.35, 1.05, 3.65);
  lanternLight.visible = !!cfg.darkBase;
  root.add(lanternLight);

  const cDayT = new THREE.Color(cfg.skyTop), cDayM = new THREE.Color(cfg.skyMid), cDayB = new THREE.Color(cfg.skyBot);
  const cSetT = new THREE.Color('#5a6d9c'), cSetM = new THREE.Color('#e89e72'), cSetB = new THREE.Color('#ffd898');
  const cNgtT = new THREE.Color('#091326'), cNgtM = new THREE.Color('#132444'), cNgtB = new THREE.Color('#1e365c');
  const cDayFog = new THREE.Color(cfg.fog), cSetFog = new THREE.Color('#f4bc8a'), cNgtFog = new THREE.Color('#162846');
  const cDayWat = new THREE.Color(cfg.water), cSetWat = new THREE.Color('#5f8fa0'), cNgtWat = new THREE.Color('#143554');
  const t1 = new THREE.Color(), t2 = new THREE.Color(), t3 = new THREE.Color();

  let currentTod = -1;
  function setTimeOfDay(p) {
    if (cfg.darkBase) p = Math.max(0.75, p);
    p = Math.max(0, Math.min(1, p));
    if (Math.abs(p - currentTod) < 0.002) return;
    currentTod = p;
    const isSunset = p <= 0.5;
    const k = isSunset ? p / 0.5 : (p - 0.5) / 0.5;
    const blend = (a, b, c, out) => (isSunset ? out.copy(a).lerp(b, k) : out.copy(b).lerp(c, k));

    blend(cDayT, cSetT, cNgtT, t1);
    blend(cDayM, cSetM, cNgtM, t2);
    blend(cDayB, cSetB, cNgtB, t3);
    sky.paint(t1.getStyle(), t2.getStyle(), t3.getStyle());
    blend(cDayFog, cSetFog, cNgtFog, fog.color);
    blend(cDayWat, cSetWat, cNgtWat, watMat.color);
    if (farHillMat) farHillMat.color.copy(new THREE.Color(cfg.hill)).lerp(cNgtFog, Math.max(0, (p - 0.3) * 0.9));

    sun.intensity = isSunset ? 1.6 - k * 0.35 : 1.25 - k * 0.8;
    hemi.intensity = isSunset ? 1.15 - k * 0.25 : 0.9 - k * 0.45;
    const nightK = Math.max(0, (p - 0.45) / 0.55);
    starMat.opacity = nightK * 0.9;
    stars.visible = nightK > 0.02;
    lanternLight.intensity = Math.max(0, (p - 0.35) / 0.65) * 3.6;
    lanternLight.visible = lanternLight.intensity > 0.02;
    cloudGroup.visible = p < 0.88 && !cfg.darkBase;
  }
  setTimeOfDay(0);

  function update(t) {
    watMesh.position.y = -0.14 + Math.sin(t * 1.25) * 0.01;
    watBump.offset.set(Math.sin(t * 0.14) * 0.08, -t * 0.055);
    for (const s of strips) {
      let z = s.userData.z0 + ((t * 0.35) % 20);
      if (z > 4.0) z -= 20;
      s.position.set(s.userData.x0, -0.105, z);
    }
    if (boatRef) {
      boatRef.position.y = cfg.boatPos[1] + Math.sin(t * 1.3) * 0.05;
      boatRef.rotation.z = Math.sin(t * 1.0) * 0.04;
    }
    if (cloudGroup.visible) {
      for (const c of clouds) c.position.x = c.userData.x0 + Math.sin(t * 0.05 + c.userData.s) * 1.2;
    }
    if (lanternLight.visible) {
      const flick = Math.sin(t * 6.5) * 0.14;
      lanternLight.intensity = Math.max(0.55, (currentTod - 0.25) / 0.75 * 3.6) + flick;
      lanternHaloMat.opacity = 0.36 + Math.max(0, (currentTod - 0.18) / 0.82) * 0.5;
    }
  }

  function dispose() {
    sky.tex.dispose();
    watBump.dispose();
    lanternHaloMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    sMat.dispose();
    cldMat.dispose();
    watMat.dispose();
    farHillMat?.dispose();
  }

  return { root, setTimeOfDay, update, dispose };
}
