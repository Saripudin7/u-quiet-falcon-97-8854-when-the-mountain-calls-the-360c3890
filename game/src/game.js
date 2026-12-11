// game.js — the turn engine of When the Mountain Calls.
//
// Pure state machine: no DOM here, so the rules can be tested in Node.
// One keypress is one turn: the adventurer acts, then every beast in the
// region acts, then the mountain itself (cold, slips) has its say.
//
// The heart of the game is the ordinary encounter. Bumping a beast opens a
// choice, and the choice matters: a strike is strongest in a narrow place
// where the beast is cornered, a torch can scatter it, a ration can buy
// peace from a hungry animal, and bracing halves the next blow. Gear found
// in the pass gates the dangers ahead: ice, dark, chasm and storm.

import { RNG } from './rng.js';
import { TILE, MAP_W, MAP_H, GEAR, BEAST_TYPES, generateWorld, applyReturnChanges } from './world.js';

export const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const WEAPON_BASE_DMG = 4;
const WEAPON_AXE_DMG = 8;
const TORCH_DMG = 6;

export function newGame(seed) {
  const world = generateWorld(seed);
  const region = world.regions[0];
  return {
    world,
    seed,
    regionIndex: 0,
    player: {
      x: region.entry.x,
      y: region.entry.y,
      hp: 30,
      maxHp: 30,
      stamina: 10,
      maxStamina: 10,
      rations: 4,
      torches: 2,
      gear: new Set(),
      weapon: 'Walking Stick',
    },
    turns: 0,
    score: 0,
    beastsDefeated: 0,
    regionsVisited: new Set([0]),
    mode: 'title', // title | play | encounter | dead | won
    encounter: null, // { beast, cornered, braced }
    objectiveDone: false,
    returning: false,
    causeOfDeath: null,
    log: [
      'You stand at Pine Gate. The mountain calls.',
      'Find the clue stone — it tells the truth about this climb.',
      'Move with arrow keys or WASD. Bump a beast to face it.',
    ],
    banner: null,
    clueFound: false,
    coldTick: 0,
  };
}

export function currentRegion(state) {
  return state.world.regions[state.regionIndex];
}

export function tileAt(state, x, y) {
  return currentRegion(state).tiles[y][x];
}

export function beastAt(state, x, y) {
  return currentRegion(state).beasts.find((b) => b.x === x && b.y === y) || null;
}

export function hasGear(state, gear) {
  return state.player.gear.has(gear);
}

function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

// Visibility radius: darkness and thickened mist shrink it; a torch opens it.
export function sightRadius(state) {
  const region = currentRegion(state);
  let r = 14;
  if (region.hazard === 'dark' && !hasGear(state, 'torch')) r = 3;
  if (region.hazard === 'dark' && hasGear(state, 'torch')) r = 8;
  if (region.hazard === 'mist') r = 6;
  if (region.changed && region.hazard === 'mist') r = 4;
  return r;
}

function isWall(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
  return tileAt(state, x, y) === TILE.WALL;
}

// How many of the 8 neighbours are walls — a beast with 4+ is cornered.
function corneredCount(state, beast) {
  let walls = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (isWall(state, beast.x + dx, beast.y + dy)) walls++;
    }
  }
  return walls;
}

function canEnter(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === TILE.WALL) return { ok: false, why: 'solid rock' };
  if (t === TILE.ICE && !hasGear(state, 'crampons')) {
    return { ok: false, why: 'ice — you need crampons (Region 2 cache)' };
  }
  if (t === TILE.WATER) {
    const region = currentRegion(state);
    if (region.hazard === 'chasm' && !hasGear(state, 'rope')) {
      return { ok: false, why: 'the chasm — you need a rope (Region 4 cache)' };
    }
  }
  if (t === TILE.BRIDGE) {
    const region = currentRegion(state);
    if (region.hazard === 'chasm' && !hasGear(state, 'rope')) {
      return { ok: false, why: 'the broken bridge — you need a rope to cross (Region 4 cache)' };
    }
  }
  return { ok: true };
}

