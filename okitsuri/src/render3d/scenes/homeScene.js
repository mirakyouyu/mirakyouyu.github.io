// ホームの3D:いまの釣り場のジオラマ。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { addLights } from '../sharedAssets.js';
import { diorama, fishShadow, setSky, skyEnvironment } from '../builders/worldBuilder.js';

export function createHomeScene({ spotId = 'brook' } = {}) {
  let scene, camera, world, shadows = [];
  return {
    profile: { mode: 'capped', fps: 30, maxDpr: 1.5 },
    init({ renderer }) {
      const spot = spotById(spotId);
      scene = new THREE.Scene();
      setSky(scene, { sky: spot.visual.sky, near: 12, far: 26 });
      camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
      camera.position.set(0, 7.2, 11.5); camera.lookAt(0, 0, -1.8);
      scene.environment = skyEnvironment(renderer, spot.visual.sky, spot.visual.ground);
      // 日なたと日かげの差をはっきり(のっぺりさせない)
      addLights(scene, { ground: spot.visual.ground, hemi: 0.85, sun: '#fff1d2', sunI: 1.75, sunPos: [6, 10, 4] });
      world = diorama(spotId);
      scene.add(world);
      const wide = spot.diorama !== 'river';
      const n = wide ? 2 : 1;
      for (let i = 0; i < n; i++) { const s = fishShadow(0.8 + i * 0.5, (i % 2 ? -1 : 1) * 0.35, -0.2); scene.add(s); shadows.push(s); }
      return { scene, camera };
    },
    update(dt, t) {
      const spot = spotById(spotId);
      world.userData.update(t);
      const c = spot.diorama !== 'river' ? [0, 0.4] : [0, -0.5];
      shadows.forEach((s) => s.userData.update(t, c[0], c[1]));
      camera.position.y = 7.2 + Math.sin(t * 0.4) * 0.08;
      camera.lookAt(0, 0, -1.8);
      return true;
    },
    dispose() {},
  };
}
