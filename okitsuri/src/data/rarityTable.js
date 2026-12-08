// 置いた時間の区分と ★1〜★5 の確率(%)。仕様書 5章(v0.3)の表と同じ。
export const MIN_CATCH_MS = 60 * 1000; // 1分未満は何も釣れない

export const TIERS = [
  { fromMin: 0,   label: '糸を垂らしたばかり', weights: null },
  { fromMin: 1,   label: '静かな水面',         weights: [80, 15, 5, 0, 0] },
  { fromMin: 3,   label: 'かすかな気配',       weights: [65, 25, 9, 1, 0] },
  { fromMin: 10,  label: '魚影が寄ってきた',   weights: [45, 33, 17, 5, 0] },
  { fromMin: 30,  label: '大物の気配',         weights: [25, 33, 26, 13, 3] },
  { fromMin: 60,  label: '深まる静けさ',       weights: [15, 28, 32, 19, 6] },
  { fromMin: 120, label: '凪の水底',           weights: [0, 30, 38, 23, 9] },
  { fromMin: 240, label: '深い淵',             weights: [0, 18, 40, 30, 12] },
  { fromMin: 480, label: '伝説の静けさ',       weights: [0, 0, 45, 35, 20] },
];

// 置いた時間で出るサイズの範囲(魚の幅のうち。仕様 5.1章)
export const SIZE_RANGES = [
  { fromMin: 1, range: [0, 0.6] },
  { fromMin: 10, range: [0, 0.8] },
  { fromMin: 30, range: [0, 1] },
  { fromMin: 120, range: [0.3, 1] },
];
export const SIZE_PRICE = [0.8, 1.3]; // 幅の一番下で×0.8、一番上で×1.3

export const RARITY_MULTIPLIER = { 1: 1, 2: 2.5, 3: 6, 4: 15, 5: 40 };
