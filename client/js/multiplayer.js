// client/js/multiplayer.js
// Socket.IO client — room management and real-time sync

let socket = null;
let currentRoomId = null;
let myColor = null;

const callbacks = {
  onRoomCreated:      null,
  onRoomJoined:       null,
  onPlayerJoined:     null,
  onGameStart:        null,
  onMoveMade:         null,
  onMoveError:        null,
  onPlayerDisconnect: null,
  onGameOver:         null,
  onDrawOffered:      null,
  onDrawDeclined:     null,
  onChatMessage:      null,
  onError:            null,
};

export function initMultiplayer(cbs = {}) {
  Object.assign(callbacks, cbs);

  socket = io(window.location.origin, {
    reconnectionAttempts: 10,
    reconnectionDelay:    1000,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect', () => {
    console.log('[Socket] Connected:', socket.id);
    showToast('Connected to server', 'success');
  });

  socket.on('disconnect', () => {
    console.log('[Socket] Disconnected');
    showToast('Connection lost. Reconnecting...', 'error');
  });

  socket.on('reconnect', () => {
    showToast('Reconnected!', 'success');
    // Rejoin room if we were in one
    if (currentRoomId) socket.emit('join-room', { roomId: currentRoomId });
  });

  socket.on('room-created',         (data) => { currentRoomId = data.roomId; myColor = data.color; callbacks.onRoomCreated?.(data); });
  socket.on('room-joined',          (data) => { currentRoomId = data.roomId; myColor = data.color; callbacks.onRoomJoined?.(data); });
  socket.on('player-joined',        (data) => callbacks.onPlayerJoined?.(data));
  socket.on('game-start',           (data) => callbacks.onGameStart?.(data));
  socket.on('move-made',            (data) => callbacks.onMoveMade?.(data));
  socket.on('move-error',           (data) => callbacks.onMoveError?.(data));
  socket.on('player-disconnected',  (data) => { showToast(data.message, 'info'); callbacks.onPlayerDisconnect?.(data); });
  socket.on('game-over',            (data) => callbacks.onGameOver?.(data));
  socket.on('draw-offered',         ()     => callbacks.onDrawOffered?.());
  socket.on('draw-declined',        ()     => { showToast('Draw declined', 'info'); callbacks.onDrawDeclined?.(); });
  socket.on('chat-message',         (data) => callbacks.onChatMessage?.(data));
  socket.on('error',                (data) => { showToast(data.message, 'error'); callbacks.onError?.(data); });

  return socket;
}

export function createRoom(mode = 'online') {
  socket?.emit('create-room', { mode });
}

export function joinRoom(roomId) {
  socket?.emit('join-room', { roomId });
}

export function sendMove(from, to, promotion = 'q') {
  socket?.emit('make-move', { roomId: currentRoomId, from, to, promotion });
}

export function sendResign() {
  socket?.emit('resign', { roomId: currentRoomId });
}

export function sendDrawOffer() {
  socket?.emit('offer-draw', { roomId: currentRoomId });
}

export function acceptDraw() {
  socket?.emit('accept-draw', { roomId: currentRoomId });
}

export function declineDraw() {
  socket?.emit('decline-draw', { roomId: currentRoomId });
}

export function sendChat(message) {
  socket?.emit('chat-message', { roomId: currentRoomId, message });
}

export function getMyColor() { return myColor; }
export function getRoomId()  { return currentRoomId; }

// ── Toast utility (shared) ─────────────────────────────────────────────────

export function showToast(message, type = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}
