// Lanternfall Tactics — game state, turn flow and input.
// Five heroes and a raider host activate in speed order on a 12x9 grid.
// A hero activation is: move on the blue tiles (or stay), then attack,
// use the signature ability, or wait. The forecast panel always shows
// damage, hit chance, crit chance and the counterattack before a blow
// is committed. Enemies run the planner in enemy-ai.js.

import { MISSIONS, terrainAt } from "./terrain-and-maps.js";
import { CLASSES, HERO_NAMES, makeUnit } from "./unit-classes.js";
import {
  forecast, inRangeBand, living, manhattan, rangeTiles,
  reachableTiles, resolveStrike, turnOrder, unitAt,
} from "./combat-rules.js";
import { planEnemyTurn } from "./enemy-ai.js";
import {
  drawBackdrop, drawBoard, drawTurnOrder, pixelToTile, tileCenter,
} from "./board-renderer.js";
import {
  BUTTONS, buttonRect, drawBottomBar, drawEndScreen, drawHeader,
  drawHelpOverlay, drawSidePanel, drawTitleScreen,
} from "./hud-panels.js";
import { sfx, toggleMute, wakeAudio } from "./sound-synth.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
document.getElementById("fallback").remove();

const params = new URLSearchParams(location.search);
let rngState = (Number(params.get("seed")) || 20261213) >>> 0;
function rng() { // mulberry32: same seed, same battle
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const state = {
  screen: "title", missionIndex: 0, map: MISSIONS[0], units: [],
  round: 1, orderUnits: [], turnIdx: 0, currentId: null, currentUnit: null,
  phase: "move", moveTiles: null, attackTiles: null, abilityTiles: null,
  pathTiles: null, cursor: { x: 4, y: 3 }, inspectUnit: null,
  forecastInfo: null, phaseTitle: "", phaseHint: "", cursorInfo: "",
  log: [], floaters: [], particles: [], shake: 0, time: 0,
  help: false, foesDefeated: 0, endLine: "",
  buttonEnabled: { attack: false, ability: false, wait: false, help: true },
  missionCards: [
    { title: "I · Sunken Ford", detail: "Bridge, river, 7 raiders" },
    { title: "II · Pinewood Ambush", detail: "Forest lanes, 8 raiders" },
    { title: "III · The Last Lantern", detail: "Twin shrines, 8 raiders" },
  ],
};

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

function floater(unit, text, colour, size = 21) {
  const { px, py } = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: px, y: py - 34, text, colour, size, life: 1.5 });
}

function burst(unit, colour, count = 16, speed = 2.4) {
  const { px, py } = tileCenter(unit.x, unit.y);
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, v = (0.4 + rng()) * speed;
    state.particles.push({
      x: px, y: py - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      r: 2 + rng() * 3, colour, life: 0.9,
    });
  }
}

function startMission(index) {
  state.missionIndex = index;
  state.map = MISSIONS[index];
  state.units = [
    ...state.map.heroes.map((h) => makeUnit(h.cls, h.x, h.y, HERO_NAMES[h.cls])),
    ...state.map.foes.map((f) => makeUnit(f.cls, f.x, f.y)),
  ];
  state.round = 1;
  state.foesDefeated = 0;
  state.log = [];
  state.floaters = [];
  state.particles = [];
  state.screen = "battle";
  logLine(state.map.title + " — the lanterns are lit.");
  beginRound();
}

function beginRound() {
  // Shrines and forts mend whoever ended the round standing on them.
  if (state.round > 1) {
    for (const unit of living(state.units)) {
      const heal = terrainAt(state.map, unit.x, unit.y).heal;
      if (heal > 0 && unit.hp < unit.maxHp) {
        unit.hp = Math.min(unit.maxHp, unit.hp + heal);
        floater(unit, "+" + heal, "#9fe870", 18);
      }
    }
  }
  state.orderUnits = turnOrder(state.units);
  state.orderUnits.forEach((u) => { u.acted = false; });
  state.turnIdx = 0;
  logLine("Round " + state.round + " — fastest first: " +
    state.orderUnits.slice(0, 3).map((u) => u.name).join(", ") + "…");
  advanceTurn();
}

function currentUnit() {
  return state.units.find((u) => u.id === state.currentId) || null;
}

function advanceTurn() {
  if (checkBattleEnd()) return;
  while (state.turnIdx < state.orderUnits.length) {
    const unit = state.orderUnits[state.turnIdx];
    if (!unit.dead) { beginActivation(unit); return; }
    state.turnIdx++;
  }
  state.round++;
  beginRound();
}

