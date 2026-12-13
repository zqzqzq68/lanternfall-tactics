// Pure combat maths for Lanternfall Tactics: movement flood-fill over
// terrain costs, range bands, damage forecasts and strike resolution.
// Nothing here touches the canvas; the renderer and the enemy AI both ask
// these functions, so the preview the player reads is the blow that lands.

import { COLS, ROWS, terrainAt } from "./terrain-and-maps.js";

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

export function living(units, side) {
  return units.filter((u) => !u.dead && (!side || u.side === side));
}

// Dijkstra over terrain costs. Enemy-occupied tiles block passage entirely;
// allied tiles may be passed through but not stopped on. Returns a Map of
// "x,y" -> movement points spent, always including the unit's own tile.
export function reachableTiles(map, units, unit) {
  const budget = unit.slowed ? Math.ceil(unit.mov / 2) : unit.mov;
  const cost = new Map();
  const key = (x, y) => x + "," + y;
  cost.set(key(unit.x, unit.y), 0);
  const frontier = [{ x: unit.x, y: unit.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const t = terrainAt(map, nx, ny);
      if (!t.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nc = cur.c + t.cost;
      if (nc > budget) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        frontier.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  // Tiles another unit stands on are not legal destinations.
  for (const u of units) {
    if (!u.dead && u !== unit) cost.delete(key(u.x, u.y));
  }
  return cost;
}

// Every tile inside a range band [lo, hi] around a point, clipped to board.
export function rangeTiles(x, y, lo, hi) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function inRangeBand(attacker, tx, ty, band) {
  const d = manhattan(attacker.x, attacker.y, tx, ty);
  const [lo, hi] = band || attacker.range;
  return d >= lo && d <= hi;
}

// The forecast shown before committing: damage, hit chance, crit chance,
// and what the defender will do back. Terrain and guard are folded in.
export function forecast(map, attacker, defender, opts = {}) {
  const atkTile = terrainAt(map, attacker.x, attacker.y);
  const defTile = terrainAt(map, defender.x, defender.y);
  const highGround = atkTile.name === "High Hill" ? 2 : 0;
  const terrainDef = opts.ignoreTerrainDef ? 0 : defTile.def;
  const scale = opts.scale ?? 1;
  const raw = attacker.atk + highGround - defender.def - defender.guard - terrainDef;
  const damage = Math.max(1, Math.round(raw * scale));
  const hit = Math.max(35, Math.min(98,
    85 + (attacker.spd - defender.spd) * 3 - defTile.avoid + (opts.hitBonus || 0)));
  const crit = Math.max(0, Math.min(30, 8 + (attacker.spd - defender.spd) * 2));
  let counter = null;
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (!opts.noCounter && dist >= defender.range[0] && dist <= defender.range[1]) {
    const back = defender.atk - attacker.def - attacker.guard -
      (terrainAt(map, attacker.x, attacker.y).def);
    counter = {
      damage: Math.max(1, back),
      hit: Math.max(35, Math.min(98,
        85 + (defender.spd - attacker.spd) * 3 - atkTile.avoid)),
    };
  }
  return { damage, hit, crit, counter, terrainName: defTile.name,
           terrainDef, avoid: defTile.avoid, highGround };
}

// Resolve one strike. rng is a function returning [0,1). Returns an event
// record the caller turns into floating text, sound and log lines.
export function resolveStrike(map, attacker, defender, rng, opts = {}) {
  const f = forecast(map, attacker, defender, opts);
  const roll = rng() * 100;
  if (roll >= f.hit) {
    return { hit: false, damage: 0, crit: false, forecast: f,
             why: "missed — " + f.avoid + "% avoid from " + f.terrainName };
  }
  const crit = rng() * 100 < f.crit;
  const damage = crit ? Math.round(f.damage * 1.5) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 1;
  if (defender.hp === 0) defender.dead = true;
  return { hit: true, damage, crit, forecast: f, killed: defender.dead };
}

// Initiative: fastest first, heroes win ties so the player opens most rounds.
export function turnOrder(units) {
  return living(units).slice().sort((a, b) =>
    b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1));
}
