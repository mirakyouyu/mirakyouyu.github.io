// 釣り場マスタ。basePrice は ★1 の売値。
export const SPOTS = [
  {
    id: 'brook', name: '家の前の小川', basePrice: 20,
    blockedBy: null,
    visual: { sky: '#9fd3e8', water: '#3d8fb0', ground: '#7cb85a' },
  },
  {
    id: 'forest_pond', name: '森の池', basePrice: 50,
    blockedBy: 'fallen_tree',
    visual: { sky: '#7fb59a', water: '#2f6f62', ground: '#4f8a3c' },
  },
];
export const spotById = (id) => SPOTS.find((s) => s.id === id);
