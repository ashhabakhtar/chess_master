// client/js/openings.js
// ECO opening book — maps move sequences to opening names

export const OPENINGS = {
  // ── e4 openings ──
  "e2e4": { name: "King's Pawn Opening", eco: "B00", tip: "Controls d5 and f5, opens diagonals for queen and bishop." },
  "e2e4 e7e5": { name: "Open Game", eco: "C20", tip: "Both sides fight for the center. Expect tactical, sharp play." },
  "e2e4 e7e5 g1f3": { name: "King's Knight Opening", eco: "C40", tip: "Develop the knight toward the center — a universal principle." },
  "e2e4 e7e5 g1f3 b8c6": { name: "Three Knights / Guioco start", eco: "C44", tip: "Black defends e5 with the knight. Natural and solid." },
  "e2e4 e7e5 g1f3 b8c6 f1c4": { name: "Italian Game", eco: "C54", tip: "White aims at the f7 pawn — one of the oldest openings in chess!" },
  "e2e4 e7e5 g1f3 b8c6 f1b5": { name: "Ruy Lopez (Spanish Game)", eco: "C60", tip: "Named after 16th-century Spanish priest Ruy López. Pressures the e5 defender." },
  "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6": { name: "Ruy Lopez: Morphy Defense", eco: "C64", tip: "The most popular response. Black kicks the bishop immediately." },
  "e2e4 c7c5": { name: "Sicilian Defense", eco: "B20", tip: "The most popular reply to 1.e4! Asymmetric — Black fights on the queenside." },
  "e2e4 c7c5 g1f3": { name: "Sicilian: Open", eco: "B23", tip: "White prepares d4 to open the center. Very sharp and theoretical." },
  "e2e4 c7c5 g1f3 d7d6": { name: "Sicilian: Najdorf setup", eco: "B90", tip: "The favorite of Fischer and Kasparov. Most analyzed opening in history!" },
  "e2e4 e7e6": { name: "French Defense", eco: "C00", tip: "Solid but slightly passive. Black prepares ...d5 to challenge the center." },
  "e2e4 c7c6": { name: "Caro-Kann Defense", eco: "B10", tip: "Solid pawn structure. Black avoids the cramped positions of the French." },
  "e2e4 d7d5": { name: "Scandinavian Defense", eco: "B01", tip: "Immediate central challenge! Uncommon but sound." },
  "e2e4 g8f6": { name: "Alekhine's Defense", eco: "B02", tip: "Hypermodern! Black invites White to overextend the center." },
  "e2e4 d7d6": { name: "Pirc Defense", eco: "B07", tip: "Hypermodern setup. Black lets White build a center then attacks it." },
  // ── d4 openings ──
  "d2d4": { name: "Queen's Pawn Opening", eco: "A40", tip: "Solid and positional. Leads to closed, strategic battles." },
  "d2d4 d7d5": { name: "Closed Game", eco: "D00", tip: "Symmetrical. The battle revolves around the d4-d5 central tension." },
  "d2d4 d7d5 c2c4": { name: "Queen's Gambit", eco: "D06", tip: "Not a true gambit — if Black takes, White wins it back easily." },
  "d2d4 d7d5 c2c4 e7e6": { name: "Queen's Gambit Declined", eco: "D30", tip: "Solid and classical. Black fortifies d5 with a pawn." },
  "d2d4 d7d5 c2c4 c7c6": { name: "Slav Defense", eco: "D10", tip: "Black defends d5 without blocking the c8 bishop. Very solid." },
  "d2d4 g8f6": { name: "Indian Defense", eco: "A45", tip: "Hypermodern. Black controls the center from a distance with pieces." },
  "d2d4 g8f6 c2c4 g7g6": { name: "King's Indian Defense", eco: "E60", tip: "Aggressive counterattack. Kasparov's favorite weapon!" },
  "d2d4 g8f6 c2c4 e7e6": { name: "Nimzo-Indian / QGD setup", eco: "E20", tip: "One of the most respected defenses. Black pins the knight immediately." },
  "d2d4 g8f6 c2c4 e7e6 b1c3 f8b4": { name: "Nimzo-Indian Defense", eco: "E20", tip: "Pins the Nc3, fighting for the center. A deep positional choice." },
  // ── Nf3 / c4 openings ──
  "g1f3": { name: "Réti Opening", eco: "A04", tip: "Hypermodern. White delays d4 and controls center with pieces first." },
  "c2c4": { name: "English Opening", eco: "A10", tip: "Flank control of d5. Often transposes to Queen's Gambit positions." },
  // ── Special ──
  "e2e4 e7e5 f2f4": { name: "King's Gambit", eco: "C30", tip: "Romantic opening! White sacrifices a pawn for rapid development and attack." },
  "e2e4 e7e5 f2f4 e5f4": { name: "King's Gambit Accepted", eco: "C33", tip: "Black takes the pawn! Now White must prove the attack is worth it." },
  "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4": { name: "King's Indian Defense: Classical", eco: "E91", tip: "White builds a strong center. Black will counterattack with ...e5 or ...c5." },
};

// Lookup opening from move history (UCI format)
export function identifyOpening(moves) {
  // Try longest match first
  for (let len = moves.length; len >= 1; len--) {
    const key = moves.slice(0, len).join(' ');
    if (OPENINGS[key]) return OPENINGS[key];
  }
  return null;
}

// Get move-by-move opening tip
export function getOpeningTip(moves) {
  const opening = identifyOpening(moves);
  if (!opening) return null;
  return opening;
}
