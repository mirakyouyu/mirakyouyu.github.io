// 地図の3D:ひと続きのミニチュア島(world_map.glb)と周囲の海。
// 山の湖・滝・森の池・家の前の小川・桟橋・沖〜伝説の海まで1つの島にまとまっている。
import * as THREE from 'three';
import * as stage3d from '../stage3d.js';
import { SPOTS } from '../../data/spots.js';
import { addLights, lambert, basic, geo } from '../sharedAssets.js';
import { mountGlbAsset } from '../glbProp.js';
import { waterBumpTexture } from '../miniatureTex.js';
import * as P from '../builders/propBuilder.js';
import { sparkles, easeOut, easeOutBack, clamp01 } from './common.js';

// 各釣り場の3D座標(ひと続き島の上＋手前の海)
const SPOT_POS = [
  new THREE.Vector3(0.75, 0.85, 1.95),   // 0: 家の前の小川(橋と民家のそば)
  new THREE.Vector3(-1.65, 0.90, 0.95),  // 1: 森の池(左の睡蓮池)
  new THREE.Vector3(0.15, 1.35, -0.55),  // 2: 渓流(滝つぼ)
  new THREE.Vector3(-0.15, 3.05, -2.05), // 3: 山の湖(雪山の中腹)
  new THREE.Vector3(-1.35, 0.55, 4.15),  // 4: 海辺の岩場(手前の桟橋)
  new THREE.Vector3(1.85, 0.12, 5.45),   // 5: 沖(小舟のそば)
  new THREE.Vector3(-2.05, 0.12, 6.85),  // 6: 遠洋
  new THREE.Vector3(2.15, 0.12, 8.25),   // 7: 深海
  new THREE.Vector3(0.0, 0.18, 9.75),    // 8: 伝説の場所
];
export const nodePos = (i) => SPOT_POS[Math.max(0, Math.min(SPOT_POS.length - 1, i))].clone();
const DOTS = 5;

