export const TERRAIN = {
  PLAIN:  { id: 'PLAIN',  name: 'Grassland',      moveCost: 1, defBonus: 0,  atkBonus: 0,  elev: 0, passable: true,  blocksLoS: false, color: '#1f3328', accent: '#2c4a38', desc: 'Open ground. Standard movement.' },
  FOREST: { id: 'FOREST', name: 'Ironwood Grove', moveCost: 2, defBonus: 22, atkBonus: 0,  elev: 0, passable: true,  blocksLoS: false, color: '#162b21', accent: '#367554', desc: '+22% Evasion cover · Move cost 2.' },
  HIGH:   { id: 'HIGH',   name: 'Basalt Ridge',   moveCost: 1, defBonus: 10, atkBonus: 4,  elev: 1, passable: true,  blocksLoS: false, color: '#3b3746', accent: '#6d6480', desc: 'High ground: +4 DMG, +12% Hit, +10% Eva.' },
  SHRINE: { id: 'SHRINE', name: 'Sun Shrine',     moveCost: 1, defBonus: 10, atkBonus: 0,  elev: 0, passable: true,  blocksLoS: false, color: '#2b2d47', accent: '#f5b942', desc: 'Heals occupying unit +12 HP at turn start.' },
  WATER:  { id: 'WATER',  name: 'Abyssal Canal',  moveCost: 99,defBonus: 0,  atkBonus: 0,  elev: -1,passable: false, blocksLoS: false, color: '#0f2744', accent: '#38bdf8', desc: 'Impassable chasm. Arrows/spells fly over.' },
  WALL:   { id: 'WALL',   name: 'Obsidian Pillar',moveCost: 99,defBonus: 0,  atkBonus: 0,  elev: 2, passable: false, blocksLoS: true,  color: '#252932', accent: '#4b5563', desc: 'Solid pillar. Blocks movement & line of sight.' },
};

const CHAR_MAP = {
  '.': TERRAIN.PLAIN,
  'F': TERRAIN.FOREST,
  'H': TERRAIN.HIGH,
  'S': TERRAIN.SHRINE,
  '~': TERRAIN.WATER,
  '#': TERRAIN.WALL,
};

export const MAPS = [
  {
    id: 'bridge',
    name: 'Highland Bridge (10x8)',
    cols: 10,
    rows: 8,
    rowsData: [
      '..F.HH.F..',
      '.F..##..F.',
      '...H~~H...',
      '.S.H..H.F.',
      '.F.H..H.S.',
      '...H~~H...',
      '.F..##..F.',
      '..F.HH.F..',
    ],
    playerSpawns: [
      { x: 0, y: 2, cls: 'VANGUARD' },
      { x: 1, y: 1, cls: 'RANGER' },
      { x: 0, y: 5, cls: 'PYRE' },
      { x: 1, y: 6, cls: 'CLERIC' },
    ],
    enemySpawns: [
      { x: 8, y: 2, cls: 'LANCER' },
      { x: 8, y: 5, cls: 'STALKER' },
      { x: 9, y: 3, cls: 'HEXER' },
      { x: 9, y: 4, cls: 'GOLEM' },
    ],
  },
  {
    id: 'ruin',
    name: 'Sunken Shrine (10x8)',
    cols: 10,
    rows: 8,
    rowsData: [
      '..~~..~~..',
      '.F.H..H.F.',
      '...#SS#...',
      '.H......H.',
      '.H......H.',
      '...#SS#...',
      '.F.H..H.F.',
      '..~~..~~..',
    ],
    playerSpawns: [
      { x: 0, y: 3, cls: 'VANGUARD' },
      { x: 0, y: 4, cls: 'CLERIC' },
      { x: 1, y: 2, cls: 'RANGER' },
      { x: 1, y: 5, cls: 'PYRE' },
    ],
    enemySpawns: [
      { x: 8, y: 2, cls: 'STALKER' },
      { x: 9, y: 3, cls: 'LANCER' },
      { x: 9, y: 4, cls: 'GOLEM' },
      { x: 8, y: 5, cls: 'HEXER' },
    ],
  },
  {
    id: 'citadel',
    name: 'Citadel Steps (10x8)',
    cols: 10,
    rows: 8,
    rowsData: [
      '....##....',
      '.F.HHHH.F.',
      '.~..##..~.',
      '..F.SS.F..',
      '..F.SS.F..',
      '.~..##..~.',
      '.F.HHHH.F.',
      '....##....',
    ],
    playerSpawns: [
      { x: 0, y: 1, cls: 'RANGER' },
      { x: 1, y: 3, cls: 'VANGUARD' },
      { x: 1, y: 4, cls: 'CLERIC' },
      { x: 0, y: 6, cls: 'PYRE' },
    ],
    enemySpawns: [
      { x: 8, y: 1, cls: 'HEXER' },
      { x: 8, y: 3, cls: 'GOLEM' },
      { x: 8, y: 4, cls: 'LANCER' },
      { x: 9, y: 6, cls: 'STALKER' },
    ],
  },
];

export function buildMapGrid(mapDef) {
  const grid = [];
  for (let y = 0; y < mapDef.rows; y++) {
    const row = [];
    const str = mapDef.rowsData[y];
    for (let x = 0; x < mapDef.cols; x++) {
      row.push(CHAR_MAP[str[x]] ?? TERRAIN.PLAIN);
    }
    grid.push(row);
  }
  return grid;
}
