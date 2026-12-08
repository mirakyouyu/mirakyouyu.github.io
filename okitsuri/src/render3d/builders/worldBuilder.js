// 環境:空・霧・水面・岸。釣り場ごとのジオラマ。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { geo, lambert, basic } from '../sharedAssets.js';
import { markShared } from '../dispose.js';
import { getGeneration } from '../stage3d.js';
import * as P from './propBuilder.js';
import { mergeStatic } from '../mergeStatic.js';

// ゆらぐ水面(頂点を少しずつ上下させる)。update(t) を呼ぶ
export function water({ w = 12, d = 10, seg = 10, color = '#3d8fb0', opacity = 0.92, amp = 0.04 } = {}) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg).toNonIndexed();
  g.rotateX(-Math.PI / 2);
  const base = g.attributes.position.array.slice();
  // 空を映すつやのある水(面ごとに光を拾って、ローポリの水面がきらめく)
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, transparent: opacity < 1, opacity, roughness: 0.22, metalness: 0.05, envMapIntensity: 0.55 });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.update = (t) => {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) p[i + 1] = base[i + 1] + Math.sin(base[i] * 1.3 + t * 0.9) * amp + Math.cos(base[i + 2] * 1.1 + t * 0.7) * amp;
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  return mesh;
}

// 岸(水の縁を囲う低い台地)
function bank(color, shape) {
  const g = new THREE.Group();
  const top = lambert(color), side = lambert(new THREE.Color(color).multiplyScalar(0.72).getStyle());
  const bx = geo('bankBox', () => new THREE.BoxGeometry(1, 1, 1));
  for (const [x, z, w, d] of shape) {
    const b = new THREE.Mesh(bx, side); b.position.set(x, 0.03, z); b.scale.set(w, 0.46, d); g.add(b);
    const t = new THREE.Mesh(bx, top); t.position.set(x, 0.27, z); t.scale.set(w, 0.04, d); g.add(t);
  }
  return g;
}

// 空のグラデーション(上は濃い青、地平線は白っぽく)。釣り場の色ごとに1枚作って使い回す
const skyCache = new Map();
function skyColors(sky) {
  const c = new THREE.Color(sky);
  const top = c.clone().offsetHSL(0, 0.05, -0.16), horizon = c.clone().lerp(new THREE.Color('#ffffff'), 0.28);
  return { top, mid: c, horizon };
}
function skyTexture(sky) {
  if (skyCache.has(sky)) return skyCache.get(sky);
  const { top, mid, horizon } = skyColors(sky);
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const ctx = cv.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top.getStyle()); g.addColorStop(0.55, mid.getStyle()); g.addColorStop(1, horizon.getStyle());
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  const t = markShared(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace;
  skyCache.set(sky, t);
  return t;
}
// 水に映す空(上半分が空、下半分が地面の色)。描画がリセットされたら作り直す
const envCache = new Map();
export function skyEnvironment(renderer, sky, ground = '#4a6b48') {
  const key = `${sky}:${ground}:${getGeneration()}`;
  if (envCache.has(key)) return envCache.get(key);
  const { top, horizon } = skyColors(sky);
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32;
  const ctx = cv.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, top.getStyle()); g.addColorStop(0.48, horizon.getStyle()); g.addColorStop(0.52, new THREE.Color(ground).getStyle()); g.addColorStop(1, new THREE.Color(ground).multiplyScalar(0.5).getStyle());
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 32);
  const eq = new THREE.CanvasTexture(cv); eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = markShared(pm.fromEquirectangular(eq).texture);
  pm.dispose(); eq.dispose();
  envCache.set(key, env);
  return env;
}

export function setSky(scene, { sky, fog, near = 10, far = 30 }) {
  scene.background = skyTexture(sky);
  scene.fog = new THREE.Fog(fog || skyColors(sky).horizon, near, far);
}

const place = (g, o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); g.add(o); return o; };

