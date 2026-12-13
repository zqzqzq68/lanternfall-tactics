// The right-hand panel and full-screen overlays of Lanternfall Tactics:
// mission objective, the acting unit's card, the damage forecast a player
// reads before committing, action buttons, the battle log, and the title,
// help, victory and defeat screens. Buttons are described here and hit
// tested by main.js against the same rectangles.

import { PANEL_X, PANEL_W } from "./board-renderer.js";
import { CLASSES } from "./unit-classes.js";
import { terrainAt } from "./terrain-and-maps.js";

export const BUTTONS = [
  { id: "attack",  label: "⚔ Attack",        key: "F" },
  { id: "ability", label: "✦ Ability",       key: "A" },
  { id: "wait",    label: "◷ Wait / End",    key: "E" },
  { id: "help",    label: "? How to play",   key: "H" },
];

export function buttonRect(index) {
  const bw = (PANEL_W - 24) / 2;
  return {
    x: PANEL_X + 8 + (index % 2) * (bw + 8),
    y: 588 + Math.floor(index / 2) * 52,
    w: bw, h: 44,
  };
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", cy = y;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, cy); cy += lineHeight; }
  return cy;
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = "rgba(18,24,46,0.88)";
  ctx.strokeStyle = "rgba(243,233,210,0.35)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = "#ffd977";
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText(title, x + 16, y + 26);
  }
}

export function drawHeader(ctx, state) {
  ctx.fillStyle = "#f7edd2";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText("🏮 Lanternfall Tactics", 28, 44);
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillStyle = "#cbbd97";
  ctx.fillText(state.map.title + "   ·   Round " + state.round, 30, 68);
  const heroes = state.units.filter((u) => !u.dead && u.side === "hero").length;
  const foes = state.units.filter((u) => !u.dead && u.side === "foe").length;
  ctx.font = "bold 17px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd977";
  ctx.fillText("Heroes " + heroes, 1252, 40);
  ctx.fillStyle = "#ff9a8a";
  ctx.fillText("Raiders " + foes, 1252, 64);
  ctx.textAlign = "left";
}

function statLine(ctx, x, y, label, value) {
  ctx.fillStyle = "#a99c7c";
  ctx.font = "13px Georgia, serif";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "#f7edd2";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText(String(value), x + 52, y);
}

export function drawSidePanel(ctx, state) {
  const x = PANEL_X;
  // Objective
  panelBox(ctx, x, 122, PANEL_W, 74, "🎯 Objective — defeat every raider");
  ctx.fillStyle = "#e8dcbc";
  ctx.font = "15px Georgia, serif";
  wrap(ctx, state.map.objective, x + 16, 172, PANEL_W - 32, 19);

  // Acting / inspected unit card
  const unit = state.inspectUnit || state.currentUnit;
  panelBox(ctx, x, 206, PANEL_W, 252, null);
  if (unit) {
    const c = CLASSES[unit.cls];
    ctx.fillStyle = unit.side === "hero" ? "#ffd977" : "#ff9a8a";
    ctx.font = "bold 23px Georgia, serif";
    ctx.fillText(unit.name, x + 16, 240);
    ctx.font = "italic 15px Georgia, serif";
    ctx.fillStyle = "#cbbd97";
    ctx.fillText(c.name + " · " + c.weapon +
      (unit.side === "hero" ? " · your unit" : " · enemy"), x + 16, 262);
    // HP bar
    const bw = PANEL_W - 32;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(x + 16, 274, bw, 16);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? "#7fc46a" : frac > 0.25 ? "#e8b34b" : "#e2503a";
    ctx.fillRect(x + 16, 274, bw * frac, 16);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("HP " + unit.hp + " / " + unit.maxHp, x + PANEL_W / 2, 287);
    ctx.textAlign = "left";
    statLine(ctx, x + 16, 316, "ATK", unit.atk);
    statLine(ctx, x + 122, 316, "DEF", unit.def + (unit.guard ? " +" + unit.guard : ""));
    statLine(ctx, x + 228, 316, "SPD", unit.spd);
    statLine(ctx, x + 16, 340, "MOVE", unit.slowed ? Math.ceil(unit.mov / 2) + " (slowed)" : unit.mov);
    statLine(ctx, x + 150, 340, "RANGE", unit.range[0] + "–" + unit.range[1]);
    const ground = terrainAt(state.map, unit.x, unit.y);
    ctx.fillStyle = "#a99c7c";
    ctx.font = "13px Georgia, serif";
    ctx.fillText("Ground", x + 252, 340);
    ctx.fillStyle = "#f7edd2";
    ctx.font = "bold 14px Georgia, serif";
    ctx.fillText(ground.name, x + 304, 340);
    ctx.fillStyle = "#ffd977";
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText("✦ " + c.ability.name +
      (unit.cooldown > 0 ? "  (ready in " + unit.cooldown + ")" : "  (ready)"), x + 16, 368);
    ctx.fillStyle = "#e8dcbc";
    ctx.font = "14px Georgia, serif";
    wrap(ctx, c.ability.text, x + 16, 390, PANEL_W - 32, 18);
    ctx.fillStyle = "#a99c7c";
    ctx.font = "italic 13.5px Georgia, serif";
    wrap(ctx, c.blurb, x + 16, 430, PANEL_W - 32, 17);
  }

  // Forecast or phase prompt
  drawForecastOrPrompt(ctx, state);

  // Buttons
  BUTTONS.forEach((button, i) => {
    const r = buttonRect(i);
    const enabled = state.buttonEnabled[button.id];
    ctx.fillStyle = enabled ? "rgba(232,179,75,0.92)" : "rgba(255,255,255,0.10)";
    ctx.strokeStyle = enabled ? "#ffe9b0" : "rgba(243,233,210,0.25)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = enabled ? "#2a1e08" : "#8d8266";
    ctx.font = "bold 16px Georgia, serif";
    ctx.textAlign = "center";
    let label = button.label;
    if (button.id === "ability" && state.currentUnit) {
      label = "✦ " + CLASSES[state.currentUnit.cls].ability.name;
    }
    ctx.fillText(label + "  [" + button.key + "]", r.x + r.w / 2, r.y + 28);
    ctx.textAlign = "left";
  });

  // Battle log
  const logY = 712;
  panelBox(ctx, x, logY - 14, PANEL_W, 96, null);
  ctx.fillStyle = "#ffd977";
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillText("📜 Battle log", x + 14, logY + 8);
  ctx.font = "13.5px Georgia, serif";
  state.log.slice(-3).forEach((line, i) => {
    ctx.fillStyle = i === 2 ? "#f7edd2" : "#b3a582";
    ctx.fillText(line.length > 58 ? line.slice(0, 57) + "…" : line, x + 14, logY + 30 + i * 19);
  });
}

