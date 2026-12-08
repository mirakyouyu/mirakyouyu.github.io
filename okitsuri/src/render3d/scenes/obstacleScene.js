// 木を切る3D:斧スイング・ヒットストップ・揺れ・木くず・4段階・最後に割れて道が開く。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { acquire } from '../modelRegistry.js';
import { addLights, lambert, geo } from '../sharedAssets.js';
import { water, setSky } from '../builders/worldBuilder.js';
import * as P from '../builders/propBuilder.js';
import { chips, sparkles, easeOut, clamp01 } from './common.js';
import { mergeStatic } from '../mergeStatic.js';

const AXE_REST = { x: 1.3, y: 1.5, z: 1.6, rz: 0.9 };
const AXE_HIT = { x: 0.55, y: 0.75, z: 0.7, rz: -0.8 };

export function createObstacleScene({ stage = 0, cleared = false } = {}) {
  let scene, camera, tree, axe, chip, spark, farLight, pondWater;
  let freezeUntil = 0, swingT = -1, shake = 0, finishT = -1, idleSince = 0, slow = false;
  let pending = null; // 斧が当たった瞬間に起こすこと
  const timers = [];
  const IMPACT = 0.09; // 振り下ろしが当たる時刻(秒)
  const camBase = new THREE.Vector3(0, 3.0, 9.6);
  const camLook = new THREE.Vector3(0, 1.1, 0);

  return {
    profile: { mode: 'full', maxDpr: 1.5 },
    init() {
      scene = new THREE.Scene();
      setSky(scene, { sky: '#a8d8c0', fog: '#c8ebd8', near: 7, far: 20 });
      camera = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
      camera.position.copy(camBase); camera.lookAt(camLook);
      addLights(scene, { sky: '#e8fff0', ground: '#4f7a35', sunPos: [-3, 8, -6] });
      // 小道と草地
      const ground = new THREE.Mesh(geo('groundBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#6aa84f')); ground.scale.set(20, 0.2, 30); ground.position.y = -0.5; scene.add(ground);
      const path = new THREE.Mesh(geo('groundBox', () => new THREE.BoxGeometry(1, 1, 1)), lambert('#c9a46a')); path.scale.set(1.8, 0.02, 30); path.position.set(0, -0.39, -6); scene.add(path);
      const sides = [[-2.6, 1.2, 'b', 1.8], [2.8, 0.6, 'c', 2.4], [-3.4, -1.6, 'c', 2.8], [3.4, -2.4, 'b', 2.2], [-2.2, -4, 'c', 2.6], [2.4, -5, 'c', 3]];
      for (const [x, z, k, h] of sides) { const t = k === 'c' ? P.conifer({ h }) : P.broadleaf({ h }); t.position.set(x, -0.4, z); scene.add(t); }
      for (let i = 0; i < 6; i++) { const g = P.grass(); g.position.set((i % 2 ? 1 : -1) * (1.2 + (i % 3) * 0.3), -0.4, 2 - i * 1.2); scene.add(g); }
      const r = P.rock({ s: 0.4, moss: true }); r.position.set(-1.6, -0.4, 1.6); scene.add(r);
      // 奥の森の池(道が開いたら見える)
      const pond = new THREE.Group();
      const pw = water({ w: 6, d: 4, seg: 4, color: '#2f7f74', amp: 0.02 }); pond.add(pw); pondWater = pw;
      for (let i = 0; i < 3; i++) { const l = P.lilyPad({ s: 0.35 }); l.position.set(-1.2 + i * 1.1, 0.03, (i % 2) * 0.8 - 0.4); pond.add(l); }
      for (const [x, z, h] of [[-3, -2.4, 2.6], [-1, -2.8, 3], [1.4, -2.6, 2.4], [3.2, -2, 2.8]]) { const t = P.conifer({ h }); t.position.set(x, 0, z); pond.add(t); }
      mergeStatic(pond, new Set([pw]));
      pond.position.set(0, -0.45, -11); scene.add(pond);
      { const bg = new THREE.Group(); for (const o of scene.children.slice()) if (o.isMesh || o.isGroup) { if (o !== pond) bg.add(o); } scene.add(bg); mergeStatic(bg); }
      farLight = new THREE.PointLight('#fff2c0', 0, 14); farLight.position.set(0, 2.5, -8); scene.add(farLight);

      tree = acquire('prop', 'fallenTree'); tree.position.set(0, 0.05, 0); scene.add(tree);
      tree.userData.setStage(stage);
      axe = acquire('prop', 'axe'); axe.scale.setScalar(0.75); scene.add(axe);
      setAxe(0);
      chip = chips(scene, 96, -0.38);
      spark = sparkles(scene, 32);
      if (cleared) { tree.visible = false; axe.visible = false; camBase.set(0, 2.4, 5.2); camera.position.copy(camBase); finishT = 3; farLight.intensity = 1.2; }
      idleSince = performance.now();
      return { scene, camera };
    },

    // タップ1回。stage は打った後の見た目段階、strength は揺れの強さ。効果は斧が当たった瞬間に出す
    hit(newStage, strength = 1) {
      if (pending) impact();
      swingT = 0; pending = { kind: 'hit', newStage, strength };
      this.wake();
    },
    finish() {
      if (pending) impact();
      swingT = 0; pending = { kind: 'finish' };
      this.wake();
    },
    wake() { idleSince = performance.now(); if (slow) { slow = false; stage3d.setProfile({ mode: 'full', maxDpr: 1.5 }); } },

    update(dt, t) {
      const frozen = performance.now() < freezeUntil;
      const d = frozen ? 0 : dt;
      // 斧:振りかぶり(35ms)→振り下ろし(55ms)→戻り(110ms)
      if (swingT >= 0) {
        const before = swingT;
        swingT += d;
        if (pending && before < IMPACT && swingT >= IMPACT) impact();
        const a = swingT;
        let k;
        if (a < 0.035) k = -0.25 * (a / 0.035);
        else if (a < 0.09) k = -0.25 + 1.25 * ((a - 0.035) / 0.055);
        else if (a < 0.2) k = 1 - (a - 0.09) / 0.11;
        else { k = 0; swingT = -1; }
        setAxe(k);
      }
      // 揺れ
      const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
      if (!frozen) shake *= Math.pow(0.0005, dt);
      // フィニッシュ:左右に割れて転がる → カメラが奥へ
      if (finishT >= 0) {
        finishT += d;
        const k = clamp01(finishT / 0.8);
        const { left, right, notch, shadow } = tree.userData.parts;
        left.position.set(-k * 2.2, -0.35 * k, k * 0.6); left.rotation.set(0, 0, -0.2 - k * 2.4);
        right.position.set(k * 2.2, -0.35 * k, k * 0.6); right.rotation.set(0, 0, 0.2 + k * 2.4);
        notch.visible = false; shadow.material.opacity = 0.22 * (1 - k);
        if (finishT > 0.25) axe.visible = false;
        if (finishT > 0.8) { left.visible = right.visible = false; }
        const c = clamp01((finishT - 0.3) / 1.1);
        camBase.set(0, 3.0 - c * 0.6, 9.6 - easeOut(c) * 4.4);
        farLight.intensity = c * 1.2;
        scene.fog.near = 7 + c * 6; scene.fog.far = 20 + c * 10;
      }
      camera.position.set(camBase.x + sx, camBase.y + sy, camBase.z);
      const cc = finishT >= 0 ? easeOut(clamp01((finishT - 0.3) / 1.1)) : 0;
      camera.lookAt(camLook.x, camLook.y - cc * 0.5, camLook.z - cc * 4);
      chip.update(d); spark.update(d);
      if (finishT >= 0) pondWater.userData.update(t);
      // 3秒さわらなければ 20fps に下げる
      if (!slow && performance.now() - idleSince > 3000 && (finishT < 0 || finishT > 2)) { slow = true; stage3d.setProfile({ mode: 'capped', fps: 20, maxDpr: 1.5 }); }
      return true;
    },
    dispose() { timers.forEach(clearTimeout); },
  };

  // 斧が木に当たった瞬間:止める・揺らす・木くず・切り込みを進める
  function impact() {
    const p = pending; pending = null;
    if (!p) return;
    const at = new THREE.Vector3(0, 0.35, 0.35);
    if (p.kind === 'hit') {
      freezeUntil = performance.now() + 35;
      shake = 0.03 + p.strength * 0.03;
      tree.userData.setStage(p.newStage);
      const count = [7, 7, 12, 18][p.newStage] || 7;
      chip.burst(at, { count, speed: 2 + p.strength, up: 2.5 + p.strength, size: [0.06, 0.14], life: 1.1, colors: ['#e8c28a', '#c08a4a', '#8a5a2c'], dir: new THREE.Vector3(0.3, 0, 0.8) });
      if (p.newStage >= 2) chip.burst(at, { count: 3, speed: 1.5, up: 2, size: [0.08, 0.12], life: 1.4, colors: ['#5ea84e', '#4f8a3c'] });
    } else {
      freezeUntil = performance.now() + 120; shake = 0.16;
      timers.push(setTimeout(() => {
        finishT = 0;
        chip.burst(at, { count: 40, speed: 5, up: 5, size: [0.07, 0.18], life: 1.6, colors: ['#e8c28a', '#c08a4a', '#8a5a2c'] });
        chip.burst(at, { count: 16, speed: 3.5, up: 4, size: [0.1, 0.16], life: 1.8, colors: ['#5ea84e', '#4f8a3c', '#6aa84f'] });
        spark.burst(at, { count: 20, speed: 3, up: 2, size: [0.04, 0.08], life: 1.2, colors: ['#fff6c0', '#ffffff'] });
      }, 120));
    }
  }

  function setAxe(k) {
    // k: 0 = 構え, 1 = 当たった位置, 負 = 振りかぶり
    const a = AXE_REST, b = AXE_HIT;
    axe.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + (k < 0 ? -k * 0.4 : 0), a.z + (b.z - a.z) * k);
    axe.rotation.set(0.2, -0.5, a.rz + (b.rz - a.rz) * k + (k < 0 ? -k * 0.8 : 0));
  }
}
