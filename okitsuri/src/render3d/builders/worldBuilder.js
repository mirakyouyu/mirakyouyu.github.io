// 環境:空・霧・水面・岸。釣り場ごとのジオラマ。
import * as THREE from 'three';
import { geo, lambert, basic } from '../sharedAssets.js';
import * as P from './propBuilder.js';
import { mergeStatic } from '../mergeStatic.js';

// ゆらぐ水面(頂点を少しずつ上下させる)。update(t) を呼ぶ
export function water({ w = 12, d = 10, seg = 10, color = '#3d8fb0', opacity = 0.92, amp = 0.04 } = {}) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg).toNonIndexed();
  g.rotateX(-Math.PI / 2);
  const base = g.attributes.position.array.slice();
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: opacity < 1, opacity });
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

export function setSky(scene, { sky, fog, near = 10, far = 30 }) {
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(fog || sky, near, far);
}

const place = (g, o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.multiplyScalar(s); g.add(o); return o; };

// 釣り場のジオラマ。opts.treeBlocked:奥の道に倒れた木を置くか
export function diorama(spotId, { treeBlocked = false } = {}) {
  const g = new THREE.Group();
  const updaters = [];
  const keep = new Set();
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
  } else {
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
    // 奥の道と倒れた木
    const path = new THREE.Mesh(geo('pathBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#c9a46a'));
    path.position.set(2.6, 0.31, -4.2); path.scale.set(1.2, 0.02, 3.4); g.add(path);
    if (treeBlocked) { const t = P.fallenTree(); t.scale.setScalar(0.5); t.position.set(2.6, 0.55, -3.3); t.rotation.y = 0.05; g.add(t); }
    place(g, P.conifer({ h: 2.2 }), 4.2, 0.3, -5.4);
    place(g, P.conifer({ h: 2.6 }), 1.0, 0.3, -6.2);
    place(g, P.broadleaf({ h: 2 }), -2.6, 0.3, -5.6);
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
