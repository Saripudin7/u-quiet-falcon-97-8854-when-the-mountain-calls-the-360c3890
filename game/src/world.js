// world.js — seeded generation of the nine-region mountain pass.
//
// One seed fixes everything: the shape of each region, where the gear
// caches lie, which beasts prowl, the single quest (relic / curse / beast)
// and the true clue that names the objective. No file is read at run time;
// the whole mountain is built from the seed string alone.

import { RNG } from './rng.js';

export const MAP_W = 52;
export const MAP_H = 22;

// Tile legend (all plain ASCII, drawn by render.js):
//   '#' rock wall      '.' trail / open ground   'T' pine
//   '*' snow drift     '~' water / chasm gap    '=' ice sheet
//   '+' rope bridge    '<' way down (entry)     '>' way up (exit)
//   '!' shrine         '$' gear cache           '?' clue stone
//   'O' quest objective (relic vault / bell shrine)
//   '%' trail food (+1 ration)
export const TILE = {
  WALL: '#',
  GROUND: '.',
  PINE: 'T',
  SNOW: '*',
  WATER: '~',
  ICE: '=',
  BRIDGE: '+',
  ENTRY: '<',
  EXIT: '>',
  SHRINE: '!',
  CACHE: '$',
  CLUE: '?',
  OBJECTIVE: 'O',
  FOOD: '%',
};

export const REGIONS = [
  { name: 'Pine Gate', hazard: null, blurb: 'Pines and a cold wind. The climb begins.' },
  { name: 'Goat Trail', hazard: null, blurb: 'Narrow ledges. Goats watch from the rocks.' },
  { name: 'Old Shrine', hazard: null, blurb: 'A weathered shrine. Someone left an offering.' },
  { name: 'Mist Hollow', hazard: 'mist', blurb: 'Mist thick as wool. Sound carries oddly here.' },
  { name: 'Ice Shelf', hazard: 'ice', blurb: 'Blue ice underfoot. Crampons or a careful slide.' },
  { name: 'Dark Hollow', hazard: 'dark', blurb: 'A cave mouth swallows the light. A torch helps.' },
  { name: 'Chasm Crossing', hazard: 'chasm', blurb: 'The trail ends at a gap. A rope is the way over.' },
  { name: 'Blizzard Ridge', hazard: 'cold', blurb: 'Wind that bites through cloth. A warm cloak helps.' },
  { name: 'The Summit', hazard: null, blurb: 'The top of the world. The quest ends here.' },
];

export const GEAR = {
  crampons: { name: 'Crampons', icon: 'C', desc: 'Grip the ice of the Ice Shelf (Region 5).' },
  torch: { name: 'Torch', icon: 'T', desc: 'Light the Dark Hollow (Region 6); scares beasts.' },
  rope: { name: 'Rope', icon: 'R', desc: 'Cross the chasm (Region 7).' },
  cloak: { name: 'Warm Cloak', icon: 'W', desc: 'Endure the Blizzard Ridge (Region 8).' },
  axe: { name: 'Iron Axe', icon: 'A', desc: 'A real weapon. Strikes hit twice as hard.' },
};

export const BEAST_TYPES = {
  goat: { char: 'g', name: 'Mountain Goat', hp: 6, atk: 2, speed: 1, timid: true, xp: 5 },
  wolf: { char: 'w', name: 'Grey Wolf', hp: 10, atk: 3, speed: 1, timid: false, xp: 10 },
  crow: { char: 'c', name: 'Stone Crow', hp: 5, atk: 2, speed: 2, timid: false, xp: 5 },
  troll: { char: 't', name: 'Rock Troll', hp: 18, atk: 4, speed: 1, timid: false, xp: 20 },
  beast: { char: 'B', name: 'Summit Beast', hp: 30, atk: 6, speed: 1, timid: false, xp: 50 },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Climb to the Summit (Region 9), take the Sun Relic from its vault, and bring it back down to Pine Gate.',
    objectiveLabel: 'Sun Relic',
  },
  curse: {
    title: 'Break the Mountain Curse',
    goal: 'Climb to the Summit (Region 9) and ring the bell at the summit shrine to break the curse, then return to Pine Gate.',
    objectiveLabel: 'Summit Bell',
  },
  beast: {
    title: 'Drive Out the Summit Beast',
    goal: 'Climb to the Summit (Region 9), drive out the beast that lairs there, and return to Pine Gate.',
    objectiveLabel: 'Summit Beast',
  },
};

