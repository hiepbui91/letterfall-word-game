// Boot and the one loop: the game advances on a timer, the renderer paints what is there.
// The game moves between three screens: title, play and game over.
//
// ?seed=N fixes the rain. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createGame, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const renderer = createRenderer();
const statusEl = document.getElementById('status');

function announce(message) {
  statusEl.textContent = message;
  renderer.announce(message);
}

function runShot(name) {
  const { api, screen } = stageShot(name, seed);
  const state = api.game;
  let painted = 0;
  function paint() {
    renderer.draw(state, state.selection, new Set());
    if (screen === 'title') renderer.showTitle();
    else if (screen === 'over') renderer.showOver(state);
    else renderer.hideOverlay();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const random = createRandom(seed);
  const popped = new Set();
  let screen = PHASE_TITLE;
  let paused = false;
  let last = performance.now();

  const api = createGame(random, (event) => {
    if (event.type === 'start') {
      screen = PHASE_PLAY;
      renderer.hideOverlay();
    } else if (event.type === 'overflow' || event.type === 'time-up') {
      screen = PHASE_OVER;
      renderer.showOver(api.game);
      announce(event.type === 'overflow' ? `Game over — the board overflowed. Score ${api.game.score}.` : `Time's up. Score ${api.game.score}.`);
    } else if (event.type === 'accepted') {
      for (const cell of event.cells ?? []) popped.add(`${cell.column},${cell.row}`);
      announce(`"${event.word}" accepted, ${event.points} points.`);
    }
  });

  function paint() {
    renderer.draw(api.game, api.game.selection, popped);
    popped.clear();
  }

  function startGame() {
    api.start();
    paused = false;
    paint();
    announce('Playing. Spell words — each must start with the last letter of the one before.');
  }

  function pauseGame() {
    api.pause();
    paused = true;
    renderer.showTitle();
    announce('Paused. Press Enter or click Start playing to resume.');
  }

  function resumeGame() {
    api.resume();
    paused = false;
    renderer.hideOverlay();
    paint();
    announce('Playing.');
  }

  renderer.overlayButton.addEventListener('click', () => {
    if (paused) resumeGame();
    else if (screen === PHASE_TITLE || screen === PHASE_OVER) startGame();
  });

  renderer.boardElement.addEventListener('click', (event) => {
    const cell = event.target.closest('.cell');
    if (cell === null || screen !== PHASE_PLAY) return;
    api.toggleCell(Number(cell.dataset.column), Number(cell.dataset.row));
    paint();
  });

  document.getElementById('submit').addEventListener('click', () => {
    if (screen !== PHASE_PLAY) return;
    api.submitWord();
    paint();
  });
  document.getElementById('clear').addEventListener('click', () => {
    if (screen !== PHASE_PLAY) return;
    api.clearSelection();
    paint();
  });

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (paused) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'p' || event.key === 'P') {
        event.preventDefault();
        resumeGame();
      }
      return;
    }
    if (screen === PHASE_TITLE || screen === PHASE_OVER) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (paused) resumeGame();
        else startGame();
      }
      return;
    }
    if (screen !== PHASE_PLAY) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      api.typeLetter(event.key.toUpperCase());
      paint();
    } else if (event.key === 'Enter') {
      api.submitWord();
      paint();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      api.undoLetter();
      paint();
    } else if (event.key === 'p' || event.key === 'P') {
      pauseGame();
    }
  });

  // Leaving the tab pauses a running game rather than letting letters rain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === PHASE_PLAY) {
      pauseGame();
    }
  });

  renderer.showTitle();
  announce('Letterfall. Press Enter or click Start playing.');
  paint();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(now - last, 250);
    last = now;
    if (screen === PHASE_PLAY) {
      api.tick(dt);
      paint();
    }
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