export function createMapScene({ unlockedIds = ['brook'], hiddenIds = [], currentId = 'brook' } = {}) {
  let scene, camera, spark, ring, boat, seaBump;
  const nodes = [];
  let camZ = 1.6, camTarget = 1.6, anim = null, popT = [];
  const shown = new Set(unlockedIds.filter((id) => !hiddenIds.includes(id)));

  function placeCam() {
    camera.position.set(0.0, 9.6, camZ + 8.6);
    camera.lookAt(0, 0.75, camZ - 0.6);
  }
  function setOpen(i, open) {
    const n = nodes[i];
    n.open.visible = open; n.locked.visible = !open; n.fog.visible = !open; n.fog.scale.setScalar(1);
    if (i > 0) n.dots.forEach((d) => { d.visible = open; d.scale.setScalar(1); });
  }
  const clampZ = (z) => Math.max(-1.6, Math.min(9.2, z));

  const ctrl = {
    profile: { mode: 'capped', fps: 20, maxDpr: 1.25 },
    init() {
      scene = new THREE.Scene();
      scene.background = new THREE.Color('#69c8db');
      scene.fog = new THREE.Fog('#69c8db', 18, 42);
      camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
      addLights(scene, { ground: '#3c98b0' });
      const rim = new THREE.DirectionalLight('#d8f4ff', 0.65);
      rim.position.set(5, 8, -10);
      scene.add(rim);

      // 広々としたエメラルドブルーの海(さざ波がきらめく高級ミニチュア水面)
      seaBump = waterBumpTexture().clone();
      seaBump.needsUpdate = true;
      seaBump.wrapS = seaBump.wrapT = THREE.RepeatWrapping;
      seaBump.repeat.set(9, 9);
      const sea = new THREE.Mesh(
        geo('worldMapSea', () => { const p = new THREE.PlaneGeometry(60, 60); p.rotateX(-Math.PI / 2); return p; }),
        new THREE.MeshPhongMaterial({ color: '#45b8ce', shininess: 95, specular: '#fff6de', bumpMap: seaBump, bumpScale: 0.05 }),
      );
      sea.position.set(0, -0.04, 3);
      scene.add(sea);

      // ひと続きミニチュア島(焼き込み＋最新圧縮プロ版)
      mountGlbAsset(scene, './assets/models/stages/world_map.glb?v=4', {
        position: [0, 0, 0.4],
        scale: 1.0,
        castShadow: false,
        receiveShadow: false,
        shininess: 26,
        shadow: [5.4, 5.2, 0.36, 0.01],
        onReady: () => stage3d.requestRender(),
      });

      // 手前の沖に浮かぶ可愛い木製小舟(焼き込みプロ版)
      boat = mountGlbAsset(scene, './assets/models/props/boat_toy.glb?v=4', {
        position: [1.85, 0.04, 5.45],
        rotation: [0, 0.65, 0],
        scale: 0.9,
        castShadow: false,
        receiveShadow: false,
        onReady: () => stage3d.requestRender(),
      });

      // 島のまわりを浮かぶふわふわの雲
      const cldMat = lambert('#ffffff');
      const cldGeo = geo('mapCloudBall', () => new THREE.SphereGeometry(1, 10, 8));
      for (const [x, y, z, s] of [[-3.4, 5.2, -3.5, 0.72], [3.2, 5.8, -2.8, 0.85], [0.4, 6.2, -5.2, 0.65]]) {
        const cg = new THREE.Group();
        for (const [ox, oy, oz, r] of [[0, 0, 0, 1], [-0.8, -0.2, 0, 0.7], [0.8, -0.18, 0, 0.72]]) {
          const m = new THREE.Mesh(cldGeo, cldMat);
          m.position.set(ox, oy, oz); m.scale.set(r, r * 0.75, r * 0.7); cg.add(m);
        }
        cg.position.set(x, y, z); cg.scale.setScalar(s); scene.add(cg);
      }

      // 9つの釣り場ピン・航路ドット・未開放の雲
      SPOTS.forEach((s, i) => {
        const p = nodePos(i);
        const g = new THREE.Group(); g.position.copy(p); scene.add(g);

        const open = new THREE.Group();
        const badge = new THREE.Mesh(geo('pinDisc', () => new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18)), lambert('#ffffff'));
        open.add(badge);
        const inner = new THREE.Mesh(geo('pinIn', () => new THREE.CylinderGeometry(0.32, 0.32, 0.1, 18)), lambert(s.visual.water));
        inner.position.y = 0.01; open.add(inner);
        const flag = new THREE.Mesh(geo('cone4', () => new THREE.ConeGeometry(1, 1, 4)), lambert('#ffd04a'));
        flag.position.y = 0.58; flag.scale.set(0.18, 0.42, 0.18); flag.rotation.x = Math.PI;
        open.add(flag);
        g.add(open);

        const locked = new THREE.Group();
        const lDisc = new THREE.Mesh(geo('pinDisc', () => new THREE.CylinderGeometry(0.36, 0.36, 0.08, 16)), lambert('#8094a2'));
        locked.add(lDisc);
        g.add(locked);

        // 未開放エリアを覆うやわらかい雲
        const fogMat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.88, emissive: '#e6f4f8', emissiveIntensity: 0.3 });
        const fog = new THREE.Group(); fog.material = fogMat; fog.position.y = 0.35;
        for (const [x, y, z, r] of [[0, 0, 0, 0.68], [0.55, -0.1, 0.12, 0.48], [-0.55, -0.08, 0.08, 0.5]]) {
          const c = new THREE.Mesh(geo('ico2', () => new THREE.IcosahedronGeometry(1, 2)), fogMat);
          c.position.set(x, y, z); c.scale.set(r, r * 0.72, r); fog.add(c);
        }
        g.add(fog);

        const dots = [];
        if (i > 0) {
          const a = nodePos(i - 1), b = p;
          for (let k = 1; k <= DOTS; k++) {
            const q = a.clone().lerp(b, k / (DOTS + 1));
            q.y += Math.sin((k / (DOTS + 1)) * Math.PI) * 0.25 + 0.08;
            const d = new THREE.Mesh(geo('dot', () => new THREE.SphereGeometry(0.09, 10, 8)), lambert(s.diorama === 'ocean' ? '#ffffff' : '#ffe8a8'));
            const dw = new THREE.Group(); dw.position.copy(q); dw.add(d); scene.add(dw); dots.push(dw);
          }
        }
        nodes.push({ spot: s, group: g, open, locked, fog, dots });
        setOpen(i, shown.has(s.id));
      });

      ring = new THREE.Mesh(
        geo('ring', () => { const r = new THREE.RingGeometry(0.55, 0.72, 24); r.rotateX(-Math.PI / 2); return r; }),
        basic('#ffffff', { transparent: true, opacity: 0.9, depthWrite: false }).clone(),
      );
      scene.add(ring);
      spark = sparkles(scene, 48);
      this.setCurrent(currentId, false);
      return { scene, camera };
    },
    setCurrent(id, move = true) {
      const i = Math.max(0, SPOTS.findIndex((s) => s.id === id));
      const p = nodePos(i);
      ring.position.set(p.x, p.y + 0.1, p.z);
      camTarget = clampZ(p.z);
      if (!move) { camZ = camTarget; placeCam(); }
      stage3d.requestRender();
    },
    pan(dyPx) { anim = null; camTarget = clampZ(camTarget + dyPx * 0.02); camZ = camTarget; placeCam(); stage3d.requestRender(); },
    pick(x, y, w, h) {
      let best = null, bd = 48;
      nodes.forEach((n) => {
        const v = n.group.position.clone(); v.y += 0.3; v.project(camera);
        if (v.z < -1 || v.z > 1) return;
        const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
        const dd = Math.hypot(sx - x, sy - y);
        if (dd < bd) { bd = dd; best = n.spot.id; }
      });
      return best;
    },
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
      if (seaBump) seaBump.offset.set(Math.sin(t * 0.12) * 0.1, t * 0.035);
      if (boat) { boat.position.y = 0.02 + Math.sin(t * 1.4) * 0.04; boat.rotation.z = Math.sin(t * 1.1) * 0.04; }
      if (anim) {
        anim.t += dt;
        const i = anim.list[anim.k], n = nodes[i];
        const a = nodePos(i - 1), b = nodePos(i);
        const k = anim.t / anim.seg;
        if (!anim.inited) { anim.inited = true; n.dots.forEach((d) => { d.visible = false; }); n.fog.visible = true; n.locked.visible = true; n.open.visible = false; }
        const cz = clampZ((a.z + b.z) / 2);
        camZ += (cz - camZ) * Math.min(1, dt * 6);
        const dk = clamp01((k - 0.22) / 0.45);
        n.dots.forEach((d, j) => {
          const on = dk * DOTS > j;
          if (on && !d.visible) { d.visible = true; d.userData.t = 0; }
          if (d.visible) { d.userData.t = (d.userData.t || 0) + dt; d.scale.setScalar(easeOutBack(clamp01(d.userData.t / 0.25))); }
        });
        const fk = clamp01((k - 0.67) / 0.33);
        if (fk > 0) {
          n.fog.scale.setScalar(1 - easeOut(fk)); n.fog.material.opacity = 0.85 * (1 - fk);
          if (!anim.fired) {
            anim.fired = true; n.locked.visible = false; n.open.visible = true; popT[i] = 0;
            spark.burst(b.clone().add(new THREE.Vector3(0, 0.6, 0)), { count: 26, speed: 2.2, up: 2.6, size: [0.04, 0.08], life: 1.3, colors: ['#ffd34d', '#fff1b0', '#ffffff'] });
          }
        }
        if (k >= 1) {
          setOpen(i, true);
          anim.k++; anim.t = 0; anim.fired = false; anim.inited = false;
          if (anim.k >= anim.list.length) { const done = anim.onDone; anim = null; done?.(); }
        }
      } else if (Math.abs(camTarget - camZ) > 0.01) { camZ += (camTarget - camZ) * Math.min(1, dt * 6); }

      popT.forEach((pt, i) => {
        if (pt == null) return;
        popT[i] = pt + dt; const q = clamp01(popT[i] / 0.6);
        nodes[i].open.position.y = Math.sin(q * Math.PI) * 0.5; nodes[i].open.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.25);
        if (q >= 1) popT[i] = null;
      });
      ring.material.opacity = 0.55 + Math.sin(t * 3) * 0.25;
      ring.scale.setScalar(1 + Math.sin(t * 2.5) * 0.06);
      spark.update(dt);
      placeCam();
      return true;
    },
    dispose() { nodes.forEach((n) => n.fog.material.dispose()); ring.material.dispose(); seaBump?.dispose(); },
  };
  return ctrl;
}
