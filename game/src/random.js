// Seeded random numbers (mulberry32) so ?seed=N replays the same rain every time.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `items` with `random`, or null when the list is empty. */
export function pickRandom(random, items) {
  if (items.length === 0) return null;
  return items[Math.floor(random() * items.length)];
}
