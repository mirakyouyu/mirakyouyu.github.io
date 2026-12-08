// 魚マスタ(仮)。size は [最小cm, 最大cm]。
// visual はローポリの組み立てレシピ(neon 設計)。glb を指定すれば将来そちらを読む。
import { FISH_LOOKS } from './fishLooks.js';
const F = (id, spotId, rarity, name, min, max, color) => ({ id, spotId, rarity, name, size: [min, max], visual: { color, ...FISH_LOOKS[id], glb: null } });

export const FISH = [
  F('medaka', 'brook', 1, 'メダカ', 3, 5, '#c9b78a'),
  F('haya', 'brook', 1, 'ハヤ', 8, 16, '#a9b8c4'),
  F('funa', 'brook', 1, 'フナ', 12, 24, '#9a8f6a'),
  F('dojo', 'brook', 2, 'ドジョウ', 10, 18, '#8a7a55'),
  F('oikawa', 'brook', 2, 'オイカワ', 12, 20, '#7fa7c9'),
  F('yamame', 'brook', 2, 'ヤマメ', 18, 30, '#9fb0a0'),
  F('ayu', 'brook', 3, 'アユ', 18, 28, '#c8c070'),
  F('nijimasu', 'brook', 3, 'ニジマス', 25, 45, '#d99aa8'),
  F('onamazu', 'brook', 4, '大ナマズ', 45, 75, '#5d5a48'),
  F('ogon_funa', 'brook', 4, '黄金フナ', 25, 40, '#e8c040'),
  F('brook_lord', 'brook', 5, '小川の主', 60, 90, '#6b7d8f'),
  F('nishiki', 'brook', 5, '幻の錦ゴイ', 55, 85, '#f07040'),

  F('motsugo', 'forest_pond', 1, 'モツゴ', 6, 11, '#a0a080'),
  F('tanago', 'forest_pond', 1, 'タナゴ', 7, 13, '#b0a0c0'),
  F('bluegill', 'forest_pond', 1, 'ブルーギル', 12, 22, '#6f8fa0'),
  F('herabuna', 'forest_pond', 2, 'ヘラブナ', 22, 38, '#a09a70'),
  F('bass', 'forest_pond', 2, 'ブラックバス', 25, 48, '#5f7f4f'),
  F('namazu', 'forest_pond', 2, 'ナマズ', 35, 55, '#6a6550'),
  F('koi', 'forest_pond', 3, 'コイ', 40, 70, '#b08050'),
  F('unagi', 'forest_pond', 3, 'ウナギ', 45, 75, '#4f5a40'),
  F('raigyo', 'forest_pond', 4, '大ライギョ', 65, 95, '#556b40'),
  F('shiro_namazu', 'forest_pond', 4, '白ナマズ', 55, 85, '#e0e0d0'),
  F('pond_lord', 'forest_pond', 5, '森の池の主', 90, 130, '#7a6040'),
  F('seirei', 'forest_pond', 5, '精霊の蒼魚', 70, 110, '#40a0e0'),
];
export const fishById = (id) => FISH.find((f) => f.id === id);
export const fishOfSpot = (spotId) => FISH.filter((f) => f.spotId === spotId);
