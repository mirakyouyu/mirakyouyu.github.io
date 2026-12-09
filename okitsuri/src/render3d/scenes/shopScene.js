// 釣具屋の3D:木のカウンターの上に竿・エサ瓶・仕掛け箱が並び、下のUIに隠れない上部スペースへくっきり表示する。
// 3Dの道具を直接タップしても切り替えられ、選んだ道具がふわっと手前に浮かんで回る。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { lambert, geo } from '../sharedAssets.js';
import { mountGlbAsset } from '../glbProp.js';
import * as P from '../builders/propBuilder.js';
import { sparkles } from './common.js';

const SLOT_X = { rod: -1.22, bait: 0.0, rig: 1.22 };
const ITEM_GLB = {
  rod: { url: './assets/models/props/rod_toy.glb?v=2', scale: 0.36, pos: [0.08, -0.15, 0.25], rot: [-0.25, 0.55, 0.15] },
  bait: { url: './assets/models/props/bait_jar.glb?v=1', scale: 0.78, pos: [0, 0, 0], rot: [0, 0, 0] },
  rig: { url: './assets/models/props/rig_box.glb?v=1', scale: 0.86, pos: [0, 0, 0], rot: [0, -0.35, 0] },
};
const FALLBACK = { rod: P.gearRod, bait: P.gearBait, rig: P.gearRig };

