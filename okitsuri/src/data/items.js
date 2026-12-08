// 道具マスタと障害物マスタ。
export const TOOLS = [
  { id: 'axe', name: '斧', price: 200, desc: '倒れた木を切って、森の池への道を開ける。', available: true },
  { id: 'pickaxe', name: 'つるはし', price: 800, desc: '近日入荷', available: false },
];
export const toolById = (id) => TOOLS.find((t) => t.id === id);

export const OBSTACLES = [
  {
    id: 'fallen_tree', name: '倒れた木', toolId: 'axe', unlocksSpotId: 'forest_pond',
    maxHits: 12, cooldownMs: 80,
    // 何回目から次の見た目段階に入るか(1始まり)。最後の一撃は maxHits。
    stageStarts: [1, 5, 9],
    effect: [
      { shake: 2, chips: 7, vibrate: 15, sound: 'chop_light' },
      { shake: 4, chips: 12, vibrate: 25, sound: 'chop_mid' },
      { shake: 7, chips: 18, vibrate: 35, sound: 'chop_heavy' },
    ],
    finish: { hitStopMs: 120, chips: 40, vibrate: [40, 30, 80], sound: 'chop_break' },
  },
];
export const obstacleById = (id) => OBSTACLES.find((o) => o.id === id);
