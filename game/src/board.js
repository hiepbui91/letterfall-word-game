// The Letterfall board: 7 columns, 8 rows, letters rain in from the top and stack at the
// bottom. A tile is { letter, bonus } or null for an empty cell. Rows count from the top.
import { drawLetter } from './words.js';
import { pickRandom } from './random.js';

export const COLUMNS = 7;
export const ROWS = 8;
/** About one rain letter in eight is gold and worth double. */
export const BONUS_CHANCE = 0.12;

/** A fresh empty board: columns of ROWS nulls, bottom row last. */
export function createBoard() {
  return Array.from({ length: COLUMNS }, () => Array(ROWS).fill(null));
}

/** The lowest empty row index of a column, or -1 when the column is full. */
export function lowestEmptyRow(board, column) {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (board[column][row] === null) return row;
  }
  return -1;
}

/** True when any column has a tile in its top row: the board has overflowed. */
export function isOverflowing(board) {
  return board.some((column) => column[0] !== null);
}

/**
 * Drop one letter into a random column, favouring the emptiest ones so the rain spreads
 * across the board instead of piling up in one column and ending the game unfairly early.
 * Returns false when every column is full.
 */
export function rainOne(board, random) {
  let mostEmpty = -1;
  const emptyCounts = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    const empty = board[column].filter((tile) => tile === null).length;
    emptyCounts.push(empty);
    if (empty > mostEmpty) mostEmpty = empty;
  }
  if (mostEmpty === 0) return false;
  const open = [];
  for (let column = 0; column < COLUMNS; column += 1) {
    if (emptyCounts[column] === mostEmpty) open.push(column);
  }
  const column = pickRandom(random, open);
  const row = lowestEmptyRow(board, column);
  board[column][row] = { letter: drawLetter(random), bonus: random() < BONUS_CHANCE };
  return true;
}

/** Drop `count` letters, one at a time, stopping early when the board is full. */
export function rainMany(board, random, count) {
  let dropped = 0;
  for (let index = 0; index < count; index += 1) {
    if (!rainOne(board, random)) break;
    dropped += 1;
  }
  return dropped;
}

/**
 * Remove the given cells ({column, row} pairs) and let the letters above fall down to fill
 * the gaps. Returns the removed tiles in the order they were given.
 */
export function clearCells(board, cells) {
  const removed = [];
  const byColumn = new Map();
  for (const cell of cells) {
    const tile = board[cell.column][cell.row];
    if (tile !== null) removed.push(tile);
    board[cell.column][cell.row] = null;
    if (!byColumn.has(cell.column)) byColumn.set(cell.column, true);
  }
  for (const column of byColumn.keys()) {
    const kept = board[column].filter((tile) => tile !== null);
    while (kept.length < ROWS) kept.unshift(null);
    board[column] = kept;
  }
  return removed;
}

/** Count the tiles currently on the board. */
export function tileCount(board) {
  let count = 0;
  for (const column of board) {
    for (const tile of column) if (tile !== null) count += 1;
  }
  return count;
}

/** Find an unselected cell holding `letter`, preferring the lowest one, or null. */
export function findLetterCell(board, letter, selectedKeys) {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const tile = board[column][row];
      if (tile !== null && tile.letter === letter && !selectedKeys.has(`${column},${row}`)) {
        return { column, row };
      }
    }
  }
  return null;
}