export function createShopScene({ levels = { rod: 0, bait: 0, rig: 0 }, selected = 'rod' } = {}) {
  let scene, camera, warmLight, spark, spotRing;
  let jumpT = -1, fast = false;
  const items = {};
  const lift = { rod: 0, bait: 0, rig: 0 };
  const lvMap = { ...levels };

  function placeCam(aspect) {
    // 画面の上半分(下部UIの上)にカウンターと3道具が丸ごと収まるよう注視点を下にオフセット
    const portrait = aspect < 0.72;
    camera.fov = portrait ? 44 : 38;
    const dist = portrait ? 7.4 : 6.1;
    camera.position.set(0, 2.35, dist);
    camera.lookAt(0, portrait ? 0.85 : 1.08, 0.2);
    camera.updateProjectionMatrix();
  }

  return {
    profile: { mode: 'capped', fps: 20, maxDpr: 1.25 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#f4e6ce');
      camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);

      scene.add(new THREE.HemisphereLight('#fffaf0', '#a98c66', 1.55));
      const key = new THREE.DirectionalLight('#fff2da', 1.35);
      key.position.set(3.2, 6.2, 5.4);
      scene.add(key);
      warmLight = new THREE.PointLight('#ffc87c', 3.4, 8, 1.6);
      warmLight.position.set(-1.7, 2.3, 0.9);
      scene.add(warmLight);

      // あたたかい木目の背景壁
      const wall = new THREE.Mesh(geo('shopWall', () => new THREE.PlaneGeometry(14, 9)), lambert('#e6cca6'));
      wall.position.set(0, 2.4, -1.35);
      scene.add(wall);
      const stripeGeo = geo('shopStripe', () => new THREE.BoxGeometry(0.06, 9, 0.06));
      for (let i = -4; i <= 4; i++) {
        const s = new THREE.Mesh(stripeGeo, lambert(i % 2 ? '#d7b78c' : '#edd5b2'));
        s.position.set(i * 1.15, 2.4, -1.32);
        scene.add(s);
      }

      // 釣具屋の木のカウンター(新立体 + 読み込み中は簡易台)
      const tempCounter = P.counter();
      tempCounter.scale.set(1.45, 1.0, 1.0);
      tempCounter.position.set(0, 0.05, 0.25);
      scene.add(tempCounter);
      mountGlbAsset(scene, './assets/models/props/shop_counter.glb?v=1', {
        position: [0, 0.02, 0.28],
        scale: [1.55, 1.0, 0.72],
        castShadow: false,
        receiveShadow: false,
        onReady: () => { tempCounter.visible = false; stage3d.requestRender(); },
      });

      // 選択中の道具の下に光る丸いスポット台
      spotRing = new THREE.Mesh(
        geo('shopSpotRing', () => { const r = new THREE.RingGeometry(0.42, 0.56, 24); r.rotateX(-Math.PI / 2); return r; }),
        new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.85, depthWrite: false }),
      );
      spotRing.position.set(SLOT_X[selected], 1.16, 0.28);
      scene.add(spotRing);

      // 3つの道具(竿・エサ瓶・仕掛け箱)をカウンター上へ配置
      for (const k of ['rod', 'bait', 'rig']) {
        const ped = new THREE.Mesh(geo('shopPed', () => new THREE.CylinderGeometry(0.38, 0.42, 0.08, 16)), lambert('#c48f56'));
        ped.position.set(SLOT_X[k], 1.12, 0.28);
        scene.add(ped);

        const holder = new THREE.Group();
        holder.position.set(SLOT_X[k], 1.32, 0.28);
        const fb = FALLBACK[k]({ lv: lvMap[k] || 0 });
        fb.scale.setScalar(k === 'rod' ? 0.55 : 0.72);
        holder.add(fb);

        const spec = ITEM_GLB[k];
        mountGlbAsset(holder, spec.url, {
          position: spec.pos,
          rotation: spec.rot,
          scale: spec.scale,
          castShadow: false,
          receiveShadow: false,
          onReady: () => { fb.visible = false; stage3d.requestRender(); },
        });
        scene.add(holder);
        items[k] = holder;
      }

      spark = sparkles(scene, 40);
      return { scene, camera };
    },
    onResize(w, h) {
      placeCam(w / Math.max(1, h));
    },
    setLevel(k, lv) {
      lvMap[k] = lv;
      stage3d.requestRender();
    },
    select(k) {
      selected = k;
      stage3d.requestRender();
    },
    pick(x, y, w, h) {
      let best = null, bd = 84;
      for (const k of ['rod', 'bait', 'rig']) {
        const m = items[k];
        if (!m) continue;
        const v = m.position.clone();
        v.y += 0.35;
        v.project(camera);
        if (v.z < -1 || v.z > 1) continue;
        const sx = (v.x + 1) / 2 * w;
        const sy = (1 - v.y) / 2 * h;
        const dd = Math.hypot(sx - x, sy - y);
        if (dd < bd) { bd = dd; best = k; }
      }
      return best;
    },
    playUpgrade(k, lv) {
      this.setLevel(k, lv);
      jumpT = 0; fast = true;
      stage3d.setProfile({ mode: 'capped', fps: 30, maxDpr: 1.25 });
      spark.burst(new THREE.Vector3(SLOT_X[k], 1.85, 0.4), {
        count: 28, speed: 2.3, up: 2.1, size: [0.035, 0.075], life: 1.3,
        colors: ['#ffd34d', '#fff1b0', '#ffffff'],
      });
    },
    update(dt, t) {
      for (const k of ['rod', 'bait', 'rig']) {
        const isSel = k === selected;
        const target = isSel ? 1 : 0;
        lift[k] += (target - lift[k]) * Math.min(1, dt * 9);
        const m = items[k];
        if (!m) continue;
        let y = 1.24 + lift[k] * 0.36 + (isSel ? Math.sin(t * 2.1) * 0.045 : 0);
        let extra = 0;
        if (isSel && jumpT >= 0) {
          const q = Math.min(1, jumpT / 0.85);
          y += Math.sin(q * Math.PI) * 0.65;
          extra = q * Math.PI * 4;
        }
        m.position.set(SLOT_X[k], y, 0.28 + lift[k] * 0.45);
        const lvBoost = 1 + (lvMap[k] || 0) * 0.03;
        m.scale.setScalar((0.92 + lift[k] * 0.22) * lvBoost);
        m.rotation.y = isSel ? t * 0.75 + extra : 0.25;
      }
      if (spotRing) {
        spotRing.position.x += (SLOT_X[selected] - spotRing.position.x) * Math.min(1, dt * 12);
        spotRing.scale.setScalar(1 + Math.sin(t * 3.0) * 0.06);
      }
      if (jumpT >= 0) {
        jumpT += dt;
        if (jumpT > 1.3) {
          jumpT = -1;
          if (fast) { fast = false; stage3d.setProfile({ mode: 'capped', fps: 20, maxDpr: 1.25 }); }
        }
      }
      warmLight.intensity = 3.4 + Math.sin(t * 6.5) * 0.2;
      spark.update(dt);
      return true;
    },
    dispose() { spotRing?.material?.dispose(); },
  };
}
