// server/aiCoach.js
// AI Coach: Gemini API integration with smart rule-based fallback

const GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY_HERE'; // Replace with your key
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

// ─── Rule-Based Fallback Coach ──────────────────────────────────────────────

const OPENING_TIPS = {
  e4:   "King's Pawn Opening: Controls the center immediately. Fight for d5 next.",
  d4:   "Queen's Pawn Opening: Solid and positional. Develop knights before bishops.",
  Nf3:  "Réti Opening: Hypermodern — control center with pieces, not pawns.",
  c4:   "English Opening: Flank control. Transposes to many systems.",
  e5:   "Open Game: Both sides fight for the center. Sharp, tactical play ahead.",
  c5:   "Sicilian Defense: Asymmetric. Black fights back on the queenside.",
  e6:   "French Defense: Solid but passive. Break with ...d5 or ...c5.",
  c6:   "Caro-Kann Defense: Solid pawn structure. Similar to French, more active.",
};

const TACTICAL_TIPS = {
  fork:      "⚔️ Fork opportunity! One piece attacking two targets simultaneously — always look for knight forks!",
  pin:       "📌 Pin detected! The opponent's piece is pinned to a more valuable piece behind it.",
  skewer:    "🗡️ Skewer! Attack a valuable piece, forcing it to move and win what's behind it.",
  hanging:   "🎯 Hanging piece! An undefended piece can be captured for free.",
  discovery: "💥 Discovered attack! Moving one piece reveals an attack from another.",
  check:     "♟️ Check! The king must respond. Use checks to gain tempo.",
  mate_in_1: "🏆 Checkmate in 1! Find the winning move!",
  mate_in_2: "🔮 Checkmate in 2! Calculate carefully.",
};

const ENDGAME_TIPS = [
  "🏁 Endgame principle: Activate your king! In endgames, the king is a fighting piece.",
  "🏁 Passed pawns must be pushed! A passed pawn is a potential queen.",
  "🏁 Rook endgames: Place rooks behind passed pawns — yours and your opponent's.",
  "🏁 Opposition: In king-pawn endgames, controlling the opposition is everything.",
  "🏁 The 'square rule': If the king is outside the pawn's promotion square, the pawn will queen.",
];

const MIDDLEGAME_TIPS = [
  "🎯 Piece coordination: Your pieces should work together like an orchestra.",
  "⚡ Open files: Double rooks on open files to dominate the board.",
  "🏰 Castle early! King safety is paramount in tactical positions.",
  "🔄 Don't move the same piece twice in the opening without good reason.",
  "📊 Outpost squares: A knight on an outpost deep in enemy territory is a monster.",
];

const BLUNDER_RESPONSES = [
  "That move loses significant material. Always check: does my move leave anything hanging?",
  "A critical error. Before moving, ask: 'Can my opponent capture something for free after this?'",
  "This turns a strong position into a losing one. The key lesson: calculate all opponent replies.",
  "Ouch! This is a blunder. The habit to build: always scan for opponent threats before moving.",
];

const BRILLIANT_RESPONSES = [
  "Brilliant! This sacrifice creates long-term compensation that's hard to see over the board.",
  "An exceptional move! You found a deep concept that most players would miss.",
  "Outstanding! This is the kind of move that separates strong players from casual ones.",
];

// ─── Move Classification Explanations ───────────────────────────────────────

