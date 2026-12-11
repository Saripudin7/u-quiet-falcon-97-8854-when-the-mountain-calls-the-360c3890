// main.js — boot for When the Mountain Calls.
//
// Reads ?seed= (a new climb per seed) and ?shot=1..4 (the staged states
// used for the entry's screenshots), builds the game, and re-renders on
// every turn.

import { newGame } from './game.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { applyShot, SHOT_SEED } from './presets.js';

const params = new URLSearchParams(window.location.search);
const shot = parseInt(params.get('shot') || '0', 10);
const seedParam = params.get('seed');
const seed = shot > 0 ? SHOT_SEED : seedParam || randomSeed();

function randomSeed() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = 'MTN-';
  for (let i = 0; i < 4; i++) s += letters[Math.floor(Math.random() * letters.length)];
  return s;
}

let state = newGame(seed);
if (shot >= 1 && shot <= 4) applyShot(state, shot);

function rerender() {
  render(state);
}

function newRun() {
  state = newGame(randomSeed());
  rerender();
}

bindInput(() => state, rerender, newRun);
render(state);