function beginActivation(unit) {
  state.currentId = unit.id;
  state.currentUnit = unit;
  unit.guard = 0; // Bulwark lasts until the guarded unit next acts
  if (unit.cooldown > 0) unit.cooldown--;
  state.cursor = { x: unit.x, y: unit.y };
  state.inspectUnit = unit;
  state.forecastInfo = null;
  state.abilityTiles = null;
  state.pathTiles = null;

  if (unit.poison > 0) {
    unit.poison--;
    unit.hp = Math.max(0, unit.hp - 4);
    floater(unit, "☠ -4 poison", "#7fe8c8", 18);
    logLine(unit.name + " suffers 4 poison damage.");
    if (unit.hp === 0) {
      unit.dead = true;
      logLine(unit.name + " succumbs to the venom!");
      if (unit.side === "foe") state.foesDefeated++;
      endActivation();
      return;
    }
  }

  if (unit.side === "hero") {
    state.phase = "move";
    refreshMoveOverlay(unit);
    state.phaseTitle = "▶ " + unit.name + " to move";
    state.phaseHint = "Blue tiles are reachable (terrain costs movement). " +
      "Red tiles are " + unit.name + "'s weapon range from here. Click a blue " +
      "tile to move, or click " + unit.name + " to stay and act.";
    sfx.turn();
  } else {
    state.phase = "enemy";
    state.moveTiles = null;
    state.attackTiles = null;
    state.phaseTitle = "☠ Enemy turn — " + unit.name;
    state.phaseHint = CLASSES[unit.cls].blurb + " Watch the forecast log: " +
      "every miss explains the terrain avoid that caused it.";
    setTimeout(() => runEnemyActivation(unit), 650);
  }
  refreshButtons();
  refreshCursorInfo();
}

function refreshMoveOverlay(unit) {
  const reach = reachableTiles(state.map, state.units, unit);
  state.moveTiles = [...reach.keys()].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  state.attackTiles = rangeTiles(unit.x, unit.y, unit.range[0], unit.range[1]);
}

function refreshActionOverlay(unit) {
  state.moveTiles = null;
  state.attackTiles = living(state.units, "foe")
    .filter((foe) => inRangeBand(unit, foe.x, foe.y))
    .map((foe) => ({ x: foe.x, y: foe.y }));
}

function refreshButtons() {
  const unit = currentUnit();
  const heroTurn = state.screen === "battle" && unit && unit.side === "hero" &&
    ["move", "action", "target", "ability-target"].includes(state.phase);
  state.buttonEnabled = {
    attack: heroTurn && state.phase !== "move",
    ability: heroTurn && state.phase !== "move" && unit.cooldown === 0,
    wait: heroTurn,
    help: true,
  };
}

function endActivation() {
  const unit = currentUnit();
  if (unit) {
    unit.acted = true;
    if (unit.slowed) unit.slowed = false;
  }
  state.moveTiles = null;
  state.attackTiles = null;
  state.abilityTiles = null;
  state.forecastInfo = null;
  state.turnIdx++;
  refreshButtons();
  if (!checkBattleEnd()) setTimeout(advanceTurn, 420);
}

function checkBattleEnd() {
  if (state.screen !== "battle") return true;
  const heroes = living(state.units, "hero").length;
  const foes = living(state.units, "foe").length;
  if (foes === 0) {
    state.screen = "victory";
    state.endLine = state.missionIndex < 2
      ? "The ford is held and the road east is open. The raiders scatter into the pines."
      : "The great shrine blazes again. Every lantern on the river road is lit.";
    logLine("Victory — every raider defeated.");
    sfx.victory();
    return true;
  }
  if (heroes === 0) {
    state.screen = "defeat";
    state.endLine = "The last lantern-bearer falls. The river takes the light.";
    logLine("Defeat — the lanterns go out.");
    sfx.defeat();
    return true;
  }
  return false;
}

// ---- resolving blows -------------------------------------------------------

