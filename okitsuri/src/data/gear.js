// 釣具(仕様 5.6章)。Lv0〜5。prices[i] は Lv i → i+1 の値段
export const GEAR_MAX = 5;
export const GEAR_PRICES = [200, 600, 1500, 4000, 10000];
export const GEAR = [
  { id: 'rod', name: '竿', icon: '🎣', desc: '大きいサイズが出やすくなる', effect: (lv) => `小さいほう ${lv * 4}% が出ない` },
  { id: 'bait', name: 'エサ', icon: '🪱', desc: '珍しい魚(★3〜★5)が少し出やすくなる', effect: (lv) => `★3〜★5 ×${(1 + lv * 0.06).toFixed(2)}` },
  { id: 'rig', name: '仕掛け', icon: '🪝', desc: '巨大・光沢・黄金が出やすくなる', effect: (lv) => `個体差 ×${(1 + lv * 0.2).toFixed(1)}` },
];
export const gearById = (id) => GEAR.find((g) => g.id === id);
export const baitMult = (lv) => 1 + 0.06 * lv;
export const rigMult = (lv) => 1 + 0.2 * lv;
export const rodMinBonus = (lv) => 0.04 * lv;
