// Letterfall rules: spell words from the raining letters, chain them by first letter,
// and keep the board from filling up. One round lasts 90 seconds.
import { clearCells, createBoard, findLetterCell, isOverflowing, rainMany, tileCount } from './board.js';
import { WORDS, tilePoints } from './words.js';

export const ROUND_SECONDS = 90;
export const MIN_WORD_LENGTH = 3;
/** Rain starts every 1.8 s and speeds up to every 1.0 s by the end of the round. */
export const RAIN_START_MS = 1800;
export const RAIN_END_MS = 1000;
/** Letters rained in right after a word clears, so the board keeps moving. */
export const RAIN_AFTER_WORD = 2;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

export const REASON_SHORT = 'short';
export const REASON_NOT_WORD = 'not-word';
export const REASON_CHAIN = 'chain';

/**
 * A new game. `random` is a seeded function returning [0, 1); `onEvent` receives every
 * moment the UI should react to: { type: 'accepted' | 'rejected' | 'tick' | 'overflow' |
 * 'time-up' | 'rain', ... }.
 */
export function createGame(random, onEvent) {
  const game = {
    phase: PHASE_TITLE,
    board: createBoard(),
    selection: [],
    score: 0,
    wordsFound: [],
    chainLetter: null,
    chainStreak: 0,
    bestChain: 0,
    timeLeftMs: ROUND_SECONDS * 1000,
    rainInMs: RAIN_START_MS,
    elapsedMs: 0,
    message: '',
    messageKind: '',
    overReason: '',
  };

  function emit(event) {
    onEvent(event);
  }

  function setMessage(text, kind) {
    game.message = text;
    game.messageKind = kind;
    emit({ type: 'message', text, kind });
  }

  function start() {
    game.phase = PHASE_PLAY;
    game.board = createBoard();
    game.selection = [];
    game.score = 0;
    game.wordsFound = [];
    game.chainLetter = null;
    game.chainStreak = 0;
    game.bestChain = 0;
    game.timeLeftMs = ROUND_SECONDS * 1000;
    game.rainInMs = RAIN_START_MS;
    game.elapsedMs = 0;
    game.overReason = '';
    rainMany(game.board, random, 12);
    setMessage('Spell your first word — any letter can start it!', '');
    emit({ type: 'start' });
  }

  /** Toggle a board cell in the current word, in click order. */
  function toggleCell(column, row) {
    if (game.phase !== PHASE_PLAY) return;
    const tile = game.board[column][row];
    if (tile === null) return;
    const at = game.selection.findIndex((cell) => cell.column === column && cell.row === row);
    if (at === game.selection.length - 1) {
      game.selection.splice(at, 1);
    } else if (at === -1) {
      game.selection.push({ column, row });
    } else {
      game.selection = game.selection.slice(0, at);
    }
    emit({ type: 'selection' });
  }

  /** Pick the lowest free cell holding `letter` and add it to the word, if there is one. */
  function typeLetter(letter) {
    if (game.phase !== PHASE_PLAY) return;
    const taken = new Set(game.selection.map((cell) => `${cell.column},${cell.row}`));
    const cell = findLetterCell(game.board, letter, taken);
    if (cell !== null) {
      game.selection.push(cell);
      emit({ type: 'selection' });
    }
  }

  /** Drop the last letter of the current word. */
  function undoLetter() {
    if (game.phase !== PHASE_PLAY) return;
    game.selection.pop();
    emit({ type: 'selection' });
  }

  function clearSelection() {
    game.selection = [];
    emit({ type: 'selection' });
  }

  function currentWord() {
    return game.selection.map((cell) => game.board[cell.column][cell.row].letter).join('');
  }

  /** Score a word: tile points, a length bonus, and a chain multiplier that grows with the streak. */
  function scoreWord(word, tiles) {
    const base = tiles.reduce((sum, tile) => sum + tilePoints(tile.letter, tile.bonus), 0);
    const lengthBonus = 1 + 0.25 * Math.max(0, word.length - MIN_WORD_LENGTH);
    const chainMultiplier = 1 + 0.1 * game.chainStreak;
    return Math.round(base * lengthBonus * chainMultiplier);
  }

  /** Check a word against the chain rule and the word list; returns a reason or null. */
  function checkWord(word) {
    if (word.length < MIN_WORD_LENGTH) return REASON_SHORT;
    if (game.chainLetter !== null && word[0] !== game.chainLetter) return REASON_CHAIN;
    if (!WORDS.has(word.toLowerCase())) return REASON_NOT_WORD;
    return null;
  }

  /** Submit the current word. Returns { ok, word, points, reason }. */
  function submitWord() {
    if (game.phase !== PHASE_PLAY) return { ok: false, word: '', points: 0, reason: null };
    const word = currentWord();
    const reason = checkWord(word);
    if (reason !== null) {
      if (reason === REASON_SHORT) setMessage(`"${word || '…'}" is too short — words need ${MIN_WORD_LENGTH}+ letters.`, 'bad');
      else if (reason === REASON_CHAIN) setMessage(`Chain broken! This word must start with "${game.chainLetter}".`, 'bad');
      else setMessage(`"${word}" is not in the word list — try another.`, 'bad');
      emit({ type: 'rejected', word, reason });
      return { ok: false, word, points: 0, reason };
    }
    const tiles = clearCells(game.board, game.selection);
    const clearedCells = game.selection.slice();
    const points = scoreWord(word, tiles);
    game.score += points;
    game.wordsFound.push({ word, points });
    game.chainLetter = word[word.length - 1];
    game.chainStreak += 1;
    game.bestChain = Math.max(game.bestChain, game.chainStreak);
    game.selection = [];
    rainMany(game.board, random, RAIN_AFTER_WORD);
    const chainNote = game.chainStreak > 1 ? ` Chain ×${(1 + 0.1 * (game.chainStreak - 1)).toFixed(1)}!` : '';
    setMessage(`"${word}" +${points}! Next word must start with "${game.chainLetter}".${chainNote}`, 'good');
    emit({ type: 'accepted', word, points, cells: clearedCells });
    return { ok: true, word, points, reason: null };
  }

  /** Advance the clock by `dtMs`: rain on schedule, and end the round when time runs out. */
  function tick(dtMs) {
    if (game.phase !== PHASE_PLAY) return;
    game.elapsedMs += dtMs;
    game.timeLeftMs = Math.max(0, game.timeLeftMs - dtMs);
    const progress = game.elapsedMs / (ROUND_SECONDS * 1000);
    const interval = RAIN_START_MS + (RAIN_END_MS - RAIN_START_MS) * progress;
    game.rainInMs -= dtMs;
    if (game.rainInMs <= 0) {
      game.rainInMs += interval;
      rainMany(game.board, random, 1);
      emit({ type: 'rain' });
      if (isOverflowing(game.board)) {
        endRound('overflow');
        return;
      }
    }
    if (game.timeLeftMs <= 0) {
      endRound('time-up');
      return;
    }
    emit({ type: 'tick' });
  }

  function endRound(reason) {
    game.phase = PHASE_OVER;
    game.overReason = reason;
    game.selection = [];
    emit({ type: reason === 'overflow' ? 'overflow' : 'time-up' });
  }

  function pause() {
    if (game.phase === PHASE_PLAY) {
      game.phase = 'paused';
      emit({ type: 'pause' });
    }
  }

  function resume() {
    if (game.phase === 'paused') {
      game.phase = PHASE_PLAY;
      emit({ type: 'resume' });
    }
  }

  return {
    game,
    start,
    toggleCell,
    typeLetter,
    undoLetter,
    clearSelection,
    currentWord,
    checkWord,
    submitWord,
    tick,
    pause,
    resume,
    tileCount: () => tileCount(game.board),
  };
}
