// render.js — draws the mountain and the HUD.
//
// The map is painted on a canvas, one ASCII cell at a time; the quest,
// gear and log live in DOM panels beside it, so every screenshot reads at
// a glance: seed, region (1–9), quest, clue, gear, and what just happened.

import { TILE, MAP_W, MAP_H, GEAR } from './world.js';
import { currentRegion, sightRadius, questStatus, encounterChoices, hasGear } from './game.js';

const CELL_W = 16;
const CELL_H = 18;
const FONT = '16px "DejaVu Sans Mono", "Courier New", monospace';

const TILE_STYLE = {
  [TILE.WALL]: { ch: '#', fg: '#8a7f6a', bg: '#1c1712' },
  [TILE.GROUND]: { ch: '.', fg: '#6b7a5e', bg: '#141a12' },
  [TILE.PINE]: { ch: 'T', fg: '#3f8f4f', bg: '#141a12' },
  [TILE.SNOW]: { ch: '*', fg: '#cfe3ee', bg: '#1a2230' },
  [TILE.WATER]: { ch: '~', fg: '#4fa8c9', bg: '#0d1d26' },
  [TILE.ICE]: { ch: '=', fg: '#9fd8ef', bg: '#16242e' },
  [TILE.BRIDGE]: { ch: '+', fg: '#d8a24a', bg: '#241a10' },
  [TILE.ENTRY]: { ch: '<', fg: '#e8c85a', bg: '#241f10' },
  [TILE.EXIT]: { ch: '>', fg: '#e8c85a', bg: '#241f10' },
  [TILE.SHRINE]: { ch: '!', fg: '#f2e6b8', bg: '#2a2113' },
  [TILE.CACHE]: { ch: '$', fg: '#ffd94a', bg: '#2a2113' },
  [TILE.CLUE]: { ch: '?', fg: '#7fd4ff', bg: '#12202a' },
  [TILE.OBJECTIVE]: { ch: 'O', fg: '#ffd94a', bg: '#3a2c08' },
  [TILE.FOOD]: { ch: '%', fg: '#e8b45a', bg: '#241a10' },
};

function el(id) {
  return document.getElementById(id);
}

export function render(state) {
  renderMap(state);
  renderHud(state);
  renderOverlays(state);
}

function renderMap(state) {
  const canvas = el('map');
  const ctx = canvas.getContext('2d');
  const region = currentRegion(state);
  const p = state.player;
  const radius = sightRadius(state);
  const px = p.x;
  const py = p.y;
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = region.tiles[y][x];
      const style = TILE_STYLE[t] || TILE_STYLE[TILE.GROUND];
      const d = Math.max(Math.abs(x - px), Math.abs(y - py));
      const visible = d <= radius;
      ctx.fillStyle = visible ? style.bg : '#0a0a0c';
      ctx.fillRect(x * CELL_W, y * CELL_H, CELL_W, CELL_H);
      if (visible) {
        ctx.fillStyle = style.fg;
        ctx.fillText(style.ch, x * CELL_W + 3, y * CELL_H + CELL_H / 2 + 1);
      }
    }
  }
  // Beasts, then the adventurer on top.
  for (const b of region.beasts) {
    const d = Math.max(Math.abs(b.x - px), Math.abs(b.y - py));
    if (d > radius) continue;
    ctx.fillStyle = b.type === 'beast' ? '#ff5a4a' : b.type === 'troll' ? '#d08a4a' : '#e8e0c8';
    ctx.fillText(b.char, b.x * CELL_W + 3, b.y * CELL_H + CELL_H / 2 + 1);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', p.x * CELL_W + 3, p.y * CELL_H + CELL_H / 2 + 1);
  // A soft marker under @ so it reads at a glance.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.strokeRect(p.x * CELL_W + 1.5, p.y * CELL_H + 1.5, CELL_W - 3, CELL_H - 3);
}

function bar(current, max, width) {
  const filled = Math.round((current / max) * width);
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
}

