// InstancedMesh の使い回しパーティクル(木くず・水しぶき・星粒)。1種類 = 描画1回。
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color();

export class Particles3D {
  constructor(scene, { max = 80, geometry, material, gravity = 9.8, floorY = -Infinity, bounce = 0.3 } = {}) {
    this.max = max; this.gravity = gravity; this.floorY = floorY; this.bounce = bounce;
    this.mesh = new THREE.InstancedMesh(geometry || new THREE.BoxGeometry(1, 1, 1), material || new THREE.MeshLambertMaterial({ flatShading: true }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, _c.set('#ffffff'));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.items = [];
    for (let i = 0; i < max; i++) this.items.push({ alive: false });
    this.cursor = 0;
    scene.add(this.mesh);
  }

  // pos:THREE.Vector3、colors:色の配列
  burst(pos, { count = 10, speed = 4, up = 3, size = [0.05, 0.12], life = 1.2, colors = ['#c08a4a'], spread = 1, dir = null } = {}) {
    for (let n = 0; n < count; n++) {
      const it = this.items[this.cursor]; this.cursor = (this.cursor + 1) % this.max;
      const a = Math.random() * Math.PI * 2; const v = speed * (0.4 + Math.random() * 0.8);
      it.alive = true;
      it.p = pos.clone();
      it.v = new THREE.Vector3(Math.cos(a) * v * spread, up * (0.5 + Math.random()), Math.sin(a) * v * spread * 0.6);
      if (dir) it.v.add(dir);
      it.r = new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      it.vr = new THREE.Vector3((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14);
      it.s = size[0] + Math.random() * (size[1] - size[0]);
      it.life = it.max = life * (0.7 + Math.random() * 0.6);
      it.color = colors[n % colors.length];
    }
  }

  update(dt) {
    let k = 0;
    for (let i = 0; i < this.max; i++) {
      const it = this.items[i];
      if (!it.alive) continue;
      it.life -= dt;
      if (it.life <= 0) { it.alive = false; continue; }
      it.v.y -= this.gravity * dt;
      it.p.addScaledVector(it.v, dt);
      if (it.p.y < this.floorY) { it.p.y = this.floorY; it.v.y *= -this.bounce; it.v.x *= 0.6; it.v.z *= 0.6; it.vr.multiplyScalar(0.6); }
      it.r.addScaledVector(it.vr, dt);
      const fade = Math.min(1, it.life / (it.max * 0.35));
      _e.set(it.r.x, it.r.y, it.r.z); _q.setFromEuler(_e);
      _s.setScalar(it.s * fade); _p.copy(it.p);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(k, _m);
      this.mesh.setColorAt(k, _c.set(it.color));
      k++;
    }
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    return k > 0;
  }
}
