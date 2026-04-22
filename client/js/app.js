// client/js/app.js
// Top-level orchestrator — wires all modules together

import { Chess } from './chess.js';
import { initBoard, renderBoard, flipBoard, highlightLastMove, showGhostHint, clearGhost, updateEvalBar, flashBlunder } from './board.js';
import { initStockfish, analyzePosition, getBestMove, classifyMove, setStrength, isEngineReady } from './stockfish.js';
import { addMoveCard, addKnowledgeDrop, addCoachMessage, showHintMessage, updateOpening, maybeDropKnowledge, showGameSummary } from './coach.js';
import { initMultiplayer, createRoom, joinRoom, sendMove, sendResign, sendDrawOffer, acceptDraw, declineDraw, showToast, getMyColor } from './multiplayer.js';

// ── State ────────────────────────────────────────────────────────────────────
let game       = null;
let appMode    = null; // 'computer' | 'local' | 'online'
let engineDepth = 8;   // lower = faster reply
let prevScore   = 0;
let moveUciHistory = [];
let moveStats  = { total:0, blunders:0, mistakes:0, inaccuracies:0, bestMoves:0 };
let playerColor = 'white';
let isComputerThinking = false;
let socket = null;

// ── Clock state ───────────────────────────────────────────────────────────────
let clockInterval = null;
let whiteTime = 600; // 10 minutes in seconds
let blackTime = 600;

// ── DOM refs ─────────────────────────────────────────────────────────────────
const screenMenu   = document.getElementById('screen-menu');
const screenGame   = document.getElementById('screen-game');
const gameStatus   = document.getElementById('game-status');
const gameModeBadge= document.getElementById('game-mode-badge');
const moveListEl   = document.getElementById('move-list');
const whiteName    = document.getElementById('white-name');
const blackName    = document.getElementById('black-name');
const modalGameOver= document.getElementById('modal-game-over');
const modalDrawOff = document.getElementById('modal-draw-offer');

// ── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  setupMenuListeners();
  setupGameListeners();
  generateParticles();
  initStockfish().then(() => {
    showToast('Stockfish engine loaded!', 'success');
  }).catch(() => {
    showToast('Engine offline — moves may be slower', 'error');
  });

  socket = initMultiplayer({
    onRoomCreated: handleRoomCreated,
    onRoomJoined:  handleRoomJoined,
    onPlayerJoined:handlePlayerJoined,
    onGameStart:   handleGameStart,
    onMoveMade:    handleOnlineMoveMade,
    onGameOver:    handleGameOver,
    onDrawOffered: () => { modalDrawOff.classList.remove('hidden'); },
    onDrawDeclined:() => showToast('Draw declined', 'info'),
  });
});

// ── Menu Listeners ────────────────────────────────────────────────────────────

function setupMenuListeners() {
  // Mode cards
  document.getElementById('btn-vs-computer').addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
    document.getElementById('btn-vs-computer').classList.add('active');
    document.getElementById('difficulty-selector').classList.remove('hidden');
    document.getElementById('online-panel').classList.add('hidden');
  });
  document.getElementById('btn-vs-local').addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
    document.getElementById('btn-vs-local').classList.add('active');
    document.getElementById('difficulty-selector').classList.add('hidden');
    document.getElementById('online-panel').classList.add('hidden');
    startGame('local');
  });
  document.getElementById('btn-vs-online').addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
    document.getElementById('btn-vs-online').classList.add('active');
    document.getElementById('difficulty-selector').classList.add('hidden');
    document.getElementById('online-panel').classList.remove('hidden');
  });

  // Difficulty
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      engineDepth = parseInt(btn.dataset.depth);
    });
  });
  document.getElementById('btn-start-computer').addEventListener('click', () => startGame('computer'));

  // Online tabs
  document.getElementById('tab-create').addEventListener('click', () => switchTab('create'));
  document.getElementById('tab-join').addEventListener('click',   () => switchTab('join'));
  document.getElementById('btn-create-room').addEventListener('click', () => { createRoom('online'); });
  document.getElementById('btn-join-room').addEventListener('click', () => {
    const code = document.getElementById('join-code-input').value.trim().toUpperCase();
    if (code.length < 4) { document.getElementById('join-error').textContent = 'Enter a valid room code'; document.getElementById('join-error').classList.remove('hidden'); return; }
    joinRoom(code);
  });
  document.getElementById('btn-copy-code').addEventListener('click', () => {
    const code = document.getElementById('room-code-value').textContent;
    navigator.clipboard.writeText(code).then(() => showToast('Room code copied!', 'success'));
  });
}

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.getElementById('tab-' + tab + '-content').classList.add('active');
}