function stepOn(state, x, y) {
  const region = currentRegion(state);
  const t = tileAt(state, x, y);
  const p = state.player;
  if (t === TILE.CACHE) {
    const cache = region.caches.find((c) => c.x === x && c.y === y && !c.taken);
    if (cache) {
      cache.taken = true;
      region.tiles[y][x] = TILE.GROUND;
      p.gear.add(cache.gear);
      if (cache.gear === 'axe') p.weapon = 'Iron Axe';
      pushLog(state, `Found ${GEAR[cache.gear].name}! ${GEAR[cache.gear].desc}`);
      state.score += 10;
    }
  }
  if (t === TILE.FOOD) {
    region.tiles[y][x] = TILE.GROUND;
    p.rations += 1;
    pushLog(state, `Trail food! (+1 ration, ${p.rations} now)`);
  }
  if (t === TILE.CLUE && region.clue) {
    state.clueFound = true;
    pushLog(state, `Clue stone: ${state.world.clueText}`);
    state.score += 5;
  }
  if (t === TILE.SHRINE && region.shrine && !region.shrineUsed) {
    region.shrineUsed = true;
    p.hp = Math.min(p.maxHp, p.hp + 6);
    pushLog(state, 'An old shrine. You rest a moment by it and feel steadier. (+6 HP)');
  }
  if (region.objective && region.objective.x === x && region.objective.y === y && !state.objectiveDone) {
    if (region.objective.kind === 'relic') {
      state.objectiveDone = true;
      p.gear.add('relic');
      region.tiles[y][x] = TILE.GROUND;
      pushLog(state, 'You lift the Sun Relic from its vault. It is warm as a coal.');
      completeObjective(state);
    } else if (region.objective.kind === 'curse') {
      state.objectiveDone = true;
      pushLog(state, 'You ring the summit bell. The curse breaks like thin ice — the mountain exhales.');
      completeObjective(state);
    }
    // kind 'beast' is settled by defeating the boss, not by stepping here.
  }
  if (t === TILE.EXIT) {
    if (state.regionIndex < 8) {
      state.regionIndex++;
      state.regionsVisited.add(state.regionIndex);
      const next = currentRegion(state);
      state.player.x = next.entry.x;
      state.player.y = next.entry.y;
      pushLog(state, `Region ${state.regionIndex + 1}/9 — ${next.name}. ${next.blurb}`);
      if (next.changed) {
        pushLog(state, `This region has CHANGED: ${next.changes.join('; ')}.`);
      }
    }
  }
  if (t === TILE.ENTRY) {
    if (state.regionIndex > 0) {
      state.regionIndex--;
      const prev = currentRegion(state);
      state.player.x = prev.exit.x;
      state.player.y = prev.exit.y;
      pushLog(state, `Back to Region ${state.regionIndex + 1}/9 — ${prev.name}.`);
      if (prev.changed) {
        pushLog(state, `This region has CHANGED: ${prev.changes.join('; ')}.`);
      }
    } else if (state.returning && state.objectiveDone) {
      winRun(state);
    }
  }
}

function completeObjective(state) {
  state.returning = true;
  state.banner = 'THE PASS HAS CHANGED';
  applyReturnChanges(state.world);
  // Settling the quest steadies you for the walk home.
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 10);
  pushLog(state, 'Settling the quest steadies your heart. (+10 HP for the road home)');
  pushLog(state, 'THE PASS HAS CHANGED behind you — avalanches, new shortcuts, hungry beasts. Get home to Pine Gate.');
  state.score += 50;
}

function winRun(state) {
  state.mode = 'won';
  const rank =
    state.score >= 220 ? 'S — Legend of the Pass' :
    state.score >= 170 ? 'A — True Mountaineer' :
    state.score >= 120 ? 'B — Seasoned Climber' : 'C — Lucky Wanderer';
  state.endSummary = {
    outcome: state.world.quest.title + ' — complete!',
    rank,
    turns: state.turns,
    score: state.score,
    beasts: state.beastsDefeated,
    regions: state.regionsVisited.size,
    seed: state.seed,
  };
  pushLog(state, `You made it home. ${state.world.quest.title} — complete!`);
}