function blankMap() {
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? TILE.WALL : TILE.GROUND);
    }
    tiles.push(row);
  }
  return tiles;
}

// Carve a guaranteed walkable trail from entry (left) to exit (right).
function carveTrail(rng, tiles) {
  let x = 1;
  let y = rng.int(4, MAP_H - 5);
  const entry = { x, y };
  tiles[y][x] = TILE.ENTRY;
  while (x < MAP_W - 2) {
    tiles[y][x] = tiles[y][x] === TILE.WALL ? TILE.GROUND : tiles[y][x];
    const r = rng.float();
    if (r < 0.62) {
      x += 1;
    } else if (r < 0.81) {
      y = Math.max(1, Math.min(MAP_H - 2, y + rng.pick([-1, 1])));
    } else {
      x += 1;
      y = Math.max(1, Math.min(MAP_H - 2, y + rng.pick([-1, 1])));
    }
    if (tiles[y][x] === TILE.WALL) tiles[y][x] = TILE.GROUND;
    if (rng.chance(0.35)) {
      const ny = Math.max(1, Math.min(MAP_H - 2, y + rng.pick([-1, 1])));
      if (tiles[ny][x] === TILE.WALL) tiles[ny][x] = TILE.GROUND;
    }
  }
  const exit = { x: MAP_W - 2, y };
  tiles[y][x] = TILE.EXIT;
  return { entry, exit };
}

function scatter(rng, tiles, char, count, avoid) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 40) {
    guard++;
    const x = rng.int(2, MAP_W - 3);
    const y = rng.int(2, MAP_H - 3);
    if (tiles[y][x] !== TILE.GROUND) continue;
    if (avoid && avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 3)) continue;
    tiles[y][x] = char;
    placed++;
  }
}

function freeGroundNear(rng, tiles, near, radius) {
  for (let tries = 0; tries < 60; tries++) {
    const x = Math.max(1, Math.min(MAP_W - 2, near.x + rng.int(-radius, radius)));
    const y = Math.max(1, Math.min(MAP_H - 2, near.y + rng.int(-radius, radius)));
    if (tiles[y][x] === TILE.GROUND) return { x, y };
  }
  return { x: near.x + 1, y: near.y };
}

