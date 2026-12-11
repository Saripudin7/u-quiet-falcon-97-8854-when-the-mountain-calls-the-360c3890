// input.js — keyboard turns.
//
// One keypress is one turn: arrows or WASD/hjkl to walk, digits 1–5 to
// answer an encounter, Enter to begin, N for a fresh climb.
// Handlers read the live state through getState, so a new run (a new
// state object) needs no re-binding.

import { DIRS, movePlayer, startRun, chooseEncounter, eatRation } from './game.js';

const MOVE_KEYS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right',
  k: 'up',
  j: 'down',
  h: 'left',
  l: 'right',
  K: 'up',
  J: 'down',
  H: 'left',
  L: 'right',
};

export function bindInput(getState, rerender, newRun) {
  document.addEventListener('keydown', (ev) => {
    const state = getState();
    if (ev.key === 'Enter' && state.mode === 'title') {
      startRun(state);
      rerender();
      ev.preventDefault();
      return;
    }
    if ((ev.key === 'n' || ev.key === 'N') && (state.mode === 'dead' || state.mode === 'won')) {
      newRun();
      ev.preventDefault();
      return;
    }
    if (state.mode === 'encounter') {
      if (['1', '2', '3', '4', '5'].includes(ev.key)) {
        chooseEncounter(state, ev.key);
        rerender();
      }
      ev.preventDefault();
      return;
    }
    if (state.mode === 'play') {
      if (ev.key === 'e' || ev.key === 'E') {
        eatRation(state);
        rerender();
        ev.preventDefault();
        return;
      }
      const dir = MOVE_KEYS[ev.key];
      if (dir) {
        movePlayer(state, DIRS[dir]);
        rerender();
        ev.preventDefault();
      }
    }
  });

  // Mouse: click a neighbouring tile to step toward it.
  const canvas = document.getElementById('map');
  canvas.addEventListener('click', (ev) => {
    const state = getState();
    if (state.mode !== 'play') return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - rect.left) / rect.width) * 52);
    const y = Math.floor(((ev.clientY - rect.top) / rect.height) * 22);
    const dx = Math.sign(x - state.player.x);
    const dy = Math.sign(y - state.player.y);
    if (dx === 0 && dy === 0) return;
    if (Math.abs(x - state.player.x) > 1 || Math.abs(y - state.player.y) > 1) return;
    movePlayer(state, { dx, dy });
    rerender();
  });
}