// ── Game Listeners ────────────────────────────────────────────────────────────

function setupGameListeners() {
  document.getElementById('btn-back-menu').addEventListener('click', () => {
    screenGame.classList.remove('active');
    screenMenu.classList.add('active');
  });
  document.getElementById('btn-flip-board').addEventListener('click', () => flipBoard());
  document.getElementById('btn-request-hint').addEventListener('click', requestHint);
  document.getElementById('btn-resign').addEventListener('click', () => {
    if (confirm('Are you sure you want to resign?')) {
      if (appMode === 'online') sendResign();
      else handleGameOver({ result: 'You resigned!', state: null });
    }
  });
  document.getElementById('btn-new-game').addEventListener('click', () => {
    modalGameOver.classList.add('hidden');
    screenGame.classList.remove('active');
    screenMenu.classList.add('active');
  });
  document.getElementById('btn-review-game').addEventListener('click', () => {
    modalGameOver.classList.add('hidden');
    showToast('Reviewing game...', 'info');
  });
  document.getElementById('btn-analyze-position').addEventListener('click', async () => {
    if (!game) return;
    showToast('Analyzing position...', 'info');
    const result = await analyzePosition(game.fen(), 18);
    if (result.bestMove) {
      addCoachMessage('🔍', `Deep analysis complete. Best continuation: <strong style="color:var(--accent);font-family:var(--mono)">${result.bestMove}</strong>. Evaluation: ${(result.score/100).toFixed(2)}`);
    }
  });
  document.getElementById('btn-suggest-move').addEventListener('click', requestHint);
  document.getElementById('btn-accept-draw').addEventListener('click', () => { acceptDraw(); modalDrawOff.classList.add('hidden'); });
  document.getElementById('btn-decline-draw').addEventListener('click', () => { declineDraw(); modalDrawOff.classList.add('hidden'); });
}

// ── Clock ────────────────────────────────────────────────────────────────────

function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function startClock() {
  stopClock();
  const cwEl = document.getElementById('clock-white');
  const cbEl = document.getElementById('clock-black');
  clockInterval = setInterval(() => {
    if (!game || game.isGameOver()) { stopClock(); return; }
    if (game.turn() === 'w') {
      whiteTime = Math.max(0, whiteTime - 1);
      cwEl.textContent = formatTime(whiteTime);
      if (whiteTime === 0) { stopClock(); handleGameOver({ result: 'Black wins on time!' }); }
    } else {
      blackTime = Math.max(0, blackTime - 1);
      cbEl.textContent = formatTime(blackTime);
      if (blackTime === 0) { stopClock(); handleGameOver({ result: 'White wins on time!' }); }
    }
  }, 1000);
}

function stopClock() {
  if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
}

// ── Start Game ────────────────────────────────────────────────────────────────

