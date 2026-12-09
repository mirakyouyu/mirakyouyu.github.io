// 釣り中(スマホ放置中)の3D:実際のステージの桟橋から自分目線で竿を垂らし、
// 置いた時間に合わせて「昼(0〜10分) → 夕暮れ(10〜30分) → ランタンと星・ホタルの夜(30分〜)」へ移り変わる。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { createSatoyamaWorld, brookCenterX } from './satoyamaWorld.js';
import { diorama, fishShadow, skyEnvironment } from '../builders/worldBuilder.js';
import { mountGlbAsset } from '../glbProp.js';
import * as P from '../builders/propBuilder.js';
import { rippleRing } from './common.js';
import { requestRender } from '../stage3d.js';

// 経過時間(ms) → 時間帯(0=昼, 0.5=夕暮れ, 1.0=静かな夜)
export function todFromMs(ms) {
  const min = ms / 60000;
  if (min <= 10) return (min / 10) * 0.18;                // 0〜10分: 爽やかな昼
  if (min <= 30) return 0.18 + ((min - 10) / 20) * 0.47;  // 10〜30分: あたたかい夕暮れ
  return Math.min(1, 0.65 + ((min - 30) / 20) * 0.35);    // 30分〜: ランタンと星の静かな夜
}

export function createWaitingScene({ spotId = 'brook' } = {}) {
  let scene, camera, satoyama = null, fallbackWorld = null;
  let bobGroup, bobGlow, rodGroup, tipAnchor, line, linePts, rings = [], shadow;
  let tier = 0, elapsedMs = 0, nextNibble = 5;
  const bobPos = new THREE.Vector3(brookCenterX(0.45), -0.10, 0.45);
  const tipWorld = new THREE.Vector3();
  const lineCurvePts = 8;

  return {
    // 10fps・画素比1.1で軽快さと電池へのやさしさを両立
    profile: { mode: 'capped', fps: 10, maxDpr: 1.1 },
    init(ctx) {
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
      const spot = spotById(spotId);

      if (spotId === 'brook') {
        satoyama = createSatoyamaWorld(scene, ctx.renderer, { includePierProps: true });
        camera.position.set(0.05, 2.38, 5.45);
        camera.lookAt(0.05, 0.55, -4.4);
      } else {
        // ほかの釣り場でも各ステージの景色を出して昼→夕暮れ→夜を演出
        scene.environment = skyEnvironment(ctx.renderer, spot.visual.sky, spot.visual.ground);
        scene.background = new THREE.Color(spot.visual.sky);
        scene.fog = new THREE.Fog(spot.visual.sky, 10, 26);
        scene.add(new THREE.HemisphereLight('#e4f4ff', '#6a7a68', 1.0));
        const sun = new THREE.DirectionalLight('#fff0d6', 1.6); sun.position.set(-4, 9, 5); scene.add(sun);
        fallbackWorld = diorama(spotId);
        scene.add(fallbackWorld);
        bobPos.set(0, -0.06, 0.4);
        camera.position.set(0, 2.2, 5.2);
        camera.lookAt(0, 0.4, -2.5);
      }

      // 可愛いおもちゃ調の浮き(新立体 + 読み込み中は簡易浮き)
      bobGroup = new THREE.Group();
      bobGroup.position.copy(bobPos);
      const tempBob = P.bobber({ glow: true });
      tempBob.scale.setScalar(1.1);
      bobGroup.add(tempBob);
      mountGlbAsset(bobGroup, './assets/models/props/bobber_toy.glb?v=2', {
        position: [0, 0.04, 0],
        scale: 1.0,
        castShadow: true,
        receiveShadow: true,
        onReady: () => { tempBob.visible = false; requestRender(); },
      });
      scene.add(bobGroup);

      // 夜に浮きの先端がほわっと水面に映る小さな光(昼はOFF)
      bobGlow = new THREE.PointLight('#d8ff88', 0, 2.8, 1.8);
      bobGlow.position.set(bobPos.x, bobPos.y + 0.45, bobPos.z);
      bobGlow.visible = false;
      scene.add(bobGlow);

      // 手前右下から伸びる可愛いおもちゃ調の釣り竿＆金色リール
      rodGroup = new THREE.Group();
      rodGroup.position.set(1.26, 0.16, 4.12);
      const tempRod = P.gearRod({ lv: 0 });
      tempRod.scale.setScalar(1.1);
      tempRod.rotation.set(-0.65, -0.2, 0.42);
      rodGroup.add(tempRod);
      // 竿先アンカー(rod_toy.glb の実測先端座標に完全一致させ、しなりと連動させる)
      tipAnchor = new THREE.Object3D();
      tipAnchor.position.set(-0.72, 2.543, -2.304);
      rodGroup.add(tipAnchor);
      mountGlbAsset(rodGroup, './assets/models/props/rod_toy.glb?v=2', {
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: 1.0,
        castShadow: true,
        receiveShadow: false,
        onReady: () => { tempRod.visible = false; requestRender(); },
      });
      scene.add(rodGroup);

      // 竿先から浮きへゆるやかにたわむ釣り糸
      linePts = new Float32Array(lineCurvePts * 3);
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute('position', new THREE.BufferAttribute(linePts, 3));
      line = new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: '#eef7ff', transparent: true, opacity: 0.72 }));
      scene.add(line);

      // 浮きのまわりに広がる波紋リング
      for (let i = 0; i < 3; i++) {
        const r = rippleRing('#ffffff', 0.45);
        r.position.set(bobPos.x, bobPos.y + 0.025, bobPos.z);
        scene.add(r);
        rings.push(r);
      }

      // 水中をゆっくり泳ぐ魚影
      shadow = fishShadow(0.85, 0.32, bobPos.y - 0.12);
      scene.add(shadow);

      satoyama?.setTimeOfDay(todFromMs(elapsedMs));
      ctx.renderer.shadowMap.needsUpdate = true;
      return { scene, camera };
    },
    onResize(w, h) {
      const aspect = w / h;
      camera.fov = aspect < 0.7 ? 49 : 41;
      camera.updateProjectionMatrix();
    },
    setTier(i) { tier = i; },
    setElapsedMs(ms) {
      elapsedMs = ms;
      const p = todFromMs(ms);
      satoyama?.setTimeOfDay(p);
      if (bobGlow) {
        bobGlow.intensity = Math.max(0, (p - 0.42) / 0.58) * 1.9;
        bobGlow.visible = bobGlow.intensity > 0.02;
      }
    },
    update(dt, t) {
      satoyama?.update(t);
      fallbackWorld?.userData?.update?.(t);

      // 浮きのゆらぎ＋段階に応じた「チョン」と沈むアタリ演出
      let dip = Math.sin(t * 1.7) * 0.024;
      let flex = 0;
      if (tier >= 1 && t > nextNibble) {
        const k = t - nextNibble;
        if (k < 0.65) {
          const s = Math.sin((k / 0.65) * Math.PI);
          dip -= s * (0.07 + tier * 0.015);
          flex = s * 0.08;
        } else {
          nextNibble = t + 5 + Math.random() * Math.max(4, 12 - tier * 1.5);
          rings[1].userData.play(1.5, 1.5);
        }
      }

      bobGroup.position.set(
        bobPos.x + Math.sin(t * 0.85) * 0.035,
        bobPos.y + dip,
        bobPos.z + Math.cos(t * 0.7) * 0.025,
      );
      bobGroup.rotation.z = Math.sin(t * 1.1) * 0.07;
      bobGroup.rotation.x = Math.cos(t * 0.9) * 0.05;
      bobGlow.position.set(bobGroup.position.x, bobGroup.position.y + 0.42, bobGroup.position.z);

      // 竿の呼吸とアタリ時のしなり
      rodGroup.rotation.x = -0.28 - flex * 0.55 + Math.sin(t * 0.6) * 0.008;
      rodGroup.rotation.z = flex * 0.22;
      rodGroup.updateMatrixWorld(true);
      tipAnchor.getWorldPosition(tipWorld);

      // 竿先から浮き頂点までのたわみ曲線(糸)を更新
      const tipX = tipWorld.x;
      const tipY = tipWorld.y;
      const tipZ = tipWorld.z;
      const endX = bobGroup.position.x;
      const endY = bobGroup.position.y + 0.26;
      const endZ = bobGroup.position.z;
      const sag = Math.max(0.02, 0.14 - flex * 1.2);
      for (let i = 0; i < lineCurvePts; i++) {
        const u = i / (lineCurvePts - 1);
        linePts[i * 3] = tipX + (endX - tipX) * u + Math.sin(u * Math.PI) * Math.sin(t * 1.2) * 0.015;
        linePts[i * 3 + 1] = tipY + (endY - tipY) * u - Math.sin(u * Math.PI) * sag;
        linePts[i * 3 + 2] = tipZ + (endZ - tipZ) * u;
      }
      line.geometry.attributes.position.needsUpdate = true;

      // 波紋
      if (!rings[0].visible) {
        rings[0].position.set(bobGroup.position.x, bobPos.y + 0.025, bobGroup.position.z);
        rings[0].userData.play(3.2, 1.35);
      }
      if (!rings[2].visible && t > 1.6) {
        rings[2].position.set(bobGroup.position.x, bobPos.y + 0.025, bobGroup.position.z);
        rings[2].userData.play(3.2, 1.15);
      }
      rings.forEach((r) => r.userData.update(dt));

      // 魚影(最初からうっすら泳ぎ、段階が上がると浮きに寄ってくる)
      shadow.visible = true;
      const rad = tier >= 2 ? 0.68 : 1.05;
      shadow.userData.update(t, bobPos.x + (tier >= 2 ? 0 : 0.25), bobPos.z - (tier >= 2 ? 0.15 : 0.9));
      shadow.scale.setScalar(0.85 + Math.min(tier, 4) * 0.12);

      // ごく穏やかなカメラの呼吸
      if (satoyama) {
        camera.position.set(0.05 + Math.sin(t * 0.14) * 0.08, 2.38 + Math.sin(t * 0.2) * 0.03, 5.45);
        camera.lookAt(0.05, 0.55, -4.4);
      }
      return true;
    },
    dispose() { satoyama?.dispose(); },
  };
}
