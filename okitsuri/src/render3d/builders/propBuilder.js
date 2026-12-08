// 小物のローポリ(浮き・竿・斧・倒れた木・木・岩・草・睡蓮・桟橋・ランタン・カウンター・バケツ)
import * as THREE from 'three';
import { geo, lambert, standard, basic, blobShadow } from '../sharedAssets.js';

const ico = (d = 0) => geo(`ico${d}`, () => new THREE.IcosahedronGeometry(1, d));
const cyl = (n = 6) => geo(`cyl${n}`, () => new THREE.CylinderGeometry(1, 1, 1, n));
const cone = (n = 6) => geo(`cone${n}`, () => new THREE.ConeGeometry(1, 1, n));
const box = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
const mesh = (g, m, [x = 0, y = 0, z = 0] = [], [sx = 1, sy = 1, sz = 1] = []) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };

// 浮き(赤白・先端がほんのり光る)
export function bobber({ glow = true } = {}) {
  const g = new THREE.Group();
  g.add(mesh(ico(1), lambert('#d9473a', glow ? { emissive: '#5a1008', emissiveIntensity: 1 } : {}), [0, 0.12, 0], [0.16, 0.2, 0.16]));
  g.add(mesh(ico(1), lambert('#f1ece0', glow ? { emissive: '#3a3a36', emissiveIntensity: 1 } : {}), [0, -0.06, 0], [0.15, 0.13, 0.15]));
  g.add(mesh(cyl(5), lambert('#2a2a2a'), [0, 0.38, 0], [0.018, 0.22, 0.018]));
  const tip = mesh(ico(0), glow ? basic('#d8ff7a') : lambert('#d8ff7a'), [0, 0.5, 0], [0.04, 0.05, 0.04]);
  g.add(tip);
  g.userData.tip = tip;
  return g;
}

// 斧(丸い柄・台形の刃・赤い布)
export function axe() {
  const g = new THREE.Group();
  g.add(mesh(cyl(6), lambert('#a8743e'), [0, 0, 0], [0.07, 1.6, 0.07]));
  g.add(mesh(cyl(6), lambert('#d9473a'), [0, -0.35, 0], [0.085, 0.18, 0.085]));
  const bladeG = geo('axeBlade', () => {
    const s = new THREE.Shape(); s.moveTo(0, 0.16); s.lineTo(0.5, 0.3); s.quadraticCurveTo(0.6, 0, 0.5, -0.3); s.lineTo(0, -0.12); s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 3 }); e.translate(0, 0, -0.04); return e;
  });
  g.add(mesh(bladeG, standard('#cfd8de', { metalness: 0.5, roughness: 0.3 }), [0.04, 0.62, 0]));
  g.add(mesh(box(), lambert('#6b4a2a'), [0, 0.64, 0], [0.12, 0.26, 0.12]));
  return g;
}

export function rodTip() {
  const g = new THREE.Group();
  g.add(mesh(cyl(5), lambert('#4a3424'), [0, 0, 0], [0.03, 2.4, 0.03]));
  return g;
}