function startGame(mode) {
  console.log('[App] Starting game mode:', mode);
  try {
    appMode = mode;
    console.log('[App] Creating new Chess instance...');
    game = new Chess();
    console.log('[App] Chess instance created:', game.fen());
    
    prevScore = 0;
    moveUciHistory = [];
    moveStats = { total:0, blunders:0, mistakes:0, inaccuracies:0, bestMoves:0 };
    // playerColor is preserved from setup panel selection
    isComputerThinking = false;

    // Reset clocks
    whiteTime = 600;
    blackTime = 600;
    document.getElementById('clock-white').textContent = '10:00';
    document.getElementById('clock-black').textContent = '10:00';

    // Reset UI
    console.log('[App] Resetting UI...');
    moveListEl.innerHTML = '';
    document.getElementById('coach-feed').innerHTML = '';
    document.getElementById('eval-fill').style.height = '50%';
    document.getElementById('eval-score').textContent = '0.0';
    modalGameOver.classList.add('hidden');

    // Mode label
    const labels = { computer:'vs Computer', local:'Local 2-Player', online:'Online' };
    gameModeBadge.textContent = labels[mode] || mode;

    // Player names & Side
    if (mode === 'computer') {
      if (playerColor === 'white') {
        whiteName.textContent = 'You';
        blackName.textContent = `Stockfish (d${engineDepth})`;
      } else {
        blackName.textContent = 'You';
        whiteName.textContent = `Stockfish (d${engineDepth})`;
      }
      setStrength(engineDepth);
      addCoachMessage('🤖', `Game started! You're playing ${playerColor === 'white' ? 'White' : 'Black'} against Stockfish at depth ${engineDepth}. I'll analyze every move and keep you learning!`);
      
      if (playerColor === 'black') {
        // We'll flip the board and let computer move first
        flipBoard(true); // true means force black bottom
      } else {
        flipBoard(false); // white bottom
      }
    } else if (mode === 'local') {
      whiteName.textContent = 'White';
      blackName.textContent = 'Black';
      addCoachMessage('👥', 'Local 2-player game started! Pass the mouse after each move. I\'ll coach both players.');
    }

    console.log('[App] Initializing board...');
    initBoard(game, onMoveMadeLocally);
    console.log('[App] Board initialized.');
    
    updateOpening([]);
    updateGameStatus();

    // Show game screen
    screenMenu.classList.remove('active');
    screenGame.classList.add('active');

    // Start clock
    startClock();

    // If playing as black against computer, trigger first move
    if (mode === 'computer' && playerColor === 'black' && game.turn() === 'w') {
      makeComputerMove();
    }
    
  } catch (err) {
    console.error('[App] CRITICAL ERROR in startGame:', err);
    showToast('Failed to start game: ' + err.message, 'error');
  }
}

// ── Move Handler (Local / Computer) ──────────────────────────────────────────

async function onMoveMadeLocally(from, to, promotion = 'q') {
  if (!game) return;
  if (appMode === 'online') { sendMove(from, to, promotion); return; }

  // In computer mode, only allow player's turn
  const turn = game.turn();
  const isPlayerTurn = (playerColor === 'white' && turn === 'w') || (playerColor === 'black' && turn === 'b');
  if (appMode === 'computer' && !isPlayerTurn) return;

  const prevFen = game.fen();
  const move = game.move({ from, to, promotion });
  if (!move) { showToast('Invalid move!', 'error'); return; }

  highlightLastMove(from, to);
  moveUciHistory.push(from + to);
  renderBoard(game);
  updateMoveList(move);
  updateGameStatus();

  if (game.isGameOver()) { handleGameOver({ result: getGameOverText() }); return; }

  // Computer mode: make computer move first (engine queues analysis safely after)
  if (appMode === 'computer') {
    await makeComputerMove();
    // Analyze player's move now (engine is free again)
    analyzeMoveAfterPlay(move, prevFen).catch(() => {});
    return;
  }

  // Local 2-player: analyze move, then check game over
  await analyzeMoveAfterPlay(move, prevFen);
  if (game.isGameOver()) { handleGameOver({ result: getGameOverText() }); return; }
}

async function makeComputerMove() {
  if (isComputerThinking) return;
  isComputerThinking = true;
  gameStatus.textContent = 'Stockfish is thinking...';

  await new Promise(r => setTimeout(r, 300)); // small delay for UX

  const prevFen = game.fen();
  const result  = await getBestMove(game.fen(), engineDepth);
  isComputerThinking = false;

  if (!result.bestMove || game.isGameOver()) return;

  const from = result.bestMove.slice(0, 2);
  const to   = result.bestMove.slice(2, 4);
  const promo= result.bestMove[4] || 'q';

  const move = game.move({ from, to, promotion: promo });
  if (!move) return;

  highlightLastMove(from, to);
  moveUciHistory.push(result.bestMove);
  renderBoard(game);
  updateMoveList(move);
  updateGameStatus();

  await analyzeMoveAfterPlay(move, prevFen);

  if (game.isGameOver()) handleGameOver({ result: getGameOverText() });
}

