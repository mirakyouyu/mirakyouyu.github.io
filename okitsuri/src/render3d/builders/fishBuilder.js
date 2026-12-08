// 魚のローポリ組み立て。頭は +X 向き、全長はおよそ 2.4(胴 2 + 尾)。
// group.userData.anim = { tailPivot, update(t, speed) }
import * as THREE from 'three';
import { fishById } from '../../data/fish.js';
import { geo, lambert, standard, basic } from '../sharedAssets.js';

// 胴の種類:[長さ, 高さ, 幅, 尾側の細り, 頭の平たさ]
const BODY = {
  slim:     [1.0, 0.42, 0.28, 0.62, 0],
  oval:     [1.0, 0.62, 0.26, 0.58, 0],
  plump:    [1.0, 0.55, 0.40, 0.55, 0],
  flathead: [1.0, 0.36, 0.50, 0.55, 0.45],
  long:     [1.0, 0.22, 0.22, 0.25, 0.1],
  mystic:   [1.0, 0.46, 0.27, 0.72, 0],
};

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();

// 胴の形+面ごとの塗り分け(背・腹・模様)。魚ごとに色が違うので形は魚ごとにキャッシュ
function bodyGeometry(id, v) {
  return geo(`fishbody:${id}`, () => {
    const [L, H, W, taper, flat] = BODY[v.body] || BODY.slim;
    const [sw, sh, sl] = v.scale;
    const long = v.body === 'long';
    const g = new THREE.SphereGeometry(1, long ? 12 : 9, 6).toNonIndexed();
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      // 球の y 軸を魚の長さ方向 x にする
      [x, y] = [y, -x];
      const tail = x < 0 ? 1 + x * taper : 1 - x * x * 0.18;
      let yy = y * H * tail, zz = z * W * tail;
      if (flat && x > 0.1) yy *= 1 - flat * x;      // ナマズ系は頭を平たく
      if (y < 0) yy *= 0.85;                          // お腹は少し平ら
      pos.setXYZ(i, x * L * (long ? 1.25 : 1) * sl, yy * sh, zz * sw);
    }
    g.computeVertexNormals();
    // 面ごとの色
    const back = new THREE.Color(v.color), belly = new THREE.Color(v.belly), fin = new THREE.Color(v.fin);
    const cols = new Float32Array(pos.count * 3);
    let seed = 0; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let f = 0; f < pos.count; f += 3) {
      tmpA.fromBufferAttribute(pos, f); tmpB.fromBufferAttribute(pos, f + 1); tmpC.fromBufferAttribute(pos, f + 2);
      const cy = (tmpA.y + tmpB.y + tmpC.y) / 3, cz = (tmpA.z + tmpB.z + tmpC.z) / 3, cx = (tmpA.x + tmpB.x + tmpC.x) / 3;
      const maxY = H * sh;
      let c = cy > -0.08 * maxY ? back : belly;
      if (v.pattern === 'stripe' && Math.abs(cy) < 0.18 * maxY && cy > -0.05 && cx < 0.7) c = fin;
      if (v.pattern === 'spots' && cy > 0 && cx > -0.8 && cx < 0.7 && rnd() < 0.22) c = fin;
      for (let k = 0; k < 3; k++) { cols[(f + k) * 3] = c.r; cols[(f + k) * 3 + 1] = c.g; cols[(f + k) * 3 + 2] = c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  });
}

function finShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'fork') { s.moveTo(0, 0); s.lineTo(-0.55, 0.42); s.lineTo(-0.38, 0); s.lineTo(-0.55, -0.42); s.closePath(); }
  else if (kind === 'round') { s.moveTo(0, 0); s.lineTo(-0.38, 0.3); s.lineTo(-0.5, 0.1); s.lineTo(-0.5, -0.1); s.lineTo(-0.38, -0.3); s.closePath(); }
  else if (kind === 'ribbon') { s.moveTo(0, 0); s.lineTo(-0.5, 0.5); s.lineTo(-0.95, 0.3); s.lineTo(-0.6, 0); s.lineTo(-0.95, -0.3); s.lineTo(-0.5, -0.5); s.closePath(); }
  else { s.moveTo(0, 0); s.lineTo(-0.5, 0.14); s.lineTo(-0.62, 0); s.lineTo(-0.5, -0.14); s.closePath(); } // taper
  return s;
}
function dorsalShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'tall') { s.moveTo(0.25, 0); s.lineTo(0.05, 0.38); s.lineTo(-0.2, 0.3); s.lineTo(-0.3, 0); }
  else if (kind === 'long') { s.moveTo(0.6, 0); s.lineTo(0.5, 0.12); s.lineTo(-0.9, 0.12); s.lineTo(-1.0, 0); }
  else if (kind === 'crest') { s.moveTo(0.35, 0); s.lineTo(0.25, 0.3); s.lineTo(0.1, 0.18); s.lineTo(-0.02, 0.42); s.lineTo(-0.15, 0.2); s.lineTo(-0.3, 0.32); s.lineTo(-0.38, 0); }
  else { s.moveTo(0.15, 0); s.lineTo(0, 0.24); s.lineTo(-0.18, 0); } // small
  s.closePath();
  return s;
}
const flatGeo = (key, shape) => geo(key, () => { const g = new THREE.ShapeGeometry(shape); return g; });

