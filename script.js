/* ============================================================
   BLOCK BLAST — script.js
   Complete game logic: placement, line-clearing, scoring,
   drag-and-drop (mouse + touch), animations, sound.
   ============================================================ */

'use strict';

// ── Constants ──────────────────────────────────────────────
const GRID_SIZE     = 10;    // 10×10 grid
const NUM_PIECES    = 3;     // pieces in tray at a time
const CELL_COLORS   = 8;     // number of color classes (color-0 … color-7)

// All possible block shapes, each defined as [row,col] offsets
// from the top-left of the piece's bounding box.
// A value of 1 means that cell is filled.
const SHAPES = [
  // ── 1-cell ────────────────────────────────────────────────
  { name: 'Dot',      cells: [[0,0]], cols: 1, rows: 1 },

  // ── Lines ─────────────────────────────────────────────────
  { name: 'H2',       cells: [[0,0],[0,1]], cols: 2, rows: 1 },
  { name: 'H3',       cells: [[0,0],[0,1],[0,2]], cols: 3, rows: 1 },
  { name: 'H4',       cells: [[0,0],[0,1],[0,2],[0,3]], cols: 4, rows: 1 },
  { name: 'H5',       cells: [[0,0],[0,1],[0,2],[0,3],[0,4]], cols: 5, rows: 1 },
  { name: 'V2',       cells: [[0,0],[1,0]], cols: 1, rows: 2 },
  { name: 'V3',       cells: [[0,0],[1,0],[2,0]], cols: 1, rows: 3 },
  { name: 'V4',       cells: [[0,0],[1,0],[2,0],[3,0]], cols: 1, rows: 4 },
  { name: 'V5',       cells: [[0,0],[1,0],[2,0],[3,0],[4,0]], cols: 1, rows: 5 },

  // ── Squares ───────────────────────────────────────────────
  { name: '2x2',      cells: [[0,0],[0,1],[1,0],[1,1]], cols: 2, rows: 2 },
  { name: '3x3',      cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]], cols: 3, rows: 3 },

  // ── L shapes ──────────────────────────────────────────────
  { name: 'L1',       cells: [[0,0],[1,0],[2,0],[2,1]], cols: 2, rows: 3 },
  { name: 'L2',       cells: [[0,1],[1,1],[2,0],[2,1]], cols: 2, rows: 3 },
  { name: 'L3',       cells: [[0,0],[0,1],[0,2],[1,0]], cols: 3, rows: 2 },
  { name: 'L4',       cells: [[0,0],[0,1],[0,2],[1,2]], cols: 3, rows: 2 },
  { name: 'L5',       cells: [[0,0],[1,0],[1,1],[1,2]], cols: 3, rows: 2 },
  { name: 'L6',       cells: [[0,2],[1,0],[1,1],[1,2]], cols: 3, rows: 2 },
  { name: 'L7',       cells: [[0,0],[0,1],[1,0],[2,0]], cols: 2, rows: 3 },
  { name: 'L8',       cells: [[0,0],[0,1],[1,1],[2,1]], cols: 2, rows: 3 },

  // ── T shapes ──────────────────────────────────────────────
  { name: 'T1',       cells: [[0,0],[0,1],[0,2],[1,1]], cols: 3, rows: 2 },
  { name: 'T2',       cells: [[0,1],[1,0],[1,1],[2,1]], cols: 2, rows: 3 },
  { name: 'T3',       cells: [[0,1],[1,0],[1,1],[1,2]], cols: 3, rows: 2 },
  { name: 'T4',       cells: [[0,0],[1,0],[1,1],[2,0]], cols: 2, rows: 3 },

  // ── S / Z shapes ──────────────────────────────────────────
  { name: 'S1',       cells: [[0,1],[0,2],[1,0],[1,1]], cols: 3, rows: 2 },
  { name: 'S2',       cells: [[0,0],[1,0],[1,1],[2,1]], cols: 2, rows: 3 },
  { name: 'Z1',       cells: [[0,0],[0,1],[1,1],[1,2]], cols: 3, rows: 2 },
  { name: 'Z2',       cells: [[0,1],[1,0],[1,1],[2,0]], cols: 2, rows: 3 },

  // ── Corner / 2x2-minus-one ────────────────────────────────
  { name: 'C1',       cells: [[0,0],[1,0],[1,1]], cols: 2, rows: 2 },
  { name: 'C2',       cells: [[0,1],[1,0],[1,1]], cols: 2, rows: 2 },
  { name: 'C3',       cells: [[0,0],[0,1],[1,0]], cols: 2, rows: 2 },
  { name: 'C4',       cells: [[0,0],[0,1],[1,1]], cols: 2, rows: 2 },

  // ── Plus ──────────────────────────────────────────────────
  { name: 'Plus',     cells: [[0,1],[1,0],[1,1],[1,2],[2,1]], cols: 3, rows: 3 },

  // ── Diagonal ──────────────────────────────────────────────
  { name: 'D1',       cells: [[0,0],[1,1],[2,2]], cols: 3, rows: 3 },
  { name: 'D2',       cells: [[0,2],[1,1],[2,0]], cols: 3, rows: 3 },
];