function getRuleBasedExplanation(context) {
  const { classification, move, fen, moveNumber, pieceMoved, isCapture, isCheck, isCastle, isPromotion } = context;

  let base = '';
  const piece = pieceMoved?.type || 'piece';
  const pieceNames = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  const pieceName = pieceNames[piece] || 'Piece';
  const dest = move?.to || '?';

  if (isCastle) {
    return `🏰 Castling is an excellent defensive move — you've connected your rooks and tucked your king to safety. Now activate those rooks on open or semi-open files!`;
  }
  if (isPromotion) {
    return `👑 Pawn promotion! Your passed pawn has reached the 8th rank and transformed into a queen. This is the result of excellent endgame technique.`;
  }

  switch (classification.label) {
    case 'Brilliant':
      return BRILLIANT_RESPONSES[Math.floor(Math.random() * BRILLIANT_RESPONSES.length)];
    case 'Best':
    case 'Excellent':
      if (isCheck) return `✅ Excellent! ${pieceName} to ${dest} delivers check and forces the opponent to respond, giving you the initiative.`;
      if (isCapture) return `✅ Excellent capture! Winning material while maintaining a strong position.`;
      return `✅ Excellent move! The ${pieceName} to ${dest} improves your position. This is exactly the kind of move strong players find.`;
    case 'Good':
      return `👍 Good move. ${pieceName} to ${dest} is solid and maintains your advantage. There may be slightly stronger options, but this is perfectly playable.`;
    case 'Inaccuracy':
      return `⚠️ Inaccuracy. This move isn't bad, but a better option existed. Try to always ask: "What does this move accomplish? Does it improve piece activity or control key squares?"`;
    case 'Mistake':
      return `❌ Mistake! This move significantly weakens your position. Before moving, always check if you're leaving pieces hanging or weakening key squares.`;
    case 'Blunder':
      return `🤦 Blunder! ${BLUNDER_RESPONSES[Math.floor(Math.random() * BLUNDER_RESPONSES.length)]}`;
    default:
      return `${pieceName} moves to ${dest}. The game continues!`;
  }
}

function getOpeningKnowledge(moveSan) {
  const tip = OPENING_TIPS[moveSan];
  if (!tip) return null;
  return { type: 'knowledge', category: 'Opening', text: tip };
}

function getEndgameTip(pieceCount) {
  if (pieceCount > 14) return null;
  const tip = ENDGAME_TIPS[Math.floor(Math.random() * ENDGAME_TIPS.length)];
  return { type: 'knowledge', category: 'Endgame', text: tip };
}

function getRandomMiddlegameTip(moveNumber) {
  if (moveNumber < 10 || moveNumber > 30) return null;
  if (Math.random() > 0.3) return null; // only 30% chance
  const tip = MIDDLEGAME_TIPS[Math.floor(Math.random() * MIDDLEGAME_TIPS.length)];
  return { type: 'knowledge', category: 'Strategy', text: tip };
}

// ─── Gemini API Integration ──────────────────────────────────────────────────

async function getGeminiExplanation(context) {
  if (GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') return null;

  const { classification, move, fen, prevScore, newScore, legalMoves, pieceMoved } = context;
  const prompt = `You are an expert chess coach providing concise, educational move commentary.

Current position (FEN): ${fen}
Move played: ${move?.san || move?.from + '-' + move?.to}
Engine evaluation before: ${prevScore} centipawns
Engine evaluation after: ${newScore} centipawns
Move quality: ${classification.label}

Provide a 2-3 sentence educational explanation of this move. Be specific about:
1. What the move accomplishes strategically/tactically
2. What the player should learn from this moment
3. If it was a mistake/blunder, what was the correct idea?

Keep it concise, positive in tone, and use simple chess terms. Do not use markdown.`;

  try {
    const { default: fetch } = await import('node-fetch');
    const res = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 150, temperature: 0.7 },
      }),
    });
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch (e) {
    return null;
  }
}

// ─── Main Export ─────────────────────────────────────────────────────────────

export async function analyzeMove(context) {
  const { classification, move, moveNumber } = context;

  // Try Gemini first, fall back to rule-based
  let explanation = await getGeminiExplanation(context);
  if (!explanation) {
    explanation = getRuleBasedExplanation(context);
  }

  // Build knowledge drops
  const knowledgeDrops = [];
  if (moveNumber <= 10) {
    const opTip = getOpeningKnowledge(move?.san);
    if (opTip) knowledgeDrops.push(opTip);
  }
  const endgameTip = getEndgameTip(context.pieceCount);
  if (endgameTip) knowledgeDrops.push(endgameTip);
  const midTip = getRandomMiddlegameTip(moveNumber);
  if (midTip) knowledgeDrops.push(midTip);

  return { explanation, classification, knowledgeDrops };
}

export { getRuleBasedExplanation, TACTICAL_TIPS };
