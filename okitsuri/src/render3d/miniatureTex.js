// 高級ミニチュア模型(①)用の軽量・手描き風シームレス質感テクスチャ生成＆キャッシュ。
// すべて256x256以下の軽いCanvasTextureで1回だけ作り使い回すため、描画負荷ほぼゼロで空気感を大幅アップする。
import * as THREE from 'three';
import { markShared } from './dispose.js';
import { getGeneration } from './stage3d.js';

const texCache = new Map();
let texGen = -1;

function cached(key, fn) {
  if (texGen !== getGeneration()) { texCache.clear(); texGen = getGeneration(); }
  if (!texCache.has(key)) texCache.set(key, markShared(fn()));
  return texCache.get(key);
}

// 決まった乱数(毎回同じ美しい模様になる)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1) ジオラマ用のベルベット芝生・土粒模様(頂点カラーに掛け合わせて単調な板を解消)
export function grassGrainTexture() {
  return cached('grassGrain', () => {
    const s = 256;
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#efefef';
    ctx.fillRect(0, 0, s, s);
    const r = rng(101);
    // やわらかい色ムラ斑点
    for (let i = 0; i < 420; i++) {
      const x = r() * s, y = r() * s, rad = 4 + r() * 14;
      const v = r() > 0.5 ? 'rgba(255,255,244,0.14)' : 'rgba(130,152,118,0.13)';
      ctx.fillStyle = v;
      for (const ox of [0, -s, s]) for (const oy of [0, -s, s]) {
        if (x + ox + rad < 0 || x + ox - rad > s || y + oy + rad < 0 || y + oy - rad > s) continue;
        ctx.beginPath(); ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 細かい手描き風の草の筆致
    ctx.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
      const x = r() * s, y = r() * s, len = 3 + r() * 6;
      const ang = -Math.PI / 2 + (r() - 0.5) * 0.9;
      ctx.strokeStyle = r() > 0.45 ? 'rgba(255,255,235,0.22)' : 'rgba(95,120,86,0.18)';
      ctx.lineWidth = 1.1 + r() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 10);
    return t;
  });
}

// 2) あたたかい杉板の木目テクスチャ(桟橋・釣具屋の棚や壁用)
export function cedarWoodTexture() {
  return cached('cedarWood', () => {
    const s = 256;
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#eadac4';
    ctx.fillRect(0, 0, s, s);
    const r = rng(202);
    for (let y = 0; y < s; y += 2) {
      const shade = 220 + Math.sin(y * 0.16) * 14 + (r() - 0.5) * 16;
      ctx.fillStyle = `rgb(${Math.round(shade)},${Math.round(shade * 0.89)},${Math.round(shade * 0.76)})`;
      ctx.fillRect(0, y, s, 2);
    }
    // 繊維のすじ
    for (let i = 0; i < 85; i++) {
      const y = r() * s;
      ctx.strokeStyle = r() > 0.5 ? 'rgba(128,82,42,0.16)' : 'rgba(255,244,225,0.22)';
      ctx.lineWidth = 1 + r() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.33, y + (r() - 0.5) * 6, s * 0.66, y + (r() - 0.5) * 6, s, y);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

// 3) 透き通るつややか水面用のさざ波バンプテクスチャ(UVスクロールだけで本物のようにきらめく!)
export function waterBumpTexture() {
  return cached('waterBump', () => {
    const s = 256;
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(s, s);
    const d = img.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < s; y++) {
      const v = (y / s) * tau;
      for (let x = 0; x < s; x++) {
        const u = (x / s) * tau;
        const h =
          Math.sin(u * 3 + Math.sin(v * 2) * 0.8) * 0.32 +
          Math.cos(v * 4 - Math.cos(u * 2) * 0.7) * 0.28 +
          Math.sin((u + v) * 5) * 0.18 +
          Math.cos((u * 2 - v * 3) * 2) * 0.14;
        const val = Math.max(0, Math.min(255, Math.round((h * 0.5 + 0.5) * 255)));
        const idx = (y * s + x) * 4;
        d[idx] = d[idx + 1] = d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 8);
    return t;
  });
}

// 4) 全小物の足元に敷く柔らかい接地影(負荷ほぼゼロで張りぼて感を一撃で消す!)
export function contactShadowTexture() {
  return cached('contactShadow', () => {
    const s = 128;
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.49);
    g.addColorStop(0.0, 'rgba(18, 30, 26, 0.72)');
    g.addColorStop(0.45, 'rgba(20, 34, 30, 0.36)');
    g.addColorStop(0.8, 'rgba(22, 36, 32, 0.10)');
    g.addColorStop(1.0, 'rgba(22, 36, 32, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(cv);
  });
}

// 5) 夕陽やランタンのぽわっとした光の輪(ブルーム風のやわらかい発光グロー)
export function warmGlowTexture() {
  return cached('warmGlow', () => {
    const s = 128;
    const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.48);
    g.addColorStop(0.0, 'rgba(255, 248, 210, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 205, 110, 0.52)');
    g.addColorStop(0.75, 'rgba(255, 165, 70, 0.12)');
    g.addColorStop(1.0, 'rgba(255, 150, 50, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}
