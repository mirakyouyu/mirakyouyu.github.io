// 釣具マスタ: 竿・エサ・仕掛け それぞれ10グレード × 各Lv.1〜5。
// 次のグレードを買う条件は「1つ下のグレードをLv.5にすること」。
// 各グレードの購入価格は、1つ下のグレードをLv.5に上げるときの強化価格より高く設定。

export const GRADE_COUNT = 10;
export const GRADE_LV_MAX = 5;

export const TIER_META = [
  { grade: 1,  color: '#a87c52', buyPrice: 0,      upPrices: [60, 120, 220, 380] },
  { grade: 2,  color: '#8ea85c', buyPrice: 550,    upPrices: [300, 500, 800, 1200] },
  { grade: 3,  color: '#c27e4a', buyPrice: 1800,   upPrices: [900, 1400, 2100, 3000] },
  { grade: 4,  color: '#708092', buyPrice: 4500,   upPrices: [2200, 3300, 4800, 6800] },
  { grade: 5,  color: '#76a6cc', buyPrice: 10000,  upPrices: [5000, 7500, 11000, 15000] },
  { grade: 6,  color: '#e0a82a', buyPrice: 22000,  upPrices: [11000, 16000, 23000, 32000] },
  { grade: 7,  color: '#2ea876', buyPrice: 48000,  upPrices: [24000, 36000, 52000, 72000] },
  { grade: 8,  color: '#d0425e', buyPrice: 105000, upPrices: [52000, 78000, 115000, 160000] },
  { grade: 9,  color: '#38b2e8', buyPrice: 240000, upPrices: [120000, 180000, 260000, 360000] },
  { grade: 10, color: '#9c6ce4', buyPrice: 550000, upPrices: [280000, 420000, 620000, 900000] },
];

function makeGrades(cat, defs) {
  return defs.map(([name, tag], i) => ({
    index: i,
    grade: i + 1,
    name,
    tag,
    color: TIER_META[i].color,
    buyPrice: TIER_META[i].buyPrice,
    upPrices: TIER_META[i].upPrices,
    img: `./assets/gear/${cat}_${String(i + 1).padStart(2, '0')}.png`,
  }));
}

export const GEAR = [
  {
    id: 'rod',
    name: '釣り竿',
    shortName: '竿',
    desc: '大きいサイズが出やすくなる',
    effect: (step) => (step <= 0 ? 'ふつう' : `小さいほう ${step}% が出ない`),
    grades: makeGrades('rod', [
      ['木の枝ざお', '木'],
      ['磨き竹ざお', '竹'],
      ['銅リールの木ざお', '銅'],
      ['鉄の本格ざお', '鉄'],
      ['銀の細工ざお', '銀'],
      ['黄金の匠ざお', '金'],
      ['エメラルドの秘宝ざお', '翡翠'],
      ['ルビーの王冠ざお', '紅玉'],
      ['ダイヤの輝きざお', 'ダイヤ'],
      ['虹ダイヤの伝説ざお', '虹伝説'],
    ]),
  },
  {
    id: 'bait',
    name: 'エサ',
    shortName: 'エサ',
    desc: '珍しい魚(★3〜★5)が少し出やすくなる',
    effect: (step) => (step <= 0 ? 'ふつう' : `★3〜★5 ×${(1 + step * 0.006).toFixed(3)}`),
    grades: makeGrades('bait', [
      ['パンくず', '素朴'],
      ['小麦だんご', '木皿'],
      ['赤ミミズの小瓶', '銅瓶'],
      ['甘エビのせ', '鉄皿'],
      ['銀鱗イワシ', '銀皿'],
      ['黄金はちみつ団子', '金鉢'],
      ['エメラルド翡翠ゼリー', '翡翠'],
      ['ルビーの実エサ', '紅玉'],
      ['ダイヤの結晶エサ', 'ダイヤ'],
      ['虹ダイヤの星くずエサ', '虹伝説'],
    ]),
  },
  {
    id: 'rig',
    name: '仕掛け',
    shortName: '仕掛け',
    desc: '巨大・光沢・黄金が出やすくなる',
    effect: (step) => (step <= 0 ? 'ふつう' : `個体差 ×${(1 + step * 0.025).toFixed(2)}`),
    grades: makeGrades('rig', [
      ['木のコルクウキ', '木'],
      ['赤白の定番ウキ', '定番'],
      ['銅の重りつきウキ', '銅'],
      ['鉄のしずくウキ', '鉄'],
      ['銀と鈴のウキ', '銀'],
      ['黄金と組紐のウキ', '金'],
      ['エメラルドの宝石ウキ', '翡翠'],
      ['ルビーの王冠ウキ', '紅玉'],
      ['ダイヤの多面体ウキ', 'ダイヤ'],
      ['虹ダイヤの伝説ウキ', '虹伝説'],
    ]),
  },
];

