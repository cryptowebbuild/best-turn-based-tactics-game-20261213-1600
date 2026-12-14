export const UNIT_CLASSES = {
  VANGUARD: {
    name: 'Vanguard Knight',
    short: 'VAN',
    hp: 64,
    atk: 18,
    def: 5,
    move: 4,
    range: 1,
    acc: 94,
    crit: 15,
    spd: 6,
    color: '#38bdf8',
    abilities: [
      { id: 'strike', name: 'Halberd Strike', key: '1', range: 1, dmgMult: 1.0, accBonus: 0, cd: 0, type: 'damage', desc: 'Heavy melee blow in range 1.' },
      { id: 'bash', name: 'Shield Slam', key: '2', range: 1, dmgMult: 0.85, accBonus: 5, cd: 2, type: 'push', desc: 'Deals DMG & knocks target back 1 tile (+6 DMG if slammed into wall).' },
    ],
  },
  RANGER: {
    name: 'Arc Ranger',
    short: 'ARC',
    hp: 44,
    atk: 17,
    def: 2,
    move: 4,
    range: 4,
    acc: 90,
    crit: 24,
    spd: 9,
    color: '#34d399',
    abilities: [
      { id: 'shot', name: 'Longbow Shot', key: '1', range: 4, dmgMult: 1.0, accBonus: 0, cd: 0, type: 'damage', desc: 'Precision shot up to 4 tiles away.' },
      { id: 'snipe', name: 'Piercing Volley', key: '2', range: 5, dmgMult: 1.35, accBonus: 12, cd: 2, type: 'pierce', desc: 'Ignores enemy defense & gains +12% Aim.' },
    ],
  },
  PYRE: {
    name: 'Pyre Mage',
    short: 'PYR',
    hp: 40,
    atk: 19,
    def: 1,
    move: 3,
    range: 3,
    acc: 92,
    crit: 15,
    spd: 7,
    color: '#fb923c',
    abilities: [
      { id: 'bolt', name: 'Ember Bolt', key: '1', range: 3, dmgMult: 1.0, accBonus: 4, cd: 0, type: 'damage', desc: 'Arcane fire bolt bypassing terrain cover.' },
      { id: 'nova', name: 'Solar Flare', key: '2', range: 3, dmgMult: 1.15, accBonus: 8, cd: 3, type: 'aoe', desc: '3x3 Cross blast hitting center + adjacent tiles.' },
    ],
  },
  CLERIC: {
    name: 'Runic Cleric',
    short: 'CLR',
    hp: 48,
    atk: 13,
    def: 3,
    move: 4,
    range: 2,
    acc: 95,
    crit: 10,
    spd: 8,
    color: '#c084fc',
    abilities: [
      { id: 'smite', name: 'Radiant Lance', key: '1', range: 2, dmgMult: 1.0, accBonus: 5, cd: 0, type: 'damage', desc: 'Sanctified strike at range 1-2.' },
      { id: 'mend', name: 'Mending Pulse', key: '2', range: 3, dmgMult: 1.5, accBonus: 100, cd: 1, type: 'heal', desc: 'Restores +22 HP to an ally in range 3.' },
    ],
  },
  LANCER: {
    name: 'Dread Lancer',
    short: 'LAN',
    hp: 58,
    atk: 17,
    def: 4,
    move: 4,
    range: 1,
    acc: 90,
    crit: 12,
    spd: 7,
    color: '#fb7185',
    abilities: [
      { id: 'strike', name: 'Dread Pike', key: '1', range: 1, dmgMult: 1.0, accBonus: 0, cd: 0, type: 'damage', desc: 'Melee spear thrust.' },
    ],
  },
  STALKER: {
    name: 'Iron Stalker',
    short: 'STK',
    hp: 42,
    atk: 16,
    def: 2,
    move: 4,
    range: 4,
    acc: 88,
    crit: 20,
    spd: 8,
    color: '#f43f5e',
    abilities: [
      { id: 'shot', name: 'Barbed Bolt', key: '1', range: 4, dmgMult: 1.0, accBonus: 0, cd: 0, type: 'damage', desc: 'Crossbow shot.' },
    ],
  },
  HEXER: {
    name: 'Hex Caster',
    short: 'HEX',
    hp: 38,
    atk: 18,
    def: 1,
    move: 3,
    range: 3,
    acc: 90,
    crit: 14,
    spd: 6,
    color: '#e879f9',
    abilities: [
      { id: 'hex', name: 'Void Shard', key: '1', range: 3, dmgMult: 1.0, accBonus: 4, cd: 0, type: 'damage', desc: 'Dark bolt ignoring forest cover.' },
    ],
  },
  GOLEM: {
    name: 'Siege Golem',
    short: 'GLM',
    hp: 76,
    atk: 20,
    def: 6,
    move: 3,
    range: 1,
    acc: 86,
    crit: 10,
    spd: 4,
    color: '#f59e0b',
    abilities: [
      { id: 'crush', name: 'Granite Fist', key: '1', range: 1, dmgMult: 1.05, accBonus: 0, cd: 0, type: 'damage', desc: 'Crushing heavy strike.' },
    ],
  },
};

export function createUnits(mapDef) {
  const units = [];
  let id = 1;
  for (const s of mapDef.playerSpawns) {
    const c = UNIT_CLASSES[s.cls];
    units.push({
      id: `p${id++}`, team: 'player', cls: s.cls, name: c.name, short: c.short,
      x: s.x, y: s.y, hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def,
      move: c.move, range: c.range, acc: c.acc, crit: c.crit, spd: c.spd,
      color: c.color, moved: false, acted: false,
      abilities: c.abilities.map((a) => ({ ...a, cdLeft: 0 })),
    });
  }
  for (const s of mapDef.enemySpawns) {
    const c = UNIT_CLASSES[s.cls];
    units.push({
      id: `e${id++}`, team: 'enemy', cls: s.cls, name: c.name, short: c.short,
      x: s.x, y: s.y, hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def,
      move: c.move, range: c.range, acc: c.acc, crit: c.crit, spd: c.spd,
      color: c.color, moved: false, acted: false,
      abilities: c.abilities.map((a) => ({ ...a, cdLeft: 0 })),
    });
  }
  return units;
}