function buildRegion(rng, index) {
  const info = REGIONS[index];
  const tiles = blankMap();
  const { entry, exit } = carveTrail(rng, tiles);
  // A couple of clearings off the trail, for room to manoeuvre.
  for (let i = 0; i < 2; i++) {
    const cx = rng.int(6, MAP_W - 8);
    const cy = rng.int(4, MAP_H - 5);
    for (let y = cy; y < cy + 3; y++) {
      for (let x = cx; x < cx + 4; x++) {
        if (tiles[y][x] === TILE.WALL) tiles[y][x] = TILE.GROUND;
      }
    }
  }
  scatter(rng, tiles, TILE.PINE, rng.int(6, 12), [entry, exit]);
  scatter(rng, tiles, TILE.WALL, rng.int(4, 8), [entry, exit]);
  scatter(rng, tiles, TILE.SNOW, rng.int(4, 9), [entry, exit]);
  scatter(rng, tiles, TILE.FOOD, 2, [entry, exit]);

  const region = {
    index,
    name: info.name,
    hazard: info.hazard,
    blurb: info.blurb,
    tiles,
    entry,
    exit,
    beasts: [],
    caches: [],
    clue: null,
    objective: null,
    shrine: null,
    changed: false,
    changes: [],
  };

  // Region hazards, drawn on the map.
  if (index === 3) {
    // Mist Hollow: a shallow stream across the middle.
    const sx = rng.int(14, MAP_W - 16);
    for (let y = 2; y < MAP_H - 2; y++) tiles[y][sx] = TILE.WATER;
    tiles[entry.y][sx] = TILE.GROUND; // a ford on the trail
  }
  if (index === 4) {
    // Ice Shelf: sheets of ice over the trail.
    for (let i = 0; i < 14; i++) {
      const x = rng.int(6, MAP_W - 6);
      const y = rng.int(2, MAP_H - 3);
      if (tiles[y][x] === TILE.GROUND) tiles[y][x] = TILE.ICE;
    }
  }
  if (index === 6) {
    // Chasm Crossing: a wide gap with a single rope bridge.
    const gx = rng.int(20, MAP_W - 24);
    for (let y = 1; y < MAP_H - 1; y++) tiles[y][gx] = TILE.WATER;
    for (let y = 1; y < MAP_H - 1; y++) tiles[y][gx + 1] = TILE.WATER;
    const by = rng.int(4, MAP_H - 5);
    tiles[by][gx] = TILE.BRIDGE;
    tiles[by][gx + 1] = TILE.BRIDGE;
    tiles[entry.y][gx] = TILE.WATER;
    tiles[entry.y][gx + 1] = TILE.WATER;
    region.chasm = { x: gx, bridgeY: by };
  }
  if (index === 2) {
    // Old Shrine: a shrine off the trail.
    const s = freeGroundNear(rng, tiles, entry, 8);
    tiles[s.y][s.x] = TILE.SHRINE;
    region.shrine = s;
  }

  // Beasts: more and tougher the higher you climb.
  const table = [
    ['goat', 'goat', 'wolf'],
    ['goat', 'wolf', 'wolf'],
    ['wolf', 'crow', 'goat'],
    ['wolf', 'crow', 'crow'],
    ['wolf', 'troll', 'crow'],
    ['troll', 'wolf', 'crow'],
    ['troll', 'troll', 'wolf'],
    ['troll', 'wolf', 'wolf'],
    [],
  ];
  const picks = table[index];
  for (const type of picks) {
    // Beasts prowl the middle of the region — never camped on the entry
    // or the exit, so the trail is never walled off by teeth.
    const spot = freeGroundNear(rng, tiles, { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) }, 14);
    if (Math.abs(spot.x - entry.x) + Math.abs(spot.y - entry.y) < 5) continue;
    if (Math.abs(spot.x - exit.x) + Math.abs(spot.y - exit.y) < 5) continue;
    const base = BEAST_TYPES[type];
    region.beasts.push({
      type,
      char: base.char,
      name: base.name,
      x: spot.x,
      y: spot.y,
      hp: base.hp,
      maxHp: base.hp,
      atk: base.atk,
      speed: base.speed,
      timid: base.timid,
      xp: base.xp,
    });
  }
  return region;
}

export function generateWorld(seed) {
  const rng = new RNG(seed);
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const quest = QUESTS[questType];

  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(buildRegion(rng, i));

  // The clue stone stands in Region 2 (Goat Trail): it always tells the
  // truth — the quest, the objective's region, and the gear the pass demands.
  const clueSpot = freeGroundNear(rng, regions[1].tiles, regions[1].entry, 6);
  regions[1].tiles[clueSpot.y][clueSpot.x] = TILE.CLUE;
  const clueText =
    questType === 'relic'
      ? '“The Sun Relic sleeps in the Summit vault (Region 9). The pass demands crampons for the ice, a torch for the dark, a rope for the chasm and a cloak for the storm. Bring the relic home.”'
      : questType === 'curse'
        ? '“The curse breaks only at the Summit bell (Region 9). The pass demands crampons for the ice, a torch for the dark, a rope for the chasm and a cloak for the storm. Ring it, then come home.”'
        : '“A beast lairs at the Summit (Region 9) and must be driven out — an axe helps, and the pass demands crampons for the ice, a torch for the dark, a rope for the chasm and a cloak for the storm.”';
  regions[1].clue = { x: clueSpot.x, y: clueSpot.y, text: clueText };

  // Gear caches, each on the way to the region that needs it.
  const cachePlan = [
    { region: 1, gear: 'crampons' },
    { region: 2, gear: 'torch' },
    { region: 3, gear: 'rope' },
    { region: 3, gear: 'axe' },
    { region: 5, gear: 'cloak' },
  ];
  for (const plan of cachePlan) {
    const region = regions[plan.region];
    const spot = freeGroundNear(rng, region.tiles, region.exit, 7);
    region.tiles[spot.y][spot.x] = TILE.CACHE;
    region.caches.push({ x: spot.x, y: spot.y, gear: plan.gear, taken: false });
  }

  // The quest objective waits in Region 9, the Summit.
  const summit = regions[8];
  const objSpot = freeGroundNear(rng, summit.tiles, summit.exit, 6);
  if (questType === 'beast') {
    summit.tiles[objSpot.y][objSpot.x] = TILE.GROUND;
    const boss = BEAST_TYPES.beast;
    summit.beasts.push({
      type: 'beast',
      char: boss.char,
      name: boss.name,
      x: objSpot.x,
      y: objSpot.y,
      hp: boss.hp,
      maxHp: boss.hp,
      atk: boss.atk,
      speed: boss.speed,
      timid: false,
      xp: boss.xp,
    });
    summit.objective = { x: objSpot.x, y: objSpot.y, kind: 'beast' };
  } else {
    summit.tiles[objSpot.y][objSpot.x] = questType === 'relic' ? TILE.OBJECTIVE : TILE.SHRINE;
    summit.objective = { x: objSpot.x, y: objSpot.y, kind: questType };
    if (questType === 'curse') summit.shrine = objSpot;
  }

  return { seed, questType, quest, regions, clueText };
}