function strike(attacker, defender, opts = {}) {
  const result = resolveStrike(state.map, attacker, defender, rng, opts);
  sfx.swing();
  if (!result.hit) {
    floater(defender, "MISS", "#cfd6de", 19);
    logLine(attacker.name + " " + result.why + ".");
    sfx.miss();
    return result;
  }
  burst(defender, result.crit ? "#ffd977" : "#ff9a6b", result.crit ? 26 : 15);
  floater(defender, (result.crit ? "CRIT " : "") + "-" + result.damage,
    result.crit ? "#ffd977" : "#ffffff", result.crit ? 27 : 22);
  logLine(attacker.name + " hits " + defender.name + " for " + result.damage +
    (result.crit ? " (critical!)" : "") + ".");
  if (result.crit) sfx.crit(); else sfx.hit();
  if (result.killed) {
    burst(defender, "#f3e9d2", 30, 3.2);
    floater(defender, "DEFEATED", "#ffd977", 20);
    logLine(defender.name + " is defeated!");
    if (defender.side === "foe") state.foesDefeated++;
    sfx.death();
  }
  return result;
}

function strikeWithCounter(attacker, defender, opts = {}) {
  const result = strike(attacker, defender, opts);
  if (!defender.dead && !attacker.dead && !opts.noCounter &&
      inRangeBand(defender, attacker.x, attacker.y)) {
    setTimeout(() => {
      if (!defender.dead && !attacker.dead) {
        logLine(defender.name + " counterattacks!");
        strike(defender, attacker, { noCounter: true });
        checkBattleEnd();
      }
    }, 480);
  }
  return result;
}

function applyAbility(unit, tile, target) {
  const ability = CLASSES[unit.cls].ability;
  unit.cooldown = ability.cooldown;
  const foes = living(state.units, unit.side === "hero" ? "foe" : "hero");
  const allies = living(state.units, unit.side);

  if (ability.kind === "guard") {
    const guarded = allies.filter((a) => manhattan(unit.x, unit.y, a.x, a.y) <= 1);
    guarded.forEach((a) => { a.guard = 4; floater(a, "🛡 +4 DEF", "#ffd977", 17); });
    logLine(unit.name + " raises Bulwark over " + guarded.length + " ally/allies.");
    sfx.heal();
  } else if (ability.kind === "heal" && target) {
    target.hp = Math.min(target.maxHp, target.hp + 14);
    target.poison = 0;
    burst(target, "#9fe870", 20, 1.6);
    floater(target, "+14 HP", "#9fe870", 22);
    logLine(unit.name + " mends " + target.name + " for 14 HP.");
    sfx.heal();
  } else if (ability.kind === "volley" && tile) {
    logLine(unit.name + " looses Rain of Arrows!");
    for (const foe of foes) {
      if (manhattan(tile.x, tile.y, foe.x, foe.y) <= 1) {
        strike(unit, foe, { scale: 0.7, noCounter: true, hitBonus: 10 });
      }
    }
  } else if (ability.kind === "meteor" && tile) {
    logLine(unit.name + " calls Emberfall!");
    state.shake = 14;
    sfx.meteor();
    for (const foe of foes) {
      if (Math.abs(foe.x - tile.x) <= 1 && Math.abs(foe.y - tile.y) <= 1) {
        burst(foe, "#ffb03a", 24, 3);
        strike(unit, foe, { noCounter: true });
      }
    }
  } else if (ability.kind === "charge" && tile) {
    const dx = Math.sign(tile.x - unit.x), dy = Math.sign(tile.y - unit.y);
    logLine(unit.name + " charges with Piercing Charge!");
    for (let step = 1; step <= 3; step++) {
      const foe = unitAt(state.units, unit.x + dx * step, unit.y + dy * step);
      if (foe && foe.side !== unit.side) strike(unit, foe, { noCounter: true });
    }
  } else if (target && ["crush", "slow", "poison"].includes(ability.kind)) {
    logLine(unit.name + " uses " + ability.name + " on " + target.name + "!");
    const result = strikeWithCounter(unit, target,
      ability.kind === "crush" ? { ignoreTerrainDef: true } : {});
    if (result.hit && !target.dead) {
      if (ability.kind === "slow") {
        target.slowed = true;
        floater(target, "SLOWED", "#b8c8e8", 18);
      }
      if (ability.kind === "poison") {
        target.poison = 2;
        floater(target, "☠ POISONED", "#7fe8c8", 18);
      }
    }
    return; // counter already scheduled inside strikeWithCounter
  }
  checkBattleEnd();
}

