// 釣果の3D:魚が水から飛び出してお披露目。★で演出が変わる。逃げたときは波紋だけ。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { acquire } from '../modelRegistry.js';
import { spotById } from '../../data/spots.js';
import { addLights, geo, basic, fishEnvironment } from '../sharedAssets.js';
import { water, setSky, skyEnvironment } from '../builders/worldBuilder.js';
import { sparkles, splashes, rippleRing, easeOut, clamp01 } from './common.js';

// ★ごとの演出:溜め秒・跳ねる高さ・回転数・星の数・星の色・光の色
const FX = {
  1: { charge: 0, jump: 1.0, spin: 0, stars: 0, colors: ['#ffffff'], glow: null, burst: false },
  2: { charge: 0, jump: 1.3, spin: 0, stars: 14, colors: ['#bff0d0', '#7fd1a0'], glow: '#bff0d0', burst: false },
  3: { charge: 0.2, jump: 1.6, spin: 1, stars: 22, colors: ['#9fd8ff', '#ffe27a'], glow: '#9fd8ff', burst: true },
  4: { charge: 0.35, jump: 2.0, spin: 1, stars: 32, colors: ['#e2c2ff', '#ffffff', '#c58cff'], glow: '#c58cff', burst: true },
  5: { charge: 0.55, jump: 2.3, spin: 1, stars: 45, colors: ['#ffd34d', '#fff1b0', '#ff9a3d'], glow: '#ffd34d', burst: true },
};