function die(state, cause) {
  state.mode = 'dead';
  state.causeOfDeath = cause;
  state.endSummary = {
    outcome: 'The mountain keeps you.',
    rank: '—',
    turns: state.turns,
    score: state.score,
    beasts: state.beastsDefeated,
    regions: state.regionsVisited.size,
    seed: state.seed,
  };
  pushLog(state, `You died — ${cause}. The mountain keeps you.`);
}

// --- Encounters -----------------------------------------------------------

export function openEncounter(state, beast) {
  const cornered = corneredCount(state, beast) >= 4;
  state.mode = 'encounter';
  state.encounter = { beast, cornered, braced: false };
  const where = cornered
    ? 'It is cornered in the narrow pass — your strikes deal +2 here.'
    : 'Open ground — it can circle you. A torch or a ration may serve better than a straight fight.';
  pushLog(state, `A ${beast.name} blocks the way! (HP ${beast.hp}) ${where}`);
}

export function encounterChoices(state) {
  const p = state.player;
  const e = state.encounter;
  if (!e) return [];
  const strikeDmg = (hasGear(state, 'axe') ? WEAPON_AXE_DMG : WEAPON_BASE_DMG) + (e.cornered ? 2 : 0);
  return [
    {
      key: '1',
      label: 'Strike',
      detail: `${strikeDmg} damage. The ${e.beast.name} strikes back (${e.beast.atk}${e.braced ? ' → halved, you braced' : ''}). Costs 2 stamina.`,
      enabled: p.stamina >= 2,
    },
    {
      key: '2',
      label: 'Throw torch',
      detail: p.torches > 0
        ? `${TORCH_DMG} fire damage, 50% the beast flees. Uses 1 torch (${p.torches} left).`
        : 'No torches left.',
      enabled: p.torches > 0,
    },
    {
      key: '3',
      label: 'Offer a ration',
      detail: p.rations > 0
        ? 'Goats, wolves and crows take the food and leave. Trolls and the Summit Beast ignore it.'
        : 'No rations left.',
      enabled: p.rations > 0,
    },
    {
      key: '4',
      label: 'Dodge and brace',
      detail: 'Next blow against you is halved. Restores 2 stamina. The beast may still close in.',
      enabled: true,
    },
    {
      key: '5',
      label: 'Step back',
      detail: 'Give ground one step. The beast may follow — lure it into the narrow pass to corner it.',
      enabled: true,
    },
  ];
}

function removeBeast(state, beast) {
  const region = currentRegion(state);
  region.beasts = region.beasts.filter((b) => b !== beast);
}

function beastDefeated(state, beast) {
  removeBeast(state, beast);
  state.beastsDefeated++;
  state.score += beast.xp;
  pushLog(state, `The ${beast.name} is defeated. (+${beast.xp} score)`);
  if (beast.type === 'beast') {
    state.objectiveDone = true;
    pushLog(state, 'The Summit Beast is driven out, howling into the storm!');
    completeObjective(state);
  }
  state.mode = 'play';
  state.encounter = null;
}

function beastCounter(state, beast) {
  const e = state.encounter;
  let dmg = beast.atk;
  if (e && e.braced) {
    dmg = Math.max(1, Math.floor(dmg / 2));
    e.braced = false;
    pushLog(state, `You brace — the blow lands softer (${dmg} damage).`);
  } else {
    pushLog(state, `The ${beast.name} strikes back for ${dmg}.`);
  }
  hurtPlayer(state, dmg, `a ${beast.name}'s blow`);
}

function hurtPlayer(state, dmg, cause) {
  state.player.hp -= dmg;
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    die(state, cause);
  }
}