function finMaterial(v, variant) {
  if (variant === 'gold') return standard('#ffcf40', { side: THREE.DoubleSide, metalness: 0.75, roughness: 0.25, emissive: '#6a4a00', emissiveIntensity: 0.3 });
  if (variant === 'shiny') return standard(v.fin, { side: THREE.DoubleSide, metalness: 0.3, roughness: 0.12, emissive: '#ffffff', emissiveIntensity: 0.15 });
  if (v.pattern === 'gold') return standard(v.fin, { side: THREE.DoubleSide });
  if (v.pattern === 'glow') return lambert(v.fin, { side: THREE.DoubleSide, emissive: v.fin, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
  return lambert(v.fin, { side: THREE.DoubleSide });
}
function bodyMaterial(v, variant) {
  if (variant === 'gold') return standard('#ffd34d', { metalness: 0.75, roughness: 0.25, emissive: '#6a4a00', emissiveIntensity: 0.35 });
  if (variant === 'shiny') return standard('#ffffff', { vertexColors: true, metalness: 0.35, roughness: 0.12, emissive: '#9fc8ff', emissiveIntensity: 0.18 });
  if (v.pattern === 'gold') return standard('#ffffff', { vertexColors: true });
  if (v.pattern === 'glow') return lambert('#ffffff', { vertexColors: true, emissive: v.color, emissiveIntensity: 0.25 });
  return lambert('#ffffff', { vertexColors: true });
}

export function buildFish(id, { silhouette = false, variant = 'normal' } = {}) {
  const f = fishById(id);
  const v = f.visual;
  const [L, H, W] = BODY[v.body] || BODY.slim;
  const [sw, sh, sl] = v.scale;
  const len = L * sl * (v.body === 'long' ? 1.25 : 1);
  const hgt = H * sh;
  const dark = silhouette ? basic('#0d1c28') : null;
  const M = (m) => dark || m;

  const group = new THREE.Group();
  group.name = `fish:${id}`;
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  bodyRoot.add(new THREE.Mesh(bodyGeometry(id, v), M(bodyMaterial(v, variant))));

  // 尾びれ(ここを振ると泳ぐ)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-len * 0.92, 0, 0);
  const tail = new THREE.Mesh(flatGeo(`tail:${v.tail}`, finShape(v.tail)), M(finMaterial(v, variant)));
  tail.scale.setScalar(0.75 + hgt * 0.6);
  tailPivot.add(tail);
  bodyRoot.add(tailPivot);

  // 背びれ
  const dorsal = new THREE.Mesh(flatGeo(`dorsal:${v.dorsal}`, dorsalShape(v.dorsal)), M(finMaterial(v, variant)));
  dorsal.position.set(v.dorsal === 'long' ? 0 : -0.05 * len, hgt * 0.88, 0);
  dorsal.scale.set(len, 0.8 + hgt * 0.5, 1);
  bodyRoot.add(dorsal);

  // 胸びれ(左右)
  const pecG = geo('pec', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-0.28, 0.06); s.lineTo(-0.22, -0.12); s.closePath(); return new THREE.ShapeGeometry(s); });
  for (const side of [1, -1]) {
    const p = new THREE.Mesh(pecG, M(finMaterial(v, variant)));
    p.position.set(len * 0.45, -hgt * 0.35, side * W * sw * 0.8);
    p.rotation.set(side * 0.5, side * 0.35, 0);
    bodyRoot.add(p);
  }

  // 目(大きめでかわいく)
  if (!silhouette) {
    const big = v.extras.includes('big_eyes') ? 1.3 : 1;
    const eyeR = (0.075 + hgt * 0.06) * big;
    const white = geo('eyeW', () => new THREE.IcosahedronGeometry(1, 0));
    for (const side of [1, -1]) {
      const e = new THREE.Mesh(white, lambert('#ffffff'));
      e.scale.setScalar(eyeR);
      e.position.set(len * 0.66, hgt * 0.22, side * (W * sw * 0.62 + eyeR * 0.15));
      const p = new THREE.Mesh(white, lambert('#1b2430'));
      p.scale.setScalar(eyeR * 0.62);
      p.position.set(e.position.x + eyeR * 0.25, e.position.y + eyeR * 0.05, e.position.z + side * eyeR * 0.55);
      const hl = new THREE.Mesh(white, basic('#ffffff'));
      hl.scale.setScalar(eyeR * 0.2);
      hl.position.set(p.position.x + eyeR * 0.2, p.position.y + eyeR * 0.25, p.position.z + side * eyeR * 0.45);
      bodyRoot.add(e, p, hl);
    }
  }

  // ヒゲ
  if (v.extras.includes('whiskers')) {
    const wg = geo('whisker', () => { const c = new THREE.CylinderGeometry(0.012, 0.02, 1, 4); c.translate(0, 0.5, 0); return c; });
    for (const side of [1, -1]) for (const k of [0, 1]) {
      const w = new THREE.Mesh(wg, M(lambert(v.fin)));
      w.position.set(len * 0.95, -hgt * 0.2, side * W * sw * 0.3);
      w.scale.set(1, 0.35 + k * 0.2, 1);
      w.rotation.set(side * (0.9 + k * 0.4), 0, -1.9 + k * 0.3);
      bodyRoot.add(w);
    }
  }

  // ★5の主:金の冠ひれ
  if (v.extras.includes('crown_aura')) {
    const cg = geo('crown', () => new THREE.ConeGeometry(0.06, 0.28, 4));
    const gold = silhouette ? dark : standard('#ffd34d', { emissive: '#7a5a00', emissiveIntensity: 0.4 });
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.Mesh(cg, gold);
      c.position.set(len * 0.45 + i * 0.12, hgt * 0.95 + (i === 0 ? 0.08 : 0), 0);
      c.rotation.z = -i * 0.25;
      bodyRoot.add(c);
    }
  }

  let phase = Math.random() * 10;
  group.userData.anim = {
    tailPivot, bodyRoot,
    update(t, speed = 1) {
      const s = Math.sin((t + phase) * 9 * speed);
      tailPivot.rotation.y = s * 0.45;
      bodyRoot.rotation.y = -s * 0.06;
    },
  };
  group.userData.length = len * 2 + 0.6;
  group.userData.variant = variant;
  return group;
}