export function createResultScene({ fish = null, spotId = 'brook', caught = true } = {}) {
  let scene, camera, model, wat, spark, splash, rings = [], burstGroup, glowDisc;
  const timers = [];
  let glint = 0;
  let t0 = null, spinVel = 0, userRot = 0, dragging = false, lastInteract = 0, downgraded = false;
  const fx = fish ? FX[fish.rarity] : null;

  const ctrl = {
    profile: { mode: 'full', maxDpr: 1.5 },
    init({ renderer }) {
      const spot = spotById(spotId);
      scene = new THREE.Scene();
      scene.environment = fishEnvironment(renderer); scene.environmentIntensity = 0.6;
      setSky(scene, { sky: spot.visual.sky, fog: spot.visual.sky, near: 6, far: 18 });
      camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
      camera.position.set(0, 1.8, 5.2); camera.lookAt(0, 0.55, 0);
      addLights(scene, { sky: '#ffffff', ground: spot.visual.ground });
      const rim = new THREE.DirectionalLight('#ffffff', 1.2); rim.position.set(-2, 3, -4); scene.add(rim);

      wat = water({ w: 14, d: 10, color: spot.visual.water, amp: 0.05, opacity: 1 });
      wat.position.y = -0.4; scene.add(wat);
      spark = sparkles(scene);
      splash = splashes(scene, 48, -0.45);
      for (let i = 0; i < 3; i++) { const r = rippleRing(); r.position.y = -0.36; scene.add(r); rings.push(r); }

      if (caught && fish) {
        // 背中の光(★2〜)
        if (fx.glow) {
          glowDisc = new THREE.Mesh(geo('glowDisc', () => new THREE.CircleGeometry(1, 20)), new THREE.MeshBasicMaterial({ color: fx.glow, transparent: true, opacity: 0, depthWrite: false }));
          glowDisc.position.set(0, 0.8, -1.2); scene.add(glowDisc);
        }
        // 放射状の光条(★3〜)
        if (fx.burst) {
          burstGroup = new THREE.Group();
          const rayG = geo('ray', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-0.12, 2.6); s.lineTo(0.12, 2.6); s.closePath(); return new THREE.ShapeGeometry(s); });
          const n = fish.rarity === 5 ? 14 : 10;
          for (let i = 0; i < n; i++) {
            const r = new THREE.Mesh(rayG, new THREE.MeshBasicMaterial({ color: fx.glow, transparent: true, opacity: fish.rarity >= 4 ? 0.32 : 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
            r.rotation.z = (i / n) * Math.PI * 2; burstGroup.add(r);
          }
          burstGroup.position.set(0, 0.8, -1.4); burstGroup.scale.setScalar(0); scene.add(burstGroup);
        }
        model = acquire('fish', fish.fishId, { variant: fish.variant || 'normal' });
        const s = 1.9 / model.userData.length * 0.85 * (fish.variant === 'giant' ? 1.28 : 1);
        model.scale.setScalar(s);
        model.position.set(0, -1.4, 0);
        scene.add(model);
      }
      return { scene, camera };
    },

    update(dt, t) {
      wat.userData.update(t);
      let busy = false;
      if (model && t0 !== null && (fish.variant === 'shiny' || fish.variant === 'gold')) {
        glint += dt;
        if (glint > 0.12) {
          glint = 0;
          const p = model.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.3) * 0.6, (Math.random() - 0.5) * 0.4));
          spark.burst(p, { count: 1, speed: 0.2, up: 0.4, size: [0.03, 0.06], life: 0.8, colors: fish.variant === 'gold' ? ['#ffd34d', '#fff1b0'] : ['#ffffff', '#cfe8ff'] });
        }
      }
      if (caught && fish) {
        const tc = t - fx.charge;
        // 溜め:水面が光る
        if (t < fx.charge) {
          const k = t / Math.max(fx.charge, 0.01);
          wat.material.emissive?.set(fx.glow || '#000000'); wat.material.emissiveIntensity = k * 0.6;
          if (fish.rarity >= 4) camera.position.x = Math.sin(t * 60) * 0.02 * k;
        } else {
          wat.material.emissiveIntensity = Math.max(0, (wat.material.emissiveIntensity || 0) - dt * 1.5);
        }
        if (tc >= 0 && t0 === null) {
          t0 = t;
          camera.position.x = 0;
          splash.burst(new THREE.Vector3(0, -0.4, 0), { count: 16, speed: 1.6, up: 3.2, size: [0.04, 0.09], life: 0.9, colors: ['#ffffff', '#d8f3ff'] });
          rings[0].userData.play(1.4, 2.2);
          if (fx.stars) spark.burst(new THREE.Vector3(0, 0.6, 0), { count: fx.stars, speed: 2.2, up: 1.5, size: [0.03, 0.07], life: 1.6, colors: fx.colors });
          if (fish.rarity >= 4) timers.push(setTimeout(() => rings[1].userData.play(1.2, 3), 120));
        }
        if (t0 !== null) {
          const k = t - t0;
          // 飛び出し → 頂点 → 定位置(y=0.75)へ落ち着く
          const up = 0.55;
          let y;
          if (k < up) { const a = k / up; y = -1.4 + (0.75 + fx.jump * 0.6 + 1.4) * easeOut(a); }
          else { const a = clamp01((k - up) / 0.5); y = 0.75 + fx.jump * 0.6 * (1 - easeOut(a)) + Math.sin(k * 1.6) * 0.05 * a; }
          model.position.y = y;
          if (fx.spin && k < up + 0.3) model.rotation.z = Math.min(1, k / (up + 0.3)) * Math.PI * 2;
          else model.rotation.z = Math.sin(k * 2) * 0.06;
          // 回転:自動+ドラッグの慣性
          if (!dragging) { spinVel *= Math.pow(0.025, dt); userRot += spinVel * dt; }
          const auto = k * 0.6;
          model.rotation.y = auto + userRot;
          model.userData.anim.update(t, 1.3);
          if (glowDisc) { glowDisc.material.opacity = Math.min(0.55, k * 1.2); glowDisc.scale.setScalar(1.4 + Math.sin(k * 2) * 0.08); }
          if (burstGroup) { burstGroup.scale.setScalar(Math.min(1, k * 2)); burstGroup.rotation.z += dt * (fish.rarity === 5 ? 0.6 : 0.35); }
          if (fish.rarity === 5) { camera.position.x = Math.sin(k * 0.5) * 0.6; camera.lookAt(0, 0.55, 0); }
          // 演出が落ち着いたら 30fps に下げる
          if (!downgraded && k > 5 && performance.now() - lastInteract > 2000) { downgraded = true; stage3d.setProfile({ mode: 'capped', fps: 30, maxDpr: 1.5 }); }
        }
      } else if (t0 === null) {
        // 逃げられた:ポン、ポンと波紋と小さな水しぶき
        t0 = t;
        rings[0].userData.play(1.6, 1.6);
        timers.push(setTimeout(() => { rings[1].userData.play(1.6, 1.2); splash.burst(new THREE.Vector3(0, -0.4, 0), { count: 6, speed: 0.6, up: 1.6, size: [0.03, 0.06], life: 0.6 }); }, 400));
        timers.push(setTimeout(() => rings[2].userData.play(1.8, 1.0), 900));
      } else if (t - t0 > 3 && !downgraded) {
        // 逃げたあとは静かな止め絵にする
        downgraded = true; stage3d.setProfile({ mode: 'ondemand', maxDpr: 1.5 });
        return false;
      }
      for (const r of rings) busy = r.userData.update(dt) || busy;
      busy = spark.update(dt) || busy;
      busy = splash.update(dt) || busy;
      return true;
    },

    // 画面のドラッグで魚を回す
    dragStart() { dragging = true; spinVel = 0; this.wake(); },
    dragMove(dx) { userRot += dx * 0.012; spinVel = dx * 0.012 * 60; },
    dragEnd() { dragging = false; },
    wake() { lastInteract = performance.now(); if (downgraded) { downgraded = false; stage3d.setProfile({ mode: 'full', maxDpr: 1.5 }); } },
    // 画面上の魚の位置(2D演出用)
    fishScreenPos() {
      if (!model) return null;
      const v = model.position.clone().project(camera);
      const { w, h } = stage3d.getSize();
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
    },
    dispose() { timers.forEach(clearTimeout); },
  };
  return ctrl;
}
