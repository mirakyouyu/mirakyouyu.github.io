// 釣具屋の3D(高級ミニチュア模型仕様):
// あたたかい杉板の背景と木棚、左上に灯る真鍮ランタン、丸い木製台座に並ぶ「竿・エサ瓶・仕掛け箱」。
// 3Dの道具を直接タップしても切り替えられ、選んだ道具がふわっと手前に浮かんで回る。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { lambert, geo } from '../sharedAssets.js';
import { mountGlbAsset, makeContactShadow } from '../glbProp.js';
import { cedarWoodTexture, warmGlowTexture } from '../miniatureTex.js';
import * as P from '../builders/propBuilder.js';
import { sparkles } from './common.js';

const SLOT_X = { rod: -1.24, bait: 0.0, rig: 1.24 };
const ITEM_GLB = {
  rod: { url: './assets/models/props/rod_toy.glb?v=4', scale: 0.36, pos: [0.08, -0.15, 0.25], rot: [-0.25, 0.55, 0.15], shininess: 38 },
  bait: { url: './assets/models/props/bait_jar.glb?v=4', scale: 0.78, pos: [0, 0, 0], rot: [0, 0, 0], shininess: 56, specular: '#5c5850' },
  rig: { url: './assets/models/props/rig_box.glb?v=4', scale: 0.86, pos: [0, 0, 0], rot: [0, -0.35, 0], shininess: 30 },
};
const FALLBACK = { rod: P.gearRod, bait: P.gearBait, rig: P.gearRig };

