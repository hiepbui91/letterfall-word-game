// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh game with a fixed seed: the autopilot looks for a real word on the board that
// fits the chain and submits it, so every frame is what a short game really looks like and the
// same seed always gives the same frame.
import { WORDS } from './words.js';
import { createGame } from './game.js';
import { createRandom } from './random.js';

const START_SECONDS = 8;
const PLAY_SECONDS = 34;
const END_SECONDS = 600;
/** A tick of the game clock per autopilot step. */
const TICK_MS = 100;

/**
 * Find a word the board can spell: every letter present in a free cell, in order, and
 * starting with `chainLetter` when one is set. Prefers longer words.
 */
function findPlayableWord(game, chainLetter) {
  const board = game.game.board;
  const counts = new Map();
  for (const column of board) {
    for (const tile of column) {
      if (tile !== null) counts.set(tile.letter, (counts.get(tile.letter) ?? 0) + 1);
    }
  }
  let best = null;
  for (const word of WORDS) {
    if (word.length < 3) continue;
    if (chainLetter !== null && word[0] !== chainLetter.toLowerCase()) continue;
    const need = new Map();
    let ok = true;
    for (const letter of word.toUpperCase()) {
      need.set(letter, (need.get(letter) ?? 0) + 1);
      if ((need.get(letter) ?? 0) > (counts.get(letter) ?? 0)) { ok = false; break; }
    }
    if (ok && (best === null || word.length > best.length)) best = word;
  }
  return best;
}

/** Spell `word` by typing its letters, then submit it; returns whether it was accepted. */
function playWord(api, word) {
  for (const letter of word.toUpperCase()) api.typeLetter(letter);
  return api.submitWord().ok;
}

/** Run the game forward for `seconds`, submitting a word whenever one is found. */
function autopilot(api, game, seconds, submit = true) {
  const steps = Math.round((seconds * 1000) / TICK_MS);
  for (let step = 0; step < steps; step += 1) {
    api.tick(TICK_MS);
    if (game.game.phase !== 'play') break;
    if (submit && step % 5 === 0) {
      const word = findPlayableWord(api, game.game.chainLetter);
      if (word !== null) playWord(api, word);
    }
  }
}

/**
 * Stage the named scene (start, play or end) on a fresh game and return the screen to show.
 * The play scene submits real words; the end scene never submits, so the rain fills the
 * board until it overflows, as a player who stops playing would see.
 */
export function stageShot(name, seed) {
  const random = createRandom(seed);
  const events = [];
  const api = createGame(random, (event) => events.push(event));
  api.start();
  if (name !== 'play' && name !== 'end') {
    // The cover: letters rain for a couple of seconds behind the how-to-play overlay.
    autopilot(api, api, START_SECONDS / 4, false);
    return { api, screen: 'title' };
  }
  if (name === 'play') {
    autopilot(api, api, PLAY_SECONDS);
    return { api, screen: api.game.phase === 'over' ? 'over' : 'play' };
  }
  // The end scene: play well for a while, then stop submitting and let the rain fill the
  // board, so the end screen shows a real score and a real list of words.
  autopilot(api, api, 40);
  const game = api.game;
  const steps = Math.round((END_SECONDS * 1000) / TICK_MS);
  for (let step = 0; step < steps; step += 1) {
    api.tick(TICK_MS);
    if (game.phase !== 'play') break;
  }
  return { api, screen: 'over' };
}