// ── State ───────────────────────────────────────────────────
let grid        = [];     // 2D array [row][col] = colorIndex | -1
let score       = 0;
let highScore   = parseInt(localStorage.getItem('blockblast_hs') || '0', 10);
let level       = 1;
let soundOn     = localStorage.getItem('blockblast_sound') !== 'off';
let trayPieces  = [];     // [{shape, color, used}, …]
let gameOver    = false;

// Drag state
let drag = {
  active:      false,
  pieceIdx:    -1,       // index in trayPieces
  ghostEl:     null,
  offsetX:     0,
  offsetY:     0,
  lastRow:     -1,
  lastCol:     -1,
  validDrop:   false,
};

// ── DOM Refs ────────────────────────────────────────────────
const boardEl       = document.getElementById('board');
const piecesEl      = document.getElementById('pieces');
const scoreEl       = document.getElementById('score');
const highScoreEl   = document.getElementById('highScore');
const levelEl       = document.getElementById('level');
const overlayEl     = document.getElementById('gameOverlay');
const finalScoreEl  = document.getElementById('finalScore');
const finalBestEl   = document.getElementById('finalBest');
const newHighEl     = document.getElementById('newHighScoreMsg');
const fxContainer   = document.getElementById('fxContainer');
const themeToggle   = document.getElementById('themeToggle');
const soundToggle   = document.getElementById('soundToggle');
const restartBtn    = document.getElementById('restartBtn');
const playAgainBtn  = document.getElementById('playAgainBtn');

// Create the drag ghost element once
const ghostEl = document.createElement('div');
ghostEl.id = 'dragGhost';
document.body.appendChild(ghostEl);

// ── Audio ────────────────────────────────────────────────────
// We use the Web Audio API to generate simple beep-style sounds.
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

/**
 * Play a synthesized tone.
 * @param {number} freq      Frequency in Hz
 * @param {number} duration  Duration in seconds
 * @param {string} type      Oscillator type
 * @param {number} gain      Volume (0–1)
 */
function playTone(freq, duration = 0.1, type = 'square', gain = 0.15) {
  if (!soundOn) return;
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.connect(env);
    env.connect(ctx.destination);
    osc.type      = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(gain, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch (_) { /* silently ignore audio errors */ }
}

function playPlace()   { playTone(220, 0.08, 'square', 0.12); }
function playInvalid() { playTone(100, 0.12, 'sawtooth', 0.08); }
function playClear()   {
  // Ascending chord sweep
  [392, 494, 587, 740].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.15, 'sine', 0.18), i * 50);
  });
}
function playGameOver() {
  [300, 240, 180, 120].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.3, 'sawtooth', 0.1), i * 150);
  });
}