export function createShopScene({ levels = { rod: 0, bait: 0, rig: 0 }, selected = 'rod' } = {}) {
  let scene, camera, warmLight, lanternHalo, lanternHaloMat, spark, spotRing;
  let jumpT = -1, fast = false;
  const items = {};
  const lift = { rod: 0, bait: 0, rig: 0 };
  const lvMap = { ...levels };

  function placeCam(aspect) {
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
      scene.background = new THREE.Color('#c89c6c');
      scene.fog = new THREE.Fog('#b58555', 6.5, 15.0);
      camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);

      // 高級ミニチュア工房風のあたたかい照明(暖色キー＋やさしい環境＋背面ふち光＋ランタン)
      scene.add(new THREE.HemisphereLight('#fff2dc', '#6b4d32', 1.1));
      const key = new THREE.DirectionalLight('#ffedd0', 1.55);
      key.position.set(3.2, 6.2, 5.4);
      scene.add(key);
      const rim = new THREE.DirectionalLight('#ffe0a8', 0.65);
      rim.position.set(-3.5, 4.5, -2.5);
      scene.add(rim);
      warmLight = new THREE.PointLight('#ffbd62', 4.2, 8.5, 1.5);
      warmLight.position.set(-1.85, 2.75, 0.85);
      scene.add(warmLight);

      const woodTex = cedarWoodTexture();
      const wallMat = new THREE.MeshPhongMaterial({ color: '#b68352', map: woodTex, specular: '#2c1e12', shininess: 14 });
      const shelfMat = new THREE.MeshPhongMaterial({ color: '#9c6a3c', map: woodTex, specular: '#332214', shininess: 22 });
      const trimMat = new THREE.MeshPhongMaterial({ color: '#7e522c', map: woodTex, specular: '#281a0e', shininess: 18 });

      // あたたかい杉板の背景壁
      const wall = new THREE.Mesh(geo('shopWall', () => new THREE.PlaneGeometry(14, 9)), wallMat);
      wall.position.set(0, 2.4, -1.55);
      scene.add(wall);

      // 背景の木棚・額縁・飾り小物(コンセプト④の奥行きと温かみを再現)
      const boxG = geo('shopBoxUnit', () => new THREE.BoxGeometry(1, 1, 1));
      // 右奥の木製シェルフ
      for (const sx of [1.15, 2.55]) {
        const post = new THREE.Mesh(boxG, trimMat);
        post.scale.set(0.11, 3.2, 0.42);
        post.position.set(sx, 2.3, -1.28);
        scene.add(post);
      }
      for (const sy of [1.7, 2.45, 3.2]) {
        const plank = new THREE.Mesh(boxG, shelfMat);
        plank.scale.set(1.58, 0.09, 0.44);
        plank.position.set(1.85, sy, -1.26);
        scene.add(plank);
      }
      // 棚の上の飾りボトル・木箱
      const jarG = geo('shopBgJar', () => new THREE.CylinderGeometry(0.11, 0.12, 0.28, 10));
      for (const [x, y, c] of [[1.48, 2.64, '#d9c5a0'], [1.82, 2.62, '#9ec4be'], [2.18, 2.64, '#d69c78'], [1.58, 1.88, '#c69868'], [2.05, 1.88, '#b58454']]) {
        const j = new THREE.Mesh(jarG, lambert(c));
        j.position.set(x, y, -1.22);
        scene.add(j);
      }
      // 中央奥の小さな額縁
      const frame = new THREE.Mesh(boxG, trimMat);
      frame.scale.set(0.95, 1.08, 0.07);
      frame.position.set(-0.35, 2.75, -1.48);
      scene.add(frame);
      const art = new THREE.Mesh(boxG, lambert('#f2e6cf'));
      art.scale.set(0.76, 0.88, 0.08);
      art.position.set(-0.35, 2.75, -1.46);
      scene.add(art);

      // 左上に吊るされた真鍮ランタン＋ぽわっとした光の輪
      const lanChain = new THREE.Mesh(geo('lanChain', () => new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6)), lambert('#4a3c2e'));
      lanChain.position.set(-1.95, 3.55, 0.65);
      scene.add(lanChain);
      const lanCap = new THREE.Mesh(geo('lanCap', () => new THREE.ConeGeometry(0.24, 0.14, 12)), new THREE.MeshPhongMaterial({ color: '#6b5332', specular: '#ffd98a', shininess: 60 }));
      lanCap.position.set(-1.95, 2.98, 0.65);
      scene.add(lanCap);
      const lanBulb = new THREE.Mesh(geo('lanBulb', () => new THREE.CylinderGeometry(0.13, 0.11, 0.26, 12)), new THREE.MeshBasicMaterial({ color: '#ffe59c' }));
      lanBulb.position.set(-1.95, 2.78, 0.65);
      scene.add(lanBulb);
      const lanBase = new THREE.Mesh(geo('lanBase', () => new THREE.CylinderGeometry(0.18, 0.2, 0.08, 12)), new THREE.MeshPhongMaterial({ color: '#6b5332', specular: '#ffd98a', shininess: 60 }));
      lanBase.position.set(-1.95, 2.62, 0.65);
      scene.add(lanBase);

      lanternHaloMat = new THREE.SpriteMaterial({
        map: warmGlowTexture(),
        color: '#ffd982',
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      lanternHalo = new THREE.Sprite(lanternHaloMat);
      lanternHalo.position.set(-1.95, 2.78, 0.72);
      lanternHalo.scale.set(1.5, 1.5, 1);
      scene.add(lanternHalo);

      // 釣具屋の木のカウンター(焼き込み立体 + 読み込み中は簡易台)
      const tempCounter = P.counter();
      tempCounter.scale.set(1.45, 1.0, 1.0);
      tempCounter.position.set(0, 0.05, 0.25);
      scene.add(tempCounter);
      mountGlbAsset(scene, './assets/models/props/shop_counter.glb?v=4', {
        position: [0, 0.02, 0.28],
        scale: [1.55, 1.0, 0.72],
        castShadow: false,
        receiveShadow: false,
        shininess: 26,
        onReady: () => { tempCounter.visible = false; stage3d.requestRender(); },
      });

      // 選択中の道具の下に光る丸いスポット台
      spotRing = new THREE.Mesh(
        geo('shopSpotRing', () => { const r = new THREE.RingGeometry(0.45, 0.58, 28); r.rotateX(-Math.PI / 2); return r; }),
        new THREE.MeshBasicMaterial({ color: '#ffd966', transparent: true, opacity: 0.88, depthWrite: false }),
      );
      spotRing.position.set(SLOT_X[selected], 1.18, 0.28);
      scene.add(spotRing);

      // 3つの道具(竿・エサ瓶・仕掛け箱)を丸い木製台座＋接地影つきでカウンター上へ配置
      const pedMat = new THREE.MeshPhongMaterial({ color: '#c8925a', map: woodTex, specular: '#4a3622', shininess: 32 });
      const pedGeo = geo('shopPedV2', () => new THREE.CylinderGeometry(0.42, 0.46, 0.1, 20));
      for (const k of ['rod', 'bait', 'rig']) {
        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.set(SLOT_X[k], 1.12, 0.28);
        scene.add(ped);
        const pSh = makeContactShadow(0.52, 0.52, 0.45, 0.0);
        pSh.position.set(SLOT_X[k], 1.09, 0.28);
        scene.add(pSh);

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
          shininess: spec.shininess || 28,
          specular: spec.specular || '#3e3328',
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
      const flick = Math.sin(t * 6.5) * 0.18 + Math.sin(t * 11.2) * 0.08;
      warmLight.intensity = 4.2 + flick;
      if (lanternHalo) {
        const s = 1.5 + flick * 0.18;
        lanternHalo.scale.set(s, s, 1);
      }
      spark.update(dt);
      return true;
    },
    dispose() {
      spotRing?.material?.dispose();
      lanternHaloMat?.dispose();
    },
  };
}
