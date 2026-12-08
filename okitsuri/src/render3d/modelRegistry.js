// モデル取得の窓口。魚は glb(Tripo+Blender)があればそれを、なければコードで組み立てるローポリを使う。
// glb がまだ読み込み中なら、いったんローポリを返し、読み込めたら中身を差し替える
import * as stage3d from './stage3d.js';
import { buildFish } from './builders/fishBuilder.js';
import * as props from './builders/propBuilder.js';
import { fishById } from '../data/fish.js';
import { loadFishGlb, getReady, makeFishMesh } from './glbFish.js';
import { disposeScene } from './dispose.js';

export const fishGlbUrl = (id) => fishById(id)?.visual.glb || null;

// 先に読み込んでおく(結果画面・サムネの前に)
export function preloadFish(id) { const u = fishGlbUrl(id); return u ? loadFishGlb(u).catch(() => null) : Promise.resolve(null); }

export function acquire(kind, id, opts = {}) {
  if (kind === 'fish') {
    const url = fishGlbUrl(id);
    if (!url) return buildFish(id, opts);
    const data = getReady(url);
    if (data) return makeFishMesh(data, opts);
    // 読み込み中:ローポリで代わりに出しておき、届いたら差し替える
    const holder = buildFish(id, opts);
    loadFishGlb(url).then((d) => {
      if (holder.userData._disposed || !holder.parent) return; // もう画面にいない
      const real = makeFishMesh(d, opts);
      const k = holder.userData.length / real.userData.length;
      while (holder.children.length) { const c = holder.children[0]; holder.remove(c); disposeScene(c); }
      real.children.slice().forEach((c) => { c.scale.multiplyScalar(k); holder.add(c); });
      holder.userData.anim = real.userData.anim;
      stage3d.requestRender();
    }).catch((e) => console.warn('[okitsuri] 魚モデルの読み込み失敗', id, e));
    return holder;
  }
  if (kind === 'prop') {
    const make = props[id];
    if (!make) throw new Error(`unknown prop ${id}`);
    return make(opts);
  }
  throw new Error(`unknown kind ${kind}`);
}
