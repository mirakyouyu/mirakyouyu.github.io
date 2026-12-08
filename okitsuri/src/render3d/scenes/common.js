// シーン共通の小道具
import * as THREE from 'three';
import { Particles3D } from '../particles3d.js';
import { geo, basic, lambert } from '../sharedAssets.js';

export function sparkles(scene, max = 64) {
  return new Particles3D(scene, {
    max, gravity: 1.2,
    geometry: geo('spark', () => new THREE.OctahedronGeometry(1, 0)),
    material: basic('#ffffff', { transparent: true, opacity: 0.95, depthWrite: false }),
  });
}
export function splashes(scene, max = 48, floorY = -0.05) {
  return new Particles3D(scene, {
    max, gravity: 9, floorY, bounce: 0,
    geometry: geo('drop', () => new THREE.IcosahedronGeometry(1, 0)),
    material: lambert('#ffffff', { transparent: true, opacity: 0.85 }),
  });
}
export function chips(scene, max = 80, floorY = 0) {
  return new Particles3D(scene, {
    max, gravity: 11, floorY, bounce: 0.35,
    geometry: geo('chip', () => new THREE.BoxGeometry(1, 0.35, 0.6)),
    material: lambert('#ffffff'),
  });
}
// 広がって消える波紋リング
export function rippleRing(color = '#cfefff', opacity = 0.6) {
  const m = new THREE.Mesh(geo('ripple', () => { const r = new THREE.RingGeometry(0.9, 1, 24); r.rotateX(-Math.PI / 2); return r; }),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.userData.base = opacity;
  m.visible = false;
  m.userData.play = (dur = 1.6, maxS = 1.6) => { m.userData.t = 0; m.userData.dur = dur; m.userData.maxS = maxS; m.visible = true; };
  m.userData.update = (dt) => {
    if (!m.visible) return false;
    m.userData.t += dt;
    const k = m.userData.t / m.userData.dur;
    if (k >= 1) { m.visible = false; return false; }
    m.scale.setScalar(0.2 + k * m.userData.maxS);
    m.material.opacity = m.userData.base * (1 - k);
    return true;
  };
  return m;
}
export const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };
export const easeOut = (x) => 1 - (1 - x) ** 3;
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
