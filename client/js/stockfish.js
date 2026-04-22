// client/js/stockfish.js
// Stockfish WASM Web Worker wrapper — UCI protocol interface

let worker = null;
let engineReady = false;

// Serial queue: only one analyzePosition runs at a time
let analysisQueue = Promise.resolve();

// ── Initialize Stockfish ──
export function initStockfish() {
  return new Promise((resolve, reject) => {
    try {
      worker = new Worker('js/stockfish.engine.js');

      const initHandler = (e) => {
        const msg = typeof e.data === 'string' ? e.data : (e.data?.data ?? String(e.data));
        console.log('[Stockfish] <<', msg);
        if (msg === 'uciok') {
          worker.postMessage('isready');
        }
        if (msg === 'readyok') {
          engineReady = true;
          console.log('[Stockfish] Engine ready');
          worker.onmessage = null; // clear init handler
          resolve(true);
        }
      };

      worker.onmessage = initHandler;
      worker.onerror = (e) => console.warn('Stockfish worker error:', e);
      worker.postMessage('uci');

    } catch (err) {
      console.error('Failed to init Stockfish:', err);
      reject(err);
    }
  });
}

// ── Run one analysis job exclusively ──
function runAnalysis(fen, depth) {
  return new Promise((resolve) => {
    if (!worker || !engineReady) {
      resolve({ bestMove: null, score: 0, pv: [] });
      return;
    }

    let bestMove = null;
    let score = 0;
    let pv = [];
    let resolved = false;

    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        worker.onmessage = null;
        worker.postMessage('stop');
        console.warn('[Stockfish] Timeout — resolving with best so far:', bestMove);
        resolve({ bestMove, score, pv });
      }
    }, 8000);

    worker.onmessage = (e) => {
      const msg = typeof e.data === 'string' ? e.data : (e.data?.data ?? String(e.data));
      console.log('[Stockfish] <<', msg);

      const scoreMatch = msg.match(/score cp (-?\d+)/);
      if (scoreMatch) score = parseInt(scoreMatch[1]);

      const mateMatch = msg.match(/score mate (-?\d+)/);
      if (mateMatch) score = parseInt(mateMatch[1]) > 0 ? 9999 : -9999;

      const pvMatch = msg.match(/ pv (.+)/);
      if (pvMatch) pv = pvMatch[1].trim().split(' ');

      if (msg.startsWith('bestmove') && !resolved) {
        resolved = true;
        clearTimeout(timeout);
        worker.onmessage = null;
        const parts = msg.split(' ');
        bestMove = parts[1] !== '(none)' ? parts[1] : null;
        resolve({ bestMove, score, pv });
      }
    };

    worker.postMessage('position fen ' + fen);
    worker.postMessage('go depth ' + depth);
  });
}

// ── Public API ──

export function analyzePosition(fen, depth = 15) {
  // Chain onto the queue — serializes all calls
  analysisQueue = analysisQueue.then(() => runAnalysis(fen, depth));
  return analysisQueue;
}

export function getBestMove(fen, depth = 12) {
  return analyzePosition(fen, depth);
}

export function stopAnalysis() {
  if (worker && engineReady) worker.postMessage('stop');
}

export function setStrength(depth) {
  if (worker && engineReady) {
    worker.postMessage('setoption name Skill Level value ' + Math.min(20, Math.round(depth * 1.1)));
  }
}

export function classifyMove(prevScore, newScore, playerColor) {
  const mult = playerColor === 'w' ? 1 : -1;
  const before = prevScore * mult;
  const after  = newScore  * mult;
  const delta  = before - after;

  if (delta <= -50)  return { label: 'Brilliant', emoji: '✨', color: '#00cfff',  bg: 'rgba(0,207,255,0.12)' };
  if (delta <= 0)    return { label: 'Best',      emoji: '⭐', color: '#00d2ff',  bg: 'rgba(0,210,255,0.12)' };
  if (delta <= 49)   return { label: 'Excellent', emoji: '✅', color: '#7cfc00',  bg: 'rgba(124,252,0,0.1)'  };
  if (delta <= 99)   return { label: 'Good',      emoji: '👍', color: '#adff2f',  bg: 'rgba(173,255,47,0.1)' };
  if (delta <= 299)  return { label: 'Inaccuracy',emoji: '⚠️', color: '#ffd700',  bg: 'rgba(255,215,0,0.1)'  };
  if (delta <= 499)  return { label: 'Mistake',   emoji: '❌', color: '#ff8c00',  bg: 'rgba(255,140,0,0.1)'  };
  return               { label: 'Blunder',   emoji: '🤦', color: '#ff3333',  bg: 'rgba(255,51,51,0.12)' };
}

export function isEngineReady() { return engineReady; }