// 広葉樹(丸い葉の塊)
export function broadleaf({ h = 1.6, color = '#5ea84e' } = {}) {
  const g = new THREE.Group();
  g.add(mesh(cyl(5), lambert('#8a5a34'), [0, h * 0.35, 0], [0.12, h * 0.7, 0.12]));
  g.add(mesh(ico(0), lambert(color), [0, h * 0.85, 0], [h * 0.42, h * 0.38, h * 0.42]));
  g.add(mesh(ico(0), lambert(color), [h * 0.22, h * 0.7, h * 0.1], [h * 0.28, h * 0.25, h * 0.28]));
  g.add(mesh(ico(0), lambert(color), [-h * 0.2, h * 0.72, -h * 0.08], [h * 0.26, h * 0.24, h * 0.26]));
  g.add(blobShadow(h * 0.4, 0.2));
  return g;
}
// 針葉樹(三段の円錐)
export function conifer({ h = 2, color = '#3f7d4a' } = {}) {
  const g = new THREE.Group();
  g.add(mesh(cyl(5), lambert('#7a4e2e'), [0, h * 0.12, 0], [0.1, h * 0.25, 0.1]));
  for (let i = 0; i < 3; i++) g.add(mesh(cone(6), lambert(color), [0, h * (0.35 + i * 0.22), 0], [h * (0.36 - i * 0.08), h * 0.36, h * (0.36 - i * 0.08)]));
  g.add(blobShadow(h * 0.32, 0.2));
  return g;
}
export function rock({ s = 0.5, color = '#9aa0a0', moss = false } = {}) {
  const g = new THREE.Group();
  const r = mesh(ico(0), lambert(color), [0, s * 0.35, 0], [s, s * 0.7, s * 0.85]);
  r.rotation.set(Math.random(), Math.random() * 3, 0);
  g.add(r);
  if (moss) g.add(mesh(ico(0), lambert('#6a9a4a'), [0, s * 0.68, 0], [s * 0.7, s * 0.2, s * 0.6]));
  return g;
}
export function grass({ s = 0.35, color = '#6cb85a' } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = mesh(cone(3), lambert(color), [(i - 1) * s * 0.3, s * 0.5, 0], [s * 0.18, s * (0.8 + (i % 2) * 0.4), s * 0.18]);
    b.rotation.z = (i - 1) * 0.3;
    g.add(b);
  }
  return g;
}
export function stump() {
  const g = new THREE.Group();
  g.add(mesh(cyl(7), lambert('#8a5a34'), [0, 0.15, 0], [0.28, 0.3, 0.28]));
  g.add(mesh(cyl(7), lambert('#d8b07a'), [0, 0.305, 0], [0.24, 0.01, 0.24]));
  return g;
}
export function lilyPad({ s = 0.35 } = {}) {
  const g = geo('lily', () => { const c = new THREE.CircleGeometry(1, 9, 0.35, Math.PI * 2 - 0.35); c.rotateX(-Math.PI / 2); return c; });
  const m = mesh(g, lambert('#4f9a46', { side: THREE.DoubleSide }), [0, 0.02, 0], [s, 1, s]);
  m.rotation.y = Math.random() * 6;
  return m;
}
export function lotus() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const p = mesh(cone(4), lambert('#ff9ec4'), [Math.cos(i) * 0.06, 0.1, Math.sin(i) * 0.06], [0.06, 0.18, 0.06]);
    p.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5);
    g.add(p);
  }
  g.add(mesh(ico(0), lambert('#ffe066'), [0, 0.12, 0], [0.05, 0.04, 0.05]));
  return g;
}
export function pier({ len = 1.6 } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) g.add(mesh(box(), lambert(i % 2 ? '#b08050' : '#a07246'), [0, 0.12, -i * len / 5], [0.7, 0.06, len / 5 - 0.03]));
  for (const x of [-0.3, 0.3]) for (const z of [0, -len + 0.15]) g.add(mesh(cyl(5), lambert('#7a5232'), [x, -0.15, z], [0.05, 0.6, 0.05]));
  return g;
}
export function lantern() {
  const g = new THREE.Group();
  g.add(mesh(box(), lambert('#3a2a1e'), [0, 0.22, 0], [0.26, 0.05, 0.26]));
  g.add(mesh(box(), basic('#ffcf7a'), [0, 0.08, 0], [0.2, 0.24, 0.2]));
  g.add(mesh(box(), lambert('#3a2a1e'), [0, -0.06, 0], [0.24, 0.04, 0.24]));
  return g;
}
export function counter() {
  const g = new THREE.Group();
  g.add(mesh(box(), lambert('#9a6a3e'), [0, 0.5, 0], [3.2, 1.0, 0.9]));
  g.add(mesh(box(), lambert('#c08a52'), [0, 1.03, 0.02], [3.4, 0.08, 1.0]));
  return g;
}
export function bucket() {
  const g = new THREE.Group();
  const c = geo('bucket', () => new THREE.CylinderGeometry(0.42, 0.34, 0.6, 9, 1, true));
  g.add(mesh(c, lambert('#a87a4a', { side: THREE.DoubleSide }), [0, 0.3, 0]));
  g.add(mesh(cyl(9), lambert('#8a6038'), [0, 0.02, 0], [0.34, 0.04, 0.34]));
  const band = geo('bucketBand', () => new THREE.TorusGeometry(1, 0.03, 3, 12));
  for (const y of [0.12, 0.48]) {
    const r = 0.34 + (y / 0.6) * 0.08;
    const b = mesh(band, lambert('#5a5a60'), [0, y, 0], [r, r, 1]);
    b.rotation.x = Math.PI / 2;
    g.add(b);
  }
  g.add(blobShadow(0.5, 0.25));
  return g;
}

