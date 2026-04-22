// client/js/board.js
// Chess board renderer — custom CSS Grid with drag-and-drop

const PIECE_UNICODE = {
  wK:'♔', wQ:'♕', wR:'♖', wB:'♗', wN:'♘', wP:'♙',
  bK:'♚', bQ:'♛', bR:'♜', bB:'♝', bN:'♞', bP:'♟',
};

const FILES = ['a','b','c','d','e','f','g','h'];

let boardEl = null;
let flipped  = false;
let selectedSquare = null;
let legalMoves = [];
let onMoveMade = null; // callback(from, to, promotion)
let currentGame = null;
let ghostSquare = null;
let lastFrom = null, lastTo = null;
let promotionCallback = null;

export function initBoard(gameRef, moveCb) {
  boardEl = document.getElementById('chess-board');
  currentGame = gameRef;
  onMoveMade  = moveCb;
  buildCoords();
  renderBoard();
}

export function setGame(gameRef) {
  currentGame = gameRef;
}

export function flipBoard(isFlipped) {
  if (typeof isFlipped === 'boolean') {
    flipped = isFlipped;
  } else {
    flipped = !flipped;
  }
  buildCoords();
  renderBoard();
}

export function highlightLastMove(from, to) {
  lastFrom = from; lastTo = to;
}

export function showGhostHint(from, to) {
  clearGhost();
  ghostSquare = to;
  const sq = boardEl.querySelector(`[data-square="${to}"]`);
  if (sq) {
    const piece = sq.querySelector('.piece');
    if (!piece) {
      const ghost = document.createElement('div');
      ghost.className = 'piece piece-ghost';
      ghost.id = 'ghost-piece';
      // Show ghost of the piece that would move
      const fromSq = boardEl.querySelector(`[data-square="${from}"]`);
      const fromPiece = fromSq?.querySelector('.piece');
      if (fromPiece) ghost.textContent = fromPiece.textContent;
      sq.appendChild(ghost);
    }
  }
}

export function clearGhost() {
  ghostSquare = null;
  const g = document.getElementById('ghost-piece');
  if (g) g.remove();
}

// ── Board Rendering ──────────────────────────────────────────────────────────

export function renderBoard(game) {
  if (game) currentGame = game;
  if (!boardEl || !currentGame) return;

  boardEl.innerHTML = '';
  const board = currentGame.board();

  for (let rankIdx = 0; rankIdx < 8; rankIdx++) {
    for (let fileIdx = 0; fileIdx < 8; fileIdx++) {
      const displayRank = flipped ? rankIdx       : 7 - rankIdx;
      const displayFile = flipped ? 7 - fileIdx   : fileIdx;

      const sq    = document.createElement('div');
      const file  = FILES[displayFile];
      const rank  = displayRank + 1;
      const sqName = file + rank;
      const isLight = (displayFile + displayRank) % 2 === 0;

      sq.className = `square ${isLight ? 'light' : 'dark'}`;
      sq.dataset.square = sqName;
      sq.setAttribute('role', 'gridcell');
      sq.setAttribute('aria-label', sqName);

      // Highlight last move
      if (sqName === lastFrom || sqName === lastTo) sq.classList.add('highlight-last');

      // Piece
      const piece = board[7 - displayRank]?.[displayFile];
      if (piece) {
        const pieceEl = document.createElement('div');
        pieceEl.className = `piece ${piece.color === 'w' ? 'white' : 'black'}`;
        pieceEl.textContent = PIECE_UNICODE[piece.color + piece.type.toUpperCase()];
        pieceEl.draggable = true;
        pieceEl.dataset.square = sqName;

        // Drag events
        pieceEl.addEventListener('dragstart', onDragStart);
        sq.appendChild(pieceEl);

        // King in check highlight
        if (piece.type === 'k' && currentGame.inCheck() && piece.color === currentGame.turn()) {
          sq.classList.add('in-check');
        }
      }

      // Legal move indicators
      if (legalMoves.some(m => m.to === sqName)) {
        sq.classList.add(piece ? 'legal-capture' : 'legal-move');
      }

      // Selected highlight
      if (selectedSquare === sqName) sq.classList.add('selected');

      // Click handler
      sq.addEventListener('click', onSquareClick);
      sq.addEventListener('dragover', e => e.preventDefault());
      sq.addEventListener('drop', onDrop);

      boardEl.appendChild(sq);
    }
  }
}

// ── Coordinates ──────────────────────────────────────────────────────────────

function buildCoords() {
  const rankEl = document.getElementById('coords-rank');
  const fileEl = document.getElementById('coords-file');
  if (!rankEl || !fileEl) return;

  rankEl.innerHTML = '';
  fileEl.innerHTML = '';

  for (let i = 7; i >= 0; i--) {
    const r = document.createElement('div');
    r.className = 'coord-label';
    r.textContent = flipped ? (8 - i) : (i + 1);
    rankEl.appendChild(r);
  }
  for (let i = 0; i < 8; i++) {
    const f = document.createElement('div');
    f.className = 'coord-label';
    f.textContent = flipped ? FILES[7 - i] : FILES[i];
    fileEl.appendChild(f);
  }
}

