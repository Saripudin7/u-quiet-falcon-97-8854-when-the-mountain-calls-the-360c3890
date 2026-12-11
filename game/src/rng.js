// rng.js — seeded randomness for When the Mountain Calls.
// A tiny deterministic PRNG (mulberry32) fed by a string hash, so every
// seed builds the same mountain, the same quest and the same clue.

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seedString) {
    this.seedString = seedString;
    this.next = mulberry32(hashSeed(seedString));
  }
  // Float in [0, 1).
  float() {
    return this.next();
  }
  // Integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  // True with probability p.
  chance(p) {
    return this.next() < p;
  }
  // One element of arr.
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  // In-place Fisher-Yates shuffle, returns arr.
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}