// Ability target tiles for the acting hero, by ability kind.
function abilityTargetTiles(unit) {
  const kind = CLASSES[unit.cls].ability.kind;
  if (kind === "volley") return rangeTiles(unit.x, unit.y, 2, 4);
  if (kind === "meteor") return rangeTiles(unit.x, unit.y, 2, 3);
  if (kind === "heal") {
    return living(state.units, "hero")
      .filter((a) => manhattan(unit.x, unit.y, a.x, a.y) <= 3)
      .map((a) => ({ x: a.x, y: a.y }));
  }
  if (kind === "charge") {
    const tiles = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = 1; step <= 3; step++) {
        const x = unit.x + dx * step, y = unit.y + dy * step;
        if (x < 0 || y < 0 || x > 11 || y > 8) break;
        tiles.push({ x, y });
      }
    }
    return tiles;
  }
  return [{ x: unit.x, y: unit.y }];
}

function enterActionPhase(unit) {
  state.phase = "action";
  refreshActionOverlay(unit);
  const targets = state.attackTiles.length;
  state.phaseTitle = "⚔ " + unit.name + " to act";
  state.phaseHint = targets
    ? targets + " foe(s) in weapon range — hover one to read the forecast, click to strike. " +
      "Or press A for " + CLASSES[unit.cls].ability.name + ", E to wait."
    : "No foe in weapon range from here. Press A for " +
      CLASSES[unit.cls].ability.name + " or E to wait for the next round.";
  refreshButtons();
}

function heroMoveTo(unit, x, y) {
  unit.x = x; unit.y = y;
  sfx.move();
  logLine(unit.name + " moves to " + terrainAt(state.map, x, y).name + ".");
  enterActionPhase(unit);
}

function runEnemyActivation(foe) {
  if (state.screen !== "battle" || foe.dead || state.currentId !== foe.id) return;
  const plan = planEnemyTurn(state.map, state.units, foe);
  foe.x = plan.moveTo.x;
  foe.y = plan.moveTo.y;
  logLine(foe.name + " advances to " + terrainAt(state.map, foe.x, foe.y).name + ".");
  setTimeout(() => {
    if (state.screen !== "battle" || foe.dead) { endActivation(); return; }
    if (plan.action.kind === "attack" && !plan.action.target.dead) {
      strikeWithCounter(foe, plan.action.target);
    } else if (plan.action.kind === "ability") {
      if (foe.cls === "warden") {
        // Tide of Blades: every adjacent hero, no counters.
        foe.cooldown = CLASSES.warden.ability.cooldown;
        logLine("The Ford Warden unleashes Tide of Blades!");
        state.shake = 10;
        sfx.meteor();
        for (const hero of living(state.units, "hero")) {
          if (manhattan(foe.x, foe.y, hero.x, hero.y) === 1) {
            strike(foe, hero, { noCounter: true });
          }
        }
        checkBattleEnd();
      } else if (plan.action.target && !plan.action.target.dead) {
        applyAbility(foe, null, plan.action.target);
      }
    } else {
      logLine(foe.name + " holds position.");
    }
    setTimeout(endActivation, 760);
  }, 620);
}

// ---- input -----------------------------------------------------------------

function refreshCursorInfo() {
  const { x, y } = state.cursor;
  const ground = terrainAt(state.map, x, y);
  const unit = unitAt(state.units, x, y);
  state.cursorInfo = "Tile " + (x + 1) + "," + (y + 1) + " — " + ground.name +
    ": " + ground.blurb +
    (unit ? "  Occupied by " + unit.name + " (" + CLASSES[unit.cls].name +
      ", HP " + unit.hp + "/" + unit.maxHp + ")." : "");
  state.inspectUnit = unit || currentUnit();
  refreshForecast();
}

function refreshForecast() {
  state.forecastInfo = null;
  const unit = currentUnit();
  if (!unit || unit.side !== "hero") return;
  const target = unitAt(state.units, state.cursor.x, state.cursor.y);
  if (state.phase === "ability-target") {
    const kind = CLASSES[unit.cls].ability.kind;
    if (kind === "heal" && target && target.side === "hero") {
      state.forecastInfo = {
        attackerName: unit.name, defenderName: target.name, damage: 14,
        hit: 100, crit: 0, counter: null, terrainName: "", terrainDef: 0,
        note: "Mend restores 14 HP and cleanses poison.",
      };
    } else if ((kind === "meteor" || kind === "volley") && target && target.side === "foe") {
      const f = forecast(state.map, unit, target,
        kind === "volley" ? { scale: 0.7, hitBonus: 10 } : {});
      state.forecastInfo = {
        attackerName: unit.name, defenderName: target.name, ...f,
        counter: null,
        note: kind === "meteor"
          ? "Emberfall burns the whole 3×3 patch around the cursor."
          : "Rain of Arrows splashes the target tile and its neighbours.",
      };
    }
    return;
  }
  if (target && target.side === "foe" &&
      (state.phase === "action" || state.phase === "target" || state.phase === "move")) {
    // From the move phase, forecast as if striking from the current tile.
    if (inRangeBand(unit, target.x, target.y)) {
      const f = forecast(state.map, unit, target);
      state.forecastInfo = { attackerName: unit.name, defenderName: target.name, ...f };
    }
  }
}

