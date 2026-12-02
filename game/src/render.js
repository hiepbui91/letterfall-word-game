// Paints the game state into the DOM: the board, the word tray, the HUD and the screens.
import { COLUMNS, ROWS } from './board.js';
import { LETTER_POINTS } from './words.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_TITLE, ROUND_SECONDS } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Build the board's cells once and return the handles the renderer updates. */
export function createRenderer() {
  const boardEl = document.getElementById('board');
  const scoreEl = document.getElementById('score');
  const timeEl = document.getElementById('time');
  const wordsEl = document.getElementById('words');
  const chainEl = document.getElementById('chain');
  const trayEl = document.getElementById('tray');
  const messageEl = document.getElementById('message');
  const historyEl = document.getElementById('history');
  const overlayEl = document.getElementById('overlay');
  const overlayTitleEl = document.getElementById('overlay-title');
  const overlayBodyEl = document.getElementById('overlay-body');
  const overlayButtonEl = document.getElementById('overlay-button');
  const overlayNoteEl = document.getElementById('overlay-note');
  const statusEl = document.getElementById('status');

  const cells = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.column = String(column);
      cell.dataset.row = String(row);
      cell.setAttribute('role', 'gridcell');
      const letter = document.createElement('span');
      letter.className = 'letter';
      const points = document.createElement('span');
      points.className = 'points';
      cell.append(letter, points);
      boardEl.append(cell);
      cells.push(cell);
    }
  }

  function formatTime(ms) {
    const seconds = Math.ceil(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  /** Repaint the board tiles from `board`, marking the selected cells and fresh pops. */
  function drawBoard(board, selection, poppedKeys) {
    const selected = new Set(selection.map((cell) => `${cell.column},${cell.row}`));
    for (const cellEl of cells) {
      const column = Number(cellEl.dataset.column);
      const row = Number(cellEl.dataset.row);
      const tile = board[column][row];
      const key = `${column},${row}`;
      const letterEl = cellEl.querySelector('.letter');
      const pointsEl = cellEl.querySelector('.points');
      cellEl.classList.toggle('filled', tile !== null);
      cellEl.classList.toggle('selected', selected.has(key));
      cellEl.classList.toggle('bonus', tile !== null && tile.bonus);
      cellEl.classList.toggle('pop', poppedKeys.has(key));
      if (tile === null) {
        letterEl.textContent = '';
        pointsEl.textContent = '';
      } else {
        letterEl.textContent = tile.letter;
        pointsEl.textContent = String(LETTER_POINTS[tile.letter] ?? 1);
      }
    }
  }

  function drawTray(selection, board) {
    trayEl.innerHTML = '';
    if (selection.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'tray-hint';
      hint.textContent = 'Click letters or type to spell a word…';
      trayEl.append(hint);
      return;
    }
    for (const cell of selection) {
      const tile = board[cell.column][cell.row];
      if (tile === null) continue;
      const span = document.createElement('span');
      span.className = 'tray-letter';
      span.textContent = tile.letter;
      trayEl.append(span);
    }
  }

  function drawHistory(wordsFound) {
    historyEl.innerHTML = '';
    if (wordsFound.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No words yet — spell your first!';
      historyEl.append(empty);
      return;
    }
    for (const entry of wordsFound.slice(-24)) {
      const item = document.createElement('li');
      item.textContent = `${entry.word} +${entry.points}`;
      historyEl.append(item);
    }
  }

  /** Repaint everything from a game state object. */
  function draw(state, selection, poppedKeys) {
    drawBoard(state.board, selection, poppedKeys);
    drawTray(selection, state.board);
    scoreEl.textContent = String(state.score);
    timeEl.textContent = formatTime(state.timeLeftMs);
    wordsEl.textContent = String(state.wordsFound.length);
    chainEl.textContent = state.chainLetter === null ? 'ANY' : state.chainLetter;
    messageEl.textContent = state.message;
    messageEl.className = state.messageKind === 'good' ? 'good' : state.messageKind === 'bad' ? 'bad' : '';
    drawHistory(state.wordsFound);
  }

  function showTitle() {
    overlayTitleEl.textContent = 'LETTERFALL';
    overlayBodyEl.innerHTML =
      '<p><b>Letters rain from the sky.</b> Click them (or type) to spell words of 3+ letters — ' +
      'but every word after the first must start with the <b>last letter</b> of the word before it. ' +
      'Good words clear their letters, the letters above fall down, and you score. ' +
      'Gold letters ★ are worth double. Fill a column to the top and the game is over. ' +
      'You have 90 seconds — how long can your chain grow?</p>' +
      '<p>Controls: click letters · A–Z to type · Enter to submit · Backspace to undo · P to pause.</p>';
    overlayButtonEl.textContent = 'Start playing';
    overlayNoteEl.textContent = 'A fresh twist on wordplay: gravity, rain, and a word chain.';
    overlayEl.classList.remove('hidden');
  }

  function showOver(state) {
    const bestWord = state.wordsFound.reduce((best, entry) => (entry.points > (best?.points ?? -1) ? entry : best), null);
    overlayTitleEl.textContent = state.overReason === 'overflow' ? 'Board overflow!' : "Time's up!";
    overlayBodyEl.innerHTML =
      `<p class="big-score">${state.score} points</p>` +
      `<p>${state.wordsFound.length} words found · best chain ${state.bestChain} in a row` +
      (bestWord ? ` · best word "${bestWord.word}" (+${bestWord.points})` : '') + '</p>' +
      `<p class="word-list">${state.wordsFound.map((entry) => entry.word).join(' → ') || 'No words this round — try again!'}</p>`;
    overlayButtonEl.textContent = 'Play again';
    overlayNoteEl.textContent = state.overReason === 'overflow'
      ? 'A column filled to the top. Clear words faster to keep the board low.'
      : 'The 90 seconds ran out. Longer words and longer chains pay more.';
    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() {
    overlayEl.classList.add('hidden');
  }

  function announce(message) {
    statusEl.textContent = message;
  }

  return {
    draw,
    showTitle,
    showOver,
    hideOverlay,
    announce,
    overlayButton: overlayButtonEl,
    boardElement: boardEl,
  };
}