function renderHud(state) {
  const region = currentRegion(state);
  const p = state.player;
  el('seed-line').textContent = `SEED ${state.seed}`;
  el('region-line').textContent = `REGION ${state.regionIndex + 1} / 9 — ${region.name}${region.changed ? '  ★ CHANGED' : ''}`;
  el('region-blurb').textContent = region.blurb + (region.changed ? ` Changed: ${region.changes.join('; ')}.` : '');
  el('quest-title').textContent = `QUEST — ${state.world.quest.title}`;
  el('quest-goal').textContent = questStatus(state);
  el('clue-line').textContent = state.clueFound
    ? `CLUE: ${state.world.clueText}`
    : 'CLUE: not found yet — a carved stone waits in Region 2 (Goat Trail).';
  const gearNames = [...p.gear].map((g) => (g === 'relic' ? 'Sun Relic ✦' : `${GEAR[g].icon} ${GEAR[g].name}`));
  el('gear-line').textContent = gearNames.length > 0 ? gearNames.join('  ·  ') : '— none yet —';
  el('weapon-line').textContent = `Weapon: ${p.weapon}   Torches: ${p.torches}   Rations: ${p.rations}`;
  el('hp-line').textContent = `HP ${p.hp}/${p.maxHp} ${bar(p.hp, p.maxHp, 14)}   Stamina ${p.stamina}/${p.maxStamina} ${bar(p.stamina, p.maxStamina, 10)}`;
  el('score-line').textContent = `Turn ${state.turns}   Score ${state.score}   Beasts defeated ${state.beastsDefeated}   Regions visited ${state.regionsVisited.size}/9`;
  const logEl = el('log');
  logEl.innerHTML = '';
  for (const line of state.log.slice(-4)) {
    const div = document.createElement('div');
    div.textContent = '› ' + line;
    logEl.appendChild(div);
  }
  el('banner').textContent = state.banner || '';
  el('banner').style.display = state.banner && state.mode === 'play' ? 'block' : 'none';
}

function renderOverlays(state) {
  const title = el('title-screen');
  const encounter = el('encounter');
  const end = el('end-screen');
  title.style.display = state.mode === 'title' ? 'flex' : 'none';
  if (state.mode === 'title') {
    el('title-quest').textContent = `This climb's quest: ${state.world.quest.title}`;
    el('title-goal').textContent = state.world.quest.goal;
    el('title-seed').textContent = `Seed: ${state.seed}  ·  Nine regions, one adventurer, one way home.`;
  }
  if (state.mode === 'encounter' && state.encounter) {
    encounter.style.display = 'block';
    const b = state.encounter.beast;
    el('enc-beast').textContent = `${b.name}  —  HP ${Math.max(0, b.hp)}/${b.maxHp}  ·  Attack ${b.atk}`;
    el('enc-where').textContent = state.encounter.cornered
      ? 'Cornered! The beast is hemmed in by rock — your strikes deal +2 here. Use the narrow pass.'
      : 'Open ground — the beast can circle you. A torch or a ration may serve better than a straight fight.';
    const list = el('enc-choices');
    list.innerHTML = '';
    for (const c of encounterChoices(state)) {
      const li = document.createElement('li');
      li.textContent = `[${c.key}] ${c.label} — ${c.detail}`;
      if (!c.enabled) li.className = 'disabled';
      list.appendChild(li);
    }
  } else {
    encounter.style.display = 'none';
  }
  if (state.mode === 'dead' || state.mode === 'won') {
    end.style.display = 'flex';
    const s = state.endSummary;
    el('end-title').textContent = state.mode === 'won' ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU';
    el('end-title').className = state.mode === 'won' ? 'won' : 'dead';
    el('end-outcome').textContent = s.outcome + (state.mode === 'dead' ? ` (${state.causeOfDeath})` : '');
    el('end-rank').textContent = `Rank: ${s.rank}`;
    el('end-stats').textContent =
      `Seed ${s.seed}  ·  Turns ${s.turns}  ·  Score ${s.score}  ·  Beasts defeated ${s.beasts}  ·  Regions visited ${s.regions}/9`;
    el('end-hint').textContent = 'Press N for a new climb with a new seed.';
  } else {
    end.style.display = 'none';
  }
}
