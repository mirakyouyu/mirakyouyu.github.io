// 個体差(仕様 5.2章)。prob は仕掛けLv0のときの確率
export const VARIANTS = {
  normal: { id: 'normal', name: 'ふつう', prefix: '', prob: null, priceMult: 1, sizeMult: 1 },
  giant: { id: 'giant', name: '巨大', prefix: '巨大な', prob: 1 / 20, priceMult: 1.3, sizeMult: 1.5 },
  shiny: { id: 'shiny', name: '光沢', prefix: 'きらめく', prob: 1 / 50, priceMult: 1.5, sizeMult: 1 },
  gold: { id: 'gold', name: '黄金', prefix: '黄金の', prob: 1 / 200, priceMult: 2, sizeMult: 1 },
};
export const VARIANT_ORDER = ['normal', 'giant', 'shiny', 'gold'];
