// 釣り場の「浮かぶ箱庭」:土の断面が見える島に、水・木・草花をのせる。
// のっぺり・カクカクに見えないように:やわらかい陰影(頂点の明暗)・本物の影・水の断面と波の線・白い泡の縁。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { geo, soft } from '../sharedAssets.js';
import { markShared } from '../dispose.js';
import { getGeneration } from '../stage3d.js';
import { mergeStatic } from '../mergeStatic.js';
import * as P from './propBuilder.js';

export const ISLAND = { w: 6.8, d: 8.8, depth: 1.5, surf: -0.16 };
const HW = ISLAND.w / 2, HD = ISLAND.d / 2;

// 決まった並びの乱数(毎回同じ景色になる)
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 角の丸い四角の輪郭(x, z の点列。反時計回り)
function roundRect(w, d, r, n = 5) {
  const pts = [];
  const cs = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, Math.PI / 2], [-w / 2 + r, -d / 2 + r, Math.PI], [w / 2 - r, -d / 2 + r, Math.PI * 1.5]];
  for (const [cx, cz, a0] of cs) for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return pts;
}
// 点列(x, z)→ 形。z は奥がマイナスなので、形の y には -z を入れる
const toShape = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));

// 形を厚みのある板にする(上面が top、下面が bottom)
function slab(shape, top, bottom, bevel = 0.07) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: top - bottom - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bottom + bevel, 0);
  return g.toNonIndexed();
}

// 地面:上は草(まだら)、縁から下は土の層。頂点色で塗る
function paintLand(g, { grass, dirt, sand = null, seed = 1 }) {
  const p = g.attributes.position, n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const gc = sand && sand === grass ? new THREE.Color(grass) : new THREE.Color(grass).offsetHSL(0, -0.1, -0.02), dc = new THREE.Color(dirt), dark = new THREE.Color(dirt).multiplyScalar(0.55), c = new THREE.Color();
  const sc = sand ? new THREE.Color(sand) : null;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (n.getY(i) > 0.6 && y > -0.3) {
      // 草のまだら(大きなむら+小さなむら)
      const v = Math.sin(x * 1.3 + seed) * Math.cos(z * 1.1 - seed) * 0.5 + Math.sin(x * 4.1 + z * 3.3) * 0.25;
      c.copy(gc).offsetHSL(0.018 * v, 0.04 * v, 0.07 * v);
    } else if (y > -0.2) {
      c.copy(gc).multiplyScalar(0.8); // 草のふち
    } else {
      const k = Math.min(1, (-y - 0.2) / (ISLAND.depth - 0.2));
      c.copy(dc).lerp(dark, k * 0.85);
      if (Math.abs(Math.sin(y * 9)) > 0.93) c.multiplyScalar(0.86); // 地層のすじ
    }
    if (sc && y < -0.3 && y > -0.75) c.copy(sc); // 砂の層(川底・池底のまわり)
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// 水の断面:上は明るく、深いほど濃い
function paintWater(g, color) {
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const top = new THREE.Color(color).offsetHSL(0, -0.05, 0.03), deep = new THREE.Color(color).multiplyScalar(0.45), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.min(1, Math.max(0, (ISLAND.surf - p.getY(i)) / (ISLAND.depth * 0.9)));
    c.copy(top).lerp(deep, k);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// 水面の波線の模様(白い線がゆっくり流れる)
let waveTex = null, waveGen = -1;
function waveTexture() {
  if (waveTex && waveGen === getGeneration()) return waveTex;
  waveGen = getGeneration();
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineCap = 'round';
  const r = rng(7);
  for (let i = 0; i < 26; i++) {
    const x = r() * 256, y = r() * 256, len = 14 + r() * 26;
    ctx.lineWidth = 2 + r() * 2.5;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) { const t = k / 8; const px = x + t * len, py = y + Math.sin(t * Math.PI * 2) * 2.5; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    // はみ出た分を反対側にも描いて、つなぎ目を消す
    if (x + len > 256) { ctx.beginPath(); for (let k = 0; k <= 8; k++) { const t = k / 8; const px = x - 256 + t * len, py = y + Math.sin(t * Math.PI * 2) * 2.5; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  }
  waveTex = markShared(new THREE.CanvasTexture(cv));
  waveTex.wrapS = waveTex.wrapT = THREE.RepeatWrapping;
  return waveTex;
}

// 帯(岸ぞいの白い泡)。pts は岸の線、side は水のある側(+1 / -1)
function ribbon(pts, width, side = 1) {
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width * side, nz = (dx / l) * width * side;
    const a = [x0, 0, z0], b = [x1, 0, z1], c = [x1 + nx, 0, z1 + nz], d = [x0 + nx, 0, z0 + nz];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// 水:断面つきの水の塊+波線+泡。shapePts は水の輪郭、foams は泡の線
function waterBody(g, keep, updaters, shapePts, { color, bottom, foams = [], flow = [0, 0.02] }) {
  const shape = toShape(shapePts);
  const body = new THREE.Mesh(paintWater(slab(shape, ISLAND.surf, bottom, 0), color),
    new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.9, roughness: 0.15, metalness: 0, envMapIntensity: 0.5 }));
  body.receiveShadow = true; body.userData.noCast = true;
  g.add(body); keep.add(body);
  // 波線
  const sg = new THREE.ShapeGeometry(shape); sg.rotateX(-Math.PI / 2);
  const tex = waveTexture().clone(); tex.repeat.set(0.32, 0.32); tex.needsUpdate = true;
  const lines = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.32, depthWrite: false, color: '#ffffff' }));
  lines.position.y = ISLAND.surf + 0.012; lines.renderOrder = 2; lines.userData.noCast = true;
  g.add(lines); keep.add(lines);
  // 泡
  const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  for (const [pts, side] of foams) {
    const f = new THREE.Mesh(ribbon(pts, 0.11, side), foamMat);
    f.position.y = ISLAND.surf + 0.02; f.renderOrder = 3; f.userData.noCast = true;
    g.add(f); keep.add(f);
  }
  updaters.push((t) => {
    tex.offset.set(t * flow[0], t * flow[1]);
    foamMat.opacity = 0.62 + Math.sin(t * 1.6) * 0.14;
  });
}

