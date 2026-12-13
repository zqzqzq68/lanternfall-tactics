// Canvas rendering for Lanternfall Tactics: dusk backdrop, painted terrain,
// movement and attack overlays that never hide the board, and a distinct
// vector silhouette for every class (shield, bow, pointed hat, lantern,
// spear, horns, knives, crossbow, hex orb, crowned greatsword).

import { COLS, ROWS, terrainCodeAt } from "./terrain-and-maps.js";
import { CLASSES } from "./unit-classes.js";

export const TILE = 64;
export const BOARD_X = 28;
export const BOARD_Y = 122;
export const PANEL_X = 820;
export const PANEL_W = 432;

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

// Deterministic per-tile variation so the meadow is not a flat checkerboard.
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const TILE_FILL = {
  ".": ["#7fae56", "#74a34e"], "R": ["#c9b183", "#bfa576"],
  "F": ["#4d7a44", "#456f3d"], "H": ["#a8a06a", "#9c945f"],
  "=": ["#8a6a44", "#7d603c"], "~": ["#3d7ea6", "#357293"],
  "T": ["#9a8f7a", "#8d8270"], "S": ["#8fae6a", "#83a25f"],
  "^": ["#6b6f7d", "#606472"],
};

function drawTerrainTile(ctx, code, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const fills = TILE_FILL[code];
  ctx.fillStyle = fills[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  const r = hash2(x, y);

  if (code === ".") { // grass tufts and the odd wildflower
    ctx.strokeStyle = "rgba(46,84,32,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = px + 10 + hash2(x * 3 + i, y) * 44;
      const gy = py + 16 + hash2(x, y * 3 + i) * 36;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9);
      ctx.stroke();
    }
    if (r > 0.72) {
      ctx.fillStyle = r > 0.88 ? "#f2d06b" : "#e8e4f2";
      ctx.beginPath();
      ctx.arc(px + 14 + r * 36, py + 14 + r * 30, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (code === "F") { // three pines, dark trunks
    for (const [ox, oy, s] of [[18, 40, 1], [42, 34, 0.85], [30, 52, 0.7]]) {
      const cx = px + ox, cy = py + oy;
      ctx.fillStyle = "#5a4128";
      ctx.fillRect(cx - 2.5, cy - 4, 5, 10);
      ctx.fillStyle = "#2e5c33";
      for (let tier = 0; tier < 3; tier++) {
        const w = (22 - tier * 5) * s, top = cy - 8 - tier * 11 * s;
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, top);
        ctx.lineTo(cx + w / 2, top);
        ctx.lineTo(cx, top - 15 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (code === "H") { // contour arcs and a summit flag stone
    ctx.strokeStyle = "rgba(90,82,44,0.7)";
    ctx.lineWidth = 2.5;
    for (const rad of [24, 16, 8]) {
      ctx.beginPath();
      ctx.arc(px + 32, py + 40, rad, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = "#7a724e";
    ctx.beginPath();
    ctx.moveTo(px + 22, py + 44); ctx.lineTo(px + 32, py + 18); ctx.lineTo(px + 44, py + 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8b34b";
    ctx.fillRect(px + 31, py + 10, 2.5, 10);
    ctx.beginPath();
    ctx.moveTo(px + 33.5, py + 10); ctx.lineTo(px + 44, py + 13.5); ctx.lineTo(px + 33.5, py + 17);
    ctx.closePath(); ctx.fill();
  } else if (code === "~") { // animated current lines
    ctx.strokeStyle = "rgba(220,242,255,0.65)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18;
      const shift = Math.sin(time / 480 + x * 1.3 + i * 2.1) * 5;
      ctx.beginPath();
      ctx.moveTo(px + 6 + shift, wy);
      ctx.quadraticCurveTo(px + 22 + shift, wy - 5, px + 38 + shift, wy);
      ctx.quadraticCurveTo(px + 50 + shift, wy + 4, px + 58 + shift, wy);
      ctx.stroke();
    }
  } else if (code === "=") { // bridge planks and rails
    ctx.fillStyle = "#9c7a4e";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 15, TILE - 6, 11);
    ctx.strokeStyle = "#6e5230";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) ctx.strokeRect(px + 3, py + 4 + i * 15, TILE - 6, 11);
    ctx.fillStyle = "#5f4526";
    ctx.fillRect(px + 2, py + 2, 5, TILE - 4);
    ctx.fillRect(px + TILE - 7, py + 2, 5, TILE - 4);
  } else if (code === "R") { // cobble stones
    ctx.fillStyle = "rgba(120,102,70,0.5)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 12 + hash2(x + i, y * 2) * 42, py + 12 + hash2(x * 2, y + i) * 42,
        7, 5, r * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (code === "T") { // watch fort: crenellated tower
    ctx.fillStyle = "#7d7462";
    ctx.fillRect(px + 14, py + 18, 36, 38);
    ctx.fillStyle = "#948a74";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 13 + i * 10, py + 10, 7, 10);
    ctx.fillStyle = "#4c4638";
    ctx.fillRect(px + 27, py + 36, 10, 20);
    ctx.fillStyle = "#ffd977";
    ctx.fillRect(px + 29, py + 24, 6, 7);
    ctx.fillStyle = "#b04a4a";
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 46, py + 6); ctx.lineTo(px + 32, py + 10);
    ctx.closePath(); ctx.fill();
  } else if (code === "S") { // lantern shrine with a warm glow
    const glow = ctx.createRadialGradient(px + 32, py + 30, 2, px + 32, py + 30, 34);
    glow.addColorStop(0, "rgba(255,205,110,0.85)");
    glow.addColorStop(1, "rgba(255,205,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#6e6250";
    ctx.fillRect(px + 24, py + 44, 16, 6);
    ctx.fillRect(px + 29, py + 30, 6, 15);
    ctx.fillStyle = "#8a7c62";
    ctx.beginPath();
    ctx.moveTo(px + 18, py + 30); ctx.lineTo(px + 46, py + 30); ctx.lineTo(px + 32, py + 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffca66";
    ctx.beginPath(); ctx.arc(px + 32, py + 36, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (code === "^") { // crag peaks with snow
    ctx.fillStyle = "#565b68";
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 58); ctx.lineTo(px + 26, py + 12); ctx.lineTo(px + 44, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#454a56";
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 58); ctx.lineTo(px + 48, py + 24); ctx.lineTo(px + 62, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#eef2f7";
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 24); ctx.lineTo(px + 26, py + 12); ctx.lineTo(px + 32, py + 24);
    ctx.lineTo(px + 27, py + 20); ctx.lineTo(px + 24, py + 25);
    ctx.closePath(); ctx.fill();
  }
}

function drawUnitSilhouette(ctx, unit, cx, cy, scale) {
  const c = CLASSES[unit.cls];
  const s = scale * (unit.cls === "warden" ? 1.18 : 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // cloak / body
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(-15, -6, -7, -12);
  ctx.lineTo(7, -12); ctx.quadraticCurveTo(15, -6, 13, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.colour;
  ctx.beginPath();
  ctx.moveTo(-10, 20); ctx.quadraticCurveTo(-11, -4, -5, -10);
  ctx.lineTo(5, -10); ctx.quadraticCurveTo(11, -4, 10, 20);
  ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = unit.side === "hero" ? "#f0c8a0" : "#c8b8a8";
  ctx.beginPath(); ctx.arc(0, -17, 8, 0, Math.PI * 2); ctx.fill();

  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  if (unit.cls === "knight") { // helm plume, shield, sword
    ctx.strokeStyle = "#d63a3a";
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(8, -30, 11, -22); ctx.stroke();
    ctx.fillStyle = "#cfd6de";
    ctx.beginPath(); ctx.arc(0, -18, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e8b34b";
    ctx.beginPath();
    ctx.moveTo(-20, -8); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8);
    ctx.quadraticCurveTo(-13, 18, -20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#8a5a1d"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "#e8edf2"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(24, -14); ctx.stroke();
  } else if (unit.cls === "archer") { // hood and bow
    ctx.fillStyle = "#3d6b2e";
    ctx.beginPath(); ctx.arc(0, -18, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(13, -2, 17, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
    ctx.strokeStyle = "#f2ead8"; ctx.lineWidth = 1.4;
    const bx = 13 + 17 * Math.cos(Math.PI / 2.4), by = 17 * Math.sin(Math.PI / 2.4);
    ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(bx, -2 + by); ctx.stroke();
  } else if (unit.cls === "mage") { // pointed hat, ember staff
    ctx.fillStyle = "#5a2e6e";
    ctx.beginPath();
    ctx.moveTo(-11, -21); ctx.lineTo(11, -21); ctx.lineTo(2, -42);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, -23, 26, 4);
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(15, 20); ctx.lineTo(15, -18); ctx.stroke();
    ctx.fillStyle = "#ffb03a";
    ctx.beginPath(); ctx.arc(15, -23, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff0c0";
    ctx.beginPath(); ctx.arc(15, -23, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === "cleric") { // veil, raised lantern
    ctx.fillStyle = "#f7efda";
    ctx.beginPath(); ctx.arc(0, -17, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.strokeStyle = "#a8894a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(19, -12); ctx.stroke();
    const glow = ctx.createRadialGradient(20, -17, 1, 20, -17, 16);
    glow.addColorStop(0, "rgba(255,220,140,0.95)");
    glow.addColorStop(1, "rgba(255,220,140,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(20, -17, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffca66";
    ctx.fillRect(15.5, -22, 9, 11);
    ctx.strokeStyle = "#6e5230"; ctx.lineWidth = 1.8;
    ctx.strokeRect(15.5, -22, 9, 11);
  } else if (unit.cls === "lancer") { // crest helm, long spear
    ctx.fillStyle = "#cfd6de";
    ctx.beginPath(); ctx.arc(0, -18, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#5aa7d6";
    ctx.fillRect(-2, -31, 4, 8);
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(10, 22); ctx.lineTo(22, -26); ctx.stroke();
    ctx.fillStyle = "#e8edf2";
    ctx.beginPath();
    ctx.moveTo(22, -34); ctx.lineTo(26, -22); ctx.lineTo(19, -24);
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === "brute") { // horned helm, axe
    ctx.strokeStyle = "#e8e0cc"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-7, -22); ctx.quadraticCurveTo(-17, -26, -18, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -22); ctx.quadraticCurveTo(17, -26, 18, -16); ctx.stroke();
    ctx.fillStyle = "#5f4a3a";
    ctx.beginPath(); ctx.arc(0, -18, 9, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(13, 14); ctx.lineTo(20, -12); ctx.stroke();
    ctx.fillStyle = "#cfd6de";
    ctx.beginPath();
    ctx.moveTo(20, -18); ctx.quadraticCurveTo(32, -12, 29, 0);
    ctx.quadraticCurveTo(23, -4, 19, -4); ctx.closePath(); ctx.fill();
  } else if (unit.cls === "skirmisher") { // mask, twin knives
    ctx.fillStyle = "#33284a";
    ctx.fillRect(-8, -21, 16, 7);
    ctx.strokeStyle = "#e8edf2"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-22, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(22, -8); ctx.stroke();
  } else if (unit.cls === "arbalist") { // crossbow held level
    ctx.fillStyle = "#6e3350";
    ctx.beginPath(); ctx.arc(0, -18, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(20, -13); ctx.lineTo(20, 9); ctx.stroke();
    ctx.strokeStyle = "#f2ead8"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(20, -13); ctx.lineTo(8, -2); ctx.lineTo(20, 9); ctx.stroke();
  } else if (unit.cls === "hexer") { // antler circlet, venom orb
    ctx.strokeStyle = "#3a2e22"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-13, -36); ctx.moveTo(-10, -30); ctx.lineTo(-17, -32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -24); ctx.lineTo(13, -36); ctx.moveTo(10, -30); ctx.lineTo(17, -32); ctx.stroke();
    ctx.fillStyle = "#7fe8c8";
    ctx.beginPath(); ctx.arc(17, -10, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#eafff6";
    ctx.beginPath(); ctx.arc(15, -12, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === "warden") { // crown, greatsword point-down
    ctx.fillStyle = "#e8b34b";
    ctx.beginPath();
    ctx.moveTo(-10, -23); ctx.lineTo(-10, -32); ctx.lineTo(-4, -26);
    ctx.lineTo(0, -34); ctx.lineTo(4, -26); ctx.lineTo(10, -32); ctx.lineTo(10, -23);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8edf2"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(17, -16); ctx.lineTo(17, 16); ctx.stroke();
    ctx.strokeStyle = "#e8b34b"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(9, -12); ctx.lineTo(25, -12); ctx.stroke();
    ctx.fillStyle = "#d63a3a";
    ctx.beginPath(); ctx.arc(17, -17, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, time) {
  const { px, py } = tileCenter(unit.px, unit.py);
  const bob = unit.dead ? 0 : Math.sin(time / 420 + unit.id * 1.7) * 1.6;
  const cy = py + 4 + bob;
  // ground shadow and side ring
  ctx.fillStyle = "rgba(20,26,18,0.35)";
  ctx.beginPath(); ctx.ellipse(px, py + 25, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  const isCurrent = state.currentId === unit.id && !unit.dead;
  ctx.strokeStyle = unit.side === "hero" ? "#ffd977" : "#ff7a6b";
  ctx.lineWidth = isCurrent ? 3.4 : 2;
  ctx.globalAlpha = unit.acted && !isCurrent ? 0.35 : 0.95;
  ctx.beginPath(); ctx.ellipse(px, py + 25, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (isCurrent) { // pulsing activation halo
    const pulse = 24 + Math.sin(time / 160) * 3;
    ctx.strokeStyle = "rgba(255,240,190,0.9)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(px, py + 25, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = unit.acted && !isCurrent ? 0.55 : 1;
  if (unit.flash > 0) {
    ctx.fillStyle = "rgba(255,80,60," + (unit.flash * 0.45) + ")";
    ctx.beginPath(); ctx.arc(px, cy - 6, 27, 0, Math.PI * 2); ctx.fill();
  }
  drawUnitSilhouette(ctx, unit, px, cy, 1);
  ctx.globalAlpha = 1;

  // status pips: guard shield, poison drop, slowed boot
  let pipX = px - 20;
  const pip = (draw) => { draw(pipX, py - 30); pipX += 13; };
  if (unit.guard > 0) pip((x, y) => {
    ctx.fillStyle = "#ffd977";
    ctx.beginPath();
    ctx.moveTo(x, y - 6); ctx.lineTo(x + 9, y - 6); ctx.lineTo(x + 9, y + 2);
    ctx.quadraticCurveTo(x + 4.5, y + 8, x, y + 2); ctx.closePath(); ctx.fill();
  });
  if (unit.poison > 0) pip((x, y) => {
    ctx.fillStyle = "#7fe8c8";
    ctx.beginPath();
    ctx.moveTo(x + 4.5, y - 7);
    ctx.quadraticCurveTo(x + 10, y + 2, x + 4.5, y + 6);
    ctx.quadraticCurveTo(x - 1, y + 2, x + 4.5, y - 7);
    ctx.fill();
  });
  if (unit.slowed) pip((x, y) => {
    ctx.fillStyle = "#b8c8e8";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText("SLOW", x - 4, y + 4);
  });

  // HP bar with numbers, readable when the screenshot is shrunk
  const bw = 46, bx = px - bw / 2, by = py + 30;
  ctx.fillStyle = "rgba(12,16,28,0.82)";
  ctx.fillRect(bx - 1.5, by - 1.5, bw + 3, 12);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#7fc46a" : frac > 0.25 ? "#e8b34b" : "#e2503a";
  ctx.fillRect(bx, by, bw * frac, 9);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(unit.hp + "/" + unit.maxHp, px, by + 8.5);
  ctx.textAlign = "left";
}

export function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, "#26335c");
  grad.addColorStop(0.55, "#1a2444");
  grad.addColorStop(1, "#101830");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  // distant lanterns drifting up the dusk
  for (let i = 0; i < 26; i++) {
    const lx = hash2(i, 7) * 1280;
    const ly = ((hash2(i, 13) * 800 + state.time / 90 * (0.4 + hash2(i, 3))) % 820) - 10;
    ctx.fillStyle = "rgba(255,205,110," + (0.25 + hash2(i, 5) * 0.5) + ")";
    ctx.beginPath(); ctx.arc(lx, ly, 2 + hash2(i, 11) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBoard(ctx, state) {
  const { map, time } = state;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  // wooden frame
  ctx.fillStyle = "#4c3822";
  ctx.fillRect(BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20);
  ctx.fillStyle = "#5f472c";
  ctx.fillRect(BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, terrainCodeAt(map, x, y), x, y, time);
  }

  // grid lines, light enough to read terrain through
  ctx.strokeStyle = "rgba(24,32,20,0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(BOARD_X + x * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE);
  }
  ctx.stroke();

  // movement overlay (blue) then attack overlay (red), translucent
  const overlay = (tiles, fill, stroke) => {
    for (const t of tiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = fill;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  };
  if (state.moveTiles) overlay(state.moveTiles, "rgba(70,150,255,0.34)", "rgba(150,205,255,0.85)");
  if (state.attackTiles) overlay(state.attackTiles, "rgba(255,70,55,0.32)", "rgba(255,150,130,0.9)");
  if (state.abilityTiles) overlay(state.abilityTiles, "rgba(255,180,60,0.36)", "rgba(255,220,140,0.95)");
  if (state.pathTiles && state.pathTiles.length > 1) { // dotted planned path
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    for (const t of state.pathTiles) {
      const { px, py } = tileCenter(t.x, t.y);
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // keyboard / mouse cursor
  const cur = state.cursor;
  if (cur) {
    const px = BOARD_X + cur.x * TILE, py = BOARD_Y + cur.y * TILE;
    ctx.strokeStyle = "#fff3c8";
    ctx.lineWidth = 3;
    const c = 13;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1],
                                    [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
    }
    ctx.stroke();
  }

  const sorted = state.units.filter((u) => !u.dead).slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, state, unit, time);

  // particles (sparks, embers, heal motes)
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // floating combat text
  ctx.textAlign = "center";
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = "bold " + f.size + "px Georgia, serif";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(10,12,24,0.85)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  ctx.restore();
}

// The initiative strip across the top: every living unit in activation
// order, the acting one lit and enlarged, spent ones dimmed.
export function drawTurnOrder(ctx, state) {
  const order = state.orderUnits;
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillStyle = "#cbbd97";
  ctx.fillText("TURN ORDER", BOARD_X, 84);
  ctx.font = "italic 11.5px Georgia, serif";
  ctx.fillText("fastest first", BOARD_X, 100);
  const startX = BOARD_X + 92;
  const slot = Math.min(56, (PANEL_X - startX - 8) / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const cx = startX + i * slot + slot / 2;
    const isCurrent = state.currentId === unit.id;
    const cy = isCurrent ? 86 : 90;
    ctx.globalAlpha = unit.acted && !isCurrent ? 0.38 : 1;
    ctx.fillStyle = isCurrent ? "rgba(255,217,119,0.28)" : "rgba(255,255,255,0.07)";
    ctx.strokeStyle = unit.side === "hero" ? "#ffd977" : "#ff7a6b";
    ctx.lineWidth = isCurrent ? 2.6 : 1.4;
    const r = isCurrent ? 21 : 17;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawUnitSilhouette(ctx, unit, cx, cy + 9, isCurrent ? 0.62 : 0.5);
    ctx.globalAlpha = 1;
    if (i < order.length - 1) {
      ctx.fillStyle = "rgba(243,233,210,0.55)";
      ctx.font = "bold 14px Georgia, serif";
      ctx.fillText("›", cx + slot / 2 - 3, cy + 5);
    }
  });
}