// ── Drag & Drop ──────────────────────────────────────────────────────────────

let dragFrom = null;

function onDragStart(e) {
  const sq = e.target.closest('[data-square]');
  if (!sq) return;
  dragFrom = sq.dataset.square;
  e.target.classList.add('dragging');
  selectSquare(dragFrom);
  setTimeout(() => { if (e.target) e.target.classList.remove('dragging'); }, 100);
}

function onDrop(e) {
  e.preventDefault();
  const toSq = e.currentTarget.dataset.square || e.target.closest('[data-square]')?.dataset.square;
  if (!toSq || !dragFrom) return;
  tryMove(dragFrom, toSq);
  dragFrom = null;
}

// ── Click Handler ─────────────────────────────────────────────────────────────

function onSquareClick(e) {
  const sq = e.currentTarget;
  const sqName = sq.dataset.square;

  if (selectedSquare && legalMoves.some(m => m.to === sqName)) {
    tryMove(selectedSquare, sqName);
    return;
  }

  // Select piece
  const piece = currentGame.get(sqName);
  if (piece && piece.color === currentGame.turn()) {
    selectSquare(sqName);
  } else {
    clearSelection();
  }
}

function selectSquare(sqName) {
  clearSelection();
  const piece = currentGame.get(sqName);
  if (!piece) return;

  selectedSquare = sqName;
  legalMoves = currentGame.moves({ square: sqName, verbose: true });
  renderBoard();
}

function clearSelection() {
  selectedSquare = null;
  legalMoves = [];
  renderBoard();
}

// ── Move Execution ────────────────────────────────────────────────────────────

async function tryMove(from, to) {
  if (!currentGame) return;

  // Check if promotion is needed
  const piece = currentGame.get(from);
  const needsPromotion = piece?.type === 'p' && ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'));

  let promotion = 'q';
  if (needsPromotion) {
    promotion = await showPromotionDialog(to, piece.color);
  }

  clearSelection();
  clearGhost();

  if (onMoveMade) {
    onMoveMade(from, to, promotion);
  }
}

// ── Promotion Dialog ──────────────────────────────────────────────────────────

function showPromotionDialog(square, color) {
  return new Promise((resolve) => {
    const existing = document.getElementById('promotion-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'promotion-modal';
    modal.className = 'promotion-modal';

    const pieces = color === 'w'
      ? [['q','♕'],['r','♖'],['b','♗'],['n','♘']]
      : [['q','♛'],['r','♜'],['b','♝'],['n','♞']];

    pieces.forEach(([type, unicode]) => {
      const btn = document.createElement('div');
      btn.className = 'promo-piece';
      btn.textContent = unicode;
      btn.title = { q:'Queen', r:'Rook', b:'Bishop', n:'Knight' }[type];
      btn.addEventListener('click', () => {
        modal.remove();
        resolve(type);
      });
      modal.appendChild(btn);
    });

    // Position near the promotion square
    const sqEl = boardEl.querySelector(`[data-square="${square}"]`);
    if (sqEl) {
      const rect  = sqEl.getBoundingClientRect();
      const bRect = boardEl.getBoundingClientRect();
      modal.style.position = 'fixed';
      modal.style.left = rect.left + 'px';
      modal.style.top  = (color === 'w' ? rect.bottom : rect.top - 50) + 'px';
      modal.style.zIndex = '1000';
    }

    document.body.appendChild(modal);
  });
}

// ── Evaluation Bar ────────────────────────────────────────────────────────────

export function updateEvalBar(score) {
  const fillEl  = document.getElementById('eval-fill');
  const scoreEl = document.getElementById('eval-score');
  if (!fillEl || !scoreEl) return;

  // Clamp score to ±1000cp for display purposes
  const clamped = Math.max(-1000, Math.min(1000, score));
  // White fill: 50% at 0, scales toward 100% (white winning) or 0% (black winning)
  const pct = 50 + (clamped / 1000) * 45;
  fillEl.style.height = pct + '%';

  if (Math.abs(score) >= 9000) {
    scoreEl.textContent = score > 0 ? 'M' : '-M';
  } else {
    const display = (Math.abs(score) / 100).toFixed(1);
    scoreEl.textContent = score >= 0 ? `+${display}` : `-${display}`;
  }
}

// ── Board Flash Effects ────────────────────────────────────────────────────────

export function flashBlunder() {
  boardEl?.classList.add('blunder');
  setTimeout(() => boardEl?.classList.remove('blunder'), 900);
}
