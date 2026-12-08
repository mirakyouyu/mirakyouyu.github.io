// レベル表(仕様 5.5章)。minutes:そのレベルに必要な「置いた時間の合計」(分)。spotId:そのレベルで開く釣り場
export const LEVELS = [
  { level: 1, minutes: 0, spotId: 'brook' },
  { level: 2, minutes: 5, spotId: 'forest_pond' },
  { level: 3, minutes: 20 },
  { level: 4, minutes: 60, spotId: 'stream' },
  { level: 5, minutes: 120 },
  { level: 6, minutes: 210, spotId: 'mountain_lake' },
  { level: 7, minutes: 300 },
  { level: 8, minutes: 420, spotId: 'rocky_shore' },
  { level: 9, minutes: 540 },
  { level: 10, minutes: 720, spotId: 'offshore' },
  { level: 11, minutes: 900 },
  { level: 12, minutes: 1140 },
  { level: 13, minutes: 1440, spotId: 'open_sea' },
  { level: 14, minutes: 1800 },
  { level: 15, minutes: 2220 },
  { level: 16, minutes: 2700, spotId: 'deep_sea' },
  { level: 17, minutes: 3300 },
  { level: 18, minutes: 3960 },
  { level: 19, minutes: 4800 },
  { level: 20, minutes: 6000, spotId: 'legendary' },
];
export const MAX_LEVEL = LEVELS.length;