function confirmTile(x, y) {
  const unit = currentUnit();
  if (!unit || unit.side !== "hero" || state.screen !== "battle") return;
  const target = unitAt(state.units, x, y);

  if (state.phase === "move") {
    const reach = reachableTiles(state.map, state.units, unit);
    if (reach.has(x + "," + y)) { heroMoveTo(unit, x, y); return; }
    if (target && target.side === "foe") {
      state.phaseHint = target.name + " is out of reach this turn — move closer, " +
        "or end on a hill/forest and let them come to you.";
    }
    return;
  }

  if (state.phase === "action" || state.phase === "target") {
    if (target && target.side === "foe" && inRangeBand(unit, x, y)) {
      strikeWithCounter(unit, target);
      setTimeout(endActivation, 820);
      state.phase = "anim";
      refreshButtons();
    }
    return;
  }

  if (state.phase === "ability-target") {
    const kind = CLASSES[unit.cls].ability.kind;
    const legal = (state.abilityTiles || []).some((t) => t.x === x && t.y === y);
    if (!legal) return;
    if (kind === "heal") {
      if (!target || target.side !== "hero") return;
      applyAbility(unit, { x, y }, target);
    } else {
      applyAbility(unit, { x, y }, target);
    }
    state.phase = "anim";
    state.abilityTiles = null;
    refreshButtons();
    setTimeout(endActivation, 820);
  }
}

function pressButton(id) {
  const unit = currentUnit();
  wakeAudio();
  if (id === "help") { state.help = !state.help; return; }
  if (!unit || unit.side !== "hero" || state.screen !== "battle") return;
  if (id === "wait" && state.buttonEnabled.wait) {
    if (state.phase === "move") {
      enterActionPhase(unit); // staying put still allows an action
      return;
    }
    logLine(unit.name + " waits, lantern raised.");
    endActivation();
  } else if (id === "attack" && state.buttonEnabled.attack) {
    state.phase = "target";
    refreshActionOverlay(unit);
    state.phaseTitle = "⚔ Choose a target";
    state.phaseHint = "Click a red-marked foe. The forecast shows damage, " +
      "hit chance and the counterattack before you commit.";
    sfx.select();
  } else if (id === "ability" && state.buttonEnabled.ability) {
    const ability = CLASSES[unit.cls].ability;
    if (ability.kind === "guard") {
      applyAbility(unit, { x: unit.x, y: unit.y }, unit);
      state.phase = "anim";
      refreshButtons();
      setTimeout(endActivation, 700);
      return;
    }
    state.phase = "ability-target";
    state.attackTiles = null;
    state.abilityTiles = abilityTargetTiles(unit);
    state.phaseTitle = "✦ " + ability.name;
    state.phaseHint = ability.text + " Click a gold tile to unleash it, Esc to cancel.";
    sfx.select();
    refreshForecast();
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (1280 / rect.width),
    py: (event.clientY - rect.top) * (800 / rect.height),
  };
}

canvas.addEventListener("mousemove", (event) => {
  const { px, py } = canvasPoint(event);
  const tile = pixelToTile(px, py);
  if (tile && (tile.x !== state.cursor.x || tile.y !== state.cursor.y)) {
    state.cursor = tile;
    refreshCursorInfo();
  }
});

canvas.addEventListener("click", (event) => {
  wakeAudio();
  const { px, py } = canvasPoint(event);
  if (state.help) { state.help = false; return; }
  if (state.screen === "title") {
    for (let i = 0; i < 3; i++) {
      const cx = 640 + (i - 1) * 330;
      if (px > cx - 150 && px < cx + 150 && py > 452 && py < 570) {
        state.missionIndex = i;
        startMission(i);
        return;
      }
    }
    return;
  }
  if (state.screen === "victory" || state.screen === "defeat") return;
  for (let i = 0; i < BUTTONS.length; i++) {
    const r = buttonRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      pressButton(BUTTONS[i].id);
      return;
    }
  }
  const tile = pixelToTile(px, py);
  if (tile) {
    state.cursor = tile;
    refreshCursorInfo();
    confirmTile(tile.x, tile.y);
  }
});

