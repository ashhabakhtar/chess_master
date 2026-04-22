// client/js/coach.js
// AI Coach: move classification, tactical tips, knowledge drops, UI feed

import { classifyMove } from './stockfish.js';
import { identifyOpening } from './openings.js';

const feed = document.getElementById('coach-feed');
const openingNameEl = document.getElementById('opening-name');
const openingEcoEl  = document.getElementById('opening-eco');

// ── Coach Explanations ──────────────────────────────────────────────────────

const EXPLANATIONS = {
  Brilliant: [
    "An exceptional sacrifice! This creates long-term compensation that's extremely difficult to see over the board. The mark of a truly strong player.",
    "Brilliant! You found a deep concept — giving up material for a strategic advantage. This is how grandmasters think.",
  ],
  Best: [
    "Perfect move! This matches the engine's top choice, maintaining optimal piece coordination.",
    "Engine best! You played the strongest continuation in this position.",
  ],
  Excellent: [
    "Excellent! A very strong move that maintains your advantage and improves your position.",
    "Great choice! This keeps the pressure on your opponent while developing harmoniously.",
  ],
  Good: [
    "Solid move. Not the absolute best, but maintains a healthy position. Keep looking for ways to improve piece activity.",
    "Good, pragmatic choice. Strong players don't always need the 'computer best' — a good move played confidently is very powerful.",
  ],
  Inaccuracy: [
    "An inaccuracy. A slightly better option existed here. Key habit: before moving, ask 'What does this move accomplish? Does it improve my worst-placed piece?'",
    "This wasn't the sharpest choice. Try to identify which piece is doing the least and improve it.",
  ],
  Mistake: [
    "A significant mistake. This lets your opponent improve their position notably. Always scan for opponent threats before moving — what can they capture or attack?",
    "This turns the position in your opponent's favor. The habit to build: calculate at least one move deep before committing.",
  ],
  Blunder: [
    "A blunder! This loses significant material or allows a decisive tactic. The #1 skill in chess is blunder-checking: always ask 'Can my opponent take something for free after my move?'",
    "Critical error. Before every move, run through this checklist: (1) Is anything hanging? (2) Am I walking into a fork/pin/skewer? (3) Does this leave my king exposed?",
  ],
};

const TACTICAL_KNOWLEDGE = [
  { trigger: 'fork',      text: "⚔️ **Fork pattern:** One piece attacks two or more enemy pieces simultaneously. Knights are the best forkers — always look for knight fork opportunities on f7, d5, and c7!" },
  { trigger: 'pin',       text: "📌 **Pin pattern:** A piece is 'pinned' when moving it would expose a more valuable piece behind it. Pins restrict mobility — exploit them by attacking the pinned piece repeatedly." },
  { trigger: 'skewer',    text: "🗡️ **Skewer pattern:** Like a reverse pin. Attack a valuable piece, forcing it to move, then capture what's behind it." },
  { trigger: 'hanging',   text: "🎯 **Hanging piece:** An undefended piece that can be captured for free. Always check for hanging pieces before and after each move!" },
  { trigger: 'discovery', text: "💥 **Discovered attack:** Moving one piece reveals an attack from another piece behind it. Discovered checks are especially powerful since the king must respond." },
];

const ENDGAME_TIPS = [
  "🏁 **King activation:** In endgames, the king becomes a powerful attacking piece. March it toward the center!",
  "🏁 **Passed pawns:** A pawn with no enemy pawns to stop it is a potential queen. Push it relentlessly!",
  "🏁 **Rook behind passers:** Place rooks behind passed pawns — yours to push them, your opponent's to stop them.",
  "🏁 **Opposition:** In king-and-pawn endgames, the player who forces the opponent's king to give way wins the opposition battle.",
  "🏁 **Zugzwang:** Sometimes any move your opponent makes worsens their position. Create situations where they run out of good moves!",
];

const MIDDLEGAME_TIPS = [
  "♟ **Piece coordination:** Ask yourself — which of my pieces is doing the least? Improve that piece first.",
  "🏰 **Open files:** Double rooks on an open or semi-open file to dominate it completely.",
  "⚡ **Initiative:** A player with the initiative dictates the game. Don't waste moves — every move should have a purpose.",
  "🔄 **Don't shuffle:** Aimless moves lose the game. Ask: 'What is my plan for the next 3 moves?'",
  "📊 **Outposts:** A knight on an outpost square (protected pawn, can't be kicked by enemy pawns) is extremely powerful.",
];

function getExplanation(label) {
  const pool = EXPLANATIONS[label] || EXPLANATIONS.Good;
  return pool[Math.floor(Math.random() * pool.length)];
}

// ── UI Helpers ──────────────────────────────────────────────────────────────

