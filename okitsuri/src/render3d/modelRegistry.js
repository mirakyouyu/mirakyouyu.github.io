// モデル取得の窓口。いまはコードで組み立てるローポリだけ。
// 将来 visual.glb が指定されたら GLTFLoader で読み込む口をここに足す。
import { buildFish } from './builders/fishBuilder.js';
import * as props from './builders/propBuilder.js';

export function acquire(kind, id, opts = {}) {
  if (kind === 'fish') return buildFish(id, opts);
  if (kind === 'prop') {
    const make = props[id];
    if (!make) throw new Error(`unknown prop ${id}`);
    return make(opts);
  }
  throw new Error(`unknown kind ${kind}`);
}