function drawForecastOrPrompt(ctx, state) {
  const x = PANEL_X, y = 466;
  panelBox(ctx, x, y, PANEL_W, 112, null);
  const f = state.forecastInfo;
  if (f) {
    ctx.fillStyle = "#ff9a8a";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText("⚔ " + f.attackerName + "  →  " + f.defenderName, x + 16, y + 30);
    ctx.fillStyle = "#f7edd2";
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillText(f.damage + " damage", x + 16, y + 60);
    ctx.font = "15px Georgia, serif";
    ctx.fillText("Hit " + f.hit + "%   ·   Crit " + f.crit + "%" +
      (f.terrainDef ? "   ·   " + f.terrainName + " −" + f.terrainDef : ""), x + 150, y + 60);
    ctx.fillStyle = "#e8dcbc";
    ctx.font = "14.5px Georgia, serif";
    const counterText = f.counter
      ? "Counter: " + f.counter.damage + " damage at " + f.counter.hit + "% — position matters."
      : "No counterattack from that range. A clean strike.";
    wrap(ctx, (f.note ? f.note + " " : "") + counterText, x + 16, y + 86, PANEL_W - 32, 18);
  } else {
    ctx.fillStyle = "#ffd977";
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText(state.phaseTitle, x + 16, y + 30);
    ctx.fillStyle = "#e8dcbc";
    ctx.font = "14.5px Georgia, serif";
    wrap(ctx, state.phaseHint, x + 16, y + 56, PANEL_W - 32, 19);
  }
}

export function drawBottomBar(ctx, state) {
  ctx.fillStyle = "rgba(18,24,46,0.88)";
  ctx.strokeStyle = "rgba(243,233,210,0.3)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(28, 712, 768, 70, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e8dcbc";
  ctx.font = "15px Georgia, serif";
  const cursorInfo = state.cursorInfo || "";
  ctx.fillText(cursorInfo.length > 104 ? cursorInfo.slice(0, 103) + "…" : cursorInfo, 46, 742);
  ctx.fillStyle = "#a99c7c";
  ctx.font = "13px Georgia, serif";
  ctx.fillText("Mouse: click tiles & buttons · Arrow keys: cursor · Enter: confirm · F attack · A ability · E wait · Esc cancel · H help · M mute",
    46, 772);
}

function dimScreen(ctx) {
  ctx.fillStyle = "rgba(8,11,24,0.72)";
  ctx.fillRect(0, 0, 1280, 800);
}