// ── Online Move Handler ────────────────────────────────────────────────────────

function handleOnlineMoveMade(data) {
  const { move, state, coaching } = data;

  // Apply move to local game
  const result = game?.move({ from: move.from, to: move.to, promotion: move.promotion || 'q' });
  if (!result) { game = new Chess(state.fen); }

  highlightLastMove(move.from, move.to);
  moveUciHistory.push(move.from + move.to);
  renderBoard(game);
  updateMoveList(move);
  updateGameStatus();

  if (coaching) {
    const cls = coaching.classification || { label:'Good', emoji:'👍', color:'#8b4513', bg:'rgba(139,69,19,0.1)' };
    addMoveCard(move.san, cls, 0, 0);
    if (coaching.knowledgeDrops?.length) {
      coaching.knowledgeDrops.forEach(kd => addKnowledgeDrop(kd.category, kd.text));
    }
  }
  if (state?.isGameOver) handleGameOver({ result: getGameOverText(), state });
}

// ── Move Analysis ─────────────────────────────────────────────────────────────

async function analyzeMoveAfterPlay(move, prevFen) {
  try {
    const [prevResult, newResult] = await Promise.all([
      analyzePosition(prevFen, 14),
      analyzePosition(game.fen(), 14),
    ]);

    const movedColor = move.color;
    const classification = classifyMove(prevResult.score, newResult.score, movedColor);
    prevScore = newResult.score;
    updateEvalBar(newResult.score);

    // Stats tracking
    moveStats.total++;
    if (classification.label === 'Blunder')   { moveStats.blunders++;    flashBlunder(); }
    if (classification.label === 'Mistake')    moveStats.mistakes++;
    if (classification.label === 'Inaccuracy') moveStats.inaccuracies++;
    if (['Best','Excellent','Brilliant'].includes(classification.label)) moveStats.bestMoves++;

    // Coach card
    addMoveCard(move.san, classification, prevResult.score, newResult.score);

    // Opening display
    const opening = updateOpening(moveUciHistory);
    const moveNum  = Math.ceil(game.history().length / 2);
    const fen      = game.fen();
    const pieceCount = fen.split(' ')[0].replace(/[0-9\/]/g,'').length;
    maybeDropKnowledge(moveNum, pieceCount, opening, move.san);

  } catch (e) {
    // Engine not ready yet — skip silently
  }
}

// ── Hint System ──────────────────────────────────────────────────────────────

async function requestHint() {
  if (!game || game.isGameOver()) return;
  showToast('Calculating best move...', 'info', 1500);

  const result = await getBestMove(game.fen(), engineDepth);
  if (!result.bestMove) { showToast('No hint available', 'error'); return; }

  const from = result.bestMove.slice(0, 2);
  const to   = result.bestMove.slice(2, 4);
  showGhostHint(from, to);
  setTimeout(clearGhost, 3000);

  const evalText = Math.abs(result.score) < 9000
    ? ` (eval: ${(result.score/100).toFixed(1)})`
    : (result.score > 0 ? ' (Forced mate!)' : ' (Avoid this!)');
  showHintMessage(result.bestMove, `This is the engine's top choice in this position.${evalText}`);
}

// ── Move List ─────────────────────────────────────────────────────────────────

function updateMoveList(move) {
  const history = game.history({ verbose: true });
  const lastMove = history[history.length - 1];
  const num = history.length;

  if (num % 2 === 1) {
    const numEl = document.createElement('span');
    numEl.className = 'move-number';
    numEl.textContent = Math.ceil(num / 2) + '.';
    moveListEl.appendChild(numEl);
  }

  const span = document.createElement('span');
  span.className = `move-item ${num % 2 === 1 ? 'white-move' : 'black-move'}`;
  span.textContent = lastMove?.san || move.san || '?';
  moveListEl.appendChild(span);
  moveListEl.scrollTop = moveListEl.scrollHeight;
}

// ── Game Status ───────────────────────────────────────────────────────────────

