// server/index.js
// Main server: Express + Socket.IO + game orchestration

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import cors from 'cors';
import gameManager from './gameManager.js';
import { analyzeMove } from './aiCoach.js';
import { classifyMoveDelta } from './gameManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app    = express();
const server = createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingInterval: 25000,
  pingTimeout:  60000,
});

app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, '../client')));

// Serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, '../client/index.html'));
});

// ─── Socket.IO Event Handlers ─────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`[+] Client connected: ${socket.id}`);

  // ── Create a new game room ──
  socket.on('create-room', ({ mode = 'online' } = {}) => {
    const roomId = gameManager.createRoom(mode);
    const result = gameManager.joinRoom(roomId, socket.id);
    socket.join(roomId);
    socket.emit('room-created', { roomId, color: result.color, state: result.state });
    console.log(`[ROOM] Created: ${roomId}, mode: ${mode}`);
  });

  // ── Join existing room ──
  socket.on('join-room', ({ roomId }) => {
    const result = gameManager.joinRoom(roomId.toUpperCase(), socket.id);
    if (result.error) {
      socket.emit('error', { message: result.error });
      return;
    }
    socket.join(result.roomId);
    socket.emit('room-joined', { roomId: result.roomId, color: result.color, state: result.state });

    // Notify others in room
    socket.to(result.roomId).emit('player-joined', {
      color: result.color,
      state: result.state,
    });

    // If both players ready, start the game
    const room = gameManager.getRoom(result.roomId);
    if (room?.players.white && room?.players.black) {
      io.to(result.roomId).emit('game-start', { state: room.getState() });
      console.log(`[GAME] Started in room: ${result.roomId}`);
    }
  });

  // ── Make a move ──
  socket.on('make-move', async ({ roomId, from, to, promotion = 'q' }) => {
    const result = gameManager.makeMove(roomId, socket.id, { from, to, promotion });
    if (result.error) {
      socket.emit('move-error', { error: result.error });
      return;
    }

    const { move, state } = result;

    // Get previous and new evaluations for classification
    // (For server-side classification, we use a simplified heuristic;
    //  detailed Stockfish eval happens client-side)
    const classification = { label: 'Good', emoji: '👍', color: '#adff2f' };
    const moveNumber = Math.ceil(state.moveHistory.length / 2);
    const pieceCount = state.fen.split(' ')[0].replace(/\//g, '').replace(/[0-9]/g, '').length;

    // Run AI analysis asynchronously
    const analysisContext = {
      classification,
      move,
      fen: state.fen,
      moveNumber,
      pieceCount,
      prevScore: 0,
      newScore: 0,
      pieceMoved: move,
      isCapture: move.captured != null,
      isCheck: state.isCheck,
      isCastle: move.flags?.includes('k') || move.flags?.includes('q'),
      isPromotion: move.flags?.includes('p'),
    };

    const coaching = await analyzeMove(analysisContext);

    // Broadcast the validated move to all players in the room
    io.to(roomId).emit('move-made', {
      move,
      state,
      coaching,
    });

    // Check game over
    if (state.isGameOver) {
      let result = 'Draw';
      if (state.isCheckmate) {
        result = state.turn === 'w' ? 'Black wins by checkmate!' : 'White wins by checkmate!';
      } else if (state.isStalemate) result = 'Draw by stalemate!';
      else if (state.isDraw) result = 'Draw!';

      io.to(roomId).emit('game-over', { result, state });
      console.log(`[GAME] Over in room ${roomId}: ${result}`);
    }
  });

  // ── Request a hint ──
  socket.on('request-hint', ({ roomId }) => {
    // Hint is handled client-side via Stockfish WASM
    // Server just logs the request
    const room = gameManager.getRoom(roomId);
    if (room) {
      socket.emit('hint-acknowledged', { fen: room.chess.fen() });
    }
  });

  // ── Chat message ──
  socket.on('chat-message', ({ roomId, message }) => {
    const room = gameManager.getRoom(roomId);
    if (!room) return;
    const color = room.getPlayerColor(socket.id);
    io.to(roomId).emit('chat-message', {
      from: color,
      message: message.slice(0, 200), // sanitize length
      timestamp: Date.now(),
    });
  });

  // ── Resign ──
  socket.on('resign', ({ roomId }) => {
    const room = gameManager.getRoom(roomId);
    if (!room) return;
    const color = room.getPlayerColor(socket.id);
    io.to(roomId).emit('game-over', {
      result: `${color === 'white' ? 'White' : 'Black'} resigned. ${color === 'white' ? 'Black' : 'White'} wins!`,
      state: room.getState(),
    });
  });

  // ── Draw offer ──
  socket.on('offer-draw', ({ roomId }) => {
    socket.to(roomId).emit('draw-offered');
  });

  socket.on('accept-draw', ({ roomId }) => {
    const room = gameManager.getRoom(roomId);
    if (!room) return;
    io.to(roomId).emit('game-over', { result: 'Draw by agreement!', state: room.getState() });
  });

  socket.on('decline-draw', ({ roomId }) => {
    socket.to(roomId).emit('draw-declined');
  });

  // ── Disconnect ──
  socket.on('disconnect', () => {
    console.log(`[-] Client disconnected: ${socket.id}`);
    const info = gameManager.disconnect(socket.id);
    if (info) {
      socket.to(info.roomId).emit('player-disconnected', {
        color: info.color,
        message: `${info.color} player disconnected. Waiting for reconnection...`,
      });
    }
  });
});

// ─── Health Check ─────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', activeGames: gameManager.games.size, timestamp: Date.now() });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const room = gameManager.getRoom(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ error: 'Room not found' });
  res.json({ exists: true, status: room.status, mode: room.mode });
});

// ─── Start Server ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🎯 ChessMind Server running at http://localhost:${PORT}`);
  console.log(`   Press Ctrl+C to stop\n`);
});