export function addMoveCard(san, classification, prevScore, newScore) {
  const card = document.createElement('div');
  card.className = 'move-card';
  card.style.borderLeftColor = classification.color;
  card.style.background = classification.bg;

  const explanation = getExplanation(classification.label);
  const evalDelta = Math.abs(newScore - prevScore);
  const evalText = evalDelta > 0 && evalDelta < 9000
    ? `<span style="font-size:0.68rem;color:var(--text-muted);">${evalDelta > 0 ? '−' : '+'}${(evalDelta/100).toFixed(1)}♟</span>`
    : '';

  card.innerHTML = `
    <div class="move-card-header">
      <span style="font-size:1rem">${classification.emoji}</span>
      <span class="move-badge" style="background:${classification.bg};color:${classification.color};border:1px solid ${classification.color}">${classification.label}</span>
      <span class="move-san">${san}</span>
      ${evalText}
    </div>
    <div class="move-explanation">${explanation}</div>
  `;
  feed.appendChild(card);
  feed.scrollTop = feed.scrollHeight;
  return card;
}

export function addKnowledgeDrop(category, text) {
  const drop = document.createElement('div');
  drop.className = 'knowledge-drop';
  drop.innerHTML = `
    <div class="knowledge-header">
      <span style="font-size:0.9rem">📚</span>
      <span class="knowledge-category">${category}</span>
    </div>
    <div class="knowledge-text">${text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</div>
  `;
  feed.appendChild(drop);
  feed.scrollTop = feed.scrollHeight;
}

export function addCoachMessage(icon, text) {
  const msg = document.createElement('div');
  msg.className = 'coach-message';
  msg.innerHTML = `
    <div class="coach-msg-icon">${icon}</div>
    <div class="coach-msg-text">${text}</div>
  `;
  feed.appendChild(msg);
  feed.scrollTop = feed.scrollHeight;
}

export function showHintMessage(san, explanation) {
  const msg = document.createElement('div');
  msg.className = 'coach-message';
  msg.innerHTML = `
    <div class="coach-msg-icon">💡</div>
    <div class="coach-msg-text">
      <strong>Hint:</strong> Consider <strong style="color:var(--accent);font-family:var(--mono)">${san}</strong>. ${explanation}
    </div>
  `;
  feed.appendChild(msg);
  feed.scrollTop = feed.scrollHeight;
}

export function updateOpening(moves) {
  const opening = identifyOpening(moves);
  if (opening) {
    openingNameEl.textContent = opening.name;
    openingEcoEl.textContent  = opening.eco || '';
  } else if (moves.length === 0) {
    openingNameEl.textContent = 'Starting Position';
    openingEcoEl.textContent  = '';
  }
  return opening;
}

// ── Knowledge Drop Logic ─────────────────────────────────────────────────────

let lastKnowledgeMoveNum = -5; // throttle knowledge drops

export function maybeDropKnowledge(moveNumber, pieceCount, opening, moveSan) {
  if (moveNumber - lastKnowledgeMoveNum < 4) return; // don't spam

  // Opening knowledge drop
  if (moveNumber <= 12 && opening && opening.tip) {
    addKnowledgeDrop('Opening Theory', opening.tip);
    lastKnowledgeMoveNum = moveNumber;
    return;
  }

  // Endgame tip
  if (pieceCount <= 12 && pieceCount > 2) {
    const tip = ENDGAME_TIPS[Math.floor(Math.random() * ENDGAME_TIPS.length)];
    addKnowledgeDrop('Endgame Principle', tip);
    lastKnowledgeMoveNum = moveNumber;
    return;
  }

  // Middlegame tip
  if (moveNumber >= 10 && moveNumber <= 35 && Math.random() < 0.35) {
    const tip = MIDDLEGAME_TIPS[Math.floor(Math.random() * MIDDLEGAME_TIPS.length)];
    addKnowledgeDrop('Strategy', tip);
    lastKnowledgeMoveNum = moveNumber;
  }
}

export function dropTacticalTip(type) {
  const tip = TACTICAL_KNOWLEDGE.find(t => t.trigger === type);
  if (tip) addKnowledgeDrop('Tactical Pattern', tip.text);
}

// ── Game Over Summary ──────────────────────────────────────────────────────

export function showGameSummary(stats) {
  const { totalMoves, blunders, mistakes, inaccuracies, bestMoves, accuracy } = stats;
  addCoachMessage('📊', `
    <strong>Game Summary</strong><br>
    Moves: ${totalMoves} | Accuracy: <strong style="color:var(--accent)">${accuracy}%</strong><br>
    ✨ Best: ${bestMoves} &nbsp; ⚠️ Inaccuracies: ${inaccuracies}<br>
    ❌ Mistakes: ${mistakes} &nbsp; 🤦 Blunders: ${blunders}
  `);
}
