/**
 * おうちかたづけ v2 - 部屋の描画・カメラ・物表示モジュール (scene.js)
 * グローバルAPI: window.OktScene
 */
(function (global) {
  'use strict';

  // =========================================================================
  // 座標・レイアウト定数（シーン内部ピクセル座標系）
  // =========================================================================
  const GRID_SIZE = 10;
  const TILE_X = 48;       // 1グリッドあたりの水平投影幅（半タイル幅）
  const TILE_Y = 24;       // 1グリッドあたりの垂直投影幅（半タイル高）
  const TILE_Z = 56;       // 高さ1単位あたりの上方向ピクセル
  const ORIGIN_X = 560;    // (gx=0, gy=0, h=0) のシーン内 X
  const ORIGIN_Y = 350;    // (gx=0, gy=0, h=0) のシーン内 Y
  const SCENE_W = 1120;    // 部屋シーン全体の基準幅
  const SCENE_H = 880;     // 部屋シーン全体の基準高さ
  const WALL_H = 4.9;      // 壁の高さ（ワールド単位）
  const ITEM_BASE_PX = 76; // size=1 の基準サイズ（床タイル約1枚分）
  let MIN_SCALE = 0.3;
  let MAX_SCALE = 1.4;
  const INK = '#4a3a2c';   // 手描き風の輪郭線カラー

  // ワールド座標 (gx, gy, h) -> シーン内部座標 (sx, sy)
  function worldToScene(gx, gy, h) {
    const z = h || 0;
    return {
      sx: ORIGIN_X + (gx - gy) * TILE_X,
      sy: ORIGIN_Y + (gx + gy) * TILE_Y - z * TILE_Z,
    };
  }

  function pt(gx, gy, h) {
    const p = worldToScene(gx, gy, h);
    return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
  }

  function poly(points, fill, strokeWidth, extra) {
    const sw = strokeWidth != null ? strokeWidth : 3;
    const strokeAttr = sw > 0
      ? `stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"`
      : 'stroke="none"';
    return `<polygon points="${points.join(' ')}" fill="${fill}" ${strokeAttr} ${extra || ''}/>`;
  }

  function line(p1, p2, color, sw, extra) {
    const [x1, y1] = p1.split(',');
    const [x2, y2] = p2.split(',');
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color || INK}" stroke-width="${sw || 2.5}" stroke-linecap="round" ${extra || ''}/>`;
  }

  // アイソメトリックの立体ボックス（上面・左側面・右側面）を描画
  function isoBox(x0, y0, x1, y1, z0, z1, colors, sw) {
    const cTop = colors.top || '#f5dfb8';
    const cLeft = colors.left || '#e4c290';
    const cRight = colors.right || '#cfa56e';
    const w = sw != null ? sw : 3;
    // 左側面 (y = y1): 手前左に向く面
    const leftFace = poly([pt(x0, y1, z0), pt(x1, y1, z0), pt(x1, y1, z1), pt(x0, y1, z1)], cLeft, w);
    // 右側面 (x = x1): 手前右に向く面
    const rightFace = poly([pt(x1, y0, z0), pt(x1, y1, z0), pt(x1, y1, z1), pt(x1, y0, z1)], cRight, w);
    // 上面 (z = z1)
    const topFace = poly([pt(x0, y0, z1), pt(x1, y0, z1), pt(x1, y1, z1), pt(x0, y1, z1)], cTop, w);
    return leftFace + rightFace + topFace;
  }

  // 家具の足元影
  function floorShadow(x0, y0, x1, y1, z, pad) {
    const m = pad != null ? pad : 0.14;
    return poly(
      [
        pt(x0 - m * 0.4, y0 - m * 0.4, z),
        pt(x1 + m, y0 - m * 0.4, z),
        pt(x1 + m, y1 + m, z),
        pt(x0 - m * 0.4, y1 + m, z),
      ],
      'rgba(74,58,44,0.14)',
      0
    );
  }

  // =========================================================================
  // 再現可能な擬似乱数 (Mulberry32)
  // =========================================================================
  function createRng(seed) {
    let h = 1779033703 ^ (typeof seed === 'number' ? seed : 0);
    if (typeof seed === 'string') {
      for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
      }
    } else if (seed == null) {
      h = 123456789;
    }
    let a = h >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // =========================================================================
  // 共通の壁・窓・汚れの描画ヘルパー
  // =========================================================================
  function renderWallsAndBase(wallLeft, wallRight, trimColor, baseColor) {
    let s = '';
    // 左の壁 (gx = 0)
    s += poly([pt(0, 0, 0), pt(0, 10, 0), pt(0, 10, WALL_H), pt(0, 0, WALL_H)], wallLeft, 3.5);
    // 右の壁 (gy = 0)
    s += poly([pt(0, 0, 0), pt(10, 0, 0), pt(10, 0, WALL_H), pt(0, 0, WALL_H)], wallRight, 3.5);
    // 巾木（壁の下部の木枠）
    s += poly([pt(0, 0, 0), pt(0, 10, 0), pt(0, 10, 0.36), pt(0, 0, 0.36)], trimColor, 2);
    s += poly([pt(0, 0, 0), pt(10, 0, 0), pt(10, 0, 0.36), pt(0, 0, 0.36)], trimColor, 2);
    // 床の厚み（手前の断面・ドールハウス風）
    const d = -0.36;
    s += poly([pt(0, 10, 0), pt(10, 10, 0), pt(10, 10, d), pt(0, 10, d)], baseColor, 3);
    s += poly([pt(10, 0, 0), pt(10, 10, 0), pt(10, 10, d), pt(10, 0, d)], '#b79777', 3);
    return s;
  }

  // 左壁 (gx=0) の窓＋カーテン
  function renderLeftWindow(y0, y1, z0, z1, curtainColor, skyColor) {
    let s = '';
    const ym = (y0 + y1) / 2;
    const zm = (z0 + z1) / 2;
    // 外枠
    s += poly([pt(0, y0 - 0.15, z0 - 0.12), pt(0, y1 + 0.15, z0 - 0.12), pt(0, y1 + 0.15, z1 + 0.12), pt(0, y0 - 0.15, z1 + 0.12)], '#fff8ee', 3);
    // 空
    s += poly([pt(0, y0, z0), pt(0, y1, z0), pt(0, y1, z1), pt(0, y0, z1)], skyColor || '#cbe9f7', 2.5);
    // ふわふわの雲
    const c1 = worldToScene(0, y0 + (y1 - y0) * 0.35, z0 + (z1 - z0) * 0.65);
    const c2 = worldToScene(0, y0 + (y1 - y0) * 0.62, z0 + (z1 - z0) * 0.45);
    s += `<ellipse cx="${c1.sx.toFixed(1)}" cy="${c1.sy.toFixed(1)}" rx="18" ry="8" fill="#ffffff" opacity="0.85"/>`;
    s += `<ellipse cx="${c2.sx.toFixed(1)}" cy="${c2.sy.toFixed(1)}" rx="14" ry="6" fill="#ffffff" opacity="0.75"/>`;
    // 格子
    s += line(pt(0, ym, z0), pt(0, ym, z1), '#fff8ee', 4);
    s += line(pt(0, y0, zm), pt(0, y1, zm), '#fff8ee', 4);
    s += line(pt(0, ym, z0), pt(0, ym, z1), INK, 2);
    s += line(pt(0, y0, zm), pt(0, y1, zm), INK, 2);
    // カーテンレール
    s += line(pt(0, y0 - 0.35, z1 + 0.25), pt(0, y1 + 0.35, z1 + 0.25), '#8c6244', 5);
    // 左右のカーテン
    if (curtainColor) {
      s += poly([pt(0, y0 - 0.25, z1 + 0.22), pt(0, y0 + 0.65, z1 + 0.22), pt(0, y0 + 0.3, z0 - 0.25), pt(0, y0 - 0.25, z0 - 0.25)], curtainColor, 2.5);
      s += poly([pt(0, y1 - 0.65, z1 + 0.22), pt(0, y1 + 0.25, z1 + 0.22), pt(0, y1 + 0.25, z0 - 0.25), pt(0, y1 - 0.3, z0 - 0.25)], curtainColor, 2.5);
    }
    return s;
  }

  // 右壁 (gy=0) の窓
  function renderRightWindow(x0, x1, z0, z1, curtainColor) {
    let s = '';
    const xm = (x0 + x1) / 2;
    const zm = (z0 + z1) / 2;
    s += poly([pt(x0 - 0.14, 0, z0 - 0.1), pt(x1 + 0.14, 0, z0 - 0.1), pt(x1 + 0.14, 0, z1 + 0.1), pt(x0 - 0.14, 0, z1 + 0.1)], '#fff8ee', 3);
    s += poly([pt(x0, 0, z0), pt(x1, 0, z0), pt(x1, 0, z1), pt(x0, 0, z1)], '#d4eefb', 2.5);
    s += line(pt(xm, 0, z0), pt(xm, 0, z1), INK, 2.2);
    s += line(pt(x0, 0, zm), pt(x1, 0, zm), INK, 2.2);
    if (curtainColor) {
      s += line(pt(x0 - 0.25, 0, z1 + 0.22), pt(x1 + 0.25, 0, z1 + 0.22), '#8c6244', 4.5);
      s += poly([pt(x0 - 0.2, 0, z1 + 0.2), pt(x0 + 0.45, 0, z1 + 0.2), pt(x0 + 0.2, 0, z0 - 0.2), pt(x0 - 0.2, 0, z0 - 0.2)], curtainColor, 2.2);
      s += poly([pt(x1 - 0.45, 0, z1 + 0.2), pt(x1 + 0.2, 0, z1 + 0.2), pt(x1 + 0.2, 0, z0 - 0.2), pt(x1 - 0.2, 0, z0 - 0.2)], curtainColor, 2.2);
    }
    return s;
  }

  // 壁掛け時計（右壁）
  function renderWallClock(gx, gz) {
    const c = worldToScene(gx, 0, gz);
    return (
      `<g transform="translate(${c.sx.toFixed(1)},${c.sy.toFixed(1)}) skewY(26)">` +
      `<circle cx="0" cy="0" r="20" fill="#fffaf0" stroke="${INK}" stroke-width="3"/>` +
      `<circle cx="0" cy="0" r="16" fill="none" stroke="#e2c8a8" stroke-width="1.5" stroke-dasharray="2 6"/>` +
      `<line x1="0" y1="0" x2="0" y2="-10" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<line x1="0" y1="0" x2="7" y2="3" stroke="#d97254" stroke-width="2.2" stroke-linecap="round"/>` +
      `<circle cx="0" cy="0" r="2.5" fill="${INK}"/>` +
      `</g>`
    );
  }

  // フローリング床
  function renderWoodFloor(x0, y0, x1, y1, h, c1, c2) {
    let s = poly([pt(x0, y0, h), pt(x1, y0, h), pt(x1, y1, h), pt(x0, y1, h)], c1, 3);
    for (let x = x0; x < x1 - 0.01; x += 1) {
      const nx = Math.min(x + 1, x1);
      if (Math.round(x) % 2 === 1) {
        s += poly([pt(x, y0, h), pt(nx, y0, h), pt(nx, y1, h), pt(x, y1, h)], c2, 0);
      }
      s += line(pt(x, y0, h), pt(x, y1, h), 'rgba(74,58,44,0.22)', 1.5);
      // 板の継ぎ目
      for (let y = y0 + ((Math.round(x) % 2) ? 1.5 : 2.5); y < y1 - 0.3; y += 3.2) {
        s += line(pt(x, y, h), pt(nx, y, h), 'rgba(74,58,44,0.16)', 1.2);
      }
    }
    s += poly([pt(x0, y0, h), pt(x1, y0, h), pt(x1, y1, h), pt(x0, y1, h)], 'none', 3);
    return s;
  }

  // タイル床
  function renderTileFloor(x0, y0, x1, y1, h, c1, c2, step) {
    const st = step || 1;
    let s = '';
    for (let x = x0; x < x1 - 0.01; x += st) {
      for (let y = y0; y < y1 - 0.01; y += st) {
        const nx = Math.min(x + st, x1);
        const ny = Math.min(y + st, y1);
        const even = (Math.round(x / st) + Math.round(y / st)) % 2 === 0;
        s += poly([pt(x, y, h), pt(nx, y, h), pt(nx, ny, h), pt(x, ny, h)], even ? c1 : c2, 1.4);
      }
    }
    s += poly([pt(x0, y0, h), pt(x1, y0, h), pt(x1, y1, h), pt(x0, y1, h)], 'none', 3);
    return s;
  }

  // 共通の観葉植物描画
  function renderPlant(x0, y0, x1, y1, h0, h1) {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    let s = floorShadow(x0, y0, x1, y1, h0, 0.12);
    // テラコッタ鉢
    s += isoBox(x0 + 0.12, y0 + 0.12, x1 - 0.12, y1 - 0.12, h0, h0 + 0.72, {
      top: '#a97a58',
      left: '#d88b68',
      right: '#bf7250',
    }, 2.8);
    // 鉢の縁
    s += isoBox(x0 + 0.05, y0 + 0.05, x1 - 0.05, y1 - 0.05, h0 + 0.62, h0 + 0.82, {
      top: '#8c6143',
      left: '#e69b78',
      right: '#cf805c',
    }, 2.5);
    // 茎と丸い葉っぱ
    const base = worldToScene(cx, cy, h0 + 0.75);
    const top = worldToScene(cx, cy, h1 - 0.15);
    const leaves = [
      { dx: -26, dy: -20, rx: 19, ry: 11, rot: -25, fill: '#79b879' },
      { dx: 24, dy: -16, rx: 19, ry: 11, rot: 22, fill: '#6ca86c' },
      { dx: -16, dy: -42, rx: 17, ry: 10, rot: -40, fill: '#8cc984' },
      { dx: 18, dy: -40, rx: 18, ry: 10, rot: 35, fill: '#7bb977' },
      { dx: 0, dy: -56, rx: 16, ry: 11, rot: -5, fill: '#9ad48e' },
    ];
    s += `<path d="M ${base.sx.toFixed(1)} ${base.sy.toFixed(1)} Q ${(base.sx - 4).toFixed(1)} ${((base.sy + top.sy) / 2).toFixed(1)} ${top.sx.toFixed(1)} ${(top.sy + 20).toFixed(1)}" fill="none" stroke="#5b844e" stroke-width="4" stroke-linecap="round"/>`;
    for (const lf of leaves) {
      const lx = base.sx + lf.dx;
      const ly = base.sy + lf.dy;
      s += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="${lf.rx}" ry="${lf.ry}" transform="rotate(${lf.rot} ${lx.toFixed(1)} ${ly.toFixed(1)})" fill="${lf.fill}" stroke="${INK}" stroke-width="2.6"/>`;
    }
    return s;
  }

  // 共通の本棚描画（左壁沿い）
  function renderBookshelf(x0, y0, x1, y1, h0, h1, palette) {
    let s = floorShadow(x0, y0, x1, y1, h0, 0.12);
    s += isoBox(x0, y0, x1, y1, h0, h1, palette, 3);
    // 棚板とカラフルな本（右側面 x = x1 に見せる）
    const levels = [h0 + 0.25, h0 + 0.85, h0 + 1.45];
    const bookColors = ['#e88a78', '#f2c76e', '#84b8c9', '#9ac48b', '#d998b8', '#f0a66b'];
    levels.forEach((lv, li) => {
      if (lv + 0.45 > h1) return;
      // 棚の奥の暗い窪み
      s += poly(
        [pt(x1, y0 + 0.18, lv), pt(x1, y1 - 0.18, lv), pt(x1, y1 - 0.18, lv + 0.46), pt(x1, y0 + 0.18, lv + 0.46)],
        '#8c6a4a',
        2
      );
      // 本を並べる
      let by = y0 + 0.24;
      let bi = li * 3;
      while (by < y1 - 0.45) {
        const bw = 0.26 + ((bi * 7) % 3) * 0.06;
        const bh = 0.34 + ((bi * 5) % 3) * 0.04;
        const col = bookColors[bi % bookColors.length];
        s += poly(
          [pt(x1 + 0.02, by, lv), pt(x1 + 0.02, by + bw, lv), pt(x1 + 0.02, by + bw, lv + bh), pt(x1 + 0.02, by, lv + bh)],
          col,
          1.8
        );
        by += bw + 0.05;
        bi++;
      }
    });
    return s;
  }

  // =========================================================================
  // 4種類の部屋定義 (genkan / daidokoro / kodomo / ima)
  // =========================================================================
  const ROOMS = {
    // -----------------------------------------------------------------------
    // 1. 玄関 (genkan)
    // -----------------------------------------------------------------------
    genkan: {
      name: '玄関',
      floorHeight(gx, _gy) {
        return gx <= 4.8 ? 0.45 : 0;
      },
      isFloorBlocked(gx, gy) {
        // 上がり框の段差ぎわは避ける
        return gx > 4.4 && gx < 5.2;
      },
      renderBackground() {
        let s = renderWallsAndBase('#f7eedd', '#eee0ca', '#c89e74', '#cbb092');
        // 左半分：一段高い板の間 (h = 0.45)
        s += renderWoodFloor(0, 0, 4.8, 10, 0.45, '#ecd0a6', '#e4c395');
        // 上がり框の段差（木枠）
        s += poly([pt(4.8, 0, 0), pt(4.8, 10, 0), pt(4.8, 10, 0.45), pt(4.8, 0, 0.45)], '#c79663', 3);
        s += poly([pt(0, 10, 0), pt(4.8, 10, 0), pt(4.8, 10, 0.45), pt(0, 10, 0.45)], '#d5a776', 3);
        // 右半分：石タイルの土間 (h = 0)
        s += renderTileFloor(4.8, 0, 10, 10, 0, '#dcd2c4', '#cfc3b2', 1.3);
        // 玄関マット
        s += poly([pt(5.4, 1.4, 0.02), pt(7.4, 1.4, 0.02), pt(7.4, 3.0, 0.02), pt(5.4, 3.0, 0.02)], '#d88c6a', 2.5);
        s += poly([pt(5.65, 1.65, 0.03), pt(7.15, 1.65, 0.03), pt(7.15, 2.75, 0.03), pt(5.65, 2.75, 0.03)], '#f2d9b8', 1.6);

        // 右の壁：玄関ドア (gx: 5.3..7.2)
        s += poly([pt(5.2, 0, 0), pt(7.3, 0, 0), pt(7.3, 0, 3.75), pt(5.2, 0, 3.75)], '#fff6e8', 3);
        s += poly([pt(5.35, 0, 0), pt(7.15, 0, 0), pt(7.15, 0, 3.6), pt(5.35, 0, 3.6)], '#a46c49', 3);
        // ドアの小窓とリース
        s += poly([pt(5.75, 0, 2.15), pt(6.75, 0, 2.15), pt(6.75, 0, 3.2), pt(5.75, 0, 3.2)], '#d6eef8', 2.4);
        const wCenter = worldToScene(6.25, 0, 2.68);
        s += `<ellipse cx="${wCenter.sx.toFixed(1)}" cy="${wCenter.sy.toFixed(1)}" rx="14" ry="17" fill="none" stroke="#6ea66c" stroke-width="5.5"/>`;
        s += `<circle cx="${(wCenter.sx + 5).toFixed(1)}" cy="${(wCenter.sy - 11).toFixed(1)}" r="3.5" fill="#df6a5b"/>`;
        // ドアノブ
        const knob = worldToScene(5.65, 0, 1.55);
        s += `<circle cx="${knob.sx.toFixed(1)}" cy="${knob.sy.toFixed(1)}" r="5" fill="#f3cf7a" stroke="${INK}" stroke-width="2"/>`;

        // 右の壁（板の間側）：小窓
        s += renderRightWindow(1.5, 3.3, 2.2, 3.7, '#e8b38c');
        // 左の壁：姿見ミラー＆帽子掛け
        s += poly([pt(0, 3.6, 1.2), pt(0, 4.9, 1.2), pt(0, 4.9, 3.8), pt(0, 3.6, 3.8)], '#cfa174', 2.8);
        s += poly([pt(0, 3.78, 1.38), pt(0, 4.72, 1.38), pt(0, 4.72, 3.62), pt(0, 3.78, 3.62)], '#dceef5', 2);
        s += line(pt(0, 4.0, 2.8), pt(0, 4.5, 3.3), '#ffffff', 3);
        // 壁のフック
        s += poly([pt(0, 5.8, 3.1), pt(0, 8.2, 3.1), pt(0, 8.2, 3.4), pt(0, 5.8, 3.4)], '#c69362', 2.2);
        return s;
      },
      furniture: [
        {
          id: 'shelf',
          name: 'entry_shelf',
          x0: 0.2, y0: 0.4, x1: 1.7, y1: 3.2, h0: 0.45, h1: 1.75,
          surfaces: [{ name: 'shelf', x0: 0.2, y0: 1.15, x1: 1.7, y1: 3.2, h: 1.75, margin: 0.35 }],
          render() {
            let s = floorShadow(0.2, 0.4, 1.7, 3.2, 0.45, 0.12);
            s += isoBox(0.2, 0.4, 1.7, 3.2, 0.45, 1.75, { top: '#f4dcc0', left: '#e0ba90', right: '#cca276' }, 3);
            // 扉ラインと丸取っ手
            s += line(pt(1.7, 1.8, 0.55), pt(1.7, 1.8, 1.65), INK, 2);
            const h1 = worldToScene(1.7, 1.5, 1.2);
            const h2 = worldToScene(1.7, 2.1, 1.2);
            s += `<circle cx="${h1.sx.toFixed(1)}" cy="${h1.sy.toFixed(1)}" r="3.5" fill="#fff3de" stroke="${INK}" stroke-width="2"/>`;
            s += `<circle cx="${h2.sx.toFixed(1)}" cy="${h2.sy.toFixed(1)}" r="3.5" fill="#fff3de" stroke="${INK}" stroke-width="2"/>`;
            return s;
          },
        },
        {
          id: 'bench',
          name: 'bench',
          x0: 0.2, y0: 5.4, x1: 1.6, y1: 8.4, h0: 0.45, h1: 1.35,
          surfaces: [{ name: 'bench', x0: 0.2, y0: 5.4, x1: 1.6, y1: 8.4, h: 1.35, margin: 0.35 }],
          render() {
            let s = floorShadow(0.2, 5.4, 1.6, 8.4, 0.45, 0.12);
            // 脚
            s += isoBox(0.3, 5.5, 1.5, 5.8, 0.45, 1.15, { top: '#d8af82', left: '#c79a6c', right: '#b28457' }, 2.4);
            s += isoBox(0.3, 8.0, 1.5, 8.3, 0.45, 1.15, { top: '#d8af82', left: '#c79a6c', right: '#b28457' }, 2.4);
            // 座面クッション
            s += isoBox(0.2, 5.4, 1.6, 8.4, 1.12, 1.35, { top: '#f2c89b', left: '#dfa878', right: '#cb9463' }, 3);
            return s;
          },
        },
        {
          id: 'getabako',
          name: 'getabako',
          x0: 7.5, y0: 0.2, x1: 9.7, y1: 1.6, h0: 0, h1: 1.45,
          surfaces: [{ name: 'getabako', x0: 7.5, y0: 0.2, x1: 9.7, y1: 1.6, h: 1.45, margin: 0.35 }],
          render() {
            let s = floorShadow(7.5, 0.2, 9.7, 1.6, 0, 0.14);
            s += isoBox(7.5, 0.2, 9.7, 1.6, 0, 1.45, { top: '#f3d8b6', left: '#ddb58a', right: '#c59c70' }, 3);
            // ルーバー扉（左側面 y = 1.6）
            s += line(pt(8.6, 1.6, 0.12), pt(8.6, 1.6, 1.35), INK, 2);
            for (let z = 0.35; z <= 1.15; z += 0.25) {
              s += line(pt(7.7, 1.6, z), pt(8.4, 1.6, z), 'rgba(74,58,44,0.45)', 1.8);
              s += line(pt(8.8, 1.6, z), pt(9.5, 1.6, z), 'rgba(74,58,44,0.45)', 1.8);
            }
            return s;
          },
        },
      ],
    },

    // -----------------------------------------------------------------------
    // 2. 台所 (daidokoro)
    // -----------------------------------------------------------------------
    daidokoro: {
      name: '台所',
      floorHeight() { return 0; },
      renderBackground() {
        let s = renderWallsAndBase('#fdf5e8', '#f5e8d4', '#d4aa7d', '#c9ae8f');
        // 市松模様のキッチンタイル床
        s += renderTileFloor(0, 0, 10, 10, 0, '#faf0de', '#f0dfc4', 1.25);
        // キッチンマット
        s += poly([pt(2.3, 1.6, 0.02), pt(3.3, 1.6, 0.02), pt(3.3, 6.2, 0.02), pt(2.3, 6.2, 0.02)], '#98c2a8', 2.4);
        s += line(pt(2.55, 1.75, 0.03), pt(2.55, 6.05, 0.03), '#f6f0e2', 2);
        s += line(pt(3.05, 1.75, 0.03), pt(3.05, 6.05, 0.03), '#f6f0e2', 2);
        // 左の壁：キッチン出窓とカフェカーテン
        s += renderLeftWindow(1.5, 4.6, 2.3, 4.0, '#f2b880', '#d1edf9');
        // 右の壁：タイルパネルと壁掛け時計
        s += poly([pt(4.8, 0, 1.6), pt(8.8, 0, 1.6), pt(8.8, 0, 3.1), pt(4.8, 0, 3.1)], '#fff9f0', 2);
        s += renderWallClock(7.0, 3.8);
        return s;
      },
      furniture: [
        {
          id: 'kitchen',
          name: 'kitchen',
          x0: 0.2, y0: 0.3, x1: 2.0, y1: 6.8, h0: 0, h1: 1.55,
          surfaces: [{ name: 'kitchen', x0: 0.5, y0: 2.4, x1: 2.0, y1: 6.8, h: 1.55, margin: 0.45 }],
          render() {
            let s = floorShadow(0.2, 0.3, 2.0, 6.8, 0, 0.14);
            // キャビネット本体
            s += isoBox(0.2, 0.3, 2.0, 6.8, 0, 1.45, { top: '#fff8ec', left: '#9cc2ab', right: '#85ad96' }, 3);
            // 天板
            s += isoBox(0.15, 0.25, 2.08, 6.85, 1.42, 1.55, { top: '#fff9ef', left: '#e6dbc8', right: '#d4c6b0' }, 2.6);
            // シンク（奥側 y: 1.0..2.8）
            s += poly([pt(0.55, 1.0, 1.56), pt(1.7, 1.0, 1.56), pt(1.7, 2.7, 1.56), pt(0.55, 2.7, 1.56)], '#cfdce0', 2.4);
            // 蛇口
            const f1 = worldToScene(0.55, 1.85, 1.56);
            const f2 = worldToScene(0.55, 1.85, 2.15);
            const f3 = worldToScene(0.95, 1.85, 1.95);
            s += `<path d="M ${f1.sx.toFixed(1)} ${f1.sy.toFixed(1)} L ${f2.sx.toFixed(1)} ${f2.sy.toFixed(1)} Q ${((f2.sx + f3.sx) / 2).toFixed(1)} ${(f2.sy - 12).toFixed(1)} ${f3.sx.toFixed(1)} ${f3.sy.toFixed(1)}" fill="none" stroke="#80949c" stroke-width="5" stroke-linecap="round"/>`;
            // コンロ（手前側 y: 4.5..6.3）
            s += poly([pt(0.5, 4.5, 1.56), pt(1.75, 4.5, 1.56), pt(1.75, 6.3, 1.56), pt(0.5, 6.3, 1.56)], '#67625e', 2.2);
            const b1 = worldToScene(1.12, 5.05, 1.57);
            const b2 = worldToScene(1.12, 5.8, 1.57);
            s += `<ellipse cx="${b1.sx.toFixed(1)}" cy="${b1.sy.toFixed(1)}" rx="15" ry="8" fill="#4a4643" stroke="#d5cfc7" stroke-width="2"/>`;
            s += `<ellipse cx="${b2.sx.toFixed(1)}" cy="${b2.sy.toFixed(1)}" rx="13" ry="7" fill="#4a4643" stroke="#d5cfc7" stroke-width="2"/>`;
            // 扉の区切り
            for (const y of [2.0, 3.6, 5.2]) {
              s += line(pt(2.0, y, 0.12), pt(2.0, y, 1.35), INK, 2);
            }
            return s;
          },
        },
        {
          id: 'fridge',
          name: 'fridge',
          x0: 2.4, y0: 0.2, x1: 4.3, y1: 2.0, h0: 0, h1: 3.0,
          surfaces: [],
          render() {
            let s = floorShadow(2.4, 0.2, 4.3, 2.0, 0, 0.15);
            s += isoBox(2.4, 0.2, 4.3, 2.0, 0, 3.0, { top: '#fffaf0', left: '#f6ebd7', right: '#e2d3ba' }, 3.2);
            // 冷凍室・冷蔵室の区切り線
            s += line(pt(2.45, 2.0, 1.15), pt(4.25, 2.0, 1.15), INK, 2.5);
            // 取っ手
            s += line(pt(2.72, 2.0, 1.45), pt(2.72, 2.0, 2.2), '#d1a87e', 5);
            s += line(pt(2.72, 2.0, 0.45), pt(2.72, 2.0, 0.9), '#d1a87e', 5);
            // マグネットメモ
            s += poly([pt(3.4, 2.01, 2.0), pt(3.95, 2.01, 2.0), pt(3.95, 2.01, 2.48), pt(3.4, 2.01, 2.48)], '#ffe49e', 1.8);
            const m = worldToScene(3.68, 2.01, 2.42);
            s += `<circle cx="${m.sx.toFixed(1)}" cy="${m.sy.toFixed(1)}" r="4" fill="#e57264" stroke="${INK}" stroke-width="1.5"/>`;
            return s;
          },
        },
        {
          id: 'cupboard',
          name: 'cupboard',
          x0: 5.2, y0: 0.2, x1: 8.4, y1: 1.8, h0: 0, h1: 1.75,
          surfaces: [{ name: 'cupboard', x0: 5.2, y0: 0.2, x1: 8.4, y1: 1.8, h: 1.75, margin: 0.35 }],
          render() {
            let s = floorShadow(5.2, 0.2, 8.4, 1.8, 0, 0.14);
            s += isoBox(5.2, 0.2, 8.4, 1.8, 0, 1.75, { top: '#f5dec2', left: '#e3be92', right: '#cfa476' }, 3);
            // ガラス扉の窓2枚
            s += poly([pt(5.45, 1.8, 0.55), pt(6.65, 1.8, 0.55), pt(6.65, 1.8, 1.5), pt(5.45, 1.8, 1.5)], '#dceef2', 2.2);
            s += poly([pt(6.95, 1.8, 0.55), pt(8.15, 1.8, 0.55), pt(8.15, 1.8, 1.5), pt(6.95, 1.8, 1.5)], '#dceef2', 2.2);
            // 中のお皿のシルエット
            s += line(pt(5.6, 1.8, 1.0), pt(6.5, 1.8, 1.0), '#fff9ef', 3);
            s += line(pt(7.1, 1.8, 1.0), pt(8.0, 1.8, 1.0), '#fff9ef', 3);
            return s;
          },
        },
        {
          id: 'chair1',
          name: 'chair1',
          x0: 5.4, y0: 3.1, x1: 6.8, y1: 4.2, h0: 0, h1: 0.85,
          surfaces: [{ name: 'chair1', x0: 5.5, y0: 3.45, x1: 6.7, y1: 4.2, h: 0.85, margin: 0.3 }],
          render() {
            let s = floorShadow(5.4, 3.1, 6.8, 4.2, 0, 0.1);
            // 脚4本
            for (const [lx, ly] of [[5.5, 3.2], [6.55, 3.2], [5.5, 3.95], [6.55, 3.95]]) {
              s += isoBox(lx, ly, lx + 0.16, ly + 0.16, 0, 0.72, { top: '#d9b084', left: '#c99c6e', right: '#b38559' }, 2);
            }
            // 背もたれ（奥側 y = 3.1）
            s += isoBox(5.45, 3.1, 6.75, 3.3, 0.75, 1.55, { top: '#f0cf9f', left: '#dfb37f', right: '#ca9a67' }, 2.6);
            // 座面
            s += isoBox(5.4, 3.1, 6.8, 4.2, 0.68, 0.85, { top: '#f7dec0', left: '#e3be92', right: '#cda274' }, 2.8);
            return s;
          },
        },
        {
          id: 'table',
          name: 'dining_table',
          x0: 4.5, y0: 4.4, x1: 7.7, y1: 7.0, h0: 0, h1: 1.3,
          surfaces: [{ name: 'dining_table', x0: 4.5, y0: 4.4, x1: 7.7, y1: 7.0, h: 1.3, margin: 0.6 }],
          render() {
            let s = floorShadow(4.5, 4.4, 7.7, 7.0, 0, 0.18);
            // 脚4本
            for (const [lx, ly] of [[4.7, 4.6], [7.3, 4.6], [4.7, 6.6], [7.3, 6.6]]) {
              s += isoBox(lx, ly, lx + 0.22, ly + 0.22, 0, 1.15, { top: '#d9ae80', left: '#c99b6d', right: '#b28457' }, 2.4);
            }
            // 天板
            s += isoBox(4.5, 4.4, 7.7, 7.0, 1.12, 1.3, { top: '#f6dcba', left: '#e3bd8f', right: '#cda172' }, 3.2);
            // テーブルランナー
            s += poly([pt(5.55, 4.45, 1.31), pt(6.65, 4.45, 1.31), pt(6.65, 6.95, 1.31), pt(5.55, 6.95, 1.31)], '#f0a684', 2);
            return s;
          },
        },
        {
          id: 'chair2',
          name: 'chair2',
          x0: 5.4, y0: 7.2, x1: 6.8, y1: 8.3, h0: 0, h1: 0.85,
          surfaces: [{ name: 'chair2', x0: 5.5, y0: 7.2, x1: 6.7, y1: 7.95, h: 0.85, margin: 0.3 }],
          render() {
            let s = floorShadow(5.4, 7.2, 6.8, 8.3, 0, 0.1);
            for (const [lx, ly] of [[5.5, 7.3], [6.55, 7.3], [5.5, 8.05], [6.55, 8.05]]) {
              s += isoBox(lx, ly, lx + 0.16, ly + 0.16, 0, 0.72, { top: '#d9b084', left: '#c99c6e', right: '#b38559' }, 2);
            }
            // 座面
            s += isoBox(5.4, 7.2, 6.8, 8.3, 0.68, 0.85, { top: '#f7dec0', left: '#e3be92', right: '#cda274' }, 2.8);
            // 背もたれ（手前側 y = 8.1..8.3）
            s += isoBox(5.45, 8.12, 6.75, 8.3, 0.85, 1.55, { top: '#f0cf9f', left: '#dfb37f', right: '#ca9a67' }, 2.6);
            return s;
          },
        },
      ],
    },

    // -----------------------------------------------------------------------
    // 3. 子ども部屋 (kodomo)
    // -----------------------------------------------------------------------
    kodomo: {
      name: '子ども部屋',
      floorHeight() { return 0; },
      renderBackground() {
        let s = renderWallsAndBase('#fff6e5', '#f7ebd5', '#deb687', '#d1b594');
        // 明るいフローリング
        s += renderWoodFloor(0, 0, 10, 10, 0, '#f3dcb4', '#ebd0a2');
        // 丸いラグ（手前中央）
        const rc = worldToScene(5.6, 6.0, 0.02);
        s += `<ellipse cx="${rc.sx.toFixed(1)}" cy="${rc.sy.toFixed(1)}" rx="158" ry="82" fill="#f6c7b6" stroke="${INK}" stroke-width="3"/>`;
        s += `<ellipse cx="${rc.sx.toFixed(1)}" cy="${rc.sy.toFixed(1)}" rx="128" ry="66" fill="#fae2c6" stroke="#e49b83" stroke-width="2.5" stroke-dasharray="8 6"/>`;
        s += `<ellipse cx="${rc.sx.toFixed(1)}" cy="${rc.sy.toFixed(1)}" rx="84" ry="43" fill="#fff3e0" stroke="none"/>`;

        // 左の壁：大きな窓と水玉カーテン
        s += renderLeftWindow(3.5, 7.0, 2.2, 4.1, '#f4b092', '#cdebfb');
        // 右の壁：お絵描きボード＆三角フラッグガーランド
        s += poly([pt(1.2, 0, 2.3), pt(3.8, 0, 2.3), pt(3.8, 0, 3.9), pt(1.2, 0, 3.9)], '#e2b583', 2.8);
        s += poly([pt(1.38, 0, 2.48), pt(3.62, 0, 2.48), pt(3.62, 0, 3.72), pt(1.38, 0, 3.72)], '#fffdf7', 2);
        // 絵の落書き（お日さまとおうち）
        const sun = worldToScene(2.0, 0, 3.35);
        s += `<circle cx="${sun.sx.toFixed(1)}" cy="${sun.sy.toFixed(1)}" r="9" fill="#ffd26a" stroke="#e59a3c" stroke-width="2"/>`;
        // ガーランド
        const flags = ['#f28c7d', '#f5ce69', '#8cc99b', '#87bfd9', '#e3a5c7'];
        s += line(pt(4.5, 0, 4.3), pt(9.2, 0, 4.3), INK, 2);
        for (let i = 0; i < 5; i++) {
          const fx = 4.9 + i * 0.85;
          s += poly([pt(fx, 0, 4.3), pt(fx + 0.55, 0, 4.3), pt(fx + 0.27, 0, 3.75)], flags[i], 2);
        }
        return s;
      },
      furniture: [
        {
          id: 'bed',
          name: 'bed',
          x0: 0.2, y0: 0.3, x1: 3.6, y1: 2.7, h0: 0, h1: 1.05,
          surfaces: [{ name: 'bed', x0: 0.7, y0: 0.5, x1: 3.0, y1: 2.5, h: 1.05, margin: 0.35 }],
          render() {
            let s = floorShadow(0.2, 0.3, 3.6, 2.7, 0, 0.16);
            // ヘッドボード（左壁側 x: 0.2..0.45）
            s += isoBox(0.2, 0.3, 0.48, 2.7, 0, 1.9, { top: '#f0cf9f', left: '#deb480', right: '#c79b68' }, 3);
            // ベッド枠＋マットレス
            s += isoBox(0.45, 0.3, 3.6, 2.7, 0.22, 0.88, { top: '#fffaf0', left: '#e6c196', right: '#cfa476' }, 3);
            // 掛け布団（水色×白ストライプ風）
            s += isoBox(1.35, 0.26, 3.64, 2.74, 0.65, 1.05, { top: '#a7d7e8', left: '#8dc1d4', right: '#78acc0' }, 3);
            s += poly([pt(1.35, 0.26, 1.06), pt(1.9, 0.26, 1.06), pt(1.9, 2.74, 1.06), pt(1.35, 2.74, 1.06)], '#fff7e8', 2.4);
            // 枕
            s += isoBox(0.55, 0.65, 1.25, 2.35, 0.88, 1.18, { top: '#fff4d6', left: '#f0dcad', right: '#dfc692' }, 2.6);
            return s;
          },
        },
        {
          id: 'desk',
          name: 'desk',
          x0: 5.0, y0: 0.2, x1: 8.0, y1: 2.0, h0: 0, h1: 1.35,
          surfaces: [{ name: 'desk', x0: 5.0, y0: 0.2, x1: 8.0, y1: 2.0, h: 1.35, margin: 0.55 }],
          render() {
            let s = floorShadow(5.0, 0.2, 8.0, 2.0, 0, 0.14);
            // 左脚パネル
            s += isoBox(5.05, 0.25, 5.3, 1.95, 0, 1.22, { top: '#e7c59a', left: '#d4ab7c', right: '#be9466' }, 2.6);
            // 右側の引き出しワゴン
            s += isoBox(7.0, 0.25, 7.95, 1.95, 0, 1.22, { top: '#f0d1a8', left: '#deb585', right: '#c99c6b' }, 2.8);
            s += line(pt(7.05, 1.95, 0.42), pt(7.9, 1.95, 0.42), INK, 2);
            s += line(pt(7.05, 1.95, 0.82), pt(7.9, 1.95, 0.82), INK, 2);
            // 天板
            s += isoBox(5.0, 0.2, 8.0, 2.0, 1.18, 1.35, { top: '#f7e1c2', left: '#e3be92', right: '#cca274' }, 3);
            // 奥の上棚バー
            s += isoBox(5.05, 0.2, 7.95, 0.55, 1.35, 1.85, { top: '#f2d3aa', left: '#deb585', right: '#c79b6b' }, 2.6);
            return s;
          },
        },
        {
          id: 'chair',
          name: 'desk_chair',
          x0: 5.9, y0: 2.2, x1: 7.1, y1: 3.4, h0: 0, h1: 0.85,
          surfaces: [{ name: 'chair', x0: 6.0, y0: 2.2, x1: 7.0, y1: 3.1, h: 0.85, margin: 0.28 }],
          render() {
            let s = floorShadow(5.9, 2.2, 7.1, 3.4, 0, 0.1);
            for (const [lx, ly] of [[6.0, 2.3], [6.85, 2.3], [6.0, 3.15], [6.85, 3.15]]) {
              s += isoBox(lx, ly, lx + 0.15, ly + 0.15, 0, 0.72, { top: '#d8b084', left: '#c79b6c', right: '#b28456' }, 2);
            }
            s += isoBox(5.9, 2.2, 7.1, 3.4, 0.68, 0.85, { top: '#f6d28b', left: '#e5ba6c', right: '#cfa256' }, 2.6);
            s += isoBox(5.95, 3.22, 7.05, 3.4, 0.85, 1.5, { top: '#f6d28b', left: '#e5ba6c', right: '#cfa256' }, 2.6);
            return s;
          },
        },
        {
          id: 'bookshelf',
          name: 'bookshelf',
          x0: 0.2, y0: 3.9, x1: 1.6, y1: 6.8, h0: 0, h1: 2.05,
          surfaces: [{ name: 'bookshelf', x0: 0.2, y0: 3.9, x1: 1.6, y1: 6.8, h: 2.05, margin: 0.35 }],
          render() {
            return renderBookshelf(0.2, 3.9, 1.6, 6.8, 0, 2.05, { top: '#f5dec0', left: '#e2bc8e', right: '#cca072' });
          },
        },
        {
          id: 'toybox',
          name: 'toybox',
          x0: 0.3, y0: 7.3, x1: 1.9, y1: 9.1, h0: 0, h1: 1.0,
          surfaces: [{ name: 'toybox', x0: 0.3, y0: 7.3, x1: 1.9, y1: 9.1, h: 1.0, margin: 0.35 }],
          render() {
            let s = floorShadow(0.3, 7.3, 1.9, 9.1, 0, 0.12);
            s += isoBox(0.3, 7.3, 1.9, 9.1, 0, 0.85, { top: '#f9e3a8', left: '#f2c76e', right: '#dfb057' }, 3);
            // フタ
            s += isoBox(0.24, 7.24, 1.96, 9.16, 0.82, 1.0, { top: '#f3a183', left: '#e0896b', right: '#c97458' }, 2.8);
            // 星のワンポイント（右側面）
            const st = worldToScene(1.91, 8.2, 0.45);
            s += `<circle cx="${st.sx.toFixed(1)}" cy="${st.sy.toFixed(1)}" r="8" fill="#fff6de" stroke="${INK}" stroke-width="2"/>`;
            return s;
          },
        },
      ],
    },

    // -----------------------------------------------------------------------
    // 4. 居間 (ima)
    // -----------------------------------------------------------------------
    ima: {
      name: '居間',
      floorHeight() { return 0; },
      renderBackground() {
        let s = renderWallsAndBase('#f4eedb', '#ebe2cb', '#b88f63', '#bca284');
        // 和モダンな畳（2x2 + 縁）
        const mats = [
          [0, 0, 5, 5, '#cfd8a5'],
          [5, 0, 10, 5, '#c6d19c'],
          [0, 5, 5, 10, '#c6d19c'],
          [5, 5, 10, 10, '#cfd8a5'],
        ];
        for (const [x0, y0, x1, y1, col] of mats) {
          s += poly([pt(x0, y0, 0), pt(x1, y0, 0), pt(x1, y1, 0), pt(x0, y1, 0)], col, 2.4);
          // 畳の目
          for (let k = 0.5; k < 5; k += 0.65) {
            if ((x0 === 0 && y0 === 0) || (x0 === 5 && y0 === 5)) {
              s += line(pt(x0 + k, y0, 0), pt(x0 + k, y1, 0), 'rgba(92,108,62,0.16)', 1.2);
            } else {
              s += line(pt(x0, y0 + k, 0), pt(x1, y0 + k, 0), 'rgba(92,108,62,0.16)', 1.2);
            }
          }
          // 畳の縁（へり）
          s += poly([pt(x0, y0, 0), pt(x1, y0, 0), pt(x1, y1, 0), pt(x0, y1, 0)], 'none', 4.5);
        }
        // 外縁
        s += line(pt(5, 0, 0), pt(5, 10, 0), '#7a8f63', 5);
        s += line(pt(0, 5, 0), pt(10, 5, 0), '#7a8f63', 5);
        s += poly([pt(0, 0, 0), pt(10, 0, 0), pt(10, 10, 0), pt(0, 10, 0)], 'none', 3.5);

        // 左の壁：障子風の大きな窓
        s += poly([pt(0, 5.2, 1.3), pt(0, 8.8, 1.3), pt(0, 8.8, 4.1), pt(0, 5.2, 4.1)], '#b88b5e', 3);
        s += poly([pt(0, 5.4, 1.48), pt(0, 8.6, 1.48), pt(0, 8.6, 3.92), pt(0, 5.4, 3.92)], '#fffaf0', 2.4);
        for (const sy of [6.2, 7.0, 7.8]) {
          s += line(pt(0, sy, 1.48), pt(0, sy, 3.92), '#cfa97e', 2.2);
        }
        for (const sz of [2.1, 2.7, 3.3]) {
          s += line(pt(0, 5.4, sz), pt(0, 8.6, sz), '#cfa97e', 2.2);
        }
        // 右の壁：和モダンなアート額と丸時計
        s += poly([pt(1.0, 0, 2.2), pt(2.4, 0, 2.2), pt(2.4, 0, 3.8), pt(1.0, 0, 3.8)], '#b98b5d', 2.6);
        s += poly([pt(1.16, 0, 2.36), pt(2.24, 0, 2.36), pt(2.24, 0, 3.64), pt(1.16, 0, 3.64)], '#faf3e4', 1.8);
        const mt = worldToScene(1.7, 0, 3.0);
        s += `<circle cx="${mt.sx.toFixed(1)}" cy="${(mt.sy - 8).toFixed(1)}" r="10" fill="#e5866b"/>`;
        s += renderWallClock(8.2, 3.6);
        return s;
      },
      furniture: [
        {
          id: 'bookshelf',
          name: 'bookshelf',
          x0: 0.2, y0: 1.4, x1: 1.6, y1: 4.6, h0: 0, h1: 2.0,
          surfaces: [{ name: 'bookshelf', x0: 0.2, y0: 1.4, x1: 1.6, y1: 4.6, h: 2.0, margin: 0.35 }],
          render() {
            return renderBookshelf(0.2, 1.4, 1.6, 4.6, 0, 2.0, { top: '#deb88b', left: '#c89b6b', right: '#b28354' });
          },
        },
        {
          id: 'tvstand',
          name: 'tvstand',
          x0: 2.7, y0: 0.2, x1: 6.5, y1: 1.8, h0: 0, h1: 1.05,
          surfaces: [
            { name: 'tvstand', x0: 2.7, y0: 0.2, x1: 3.5, y1: 1.8, h: 1.05, margin: 0.22 },
            { name: 'tvstand', x0: 5.7, y0: 0.2, x1: 6.5, y1: 1.8, h: 1.05, margin: 0.22 },
          ],
          render() {
            let s = floorShadow(2.7, 0.2, 6.5, 1.8, 0, 0.14);
            // テレビ台
            s += isoBox(2.7, 0.2, 6.5, 1.8, 0, 1.05, { top: '#e2bd91', left: '#cc9f70', right: '#b6895b' }, 3);
            // デッキ収納の窪み
            s += poly([pt(3.8, 1.8, 0.25), pt(5.4, 1.8, 0.25), pt(5.4, 1.8, 0.8), pt(3.8, 1.8, 0.8)], '#6c5a4c', 2);
            // テレビスタンド脚
            s += isoBox(4.3, 0.7, 4.9, 1.1, 1.05, 1.25, { top: '#6d6660', left: '#5b544e', right: '#4c4540' }, 2.2);
            // テレビ本体
            s += isoBox(3.55, 0.65, 5.65, 1.0, 1.22, 2.52, { top: '#6a6560', left: '#58534e', right: '#48433f' }, 3);
            // 画面
            s += poly([pt(3.7, 1.01, 1.36), pt(5.5, 1.01, 1.36), pt(5.5, 1.01, 2.38), pt(3.7, 1.01, 2.38)], '#7da5b2', 2);
            // 画面のハイライト
            s += line(pt(3.95, 1.02, 2.15), pt(4.45, 1.02, 1.6), 'rgba(255,255,255,0.4)', 4);
            return s;
          },
        },
        {
          id: 'plant',
          name: 'plant',
          x0: 7.5, y0: 0.4, x1: 8.9, y1: 1.8, h0: 0, h1: 2.3,
          surfaces: [],
          render() {
            return renderPlant(7.5, 0.4, 8.9, 1.8, 0, 2.3);
          },
        },
        {
          id: 'zabuton1',
          name: 'zabuton',
          x0: 4.5, y0: 2.7, x1: 5.9, y1: 3.9, h0: 0, h1: 0.22,
          surfaces: [{ name: 'zabuton', x0: 4.5, y0: 2.7, x1: 5.9, y1: 3.9, h: 0.22, margin: 0.3 }],
          render() {
            return floorShadow(4.5, 2.7, 5.9, 3.9, 0, 0.08) +
              isoBox(4.5, 2.7, 5.9, 3.9, 0, 0.22, { top: '#e7977e', left: '#d48269', right: '#bf6e56' }, 2.6);
          },
        },
        {
          id: 'zabuton2',
          name: 'zabuton',
          x0: 2.0, y0: 5.0, x1: 3.2, y1: 6.4, h0: 0, h1: 0.22,
          surfaces: [{ name: 'zabuton', x0: 2.0, y0: 5.0, x1: 3.2, y1: 6.4, h: 0.22, margin: 0.3 }],
          render() {
            return floorShadow(2.0, 5.0, 3.2, 6.4, 0, 0.08) +
              isoBox(2.0, 5.0, 3.2, 6.4, 0, 0.22, { top: '#8db8b2', left: '#78a39d', right: '#668f89' }, 2.6);
          },
        },
        {
          id: 'kotatsu',
          name: 'kotatsu',
          x0: 3.6, y0: 4.2, x1: 6.8, y1: 7.2, h0: 0, h1: 0.85,
          surfaces: [{ name: 'kotatsu', x0: 3.9, y0: 4.5, x1: 6.5, y1: 6.9, h: 0.85, margin: 0.38 }],
          render() {
            let s = floorShadow(3.5, 4.1, 6.9, 7.3, 0, 0.16);
            // こたつ布団（少し広がって垂れる形）
            s += poly([pt(3.55, 7.25, 0), pt(6.85, 7.25, 0), pt(6.55, 6.95, 0.72), pt(3.85, 6.95, 0.72)], '#d87a68', 3);
            s += poly([pt(6.85, 4.15, 0), pt(6.85, 7.25, 0), pt(6.55, 6.95, 0.72), pt(6.55, 4.45, 0.72)], '#c06554', 3);
            s += poly([pt(3.85, 4.45, 0.72), pt(6.55, 4.45, 0.72), pt(6.55, 6.95, 0.72), pt(3.85, 6.95, 0.72)], '#e88d7a', 3);
            // 布団の格子ステッチ
            s += line(pt(5.2, 6.95, 0.72), pt(5.2, 7.25, 0), '#f6d8b8', 2.2);
            s += line(pt(6.55, 5.7, 0.72), pt(6.85, 5.7, 0), '#f6d8b8', 2.2);
            // 木目のこたつ天板
            s += isoBox(3.92, 4.52, 6.48, 6.88, 0.7, 0.85, { top: '#edd0a4', left: '#d9b382', right: '#c39a68' }, 3);
            return s;
          },
        },
        {
          id: 'zabuton3',
          name: 'zabuton',
          x0: 7.2, y0: 5.0, x1: 8.4, y1: 6.4, h0: 0, h1: 0.22,
          surfaces: [{ name: 'zabuton', x0: 7.2, y0: 5.0, x1: 8.4, y1: 6.4, h: 0.22, margin: 0.3 }],
          render() {
            return floorShadow(7.2, 5.0, 8.4, 6.4, 0, 0.08) +
              isoBox(7.2, 5.0, 8.4, 6.4, 0, 0.22, { top: '#e9c87a', left: '#d6b262', right: '#c19c4e' }, 2.6);
          },
        },
      ],
    },
    // -----------------------------------------------------------------------
    // 5. 居間 (ima) - フルブリード背景 + 大きな家具のみ
    // -----------------------------------------------------------------------
    ima: {
      name: '居間',
      floorHeight() { return 0; },
      isFloorBlocked(gx, gy) {
        const p = worldToScene(gx, gy, 0);
        // 壁より奥（巾木ラインより上）には床アイテムを置かない
        return p.sy < 430 + Math.abs(p.sx - 560) * 0.49;
      },
      renderBackground() { return renderWallsAndBase('#f9efc9', '#f3d8bc', '#b6895b', '#d9b584'); },
      furniture: [
        {
          id: 'sofa',
          name: 'sofa',
          x0: 0.8, y0: 3.0, x1: 3.0, y1: 7.5, h0: 0, h1: 0.72,
          surfaces: [{ name: 'sofa', x0: 1.1, y0: 3.4, x1: 2.7, y1: 7.0, h: 0.72, margin: 0.25 }],
          render() { return ''; },
        },
        {
          id: 'tvstand',
          name: 'tvstand',
          x0: 1.2, y0: 0.4, x1: 5.2, y1: 2.2, h0: 0, h1: 0.68,
          surfaces: [{ name: 'tvstand', x0: 1.5, y0: 0.7, x1: 4.9, y1: 1.9, h: 0.68, margin: 0.22 }],
          render() { return ''; },
        },
      ],
    },
    // -----------------------------------------------------------------------
    // 6. 洗面所 (senmen) - フルブリード背景 + 大きな家具のみ
    // -----------------------------------------------------------------------
    senmen: {
      name: '洗面所',
      floorHeight() { return 0; },
      isFloorBlocked(gx, gy) {
        const p = worldToScene(gx, gy, 0);
        // 壁より奥（巾木ラインより上）
        if (p.sy < 345 + Math.abs(p.sx - 560) * 0.51) return true;
        // ドラム式洗濯機の本体（前面ドアに物が浮かないように除外）
        if (p.sx > 620 && p.sx < 845 && p.sy < 518) return true;
        // 洗面台の本体（扉・シンク上に物が浮かないように除外）
        if (p.sx < 365 && p.sy < 575) return true;
        return false;
      },
      renderBackground() { return renderWallsAndBase('#e6f7ee', '#cbe6f5', '#c8a682', '#e8e4da'); },
      furniture: [],
    },
  };

  // =========================================================================
  // 家具のトポロジカルソート（アイソメトリック奥→手前）
  // =========================================================================
  function sortFurniture(list) {
    const n = list.length;
    const adj = Array.from({ length: n }, () => []);
    const indeg = new Array(n).fill(0);
    const eps = 0.02;

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const a = list[i];
        const b = list[j];
        // b が a より確実に手前または上か
        const bInFront =
          (b.x0 >= a.x1 - eps && b.y1 > a.y0 + eps) ||
          (b.y0 >= a.y1 - eps && b.x1 > a.x0 + eps) ||
          (b.h0 >= a.h1 - eps && b.x1 > a.x0 + eps && b.y1 > a.y0 + eps);
        const aInFront =
          (a.x0 >= b.x1 - eps && a.y1 > b.y0 + eps) ||
          (a.y0 >= b.y1 - eps && a.x1 > b.x0 + eps) ||
          (a.h0 >= b.h1 - eps && a.x1 > b.x0 + eps && a.y1 > b.y0 + eps);
        if (bInFront && !aInFront) {
          adj[i].push(j);
          indeg[j]++;
        }
      }
    }

    const order = [];
    const used = new Array(n).fill(false);
    for (let step = 0; step < n; step++) {
      let best = -1;
      let bestScore = Infinity;
      for (let i = 0; i < n; i++) {
        if (!used[i] && indeg[i] === 0) {
          const f = list[i];
          const score = (f.x0 + f.x1) * 0.5 + (f.y0 + f.y1) * 0.5 + f.h0 * 0.5;
          if (score < bestScore) {
            bestScore = score;
            best = i;
          }
        }
      }
      if (best === -1) {
        // フォールバック
        for (let i = 0; i < n; i++) {
          if (!used[i]) { best = i; break; }
        }
      }
      used[best] = true;
      order.push(list[best]);
      for (const nxt of adj[best]) indeg[nxt]--;
    }
    return order;
  }

  // 各アイテムがどの家具スロット(0..m)に入るかを判定
  // 家具 k はスロット k の直後（家具0の手前 = スロット1、全家具より奥 = スロット0）
  function computeItemSlot(item, sortedFurn) {
    const gx = item.gx;
    const gy = item.gy;
    const h = item.h || 0;
    let afterIdx = -1;

    for (let k = 0; k < sortedFurn.length; k++) {
      const f = sortedFurn[k];
      // 1. 家具の上面またはより上にある
      const onTop = h >= f.h1 - 0.08 && gx >= f.x0 - 0.45 && gx <= f.x1 + 0.45 && gy >= f.y0 - 0.45 && gy <= f.y1 + 0.45;
      // 2. 家具の奥にあるか（高さが家具未満で、X・Yともに家具の手前辺より奥側）
      const behind = !onTop && h < f.h1 - 0.08 && gx < f.x1 - 0.06 && gy < f.y1 - 0.06;
      if (behind) break;
      afterIdx = k;
    }
    return afterIdx + 1; // 0 .. sortedFurn.length
  }

  // =========================================================================
  // 汚れレイヤー（p=0 でいっぱい、p=1 で消える）
  // =========================================================================
  function buildDirtMarks(roomDef) {
    const rng = createRng('dirt-' + roomDef.name);
    const marks = [];

    // 1. 綿ぼこり（床にふわふわ）
    const dustSpots = [
      [1.8, 3.2], [3.5, 4.2], [6.2, 2.8], [8.1, 4.5], [2.8, 7.6],
      [5.1, 8.4], [7.6, 7.8], [4.2, 6.2], [8.8, 6.3], [1.4, 8.8],
      [6.8, 5.2], [3.2, 2.2],
    ];
    dustSpots.forEach(([gx, gy], idx) => {
      const h = roomDef.floorHeight ? roomDef.floorHeight(gx, gy) : 0;
      const p = worldToScene(gx, gy, h + 0.03);
      const r = 11 + rng() * 10;
      const threshold = (idx + 1) / (dustSpots.length + 1);
      const svg =
        `<g class="okt-dirt-item" data-th="${threshold.toFixed(3)}">` +
        `<ellipse cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" rx="${(r * 1.25).toFixed(1)}" ry="${(r * 0.72).toFixed(1)}" fill="#9c9084" opacity="0.58"/>` +
        `<circle cx="${(p.sx - r * 0.45).toFixed(1)}" cy="${(p.sy - r * 0.25).toFixed(1)}" r="${(r * 0.55).toFixed(1)}" fill="#b3a79b" opacity="0.65"/>` +
        `<circle cx="${(p.sx + r * 0.45).toFixed(1)}" cy="${(p.sy - r * 0.1).toFixed(1)}" r="${(r * 0.48).toFixed(1)}" fill="#8d8175" opacity="0.55"/>` +
        `</g>`;
      marks.push({ threshold, svg });
    });

    // 2. 床のしみ・くすみ
    const stains = [
      [4.0, 5.0, 32], [6.5, 6.8, 28], [2.4, 6.0, 26], [7.4, 3.4, 24], [5.5, 3.8, 30], [3.0, 8.2, 26],
    ];
    stains.forEach(([gx, gy, r], idx) => {
      const h = roomDef.floorHeight ? roomDef.floorHeight(gx, gy) : 0;
      const p = worldToScene(gx, gy, h + 0.01);
      const threshold = 0.15 + (idx / stains.length) * 0.78;
      const svg =
        `<g class="okt-dirt-item" data-th="${threshold.toFixed(3)}">` +
        `<ellipse cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" rx="${(r * 1.4).toFixed(1)}" ry="${(r * 0.72).toFixed(1)}" fill="#7a644e" opacity="0.22"/>` +
        `</g>`;
      marks.push({ threshold, svg });
    });

    // 3. 壁隅の小さなクモの巣（奥の角と左右の上部）
    const webCenter = worldToScene(0, 0, WALL_H - 0.15);
    const webSvg =
      `<g class="okt-dirt-item" data-th="0.72" stroke="#8b7d70" stroke-width="1.6" fill="none" opacity="0.6">` +
      `<path d="M ${webCenter.sx - 44} ${webCenter.sy + 24} Q ${webCenter.sx} ${webCenter.sy + 38} ${webCenter.sx + 44} ${webCenter.sy + 24}"/>` +
      `<path d="M ${webCenter.sx - 28} ${webCenter.sy + 14} Q ${webCenter.sx} ${webCenter.sy + 22} ${webCenter.sx + 28} ${webCenter.sy + 14}"/>` +
      `<line x1="${webCenter.sx}" y1="${webCenter.sy}" x2="${webCenter.sx - 44}" y2="${webCenter.sy + 24}"/>` +
      `<line x1="${webCenter.sx}" y1="${webCenter.sy}" x2="${webCenter.sx}" y2="${webCenter.sy + 42}"/>` +
      `<line x1="${webCenter.sx}" y1="${webCenter.sy}" x2="${webCenter.sx + 44}" y2="${webCenter.sy + 24}"/>` +
      `</g>`;
    // クモの巣は3Dの部屋と画風が合わないので出さない（Neonレビュー）

    return marks;
  }

  // キラキラ演出（きれい度が高いときに表示）
  function buildSparklesSvg() {
    const pts = [
      [2.2, 2.5, 2.2, 16],
      [7.5, 2.0, 2.6, 14],
      [5.0, 5.4, 1.8, 18],
      [2.8, 7.4, 1.4, 13],
      [8.0, 6.8, 1.6, 15],
    ];
    return pts.map(([gx, gy, h, r]) => {
      const p = worldToScene(gx, gy, h);
      const d = `M ${p.sx} ${p.sy - r} Q ${p.sx} ${p.sy} ${p.sx + r} ${p.sy} Q ${p.sx} ${p.sy} ${p.sx} ${p.sy + r} Q ${p.sx} ${p.sy} ${p.sx - r} ${p.sy} Q ${p.sx} ${p.sy} ${p.sx} ${p.sy - r} Z`;
      return `<path d="${d}" fill="#fff7c2" stroke="#f0c254" stroke-width="1.4"/>`;
    }).join('');
  }

  // =========================================================================
  // スタイル注入（1回だけ）
  // =========================================================================
  let styleInjected = false;
  function injectStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.textContent = `
      .okt-viewport {
        position: absolute;
        inset: 0;
        overflow: hidden;
        background: radial-gradient(circle at 50% 42%, #fbf6ec 0%, #efe4d2 100%);
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        cursor: grab;
      }
      .okt-viewport.okt-dragging {
        cursor: grabbing;
      }
      .okt-stage {
        position: absolute;
        top: 0;
        left: 0;
        width: ${SCENE_W}px;
        height: ${SCENE_H}px;
        transform-origin: 0 0;
        will-change: transform;
      }
      .okt-layer-svg {
        position: absolute;
        top: 0;
        left: 0;
        width: ${SCENE_W}px;
        height: ${SCENE_H}px;
        pointer-events: none;
      }
      .okt-furn {
        position: absolute;
        top: 0;
        left: 0;
        width: ${SCENE_W}px;
        height: ${SCENE_H}px;
        pointer-events: none;
      }
      .okt-furn svg {
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .okt-furn svg * {
        pointer-events: none;
      }
      .okt-item {
        position: absolute;
        pointer-events: none;
        transform: translate(-50%, -50%);
      }
      .okt-item-shadow {
        display: none;
      }
      .okt-item-bounce {
        width: 100%;
        height: 100%;
        pointer-events: none;
        transform-origin: 50% 85%;
      }
      .okt-item-rot {
        width: 100%;
        height: 100%;
        pointer-events: none;
        filter: drop-shadow(1.5px 3.5px 1.2px rgba(74, 46, 30, 0.28));
      }
      .okt-item-rot svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        pointer-events: none;
      }
      .okt-item-rot svg * {
        pointer-events: visiblePainted;
      }
      @keyframes oktBounceAnim {
        0%   { transform: translateY(0) scale(1, 1); }
        18%  { transform: translateY(3px) scale(1.12, 0.88); }
        45%  { transform: translateY(-24px) scale(0.94, 1.08); }
        70%  { transform: translateY(2px) scale(1.06, 0.94); }
        86%  { transform: translateY(-8px) scale(0.98, 1.02); }
        100% { transform: translateY(0) scale(1, 1); }
      }
      .okt-glow { filter: drop-shadow(0 0 3px #fff) drop-shadow(0 0 6px #ffd24a) drop-shadow(0 0 10px #ffd24a); animation: oktShake .12s linear 3; }
      @keyframes oktShake { 0%,100%{translate:0 0} 25%{translate:-3px 0} 75%{translate:3px 0} }
      .okt-bouncing {
        animation: oktBounceAnim 0.56s cubic-bezier(0.28, 0.84, 0.42, 1);
      }
      .okt-haze {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: #5c4938;
        transition: opacity 0.25s ease;
      }
      .okt-sparkles {
        position: absolute;
        top: 0;
        left: 0;
        width: ${SCENE_W}px;
        height: ${SCENE_H}px;
        pointer-events: none;
        transition: opacity 0.35s ease;
      }
    `;
    document.head.appendChild(style);
  }

  // SVG 文字列をネスト可能な <svg> 要素に整える（renderToCanvas 用）
  function wrapItemSvgForCanvas(svgStr, px) {
    const str = String(svgStr || '').trim();
    const match = str.match(/<svg([^>]*)>([\s\S]*?)<\/svg>/i);
    if (!match) return '';
    const attrs = match[1];
    const inner = match[2];
    const vbMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
    const vb = vbMatch ? vbMatch[1] : '0 0 100 100';
    const half = (px / 2).toFixed(2);
    return `<svg x="-${half}" y="-${half}" width="${px.toFixed(2)}" height="${px.toFixed(2)}" viewBox="${vb}" overflow="visible">${inner}</svg>`;
  }

  // =========================================================================
  // シーンインスタンス生成
  // =========================================================================
  function create(options) {
    injectStyles();

    const opts = options || {};
    const container = opts.container;
    if (!container) throw new Error('OktScene.create: container が必要です');

    const roomKey = ROOMS[opts.room] ? opts.room : 'kodomo';
    const roomDef = ROOMS[roomKey];
    const onTapItem = typeof opts.onTapItem === 'function' ? opts.onTapItem : function () {};
    const onLongPressItem = typeof opts.onLongPressItem === 'function' ? opts.onLongPressItem : function () {};

    const sortedFurniture = sortFurniture(roomDef.furniture);
    const dirtMarks = buildDirtMarks(roomDef);
    // 3Dで描いた部屋の絵があればそれを使う（背景1枚＋家具ごとの透明レイヤー）（Claude追記）
    const RA = global.OKT_ROOMART;
    const art = RA && RA.rooms && RA.rooms[roomKey] ? { base: RA.base + roomKey + '/', layers: new Set(RA.rooms[roomKey]), v: RA.v || '' } : null;
    const isFullBleed = Boolean(art && Array.isArray(RA.fullBleed) && RA.fullBleed.includes(roomKey));
    const artUrl = (n) => art.base + n + '.webp' + (art.v ? '?v=' + art.v : '');
    const bgMarkup = art ? `<image href="${artUrl('bg')}" x="0" y="0" width="${SCENE_W}" height="${SCENE_H}"/>` : roomDef.renderBackground();
    const furnMarkup = (furn) => art ? (art.layers.has(furn.id) ? `<image href="${artUrl(furn.id)}" x="0" y="0" width="${SCENE_W}" height="${SCENE_H}"/>` : '') : furn.render();

    // DOM 構築
    const viewport = document.createElement('div');
    viewport.className = 'okt-viewport';

    const stage = document.createElement('div');
    stage.className = 'okt-stage';
    viewport.appendChild(stage);

    // 1. 背景レイヤー（壁・床・ラグ・窓）
    const bgSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bgSvg.setAttribute('class', 'okt-layer-svg');
    bgSvg.setAttribute('viewBox', `0 0 ${SCENE_W} ${SCENE_H}`);
    bgSvg.style.zIndex = '1';
    bgSvg.innerHTML = bgMarkup;
    stage.appendChild(bgSvg);

    // 2. 汚れレイヤー（床・壁の上、家具の下）
    const dirtSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    dirtSvg.setAttribute('class', 'okt-layer-svg');
    dirtSvg.setAttribute('viewBox', `0 0 ${SCENE_W} ${SCENE_H}`);
    dirtSvg.style.zIndex = '2';
    dirtSvg.innerHTML = dirtMarks.map((m) => m.svg).join('');
    stage.appendChild(dirtSvg);

    // 3. 家具レイヤー（個別に z-index を割り当てて物と前後関係を正確に合成）
    // スロット s (0..m) の物は (s * 10000 + 10 .. + 9990)、家具 k は (k + 1) * 10000
    sortedFurniture.forEach((furn, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'okt-furn';
      wrap.dataset.furnId = furn.id;
      wrap.style.zIndex = String((idx + 1) * 10000);
      wrap.innerHTML = `<svg viewBox="0 0 ${SCENE_W} ${SCENE_H}">${furnMarkup(furn)}</svg>`;
      stage.appendChild(wrap);
    });

    // 4. キラキラ（最前面）
    const sparkleSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sparkleSvg.setAttribute('class', 'okt-sparkles');
    sparkleSvg.setAttribute('viewBox', `0 0 ${SCENE_W} ${SCENE_H}`);
    sparkleSvg.style.zIndex = String((sortedFurniture.length + 2) * 10000);
    sparkleSvg.style.opacity = '0';
    sparkleSvg.innerHTML = buildSparklesSvg();
    stage.appendChild(sparkleSvg);

    // 5. 汚れ時の薄暗いもやオーバーレイ
    const hazeEl = document.createElement('div');
    hazeEl.className = 'okt-haze';
    hazeEl.style.opacity = '0';
    viewport.appendChild(hazeEl);

    container.appendChild(viewport);

    // =======================================================================
    // アイテム管理
    // =======================================================================
    const itemMap = new Map(); // id -> { data, el, bounceEl, rotEl, svgStr }
    let cleanProgress = 1;

    function renderOrder(item) {
      return computeItemSlot(item, sortedFurniture) * 100000 + (item.z != null ? item.z : 0);
    }

    function itemFootprint(item) {
      const h = item.h != null ? item.h : 0;
      const p = worldToScene(item.gx, item.gy, h);
      const px = (item.size != null ? item.size : 1) * ITEM_BASE_PX;
      return {
        cx: p.sx,
        cy: p.sy - px * 0.18,
        r: px * 0.44,
      };
    }

    function setItems(items) {
      const list = Array.isArray(items) ? items : [];
      const incomingIds = new Set();

      // 呼び出し側 z 昇順の順位を計算（物どうしは z 順を維持）
      const zOrdered = list
        .map((it, idx) => ({ it, idx, z: it.z != null ? it.z : idx }))
        .sort((a, b) => (a.z !== b.z ? a.z - b.z : a.idx - b.idx));
      const rankMap = new Map();
      zOrdered.forEach((entry, rank) => rankMap.set(entry.it.id, rank + 1));

      for (const item of list) {
        incomingIds.add(item.id);
        let rec = itemMap.get(item.id);
        if (!rec) {
          const el = document.createElement('div');
          el.className = 'okt-item';
          el.dataset.itemId = String(item.id);

          const shadow = document.createElement('div');
          shadow.className = 'okt-item-shadow';
          el.appendChild(shadow);

          const bounceEl = document.createElement('div');
          bounceEl.className = 'okt-item-bounce';

          const rotEl = document.createElement('div');
          rotEl.className = 'okt-item-rot';
          bounceEl.appendChild(rotEl);
          el.appendChild(bounceEl);

          stage.appendChild(el);
          rec = { data: item, el, bounceEl, rotEl, svgStr: '' };
          itemMap.set(item.id, rec);
        }

        rec.data = item;
        const fp = itemFootprint(item);
        const px = (item.size != null ? item.size : 1) * ITEM_BASE_PX;
        const rot = item.rot || 0;
        const slot = computeItemSlot(item, sortedFurniture);
        const zRank = rankMap.get(item.id) || 1;

        rec.el.style.left = `${fp.cx.toFixed(1)}px`;
        rec.el.style.top = `${fp.cy.toFixed(1)}px`;
        rec.el.style.width = `${px.toFixed(1)}px`;
        rec.el.style.height = `${px.toFixed(1)}px`;
        rec.el.style.zIndex = String(slot * 10000 + Math.min(zRank, 9990));
        rec.rotEl.style.transform = rot ? `rotate(${rot}deg)` : '';

        if (rec.svgStr !== item.svg) {
          rec.svgStr = item.svg || '';
          rec.rotEl.innerHTML = rec.svgStr;
          const imEl = rec.rotEl.querySelector('image');
          if (imEl) preloadAlpha(imEl.getAttribute('href') || imEl.getAttribute('xlink:href'));
        }
      }

      // 渡されなかった既存アイテムを削除
      for (const [id, rec] of itemMap.entries()) {
        if (!incomingIds.has(id)) {
          rec.el.remove();
          itemMap.delete(id);
        }
      }
    }

    function itemRect(id) {
      const rec = itemMap.get(id);
      if (!rec) return new DOMRect(0, 0, 0, 0);
      return rec.el.getBoundingClientRect();
    }

    function removeItem(id) {
      const rec = itemMap.get(id);
      if (!rec) return new DOMRect(0, 0, 0, 0);
      const rect = rec.el.getBoundingClientRect();
      rec.el.remove();
      itemMap.delete(id);
      return rect;
    }

    // 取れない物をタップしたとき：上にかぶっている物を光らせて揺らす
    function highlight(id, ms) {
      const rec = itemMap.get(id);
      if (!rec) return;
      rec.bounceEl.classList.remove('okt-glow'); void rec.bounceEl.offsetWidth;
      rec.bounceEl.classList.add('okt-glow');
      clearTimeout(rec.glowT); rec.glowT = setTimeout(() => rec.bounceEl.classList.remove('okt-glow'), ms || 600);
    }
    function bounce(id) {
      const rec = itemMap.get(id);
      if (!rec) return;
      rec.bounceEl.classList.remove('okt-bouncing');
      // リフローを起こしてアニメーションを再トリガー
      void rec.bounceEl.offsetWidth;
      rec.bounceEl.classList.add('okt-bouncing');
    }

    // =======================================================================
    // 汚れ＆明るさの更新
    // =======================================================================
    function setCleanProgress(p) {
      cleanProgress = clamp(Number(p) || 0, 0, 1);
      const dirtRatio = 1 - cleanProgress;

      // 各汚れパーツを閾値に応じて段階的に消す
      const els = dirtSvg.querySelectorAll('.okt-dirt-item');
      for (let i = 0; i < els.length; i++) {
        const th = parseFloat(els[i].getAttribute('data-th')) || 0.5;
        // cleanProgress が 0→th に近づくにつれ滑らかに透明化
        const local = clamp((th - cleanProgress) / Math.max(0.28, th * 0.55), 0, 1);
        els[i].style.opacity = (0.35 * local * Math.min(1, dirtRatio * 1.4)).toFixed(3);
      }

      // 全体の明るさともや（iOS Safari の 60fps 維持のため stage 全体の filter は使わず軽量な haze で表現）
      hazeEl.style.opacity = (dirtRatio * 0.16).toFixed(3);
      sparkleSvg.style.opacity = cleanProgress > 0.82 ? ((cleanProgress - 0.82) / 0.18).toFixed(3) : '0';
    }

    // =======================================================================
    // 配置候補スポット生成 (getSpots)
    // =======================================================================
    function isInsideAnyFurniture(gx, gy, pad) {
      for (const f of sortedFurniture) {
        if (gx >= f.x0 - pad && gx <= f.x1 + pad && gy >= f.y0 - pad && gy <= f.y1 + pad) {
          return true;
        }
      }
      return false;
    }

    function getSpots(count, seed) {
      const target = Math.max(1, Number(count) || 1);
      const rng = createRng(seed);
      const floorCandidates = [];
      const surfaceCandidates = [];

      // 1. 床の候補点を格子+ジッターで生成（1位準拠の高密度配置）
      const floorStep = isFullBleed ? 0.38 : 0.42;
      const wallMargin = 0.48;
      const furnMargin = 0.22;
      const maxGrid = isFullBleed ? 14.5 : (GRID_SIZE - wallMargin);
      for (let gx = wallMargin; gx <= maxGrid; gx += floorStep) {
        for (let gy = wallMargin; gy <= maxGrid; gy += floorStep) {
          const jx = clamp(gx + (rng() - 0.5) * 0.30, wallMargin, maxGrid);
          const jy = clamp(gy + (rng() - 0.5) * 0.30, wallMargin, maxGrid);
          if (roomDef.isFloorBlocked && roomDef.isFloorBlocked(jx, jy)) continue;
          if (isInsideAnyFurniture(jx, jy, furnMargin)) continue;
          const h = roomDef.floorHeight ? roomDef.floorHeight(jx, jy) : 0;
          if (isFullBleed) {
            const p = worldToScene(jx, jy, h);
            if (p.sx < 164 || p.sx > 986 || p.sy < 330 || p.sy > 842) continue;
          }
          floorCandidates.push({ gx: +jx.toFixed(3), gy: +jy.toFixed(3), h, surface: 'floor' });
        }
      }

      // 2. 家具の上面候補点を生成
      for (const f of sortedFurniture) {
        if (!f.surfaces) continue;
        for (const sf of f.surfaces) {
          const m = sf.margin != null ? sf.margin : 0.22;
          const xMin = sf.x0 + m;
          const xMax = sf.x1 - m;
          const yMin = sf.y0 + m;
          const yMax = sf.y1 - m;
          if (xMax < xMin || yMax < yMin) {
            surfaceCandidates.push({
              gx: +((sf.x0 + sf.x1) / 2).toFixed(3),
              gy: +((sf.y0 + sf.y1) / 2).toFixed(3),
              h: sf.h,
              surface: sf.name,
            });
            continue;
          }
          const step = 0.36;
          const cols = Math.max(1, Math.round((xMax - xMin) / step) + 1);
          const rows = Math.max(1, Math.round((yMax - yMin) / step) + 1);
          for (let ci = 0; ci < cols; ci++) {
            for (let ri = 0; ri < rows; ri++) {
              const tx = cols === 1 ? 0.5 : ci / (cols - 1);
              const ty = rows === 1 ? 0.5 : ri / (rows - 1);
              const gx = clamp(xMin + (xMax - xMin) * tx + (rng() - 0.5) * 0.18, xMin, xMax);
              const gy = clamp(yMin + (yMax - yMin) * ty + (rng() - 0.5) * 0.18, yMin, yMax);
              if (isFullBleed) {
                const p = worldToScene(gx, gy, sf.h);
                if (p.sx < 168 || p.sx > 982 || p.sy < 326 || p.sy > 812) continue;
              }
              surfaceCandidates.push({
                gx: +gx.toFixed(3),
                gy: +gy.toFixed(3),
                h: sf.h,
                surface: sf.name,
              });
            }
          }
        }
      }

      // シャッフル
      function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
        }
      }
      shuffle(floorCandidates);
      shuffle(surfaceCandidates);

      // 部屋全体に均等に散らばるように最遠点寄りの選択（家具上面と床をバランス良く高密度に混ぜる）
      const selected = [];
      const surfaceQuota = Math.min(surfaceCandidates.length, Math.max(4, Math.round(target * (isFullBleed ? 0.30 : 0.36))));

      function pickSpread(pool, need) {
        const picked = [];
        const used = new Uint8Array(pool.length);
        for (let k = 0; k < need && picked.length < pool.length; k++) {
          let bestIdx = -1;
          let bestMinDist = -1;
          const sampleSize = Math.min(pool.length, 28);
          for (let s = 0; s < sampleSize; s++) {
            const idx = Math.floor(rng() * pool.length);
            if (used[idx]) continue;
            const cand = pool[idx];
            let minDist = Infinity;
            for (const ex of selected) {
              const d = Math.hypot(cand.gx - ex.gx, cand.gy - ex.gy);
              if (d < minDist) minDist = d;
            }
            if (minDist > bestMinDist) {
              bestMinDist = minDist;
              bestIdx = idx;
            }
          }
          if (bestIdx === -1) {
            for (let i = 0; i < pool.length; i++) {
              if (!used[i]) { bestIdx = i; break; }
            }
          }
          if (bestIdx !== -1) {
            used[bestIdx] = 1;
            selected.push(pool[bestIdx]);
            picked.push(pool[bestIdx]);
          }
        }
      }

      pickSpread(surfaceCandidates, surfaceQuota);
      pickSpread(floorCandidates, target - selected.length);

      // 万が一 count に満たない場合は残りの候補から補填、さらに必要ならジッター追加
      if (selected.length < target) {
        const all = floorCandidates.concat(surfaceCandidates);
        let idx = 0;
        const maxC = isFullBleed ? 14.2 : 9.5;
        while (selected.length < target && all.length > 0) {
          const base = all[idx % all.length];
          selected.push({
            gx: +clamp(base.gx + (rng() - 0.5) * 0.3, 0.5, maxC).toFixed(3),
            gy: +clamp(base.gy + (rng() - 0.5) * 0.3, 0.5, maxC).toFixed(3),
            h: base.h,
            surface: base.surface,
          });
          idx++;
        }
      }

      shuffle(selected);
      return selected;
    }

    // =======================================================================
    // カメラ制御（ドラッグ・慣性・境界クランプ・ピンチ＆ホイールズーム）
    // =======================================================================
    const cam = { tx: 0, ty: 0, scale: 1 };
    let inertiaRaf = 0;
    let velX = 0;
    let velY = 0;
    let lastMoveTime = 0;

    function getViewportSize() {
      const rect = viewport.getBoundingClientRect();
      return { w: rect.width || container.clientWidth || 360, h: rect.height || container.clientHeight || 640 };
    }

    function applyCamera() {
      stage.style.transform = `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0) scale(${cam.scale.toFixed(4)})`;
    }

    // 部屋の輪郭(六角形)の内側に画面が収まるように tx/ty を寄せる
    // 左右パンに合わせて床の斜辺に沿うので、左端(ベンチ)・右端(下駄箱)まで余白ゼロで滑らかに見渡せる
    function clampToRoom(w, h) {
      const s = cam.scale;
      const W2 = (a, b, c) => { const p = worldToScene(a, b, c); return { x: p.sx, y: p.sy }; };
      const lc = W2(0, GRID_SIZE, 0), fc = W2(GRID_SIZE, GRID_SIZE, 0);
      const rc = W2(GRID_SIZE, 0, 0), tc = W2(0, 0, WALL_H);
      const slope = (fc.y - lc.y) / (fc.x - lc.x); // 0.5
      const W = w / s, H = h / s;
      const yTop = (x) => tc.y + Math.abs(x - tc.x) * slope;
      const yBot = (x) => fc.y - Math.abs(x - fc.x) * slope;
      let moved = { x: false, y: false };

      // 1. 左右の移動範囲: 左端(ベンチ)〜右端(下駄箱)まで余計な空き壁を出さずピタリと収める
      const minL = lc.x + 65;
      const maxL = rc.x - 42 - W;
      let L = -cam.tx / s;
      if (minL <= maxL) {
        const nL = clamp(L, minL, maxL);
        if (nL !== L) { cam.tx = -nL * s; L = nL; moved.x = true; }
      } else {
        const nL = (lc.x + rc.x - W) / 2;
        cam.tx = -nL * s; L = nL; moved.x = true;
      }

      // 2. 上下の移動範囲: 現在の左右位置 [L, L+W] における床の下限と壁の上限にピタリと合わせる
      //    下端は絶対に床の斜辺より下(部屋外の余白)へ出さない。上端はHUD裏(最大95px)まで壁の斜辺を許容
      const R = L + W;
      const bMax = Math.min(yBot(L), yBot(R)) - 4;
      const hudAllow = Math.min(95, (opts.topInset || 176) * 0.52) / s;
      const tMin = Math.max(yTop(L), yTop(R)) - hudAllow;

      let T = -cam.ty / s;
      const maxT = bMax - H;
      if (tMin <= maxT) {
        const nT = clamp(T, tMin, maxT);
        if (nT !== T) { cam.ty = -nT * s; moved.y = true; }
      } else {
        // 部屋の最も狭い両端では下端を床の辺にピタリと固定（下の余白ゼロ、上はHUD裏に壁）
        if (T !== maxT) { cam.ty = -maxT * s; moved.y = true; }
      }
      return moved;
    }

    // フルブリード部屋用の横パン専用クランプ（通常時は縦移動ゼロ・画面高さ100%フィット）
    const FB_MIN_X = 115;
    const FB_MAX_X = 1035;
    const FB_HUD_Y = 258;   // HUD直下に合わせるシーンY座標（窓・ドアがHUD下にすっきり収まる）
    const FB_BOT_Y = 872;   // 画面下端に合わせるシーンY座標（床を手前いっぱいまで表示）
    let fbLockedTy = 0;

    function getTopInsetPx() {
      if (typeof opts.getTopInset === 'function') {
        const v = Number(opts.getTopInset());
        if (v > 0) return v;
      }
      return opts.topInset || 176;
    }

    function computeFullBleedFit(w, h) {
      const ti = getTopInsetPx();
      const availH = Math.max(240, h - ti);
      const fitS = availH / (FB_BOT_Y - FB_HUD_Y);
      const coverS = Math.max(w / (FB_MAX_X - FB_MIN_X), h / SCENE_H, ti / FB_HUD_Y);
      const baseS = clamp(Math.max(fitS, coverS), 0.05, 20);
      const ty = clamp(ti - FB_HUD_Y * baseS, h - SCENE_H * baseS, 0);
      return { baseS, ty };
    }

    // アイテムが上下左右のカメラ表示枠（HUD下〜画面下端・左右端）に100%収まるか判定
    function isItemInSafeArea(item) {
      if (!isFullBleed) return true;
      const fp = itemFootprint(item);
      const px = (item.size != null ? item.size : 1) * ITEM_BASE_PX;
      const half = px * 0.50;
      return (
        fp.cx - half >= FB_MIN_X + 8 &&
        fp.cx + half <= FB_MAX_X - 8 &&
        fp.cy - half >= FB_HUD_Y + 8 &&
        fp.cy + half <= FB_BOT_Y - 10
      );
    }

    function isYLocked() {
      return isFullBleed && cam.scale <= (cam.minS || 0) + 0.002;
    }

    function clampFullBleed(w, h) {
      const s = cam.scale;
      const rw = (FB_MAX_X - FB_MIN_X) * s;
      let hitX = false;
      let hitY = false;
      if (rw <= w) {
        cam.tx = (w - (FB_MIN_X + FB_MAX_X) * s) / 2;
        hitX = true;
      } else {
        const loTx = w - FB_MAX_X * s;
        const hiTx = -FB_MIN_X * s;
        const nTx = clamp(cam.tx, loTx, hiTx);
        if (nTx !== cam.tx) { cam.tx = nTx; hitX = true; }
      }
      if (isYLocked()) {
        cam.ty = fbLockedTy;
        hitY = true;
      } else {
        const rh = SCENE_H * s;
        if (rh <= h) {
          cam.ty = (h - rh) / 2;
          hitY = true;
        } else {
          const loTy = h - rh;
          const hiTy = 0;
          const nTy = clamp(cam.ty, loTy, hiTy);
          if (nTy !== cam.ty) { cam.ty = nTy; hitY = true; }
        }
      }
      return { hitX, hitY };
    }

    function clampCamera() {
      const { w, h } = getViewportSize();
      if (isFullBleed) return clampFullBleed(w, h);
      const sw = SCENE_W * cam.scale;
      const sh = SCENE_H * cam.scale;
      let hitX = false;
      let hitY = false;

      if (sw <= w) {
        cam.tx = (w - sw) / 2;
        hitX = true;
      }
      if (sh <= h) {
        cam.ty = (h - sh) / 2;
        hitY = true;
      }
      if (sw > w && sh > h) {
        const r = clampToRoom(w, h);
        if (r.x) hitX = true;
        if (r.y) hitY = true;
      }
      return { hitX, hitY };
    }

    function centerCamera() {
      const { w, h } = getViewportSize();
      const ti = getTopInsetPx();
      if (isFullBleed) {
        const fit = computeFullBleedFit(w, h);
        cam.scale = fit.baseS;
        cam.minS = fit.baseS;
        cam.maxS = fit.baseS * (opts.maxZoomRatio || 1.75);
        fbLockedTy = fit.ty;
        cam.tx = (w - (FB_MIN_X + FB_MAX_X) * cam.scale) / 2;
        cam.ty = fbLockedTy;
        clampCamera();
        applyCamera();
        return;
      }
      // 画面幅だけでなく縦長スマホの高さ基準も満たす倍率で、左右両端まで部屋外余白ゼロにする
      const sByW = (w / SCENE_W) * (opts.initialZoom || 2.5);
      const sByH = (h / SCENE_H) * (opts.initialHeightZoom || 1.48);
      cam.scale = clamp(Math.max(sByW, sByH), 0.05, 20);
      cam.minS = cam.scale * (opts.minZoomRatio || 0.96);
      cam.maxS = cam.scale * (opts.maxZoomRatio || 1.85);
      cam.tx = (w - SCENE_W * cam.scale) / 2;
      cam.ty = ti + (h - ti - SCENE_H * cam.scale) * 0.55 + (opts.initialYOffset || 0);
      clampCamera();
      applyCamera();
    }

    function stopInertia() {
      if (inertiaRaf) {
        cancelAnimationFrame(inertiaRaf);
        inertiaRaf = 0;
      }
    }

    function startInertia() {
      stopInertia();
      let prev = performance.now();
      function step(now) {
        const dt = Math.min(48, now - prev);
        prev = now;
        const decay = Math.pow(0.92, dt / 16.67);
        velX *= decay;
        velY *= decay;
        cam.tx += velX * dt;
        cam.ty += velY * dt;
        const hit = clampCamera();
        if (hit.hitX) velX = 0;
        if (hit.hitY) velY = 0;
        applyCamera();

        if (Math.hypot(velX, velY) > 0.03) {
          inertiaRaf = requestAnimationFrame(step);
        } else {
          inertiaRaf = 0;
        }
      }
      inertiaRaf = requestAnimationFrame(step);
    }

    // 画面上のクライアント座標から最前面のアイテムIDを判定（絵の不透明ピクセル＝形そのもので厳密判定）
    const alphaCache = new Map();
    function preloadAlpha(href) {
      if (!href || alphaCache.has(href)) return;
      const c = { ready: false };
      alphaCache.set(href, c);
      const im = new Image();
      im.onload = () => {
        try {
          const cv = document.createElement('canvas');
          cv.width = im.naturalWidth; cv.height = im.naturalHeight;
          const cx = cv.getContext('2d', { willReadFrequently: true });
          cx.drawImage(im, 0, 0);
          c.data = cx.getImageData(0, 0, cv.width, cv.height).data;
          c.w = cv.width; c.h = cv.height; c.ready = true;
        } catch (_) { c.failed = true; }
      };
      im.onerror = () => { c.failed = true; };
      im.src = href;
    }
    function alphaAt(imgEl, clientX, clientY, padFrac) {
      const href = imgEl.getAttribute('href') || imgEl.getAttribute('xlink:href');
      if (!href) return 1;
      preloadAlpha(href);
      const c = alphaCache.get(href);
      if (!c || !c.ready) return 1;
      const m = imgEl.getScreenCTM();
      if (!m) return 0;
      const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
      const iw = +imgEl.getAttribute('width') || 100;
      const ih = +imgEl.getAttribute('height') || 100;
      const x = Math.floor((p.x / iw) * c.w);
      const y = Math.floor((p.y / ih) * c.h);
      const r = Math.max(1, Math.round(c.w * (padFrac || 0.006)));
      if (x < -r || y < -r || x >= c.w + r || y >= c.h + r) return 0;
      let best = 0;
      const sample = (xx, yy) => {
        if (xx >= 0 && yy >= 0 && xx < c.w && yy < c.h) {
          const a = c.data[(yy * c.w + xx) * 4 + 3];
          if (a > best) best = a;
        }
      };
      sample(x, y);
      // 輪郭に沿った8方向＋中間リングでチェック（形を崩さず指先クッションだけ付与）
      const r2 = Math.max(1, Math.round(r * 0.55));
      const d8 = [[-1,0],[1,0],[0,-1],[0,1],[-0.7,-0.7],[0.7,-0.7],[-0.7,0.7],[0.7,0.7]];
      for (let i = 0; i < d8.length; i++) {
        sample(Math.round(x + d8[i][0] * r2), Math.round(y + d8[i][1] * r2));
        if (best >= 90) return best / 255;
      }
      if (r > r2) {
        for (let i = 0; i < d8.length; i++) {
          sample(Math.round(x + d8[i][0] * r), Math.round(y + d8[i][1] * r));
          if (best >= 90) return best / 255;
        }
      }
      return best / 255;
    }
    function idOf(itemEl) {
      const idStr = itemEl.dataset.itemId;
      for (const [id, rec] of itemMap.entries()) {
        if (rec.el === itemEl || String(id) === idStr) return id;
      }
      return null;
    }
    // 2段階の輪郭ヒット判定：
    // 1) まず厳密な形の上を前面から探索（隣や後ろの物に誤爆しない）
    // 2) 当たらなければ輪郭の外側ほんの少し（画面約3px）だけ指先クッションで拾う（余白の誤タップはゼロ）
    function hitTestItem(clientX, clientY) {
      const els = document.elementsFromPoint(clientX, clientY);
      const seen = new Set();
      const cands = [];
      for (const el of els) {
        const itemEl = el.closest ? el.closest('.okt-item') : null;
        if (!itemEl || seen.has(itemEl) || !stage.contains(itemEl)) continue;
        seen.add(itemEl);
        cands.push(itemEl);
      }
      // Pass 1: 絵の不透明ピクセルそのもの（誤差ほぼゼロ）
      for (const itemEl of cands) {
        const img = itemEl.querySelector('image');
        if (!img || alphaAt(img, clientX, clientY, 0.008) >= 0.30) return idOf(itemEl);
      }
      // Pass 2: 輪郭ぎわの極小指先クッション（画像幅4% ≒ 画面約3px、形どおりの縁だけ）
      for (const itemEl of cands) {
        const img = itemEl.querySelector('image');
        if (img && alphaAt(img, clientX, clientY, 0.042) >= 0.30) return idOf(itemEl);
      }
      return null;
    }

    // ポインタ状態（マルチタッチ＆マウス統一）
    const activePointers = new Map(); // pointerId -> { x, y }
    let downX = 0;
    let downY = 0;
    let downTime = 0;
    let maxDist = 0;
    let pressedItemId = null;
    let longPressTimer = 0;
    let longPressFired = false;
    let wasPinching = false;
    let lastSingleX = 0;
    let lastSingleY = 0;
    let prevPinchDist = 0;
    let prevPinchMidX = 0;
    let prevPinchMidY = 0;

    function clearLongPress() {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = 0;
      }
    }

    function getPinchMetrics() {
      const pts = Array.from(activePointers.values());
      const a = pts[0];
      const b = pts[1];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    }

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stopInertia();
      try { viewport.setPointerCapture(e.pointerId); } catch (_) {}

      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        wasPinching = false;
        longPressFired = false;
        downX = lastSingleX = e.clientX;
        downY = lastSingleY = e.clientY;
        downTime = performance.now();
        lastMoveTime = downTime;
        maxDist = 0;
        velX = 0;
        velY = 0;

        pressedItemId = hitTestItem(e.clientX, e.clientY);
        clearLongPress();
        if (pressedItemId != null) {
          const targetId = pressedItemId;
          longPressTimer = setTimeout(() => {
            longPressTimer = 0;
            if (activePointers.size === 1 && maxDist < 10 && !wasPinching) {
              longPressFired = true;
              onLongPressItem(targetId);
            }
          }, 450);
        }
      } else if (activePointers.size === 2) {
        clearLongPress();
        pressedItemId = null;
        wasPinching = true;
        viewport.classList.remove('okt-dragging');
        const m = getPinchMetrics();
        prevPinchDist = m.dist;
        prevPinchMidX = m.midX;
        prevPinchMidY = m.midY;
      }
    }

    function onPointerMove(e) {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1 && !wasPinching) {
        const dx = e.clientX - lastSingleX;
        const dy = e.clientY - lastSingleY;
        lastSingleX = e.clientX;
        lastSingleY = e.clientY;

        const dFromDown = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dFromDown > maxDist) maxDist = dFromDown;

        if (maxDist >= 12) {
          clearLongPress();
          viewport.classList.add('okt-dragging');
        }

        if (maxDist >= 8) {
          const yLocked = isYLocked();
          cam.tx += dx;
          if (!yLocked) cam.ty += dy;
          clampCamera();
          applyCamera();

          const now = performance.now();
          const dt = Math.max(1, now - lastMoveTime);
          lastMoveTime = now;
          const instVx = dx / dt;
          const instVy = yLocked ? 0 : (dy / dt);
          velX = velX * 0.65 + instVx * 0.35;
          velY = yLocked ? 0 : (velY * 0.65 + instVy * 0.35);
        }
      } else if (activePointers.size === 2) {
        const m = getPinchMetrics();
        const rect = viewport.getBoundingClientRect();
        const prevLocalX = prevPinchMidX - rect.left;
        const prevLocalY = prevPinchMidY - rect.top;
        const curLocalX = m.midX - rect.left;
        const curLocalY = m.midY - rect.top;

        const newScale = clamp(cam.scale * (m.dist / prevPinchDist), cam.minS || MIN_SCALE, cam.maxS || MAX_SCALE);
        const ratio = newScale / cam.scale;
        cam.tx = curLocalX - (prevLocalX - cam.tx) * ratio;
        cam.ty = curLocalY - (prevLocalY - cam.ty) * ratio;
        cam.scale = newScale;

        clampCamera();
        applyCamera();

        prevPinchDist = m.dist;
        prevPinchMidX = m.midX;
        prevPinchMidY = m.midY;
      }
    }

    function onPointerUpOrCancel(e) {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}

      clearLongPress();
      viewport.classList.remove('okt-dragging');

      if (activePointers.size === 0) {
        const elapsed = performance.now() - downTime;
        const isTap = e.type === 'pointerup' && !wasPinching && !longPressFired && maxDist < 12 && elapsed < 420;

        if (isTap) {
          // 離した位置の厳密な形の上にある物だけ確定（触っている間は何も動かさず、離してから開始）
          const tapId = hitTestItem(e.clientX, e.clientY);
          pressedItemId = null;
          if (tapId != null) onTapItem(tapId);
        } else if (!wasPinching && maxDist >= 12) {
          // 離す直前に止まっていた場合は慣性なし
          if (performance.now() - lastMoveTime < 90 && Math.hypot(velX, velY) > 0.08) {
            startInertia();
          }
        }
        pressedItemId = null;
        wasPinching = false;
      } else if (activePointers.size === 1) {
        // 2本指から1本指に戻ったとき、ジャンプしないよう基準座標を更新
        const remain = Array.from(activePointers.values())[0];
        lastSingleX = remain.x;
        lastSingleY = remain.y;
      }
    }

    function onWheel(e) {
      e.preventDefault();
      stopInertia();
      const rect = viewport.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = Math.exp(-e.deltaY * 0.0015);
      const newScale = clamp(cam.scale * factor, cam.minS || MIN_SCALE, cam.maxS || MAX_SCALE);
      const ratio = newScale / cam.scale;

      cam.tx = mx - (mx - cam.tx) * ratio;
      cam.ty = my - (my - cam.ty) * ratio;
      cam.scale = newScale;
      clampCamera();
      applyCamera();
    }

    function onResize() {
      if (isFullBleed) {
        const { w, h } = getViewportSize();
        const prevMinS = cam.minS || cam.scale;
        const wasAtMin = cam.scale <= prevMinS + 0.002;
        const centerSceneX = (w / 2 - cam.tx) / cam.scale;
        const fit = computeFullBleedFit(w, h);
        cam.minS = fit.baseS;
        cam.maxS = fit.baseS * (opts.maxZoomRatio || 1.75);
        fbLockedTy = fit.ty;
        if (wasAtMin || cam.scale < cam.minS) {
          cam.scale = cam.minS;
          cam.ty = fbLockedTy;
        }
        cam.tx = w / 2 - centerSceneX * cam.scale;
      }
      clampCamera();
      applyCamera();
    }

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', onPointerUpOrCancel);
    viewport.addEventListener('pointercancel', onPointerUpOrCancel);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    global.addEventListener('resize', onResize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(viewport);
    }

    // 初期状態
    centerCamera();
    setCleanProgress(1);

    // =======================================================================
    // Canvas 出力（ビフォーアフター用）
    // =======================================================================
    function loadImg(src) { return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
    async function renderToCanvasArt(ctx, x, y, w, h, rOpts) {
      const items = Array.isArray(rOpts.items) ? rOpts.items : [];
      const withDirt = Boolean(rOpts.withDirt);
      const scale = Math.min(w / SCENE_W, h / SCENE_H), dx = x + (w - SCENE_W * scale) / 2, dy = y + (h - SCENE_H * scale) / 2;
      const zOrdered = items.map((it, idx) => ({ it, idx, z: it.z != null ? it.z : idx })).sort((a, b) => (a.z !== b.z ? a.z - b.z : a.idx - b.idx));
      const slots = Array.from({ length: sortedFurniture.length + 1 }, () => []);
      for (const e of zOrdered) slots[computeItemSlot(e.it, sortedFurniture)].push(e.it);
      const bg = await loadImg(artUrl('bg'));
      const furnImgs = await Promise.all(sortedFurniture.map((f) => art.layers.has(f.id) ? loadImg(artUrl(f.id)) : null));
      const itemSrc = (svg) => { const m = /href="([^"]+)"/.exec(svg || ''); return m ? m[1] : null; };
      const itemImgs = new Map();
      await Promise.all(items.map(async (it) => { const src = itemSrc(it.svg); if (src) itemImgs.set(it.id, await loadImg(src)); }));
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.fillStyle = '#f5ecde'; ctx.fillRect(x, y, w, h);
      ctx.translate(dx, dy); ctx.scale(scale, scale);
      if (bg) ctx.drawImage(bg, 0, 0, SCENE_W, SCENE_H);
      if (withDirt) { const d = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${SCENE_W}" height="${SCENE_H}">${dirtMarks.map((m) => m.svg).join('')}</svg>`)); if (d) ctx.drawImage(d, 0, 0); }
      for (let si = 0; si <= sortedFurniture.length; si++) {
        for (const it of slots[si]) {
          const im = itemImgs.get(it.id); if (!im) continue;
          const fp = itemFootprint(it), px = (it.size != null ? it.size : 1) * ITEM_BASE_PX;
          ctx.save(); ctx.translate(fp.cx, fp.cy); ctx.rotate((it.rot || 0) * Math.PI / 180);
          if (/scale\(-1,1\)/.test(it.svg)) ctx.scale(-1, 1);
          ctx.shadowColor = 'rgba(74,46,30,0.28)'; ctx.shadowBlur = 3; ctx.shadowOffsetX = 1.5; ctx.shadowOffsetY = 3.5;
          ctx.drawImage(im, -px / 2, -px / 2, px, px); ctx.restore();
        }
        if (si < sortedFurniture.length && furnImgs[si]) ctx.drawImage(furnImgs[si], 0, 0, SCENE_W, SCENE_H);
      }
      if (withDirt) { ctx.fillStyle = 'rgba(92,73,56,0.14)'; ctx.fillRect(0, 0, SCENE_W, SCENE_H); }
      ctx.restore();
    }
    function renderToCanvas(ctx, x, y, w, h, renderOpts) {
      if (art) return renderToCanvasArt(ctx, x, y, w, h, renderOpts || {});
      const rOpts = renderOpts || {};
      const items = Array.isArray(rOpts.items) ? rOpts.items : [];
      const withDirt = Boolean(rOpts.withDirt);

      // 家具と物を DOM と同一ルールで Z ソートして1枚の SVG にまとめる
      const zOrdered = items
        .map((it, idx) => ({ it, idx, z: it.z != null ? it.z : idx }))
        .sort((a, b) => (a.z !== b.z ? a.z - b.z : a.idx - b.idx));

      const slots = Array.from({ length: sortedFurniture.length + 1 }, () => []);
      for (const entry of zOrdered) {
        const s = computeItemSlot(entry.it, sortedFurniture);
        slots[s].push(entry.it);
      }

      function renderItemMarkup(item) {
        const fp = itemFootprint(item);
        const px = (item.size != null ? item.size : 1) * ITEM_BASE_PX;
        const rot = item.rot || 0;
        const shadowY = fp.cy + px * 0.33;
        const shadow = `<ellipse cx="${fp.cx.toFixed(1)}" cy="${shadowY.toFixed(1)}" rx="${(px * 0.33).toFixed(1)}" ry="${(px * 0.11).toFixed(1)}" fill="rgba(74,58,44,0.2)"/>`;
        const nested = wrapItemSvgForCanvas(item.svg, px);
        return (
          shadow +
          `<g transform="translate(${fp.cx.toFixed(1)},${fp.cy.toFixed(1)}) rotate(${rot})">${nested}</g>`
        );
      }

      let body = `<rect width="${SCENE_W}" height="${SCENE_H}" fill="#f5ecde"/>`;
      body += bgMarkup;
      if (withDirt) {
        body += dirtMarks.map((m) => m.svg).join('');
      }
      for (let s = 0; s <= sortedFurniture.length; s++) {
        for (const it of slots[s]) {
          body += renderItemMarkup(it);
        }
        if (s < sortedFurniture.length) {
          body += sortedFurniture[s].render();
        }
      }
      if (withDirt) {
        body += `<rect width="${SCENE_W}" height="${SCENE_H}" fill="#5c4938" opacity="0.14"/>`;
      } else {
        body += buildSparklesSvg();
      }

      const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SCENE_W}" height="${SCENE_H}" viewBox="0 0 ${SCENE_W} ${SCENE_H}">${body}</svg>`;
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fullSvg);

      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, h);
          ctx.clip();
          ctx.fillStyle = '#f5ecde';
          ctx.fillRect(x, y, w, h);

          // アスペクト比を維持して矩形内にフィット描画
          const scale = Math.min(w / SCENE_W, h / SCENE_H);
          const dw = SCENE_W * scale;
          const dh = SCENE_H * scale;
          const dx = x + (w - dw) / 2;
          const dy = y + (h - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
          ctx.restore();
          resolve();
        };
        img.onerror = (err) => reject(err);
        img.src = url;
      });
    }

    // =======================================================================
    // 破棄
    // =======================================================================
    function destroy() {
      stopInertia();
      clearLongPress();
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerup', onPointerUpOrCancel);
      viewport.removeEventListener('pointercancel', onPointerUpOrCancel);
      viewport.removeEventListener('wheel', onWheel);
      global.removeEventListener('resize', onResize);
      if (resizeObserver) resizeObserver.disconnect();
      itemMap.clear();
      viewport.remove();
    }

    return {
      getSpots,
      setItems,
      removeItem,
      itemRect,
      itemFootprint,
      renderOrder,
      isItemInSafeArea,
      setCleanProgress,
      bounce,
      highlight,
      panTo(dx, dy) { cam.tx += dx; if (!isYLocked()) cam.ty += dy; clampCamera(); applyCamera(); },
      relayout: onResize,
      hitTestAt: hitTestItem,
      getCamera() { return { tx: cam.tx, ty: cam.ty, scale: cam.scale }; },
      renderToCanvas,
      destroy,
    };
  }

  global.OktScene = { create };
})(window);