export const gearById = (id) => GEAR.find((g) => g.id === id);

export function defaultCategoryGear() {
  const levels = new Array(GRADE_COUNT).fill(0);
  levels[0] = 1; // グレード1は初期所持(Lv.1)
  return { equipped: 0, levels };
}

export function defaultGearState() {
  return {
    rod: defaultCategoryGear(),
    bait: defaultCategoryGear(),
    rig: defaultCategoryGear(),
  };
}

export function normalizeCategoryGear(raw) {
  const base = defaultCategoryGear();
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // 旧セーブ(0〜5)からの移行: グレード1のレベルへ変換
    const lv = Math.min(GRADE_LV_MAX, Math.max(1, Math.floor(raw)));
    base.levels[0] = lv;
    base.equipped = 0;
    return base;
  }
  if (!raw || typeof raw !== 'object') return base;
  const levels = Array.isArray(raw.levels) ? raw.levels : [];
  for (let i = 0; i < GRADE_COUNT; i++) {
    const v = Number(levels[i]);
    base.levels[i] = Number.isFinite(v) ? Math.min(GRADE_LV_MAX, Math.max(0, Math.floor(v))) : 0;
  }
  if (base.levels[0] < 1) base.levels[0] = 1;
  const eq = Number.isFinite(raw.equipped) ? Math.min(GRADE_COUNT - 1, Math.max(0, Math.floor(raw.equipped))) : 0;
  base.equipped = base.levels[eq] > 0 ? eq : 0;
  return base;
}

// 総合強化ステップ(0〜49)。新形式 { equipped, levels } でも旧数値でも動く
export function gearStep(entry) {
  if (typeof entry === 'number') return Math.max(0, Math.floor(entry));
  if (!entry || typeof entry !== 'object') return 0;
  const eq = entry.equipped || 0;
  const lv = entry.levels?.[eq] || 1;
  return gradeStep(eq, lv);
}

export function gradeStep(gradeIndex, lv) {
  return gradeIndex * GRADE_LV_MAX + Math.max(0, lv - 1);
}

export function isGradeUnlocked(catState, gradeIndex) {
  if (gradeIndex <= 0) return true;
  return (catState?.levels?.[gradeIndex - 1] || 0) >= GRADE_LV_MAX;
}

export function upgradePriceOf(gradeIndex, currentLv) {
  if (currentLv < 1 || currentLv >= GRADE_LV_MAX) return null;
  return TIER_META[gradeIndex]?.upPrices[currentLv - 1] ?? null;
}

export function buyPriceOf(gradeIndex) {
  return TIER_META[gradeIndex]?.buyPrice ?? 0;
}

// 指定カテゴリで買える強化 or 解放済み新グレードがあるか
export function hasAffordableInCategory(catState, money) {
  if (!catState) return false;
  for (let i = 0; i < GRADE_COUNT; i++) {
    const lv = catState.levels[i] || 0;
    if (lv > 0 && lv < GRADE_LV_MAX) {
      const p = upgradePriceOf(i, lv);
      if (p != null && money >= p) return true;
    } else if (lv === 0 && isGradeUnlocked(catState, i)) {
      if (money >= buyPriceOf(i)) return true;
    }
  }
  return false;
}

export function hasAffordableGear(saveData) {
  return GEAR.some((g) => hasAffordableInCategory(saveData.gear?.[g.id], saveData.money || 0));
}

// 釣りロジック用の倍率・ボーナス関数
export const rodMinBonus = (entry) => 0.01 * gearStep(entry);
export const baitMult = (entry) => 1 + 0.006 * gearStep(entry);
export const rigMult = (entry) => 1 + 0.025 * gearStep(entry);
