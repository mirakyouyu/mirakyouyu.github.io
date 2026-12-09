// 持ち物・図鑑の3D:上の鑑賞台に選んだ魚(未発見は黒いシルエット)。持ち物が空ならバケツ。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { acquire } from '../modelRegistry.js';
import { addLights, lambert, geo, fishEnvironment } from '../sharedAssets.js';
import { mountGlbAsset } from '../glbProp.js';
import { cedarWoodTexture } from '../miniatureTex.js';
import * as P from '../builders/propBuilder.js';
import { disposeScene } from '../dispose.js';

export function createInventoryScene() {
  let scene, camera, holder, current = null, userRot = 0, spinVel = 0, dragging = false, popT = 1;
  return {
    profile: { mode: 'capped', fps: 24, maxDpr: 1.35 },
    init({ renderer }) {
      scene = new THREE.Scene();
      scene.environment = fishEnvironment(renderer); scene.environmentIntensity = 0.72;
      scene.background = new THREE.Color('#d2ebee');
      // 台が画面の上 3 割に来るよう、注視点を台より下に置く
      camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
      camera.position.set(0, 1.9, 8); camera.lookAt(0, -0.35, 0);
      addLights(scene, { sky: '#fffdf8', ground: '#b89f78', hemi: 1.15 });
      const rim = new THREE.DirectionalLight('#d8f2ff', 0.9); rim.position.set(-2.5, 3.2, -4.5); scene.add(rim);
      const ped = new THREE.Mesh(geo('cyl16', () => new THREE.CylinderGeometry(1, 1.1, 1, 18)), new THREE.MeshPhongMaterial({ color: '#b8824e', map: cedarWoodTexture(), specular: '#4a3520', shininess: 30 }));
      ped.scale.set(1.1, 0.22, 1.1); ped.position.set(0, 0.6, 0); scene.add(ped);
      const top = new THREE.Mesh(geo('cyl16', () => new THREE.CylinderGeometry(1, 1.1, 1, 18)), new THREE.MeshPhongMaterial({ color: '#45b2c9', specular: '#ffffff', shininess: 90 }));
      top.scale.set(0.97, 0.02, 0.97); top.position.set(0, 0.72, 0); scene.add(top);
      holder = new THREE.Group(); holder.position.set(0, 1.45, 0); scene.add(holder);
      return { scene, camera };
    },
    show(fishId, { silhouette = false, variant = 'normal' } = {}) {
      while (holder.children.length) { const c = holder.children[0]; holder.remove(c); disposeScene(c); }
      if (fishId) {
        current = acquire('fish', fishId, { silhouette, variant });
        current.scale.setScalar(1.9 / current.userData.length * (variant === 'giant' && !silhouette ? 1.25 : 1));
      } else {
        current = new THREE.Group();
        const fb = P.bucket(); fb.position.y = -0.72; fb.scale.setScalar(1.3);
        current.add(fb);
        mountGlbAsset(current, './assets/models/props/bucket_toy.glb?v=4', {
          position: [0, -0.72, 0],
          scale: 1.0,
          castShadow: false,
          receiveShadow: false,
          onReady: () => { fb.visible = false; stage3d.requestRender(); },
        });
      }
      holder.add(current); popT = 0;
      stage3d.requestRender();
    },
    dragStart() { dragging = true; spinVel = 0; },
    dragMove(dx) { userRot += dx * 0.012; spinVel = dx * 0.012 * 30; },
    dragEnd() { dragging = false; },
    update(dt, t) {
      if (!dragging) { spinVel *= Math.pow(0.02, dt); userRot += spinVel * dt; }
      holder.rotation.y = t * 0.5 + userRot;
      if (popT < 1) { popT = Math.min(1, popT + dt * 3); const s = 1 + Math.sin(popT * Math.PI) * 0.15; holder.scale.setScalar(s); }
      holder.position.y = 1.45 + Math.sin(t * 1.4) * 0.04;
      current?.userData.anim?.update(t, 0.8);
      return true;
    },
    dispose() {},
  };
}