// 島の上に物をばらまく(ok(x, z) が true の場所だけ)
function scatter(g, r, n, ok, make) {
  let placed = 0, tries = 0;
  while (placed < n && tries++ < n * 30) {
    const x = (r() * 2 - 1) * (HW - 0.35), z = (r() * 2 - 1) * (HD - 0.35);
    if (!ok(x, z)) continue;
    const o = make(r, x, z); if (!o) continue;
    o.position.set(x, o.position.y, z); o.rotation.y = r() * Math.PI * 2;
    g.add(o); placed++;
  }
}
const put = (g, o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); g.add(o); return o; };

// 川の島:手前から奥へ流れる川で、島が左右に分かれる
function riverIsland(g, keep, updaters, V, { width = 2.0, amp = 0.55, seed = 3, rocks = 0 }) {
  const cx = (z) => Math.sin(z * 0.55 + seed) * amp;
  const outline = roundRect(ISLAND.w, ISLAND.d, 0.7);
  const N = 22, bankL = [], bankR = [];
  for (let i = 0; i <= N; i++) { const z = -HD + (i / N) * ISLAND.d; bankL.push([cx(z) - width / 2, z]); bankR.push([cx(z) + width / 2, z]); }
  // 左の陸:外周の左側(手前→奥)+左岸(奥→手前)。右の陸:右岸(手前→奥)+外周の右側(奥→手前)
  const L = [...outline.slice(6, 18).filter(([x, z]) => x < cx(z) - width / 2), ...bankL.slice()];
  const R = [...bankR.slice().reverse(), ...[...outline.slice(18), ...outline.slice(0, 6)].filter(([x, z]) => x > cx(z) + width / 2)];
  const land = { grass: V.ground, dirt: '#9a6b45', sand: '#d9c08a' };
  for (const pts of [L, R]) {
    const m = new THREE.Mesh(paintLand(slab(toShape(pts.slice().reverse()), 0, -ISLAND.depth), land), soft('#ffffff'));
    g.add(m);
  }
  // 川底
  const river = [...bankL, ...bankR.slice().reverse()];
  const bed = new THREE.Mesh(paintLand(slab(toShape(river.slice().reverse()), -0.62, -ISLAND.depth, 0.03), { grass: '#cdb37e', dirt: '#9a6b45', sand: '#cdb37e' }), soft('#ffffff'));
  g.add(bed);
  waterBody(g, keep, updaters, river.slice().reverse(), { color: V.water, bottom: -0.62, foams: [[bankL, -1], [bankR, 1]], flow: [0, 0.035] });
  // 川の中の石
  const r = rng(seed * 11);
  for (let i = 0; i < rocks; i++) { const z = -HD + 0.8 + r() * (ISLAND.d - 1.6); if (Math.abs(z - 1.6) < 0.8) continue; /* 桟橋の下はさける */ put(g, P.softRock({ s: 0.18 + r() * 0.22, color: V.rock || '#a3a8a6' }), cx(z) + (r() - 0.5) * width * 0.7, ISLAND.surf - 0.05, z, r() * 6); }
  const onLand = (x, z) => Math.abs(x - cx(z)) > width / 2 + 0.35;
  return { onLand, bankL, bankR, cx };
}