// 倒れた木:左右2つの半身+中央の切り口。stage(0〜3)で切り込みと傾きが進む
export function fallenTree() {
  const g = new THREE.Group();
  const wood = lambert('#8a5a2c'), bark = lambert('#6f4622'), inner = lambert('#e8c28a');
  const half = (side) => {
    const h = new THREE.Group();
    const log = mesh(cyl(8), wood, [side * 1.05, 0, 0], [0.42, 2.1, 0.42]);
    log.rotation.z = Math.PI / 2;
    h.add(log);
    const end = mesh(cyl(8), inner, [side * 2.11, 0, 0], [0.38, 0.02, 0.38]);
    end.rotation.z = Math.PI / 2;
    h.add(end);
    for (let i = 0; i < 3; i++) { const r = mesh(box(), bark, [side * (0.4 + i * 0.6), 0.36, 0.1 * i], [0.16, 0.1, 0.5]); r.rotation.x = i; h.add(r); }
    if (side > 0) {
      const br = mesh(cyl(5), wood, [1.4, 0.55, -0.1], [0.08, 0.8, 0.08]); br.rotation.z = -0.6; h.add(br);
      h.add(mesh(ico(0), lambert('#4f8a3c'), [1.75, 0.95, -0.1], [0.45, 0.38, 0.45]));
    } else {
      h.add(mesh(ico(0), lambert('#5ea84e'), [-1.7, 0.55, 0.15], [0.5, 0.42, 0.5]));
    }
    return h;
  };
  const left = half(-1), right = half(1);
  // 左右の半身は切り口(中央)を支点に回すため、中心を原点に置いたグループに入れる
  g.add(left, right);
  // 切り込み(段階で大きくなる明るい断面)
  const notch = mesh(geo('notch', () => { const c = new THREE.ConeGeometry(1, 1, 4); c.rotateZ(Math.PI); return c; }), inner, [0, 0.3, 0.05], [0.01, 0.01, 0.01]);
  notch.rotation.y = Math.PI / 4;
  g.add(notch);
  const shadow = blobShadow(1, 0.22);
  shadow.material = shadow.material.clone(); // 割れるときに薄くするので共有しない
  shadow.scale.set(2.4, 1, 0.7);
  shadow.position.y = -0.4;
  g.add(shadow);
  const leafLoose = left.children[left.children.length - 1];
  g.userData.parts = { left, right, notch, leafLoose, shadow };
  g.userData.setStage = (stage) => {
    const depth = [0, 0.22, 0.4, 0.55][stage] || 0;
    notch.scale.set(depth * 0.9, depth * 1.4, depth * 0.9);
    notch.position.y = 0.42 - depth * 0.6;
    const tilt = [0, 0, 5, 12][stage] * Math.PI / 180;
    left.rotation.z = -tilt; right.rotation.z = tilt;
    left.position.y = right.position.y = -Math.sin(tilt) * 0.6;
    leafLoose.visible = stage < 2;
  };
  g.userData.setStage(0);
  return g;
}