window.addEventListener("keydown", (event) => {
  wakeAudio();
  const key = event.key.toLowerCase();
  if (key === "m") { logLine(toggleMute() ? "Sound muted." : "Sound on."); return; }
  if (key === "h") { state.help = !state.help; return; }
  if (state.help) { if (key === "escape") state.help = false; return; }

  if (state.screen === "title") {
    if (["1", "2", "3"].includes(key)) {
      state.missionIndex = Number(key) - 1;
      startMission(state.missionIndex);
    } else if (key === "enter") startMission(state.missionIndex);
    else if (key === "arrowleft" || key === "a") {
      state.missionIndex = (state.missionIndex + 2) % 3;
    } else if (key === "arrowright" || key === "d") {
      state.missionIndex = (state.missionIndex + 1) % 3;
    }
    return;
  }
  if (state.screen === "victory" || state.screen === "defeat") {
    if (key === "enter") {
      if (state.screen === "victory" && state.missionIndex < 2) {
        startMission(state.missionIndex + 1);
      } else {
        state.screen = "title";
        startMission(state.missionIndex);
        state.screen = "title";
      }
    } else if (key === "r") startMission(state.missionIndex);
    return;
  }
  if (key === "r") { startMission(state.missionIndex); return; }
  if (key === "f") { pressButton("attack"); return; }
  if (key === "a") { pressButton("ability"); return; }
  if (key === "e" || key === " ") { event.preventDefault(); pressButton("wait"); return; }
  if (key === "escape") {
    const unit = currentUnit();
    if (unit && unit.side === "hero" &&
        (state.phase === "target" || state.phase === "ability-target")) {
      state.abilityTiles = null;
      enterActionPhase(unit);
    }
    return;
  }
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[key]) {
    event.preventDefault();
    const [dx, dy] = moves[key];
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(8, state.cursor.y + dy)),
    };
    refreshCursorInfo();
  } else if (key === "enter") {
    confirmTile(state.cursor.x, state.cursor.y);
  }
});

// ---- screenshot staging ----------------------------------------------------
// ?shot=1..4 stages a real mid-battle state so screenshots are honest
// renders of the game's own code: opening forecast, Emberfall targeting,
// the Warden surrounded, and the victory screen.