// 池の島:外周いっぱいの陸に、池の穴
function pondIsland(g, keep, updaters, V, { rx = 2.0, rz = 2.4, ox = 0, oz = 0.2, seed = 5, sand = '#d9c08a' }) {
  const outline = roundRect(ISLAND.w, ISLAND.d, 0.7);
  const N = 28, pond = [];
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const k = 1 + Math.sin(a * 3 + seed) * 0.08 + Math.cos(a * 2 - seed) * 0.06; pond.push([ox + Math.cos(a) * rx * k, oz + Math.sin(a) * rz * k]); }
  const shape = toShape(outline);
  shape.holes.push(new THREE.Path(pond.slice().reverse().map(([x, z]) => new THREE.Vector2(x, -z))));
  g.add(new THREE.Mesh(paintLand(slab(shape, 0, -ISLAND.depth), { grass: V.ground, dirt: '#9a6b45', sand }), soft('#ffffff')));
  g.add(new THREE.Mesh(paintLand(slab(toShape(pond), -0.7, -ISLAND.depth, 0.03), { grass: '#b8a070', dirt: '#9a6b45', sand: '#b8a070' }), soft('#ffffff')));
  waterBody(g, keep, updaters, pond, { color: V.water, bottom: -0.7, foams: [[[...pond, pond[0]], 1]], flow: [0.01, 0.012] });
  const inside = (x, z, m = 0) => { const dx = (x - ox) / (rx + m), dz = (z - oz) / (rz + m); return dx * dx + dz * dz < 1; };
  return { onLand: (x, z) => !inside(x, z, 0.45), inPond: (x, z) => inside(x, z, -0.4) };
}

// 海の島:手前が砂浜、奥が海
function coastIsland(g, keep, updaters, V) {
  const outline = roundRect(ISLAND.w, ISLAND.d, 0.7);
  const shore = (x) => 0.9 + Math.sin(x * 1.2 + 1) * 0.45;
  const N = 20, line = [];
  for (let i = 0; i <= N; i++) { const x = -HW + (i / N) * ISLAND.w; line.push([x, shore(x)]); }
  // 手前側の外周(角を含む)を左→右の順で
  const front = outline.filter(([x, z]) => z > shore(x)).sort((a, b) => a[0] - b[0]);
  const L = [...front.slice().reverse(), ...line.slice()]; // 右下→左下→(岸)左→右
  g.add(new THREE.Mesh(paintLand(slab(toShape(L.slice().reverse()), 0, -ISLAND.depth), { grass: '#e6d2a0', dirt: '#a07a52', sand: '#e6d2a0' }), soft('#ffffff')));
  const back = outline.filter(([x, z]) => z < shore(x)).sort((a, b) => b[0] - a[0]);
  const sea = [...line.slice(), ...back]; // 左→右(岸)、右奥→左奥
  g.add(new THREE.Mesh(paintLand(slab(toShape(sea.slice().reverse()), -1.0, -ISLAND.depth, 0.03), { grass: '#c9b88a', dirt: '#8a6a4a', sand: '#c9b88a' }), soft('#ffffff')));
  waterBody(g, keep, updaters, sea.slice().reverse(), { color: V.water, bottom: -1.0, foams: [[line, -1]], flow: [0.01, 0.03] });
  return { onLand: (x, z) => z > shore(x) + 0.35, onSea: (x, z) => z < shore(x) - 0.5 };
}