// 釣り場のジオラマ
export function diorama(spotId) {
  const g = new THREE.Group();
  const updaters = [];
  const keep = new Set();
  const spot = spotById(spotId);
  const V = spot.visual;
  if (spotId === 'forest_pond') {
    const w = water({ w: 7, d: 5.5, color: '#2f7f74', amp: 0.03 });
    w.position.set(0, -0.1, 0.4); g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank('#5f9a48', [[-4.6, 0.5, 2.4, 9], [4.6, 0.5, 2.4, 9], [0, -3.6, 12, 2.6], [0, 4.4, 12, 2]]));
    for (let i = 0; i < 4; i++) place(g, P.lilyPad({ s: 0.3 + (i % 2) * 0.12 }), -1.6 + i * 1.0, -0.06, -0.6 + (i % 2) * 1.2);
    place(g, P.lotus(), -0.6, -0.04, 0.6);
    place(g, P.rock({ s: 0.55, color: '#8c958c', moss: true }), -2.8, 0.25, -1.6);
    place(g, P.rock({ s: 0.35, color: '#9aa39a', moss: true }), 2.6, 0.25, 1.4);
    place(g, P.pier({ len: 1.6 }), 2.0, 0.15, 3.1, 0);
    const trees = [[-3.4, -2.6, 'c', 2.4], [-2.2, -3.2, 'b', 1.8], [-0.6, -3.4, 'c', 2.8], [1.2, -3.2, 'c', 2.2], [2.8, -2.8, 'b', 2], [3.6, -1.2, 'c', 2.4], [-3.8, 0.6, 'b', 1.6], [3.8, 1.2, 'c', 2]];
    for (const [x, z, k, h] of trees) place(g, k === 'c' ? P.conifer({ h }) : P.broadleaf({ h, color: '#4f9a46' }), x, 0.3, z);
    for (let i = 0; i < 6; i++) place(g, P.grass({ color: '#5aa84a' }), -3.2 + i * 1.3, 0.3, 2.2 + (i % 2) * 0.4);
  } else if (spotId === 'brook') {
    // 家の前の小川:手前から奥へ流れる帯状の水
    const w = water({ w: 3.2, d: 12, color: '#4aa8c8', amp: 0.035 });
    w.position.set(0, -0.1, -1); w.rotation.y = 0.12; g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank('#7cc35e', [[-3.6, -1, 4.2, 14], [3.6, -1, 4.2, 14]]));
    place(g, P.broadleaf({ h: 1.8 }), 3.5, 0.3, -0.4);
    place(g, P.broadleaf({ h: 1.4, color: '#6cb85a' }), 3.2, 0.3, 0.8);
    place(g, P.stump(), 2.2, 0.3, 1.6);
    place(g, P.pier({ len: 1.2 }), -1.75, 0.05, 1.8, Math.PI / 2);
    place(g, P.rock({ s: 0.4 }), -2.2, 0.3, -0.4);
    place(g, P.rock({ s: 0.28, color: '#b0b4b0' }), -1.5, 0.1, -2.2);
    place(g, P.rock({ s: 0.3 }), 1.5, 0.05, -3.4);
    for (let i = 0; i < 5; i++) place(g, P.grass(), -2.6 + (i % 2) * 0.5, 0.3, 1.0 - i * 1.1);
    for (let i = 0; i < 4; i++) place(g, P.grass(), 1.9 + (i % 2) * 0.6, 0.3, -2.4 + i * 1.3);
    // 奥の道(次の釣り場へ)
    const path = new THREE.Mesh(geo('pathBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#c9a46a'));
    path.position.set(2.6, 0.31, -4.2); path.scale.set(1.2, 0.02, 3.4); g.add(path);
    place(g, P.conifer({ h: 2.2 }), 4.2, 0.3, -5.4);
    place(g, P.conifer({ h: 2.6 }), 1.0, 0.3, -6.2);
    place(g, P.broadleaf({ h: 2 }), -2.6, 0.3, -5.6);
  } else if (spot.diorama === 'river') {
    // 渓流:岩の多い細い流れと針葉樹
    const w = water({ w: 2.6, d: 12, color: V.water, amp: 0.05 });
    w.position.set(0, -0.1, -1); w.rotation.y = -0.1; g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank(V.bank, [[-3.4, -1, 4.2, 14], [3.4, -1, 4.2, 14]]));
    const rocks = [[-1.6, 0.25, 0.6, 0.5], [1.5, 0.25, -0.8, 0.6], [-0.5, -0.05, -1.6, 0.3], [0.6, -0.05, 0.9, 0.25], [-1.9, 0.3, -2.8, 0.7], [1.8, 0.3, 1.8, 0.45], [0.2, -0.05, -3.6, 0.35]];
    for (const [x, y, z, r] of rocks) place(g, P.rock({ s: r, color: V.rock, moss: r > 0.4 }), x, y, z);
    const trees = [[-3.2, 0.6, 2.4], [-2.6, -2.2, 2.8], [-3.6, -4.6, 3], [3.0, 0.2, 2.6], [3.4, -2.6, 3.2], [2.6, -5.0, 2.8], [-1.2, -6, 3.2], [1.0, -6.4, 2.6]];
    for (const [x, z, h] of trees) place(g, P.conifer({ h, color: V.tree }), x, 0.3, z);
    for (let i = 0; i < 4; i++) place(g, P.grass({ color: V.bank }), -2.4 + (i % 2) * 0.4, 0.3, 1.8 - i * 1.4);
  } else if (spot.diorama === 'lake') {
    // 山の湖:広い水面と奥の山並み
    const w = water({ w: 9, d: 7, color: V.water, amp: 0.025 });
    w.position.set(0, -0.1, -0.6); g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank(V.bank, [[-5.6, 0, 2.4, 10], [5.6, 0, 2.4, 10], [0, 4.0, 13, 2]]));
    const mt = lambert(V.mountain), snow = lambert('#f4f8fb');
    for (const [x, z, h, r] of [[-4.5, -7, 4.2, 2.6], [-1.2, -8, 5.4, 3.2], [2.4, -7.4, 4.6, 2.8], [5.4, -6.6, 3.6, 2.2]]) {
      const m = new THREE.Mesh(geo('cone5', () => new THREE.ConeGeometry(1, 1, 5)), mt); m.position.set(x, h / 2 - 0.2, z); m.scale.set(r, h, r); g.add(m);
      const c = new THREE.Mesh(geo('cone5', () => new THREE.ConeGeometry(1, 1, 5)), snow); c.position.set(x, h - 0.2 - h * 0.14, z); c.scale.set(r * 0.29, h * 0.29, r * 0.29); g.add(c);
    }
    for (const [x, z, h] of [[-4.8, -2, 2.2], [-4.4, 1.4, 1.8], [4.6, -1.6, 2.4], [5, 1.8, 2], [-3.6, -3.8, 2.6], [3.8, -3.6, 2.2]]) place(g, P.conifer({ h, color: V.tree }), x, 0.3, z);
    place(g, P.pier({ len: 2.2 }), 1.6, 0.15, 2.9, 0);
    place(g, P.rock({ s: 0.4, color: '#9aa4a8' }), -2.8, -0.05, 1.6);
  } else if (spot.diorama === 'coast') {
    // 海辺の岩場:手前に岩と砂浜、奥は海
    const w = water({ w: 18, d: 12, color: V.water, amp: 0.07 });
    w.position.set(0, -0.15, -2.5); g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank(V.ground, [[0, 4.2, 14, 2.6], [-5.8, 1.6, 2.6, 3]]));
    const rocks = [[-3.4, 0.3, 2.4, 0.9], [-1.6, 0.1, 2.6, 0.6], [2.2, 0.2, 2.2, 0.8], [3.8, 0.3, 1.4, 0.7], [-4.6, 0.2, 0.2, 0.7], [0.8, -0.1, 0.4, 0.45], [-0.9, -0.1, -1.2, 0.35], [4.6, 0, -2.4, 1.0], [-5.0, 0, -3.6, 1.2]];
    for (const [x, y, z, r] of rocks) place(g, P.rock({ s: r, color: V.rock }), x, y, z);
    place(g, P.pier({ len: 2.4 }), 0.2, 0.05, 1.6, 0);
    place(g, P.bucket(), -2.6, 0.32, 3.6, 0, 0.6);
  } else if (spot.diorama === 'ocean') {
    // 沖・遠洋・深海:見渡すかぎりの海と、手前に小舟のへり
    const w = water({ w: 22, d: 16, seg: 12, color: V.water, amp: 0.06 * (V.waves || 1) });
    w.position.set(0, -0.15, -3); g.add(w); keep.add(w); updaters.push(w.userData.update);
    const wood = lambert(V.boat), dark = lambert(new THREE.Color(V.boat).multiplyScalar(0.7).getStyle());
    const bx = geo('bankBox', () => new THREE.BoxGeometry(1, 1, 1));
    for (const [x, z, w2, d2, m] of [[0, 4.4, 7, 0.4, wood], [-3.3, 3.4, 0.4, 2.2, wood], [3.3, 3.4, 0.4, 2.2, wood], [0, 3.7, 6.2, 1.6, dark]]) {
      const b = new THREE.Mesh(bx, m); b.position.set(x, m === dark ? -0.05 : 0.15, z); b.scale.set(w2, m === dark ? 0.1 : 0.5, d2); g.add(b);
    }
    place(g, P.bucket(), -2.2, 0.15, 3.7, 0, 0.6);
    if (V.dark) {
      // 深海:ぼんやり光る点
      for (let i = 0; i < 10; i++) { const o = new THREE.Mesh(geo('ico0', () => new THREE.IcosahedronGeometry(1, 0)), basic(i % 2 ? '#7ad8ff' : '#b88aff')); o.position.set(-6 + (i * 37 % 12), -0.05, -1 - (i * 53 % 9)); o.scale.setScalar(0.06 + (i % 3) * 0.03); g.add(o); }
    } else {
      // 遠くの島
      const isl = new THREE.Mesh(geo('cone5', () => new THREE.ConeGeometry(1, 1, 5)), lambert('#5f9a58'));
      isl.position.set(-6, 0.3, -10); isl.scale.set(2.4, 1.2, 1.4); g.add(isl);
    }
  } else {
    // 伝説の場所:エメラルドの水と浮かぶ岩
    const w = water({ w: 10, d: 8, color: V.water, amp: 0.035 });
    w.position.set(0, -0.1, -0.6); g.add(w); keep.add(w); updaters.push(w.userData.update);
    g.add(bank(V.ground, [[-5.6, 0, 2.4, 10], [5.6, 0, 2.4, 10], [0, 4.0, 13, 2]]));
    const crystal = lambert('#e8d8ff', { emissive: '#8a6ad8', emissiveIntensity: 0.4 });
    for (const [x, y, z, r] of [[-3.0, 2.2, -4, 0.8], [2.8, 2.8, -5, 1.0], [0.2, 3.6, -7, 1.2], [-5.2, 1.6, -2, 0.6], [5.0, 1.8, -2.4, 0.7]]) {
      const rk = place(g, P.rock({ s: r, color: V.rock }), x, y, z);
      const c = new THREE.Mesh(geo('cone5', () => new THREE.ConeGeometry(1, 1, 5)), crystal); c.position.set(x, y + r * 0.9, z); c.scale.set(r * 0.25, r * 0.9, r * 0.25); g.add(c);
    }
    for (const [x, z] of [[-4.6, 1.4], [4.6, 1.2], [-4.2, -1.6], [4.2, -1.8]]) place(g, P.broadleaf({ h: 1.8, color: '#f0a8c8' }), x, 0.3, z);
    for (let i = 0; i < 4; i++) place(g, P.lotus(), -1.8 + i * 1.2, -0.04, -0.6 + (i % 2) * 1.0);
  }
  mergeStatic(g, keep);
  g.userData.update = (t) => updaters.forEach((u) => u(t));
  return g;
}

// 水の中をゆっくり回る魚影
export function fishShadow(radius = 1.2, speed = 0.4, y = -0.2) {
  const m = new THREE.Mesh(geo('shadowFish', () => { const c = new THREE.ConeGeometry(0.12, 0.5, 4); c.rotateZ(-Math.PI / 2); return c; }), basic('#0b2a33', { transparent: true, opacity: 0.45, depthWrite: false }));
  m.position.y = y;
  const off = Math.random() * 6;
  m.userData.update = (t, cx = 0, cz = 0) => {
    const a = t * speed + off;
    m.position.x = cx + Math.cos(a) * radius; m.position.z = cz + Math.sin(a) * radius * 0.7;
    m.rotation.y = -a - Math.PI / 2 * Math.sign(speed);
  };
  return m;
}