export function chooseEncounter(state, key) {
  if (state.mode !== 'encounter' || !state.encounter) return;
  const p = state.player;
  const e = state.encounter;
  const beast = e.beast;
  const strikeDmg = (hasGear(state, 'axe') ? WEAPON_AXE_DMG : WEAPON_BASE_DMG) + (e.cornered ? 2 : 0);

  if (key === '1') {
    if (p.stamina < 2) {
      pushLog(state, 'Too winded to strike — brace (4) to catch your breath.');
      return;
    }
    p.stamina -= 2;
    beast.hp -= strikeDmg;
    pushLog(state, `You strike the ${beast.name} for ${strikeDmg}${e.cornered ? ' (cornered!)' : ''}.`);
    if (beast.hp <= 0) {
      beastDefeated(state, beast);
    } else if (strikeDmg >= beast.maxHp / 2) {
      pushLog(state, `The blow staggers the ${beast.name} — it cannot answer!`);
    } else {
      beastCounter(state, beast);
    }
  } else if (key === '2') {
    if (p.torches <= 0) return;
    p.torches -= 1;
    beast.hp -= TORCH_DMG;
    pushLog(state, `You hurl a burning torch — ${TORCH_DMG} fire damage!`);
    if (beast.hp <= 0) {
      beastDefeated(state, beast);
    } else if (beast.type !== 'beast' && new RNG(state.seed + ':torch:' + state.turns).chance(0.5)) {
      // A burning beast flees — but the Summit Beast is too big to scare.
      removeBeast(state, beast);
      pushLog(state, `The burning ${beast.name} flees shrieking into the rocks!`);
      state.mode = 'play';
      state.encounter = null;
    } else {
      beastCounter(state, beast);
    }
  } else if (key === '3') {
    if (p.rations <= 0) return;
    p.rations -= 1;
    if (['goat', 'wolf', 'crow'].includes(beast.type)) {
      removeBeast(state, beast);
      pushLog(state, `You set down a ration. The ${beast.name} eats, watches you, and ambles away. Peace, bought cheap.`);
      state.mode = 'play';
      state.encounter = null;
    } else {
      pushLog(state, `The ${beast.name} sniffs your ration and ignores it. It wants a fight.`);
      beastCounter(state, beast);
    }
  } else if (key === '4') {
    e.braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 2);
    pushLog(state, 'You plant your feet and brace. (+2 stamina, next blow halved)');
  } else if (key === '5') {
    // Step back: move away from the beast if the tile behind is free.
    const dx = Math.sign(p.x - beast.x);
    const dy = Math.sign(p.y - beast.y);
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (canEnter(state, nx, ny).ok && !beastAt(state, nx, ny)) {
      p.x = nx;
      p.y = ny;
      pushLog(state, 'You give ground, step by step.');
      state.mode = 'play';
      state.encounter = null;
    } else {
      pushLog(state, 'No room to step back — rock at your back!');
    }
  }
  if (state.mode === 'play' || state.mode === 'encounter') {
    endTurn(state);
  }
}

// --- Turns ----------------------------------------------------------------

function beastAct(state, beast) {
  const p = state.player;
  if (state.mode === 'dead' || state.mode === 'won') return;
  const dist = Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y);
  if (dist > 5) return; // too far to care
  if (dist === 1) {
    // Adjacent: it attacks — unless this is the beast you are already
    // facing in the encounter panel, which countered your last choice.
    if (state.mode === 'encounter' && state.encounter && state.encounter.beast === beast) return;
    beastCounter(state, beast);
    return;
  }
  // Step toward the player (crows are quick and may step twice). A beast
  // that spends its turn closing in does not also strike: you get your
  // turn to answer — bump it to fight, or give ground.
  const steps = beast.speed;
  for (let s = 0; s < steps; s++) {
    const dx = Math.sign(p.x - beast.x);
    const dy = Math.sign(p.y - beast.y);
    const options = [];
    if (dx !== 0) options.push({ x: beast.x + dx, y: beast.y });
    if (dy !== 0) options.push({ x: beast.x, y: beast.y + dy });
    const rng = new RNG(state.seed + ':beast:' + state.turns + ':' + beast.x + ',' + beast.y);
    rng.shuffle(options);
    for (const o of options) {
      if (o.x === p.x && o.y === p.y) continue;
      if (isWall(state, o.x, o.y)) continue;
      if (beastAt(state, o.x, o.y)) continue;
      if (tileAt(state, o.x, o.y) === TILE.WATER && currentRegion(state).hazard === 'chasm') continue;
      beast.x = o.x;
      beast.y = o.y;
      break;
    }
  }
}