// 海だけの島(沖・遠洋・深海):水の塊に船
function oceanIsland(g, keep, updaters, V) {
  const outline = roundRect(ISLAND.w, ISLAND.d, 0.7);
  waterBody(g, keep, updaters, outline, { color: V.water, bottom: -ISLAND.depth, foams: [], flow: [0.012, 0.04] });
}

// 釣り場の箱庭を作る
export function island(spotId) {
  const g = new THREE.Group();
  const keep = new Set(); const updaters = [];
  const spot = spotById(spotId); const V = spot.visual;
  const r = rng(spotId.length * 97 + spotId.charCodeAt(0));
  const flowers = ['#ffffff', '#ffe066', '#ff9ec4', '#bfa6ff'];
  const deco = (onLand, { trees = [], tuft = 40, flower = 22, pebble = 6, treeColor = V.tree || '#4f9a46' } = {}) => {
    for (const [kind, x, z, h] of trees) if (onLand(x, z)) put(g, kind === 'pine' ? P.softPine({ h, color: treeColor }) : kind === 'bush' ? P.bush({ s: h, color: treeColor }) : P.softTree({ h, color: treeColor }), x, 0, z, r() * 6);
    scatter(g, r, tuft, onLand, () => P.tuft({ color: new THREE.Color(V.ground).offsetHSL(0, 0, -0.06).getStyle() }));
    scatter(g, r, flower, onLand, (rr) => P.flower({ color: flowers[Math.floor(rr() * flowers.length)] }));
    scatter(g, r, pebble, onLand, (rr) => P.softRock({ s: 0.08 + rr() * 0.1, color: '#b8bcb8' }));
  };
  if (spot.diorama === 'river') {
    const stream = spotId === 'stream';
    const { onLand, cx } = riverIsland(g, keep, updaters, V, { width: stream ? 1.6 : 2.0, amp: stream ? 0.4 : 0.6, seed: stream ? 7 : 3, rocks: stream ? 9 : 3 });
    const T = stream
      ? [['pine', -2.7, -3.4, 2.4], ['pine', -2.2, -1.2, 2.0], ['pine', 2.6, -3.0, 2.6], ['pine', 2.8, -0.4, 2.0], ['pine', -2.8, 1.6, 1.8], ['bush', 2.5, 2.4, 0.5], ['pine', 1.8, -3.8, 1.8]]
      : [['tree', 2.5, -2.6, 2.0], ['tree', -2.6, -3.2, 1.8], ['tree', 2.8, 0.6, 1.5], ['bush', -2.6, 0.4, 0.55], ['bush', 2.2, 2.6, 0.45], ['pine', -2.2, -1.4, 1.7]];
    deco(onLand, { trees: T, treeColor: stream ? (V.tree || '#3f7d4a') : '#5aa84a' });
    if (!stream) { put(g, P.pier({ len: 1.2 }), cx(1.6) - 0.85, 0.02, 1.6, -Math.PI / 2); put(g, P.stump(), 2.0, 0, 1.4); }
    if (stream) for (const [x, z, s] of [[-1.9, 0.2, 0.42], [2.0, -1.8, 0.5], [-1.7, -2.6, 0.32]]) if (onLand(x, z)) put(g, P.softRock({ s, color: V.rock, moss: true }), x, 0, z);
  } else if (spot.diorama === 'lake' || spot.diorama === 'legend') {
    const legend = spot.diorama === 'legend';
    const big = spotId === 'mountain_lake';
    const { onLand, inPond } = pondIsland(g, keep, updaters, V, { rx: big ? 2.4 : 1.9, rz: big ? 2.6 : 2.2, oz: big ? 0.6 : 0.3, seed: legend ? 2 : big ? 8 : 5 });
    const T = [['tree', -2.6, -3.3, 1.9], ['pine', -1.0, -3.7, 2.2], ['tree', 1.4, -3.5, 1.7], ['pine', 2.7, -2.8, 2.3], ['bush', -2.7, 1.2, 0.5], ['tree', 2.8, 0.8, 1.5], ['bush', 2.7, 3.3, 0.45], ['pine', -2.7, -1.2, 1.8]];
    deco(onLand, { trees: T, treeColor: legend ? '#f0a8c8' : (V.tree || '#4f9a46') });
    scatter(g, r, 5, inPond, (rr) => { const o = P.lilyPad({ s: 0.2 + rr() * 0.12 }); o.position.y = ISLAND.surf + 0.03; return o; });
    scatter(g, r, legend ? 4 : 2, inPond, () => { const o = P.lotus(); o.position.y = ISLAND.surf; return o; });
    scatter(g, r, 4, (x, z) => onLand(x, z) && !onLand(x * 0.85, z * 0.85), () => P.reeds());
    put(g, P.pier({ len: 1.4 }), 1.1, 0.02, 3.2, 0);
    if (big) for (const [x, z, h, s] of [[-1.8, -4.6, 3.2, 1.8], [0.6, -5.4, 4.2, 2.2], [2.6, -4.8, 3.0, 1.6]]) put(g, P.mountain({ h, s, color: V.mountain }), x, -0.6, z);
    if (legend) for (const [x, y, z, s] of [[-2.3, 1.1, -2.8, 0.45], [2.2, 1.4, -3.2, 0.55], [0.3, 1.7, -4.6, 0.6]]) put(g, P.crystalRock({ s, color: V.rock }), x, y, z);
  } else if (spot.diorama === 'coast') {
    const { onLand, onSea } = coastIsland(g, keep, updaters, V);
    for (const [x, z, s] of [[-2.4, 2.6, 0.7], [2.5, 2.0, 0.55], [-1.2, 3.6, 0.35], [2.0, -1.4, 0.8], [-2.2, -2.4, 1.0], [0.6, -3.2, 0.5]]) put(g, P.softRock({ s, color: V.rock }), x, onLand(x, z) ? 0 : ISLAND.surf - 0.2, z);
    scatter(g, r, 8, onLand, (rr) => P.softRock({ s: 0.07 + rr() * 0.08, color: '#e8dcc0' }));
    scatter(g, r, 4, onLand, () => P.shell());
    put(g, P.pier({ len: 2.0 }), 0.6, 0.02, 1.9, 0);
    put(g, P.bucket(), -1.2, 0, 2.4, 0, 0.45);
    void onSea;
  } else {
    oceanIsland(g, keep, updaters, V);
    put(g, P.boat({ color: V.boat }), 0.2, ISLAND.surf - 0.18, 1.5, 0.25, 1.3);
    if (V.dark) for (let i = 0; i < 10; i++) { const o = P.glowDot(i % 2 ? '#7ad8ff' : '#b88aff'); o.position.set(-2.6 + (i * 37 % 52) / 10, -0.5 - (i % 4) * 0.25, -3.4 + (i * 53 % 50) / 10); g.add(o); }
    else for (const [x, z] of [[-1.6, -2.2], [1.8, -0.6], [-0.4, 0.4]]) { const o = P.buoy(); o.position.set(x, ISLAND.surf, z); g.add(o); keep.add(o); updaters.push((t) => { o.position.y = ISLAND.surf + Math.sin(t * 1.3 + x) * 0.04; o.rotation.z = Math.sin(t + z) * 0.08; }); }
  }
  mergeStatic(g, keep);
  g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.userData.noCast && !o.material.transparent; } });
  g.userData.update = (t) => updaters.forEach((u) => u(t));
  return g;
}

// 島の下に浮かぶ雲(ふわっと浮いて見せる)
export function cloudsUnder(color = '#ffffff') {
  const g = new THREE.Group();
  const m = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.9 });
  const s = geo('ico2', () => new THREE.IcosahedronGeometry(1, 2));
  const r = rng(42);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Mesh(s, m);
    const a = (i / 9) * Math.PI * 2;
    c.position.set(Math.cos(a) * (HW + 0.2), -ISLAND.depth - 0.1 + r() * 0.3, Math.sin(a) * (HD + 0.2));
    c.scale.set(0.9 + r() * 0.8, 0.45 + r() * 0.3, 0.8 + r() * 0.6);
    g.add(c);
  }
  return g;
}
