// 釣具屋の3D:ランタンの灯るカウンター。竿・エサ・仕掛けが並び、選んだものが浮かんで回る。強化すると跳ねて光る
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { lambert, geo } from '../sharedAssets.js';
import * as P from '../builders/propBuilder.js';
import { sparkles } from './common.js';
import { disposeScene } from '../dispose.js';

const MAKE = { rod: P.gearRod, bait: P.gearBait, rig: P.gearRig };
const SLOT = { rod: -1.3, bait: 0, rig: 1.3 };
const BASE = { rod: { s: 0.62, rz: 0.5 }, bait: { s: 0.8, rz: 0 }, rig: { s: 0.75, rz: 0 } };

export function createShopScene({ levels = { rod: 0, bait: 0, rig: 0 }, selected = 'rod' } = {}) {
  let scene, camera, light, spark, jumpT = -1, fast = false;
  const items = {};
  const lift = { rod: 0, bait: 0, rig: 0 };
  return {
    profile: { mode: 'capped', fps: 20, maxDpr: 1.5 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#f1e3c8');
      camera = new THREE.PerspectiveCamera(44, 1, 0.1, 40);
      camera.position.set(0, 2.5, 6.6); camera.lookAt(0, 1.55, 0);
      scene.add(new THREE.HemisphereLight('#fffaf0', '#a08a6a', 1.6));
      const sun = new THREE.DirectionalLight('#fff0d6', 1.4); sun.position.set(3, 6, 5); scene.add(sun);
      light = new THREE.PointLight('#ffc27a', 5, 9, 1.6); light.position.set(-1.9, 2.6, 1.0); scene.add(light);
      const bx = geo('wallBox', () => new THREE.BoxGeometry(1, 1, 1));
      const wall = new THREE.Mesh(bx, lambert('#d9b98e')); wall.scale.set(9, 5, 0.2); wall.position.set(0, 2, -1.2); scene.add(wall);
      for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(bx, lambert(i % 2 ? '#c9a77a' : '#e2c59c')); p.scale.set(0.04, 5, 0.22); p.position.set(-4.2 + i * 1.4, 2, -1.1); scene.add(p); }
      const c = P.counter(); c.scale.set(1.5, 1, 1); c.position.set(0, 0, 0.3); scene.add(c);
      const lan = P.lantern(); lan.position.set(-1.9, 2.6, 1.0); scene.add(lan);
      for (const k of ['rod', 'bait', 'rig']) {
        const ped = new THREE.Mesh(geo('cyl8', () => new THREE.CylinderGeometry(1, 1, 1, 8)), lambert('#c08a52'));
        ped.scale.set(0.32, 0.1, 0.32); ped.position.set(SLOT[k], 1.12, 0.3); scene.add(ped);
        this.setLevel(k, levels[k] || 0);
      }
      spark = sparkles(scene, 48);
      return { scene, camera };
    },
    setLevel(k, lv) {
      if (items[k]) { scene.remove(items[k]); disposeScene(items[k]); }
      const m = MAKE[k]({ lv });
      m.scale.setScalar(BASE[k].s); m.rotation.z = BASE[k].rz;
      m.position.set(SLOT[k], 1.6, 0.3);
      scene.add(m); items[k] = m;
      stage3d.requestRender();
    },
    select(k) { selected = k; },
    playUpgrade(k, lv) {
      this.setLevel(k, lv);
      jumpT = 0; fast = true; stage3d.setProfile({ mode: 'full', maxDpr: 1.5 });
      spark.burst(new THREE.Vector3(SLOT[k], 1.9, 0.3), { count: 30, speed: 2.4, up: 2.2, size: [0.03, 0.07], life: 1.4, colors: ['#ffd34d', '#fff1b0', '#ffffff'] });
    },
    update(dt, t) {
      for (const k of ['rod', 'bait', 'rig']) {
        const target = k === selected ? 0.45 : 0;
        lift[k] += (target - lift[k]) * Math.min(1, dt * 8);
        let y = 1.6 + lift[k] + (k === selected ? Math.sin(t * 1.5) * 0.05 : 0), extra = 0;
        if (k === selected && jumpT >= 0) { const q = Math.min(1, jumpT / 0.9); y += Math.sin(q * Math.PI) * 0.7; extra = q * Math.PI * 4; }
        const m = items[k];
        m.position.y = y;
        m.rotation.y = k === selected ? t * 0.8 + extra : 0.4;
      }
      if (jumpT >= 0) { jumpT += dt; if (jumpT > 1.5) { jumpT = -1; if (fast) { fast = false; stage3d.setProfile({ mode: 'capped', fps: 20, maxDpr: 1.5 }); } } }
      light.intensity = 5 + Math.sin(t * 7) * 0.25 + Math.sin(t * 13) * 0.15;
      spark.update(dt);
      return true;
    },
    dispose() {},
  };
}