// ── Init & Restart ───────────────────────────────────────────
function initGame() {
  // Reset state
  grid     = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(-1));
  score    = 0;
  level    = 1;
  gameOver = false;
  trayPieces = [];

  // Update UI
  updateScore(0);
  updateLevel(1);
  highScoreEl.textContent = highScore;
  overlayEl.classList.add('hidden');

  buildBoard();
  generateTrayPieces();
  renderTray();
}

// ── Board Rendering ──────────────────────────────────────────
function buildBoard() {
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${GRID_SIZE}, var(--cell))`;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.row = r;
      cell.dataset.col = c;
      boardEl.appendChild(cell);
    }
  }
  refreshBoard();
}

/** Re-apply color classes for every cell based on grid state. */
function refreshBoard() {
  const cells = boardEl.querySelectorAll('.cell');
  cells.forEach(cell => {
    const r   = +cell.dataset.row;
    const c   = +cell.dataset.col;
    const val = grid[r][c];
    // Clear old color classes
    cell.className = 'cell';
    if (val >= 0) {
      cell.classList.add('filled', `color-${val}`);
    }
  });
}

/** Get the DOM cell element at [row, col]. */
function getCell(row, col) {
  return boardEl.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

// ── Piece Generation ─────────────────────────────────────────
function randomShape() {
  return SHAPES[Math.floor(Math.random() * SHAPES.length)];
}

function randomColor() {
  return Math.floor(Math.random() * CELL_COLORS);
}

function generateTrayPieces() {
  trayPieces = [];
  for (let i = 0; i < NUM_PIECES; i++) {
    trayPieces.push({
      shape: randomShape(),
      color: randomColor(),
      used:  false,
    });
  }
}

// ── Tray Rendering ───────────────────────────────────────────
function renderTray() {
  piecesEl.innerHTML = '';

  trayPieces.forEach((tp, idx) => {
    if (tp.used) {
      // Still render a placeholder so tray doesn't shift
      const wrapper = document.createElement('div');
      wrapper.className = 'piece-wrapper used';
      wrapper.style.width  = `${tp.shape.cols * 29}px`;
      wrapper.style.height = `${tp.shape.rows * 29}px`;
      piecesEl.appendChild(wrapper);
      return;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'piece-wrapper';
    wrapper.dataset.idx = idx;

    const grid = buildPieceGrid(tp.shape, tp.color, 26, 3);
    wrapper.appendChild(grid);
    piecesEl.appendChild(wrapper);

    // Attach drag listeners
    wrapper.addEventListener('mousedown',  e => onDragStart(e, idx));
    wrapper.addEventListener('touchstart', e => onDragStart(e, idx), { passive: false });
  });
}

/**
 * Build the visual piece grid (mini-grid in tray or ghost).
 * @param {object} shape   The shape definition
 * @param {number} color   Color index
 * @param {number} cellPx  Cell size in pixels
 * @param {number} gap     Gap in pixels
 * @returns {HTMLElement}
 */
function buildPieceGrid(shape, color, cellPx, gap) {
  const container = document.createElement('div');
  container.className = 'piece-grid';
  container.style.gridTemplateColumns = `repeat(${shape.cols}, ${cellPx}px)`;
  container.style.gap = `${gap}px`;

  // Build a quick lookup of filled positions
  const filled = new Set(shape.cells.map(([r, c]) => `${r},${c}`));

  for (let r = 0; r < shape.rows; r++) {
    for (let c = 0; c < shape.cols; c++) {
      const cell = document.createElement('div');
      cell.className = 'piece-cell';
      if (filled.has(`${r},${c}`)) {
        cell.classList.add('filled', `color-${color}`);
      } else {
        cell.classList.add('empty');
      }
      container.appendChild(cell);
    }
  }
  return container;
}

// ── Drag and Drop (Mouse + Touch) ────────────────────────────
/**
 * Unified drag start handler for both mouse and touch events.
 */
function onDragStart(e, idx) {
  if (gameOver) return;
  e.preventDefault();

  const tp = trayPieces[idx];
  if (!tp || tp.used) return;

  drag.active   = true;
  drag.pieceIdx = idx;

  // Build the ghost — a full-size version of the piece
  ghostEl.innerHTML = '';
  const pieceGridEl = buildPieceGrid(tp.shape, tp.color,
    getCellSize(), getGapSize());
  ghostEl.appendChild(pieceGridEl);
  ghostEl.style.display = 'block';

  // Calculate pointer position
  const pt = getPointerPos(e);

  // Center the ghost under the pointer
  const ghostW = tp.shape.cols * (getCellSize() + getGapSize());
  const ghostH = tp.shape.rows * (getCellSize() + getGapSize());
  drag.offsetX  = ghostW / 2;
  drag.offsetY  = ghostH / 2;

  positionGhost(pt.x, pt.y);

  // Add global move/end listeners
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup',   onDragEnd);
  document.addEventListener('touchmove', onDragMove, { passive: false });
  document.addEventListener('touchend',  onDragEnd);

  // Mark tray piece as dragging
  const wrapperEl = piecesEl.querySelector(`[data-idx="${idx}"]`);
  if (wrapperEl) wrapperEl.classList.add('dragging');

  playTone(440, 0.05, 'sine', 0.1);
}

function onDragMove(e) {
  if (!drag.active) return;
  e.preventDefault();

  const pt = getPointerPos(e);
  positionGhost(pt.x, pt.y);

  // Determine which cell is under the ghost's top-left corner
  const { row, col } = ghostTopLeftCell(pt.x, pt.y);
  if (row !== drag.lastRow || col !== drag.lastCol) {
    drag.lastRow = row;
    drag.lastCol = col;
    updateHighlight(row, col);
  }
}

function onDragEnd(e) {
  if (!drag.active) return;

  document.removeEventListener('mousemove', onDragMove);
  document.removeEventListener('mouseup',   onDragEnd);
  document.removeEventListener('touchmove', onDragMove);
  document.removeEventListener('touchend',  onDragEnd);

  clearHighlight();
  ghostEl.style.display = 'none';

  // Restore tray piece appearance
  const wrapperEl = piecesEl.querySelector(`[data-idx="${drag.pieceIdx}"]`);
  if (wrapperEl) wrapperEl.classList.remove('dragging');

  const pt        = getPointerPos(e);
  const { row, col } = ghostTopLeftCell(pt.x, pt.y);
  const tp        = trayPieces[drag.pieceIdx];

  if (canPlace(tp.shape, row, col)) {
    placePiece(tp.shape, tp.color, row, col);
    tp.used = true;
    renderTray();
    playPlace();

    // Check lines
    const cleared = clearLines();
    if (cleared > 0) playClear();

    // Level up every 500 points
    const newLevel = Math.floor(score / 500) + 1;
    if (newLevel > level) { level = newLevel; updateLevel(level); }

    // If all tray pieces used, generate new ones
    if (trayPieces.every(p => p.used)) {
      generateTrayPieces();
      renderTray();
    }

    // Check game over
    if (isGameOver()) {
      triggerGameOver();
    }
  } else {
    playInvalid();
  }

  drag.active   = false;
  drag.pieceIdx = -1;
  drag.lastRow  = -1;
  drag.lastCol  = -1;
}

// ── Helpers ──────────────────────────────────────────────────
/** Get pointer position (works for both mouse and touch events). */
function getPointerPos(e) {
  if (e.touches && e.touches.length > 0) {
    return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  if (e.changedTouches && e.changedTouches.length > 0) {
    return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
  }
  return { x: e.clientX, y: e.clientY };
}

/** Position the ghost element at pointer coords minus offset. */
function positionGhost(px, py) {
  ghostEl.style.left = `${px - drag.offsetX}px`;
  ghostEl.style.top  = `${py - drag.offsetY}px`;
}

/** Get the current CSS cell size in pixels. */
function getCellSize() {
  return parseInt(getComputedStyle(document.documentElement)
    .getPropertyValue('--cell'), 10) || 40;
}

/** Get the current CSS gap size in pixels. */
function getGapSize() {
  return parseInt(getComputedStyle(document.documentElement)
    .getPropertyValue('--gap'), 10) || 3;
}

/**
 * Calculate which grid row/col the ghost's top-left corner maps to.
 * We project the ghost position into board coordinates.
 */
function ghostTopLeftCell(px, py) {
  const boardRect = boardEl.getBoundingClientRect();
  const cs = getCellSize();
  const gs = getGapSize();
  const step = cs + gs;

  // Ghost top-left in board-relative coords
  const bx = (px - drag.offsetX) - boardRect.left - gs;
  const by = (py - drag.offsetY) - boardRect.top  - gs;

  const col = Math.round(bx / step);
  const row = Math.round(by / step);
  return { row, col };
}

// ── Placement Logic ──────────────────────────────────────────
/**
 * Returns true if the shape can be placed at (startRow, startCol).
 */
function canPlace(shape, startRow, startCol) {
  for (const [r, c] of shape.cells) {
    const row = startRow + r;
    const col = startCol + c;
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return false;
    if (grid[row][col] >= 0) return false;
  }
  return true;
}

/** Write a piece to the grid and refresh the board display. */
function placePiece(shape, color, startRow, startCol) {
  for (const [r, c] of shape.cells) {
    grid[startRow + r][startCol + c] = color;
  }
  refreshBoard();
}

// ── Highlight Logic ──────────────────────────────────────────
function updateHighlight(startRow, startCol) {
  clearHighlight();
  if (drag.pieceIdx < 0) return;

  const tp     = trayPieces[drag.pieceIdx];
  const valid  = canPlace(tp.shape, startRow, startCol);

  for (const [r, c] of tp.shape.cells) {
    const row = startRow + r;
    const col = startCol + c;
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) continue;
    const cell = getCell(row, col);
    if (cell) {
      cell.classList.add(valid ? 'highlight-valid' : 'highlight-invalid');
    }
  }
  drag.validDrop = valid;
}

function clearHighlight() {
  boardEl.querySelectorAll('.highlight-valid, .highlight-invalid').forEach(el => {
    el.classList.remove('highlight-valid', 'highlight-invalid');
  });
}

// ── Line Clearing ────────────────────────────────────────────
/**
 * Detect and clear all completed rows and columns simultaneously.
 * Returns the number of lines cleared.
 */
function clearLines() {
  const fullRows = [];
  const fullCols = [];

  // Find full rows
  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every(v => v >= 0)) fullRows.push(r);
  }

  // Find full columns
  for (let c = 0; c < GRID_SIZE; c++) {
    if (grid.every(row => row[c] >= 0)) fullCols.push(c);
  }

  const totalLines = fullRows.length + fullCols.length;
  if (totalLines === 0) return 0;

  // Collect all cells to animate
  const cellsToAnimate = new Set();
  fullRows.forEach(r => {
    for (let c = 0; c < GRID_SIZE; c++) cellsToAnimate.add(`${r},${c}`);
  });
  fullCols.forEach(c => {
    for (let r = 0; r < GRID_SIZE; r++) cellsToAnimate.add(`${r},${c}`);
  });

  // Animate clearing cells
  cellsToAnimate.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const el = getCell(r, c);
    if (el) el.classList.add('clearing');
  });

  // After animation, clear grid and refresh
  setTimeout(() => {
    fullRows.forEach(r => {
      for (let c = 0; c < GRID_SIZE; c++) grid[r][c] = -1;
    });
    fullCols.forEach(c => {
      for (let r = 0; r < GRID_SIZE; r++) grid[r][c] = -1;
    });
    refreshBoard();
  }, 500);

  // Score: base points per cell cleared, bonus for multiple lines
  const cellsCleared = cellsToAnimate.size;
  const bonus        = totalLines > 2 ? totalLines * 50 : 0;
  const points       = cellsCleared * 10 + bonus;

  addScore(points, totalLines);

  // Show floating FX text
  showFx(`+${points}`, totalLines >= 3 ? '#eab308' : '#06b6d4');

  return totalLines;
}

// ── Scoring ──────────────────────────────────────────────────
function addScore(points) {
  score += points;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('blockblast_hs', highScore);
    highScoreEl.textContent = highScore;
    highScoreEl.classList.add('score-pop');
    setTimeout(() => highScoreEl.classList.remove('score-pop'), 400);
  }
  updateScore(score);
}

function updateScore(val) {
  scoreEl.textContent = val;
  scoreEl.classList.add('score-pop');
  setTimeout(() => scoreEl.classList.remove('score-pop'), 400);
}

function updateLevel(val) {
  levelEl.textContent = val;
  levelEl.classList.add('score-pop');
  setTimeout(() => levelEl.classList.remove('score-pop'), 400);
}

// ── Floating FX Text ─────────────────────────────────────────
function showFx(text, color = '#06b6d4') {
  const el = document.createElement('div');
  el.className  = 'fx-text';
  el.textContent = text;
  el.style.color = color;
  el.style.textShadow = `0 0 12px ${color}`;

  // Position near the center of the board
  const boardRect = boardEl.getBoundingClientRect();
  el.style.left = `${boardRect.left + boardRect.width  / 2 - 40}px`;
  el.style.top  = `${boardRect.top  + boardRect.height / 2}px`;

  fxContainer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

// ── Game Over Detection ──────────────────────────────────────
/**
 * Returns true if none of the remaining (unused) tray pieces
 * can fit anywhere on the board.
 */
function isGameOver() {
  const remaining = trayPieces.filter(tp => !tp.used);
  if (remaining.length === 0) return false; // should not happen, but safe

  for (const tp of remaining) {
    for (let r = 0; r <= GRID_SIZE - tp.shape.rows; r++) {
      for (let c = 0; c <= GRID_SIZE - tp.shape.cols; c++) {
        if (canPlace(tp.shape, r, c)) return false;
      }
    }
  }
  return true;
}

function triggerGameOver() {
  gameOver = true;
  playGameOver();

  // Update overlay
  finalScoreEl.textContent = score;
  finalBestEl.textContent  = highScore;
  newHighEl.classList.toggle('hidden', score < highScore);

  setTimeout(() => overlayEl.classList.remove('hidden'), 600);
}

// ── Theme Toggle ─────────────────────────────────────────────
function applyTheme() {
  const isLight = document.body.classList.contains('light');
  themeToggle.textContent = isLight ? '🌙' : '☀️';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('light');
  document.body.classList.toggle('dark');
  applyTheme();
  localStorage.setItem('blockblast_theme', document.body.classList.contains('light') ? 'light' : 'dark');
});

// ── Sound Toggle ─────────────────────────────────────────────
function applySoundUI() {
  soundToggle.textContent = soundOn ? '🔊' : '🔇';
}

soundToggle.addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('blockblast_sound', soundOn ? 'on' : 'off');
  applySoundUI();
  if (soundOn) playTone(440, 0.1, 'sine', 0.1);
});

// ── Restart Button ───────────────────────────────────────────
restartBtn.addEventListener('click', () => {
  if (confirm('Restart the game?')) initGame();
});

playAgainBtn.addEventListener('click', initGame);

// ── Keyboard support (debug / accessibility) ─────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'r' || e.key === 'R') initGame();
});

// ── Restore saved preferences ────────────────────────────────
(function restorePrefs() {
  const savedTheme = localStorage.getItem('blockblast_theme');
  if (savedTheme === 'light') {
    document.body.classList.remove('dark');
    document.body.classList.add('light');
  }
  const savedSound = localStorage.getItem('blockblast_sound');
  if (savedSound === 'off') soundOn = false;
  applyTheme();
  applySoundUI();
})();

// ── Start ────────────────────────────────────────────────────
initGame();

// ── Prevent context menu on long press (mobile) ──────────────
document.addEventListener('contextmenu', e => {
  if (drag.active) e.preventDefault();
});