function stageShot(n) {
  startMission(0);
  const byCls = (cls, side) =>
    state.units.find((u) => u.cls === cls && (!side || u.side === side));
  const setCurrent = (unit, phase) => {
    state.orderUnits = turnOrder(state.units);
    state.turnIdx = state.orderUnits.indexOf(unit);
    state.orderUnits.forEach((u, i) => { u.acted = i < state.turnIdx; });
    state.currentId = unit.id;
    state.currentUnit = unit;
    state.inspectUnit = unit;
    state.phase = phase;
  };

  if (n === 1) { // Wren on the hill, forecast on the bridge brute
    const archer = byCls("archer", "hero");
    archer.x = 4; archer.y = 2; archer.px = 4; archer.py = 2;
    setCurrent(archer, "action");
    refreshActionOverlay(archer);
    state.moveTiles = [...reachableTiles(state.map, state.units, archer).keys()]
      .map((k) => { const [x, y] = k.split(",").map(Number); return { x, y }; });
    state.cursor = { x: 6, y: 3 };
    state.phaseTitle = "⚔ Wren to act — forecast before you commit";
    state.phaseHint = "Blue: where Wren could move. Red: foes in longbow range. " +
      "The panel prices the shot and the counter before a single arrow flies.";
    logLine("Wren takes the high hill above the ford.");
    logLine("Ser Branna holds the bridge mouth.");
  } else if (n === 2) { // Cinder targets Emberfall into the bridge cluster
    const mage = byCls("mage", "hero");
    mage.x = 4; mage.y = 5; mage.px = 4; mage.py = 5;
    const brute = byCls("brute", "foe");
    brute.hp = 19;
    const skirm = byCls("skirmisher", "foe");
    skirm.x = 7; skirm.y = 3; skirm.px = 7; skirm.py = 3; skirm.hp = 14;
    byCls("knight", "hero").hp = 26;
    byCls("knight", "hero").guard = 4;
    state.round = 3;
    setCurrent(mage, "ability-target");
    state.abilityTiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) state.abilityTiles.push({ x: 6 + dx, y: 3 + dy });
    }
    state.cursor = { x: 6, y: 3 };
    state.phaseTitle = "✦ Emberfall — burn the whole 3×3 patch";
    state.phaseHint = "Gold tiles are the blast. Two raiders clustered on the " +
      "bridge will both take full damage, with no counterattack.";
    logLine("Round 3 — the raiders bunch up on the bridge.");
    logLine("Ser Branna's Bulwark guards the west bank.");
    logLine("Cinder raises the cinder staff…");
  } else if (n === 3) { // The Warden surrounded, heroes closing in
    const warden = byCls("warden", "foe");
    warden.x = 8; warden.y = 5; warden.px = 8; warden.py = 5; warden.hp = 23;
    const knight = byCls("knight", "hero");
    knight.x = 7; knight.y = 5; knight.px = 7; knight.py = 5; knight.hp = 18;
    const lancer = byCls("lancer", "hero");
    lancer.x = 8; lancer.y = 6; lancer.px = 8; lancer.py = 6; lancer.hp = 15;
    const archer = byCls("archer", "hero");
    archer.x = 6; archer.y = 2; archer.px = 6; archer.py = 2;
    const cleric = byCls("cleric", "hero");
    cleric.x = 5; cleric.y = 7; cleric.px = 5; cleric.py = 7;
    state.units.filter((u) => u.side === "foe" && u.cls !== "warden")
      .slice(0, 4).forEach((u) => { u.dead = true; });
    state.foesDefeated = 4;
    state.round = 6;
    setCurrent(knight, "action");
    refreshActionOverlay(knight);
    state.cursor = { x: 8, y: 5 };
    state.phaseTitle = "⚔ Ser Branna to act — finish the Warden";
    state.phaseHint = "The Warden's Tide of Blades hits everyone beside him, " +
      "so strike now or scatter. Mother Lume's Mend is ready behind you.";
    logLine("Tomas's Piercing Charge spears two raiders.");
    logLine("The Ford Warden is surrounded — HP 23/42.");
    logLine("Mother Lume: Mend ready. Hold the line!");
  } else if (n === 4) { // Victory over the held ford
    state.units.filter((u) => u.side === "foe").forEach((u) => { u.dead = true; });
    state.foesDefeated = 7;
    state.round = 8;
    const knight = byCls("knight", "hero");
    knight.x = 6; knight.y = 3; knight.px = 6; knight.py = 3;
    setCurrent(knight, "action");
    state.cursor = { x: knight.x, y: knight.y };
    state.phaseTitle = "🏮 Victory — the ford is held";
    state.phaseHint = "Every raider defeated. Press Enter for Mission II, " +
      "the Pinewood Ambush, or R to replay the ford.";
    state.screen = "victory";
    state.endLine = "The ford is held and the road east is open. The raiders scatter into the pines.";
    logLine("Victory — every raider defeated.");
  }
  refreshButtons();
  refreshCursorInfo();
}

// ---- render loop -----------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  state.time = now;

  for (const unit of state.units) { // slide toward the logical tile
    unit.px += (unit.x - unit.px) * Math.min(1, dt / 90);
    unit.py += (unit.y - unit.py) * Math.min(1, dt / 90);
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt / 350);
  }
  state.floaters = state.floaters.filter((f) => (f.life -= dt / 1000) > 0);
  state.floaters.forEach((f) => { f.y -= dt * 0.035; });
  state.particles = state.particles.filter((p) => (p.life -= dt / 1000) > 0);
  state.particles.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.05; });
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 0.05);

  drawBackdrop(ctx, state);
  drawHeader(ctx, state);
  drawTurnOrder(ctx, state);
  drawBoard(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.screen === "title") drawTitleScreen(ctx, state);
  if (state.screen === "victory" || state.screen === "defeat") drawEndScreen(ctx, state);
  if (state.help) drawHelpOverlay(ctx);
  requestAnimationFrame(frame);
}

// Boot: title over a live mission-I board, or a staged screenshot state.
startMission(0);
state.screen = "title";
const shot = Number(params.get("shot"));
if (shot >= 1 && shot <= 4) stageShot(shot);
requestAnimationFrame(frame);