export function drawTitleScreen(ctx, state) {
  dimScreen(ctx);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7edd2";
  ctx.font = "bold 64px Georgia, serif";
  ctx.fillText("🏮 Lanternfall Tactics", 640, 170);
  ctx.font = "italic 22px Georgia, serif";
  ctx.fillStyle = "#ffd977";
  ctx.fillText("Hold the Sunken Ford — five lantern-bearers against the raider host", 640, 212);
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = "#e8dcbc";
  const lines = [
    "Units act in speed order, shown across the top. On a hero's turn, move on the blue tiles,",
    "then attack a red-marked foe — the forecast panel shows damage, hit chance and the counter.",
    "Forests and forts protect, hills hit harder, shrines heal, and the river only crosses at the bridge.",
    "Every hero has a signature ability. Defeat every raider to win the map; lose all five and the lanterns go out.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 268 + i * 28));
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillStyle = "#f7edd2";
  ctx.fillText("Choose a mission:", 640, 428);
  state.missionCards.forEach((card, i) => {
    const cx = 640 + (i - 1) * 330;
    const selected = state.missionIndex === i;
    ctx.fillStyle = selected ? "rgba(232,179,75,0.95)" : "rgba(255,255,255,0.10)";
    ctx.strokeStyle = selected ? "#ffe9b0" : "rgba(243,233,210,0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 150, 452, 300, 118, 14);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = selected ? "#2a1e08" : "#f7edd2";
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillText(card.title, cx, 492);
    ctx.font = "14.5px Georgia, serif";
    ctx.fillText(card.detail, cx, 520);
    ctx.font = "bold 15px Georgia, serif";
    ctx.fillText("Press " + (i + 1) + " or click", cx, 548);
  });
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#a99c7c";
  ctx.fillText("Keyboard + mouse · Enter starts the chosen mission · H for the full rules", 640, 640);
  ctx.textAlign = "left";
}

export function drawHelpOverlay(ctx) {
  dimScreen(ctx);
  ctx.fillStyle = "rgba(18,24,46,0.97)";
  ctx.strokeStyle = "rgba(243,233,210,0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(290, 90, 700, 620, 16);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd977";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("How to play Lanternfall Tactics", 330, 148);
  ctx.fillStyle = "#e8dcbc";
  ctx.font = "16.5px Georgia, serif";
  const lines = [
    "• Turn order: units activate by SPD, fastest first (strip at the top).",
    "• Move: blue tiles are reachable this turn; terrain costs movement,",
    "   forests and hills cost 2, the river cannot be entered at all.",
    "• Attack: red tiles are in weapon range. Hover a foe to read the",
    "   forecast — damage, hit %, crit % and the counterattack you will take.",
    "• Terrain: Pinewood +2 DEF/+20 avoid · High Hill +2 damage dealt ·",
    "   Watch Fort +3 DEF and heals 6 · Lantern Shrine heals 4 each round.",
    "• Abilities (A): Bulwark guard, Rain of Arrows, Emberfall 3×3,",
    "   Mend heal, Piercing Charge line — each on a cooldown.",
    "• Enemy tricks: poison, movement-slowing cuts, armour-crushing blows",
    "   and the Warden's arc that hits everyone standing beside him.",
    "• Win by defeating every raider. Lose if all five heroes fall.",
    "",
    "Keys: Arrow keys move the cursor · Enter confirm · F attack · A ability ·",
    "E wait/end turn · Esc cancel · H help · M mute · R restart map.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 330, 196 + i * 30));
  ctx.fillStyle = "#a99c7c";
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillText("Press H or Esc to return to the battle.", 330, 676);
}

export function drawEndScreen(ctx, state) {
  dimScreen(ctx);
  ctx.textAlign = "center";
  const won = state.screen === "victory";
  ctx.fillStyle = won ? "#ffd977" : "#ff9a8a";
  ctx.font = "bold 62px Georgia, serif";
  ctx.fillText(won ? "🏮 The Lanterns Still Burn" : "🌑 The Lanterns Go Out", 640, 300);
  ctx.font = "20px Georgia, serif";
  ctx.fillStyle = "#e8dcbc";
  ctx.fillText(state.endLine, 640, 352);
  ctx.font = "17px Georgia, serif";
  ctx.fillText("Rounds fought: " + state.round +
    "   ·   Heroes standing: " + state.units.filter((u) => !u.dead && u.side === "hero").length +
    " / 5   ·   Raiders defeated: " + state.foesDefeated, 640, 396);
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillStyle = "#f7edd2";
  ctx.fillText(won && state.missionIndex < 2
    ? "Press Enter for the next mission · R to replay this map"
    : "Press Enter to return to the mission select · R to replay", 640, 462);
  ctx.textAlign = "left";
}
