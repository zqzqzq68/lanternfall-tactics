// Terrain table and the three campaign maps of Lanternfall Tactics.
// A map is twelve columns by nine rows of single-character terrain codes.
// Movement cost, defence, avoidance and healing all read from TERRAIN, so a
// forest is a real decision (slow, safe) and a hill is a firing platform.

export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  ".": { name: "Meadow",      cost: 1,        def: 0, avoid: 0,  heal: 0, passable: true,
         blurb: "Open grass. No cover, no bonus." },
  "R": { name: "Old Road",    cost: 1,        def: 0, avoid: 5,  heal: 0, passable: true,
         blurb: "Worn stones. +5 avoid." },
  "F": { name: "Pinewood",    cost: 2,        def: 2, avoid: 20, heal: 0, passable: true,
         blurb: "Thick pines. +2 DEF, +20 avoid, costs 2 to enter." },
  "H": { name: "High Hill",   cost: 2,        def: 1, avoid: 10, heal: 0, passable: true,
         blurb: "High ground. +1 DEF, +10 avoid, +2 damage dealt, costs 2." },
  "=": { name: "Ford Bridge", cost: 1,        def: 0, avoid: 0,  heal: 0, passable: true,
         blurb: "Planks over the river. The only dry crossing." },
  "~": { name: "River",       cost: Infinity, def: 0, avoid: 0,  heal: 0, passable: false,
         blurb: "Fast, cold water. Nobody crosses here." },
  "T": { name: "Watch Fort",  cost: 2,        def: 3, avoid: 15, heal: 6, passable: true,
         blurb: "Stone watch-post. +3 DEF, +15 avoid, heals 6 each round." },
  "S": { name: "Lantern Shrine", cost: 1,     def: 1, avoid: 10, heal: 4, passable: true,
         blurb: "A lit shrine. +1 DEF, +10 avoid, heals 4 each round." },
  "^": { name: "Crag",        cost: Infinity, def: 0, avoid: 0,  heal: 0, passable: false,
         blurb: "Sheer rock. Impassable." },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.rows[y][x]];
}

export function terrainCodeAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return "^";
  return map.rows[y][x];
}

export const MISSIONS = [
  {
    id: "ford",
    title: "Mission I — Hold the Sunken Ford",
    objective: "Defeat every raider. Keep the bridge, keep the lanterns lit.",
    rows: [
      "..FF....FF..",
      ".F...HH...F.",
      "....H..H....",
      "RRRRR==RRRRR",
      "~~~~~==~~~~~",
      "....F..F.T..",
      ".S..F..F....",
      "..F....HH.F.",
      "....FF......",
    ],
    // Player start tiles, west bank; enemies hold the east bank and bridge.
    heroes: [
      { cls: "knight", x: 4, y: 3 },
      { cls: "archer", x: 2, y: 2 },
      { cls: "mage",   x: 1, y: 5 },
      { cls: "cleric", x: 2, y: 6 },
      { cls: "lancer", x: 4, y: 5 },
    ],
    foes: [
      { cls: "brute",      x: 6, y: 3 },
      { cls: "skirmisher", x: 7, y: 2 },
      { cls: "arbalist",   x: 9, y: 1 },
      { cls: "hexer",      x: 8, y: 5 },
      { cls: "brute",      x: 7, y: 6 },
      { cls: "skirmisher", x: 10, y: 3 },
      { cls: "warden",     x: 9, y: 7 },
    ],
  },
  {
    id: "pines",
    title: "Mission II — Ambush in the Pinewood",
    objective: "The raiders regrouped among the pines. Rout them all.",
    rows: [
      "FFF..^^..FFF",
      "FF...FF...FF",
      ".F.RR..RR.F.",
      "..F.RTTR.F..",
      ".S..R..R..S.",
      "..F.RFFR.F..",
      ".F..R..R..F.",
      "FF...HH...FF",
      "FFF..^^..FFF",
    ],
    heroes: [
      { cls: "knight", x: 5, y: 7 },
      { cls: "archer", x: 3, y: 6 },
      { cls: "mage",   x: 6, y: 7 },
      { cls: "cleric", x: 4, y: 8 },
      { cls: "lancer", x: 7, y: 6 },
    ],
    foes: [
      { cls: "skirmisher", x: 2, y: 2 },
      { cls: "skirmisher", x: 9, y: 2 },
      { cls: "arbalist",   x: 5, y: 1 },
      { cls: "hexer",      x: 6, y: 1 },
      { cls: "brute",      x: 4, y: 3 },
      { cls: "brute",      x: 7, y: 3 },
      { cls: "warden",     x: 4, y: 0 },
      { cls: "hexer",      x: 10, y: 5 },
    ],
  },
  {
    id: "shrine",
    title: "Mission III — The Last Lantern",
    objective: "Break the Warden's guard and relight the great shrine.",
    rows: [
      "^..F....F..^",
      "..H..TT..H..",
      ".F...SS...F.",
      "..RRR==RRR..",
      "~~~~~==~~~~~",
      ".F..F..F..F.",
      "..H..TT..H..",
      ".F...SS...F.",
      "^..F....F..^",
    ],
    heroes: [
      { cls: "knight", x: 5, y: 5 },
      { cls: "archer", x: 2, y: 6 },
      { cls: "mage",   x: 9, y: 6 },
      { cls: "cleric", x: 5, y: 7 },
      { cls: "lancer", x: 6, y: 5 },
    ],
    foes: [
      { cls: "brute",      x: 5, y: 3 },
      { cls: "skirmisher", x: 3, y: 2 },
      { cls: "skirmisher", x: 8, y: 2 },
      { cls: "arbalist",   x: 2, y: 1 },
      { cls: "arbalist",   x: 9, y: 1 },
      { cls: "hexer",      x: 6, y: 2 },
      { cls: "brute",      x: 6, y: 3 },
      { cls: "warden",     x: 5, y: 1 },
    ],
  },
];
