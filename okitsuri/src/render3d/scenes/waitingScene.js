// 待機中の3D:暗い夜の水面と浮き。5fps・画素比1で電池と発熱を抑える。
import * as THREE from 'three';
import { acquire } from '../modelRegistry.js';
import { water, fishShadow } from '../builders/worldBuilder.js';
import * as P from '../builders/propBuilder.js';
import { rippleRing } from './common.js';
import { geo, basic } from '../sharedAssets.js';

export function createWaitingScene({ spotId = 'brook' } = {}) {
  let scene, camera, bob, wat, rings = [], shadow, line, flies = [], tier = 0, nextNibble = 4;
  return {
    profile: { mode: 'interval', fps: 5, maxDpr: 1.0 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#040a10');
      scene.fog = new THREE.Fog('#040a10', 6, 16);
      camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
      camera.position.set(0, 3.0, 5.4); camera.lookAt(0, 0.5, -0.3);
      scene.add(new THREE.HemisphereLight('#2a4466', '#050a10', 0.65));
      const moon = new THREE.DirectionalLight('#6a8fc0', 0.55); moon.position.set(-3, 7, -8); scene.add(moon);

      wat = water({ w: 16, d: 14, seg: 6, color: '#071624', amp: 0.03, opacity: 1 });
      scene.add(wat);
      bob = acquire('prop', 'bobber'); bob.position.set(0, 0, 0.4); bob.scale.setScalar(1.1); scene.add(bob);
      // 浮きのまわりだけほんのり明るく(月明かりの映り込み)
      const glow = new THREE.PointLight('#8fb4e0', 2.2, 3, 1.5); glow.position.set(0.2, 0.7, 0.1); scene.add(glow);
      // 釣り糸と竿先
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.66, 0.4), new THREE.Vector3(1.4, 3.2, 5.2)]);
      line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#5a7080', transparent: true, opacity: 0.6 }));
      scene.add(line);
      const rod = P.rodTip(); rod.position.set(1.9, 3.0, 5.6); rod.rotation.set(0.9, 0, 0.5); scene.add(rod);
      for (let i = 0; i < 2; i++) { const r = rippleRing('#6a8fb0', 0.35); r.position.set(0, 0.02, 0.4); scene.add(r); rings.push(r); }
      // 遠くの岸と木のシルエット
      const sil = basic('#08131c');
      for (let i = 0; i < 9; i++) {
        const c = new THREE.Mesh(geo('cone6', () => new THREE.ConeGeometry(1, 1, 6)), sil);
        const h = 1.6 + (i * 37 % 10) / 10 * 1.4;
        c.position.set(-8 + i * 2, h / 2, -8 - (i % 3)); c.scale.set(0.8, h, 0.8); scene.add(c);
      }
      shadow = fishShadow(1.3, 0.25, -0.15); shadow.visible = false; scene.add(shadow);
      // 森の池ならホタル
      if (spotId === 'forest_pond') for (let i = 0; i < 3; i++) {
        const f = new THREE.Mesh(geo('fly', () => new THREE.IcosahedronGeometry(0.04, 0)), basic('#e4ff9a'));
        f.userData.o = Math.random() * 10; f.visible = false; scene.add(f); flies.push(f);
      }
      return { scene, camera };
    },
    setTier(i) { tier = i; },
    update(dt, t) {
      wat.userData.update(t);
      // 浮き:ゆっくり上下+少し傾く
      let y = Math.sin(t * 1.4) * 0.03;
      // 段階が上がると、ときどき「チョン」と引き込まれる
      if (tier >= 2 && t > nextNibble) {
        const k = t - nextNibble;
        if (k < 0.6) y -= Math.sin(k / 0.6 * Math.PI) * 0.08;
        else { nextNibble = t + 6 + Math.random() * (14 - tier); rings[1].userData.play(1.6, 1.2); }
      }
      bob.position.y = 0.08 + y;
      bob.rotation.z = Math.sin(t * 0.9) * 0.06;
      if (!rings[0].visible) rings[0].userData.play(3.5, 1.4);
      rings.forEach((r) => r.userData.update(dt));
      shadow.visible = tier >= 3;
      if (shadow.visible) shadow.userData.update(t, 0, 0.4);
      flies.forEach((f, i) => { f.visible = tier >= 1; f.position.set(Math.sin(t * 0.3 + f.userData.o) * 2.5, 0.8 + Math.sin(t * 0.7 + i) * 0.3, -1 + Math.cos(t * 0.25 + f.userData.o) * 1.5); });
      return true;
    },
    dispose() {},
  };
}
