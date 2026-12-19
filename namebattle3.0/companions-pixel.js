// BATTLE OF NAMES — 乱入・召喚キャラクター用 高密度ドット絵＆アニメーション生成 (v2)
// 現行の戦士ドット絵（Uo）と同じ仮想ドット密度（48×48・2pxドット）・自動濃紺アウトライン(#171528)に加え、
// 4〜5階調の立体陰影・インライン境界線・金属光沢・装飾ディテールを1ドット単位で描き込む。
(() => {
  "use strict";

  const GRID = 48;
  const SCALE = 2; // 出力キャンバス 96×96（1仮想ドット = 2×2px）
  const OUTLINE = "#171528";

  // 48×48 ピクセルアート描画コンテキスト（陰影・立体パーツ・インライン対応）
  function makeCanvas() {
    const map = new Map();
    const glow = new Map();

    const key = (x, y) => `${x},${y}`;
    const inb = (x, y) => x >= 1 && x < GRID - 1 && y >= 1 && y < GRID - 1;

    const px = (x, y, c) => {
      x = Math.round(x);
      y = Math.round(y);
      if (c && inb(x, y)) map.set(key(x, y), c);
    };
    const gl = (x, y, c) => {
      x = Math.round(x);
      y = Math.round(y);
      if (c && x >= 0 && x < GRID && y >= 0 && y < GRID) glow.set(key(x, y), c);
    };
    const rect = (x, y, w, h, c) => {
      const x0 = Math.round(x), y0 = Math.round(y);
      for (let j = 0; j < Math.round(h); j++) {
        for (let i = 0; i < Math.round(w); i++) px(x0 + i, y0 + j, c);
      }
    };
    // 立体シェーディング付き楕円（左上光源で5段階の丸み陰影を自動付与）
    const shadeEll = (cx, cy, rx, ry, pal, border = null) => {
      const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
      const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
      const irx = Math.max(0.6, rx), iry = Math.max(0.6, ry);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const nx = (x - cx) / irx, ny = (y - cy) / iry;
          const d2 = nx * nx + ny * ny;
          if (d2 <= 1.03) {
            if (border && d2 > 0.72 && (nx > 0.25 || ny > 0.35)) {
              px(x, y, border);
              continue;
            }
            // 左上光源 (-0.55, -0.65)
            const lit = -nx * 0.52 - ny * 0.68 + (1 - Math.sqrt(Math.min(1, d2))) * 0.45;
            const dither = ((x + y) & 1) * 0.08 - 0.04;
            const v = lit + dither;
            const col = v > 0.76 ? (pal.w || pal.l)
              : v > 0.36 ? pal.l
              : v > -0.10 ? pal.m
              : v > -0.48 ? pal.d
              : (pal.dd || pal.d);
            px(x, y, col);
          }
        }
      }
    };
    // 立体装甲プレート（上部ハイライト・下部暗影・枠インライン・市松ディザ）
    const armorBox = (x, y, w, h, pal, inline = OUTLINE) => {
      const x0 = Math.round(x), y0 = Math.round(y), rw = Math.round(w), rh = Math.round(h);
      for (let j = 0; j < rh; j++) {
        for (let i = 0; i < rw; i++) {
          let c = pal.m;
          if (inline && (i === 0 || j === 0 || i === rw - 1 || j === rh - 1)) {
            c = (i === rw - 1 || j === rh - 1) ? inline : (pal.dd || pal.d);
          } else if (j === 1 && i < rw - 1) {
            c = i < Math.ceil(rw * 0.55) ? (pal.w || pal.l) : pal.l;
          } else if (i === 1 && j < rh - 2) {
            c = pal.l;
          } else if (j >= rh - 2 || i >= rw - 2) {
            c = pal.d;
          } else if (j === rh - 3 && ((i + j) & 1)) {
            c = pal.d;
          } else if (j === 2 && ((i + j) & 1) === 0) {
            c = pal.l;
          }
          px(x0 + i, y0 + j, c);
        }
      }
    };
    // 球体関節・宝石（暗影→ベース→明→左上白点）
    const joint = (cx, cy, r = 1.6, pal = GOLD) => {
      shadeEll(cx, cy, r, r, pal, OUTLINE);
      px(Math.round(cx - r * 0.35), Math.round(cy - r * 0.35), pal.w || "#ffffff");
    };
    const ell = (cx, cy, rx, ry, c) => {
      const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
      const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
      const irx = Math.max(0.5, rx), iry = Math.max(0.5, ry);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = (x - cx) / irx, dy = (y - cy) / iry;
          if (dx * dx + dy * dy <= 1.02) px(x, y, c);
        }
      }
    };
    const line = (x0, y0, x1, y1, c, thick = 1) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(y0 + (y1 - y0) * t);
        if (thick <= 1) {
          px(x, y, c);
        } else {
          const r = Math.floor(thick / 2);
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dy * dy <= (thick * 0.56) ** 2) px(x + dx, y + dy, c);
            }
          }
        }
      }
    };
    // 立体的な太線（下側に影色、上側に明色）
    const limb = (x0, y0, x1, y1, pal, thick = 3) => {
      line(x0, y0 + 1, x1, y1 + 1, pal.dd || pal.d, thick);
      line(x0, y0, x1, y1, pal.m, thick);
      line(x0, y0 - 0.5, x1, y1 - 0.5, pal.l, Math.max(1, thick - 2));
    };
    const poly = (pts, c) => {
      if (pts.length < 3) return;
      let minX = GRID, maxX = 0, minY = GRID, maxY = 0;
      for (const [x, y] of pts) {
        if (x < minX) minX = Math.floor(x);
        if (x > maxX) maxX = Math.ceil(x);
        if (y < minY) minY = Math.floor(y);
        if (y > maxY) maxY = Math.ceil(y);
      }
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            const intersect = ((yi > y) !== (yj > y)) &&
              (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi);
            if (intersect) inside = !inside;
          }
          if (inside) px(x, y, c);
        }
      }
    };
    // 立体グラデーション付きポリゴン（上明るく下暗く＋ディザ）
    const shadePoly = (pts, pal) => {
      if (pts.length < 3) return;
      let minX = GRID, maxX = 0, minY = GRID, maxY = 0;
      for (const [x, y] of pts) {
        if (x < minX) minX = Math.floor(x);
        if (x > maxX) maxX = Math.ceil(x);
        if (y < minY) minY = Math.floor(y);
        if (y > maxY) maxY = Math.ceil(y);
      }
      const h = Math.max(1, maxY - minY);
      const w = Math.max(1, maxX - minX);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            const intersect = ((yi > y) !== (yj > y)) &&
              (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi);
            if (intersect) inside = !inside;
          }
          if (inside) {
            const t = ((y - minY) / h) * 0.72 + ((x - minX) / w) * 0.28 + (((x + y) & 1) ? 0.06 : -0.06);
            const c = t < 0.22 ? pal.l : t < 0.56 ? pal.m : t < 0.84 ? pal.d : (pal.dd || pal.d);
            px(x, y, c);
          }
        }
      }
    };
    const stamp = (ox, oy, rows, pal) => {
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch !== "." && ch !== " " && pal[ch]) px(ox + c, oy + r, pal[ch]);
        }
      }
    };
    const spark = (cx, cy, c, big = false) => {
      gl(cx, cy, "#ffffff");
      gl(cx - 1, cy, c); gl(cx + 1, cy, c);
      gl(cx, cy - 1, c); gl(cx, cy + 1, c);
      if (big) {
        gl(cx - 2, cy, c); gl(cx + 2, cy, c);
        gl(cx, cy - 2, c); gl(cx, cy + 2, c);
      }
    };

    const render = (shadowCfg = { cx: 24, rx: 14, ry: 2 }) => {
      const cvs = document.createElement("canvas");
      cvs.width = GRID * SCALE;
      cvs.height = GRID * SCALE;
      const ctx = cvs.getContext("2d");

      if (shadowCfg) {
        ctx.fillStyle = "rgba(5,10,25,.48)";
        const sx = (shadowCfg.cx - shadowCfg.rx) * SCALE;
        const sy = (GRID - 3) * SCALE;
        ctx.fillRect(sx, sy, shadowCfg.rx * 2 * SCALE, shadowCfg.ry * SCALE);
        ctx.fillRect(sx + 4, sy + shadowCfg.ry * SCALE, Math.max(0, (shadowCfg.rx * 2 - 4) * SCALE), SCALE);
      }

      const out = new Map(map);
      for (const k of map.keys()) {
        const [x, y] = k.split(",").map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nk = `${x + dx},${y + dy}`;
          if (!map.has(nk)) out.set(nk, OUTLINE);
        }
      }
      for (const [k, c] of out) {
        const [x, y] = k.split(",").map(Number);
        ctx.fillStyle = c;
        ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
      }
      for (const [k, c] of glow) {
        const [x, y] = k.split(",").map(Number);
        ctx.fillStyle = c;
        ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
      }
      return cvs;
    };

    return { px, gl, rect, ell, shadeEll, armorBox, joint, line, limb, poly, shadePoly, stamp, spark, render };
  }

  // 共通5階調パレット（現行キャラ _a と完全に調和するSFC/GBA色設計）
  const GOLD   = { dd: "#6b3318", d: "#b35e30", m: "#f5b94b", l: "#fff294", w: "#fffef0" };
  const SILVER = { dd: "#343052", d: "#59547c", m: "#999abd", l: "#d4d8ec", w: "#ffffff" };
  const CRIMSON= { dd: "#4f0e22", d: "#8c1836", m: "#d92b4b", l: "#ff728a", w: "#ffd6de" };
  const COBALT = { dd: "#132259", d: "#1f4399", m: "#3a78e6", l: "#84c5ff", w: "#e6f5ff" };
  const VIOLET = { dd: "#231045", d: "#461e7a", m: "#7f3bcc", l: "#c285ff", w: "#f2dbff" };
  const EMERALD= { dd: "#0d3d2f", d: "#197553", m: "#2ec280", l: "#82f5b8", w: "#e2fff0" };
  const IVORY  = { dd: "#696787", d: "#9d9db8", m: "#d8dcf0", l: "#fff8eb", w: "#ffffff" };
  const MASK   = { dd: "#6e6c8a", d: "#a8adc7", m: "#e2e7f7", l: "#ffffff", w: "#ffffff" };

  // =========================================================================
  // 1. skeleton — 骨盾の衛兵（王冠・紫マント・星紋大盾）
  // =========================================================================
  function drawSkeleton(pose) {
    const g = makeCanvas();
    const bob = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const sway = pose === "idle1" ? -1 : atk ? -2 : 0;

    // 紫マント（ひだの陰影＋金刺繍縁）
    g.shadePoly([[16, 15 + bob], [6 + sway, 26 + bob], [4 + sway, 40], [20, 42], [25, 35], [24, 16 + bob]], VIOLET);
    g.line(12 + sway, 21 + bob, 9 + sway, 38, VIOLET.dd, 1);
    g.line(15 + sway, 22 + bob, 14 + sway, 39, VIOLET.l, 1);
    g.line(6 + sway, 39, 19, 41, GOLD.m, 1);
    g.px(8 + sway, 39, GOLD.l); g.px(14 + sway, 40, GOLD.l);

    // 脚（骨＋金膝当て＋銀甲冑ブーツ）
    g.limb(18, 30, 15 - grd, 40, SILVER, 2);
    g.limb(23, 30, 27 + atk, 40, SILVER, 2);
    g.armorBox(12 - grd, 39, 6, 5, SILVER);
    g.armorBox(25 + atk, 39, 6, 5, SILVER);
    g.joint(16, 34, 1.6, GOLD);
    g.joint(25 + atk, 34, 1.6, GOLD);

    // 胴体（暗胴＋立体の肋骨＋金ベルト＆宝石）
    g.rect(17, 18 + bob, 9, 12, "#1f1936");
    for (let i = 0; i < 3; i++) {
      g.line(18, 20 + bob + i * 3, 25, 20 + bob + i * 3, SILVER.m, 1);
      g.line(19, 20 + bob + i * 3, 23, 20 + bob + i * 3, SILVER.w, 1);
      g.px(21, 21 + bob + i * 3, SILVER.d);
    }
    g.armorBox(16, 28 + bob, 11, 4, GOLD);
    g.px(21, 30 + bob, "#64ffec"); g.px(21, 29 + bob, "#ffffff");

    // 豪華な紫＆金の肩当て
    g.shadeEll(16, 18 + bob, 4.8, 3.6, VIOLET, OUTLINE);
    g.line(13, 19 + bob, 19, 19 + bob, GOLD.m, 1);
    g.px(15, 16 + bob, GOLD.l);

    // 頭蓋骨（陰影＆歯＆青い魂眼）
    const hy = 9 + bob + grd;
    g.shadeEll(22 + atk, hy + 4, 4.4, 4.2, IVORY, OUTLINE);
    g.rect(19 + atk, hy + 7, 6, 2, SILVER.m);
    g.px(20 + atk, hy + 8, OUTLINE); g.px(22 + atk, hy + 8, OUTLINE); g.px(24 + atk, hy + 8, OUTLINE);
    g.rect(20 + atk, hy + 3, 2, 2, OUTLINE); g.rect(24 + atk, hy + 3, 2, 2, OUTLINE);
    g.px(21 + atk, hy + 4, "#64ffec"); g.px(25 + atk, hy + 4, "#64ffec");
    if (atk || pose === "idle1") {
      g.gl(21 + atk, hy + 3, "#c4fff8");
      g.gl(25 + atk, hy + 3, "#c4fff8");
    }
    // 金王冠（宝石付き）
    g.stamp(18 + atk, hy - 4, [
      "l..w..l",
      "m.mlm.m",
      "mlrmrlm",
      "ddlmldd"
    ], { d: GOLD.d, m: GOLD.m, l: GOLD.l, w: GOLD.w, r: "#ff4f79" });

    // 緑＆金の星紋大盾（立体枠＋中央の稜線陰影）
    const sx = grd ? 25 : atk ? 31 : 28;
    const sy = grd ? 15 : 17 + bob;
    g.shadePoly([[sx, sy], [sx + 11, sy - 2], [sx + 12, sy + 13], [sx + 6, sy + 21], [sx - 1, sy + 13]], GOLD);
    g.shadePoly([[sx + 1, sy + 1], [sx + 10, sy], [sx + 10, sy + 12], [sx + 6, sy + 19], [sx + 1, sy + 12]], EMERALD);
    // 盾の左右明暗分け
    g.line(sx + 6, sy + 1, sx + 6, sy + 18, EMERALD.d, 1);
    g.line(sx + 2, sy + 3, sx + 2, sy + 11, EMERALD.l, 1);
    // 星紋
    g.line(sx + 6, sy + 4, sx + 6, sy + 14, GOLD.l, 1);
    g.line(sx + 3, sy + 9, sx + 9, sy + 9, GOLD.l, 1);
    g.px(sx + 6, sy + 9, "#ffffff");
    if (atk || grd || pose === "idle1") g.spark(sx + 6, sy + 9, GOLD.l, !!atk);

    return g.render({ cx: 23, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 2. wyrm — 星喰い竜（星座の翼・鱗陰影・星ブレス）
  // =========================================================================
  function drawWyrm(pose) {
    const g = makeCanvas();
    const bob = pose === "idle1" ? -2 : 0;
    const wingUp = pose === "idle1" ? -4 : pose === "attack" ? -5 : pose === "guard" ? 5 : 0;
    const atk = pose === "attack" ? 1 : 0;

    // 星座翼（多階調の夜空膜＋翼骨の立体）
    g.shadePoly([[20, 20 + bob], [10, 5 + wingUp], [2, 12 + wingUp], [6, 24 + bob], [18, 26 + bob]], VIOLET);
    g.line(20, 19 + bob, 10, 5 + wingUp, COBALT.l, 2);
    g.line(10, 5 + wingUp, 3, 12 + wingUp, COBALT.w, 1);
    g.line(14, 13 + Math.round(wingUp * 0.7), 6, 21 + bob, COBALT.d, 1);
    g.px(9, 13 + Math.round(wingUp / 2), "#ff94f0");
    g.px(12, 16 + Math.round(wingUp / 2), GOLD.l);
    g.px(7, 18 + Math.round(wingUp / 2), "#8ce0ff");
    g.px(13, 12 + Math.round(wingUp / 2), "#ffffff");
    if (pose === "idle1" || atk) g.spark(10, 13 + Math.round(wingUp / 2), GOLD.l, false);

    // うねる尾（背びれドット付き）
    const ty = pose === "idle1" ? 1 : -1;
    g.limb(18, 35, 11, 38 + ty, COBALT, 3);
    g.limb(11, 38 + ty, 5, 34 - ty, COBALT, 2);
    g.px(13, 36 + ty, GOLD.l); g.px(8, 35, GOLD.l);
    g.spark(5, 33 - ty, GOLD.l, false);

    // 胴体＆腹鱗段差
    g.shadeEll(23, 30 + bob, 7.6, 6.2, COBALT, OUTLINE);
    g.shadeEll(28, 28 + bob, 3.2, 4.8, { dd: "#2f64bd", d: "#5ea6f5", m: "#96e0ff", l: "#dcf7ff", w: "#ffffff" });
    for (let y = 26; y <= 31; y += 2) g.line(26, y + bob, 29, y + bob, "#4b85d9", 1);

    // 脚と鋭い爪
    g.limb(20, 35, 18, 41, COBALT, 3);
    g.limb(28, 34, 31 + atk, 41, COBALT, 3);
    g.px(16, 42, IVORY.w); g.px(18, 42, IVORY.w); g.px(20, 42, IVORY.w);
    g.px(29 + atk, 42, IVORY.w); g.px(31 + atk, 42, IVORY.w); g.px(33 + atk, 42, IVORY.w);

    // 首と頭部
    const hx = 32 + atk * 2, hy = 15 + bob + (pose === "guard" ? 4 : 0);
    g.limb(25, 25 + bob, hx - 1, hy + 4, COBALT, 5);
    g.line(27, 25 + bob, hx, hy + 4, "#a8eaff", 1);
    g.shadeEll(hx, hy + 2, 5.5, 4, COBALT, OUTLINE);
    g.line(hx + 1, hy, hx + 5, hy, COBALT.l, 1);

    if (atk) {
      g.line(hx + 2, hy + 4, hx + 8, hy + 6, COBALT.d, 2);
      g.shadeEll(hx + 7, hy + 3, 2.5, 2.2, { dd: "#3a78e6", d: "#78c8ff", m: "#c2f0ff", l: "#ffffff", w: "#ffffff" });
      g.spark(hx + 8, hy + 3, "#ffffff", true);
    } else {
      g.line(hx + 2, hy + 4, hx + 7, hy + 4, COBALT.dd, 2);
      g.px(hx + 6, hy + 3, IVORY.w);
    }
    // 金の角と背棘
    g.limb(hx - 2, hy - 1, hx - 8, hy - 6, GOLD, 2);
    g.line(hx, hy - 2, hx - 4, hy - 7, GOLD.l, 1);
    g.px(hx + 2, hy + 1, GOLD.l); g.px(hx + 3, hy + 1, "#ffffff");
    g.spark(28, 30 + bob, GOLD.l, false);

    return g.render({ cx: 24, rx: 15, ry: 2 });
  }

  // =========================================================================
  // 3. stag — 命の鹿（白銀の毛並み・金枝角・ツタと花）
  // =========================================================================
  function drawStag(pose) {
    const g = makeCanvas();
    const bob = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 2 : 0;

    g.limb(16, 30, 13, 41, SILVER, 2);
    g.limb(19, 30, 18, 41, IVORY, 2);
    g.limb(29, 29, 30 + atk * 3, 41 - atk * 5, IVORY, 2);
    g.limb(32, 29, 34 + atk * 2, 41 - atk * 2, IVORY, 2);
    for (const [hx, hy] of [[12, 41], [17, 41], [29 + atk * 3, 41 - atk * 5], [33 + atk * 2, 41 - atk * 2]]) {
      g.rect(hx, hy, 3, 2, GOLD.d); g.px(hx, hy, GOLD.m);
    }

    g.shadeEll(24, 27 + bob, 10, 5.6, IVORY, OUTLINE);
    g.shadeEll(13, 25 + bob, 2.6, 2.1, IVORY);

    // 緑のツタと花飾り
    const ivy = pose === "idle1" ? 1 : 0;
    g.limb(19, 25 + bob, 10, 31 + ivy, EMERALD, 2);
    g.line(10, 31 + ivy, 7, 37 - ivy, EMERALD.l, 1);
    g.line(20, 26 + bob, 29, 27 + bob, GOLD.m, 1);
    for (const [fx, fy] of [[15, 25 + bob], [22, 26 + bob], [27, 27 + bob], [11, 30 + ivy]]) {
      g.px(fx - 1, fy, EMERALD.m); g.px(fx + 1, fy + 1, EMERALD.l);
      g.px(fx, fy - 1, "#ffffff"); g.px(fx, fy, GOLD.l);
    }

    const hx = 33 + atk, hy = 15 + bob + grd;
    g.limb(30, 24 + bob, hx - 1, hy + 4, IVORY, 5);
    g.shadeEll(hx + 2, hy + 2, 4.6, 3.1, IVORY, OUTLINE);
    g.limb(hx - 1, hy, hx - 4, hy - 3 + bob, IVORY, 2);
    g.px(hx + 3, hy + 1, "#2a4a7a"); g.px(hx + 3, hy, "#8ce0ff");
    g.px(hx + 6, hy + 2, SILVER.d);

    const ax = hx, ay = hy - 1;
    g.limb(ax, ay, ax - 5, ay - 9, GOLD, 2);
    g.limb(ax - 5, ay - 9, ax - 11, ay - 11, GOLD, 2);
    g.line(ax - 4, ay - 6, ax - 9, ay - 5, GOLD.m, 1);
    g.line(ax - 2, ay - 8, ax - 1, ay - 13, GOLD.l, 1);
    g.limb(ax + 1, ay - 1, ax + 5, ay - 9, GOLD, 2);
    g.line(ax + 5, ay - 9, ax + 8, ay - 12, GOLD.l, 1);
    g.line(ax + 3, ay - 6, ax + 8, ay - 6, GOLD.l, 1);
    g.px(ax - 9, ay - 10, EMERALD.l); g.px(ax + 6, ay - 9, EMERALD.l);
    if (pose === "idle1" || atk) {
      g.spark(ax + 2, ay - 9, EMERALD.l, !!atk);
      if (atk) g.spark(ax + 9, ay - 4, GOLD.l, true);
    }

    return g.render({ cx: 24, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 4. birds — 歌う双鳥（青ツバメ＋ピンクツバメ）
  // =========================================================================
  function drawBirds(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;

    function drawSwallow(cx, cy, pal, wingPhase) {
      g.line(cx - 5, cy + 1, cx - 15, cy - 2 + wingPhase, pal.dd, 2);
      g.line(cx - 5, cy + 2, cx - 14, cy + 6 + wingPhase, pal.m, 2);
      const wy = wingPhase ? 4 : -6;
      g.shadePoly([[cx - 1, cy - 1], [cx - 10, cy + wy - 3], [cx - 4, cy + wy + 3], [cx + 2, cy]], { dd: pal.dd, d: pal.dd, m: pal.d, l: pal.m });
      g.shadeEll(cx, cy + 1, 6.2, 3.8, pal, OUTLINE);
      g.ell(cx + 1, cy + 2.5, 4.2, 1.8, pal.w);
      g.shadeEll(cx + 6, cy - 1, 3.8, 3.2, pal, OUTLINE);
      g.line(cx + 9, cy - 1, cx + 13 + atk, cy - 1 + (atk ? 1 : 0), GOLD.m, 2);
      g.px(cx + 10, cy - 1, GOLD.l);
      if (atk) g.line(cx + 9, cy + 1, cx + 12, cy + 2, GOLD.d, 1);
      g.px(cx + 7, cy - 2, OUTLINE); g.px(cx + 8, cy - 2, "#ffffff");
      const fy = wingPhase ? -8 : 6;
      g.shadePoly([[cx - 2, cy], [cx - 11, cy + fy], [cx - 6, cy + fy + (wingPhase ? 4 : -3)], [cx + 3, cy + 1]], pal);
      g.line(cx - 2, cy, cx - 10, cy + fy, pal.w, 1);
    }

    const blue = COBALT;
    const pink = { dd: "#631138", d: "#a6215c", m: "#eb498f", l: "#ff99c8", w: "#fff2f8" };

    drawSwallow(26 + atk * 2, 14 + (f1 ? 2 : -1) + grd * 3, blue, f1 ? 0 : 1);
    drawSwallow(29 + atk * 2, 29 + (f1 ? -1 : 2) - grd * 2, pink, f1 ? 1 : 0);

    if (atk) {
      g.spark(43, 14, "#84c5ff", true);
      g.spark(44, 29, "#ff99c8", true);
    } else if (f1) {
      g.spark(41, 21, GOLD.l, false);
    }

    return g.render({ cx: 25, rx: 10, ry: 1 });
  }

  // =========================================================================
  // 5. sun — 陽光の不死鳥
  // =========================================================================
  function drawSun(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? -2 : 0;
    const FLAME = { dd: "#7a1120", d: "#c9272b", m: "#ff7224", l: "#ffda59", w: "#fffce6" };

    const rx = 28, ry = 13 + bob;
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4 + (f1 ? 0.25 : 0);
      g.line(rx + Math.cos(ang) * 7, ry + Math.sin(ang) * 7, rx + Math.cos(ang) * (10 + atk), ry + Math.sin(ang) * (10 + atk), GOLD.l, 1);
    }
    for (let a = 0; a < 16; a++) {
      const ang = (a * Math.PI) / 8;
      g.px(rx + Math.cos(ang) * 6.5, ry + Math.sin(ang) * 6.5, GOLD.m);
    }

    const tw = f1 ? 2 : -1;
    g.shadePoly([[20, 28 + bob], [8, 35 + tw], [4, 42], [17, 41], [24, 34 + bob]], FLAME);
    g.line(21, 30 + bob, 11, 38 + tw, GOLD.l, 1);

    const wy = f1 ? -4 : atk ? -5 : grd ? 6 : 1;
    g.shadePoly([[24, 24 + bob], [9, 7 + wy], [2, 15 + wy], [7, 26 + bob], [22, 28 + bob]], FLAME);
    g.line(22, 24 + bob, 9, 10 + wy, GOLD.l, 1);
    g.line(20, 25 + bob, 8, 17 + wy, GOLD.m, 1);
    g.shadePoly([[27, 24 + bob], [39 + atk * 2, 16 + wy], [42, 25 + bob], [30, 29 + bob]], FLAME);
    g.line(28, 24 + bob, 37 + atk * 2, 18 + wy, GOLD.w, 1);

    g.shadeEll(26, 25 + bob, 6, 5.5, FLAME, OUTLINE);
    const hx = 30 + atk * 2, hy = 15 + bob;
    g.shadeEll(hx, hy + 2, 4.2, 3.6, FLAME, OUTLINE);
    g.line(hx - 1, hy, hx - 5, hy - 4, FLAME.d, 2);
    g.line(hx, hy - 1, hx - 3, hy - 5, GOLD.l, 1);
    g.line(hx + 3, hy + 1, hx + 8 + atk, hy + 2, GOLD.w, 2);
    g.px(hx + 2, hy + 1, OUTLINE);

    g.spark(14, 39 - f1 * 2, "#ff9c2a", false);
    g.spark(36, 33 - f1 * 3, GOLD.l, false);
    if (atk) g.spark(hx + 9, hy + 2, "#ffffff", true);

    return g.render({ cx: 24, rx: 12, ry: 1 });
  }

  // =========================================================================
  // 6. fox — 九尾の狐
  // =========================================================================
  function drawFox(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? 1 : 0;

    const tails = [
      [18, 28, 7, 13], [19, 27, 11, 9], [20, 27, 16, 7],
      [18, 29, 5, 19], [19, 30, 5, 26], [19, 31, 8, 33]
    ];
    tails.forEach(([x0, y0, x1, y1], i) => {
      const sw = (i % 2 === 0 ? 1 : -1) * (f1 ? 2 : -1) + (atk ? -2 : 0);
      const tx = x1 + (grd ? 8 : 0), ty = y1 + sw;
      g.limb(x0, y0 + bob, tx, ty, IVORY, 4);
      g.shadeEll(tx, ty, 3, 2.5, CRIMSON);
      g.px(tx - 1, ty - 1, CRIMSON.l);
    });

    g.limb(21, 33, 19, 41, SILVER, 3);
    g.limb(26, 33, 25, 41, IVORY, 2);
    g.limb(31, 33, 33 + atk * 2, 41, IVORY, 3);
    g.limb(34, 33, 36 + atk * 2, 41, SILVER, 2);

    g.shadeEll(28, 30 + bob, 8.6, 5.6, IVORY, OUTLINE);
    g.line(23, 30 + bob, 26, 32 + bob, CRIMSON.m, 1);
    g.px(24, 29 + bob, CRIMSON.l);

    g.line(29, 25 + bob, 35, 29 + bob, CRIMSON.d, 2);
    g.joint(31, 26 + bob, 1.3, GOLD);
    g.joint(34, 28 + bob, 1.3, GOLD);

    const hx = 34 + atk * 2, hy = 18 + bob + grd * 2;
    g.shadeEll(hx, hy + 2, 5.2, 4.2, IVORY, OUTLINE);
    g.shadeEll(hx + 4, hy + 3, 3.4, 2, IVORY);
    g.px(hx + 7, hy + 3, OUTLINE);
    g.poly([[hx - 3, hy], [hx - 5, hy - 7 + f1], [hx, hy - 2]], IVORY.l);
    g.line(hx - 3, hy - 1, hx - 4, hy - 5 + f1, CRIMSON.m, 1);
    g.poly([[hx, hy - 1], [hx + 1, hy - 7 - f1], [hx + 3, hy - 1]], IVORY.w);
    g.px(hx + 1, hy - 4 - f1, CRIMSON.m);
    g.line(hx + 2, hy + 2, hx + 4, hy + 1, CRIMSON.m, 1);
    g.px(hx + 3, hy + 2, GOLD.l);

    g.spark(38 + atk * 2, 13 - f1 * 2, "#ff8773", !!atk);
    if (f1 || atk) g.spark(11, 22 - f1 * 2, "#84c5ff", false);

    return g.render({ cx: 26, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 7. knight — 王家の親衛隊 / 氷壁の騎士
  // =========================================================================
  function drawKnight(pose) {
    const g = makeCanvas();
    const bob = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const sway = pose === "idle1" ? -1 : -atk * 2;
    const ROSE = { dd: "#611339", d: "#a62460", m: "#e8488e", l: "#ff99c8", w: "#ffe6f2" };

    g.shadePoly([[18, 15 + bob], [5 + sway, 27 + bob], [4 + sway, 40], [18, 41], [23, 34], [24, 16 + bob]], ROSE);
    g.line(11 + sway, 22 + bob, 9 + sway, 38, ROSE.dd, 1);
    g.line(7 + sway, 39, 17, 40, GOLD.l, 1);

    g.limb(19, 30, 16 - grd, 40, SILVER, 3);
    g.limb(25, 30, 29 + atk * 2, 40, SILVER, 3);
    g.armorBox(13 - grd, 39, 6, 5, SILVER);
    g.armorBox(27 + atk * 2, 39, 6, 5, SILVER);
    g.joint(17, 35, 1.4, GOLD); g.joint(27 + atk, 35, 1.4, GOLD);

    g.armorBox(16, 16 + bob, 12, 14, SILVER);
    g.line(17, 18 + bob, 26, 18 + bob, GOLD.m, 1);
    g.line(17, 28 + bob, 26, 28 + bob, GOLD.m, 1);
    g.px(22, 22 + bob, ROSE.m); g.px(22, 21 + bob, ROSE.w);
    g.shadeEll(16, 17 + bob, 4.8, 3.4, SILVER, OUTLINE);
    g.line(13, 18 + bob, 20, 18 + bob, GOLD.l, 1);

    const hy = 9 + bob + grd;
    g.shadePoly([[18, hy + 1], [10 + sway, hy - 3], [6 + sway, hy + 4], [14, hy + 5]], ROSE);
    g.shadeEll(23 + atk, hy + 3, 4.6, 4.3, SILVER, OUTLINE);
    g.line(22 + atk, hy + 3, 27 + atk, hy + 3, OUTLINE, 1);
    g.px(24 + atk, hy + 3, "#84c5ff");
    g.limb(20 + atk, hy + 1, 17 + atk, hy - 3, GOLD, 2);

    if (atk) {
      g.line(31, 20, 44, 15, SILVER.w, 2);
      g.line(31, 21, 44, 16, "#84c5ff", 1);
      g.line(30, 18, 32, 23, GOLD.l, 2);
      g.spark(44, 15, GOLD.l, true);
    }

    const sx = grd ? 25 : atk ? 24 : 28;
    const sy = grd ? 14 : 17 + bob;
    g.shadePoly([[sx, sy], [sx + 10, sy - 2], [sx + 12, sy + 12], [sx + 6, sy + 21], [sx, sy + 12]], GOLD);
    g.shadePoly([[sx + 1, sy + 1], [sx + 9, sy], [sx + 10, sy + 11], [sx + 6, sy + 19], [sx + 1, sy + 11]], SILVER);
    g.line(sx + 6, sy + 4, sx + 6, sy + 15, GOLD.m, 1);
    g.line(sx + 2, sy + 9, sx + 10, sy + 9, GOLD.m, 1);
    g.px(sx + 6, sy + 9, ROSE.m); g.px(sx + 6, sy + 8, ROSE.w);
    if (grd || pose === "idle1") g.spark(sx + 6, sy + 9, GOLD.l, !!grd);

    return g.render({ cx: 23, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 8. doll — 紅の人形（高密度アンティーク・マリオネット）
  //    立体フリルドレス・白仮面の陰影＆紅模様・金球体関節・豪華大リボン
  // =========================================================================
  function drawDoll(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? -2 : 0;
    const sw = f1 ? 2 : 0;

    // 1. 後ろになびく豪華な二本帯リボン（立体陰影＋金縁）
    g.shadePoly([[19, 9 + bob], [8, 10 + bob + sw], [4, 21 + bob + sw], [9, 22 + bob + sw], [13, 14 + bob]], CRIMSON);
    g.line(5, 20 + bob + sw, 8, 21 + bob + sw, GOLD.l, 1);
    g.shadePoly([[18, 11 + bob], [11, 18 + bob - sw], [8, 26 + bob - sw], [12, 26 + bob - sw], [17, 17 + bob]], CRIMSON);
    g.line(9, 25 + bob - sw, 11, 25 + bob - sw, GOLD.l, 1);

    // 2. 奥の腕（マリオネット関節付き）
    const bx = grd ? 25 : 13;
    const by = grd ? 22 + bob : 25 + bob + f1;
    g.limb(20, 20 + bob, 16, 23 + bob, CRIMSON, 2);
    g.limb(16, 23 + bob, bx, by, CRIMSON, 2);
    g.joint(16, 23 + bob, 1.5, GOLD);
    g.joint(bx, by, 1.4, MASK);

    // 3. 関節脚（太もも・すねのくびれ＋金の球体膝関節＋赤い人形靴）
    const lkx = 15, lky = 34 + bob, lfx = 12, lfy = 42;
    const rkx = 30 + atk * 2, rky = 34 + bob, rfx = 34 + atk * 2, rfy = 42;
    // 左脚
    g.limb(21, 29 + bob, lkx, lky, CRIMSON, 3);
    g.limb(lkx, lky, lfx + 1, lfy - 1, CRIMSON, 2);
    g.joint(lkx, lky, 1.8, GOLD);
    g.armorBox(lfx - 2, lfy - 2, 5, 4, CRIMSON);
    g.px(lfx, lfy - 1, GOLD.l);
    // 右脚
    g.limb(25, 29 + bob, rkx, rky, CRIMSON, 3);
    g.limb(rkx, rky, rfx, rfy - 1, CRIMSON, 2);
    g.joint(rkx, rky, 1.8, GOLD);
    g.armorBox(rfx - 1, rfy - 2, 5, 4, CRIMSON);
    g.px(rfx + 1, rfy - 1, GOLD.l);

    // 4. コルセット胴体＋プリーツ付き紅ドレス＆白レースフリル
    // 裾の白ペチコート
    g.rect(16, 30 + bob, 15, 2, MASK.m);
    for (let x = 16; x <= 30; x += 2) g.px(x, 31 + bob, "#ffffff");
    // 紅のフレアスカート（プリーツ暗線＋ハイライト）
    g.shadePoly([[23, 18 + bob], [14, 30 + bob], [32, 30 + bob]], CRIMSON);
    g.line(20, 23 + bob, 18, 29 + bob, CRIMSON.dd, 1);
    g.line(26, 23 + bob, 28, 29 + bob, CRIMSON.dd, 1);
    g.line(23, 22 + bob, 23, 29 + bob, CRIMSON.l, 1);
    // 金の裾ライン＆ウエストリボン
    g.line(15, 29 + bob, 31, 29 + bob, GOLD.m, 1);
    for (let x = 17; x <= 29; x += 3) g.px(x, 29 + bob, GOLD.l);
    g.line(19, 23 + bob, 27, 23 + bob, GOLD.m, 1);
    // 胸当てと金の星紋章＋白レース襟
    g.armorBox(20, 18 + bob, 7, 6, CRIMSON);
    g.px(23, 20 + bob, GOLD.l); g.px(23, 21 + bob, GOLD.w);
    g.line(20, 18 + bob, 26, 18 + bob, "#ffffff", 1);

    // 5. 頭（赤いヘッドドレス＋立体影のある白アンティーク仮面＋大リボン）
    const hx = 23 + atk, hy = 12 + bob;
    g.shadeEll(hx, hy, 5.5, 5.2, CRIMSON, OUTLINE);
    // 頭頂の大きな紅リボン（左右ループ＋中央金留め具）
    g.shadeEll(hx - 4, hy - 4, 3.2, 2.2, CRIMSON, OUTLINE);
    g.shadeEll(hx + 2, hy - 4, 2.8, 2, CRIMSON, OUTLINE);
    g.joint(hx - 1, hy - 4, 1.5, GOLD);
    // 白いアンティーク仮面（右寄りに立体的にフィット）
    g.shadeEll(hx + 2, hy + 0.5, 3.8, 4.2, MASK, OUTLINE);
    // 仮面の繊細な目・紅頬・額飾り
    g.px(hx + 1, hy - 2, GOLD.m);
    g.rect(hx + 1, hy, 1, 2, OUTLINE);
    g.rect(hx + 4, hy, 1, 2, OUTLINE);
    g.px(hx + 1, hy + 1, CRIMSON.m);
    g.px(hx + 4, hy + 1, CRIMSON.m);
    g.px(hx + 2, hy + 2, CRIMSON.l);

    // 6. 手前の腕（金肩関節・金肘関節・鋭い人形爪）
    g.joint(26, 19 + bob, 1.8, GOLD);
    const ex = atk ? 32 : grd ? 27 : 30;
    const ey = atk ? 21 + bob : grd ? 24 + bob : 24 + bob - f1;
    const hdx = atk ? 40 : grd ? 31 : 36;
    const hdy = atk ? 19 + bob : grd ? 21 + bob : 22 + bob - f1;
    g.limb(26, 19 + bob, ex, ey, CRIMSON, 2);
    g.limb(ex, ey, hdx, hdy, CRIMSON, 2);
    g.joint(ex, ey, 1.6, GOLD);
    g.shadeEll(hdx, hdy, 1.8, 1.8, MASK);
    if (atk) {
      g.line(hdx + 1, hdy - 1, hdx + 4, hdy - 2, "#ffffff", 1);
      g.line(hdx + 1, hdy + 1, hdx + 4, hdy + 1, CRIMSON.l, 1);
      g.spark(hdx + 3, hdy - 1, "#ff8aa0", true);
    }

    // 操り糸のきらめき（上方へ細い銀糸）
    g.gl(hx - 1, hy - 7, "#b6daff");
    g.gl(hdx, hdy - 5, "#b6daff");

    return g.render({ cx: 24, rx: 12, ry: 2 });
  }

  // =========================================================================
  // 9. spear — 蒼の槍人形（騎士マリオネット＋結晶槍）
  // =========================================================================
  function drawSpear(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? -1 : 0;

    // 後ろになびく蒼のポニーテールリボン＋金飾り
    g.shadePoly([[19, 10 + bob], [10, 10 + bob + f1], [5, 19 + bob + f1], [10, 21 + bob], [15, 14 + bob]], COBALT);
    g.line(7, 18 + bob + f1, 10, 19 + bob, GOLD.l, 1);
    g.joint(17, 11 + bob, 1.5, GOLD);

    // 関節脚（蒼のロングブーツ＋金膝関節）
    g.limb(20, 29 + bob, 15, 35, COBALT, 3);
    g.limb(15, 35, 11, 41, COBALT, 2);
    g.joint(15, 35, 1.7, GOLD);
    g.armorBox(9, 40, 5, 4, COBALT);

    g.limb(25, 29 + bob, 30 + atk * 2, 35, COBALT, 3);
    g.limb(30 + atk * 2, 35, 34 + atk * 2, 41, COBALT, 2);
    g.joint(30 + atk * 2, 35, 1.7, GOLD);
    g.armorBox(32 + atk * 2, 40, 5, 4, COBALT);

    // 蒼の軽鎧胴体＋腰垂れ布＋金星紋
    g.shadePoly([[21, 26 + bob], [16, 33 + bob], [22, 34 + bob], [26, 28 + bob]], COBALT);
    g.line(17, 32 + bob, 22, 33 + bob, GOLD.l, 1);
    g.armorBox(18, 18 + bob, 9, 11, COBALT);
    g.line(19, 25 + bob, 26, 25 + bob, GOLD.m, 1);
    g.px(22, 21 + bob, GOLD.l); g.px(22, 22 + bob, "#ffffff");
    g.joint(18, 19 + bob, 1.7, GOLD);

    // 頭＆白仮面
    const hx = 22 + atk, hy = 12 + bob;
    g.shadeEll(hx, hy, 5, 4.8, COBALT, OUTLINE);
    g.shadeEll(hx + 2, hy + 0.5, 3.6, 3.9, MASK, OUTLINE);
    g.px(hx + 1, hy, COBALT.d); g.px(hx + 1, hy + 1, COBALT.m);
    g.px(hx + 4, hy, COBALT.d); g.px(hx + 4, hy + 1, COBALT.m);

    // 蒼の結晶槍（柄に金リング＋多階調の氷晶穂先）
    const sx = atk ? 5 : grd ? -2 : 0;
    const sy = grd ? -4 : 0;
    g.limb(8 + sx, 28 + bob - sy, 34 + sx, 21 + bob + sy, SILVER, 2);
    g.joint(34 + sx, 21 + bob + sy, 1.7, GOLD);
    // 槍穂先（クリスタルグラデ）
    const ICE = { dd: "#1b589e", d: "#3699e6", m: "#7ce8ff", l: "#d6fbff", w: "#ffffff" };
    g.shadePoly([[34 + sx, 19 + bob + sy], [45 + Math.min(1, sx), 18 + bob + sy], [35 + sx, 23 + bob + sy]], ICE);
    g.line(35 + sx, 20 + bob + sy, 43 + Math.min(1, sx), 18 + bob + sy, "#ffffff", 1);

    // 槍を支える手前の腕＆関節
    g.joint(25, 20 + bob, 1.6, GOLD);
    g.limb(25, 20 + bob, 29 + sx, 22 + bob + sy, COBALT, 2);
    g.joint(29 + sx, 22 + bob + sy, 1.5, MASK);

    if (atk || f1) g.spark(44 + Math.min(1, sx), 18 + bob + sy, "#84e8ff", !!atk);

    return g.render({ cx: 23, rx: 12, ry: 2 });
  }

  // =========================================================================
  // 10. mage — 紫の魔導人形 / 結界の魔術師（豪華マント・魔女帽・魔方陣球）
  // =========================================================================
  function drawMage(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? -2 : 0;

    // 関節脚＆金靴
    g.limb(19, 32 + bob, 16, 40, VIOLET, 2);
    g.limb(25, 32 + bob, 28, 40, VIOLET, 2);
    g.joint(17, 36 + bob, 1.4, GOLD); g.joint(27, 36 + bob, 1.4, GOLD);
    g.armorBox(14, 39, 5, 4, VIOLET); g.armorBox(26, 39, 5, 4, VIOLET);

    // 紫のドレープマント＆ドレス（ひだ陰影＋星金刺繍）
    g.shadePoly([[22, 17 + bob], [7 - f1, 34 + bob], [19, 36 + bob], [32, 34 + bob], [26, 17 + bob]], VIOLET);
    g.line(16, 23 + bob, 12 - f1, 34 + bob, VIOLET.dd, 1);
    g.line(23, 22 + bob, 24, 34 + bob, VIOLET.dd, 1);
    g.line(19, 22 + bob, 18, 34 + bob, VIOLET.l, 1);
    // 金の裾縁＆星刺繍
    g.line(8 - f1, 34 + bob, 31, 34 + bob, GOLD.m, 1);
    for (let x = 10; x <= 30; x += 4) g.px(x - f1, 34 + bob, GOLD.l);
    g.px(15, 29 + bob, GOLD.l); g.px(26, 28 + bob, GOLD.l); g.px(21, 25 + bob, GOLD.w);
    // 襟元の金ブローチ
    g.joint(23, 19 + bob, 1.6, GOLD);

    // 頭＆白仮面
    const hx = 22 + atk, hy = 15 + bob;
    g.shadeEll(hx + 1, hy + 1, 3.9, 4, MASK, OUTLINE);
    g.px(hx + 1, hy + 1, VIOLET.d); g.px(hx + 3, hy + 1, VIOLET.d);
    g.px(hx + 1, hy + 2, "#e066ff"); g.px(hx + 3, hy + 2, "#e066ff");

    // 大きなとんがり魔女帽（つばの陰影＋金バンド＋星飾り）
    g.shadePoly([[hx - 10, hy - 1], [hx + 9, hy - 1], [hx + 7, hy - 3], [hx - 8, hy - 3]], VIOLET);
    g.line(hx - 8, hy - 1, hx + 8, hy - 1, VIOLET.dd, 1);
    g.line(hx - 6, hy - 3, hx + 6, hy - 3, GOLD.m, 1);
    g.px(hx + 1, hy - 3, GOLD.w);
    g.shadePoly([[hx - 6, hy - 3], [hx + 5, hy - 3], [hx - 2, hy - 12 + f1], [hx - 11, hy - 8 + f1]], VIOLET);
    g.line(hx - 4, hy - 4, hx - 2, hy - 10 + f1, VIOLET.l, 1);
    g.px(hx - 3, hy - 7 + f1, GOLD.l);

    // 魔法を操る腕＆多層発光する紫の魔法球
    g.joint(25, 21 + bob, 1.5, GOLD);
    g.limb(25, 21 + bob, 32 + atk * 2, 20 + bob, VIOLET, 2);
    g.joint(32 + atk * 2, 20 + bob, 1.4, MASK);

    const ox = 38 + atk * 2, oy = 18 + bob + (f1 ? -1 : 1);
    const r = atk ? 4.8 : grd ? 4.2 : 3.4;
    const ORB = { dd: "#5c1499", d: "#9d2ee0", m: "#df66ff", l: "#fac2ff", w: "#ffffff" };
    g.shadeEll(ox, oy, r, r, ORB);
    g.spark(ox, oy, "#e066ff", !!atk);
    if (f1 || atk || grd) {
      g.spark(ox - 5, oy - 4, GOLD.l, false);
      g.spark(ox + 4, oy + 4, "#b87cff", false);
    }

    return g.render({ cx: 22, rx: 12, ry: 2 });
  }

  // =========================================================================
  // 11. bot — からくりロボ（高密度スチームパンク装甲・3タイプ別造形！）
  //     1=青ガード（盾装甲強化） / 2=赤キャノン（右腕砲口） / 3=緑修理（修復コア＋スパナ）
  // =========================================================================
  function drawBot(pose, variant = 1) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? 1 : 0;

    // 5階調の高発色装甲パレット
    const P = variant === 2
      ? { dd: "#4a0e1a", d: "#8f1d2e", m: "#de3a48", l: "#ff887d", w: "#ffdfd6", core: "#ffe066", glow: "#fff9cc" }
      : variant === 3
      ? { dd: "#0c3626", d: "#186b4a", m: "#2db87a", l: "#82f5b0", w: "#e2ffed", core: "#7ef7ff", glow: "#ebffff" }
      : { dd: "#112252", d: "#204799", m: "#3a7de6", l: "#88c6ff", w: "#e6f5ff", core: "#6ef7ff", glow: "#ebffff" };
    const CORE = { dd: P.d, d: P.m, m: P.core, l: P.glow, w: "#ffffff" };

    // 1. どっしりした多段装甲の脚（膝金ガード・すねパネル分割・リベット）
    // 左脚
    g.armorBox(11, 30, 9, 10, P);
    g.armorBox(9, 38, 12, 5, P);
    g.line(12, 34, 18, 34, GOLD.m, 1); g.px(15, 34, GOLD.w);
    g.line(10, 41, 19, 41, SILVER.l, 1);
    // 右脚
    g.armorBox(26, 30, 9, 10, P);
    g.armorBox(25, 38, 12, 5, P);
    g.line(27, 34, 33, 34, GOLD.m, 1); g.px(30, 34, GOLD.w);
    g.line(26, 41, 35, 41, SILVER.l, 1);
    // 股間ジョイント（銀メカ機構）
    g.armorBox(19, 30, 8, 5, SILVER);
    g.px(23, 32, GOLD.l);

    // 2. 重厚な胴体アーマー（丸みのある立体シェーディング＋装甲パネル線＋金フレーム）
    g.shadeEll(23, 23 + bob, 10.5, 9.5, P, OUTLINE);
    // 胸部装甲の左右分割線とリベット
    g.line(16, 17 + bob, 16, 28 + bob, P.dd, 1);
    g.line(30, 17 + bob, 30, 28 + bob, P.dd, 1);
    g.px(15, 19 + bob, P.w); g.px(15, 25 + bob, SILVER.l);
    g.px(31, 19 + bob, P.w); g.px(31, 25 + bob, SILVER.l);
    // 腹部の金ベルト装甲
    g.armorBox(15, 27 + bob, 16, 4, GOLD);
    g.px(23, 29 + bob, P.core);

    // 3. 胸の多層エネルギー炉コア（金リング→暗溝→発光コア→左上反射）
    g.shadeEll(24, 21 + bob, 5, 5, GOLD, OUTLINE);
    g.ell(24, 21 + bob, 3.8, 3.8, OUTLINE);
    g.shadeEll(24, 21 + bob, 3.3, 3.3, CORE);
    if (variant === 3) {
      // 緑修理ロボはコア内に白十字マーク！
      g.line(24, 19 + bob, 24, 23 + bob, "#ffffff", 1);
      g.line(22, 21 + bob, 26, 21 + bob, "#ffffff", 1);
    }
    if (atk || f1) g.spark(24, 21 + bob, P.core, !!atk);

    // 4. 頭部ドーム＋スリットカメラアイ＋額の金紋章
    g.shadeEll(23, 12 + bob, 5.5, 4.2, P, OUTLINE);
    g.line(20, 10 + bob, 25, 10 + bob, GOLD.l, 1);
    g.rect(20, 12 + bob, 8, 2, OUTLINE);
    g.line(21, 12 + bob, 27, 12 + bob, P.core, 1);
    g.px(25, 12 + bob, "#ffffff");
    // 頭の小さなアンテナ
    g.line(19, 8 + bob, 18, 6 + bob, SILVER.l, 1);
    g.px(18, 5 + bob, f1 || atk ? P.core : GOLD.l);

    // 5. 左肩＆極太パワーアーム（蛇腹関節＋ナックルガード）
    g.shadeEll(12, 19 + bob, 5.6, 5.2, P, OUTLINE);
    g.line(8, 17 + bob, 16, 17 + bob, GOLD.m, 1);
    g.px(10, 16 + bob, GOLD.w);
    g.armorBox(9, 23 + bob, 6, 3, SILVER); // 肘関節
    g.armorBox(7, 25 + bob, 8, 8, P);      // 籠手＆拳
    g.line(8, 29 + bob, 13, 29 + bob, GOLD.m, 1);
    g.line(8, 31 + bob, 13, 31 + bob, OUTLINE, 1);

    // 6. 右肩＆右腕（タイプ別に装甲・キャノン砲口・修理アームを差別化！）
    g.shadeEll(33, 19 + bob, 5.2, 4.8, P, OUTLINE);
    g.line(30, 17 + bob, 37, 17 + bob, GOLD.l, 1);
    const rx = atk ? 37 : grd ? 28 : 34;
    const ry = atk ? 22 + bob : grd ? 23 + bob : 26 + bob;

    if (variant === 2) {
      // 赤キャノン型：右腕が重厚な金縁キャノン砲！
      g.armorBox(rx - 4, ry - 3, 9, 7, P);
      g.armorBox(rx + 2, ry - 2, 5, 5, SILVER);
      g.rect(rx + 5, ry - 1, 2, 3, OUTLINE);
      g.px(rx + 5, ry, atk ? "#ffffff" : P.core);
      g.line(rx - 3, ry, rx + 2, ry, GOLD.l, 1);
      if (atk) g.spark(rx + 7, ry, "#ffe066", true);
    } else if (variant === 1 && grd) {
      // 青ガード型・防御時：前面に厚い金縁シールド装甲を展開！
      g.armorBox(rx - 3, ry - 6, 10, 14, P);
      g.line(rx - 1, ry - 4, rx + 5, ry - 4, GOLD.l, 1);
      g.line(rx - 1, ry + 5, rx + 5, ry + 5, GOLD.m, 1);
      g.spark(rx + 2, ry, P.core, true);
    } else {
      // 通常パワーフィスト（金ナックル＆指分割）
      g.armorBox(rx - 4, ry - 3, 8, 9, P);
      g.line(rx - 3, ry + 1, rx + 2, ry + 1, GOLD.l, 1);
      g.px(rx - 1, ry + 3, OUTLINE); g.px(rx + 1, ry + 3, OUTLINE);
      if (atk) g.spark(rx + 5, ry + 1, P.core, true);
    }

    return g.render({ cx: 23, rx: 15, ry: 2 });
  }

  // =========================================================================
  // 12. mech — 大からくり合体ロボ（スーパーロボット・超高密度ドット絵）
  // =========================================================================
  function drawMech(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const grd = pose === "guard" ? 1 : 0;
    const bob = f1 ? 1 : 0;
    const RED = CRIMSON;

    // 1. 背面の多段黄金エネルギーウイング（羽根分割ライン＋白光沢）
    const wu = atk ? -3 : f1 ? -1 : 0;
    g.shadePoly([[17, 16 + bob], [3, 9 + wu], [5, 25 + bob], [16, 24 + bob]], GOLD);
    g.line(15, 18 + bob, 6, 14 + wu, GOLD.dd, 1);
    g.line(15, 21 + bob, 6, 20 + bob, GOLD.dd, 1);
    g.line(15, 16 + bob, 5, 11 + wu, GOLD.w, 1);

    g.shadePoly([[31, 16 + bob], [45, 10 + wu], [42, 25 + bob], [31, 24 + bob]], GOLD);
    g.line(33, 18 + bob, 42, 14 + wu, GOLD.dd, 1);
    g.line(33, 21 + bob, 42, 20 + bob, GOLD.dd, 1);
    g.line(33, 16 + bob, 43, 12 + wu, GOLD.w, 1);

    // 2. どっしりした合体ロボ脚部（白銀フレーム＋赤装甲＋金膝エンブレム＋つま先）
    g.shadePoly([[15, 28], [9, 41], [19, 41], [21, 30]], RED);
    g.shadePoly([[27, 28], [26, 30], [29, 41], [39, 41]], RED);
    // 膝の金エンブレムと白銀すねライン
    g.armorBox(13, 31, 6, 4, GOLD);
    g.armorBox(29, 31, 6, 4, GOLD);
    g.line(13, 36, 17, 36, SILVER.l, 1); g.line(31, 36, 35, 36, SILVER.l, 1);
    g.armorBox(9, 39, 10, 4, SILVER);
    g.armorBox(29, 39, 10, 4, SILVER);
    g.px(10, 40, RED.l); g.px(37, 40, RED.l);

    // 腰フロントアーマー（3分割）
    g.armorBox(17, 25 + bob, 14, 5, GOLD);
    g.armorBox(22, 25 + bob, 4, 5, RED);
    g.px(23, 27 + bob, GOLD.w);

    // 3. 立体的な胸部装甲＋多面エメラルドコア＋金ダクト
    g.armorBox(16, 15 + bob, 16, 11, RED);
    g.line(17, 16 + bob, 30, 16 + bob, GOLD.l, 1);
    // 左右の金排気ダクト
    g.rect(18, 19 + bob, 3, 4, GOLD.m); g.px(19, 20 + bob, OUTLINE); g.px(19, 22 + bob, OUTLINE);
    g.rect(27, 19 + bob, 3, 4, GOLD.m); g.px(28, 20 + bob, OUTLINE); g.px(28, 22 + bob, OUTLINE);
    // 中央エメラルドクリスタル
    g.poly([[24, 17 + bob], [27, 21 + bob], [24, 25 + bob], [21, 21 + bob]], EMERALD.d);
    g.poly([[24, 18 + bob], [26, 21 + bob], [24, 24 + bob], [22, 21 + bob]], EMERALD.l);
    g.px(23, 20 + bob, "#ffffff");
    if (atk || f1) g.spark(24, 21 + bob, "#70ffba", !!atk);

    // 4. 巨大ウイング肩アーマー＆白銀の腕＆赤籠手
    g.shadePoly([[9, 12 + bob], [19, 14 + bob], [17, 22 + bob], [8, 19 + bob]], RED);
    g.line(10, 13 + bob, 18, 15 + bob, GOLD.l, 1);
    g.line(9, 18 + bob, 16, 20 + bob, GOLD.m, 1);
    g.armorBox(9, 21 + bob, 6, 5, SILVER);
    g.armorBox(9, 25 + bob, 7, 6, RED);
    g.line(10, 29 + bob, 14, 29 + bob, GOLD.l, 1);

    const rx = atk ? 36 : grd ? 28 : 33;
    g.shadePoly([[29, 14 + bob], [39, 12 + bob], [40, 19 + bob], [31, 22 + bob]], RED);
    g.line(30, 15 + bob, 38, 13 + bob, GOLD.l, 1);
    g.line(32, 20 + bob, 39, 18 + bob, GOLD.m, 1);
    g.armorBox(rx, 21 + bob - atk * 2, 6, 5, SILVER);
    g.armorBox(rx, 25 + bob - atk * 2, 7, 6, RED);
    g.line(rx + 1, 29 + bob - atk * 2, rx + 5, 29 + bob - atk * 2, GOLD.l, 1);
    if (atk) g.spark(rx + 7, 27 + bob, GOLD.l, true);

    // 5. ヒーローロボ頭部（白兜＋赤顎＋緑ツインアイ＋黄金V字ブレードアンテナ）
    const hy = 8 + bob;
    g.armorBox(20, hy, 8, 7, SILVER);
    g.rect(21, hy + 2, 6, 2, OUTLINE);
    g.px(22, hy + 2, "#70ffba"); g.px(25, hy + 2, "#70ffba");
    g.px(23, hy + 5, RED.m); g.px(24, hy + 5, RED.m);
    // 黄金V字ブレードアンテナ（影付き立体）
    g.limb(24, hy + 1, 15, hy - 5, GOLD, 2);
    g.limb(24, hy + 1, 33, hy - 5, GOLD, 2);
    g.rect(23, hy - 1, 2, 3, RED.m); g.px(23, hy - 1, RED.l);
    if (f1 || atk) g.spark(24, hy - 2, GOLD.l, false);

    return g.render({ cx: 24, rx: 16, ry: 2 });
  }

  // =========================================================================
  // 13. lion — 翠たてがみの白獅子
  // =========================================================================
  function drawLion(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const bob = f1 ? 1 : 0;

    g.limb(15, 29, 7, 24 + f1 * 2, EMERALD, 2);
    g.shadeEll(6, 23 + f1 * 2, 3, 2.5, EMERALD);

    g.limb(17, 32, 14, 41, SILVER, 3);
    g.limb(21, 32, 20, 41, IVORY, 3);
    g.limb(29, 31, 33 + atk * 3, 41 - atk * 4, IVORY, 3);
    g.armorBox(12, 39, 5, 4, GOLD); g.armorBox(31 + atk * 3, 39 - atk * 4, 5, 4, GOLD);
    g.shadeEll(24, 29 + bob, 9.6, 6, IVORY, OUTLINE);

    // 顔の周囲を力強く囲む翠のたてがみ
    const sw = f1 ? -2 : 0;
    g.shadeEll(29, 21 + bob, 8.6, 8.4, EMERALD, OUTLINE);
    g.shadePoly([[28, 12 + bob], [16 + sw, 11 + bob], [15 + sw, 22 + bob], [22, 29 + bob], [33, 26 + bob]], EMERALD);
    g.line(19 + sw, 15 + bob, 27, 13 + bob, EMERALD.l, 1);
    g.line(18 + sw, 20 + bob, 25, 19 + bob, EMERALD.l, 1);

    const hx = 32 + atk * 2, hy = 17 + bob;
    g.shadeEll(hx, hy + 2, 4.8, 4.2, IVORY, OUTLINE);
    g.shadeEll(hx + 3, hy + 3, 3, 2.2, IVORY);
    if (atk) {
      g.rect(hx + 3, hy + 4, 4, 3, CRIMSON.d);
      g.px(hx + 5, hy + 4, "#ffffff");
    }
    g.line(hx - 1, hy - 1, hx + 4, hy - 2, GOLD.l, 1);
    g.px(hx + 2, hy + 1, GOLD.l); g.px(hx + 3, hy + 1, "#ffffff");

    return g.render({ cx: 24, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 14. shadow — 紅蓮/闇の魔竜
  // =========================================================================
  function drawShadow(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const bob = f1 ? -2 : 0;
    const wu = f1 ? -4 : atk ? -5 : pose === "guard" ? 5 : 0;
    const DARK = { dd: "#160829", d: "#2d1252", m: "#5c2099", l: "#b344d6", w: "#ffb3f6" };

    g.shadePoly([[21, 21 + bob], [10, 5 + wu], [2, 13 + wu], [6, 26 + bob], [19, 27 + bob]], DARK);
    g.line(21, 20 + bob, 10, 5 + wu, "#db4cd9", 2);
    g.line(6, 16 + wu, 14, 21 + bob, "#ff78f0", 1);

    g.limb(18, 35, 9, 39 + f1, DARK, 3);
    g.limb(9, 39 + f1, 5, 34 - f1, DARK, 2);
    g.spark(5, 33 - f1, "#ff5ce6", false);

    g.shadeEll(24, 30 + bob, 7.6, 6.1, DARK, OUTLINE);
    g.limb(20, 35, 18, 41, DARK, 3);
    g.limb(28, 34, 31 + atk, 41, DARK, 3);
    g.px(16, 42, "#ff78f0"); g.px(29 + atk, 42, "#ff78f0");
    g.spark(28, 29 + bob, "#ff5ce6", true);

    const hx = 32 + atk * 2, hy = 15 + bob;
    g.limb(25, 25 + bob, hx - 1, hy + 4, DARK, 5);
    g.shadeEll(hx, hy + 2, 5.4, 3.9, DARK, OUTLINE);
    g.line(hx - 2, hy - 1, hx - 8, hy - 6, "#c938c7", 2);
    g.line(hx, hy - 2, hx - 4, hy - 7, "#ff78f0", 1);
    g.px(hx + 2, hy + 1, "#ff5ce6"); g.px(hx + 3, hy + 1, "#ffffff");
    if (atk) {
      g.line(hx + 2, hy + 4, hx + 8, hy + 6, DARK.d, 2);
      g.spark(hx + 8, hy + 3, "#ff5ce6", true);
    } else {
      g.line(hx + 2, hy + 4, hx + 7, hy + 4, DARK.dd, 2);
    }

    return g.render({ cx: 24, rx: 15, ry: 2 });
  }

  // =========================================================================
  // 15. griffin — 雷光の翼獣
  // =========================================================================
  function drawGriffin(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const bob = f1 ? -2 : 0;
    const wu = f1 ? -4 : atk ? -5 : pose === "guard" ? 5 : 0;

    g.shadePoly([[23, 23 + bob], [10, 5 + wu], [3, 15 + wu], [9, 26 + bob], [22, 26 + bob]], IVORY);
    g.line(18, 17 + Math.round(wu / 2), 8, 12 + wu, GOLD.l, 2);
    g.line(16, 21 + Math.round(wu / 3), 8, 19 + wu, SILVER.m, 1);

    g.limb(15, 30, 8, 25 + f1 * 2, GOLD, 2);
    g.shadeEll(7, 24 + f1 * 2, 2.5, 2, GOLD);
    g.limb(17, 32, 14, 41, GOLD, 3);
    g.limb(20, 32, 19, 41, GOLD, 2);
    g.limb(29, 31, 33 + atk * 3, 41 - atk * 5, GOLD, 3);
    g.rect(32 + atk * 3, 40 - atk * 5, 4, 2, IVORY.w);
    g.shadeEll(24, 29 + bob, 9, 5.6, GOLD, OUTLINE);

    const hx = 32 + atk * 2, hy = 16 + bob;
    g.shadeEll(29, 23 + bob, 5.2, 5, IVORY, OUTLINE);
    g.shadeEll(hx, hy + 2, 4.9, 3.9, IVORY, OUTLINE);
    g.shadePoly([[hx + 3, hy], [hx + 9 + atk, hy + 2], [hx + 6 + atk, hy + 4], [hx + 3, hy + 3]], GOLD);
    g.px(hx + 2, hy + 1, OUTLINE); g.px(hx + 3, hy + 1, "#64ffec");

    if (f1 || atk) {
      g.spark(39 + atk, 14, GOLD.l, !!atk);
      g.spark(13, 35, "#84c5ff", false);
    }

    return g.render({ cx: 24, rx: 14, ry: 2 });
  }

  // =========================================================================
  // 16. ship — 海賊船（艦隊の援護）
  // =========================================================================
  function drawShip(pose) {
    const g = makeCanvas();
    const f1 = pose === "idle1" ? 1 : 0;
    const atk = pose === "attack" ? 1 : 0;
    const bob = f1 ? 1 : 0;
    const HULL = { dd: "#1b142e", d: "#32254d", m: "#554273", l: "#8974a8", w: "#c2b4d9" };

    g.line(14, 15 + bob, 14, 34 + bob, "#59433d", 2);
    g.line(24, 8 + bob, 24, 34 + bob, "#59433d", 2);
    g.line(33, 14 + bob, 33, 34 + bob, "#59433d", 2);

    g.line(24, 8 + bob, 16, 7 + bob + f1, CRIMSON.m, 2);
    g.line(14, 15 + bob, 9, 14 + bob - f1, CRIMSON.l, 1);

    const puff = f1 || atk ? 2 : 0;
    g.shadePoly([[10, 19 + bob], [19 + puff, 20 + bob], [18 + puff, 31 + bob], [9, 30 + bob]], CRIMSON);
    g.shadePoly([[19, 13 + bob], [31 + puff, 15 + bob], [29 + puff, 31 + bob], [18, 29 + bob]], CRIMSON);
    g.line(24 + Math.round(puff / 2), 18 + bob, 24 + Math.round(puff / 2), 26 + bob, GOLD.l, 1);
    g.line(21 + Math.round(puff / 2), 22 + bob, 27 + Math.round(puff / 2), 22 + bob, GOLD.l, 1);
    g.px(24 + Math.round(puff / 2), 22 + bob, "#ffffff");
    g.shadePoly([[31, 18 + bob], [39 + puff, 21 + bob], [36 + puff, 31 + bob], [30, 29 + bob]], CRIMSON);

    g.shadePoly([[7, 29 + bob], [39, 31 + bob], [36, 41 + bob], [11, 41 + bob]], HULL);
    g.line(8, 30 + bob, 39, 32 + bob, GOLD.m, 1);
    g.line(10, 35 + bob, 37, 36 + bob, HULL.dd, 1);
    g.line(11, 38 + bob, 36, 38 + bob, GOLD.m, 1);
    g.limb(38, 31 + bob, 44, 26 + bob, GOLD, 2);
    for (const wx of [15, 21, 27, 33]) {
      g.rect(wx, 33 + bob, 2, 2, atk ? "#ff6836" : GOLD.l);
      g.px(wx, 33 + bob, "#ffffff");
    }
    if (atk) g.spark(36, 34 + bob, "#ff9c2a", true);

    for (let x = 9; x <= 38; x += 4) {
      g.px(x + (f1 ? 1 : 0), 42, "#84c5ff");
      g.px(x + 2 - (f1 ? 1 : 0), 42, "#ffffff");
    }

    return g.render(null);
  }

  const DRAWERS = {
    skeleton: drawSkeleton,
    wyrm: drawWyrm,
    stag: drawStag,
    birds: drawBirds,
    sun: drawSun,
    fox: drawFox,
    knight: drawKnight,
    doll: drawDoll,
    spear: drawSpear,
    mage: drawMage,
    bot: drawBot,
    mech: drawMech,
    lion: drawLion,
    shadow: drawShadow,
    griffin: drawGriffin,
    ship: drawShip
  };

  function buildCanvas(id, pose = "idle0", variant = 1) {
    const fn = DRAWERS[id] || DRAWERS.wyrm;
    return fn(pose, variant);
  }

  const POSES = ["idle0", "idle1", "attack", "guard"];

  globalThis.BON_COMPANION_SPRITES = {
    GRID,
    SCALE,
    CANVAS_SIZE: GRID * SCALE, // 96
    POSES,
    IDS: Object.keys(DRAWERS),
    buildCanvas
  };
})();
