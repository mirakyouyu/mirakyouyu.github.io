// 物の定義。img があれば 2Dイラスト／Blender絵、なければ v1 の簡単な SVG を使う
// variants: 同じお題で色ちがい。カゴの文字だけ見て探す楽しさを出す
window.OKT_ITEMS = {
  // 玄関
  kutsu:     {name:'くつ',       mat:'rubber',  size:1.02, variants:[0,150,260]},
  sandal:    {name:'サンダル',   mat:'rubber',  size:1.02, variants:[0,90,200]},
  nagagutsu: {name:'長ぐつ',     mat:'rubber',  size:1.08, variants:[0,120,300]},
  kasa:      {name:'かさ',       mat:'cloth',   size:1.48, variants:[0,100,220]},
  kagi:      {name:'鍵',         mat:'metal',   size:0.78, variants:[0,40]},
  hako:      {name:'宅配の箱',   mat:'paper',   size:1.22, variants:[0]},
  slipper:   {name:'スリッパ',   mat:'cloth',   size:1.00, variants:[0,160,240]},
  boushi:    {name:'ぼうし',     mat:'cloth',   size:1.02, variants:[0,120,210]},
  mask:      {name:'マスク',     mat:'cloth',   size:0.84, variants:[0,180]},
  // 台所
  owan:      {name:'おわん・どんぶり', mat:'wood',    size:0.72, variants:[0,30]},
  hashi:     {name:'はし・スプーン',   mat:'wood',    size:0.72, variants:[0,180,320]},
  mug:       {name:'コップ',           mat:'ceramic', size:0.72, variants:[0,140,250]},
  otama:     {name:'調理道具',         mat:'metal',   size:1.0,  variants:[0]},
  shoyu:     {name:'調味料',           mat:'plastic', size:0.72, variants:[0]},
  tupper:    {name:'保存容器',         mat:'plastic', size:1.0,  variants:[0,120,300]},
  fukin:     {name:'キッチンの布',     mat:'cloth',   size:1.0,  variants:[0,160,280]},
  sara:      {name:'おさら',           mat:'ceramic', size:1.0,  variants:[0,150]},
  yunomi:    {name:'お茶の道具',       mat:'ceramic', size:0.72, variants:[0,200]},
  frypan:    {name:'なべ・フライパン', mat:'metal',   size:1.35, variants:[0]},
  // 子ども部屋
  randoseru: {name:'かばん',           mat:'leather', size:1.35, variants:[0,220,300]},
  enpitsu:   {name:'書く道具',         mat:'wood',    size:0.55, variants:[0,120,250]},
  note:      {name:'ノート',           mat:'paper',   size:1.0,  variants:[0,100,300]},
  keshigomu: {name:'工作の道具',           mat:'rubber',  size:0.72, variants:[0,150]},
  kendama:   {name:'おもちゃ',         mat:'wood',    size:1.0,  variants:[0,120,220]},
  kuma:      {name:'ぬいぐるみ',       mat:'cloth',   size:1.0,  variants:[0,40]},
  kutsushita:{name:'くつした',         mat:'cloth',   size:0.72, variants:[0,130,250]},
  ball:      {name:'スポーツ用品',     mat:'rubber',  size:0.7,  variants:[0,90,200]},
  crayon:    {name:'お絵かき道具',     mat:'paper',   size:0.72, variants:[0,120,240]},
  ehon:      {name:'本',               mat:'paper',   size:1.0,  variants:[0,90,200]},
  // おとり（どの部屋にも出る日用品。お題にはならない）
  kamikuzu:  {name:'紙くず',     mat:'paper',   size:0.66, decoy:true},
  zasshi:    {name:'電池',       mat:'metal',   size:0.6, decoy:true},
  okashi:    {name:'お菓子の袋', mat:'paper',   size:0.94, decoy:true},
  towel:     {name:'ハンガー',   mat:'plastic', size:1.05, decoy:true},
  akikan:    {name:'空き缶',     mat:'metal',   size:0.68, decoy:true},
  petbottle: {name:'ペットボトル',mat:'plastic',size:0.88, decoy:true},
  tissue:    {name:'ティッシュ', mat:'paper',   size:0.96, decoy:true},
  remocon:   {name:'リモコン',   mat:'plastic', size:0.80, decoy:true},
  shinbun:   {name:'新聞',       mat:'paper',   size:1.15, decoy:true},
  mikan:     {name:'果物',       mat:'paper',   size:0.62, decoy:true},
};
window.OKT_ROOMS = [
  {key:'genkan',    name:'玄関',      items:['kutsu','sandal','nagagutsu','kasa','kagi','hako','slipper','boushi','mask']},
  {key:'daidokoro', name:'台所',      items:['owan','hashi','mug','otama','shoyu','tupper','fukin','sara','yunomi','frypan']},
  {key:'kodomo',    name:'子ども部屋', items:['randoseru','enpitsu','note','keshigomu','kendama','kuma','kutsushita','ball','crayon','ehon']},
];
