// server/gameManager.js
// Manages all active game sessions, state, and server-side move validation
import { Chess } from 'chess.js';
import { v4 as uuidv4 } from 'uuid';

const MOVE_CLASSIFICATION = [
  { label: 'Brilliant', emoji: '✨', color: '#00cfff', minDelta: null, maxDelta: null }, // special case
  { label: 'Best',      emoji: '⭐', color: '#00ff87', minDelta: 0,    maxDelta: 0   },
  { label: 'Excellent', emoji: '✅', color: '#7cfc00', minDelta: 1,    maxDelta: 49  },
  { label: 'Good',      emoji: '👍', color: '#adff2f', minDelta: 50,   maxDelta: 99  },
  { label: 'Inaccuracy',emoji: '⚠️', color: '#ffd700', minDelta: 100,  maxDelta: 299 },
  { label: 'Mistake',   emoji: '❌', color: '#ff8c00', minDelta: 300,  maxDelta: 499 },
  { label: 'Blunder',   emoji: '🤦', color: '#ff3333', minDelta: 500,  maxDelta: Infinity },
];

export function classifyMoveDelta(prevScore, newScore, playerColor) {
  // From the perspective of the player who just moved
  // Positive prevScore means player was winning, negative means losing
  const playerMultiplier = playerColor === 'w' ? 1 : -1;
  const adjustedPrev = prevScore * playerMultiplier;
  const adjustedNew  = newScore  * playerMultiplier;
  const delta = adjustedPrev - adjustedNew; // how much worse the position got

  if (delta <= 0) return MOVE_CLASSIFICATION[1]; // Best or better
  for (let i = 2; i < MOVE_CLASSIFICATION.length; i++) {
    const cls = MOVE_CLASSIFICATION[i];
    if (delta >= cls.minDelta && delta <= cls.maxDelta) return cls;
  }
  return MOVE_CLASSIFICATION[MOVE_CLASSIFICATION.length - 1]; // Blunder
}

class GameState {
  constructor(mode = 'local') {
    this.chess = new Chess();
    this.mode = mode; // 'local' | 'online' | 'computer'
    this.players = { white: null, black: null };
    this.spectators = [];
    this.moveHistory = [];
    this.clocks = { white: 600, black: 600 }; // 10 min in seconds
    this.clockInterval = null;
    this.lastMoveTime = null;
    this.status = 'waiting'; // waiting | playing | finished
    this.result = null;
    this.createdAt = Date.now();
  }

  assignPlayer(socketId) {
    if (!this.players.white) {
      this.players.white = socketId;
      return 'white';
    } else if (!this.players.black) {
      this.players.black = socketId;
      this.status = 'playing';
      this.lastMoveTime = Date.now();
      return 'black';
    }
    this.spectators.push(socketId);
    return 'spectator';
  }

  removePlayer(socketId) {
    if (this.players.white === socketId) { this.players.white = null; return 'white'; }
    if (this.players.black === socketId) { this.players.black = null; return 'black'; }
    this.spectators = this.spectators.filter(id => id !== socketId);
    return 'spectator';
  }

  getPlayerColor(socketId) {
    if (this.players.white === socketId) return 'white';
    if (this.players.black === socketId) return 'black';
    return 'spectator';
  }

  isPlayerTurn(socketId) {
    const turn = this.chess.turn(); // 'w' or 'b'
    if (turn === 'w' && this.players.white === socketId) return true;
    if (turn === 'b' && this.players.black === socketId) return true;
    // Local mode: allow either player
    if (this.mode === 'local') return true;
    return false;
  }

  applyMove(moveData) {
    try {
      const move = this.chess.move(moveData);
      if (!move) return null;
      this.moveHistory.push({
        move,
        fen: this.chess.fen(),
        timestamp: Date.now(),
        seqNum: this.moveHistory.length,
      });
      return move;
    } catch (e) {
      return null;
    }
  }

  getState() {
    return {
      fen: this.chess.fen(),
      turn: this.chess.turn(),
      isCheck: this.chess.isCheck(),
      isCheckmate: this.chess.isCheckmate(),
      isStalemate: this.chess.isStalemate(),
      isDraw: this.chess.isDraw(),
      isGameOver: this.chess.isGameOver(),
      moveHistory: this.moveHistory,
      players: this.players,
      clocks: this.clocks,
      status: this.status,
      mode: this.mode,
    };
  }
}

class GameManager {
  constructor() {
    this.games = new Map(); // roomId -> GameState
    this.playerRooms = new Map(); // socketId -> roomId
  }

  createRoom(mode = 'online') {
    const roomId = uuidv4().slice(0, 8).toUpperCase();
    this.games.set(roomId, new GameState(mode));
    return roomId;
  }

  joinRoom(roomId, socketId) {
    const game = this.games.get(roomId);
    if (!game) return { error: 'Room not found' };
    const color = game.assignPlayer(socketId);
    this.playerRooms.set(socketId, roomId);
    return { color, state: game.getState(), roomId };
  }

  makeMove(roomId, socketId, moveData) {
    const game = this.games.get(roomId);
    if (!game) return { error: 'Room not found' };
    if (game.status !== 'playing' && game.mode !== 'local') return { error: 'Game not started' };
    if (!game.isPlayerTurn(socketId)) return { error: 'Not your turn' };
    const move = game.applyMove(moveData);
    if (!move) return { error: 'Invalid move' };
    return { move, state: game.getState() };
  }

  disconnect(socketId) {
    const roomId = this.playerRooms.get(socketId);
    if (!roomId) return null;
    const game = this.games.get(roomId);
    if (!game) return null;
    const color = game.removePlayer(socketId);
    this.playerRooms.delete(socketId);
    // Clean up empty rooms after 5 minutes
    if (!game.players.white && !game.players.black) {
      setTimeout(() => this.games.delete(roomId), 5 * 60 * 1000);
    }
    return { roomId, color };
  }

  getRoom(roomId) {
    return this.games.get(roomId);
  }

  getRoomId(socketId) {
    return this.playerRooms.get(socketId);
  }
}

export default new GameManager();
export { MOVE_CLASSIFICATION };