// The return journey: the mountain shifts behind the climber. Called once,
// when the quest objective is settled, before the walk back down.
export function applyReturnChanges(world) {
  const rng = new RNG(world.seed + ':return');
  for (const region of world.regions) {
    if (region.index === 0) continue;
    const changes = [];
    // An avalanche drops rockfall across the old trail in a few regions.
    if (rng.chance(0.6)) {
      let dropped = 0;
      for (let tries = 0; tries < 40 && dropped < 5; tries++) {
        const x = rng.int(3, MAP_W - 4);
        const y = rng.int(2, MAP_H - 3);
        if (region.tiles[y][x] === TILE.GROUND) {
          region.tiles[y][x] = TILE.WALL;
          dropped++;
        }
      }
      if (dropped > 0) changes.push(`an avalanche buried part of the old trail (${dropped} rockfalls)`);
    }
    // A rockfall opens a shortcut somewhere else.
    if (rng.chance(0.5)) {
      let opened = 0;
      for (let tries = 0; tries < 40 && opened < 6; tries++) {
        const x = rng.int(3, MAP_W - 4);
        const y = rng.int(2, MAP_H - 3);
        if (region.tiles[y][x] === TILE.WALL) {
          region.tiles[y][x] = TILE.GROUND;
          opened++;
        }
      }
      if (opened > 0) changes.push('a rockfall opened a new shortcut');
    }
    // Hungry beasts move back into the emptied regions.
    if (rng.chance(0.7) && region.beasts.length < 4) {
      const type = rng.pick(['wolf', 'crow', 'goat']);
      const base = BEAST_TYPES[type];
      const spot = freeGroundNear(rng, region.tiles, region.entry, 8);
      region.beasts.push({
        type,
        char: base.char,
        name: 'Hungry ' + base.name,
        x: spot.x,
        y: spot.y,
        hp: base.hp + 2,
        maxHp: base.hp + 2,
        atk: base.atk + 1,
        speed: base.speed,
        timid: false,
        xp: base.xp,
      });
      changes.push(`a hungry ${base.name.toLowerCase()} moved in`);
    }
    if (region.hazard === 'mist') changes.push('the mist has thickened — sight is short');
    if (region.index === 6 && region.chasm) {
      // The rope bridge is gone; the gap must be crossed on the rope again.
      region.tiles[region.chasm.bridgeY][region.chasm.x] = TILE.WATER;
      region.tiles[region.chasm.bridgeY][region.chasm.x + 1] = TILE.WATER;
      changes.push('the rope bridge has collapsed — cross on your rope');
    }
    if (changes.length > 0) {
      region.changed = true;
      region.changes = changes;
    }
  }
}
