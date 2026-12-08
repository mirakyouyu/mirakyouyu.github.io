// 置いた時間の区分と ★1〜★5 の確率(%)。仕様書 5章の表と同じ。
export const MIN_CATCH_MS = 60 * 1000; // 1分未満は何も釣れない

export const TIERS = [
  { fromMin: 0,   label: '糸を垂らしたばかり', weights: null },
  { fromMin: 1,   label: '静かな水面',         weights: [80, 15, 5, 0, 0] },
  { fromMin: 3,   label: 'かすかな気配',       weights: [65, 25, 9, 1, 0] },
  { fromMin: 10,  label: '魚影が寄ってきた',   weights: [45, 33, 17, 5, 0] },
  { fromMin: 30,  label: '大物の気配',         weights: [30, 35, 24, 10, 1] },
  { fromMin: 60,  label: '深まる静けさ',       weights: [20, 30, 30, 16, 4] },
  { fromMin: 120, label: '凪の水底',           weights: [12, 25, 33, 22, 8] },
  { fromMin: 240, label: '深い淵',             weights: [6, 18, 34, 30, 12] },
  { fromMin: 480, label: '伝説の静けさ',       weights: [3, 12, 30, 35, 20] },
];

export const RARITY_MULTIPLIER = { 1: 1, 2: 2.5, 3: 6, 4: 15, 5: 40 };
