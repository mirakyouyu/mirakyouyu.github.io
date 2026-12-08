// 地図の3D:9つの釣り場が手前(小川)から奥(伝説の場所)へS字に並ぶ島の盤。
// 止まっているときは描かない(ondemand)。開通の演出:カメラが寄る → 道の点がポンポン出る → 霧が晴れてピンが跳ねる
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { SPOTS } from '../../data/spots.js';
import { addLights, lambert, basic, geo, soft } from '../sharedAssets.js';
import * as P from '../builders/propBuilder.js';
import { mergeStatic } from '../mergeStatic.js';
import { sparkles, easeOut, easeOutBack, clamp01 } from './common.js';

const GAP = 3.0;
export const nodePos = (i) => new THREE.Vector3(Math.sin(i * 1.15) * 2.0, 0, 4 - i * GAP);
const DOTS = 6;

export function createMapScene({ unlockedIds = ['brook'], hiddenIds = [], currentId = 'brook' } = {}) {
  // hiddenIds:開いたけれど、まだ演出を見ていない釣り場(はじめは閉じた見た目で出す)
  let scene, camera, spark, ring;
  const nodes = []; // { spot, open, locked, fog, dots: [] }
  let camZ = 0, camTarget = 0, anim = null, popT = [];
  const shown = new Set(unlockedIds.filter((id) => !hiddenIds.includes(id)));

  function placeCam() { camera.position.set(0, 8.5, camZ + 6.5); camera.lookAt(0, 0, camZ - 0.6); }
  function setOpen(i, open) {
    const n = nodes[i];
    n.open.visible = open; n.locked.visible = !open; n.fog.visible = !open; n.fog.scale.setScalar(1);
    if (i > 0) n.dots.forEach((d) => { d.visible = open; d.scale.setScalar(1); });
  }
  const clampZ = (z) => Math.max(nodePos(SPOTS.length - 1).z + 1.5, Math.min(nodePos(0).z - 0.5, z));

  const ctrl = {
    profile: { mode: 'ondemand', maxDpr: 1.5 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#a8dcec');
      scene.fog = new THREE.Fog('#a8dcec', 12, 26);
      camera = new THREE.PerspectiveCamera(46, 1, 0.1, 60);
      addLights(scene, { ground: '#3f7aa0' });
      // 盤:海と、釣り場ごとの島
      const board = new THREE.Group();
      const sea = new THREE.Mesh(geo('mapSea', () => { const p = new THREE.PlaneGeometry(14, SPOTS.length * GAP + 14); p.rotateX(-Math.PI / 2); return p; }), lambert('#5bb4d6'));
      sea.position.set(0, -0.35, 4 - (SPOTS.length - 1) * GAP / 2); board.add(sea);
      SPOTS.forEach((s, i) => {
        const p = nodePos(i);
        const land = s.diorama === 'ocean' ? null : (s.visual.bank || s.visual.ground);
        if (land) {
          // 小さな浮島:土の側面+草の上面(箱庭と同じ作り)
          const dirt = new THREE.Mesh(geo('mapDirt', () => { const c = new THREE.CylinderGeometry(1, 0.82, 1, 20); const col = new Float32Array(c.attributes.position.count * 3); for (let k = 0; k < col.length / 3; k++) { const v = 0.55 + (c.attributes.position.getY(k) + 0.5) * 0.45; col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = v; } c.setAttribute('color', new THREE.BufferAttribute(col, 3)); return c; }), soft('#9a6b45'));
          dirt.position.set(p.x, -0.42, p.z); dirt.scale.set(1.5, 0.45, 1.25); board.add(dirt);
          const top = new THREE.Mesh(geo('mapTop', () => { const c = new THREE.CylinderGeometry(1, 1, 1, 20); const col = new Float32Array(c.attributes.position.count * 3).fill(1); c.setAttribute('color', new THREE.BufferAttribute(col, 3)); return c; }), soft(s.diorama === 'coast' ? '#e6d2a0' : land));
          top.position.set(p.x, -0.17, p.z); top.scale.set(1.52, 0.08, 1.27); board.add(top);
          // 飾りの木・岩
          for (let k = 0; k < 3; k++) {
            const a = k * 2.1 + i;
            const o = s.diorama === 'coast' ? P.softRock({ s: 0.22, color: s.visual.rock || '#9aa0a0' }) : s.diorama === 'legend' ? P.softTree({ h: 0.75, color: '#f0a8c8' }) : k % 2 ? P.softTree({ h: 0.7, color: '#5aa84a' }) : P.softPine({ h: 0.8, color: s.visual.tree || '#3f7d4a' });
            o.position.set(p.x + Math.cos(a) * 1.0, -0.13, p.z + Math.sin(a) * 0.78); board.add(o);
          }
        } else {
          // 海の釣り場は、水面に浮かぶ白い輪
          const r = new THREE.Mesh(geo('mapBuoy', () => { const t = new THREE.TorusGeometry(1, 0.08, 4, 16); t.rotateX(Math.PI / 2); return t; }), lambert(s.visual.dark ? '#5a6aa8' : '#e8f4fa'));
          r.position.set(p.x, -0.3, p.z); board.add(r);
        }
      });
      mergeStatic(board);
      scene.add(board);

      SPOTS.forEach((s, i) => {
        const p = nodePos(i);
        const g = new THREE.Group(); g.position.copy(p); scene.add(g);
        const open = new THREE.Group();
        const pin = P.mapPin({ color: s.visual.water }); open.add(pin);
        const flag = new THREE.Mesh(geo('cone4', () => new THREE.ConeGeometry(1, 1, 4)), lambert('#ffcc4d')); flag.position.y = 0.45; flag.scale.set(0.16, 0.4, 0.16); flag.rotation.x = Math.PI; open.add(flag);
        g.add(open);
        const locked = P.mapPin({ locked: true }); g.add(locked);
        // まだ開いていない島は、ふわっとした雲でかくす
        const fogMat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, emissive: '#dfe9f0', emissiveIntensity: 0.35 });
        const fog = new THREE.Group(); fog.material = fogMat; fog.position.y = 0.3;
        for (const [x, y, z, r] of [[0, 0, 0, 0.85], [0.75, -0.15, 0.2, 0.6], [-0.75, -0.12, 0.1, 0.62], [0.2, 0.25, -0.3, 0.6]]) { const c = new THREE.Mesh(geo('ico2', () => new THREE.IcosahedronGeometry(1, 2)), fogMat); c.position.set(x, y, z); c.scale.set(r, r * 0.8, r); fog.add(c); }
        g.add(fog);
        const dots = [];
        if (i > 0) {
          const a = nodePos(i - 1), b = p;
          for (let k = 1; k <= DOTS; k++) {
            const q = a.clone().lerp(b, k / (DOTS + 1));
            const d = new THREE.Mesh(geo('dot', () => new THREE.CylinderGeometry(1, 1, 1, 6)), lambert(s.diorama === 'ocean' ? '#ffffff' : '#f4e2b0'));
            d.scale.set(0.11, 0.05, 0.11);
            const dw = new THREE.Group(); dw.position.set(q.x, -0.08, q.z); dw.add(d); scene.add(dw); dots.push(dw);
          }
        }
        nodes.push({ spot: s, group: g, open, locked, fog, dots });
        setOpen(i, shown.has(s.id));
      });
      ring = new THREE.Mesh(geo('ring', () => { const r = new THREE.RingGeometry(0.75, 0.9, 24); r.rotateX(-Math.PI / 2); return r; }), basic('#ffffff', { transparent: true, opacity: 0.8, depthWrite: false }).clone());
      scene.add(ring);
      spark = sparkles(scene, 48);
      this.setCurrent(currentId, false);
      return { scene, camera };
    },
    setCurrent(id, move = true) {
      const i = Math.max(0, SPOTS.findIndex((s) => s.id === id));
      const p = nodePos(i); ring.position.set(p.x, 0.12, p.z);
      camTarget = clampZ(p.z);
      if (!move) { camZ = camTarget; placeCam(); }
      stage3d.requestRender();
    },
    pan(dyPx) { anim = null; camTarget = clampZ(camTarget + dyPx * 0.02); camZ = camTarget; placeCam(); stage3d.requestRender(); },
    // 画面のタップ位置に近い釣り場(半径 44px 以内)
    pick(x, y, w, h) {
      let best = null, bd = 44;
      nodes.forEach((n) => {
        const v = n.group.position.clone(); v.y += 0.2; v.project(camera);
        if (v.z < -1 || v.z > 1) return; // カメラの後ろ
        const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
        const dd = Math.hypot(sx - x, sy - y);
        if (dd < bd) { bd = dd; best = n.spot.id; }
      });
      return best;
    },
    // 開通の演出。ids は開く順。終わったら(飛ばしても)onDone
    playUnlock(ids, onDone) {
      const list = ids.map((id) => SPOTS.findIndex((s) => s.id === id)).filter((i) => i > 0).sort((a, b) => a - b);
      if (!list.length) { onDone?.(); return; }
      const seg = list.length > 1 ? 1.0 : 1.8;
      anim = { list, k: 0, t: 0, seg, onDone, fired: false };
      stage3d.requestRender();
    },
    skip() {
      if (!anim) return;
      const a = anim; anim = null;
      a.list.forEach((i) => setOpen(i, true));
      const last = nodePos(a.list[a.list.length - 1]); camTarget = clampZ(last.z); camZ = camTarget; placeCam();
      stage3d.requestRender();
      a.onDone?.();
    },
    isAnimating: () => !!anim,
    update(dt, t) {
      let busy = false;
      if (anim) {
        busy = true;
        anim.t += dt;
        const i = anim.list[anim.k], n = nodes[i];
        const a = nodePos(i - 1), b = nodePos(i);
        const k = anim.t / anim.seg;
        if (!anim.inited) { anim.inited = true; n.dots.forEach((d) => { d.visible = false; }); n.fog.visible = true; n.locked.visible = true; n.open.visible = false; }
        // カメラ:2つの釣り場のあいだへ
        const cz = clampZ((a.z + b.z) / 2);
        camZ += (cz - camZ) * Math.min(1, dt * 6);
        // 道の点
        const dk = clamp01((k - 0.22) / 0.45);
        n.dots.forEach((d, j) => {
          const on = dk * DOTS > j;
          if (on && !d.visible) { d.visible = true; d.userData.t = 0; }
          if (d.visible) { d.userData.t = (d.userData.t || 0) + dt; d.scale.setScalar(easeOutBack(clamp01(d.userData.t / 0.25))); }
        });
        // 霧が晴れてピンが跳ねる
        const fk = clamp01((k - 0.67) / 0.33);
        if (fk > 0) {
          n.fog.scale.setScalar(1 - easeOut(fk)); n.fog.material.opacity = 0.85 * (1 - fk);
          if (!anim.fired) {
            anim.fired = true; n.locked.visible = false; n.open.visible = true; popT[i] = 0;
            spark.burst(b.clone().setY(0.6), { count: 26, speed: 2.2, up: 2.6, size: [0.04, 0.08], life: 1.3, colors: ['#ffd34d', '#fff1b0', '#ffffff'] });
          }
        }
        if (k >= 1) {
          setOpen(i, true);
          anim.k++; anim.t = 0; anim.fired = false; anim.inited = false;
          if (anim.k >= anim.list.length) { const done = anim.onDone; anim = null; done?.(); }
        }
      } else if (Math.abs(camTarget - camZ) > 0.01) { camZ += (camTarget - camZ) * Math.min(1, dt * 6); busy = true; }
      // 跳ねるピン
      popT.forEach((pt, i) => {
        if (pt == null) return;
        popT[i] = pt + dt; const q = clamp01(popT[i] / 0.6);
        nodes[i].open.position.y = Math.sin(q * Math.PI) * 0.5; nodes[i].open.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.25);
        if (q >= 1) popT[i] = null; else busy = true;
      });
      ring.material.opacity = 0.55 + Math.sin(t * 3) * 0.25;
      if (spark.update(dt)) busy = true;
      placeCam();
      return busy;
    },
    dispose() { nodes.forEach((n) => n.fog.material.dispose()); ring.material.dispose(); },
  };
  return ctrl;
}