function updateGameStatus() {
  if (!game) return;
  if (game.isCheckmate())      gameStatus.textContent = '♚ Checkmate!';
  else if (game.isStalemate()) gameStatus.textContent = '= Stalemate';
  else if (game.isDraw())      gameStatus.textContent = '= Draw';
  else if (game.isCheck())     gameStatus.textContent = `⚠️ Check! — ${game.turn() === 'w' ? 'White' : 'Black'} to move`;
  else gameStatus.textContent = `${game.turn() === 'w' ? 'White' : 'Black'} to move`;

  // Clock highlight
  document.getElementById('clock-white').classList.toggle('active', game.turn() === 'w' && !game.isGameOver());
  document.getElementById('clock-black').classList.toggle('active', game.turn() === 'b' && !game.isGameOver());
}

function getGameOverText() {
  if (!game) return 'Game Over';
  if (game.isCheckmate()) return `${game.turn() === 'w' ? 'Black' : 'White'} wins by checkmate!`;
  if (game.isStalemate()) return 'Draw by stalemate!';
  if (game.isThreefoldRepetition()) return 'Draw by repetition!';
  if (game.isInsufficientMaterial()) return 'Draw — insufficient material!';
  if (game.isDraw()) return 'Draw!';
  return 'Game Over';
}

// ── Game Over ─────────────────────────────────────────────────────────────────

function handleGameOver({ result }) {
  stopClock();
  updateGameStatus();
  renderBoard();

  const accuracy = moveStats.total > 0
    ? Math.round(100 - (moveStats.blunders * 20 + moveStats.mistakes * 10 + moveStats.inaccuracies * 3) / moveStats.total * 10)
    : 100;

  document.getElementById('modal-icon').textContent   = result?.includes('wins') ? '🏆' : '🤝';
  document.getElementById('modal-title').textContent  = 'Game Over';
  document.getElementById('modal-result').textContent = result || 'The game has ended.';
  document.getElementById('modal-stats').innerHTML    = `
    <div style="font-size:0.82rem;color:var(--text-secondary);line-height:2">
      Moves: ${moveStats.total} &nbsp;|&nbsp; Accuracy: <strong style="color:var(--accent)">${Math.max(0, accuracy)}%</strong><br>
      ✨ Best: ${moveStats.bestMoves} &nbsp; ⚠️ Inaccuracies: ${moveStats.inaccuracies} &nbsp; ❌ Mistakes: ${moveStats.mistakes} &nbsp; 🤦 Blunders: ${moveStats.blunders}
    </div>`;

  showGameSummary({ ...moveStats, accuracy: Math.max(0, accuracy) });
  modalGameOver.classList.remove('hidden');
}

// ── Online Room Handlers ──────────────────────────────────────────────────────

function handleRoomCreated({ roomId, color }) {
  document.getElementById('room-code-value').textContent = roomId;
  document.getElementById('room-code-display').classList.remove('hidden');
  document.getElementById('btn-create-room').classList.add('hidden');
  showToast(`Room created: ${roomId}`, 'success');
}

function handleRoomJoined({ roomId, color }) {
  playerColor = color;
  startGame('online');
  showToast(`Joined as ${color}!`, 'success');
  if (color === 'black') { flipBoard(); }
}

function handlePlayerJoined({ color }) {
  showToast(`${color} player joined!`, 'success');
}

function handleGameStart({ state }) {
  showToast('Game started!', 'success');
  updateGameStatus();
}

// ── Particles ──────────────────────────────────────────────────────────────────

function generateParticles() {
  const container = document.getElementById('menu-particles');
  if (!container) return;
  const symbols = ['♟','♞','♝','♜','♛','♚','♙','♘'];
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div');
    p.style.cssText = `
      position:absolute;
      font-size:${Math.random() * 24 + 12}px;
      left:${Math.random() * 100}%;
      top:${Math.random() * 100}%;
      opacity:${Math.random() * 0.08 + 0.02};
      color: var(--accent);
      animation: float ${Math.random() * 6 + 4}s ease-in-out ${Math.random() * 4}s infinite;
      pointer-events:none;
    `;
    p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    container.appendChild(p);
  }
}
