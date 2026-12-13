// The raider brain. For the acting enemy it scores every reachable tile
// combined with every legal attack from that tile, using the same forecast
// maths the player sees, then takes the best line: kills first, then damage
// on soft targets, then good ground, then closing the distance. Abilities
// fire when they clearly beat a normal strike. A badly hurt raider who
// cannot kill anyone falls back toward a fort or shrine to heal.

import { terrainAt } from "./terrain-and-maps.js";
import { forecast, living, manhattan, reachableTiles } from "./combat-rules.js";

function tileSafety(map, x, y) {
  const t = terrainAt(map, x, y);
  return t.def * 2 + t.avoid * 0.08 + t.heal * 0.6;
}

function scoreAttack(map, foe, hero, fromX, fromY) {
  const ghost = { ...foe, x: fromX, y: fromY };
  const f = forecast(map, ghost, hero);
  const expected = f.damage * (f.hit / 100);
  let score = expected * 3;
  if (f.damage >= hero.hp) score += 60;                    // secure the kill
  if (hero.cls === "cleric") score += 9;                   // hunt the healer
  if (hero.cls === "mage" || hero.cls === "archer") score += 5;
  if (f.counter) score -= f.counter.damage * (f.counter.hit / 100) * 1.6;
  if (f.counter && f.counter.damage >= foe.hp) score -= 45; // do not suicide
  return score;
}

// Returns a plan: { moveTo:{x,y}, action:{kind, target?, tile?} } where kind
// is "attack", "ability" or "wait". The caller animates and resolves it.
export function planEnemyTurn(map, units, foe) {
  const heroes = living(units, "hero");
  const reach = reachableTiles(map, units, foe);
  let best = null;

  const consider = (plan, score) => {
    if (!best || score > best.score) best = { ...plan, score };
  };

  for (const key of reach.keys()) {
    const [x, y] = key.split(",").map(Number);
    const safety = tileSafety(map, x, y);
    const nearest = Math.min(...heroes.map((h) => manhattan(x, y, h.x, h.y)));

    // Plain attacks from this tile.
    for (const hero of heroes) {
      const d = manhattan(x, y, hero.x, hero.y);
      if (d >= foe.range[0] && d <= foe.range[1]) {
        consider({ moveTo: { x, y }, action: { kind: "attack", target: hero } },
          scoreAttack(map, foe, hero, x, y) + safety);
      }
    }

    // Ability lines, each judged against doing nothing special.
    if (foe.cooldown === 0) {
      const kind = foeAbilityKind(foe);
      if (kind === "poison" || kind === "slow" || kind === "crush") {
        for (const hero of heroes) {
          const d = manhattan(x, y, hero.x, hero.y);
          const band = kind === "crush" ? [1, 1] : foe.range;
          if (d < band[0] || d > band[1]) continue;
          if (kind === "poison" && hero.poison > 0) continue;
          if (kind === "slow" && hero.slowed) continue;
          const ghost = { ...foe, x, y };
          const f = forecast(map, ghost, hero,
            kind === "crush" ? { ignoreTerrainDef: true } : {});
          let score = f.damage * (f.hit / 100) * 3 + safety + 7;
          if (f.damage >= hero.hp) score += 60;
          consider({ moveTo: { x, y }, action: { kind: "ability", target: hero } }, score);
        }
      }
      if (kind === "meteor") { // the Warden's sweeping arc
        const beside = heroes.filter((h) => manhattan(x, y, h.x, h.y) === 1);
        if (beside.length >= 2) {
          const total = beside.reduce((sum, h) =>
            sum + forecast(map, { ...foe, x, y }, h).damage, 0);
          consider({ moveTo: { x, y }, action: { kind: "ability", tile: { x, y } } },
            total * 2.6 + safety + 10);
        }
      }
    }

    // No attack: advance on the nearest hero, preferring safe ground.
    // A raider under a third of its health instead seeks healing ground.
    const hurt = foe.hp <= foe.maxHp / 3;
    const healHere = terrainAt(map, x, y).heal;
    const advance = hurt && healHere > 0
      ? 26 + healHere * 2 - nearest
      : 18 - nearest * 2.2 + safety;
    consider({ moveTo: { x, y }, action: { kind: "wait" } }, advance);
  }

  return best || { moveTo: { x: foe.x, y: foe.y }, action: { kind: "wait" } };
}

export function foeAbilityKind(foe) {
  return {
    brute: "crush", skirmisher: "slow", arbalist: "slow",
    hexer: "poison", warden: "meteor",
  }[foe.cls] || "crush";
}
