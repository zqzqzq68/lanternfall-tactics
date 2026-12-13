// Every unit class in Lanternfall Tactics: five lantern-bearer heroes and
// five raider kinds. A class fixes hit points, attack, defence, speed (the
// turn-order stat), movement points, weapon range band and one signature
// ability with a cooldown, so positioning and timing both matter.

export const CLASSES = {
  knight: {
    name: "Knight", side: "hero", glyph: "K", hp: 34, atk: 11, def: 7, spd: 6,
    mov: 4, range: [1, 1], colour: "#e8b34b", dark: "#8a5a1d",
    weapon: "Oathblade",
    ability: { name: "Bulwark", cooldown: 3, kind: "guard",
      text: "Guard yourself and adjacent allies: +4 DEF until your next turn." },
    blurb: "A wall with a sword. Holds the bridge so others can shoot.",
  },
  archer: {
    name: "Archer", side: "hero", glyph: "A", hp: 22, atk: 10, def: 3, spd: 9,
    mov: 5, range: [2, 3], colour: "#7fc46a", dark: "#3d6b2e",
    weapon: "Yew Longbow",
    ability: { name: "Rain of Arrows", cooldown: 3, kind: "volley",
      text: "Loose at a tile 2-4 away: the target and its neighbours take 70% damage." },
    blurb: "Kills from the treeline. Helpless if a brute reaches her.",
  },
  mage: {
    name: "Ember Mage", side: "hero", glyph: "M", hp: 20, atk: 13, def: 2, spd: 7,
    mov: 4, range: [1, 2], colour: "#e2703a", dark: "#8c3a17",
    weapon: "Cinder Staff",
    ability: { name: "Emberfall", cooldown: 4, kind: "meteor",
      text: "Call fire onto a 3x3 patch 2-3 tiles away: full damage to every foe inside." },
    blurb: "Glass cannon. One Emberfall can end a clustered push.",
  },
  cleric: {
    name: "Lantern Cleric", side: "hero", glyph: "C", hp: 24, atk: 7, def: 4, spd: 8,
    mov: 5, range: [1, 2], colour: "#f2e3b3", dark: "#a8894a",
    weapon: "Dawn Mace",
    ability: { name: "Mend", cooldown: 2, kind: "heal",
      text: "Restore 14 HP to an ally within 3 tiles and cleanse poison." },
    blurb: "Keeps the line standing. Her lantern is the army's heartbeat.",
  },
  lancer: {
    name: "Lancer", side: "hero", glyph: "L", hp: 27, atk: 12, def: 5, spd: 10,
    mov: 6, range: [1, 1], colour: "#5aa7d6", dark: "#2b5d82",
    weapon: "Ford Lance",
    ability: { name: "Piercing Charge", cooldown: 3, kind: "charge",
      text: "Strike in a straight line: every foe in the next 3 tiles takes full damage." },
    blurb: "Fastest on the field. Acts first, finishes the wounded.",
  },
  brute: {
    name: "Raider Brute", side: "foe", glyph: "B", hp: 32, atk: 12, def: 5, spd: 5,
    mov: 4, range: [1, 1], colour: "#b04a4a", dark: "#5f2222",
    weapon: "Notched Axe",
    ability: { name: "Crush", cooldown: 3, kind: "crush",
      text: "A heavy blow that ignores terrain defence." },
    blurb: "Slow, huge, and very hard to move off a bridge.",
  },
  skirmisher: {
    name: "Skirmisher", side: "foe", glyph: "S", hp: 21, atk: 9, def: 3, spd: 11,
    mov: 6, range: [1, 1], colour: "#9a6ac8", dark: "#4e3370",
    weapon: "Twin Knives",
    ability: { name: "Hamstring", cooldown: 3, kind: "slow",
      text: "A cut that halves the target's movement next turn." },
    blurb: "Strikes before anyone else and runs for your cleric.",
  },
  arbalist: {
    name: "Arbalist", side: "foe", glyph: "X", hp: 20, atk: 11, def: 2, spd: 6,
    mov: 4, range: [2, 3], colour: "#c86a9a", dark: "#6e3350",
    weapon: "Heavy Crossbow",
    ability: { name: "Pinning Bolt", cooldown: 3, kind: "slow",
      text: "A bolt that halves the target's movement next turn." },
    blurb: "Punishes anyone standing in the open at range three.",
  },
  hexer: {
    name: "Hexer", side: "foe", glyph: "H", hp: 19, atk: 10, def: 2, spd: 8,
    mov: 4, range: [1, 2], colour: "#4ac8b0", dark: "#22665a",
    weapon: "Mire Hex",
    ability: { name: "Venom Hex", cooldown: 3, kind: "poison",
      text: "Poisons the target: 4 damage at the start of its turns, twice." },
    blurb: "Her poison makes forts and shrines worth fighting over.",
  },
  warden: {
    name: "The Ford Warden", side: "foe", glyph: "W", hp: 42, atk: 14, def: 6, spd: 7,
    mov: 4, range: [1, 2], colour: "#d63a3a", dark: "#6e1414",
    weapon: "Drowned Greatsword",
    ability: { name: "Tide of Blades", cooldown: 4, kind: "meteor",
      text: "A sweeping arc: every hero beside him takes full damage." },
    blurb: "Boss of the raiders. Surround him and he punishes everyone.",
  },
};

let nextId = 1;

export function makeUnit(clsKey, x, y, nameOverride) {
  const c = CLASSES[clsKey];
  return {
    id: nextId++,
    cls: clsKey,
    name: nameOverride || c.name,
    side: c.side,
    x, y,
    px: x, py: y,           // render position, slides toward x/y
    hp: c.hp, maxHp: c.hp,
    atk: c.atk, def: c.def, spd: c.spd, mov: c.mov,
    range: c.range.slice(),
    acted: false,
    cooldown: 0,
    guard: 0,               // bonus defence from Bulwark
    poison: 0,              // rounds of poison remaining
    slowed: false,          // movement halved this activation
    flash: 0,               // hit-flash timer for the renderer
    dead: false,
  };
}

export const HERO_NAMES = {
  knight: "Ser Branna",
  archer: "Wren",
  mage: "Cinder",
  cleric: "Mother Lume",
  lancer: "Tomas",
};
