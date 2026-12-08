// 道具屋の3D:ランタンの灯るカウンターに斧が浮かんで回る。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { acquire } from '../modelRegistry.js';
import { lambert, basic, geo } from '../sharedAssets.js';
import * as P from '../builders/propBuilder.js';
import { sparkles } from './common.js';

export function createShopScene({ owned = false } = {}) {
  let scene, camera, axe, light, spark, sold, jumpT = -1, fast = false;
  const timers = [];
  return {
    profile: { mode: 'capped', fps: 20, maxDpr: 1.5 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#2a1d14');
      camera = new THREE.PerspectiveCamera(44, 1, 0.1, 40);
      camera.position.set(0, 2.4, 6.4); camera.lookAt(0, 1.5, 0);
      scene.add(new THREE.HemisphereLight('#fff4e4', '#3a3028', 1.3));
      light = new THREE.PointLight('#ffc27a', 5, 9, 1.6); light.position.set(-1.3, 2.4, 1.0); scene.add(light);
      const wall = new THREE.Mesh(geo('wallBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#6b4a30')); wall.scale.set(8, 5, 0.2); wall.position.set(0, 2, -1.2); scene.add(wall);
      for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(geo('wallBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert(i % 2 ? '#5e4029' : '#73502f')); p.scale.set(0.04, 5, 0.22); p.position.set(-3.5 + i * 1.4, 2, -1.1); scene.add(p); }
      const shelf = new THREE.Mesh(geo('wallBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#8a5e38')); shelf.scale.set(1.6, 0.08, 0.5); shelf.position.set(1.7, 2.4, -0.9); scene.add(shelf);
      // 近日入荷のつるはし(布をかぶったシルエット)
      const cloth = new THREE.Mesh(geo('cone6', () => new THREE.ConeGeometry(1, 1, 6)), lambert('#3a2c22')); cloth.scale.set(0.35, 0.6, 0.35); cloth.position.set(1.7, 2.74, -0.9); scene.add(cloth);
      const c = P.counter(); c.position.set(0, 0, 0.3); scene.add(c);
      const lan = P.lantern(); lan.position.set(-1.3, 2.4, 1.0); scene.add(lan);
      const ped = new THREE.Mesh(geo('cyl8', () => new THREE.CylinderGeometry(1, 1, 1, 8)), lambert('#c08a52')); ped.scale.set(0.35, 0.12, 0.35); ped.position.set(0, 1.13, 0.3); scene.add(ped);
      axe = acquire('prop', 'axe'); axe.scale.setScalar(0.62); axe.position.set(0, 1.75, 0.3); axe.rotation.z = 0.5; scene.add(axe);
      sold = new THREE.Group();
      const tag = new THREE.Mesh(geo('wallBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#e8d2a0')); tag.scale.set(0.5, 0.22, 0.03); sold.add(tag);
      const dot = new THREE.Mesh(geo('ico0', () => new THREE.IcosahedronGeometry(1, 0)), basic('#d9473a')); dot.scale.setScalar(0.04); dot.position.set(-0.17, 0, 0.03); sold.add(dot);
      sold.position.set(0.5, 1.2, 0.85); sold.rotation.z = -0.15; sold.visible = owned; scene.add(sold);
      spark = sparkles(scene, 40);
      return { scene, camera };
    },
    playBuyEffect() {
      jumpT = 0; fast = true; stage3d.setProfile({ mode: 'full', maxDpr: 1.5 });
      spark.burst(new THREE.Vector3(0, 1.8, 0.3), { count: 28, speed: 2.4, up: 2, size: [0.03, 0.07], life: 1.4, colors: ['#ffd34d', '#fff1b0', '#ffffff'] });
      timers.push(setTimeout(() => { sold.visible = true; }, 900));
    },
    update(dt, t) {
      let y = 1.75 + Math.sin(t * 1.5) * 0.05, extra = 0;
      if (jumpT >= 0) {
        jumpT += dt;
        const k = Math.min(1, jumpT / 0.9);
        y += Math.sin(k * Math.PI) * 0.7; extra = k * Math.PI * 4;
        if (jumpT > 1.5) { jumpT = -1; if (fast) { fast = false; stage3d.setProfile({ mode: 'capped', fps: 20, maxDpr: 1.5 }); } }
      }
      axe.position.y = y;
      axe.rotation.y = t * 0.8 + extra;
      light.intensity = 5 + Math.sin(t * 7) * 0.25 + Math.sin(t * 13) * 0.15;
      spark.update(dt);
      return true;
    },
    dispose() { timers.forEach(clearTimeout); },
  };
}