function endTurn(state) {
  state.turns++;
  const p = state.player;
  if (p.stamina < p.maxStamina) p.stamina += 1;
  // The mountain itself: cold on the Blizzard Ridge without a cloak.
  const region = currentRegion(state);
  if (region.hazard === 'cold' && !hasGear(state, 'cloak')) {
    state.coldTick++;
    if (state.coldTick % 5 === 0) {
      hurtPlayer(state, 1, 'the biting cold of Blizzard Ridge');
      if (state.mode !== 'dead') pushLog(state, 'The cold bites through your clothes. (-1 HP) Find a warm cloak!');
    }
  }
  if (state.mode === 'dead' || state.mode === 'won') return;
  // Every beast in the region takes its turn.
  for (const beast of [...currentRegion(state).beasts]) {
    if (state.mode === 'dead') break;
    beastAct(state, beast);
  }
  // Timid beasts slip away when badly hurt.
  for (const beast of [...currentRegion(state).beasts]) {
    if (beast.timid && beast.hp <= Math.floor(beast.maxHp / 3)) {
      removeBeast(state, beast);
      pushLog(state, `The wounded ${beast.name} flees.`);
    }
  }
}

export function movePlayer(state, dir) {
  if (state.mode !== 'play') return;
  const p = state.player;
  const nx = p.x + dir.dx;
  const ny = p.y + dir.dy;
  if (isWall(state, nx, ny)) {
    pushLog(state, 'Solid rock. No way through here.');
    return;
  }
  const beast = beastAt(state, nx, ny);
  if (beast) {
    openEncounter(state, beast);
    return;
  }
  const check = canEnter(state, nx, ny);
  if (!check.ok) {
    pushLog(state, `Blocked: ${check.why}.`);
    return;
  }
  const t = tileAt(state, nx, ny);
  if (t === TILE.ICE && !hasGear(state, 'crampons')) {
    // Should not happen (canEnter blocks it), but stay safe.
    pushLog(state, 'The ice is too slick without crampons.');
    return;
  }
  p.x = nx;
  p.y = ny;
  stepOn(state, nx, ny);
  if (state.mode === 'play') endTurn(state);
}

export function startRun(state) {
  if (state.mode === 'title') {
    state.mode = 'play';
    pushLog(state, 'The climb begins. Good luck, climber.');
  }
}

// Eat a ration: +8 HP, costs the turn. The mountain is long; eat.
export function eatRation(state) {
  if (state.mode !== 'play') return;
  const p = state.player;
  if (p.rations <= 0) {
    pushLog(state, 'No rations left. Gear caches sometimes hold food — none here.');
    return;
  }
  if (p.hp >= p.maxHp) {
    pushLog(state, 'You are already hale and whole. Save the ration.');
    return;
  }
  p.rations -= 1;
  p.hp = Math.min(p.maxHp, p.hp + 8);
  pushLog(state, `You eat a ration by the trail. (+8 HP, ${p.rations} left)`);
  endTurn(state);
}

// What the HUD and the screenshots show about the quest.
export function questStatus(state) {
  if (state.objectiveDone && state.returning) return 'Return to Pine Gate (Region 1) — the pass has changed!';
  if (state.objectiveDone) return 'Objective settled — head home!';
  return state.world.quest.goal;
}
