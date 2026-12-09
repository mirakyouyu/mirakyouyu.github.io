// 釣り場マスタ。basePrice は ★1 の売値。unlockLevel で開く(levels.js と合わせる)
// diorama:ジオラマの型(river / lake / coast / ocean / legend)。visual:色
// 基準絵→Tripo→Blender で作った箱庭(assets/models/stages/<id>.glb)。ここに id を足すと glb を使う
const STAGE_GLB = new Set(['brook']);
const S = (obj) => ({ ...obj, glb: STAGE_GLB.has(obj.id) ? `./assets/models/stages/${obj.id}.glb` : null });

export const SPOTS = [
  S({ id: 'brook', name: '家の前の小川', unlockLevel: 1, basePrice: 20, diorama: 'river',
    visual: { sky: '#9fd3e8', water: '#3d8fb0', ground: '#7cb85a' } }),
  S({ id: 'forest_pond', name: '森の池', unlockLevel: 2, basePrice: 50, diorama: 'lake',
    visual: { sky: '#7fb59a', water: '#2f6f62', ground: '#4f8a3c' } }),
  S({ id: 'stream', name: '渓流', unlockLevel: 4, basePrice: 90, diorama: 'river',
    visual: { sky: '#a8d8e0', water: '#3fa6a8', ground: '#5f9a58', bank: '#6fa660', rock: '#a4aaa8', tree: '#3f7d4a' } }),
  S({ id: 'mountain_lake', name: '山の湖', unlockLevel: 6, basePrice: 150, diorama: 'lake',
    visual: { sky: '#b6e0f6', water: '#3d8fc8', ground: '#6aa860', bank: '#79b666', tree: '#3a7448', mountain: '#7f97a8' } }),
  S({ id: 'rocky_shore', name: '海辺の岩場', unlockLevel: 8, basePrice: 240, diorama: 'coast',
    visual: { sky: '#a6dcf4', water: '#2f86b8', ground: '#c9b88a', rock: '#8f8a84' } }),
  S({ id: 'offshore', name: '沖', unlockLevel: 10, basePrice: 380, diorama: 'ocean',
    visual: { sky: '#b2e2ff', water: '#2b7fc0', ground: '#2b7fc0', boat: '#a8743e' } }),
  S({ id: 'open_sea', name: '遠洋', unlockLevel: 13, basePrice: 580, diorama: 'ocean',
    visual: { sky: '#8fb8d8', water: '#1f5f9a', ground: '#1f5f9a', boat: '#8a5e38', waves: 1.6 } }),
  S({ id: 'deep_sea', name: '深海', unlockLevel: 16, basePrice: 850, diorama: 'ocean',
    visual: { sky: '#1a2a4a', water: '#16346a', ground: '#16346a', boat: '#5e4a3a', dark: true } }),
  S({ id: 'legendary', name: '伝説の場所', unlockLevel: 20, basePrice: 1300, diorama: 'legend',
    visual: { sky: '#f6b8a0', water: '#2fb89a', ground: '#7fc88a', rock: '#b8a8d8' } }),
];
export const spotById = (id) => SPOTS.find((s) => s.id === id);
