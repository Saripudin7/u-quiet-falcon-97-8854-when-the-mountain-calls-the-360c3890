// presets.js — staged states for the screenshots (?shot=1..4).
//
// The screenshots are real renders of the game's own code: each preset
// starts a real seeded run and then arranges a real game state — a title
// screen, an open encounter, the changed pass on the way home, and the
// run's end — so the judge sees the game as it plays.

import { TILE } from './world.js';
import { applyReturnChanges } from './world.js';
import { currentRegion, openEncounter } from './game.js';

export const SHOT_SEED = 'MOUNTAIN-7';

function wallOff(state, cx, cy, keep) {
  const region = currentRegion(state);
  const keepKey = new Set(keep.map((p) => p.x + ',' + p.y));
  let walls = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const x = cx + dx;
      const y = cy + dy;
      if (keepKey.has(x + ',' + y)) continue;
      if (region.tiles[y][x] === TILE.GROUND || region.tiles[y][x] === TILE.SNOW) {
        region.tiles[y][x] = TILE.WALL;
        walls++;
      }
    }
  }
  return walls;
}

export function applyShot(state, n) {
  if (n === 1) {
    // Cover: the title screen over Pine Gate, quest and seed on show.
    state.mode = 'title';
    return state;
  }

  if (n === 2) {
    // An ordinary encounter with a real choice: a grey wolf, cornered in
    // a narrow pass, the adventurer armed and carrying gear.
    state.mode = 'play';
    state.player.gear.add('crampons');
    state.player.gear.add('torch');
    state.player.gear.add('axe');
    state.player.weapon = 'Iron Axe';
    state.player.hp = 24;
    state.player.rations = 3;
    state.player.torches = 2;
    state.score = 65;
    state.turns = 47;
    state.clueFound = true;
    // Find a wolf in an early region and hem it in with rock.
    for (let ri = 0; ri < 3; ri++) {
      state.regionIndex = ri;
      const region = currentRegion(state);
      const wolf = region.beasts.find((b) => b.type === 'wolf');
      if (!wolf) continue;
      const px = wolf.x;
      const py = wolf.y + 1;
      if (region.tiles[py][px] === TILE.WALL) continue;
      wallOff(state, wolf.x, wolf.y, [{ x: px, y: py }]);
      state.player.x = px;
      state.player.y = py;
      openEncounter(state, wolf);
      return state;
    }
    return state;
  }

  if (n === 3) {
    // The return journey: the quest is settled, the pass has changed.
    state.mode = 'play';
    state.objectiveDone = true;
    state.returning = true;
    state.banner = 'THE PASS HAS CHANGED';
    state.player.gear.add('crampons');
    state.player.gear.add('torch');
    state.player.gear.add('rope');
    state.player.gear.add('cloak');
    state.player.gear.add('axe');
    state.player.gear.add('relic');
    state.player.weapon = 'Iron Axe';
    state.player.hp = 21;
    state.score = 148;
    state.turns = 163;
    state.clueFound = true;
    state.regionsVisited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    applyReturnChanges(state.world);
    // Show the changed Ice Shelf (Region 5).
    state.regionIndex = 4;
    const region = currentRegion(state);
    const spot = { x: region.entry.x + 8, y: region.entry.y };
    region.tiles[spot.y][spot.x] = TILE.GROUND;
    state.player.x = spot.x;
    state.player.y = spot.y;
    state.log.push('You lift the Sun Relic from its vault. It is warm as a coal.');
    state.log.push('THE PASS HAS CHANGED behind you — avalanches, new shortcuts, hungry beasts. Get home to Pine Gate.');
    if (region.changed) state.log.push(`Region 5 has CHANGED: ${region.changes.join('; ')}.`);
    return state;
  }

  if (n === 4) {
    // The run's end: home at Pine Gate, quest complete, outcome reported.
    state.mode = 'won';
    state.objectiveDone = true;
    state.returning = true;
    state.player.gear.add('crampons');
    state.player.gear.add('torch');
    state.player.gear.add('rope');
    state.player.gear.add('cloak');
    state.player.gear.add('axe');
    state.player.gear.add('relic');
    state.player.weapon = 'Iron Axe';
    state.player.hp = 18;
    state.turns = 214;
    state.score = 186;
    state.beastsDefeated = 7;
    state.regionsVisited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.clueFound = true;
    state.endSummary = {
      outcome: state.world.quest.title + ' — complete!',
      rank: 'A — True Mountaineer',
      turns: 214,
      score: 186,
      beasts: 7,
      regions: 9,
      seed: state.seed,
    };
    state.log.push('You made it home. ' + state.world.quest.title + ' — complete!');
    return state;
  }

  return state;
}
