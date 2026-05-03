# ♟ ChessMind — Intelligent Chess Platform

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Status](https://img.shields.io/badge/status-active-success)

ChessMind is a full-stack, AI-powered chess platform built with Node.js, Socket.IO, and the Stockfish chess engine. It offers real-time move analysis, an AI coaching system, and multiplayer support — all within a premium dark-themed glassmorphism interface.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Game Modes](#game-modes)
- [AI Coach](#ai-coach)
- [Configuration](#configuration)
- [License](#license)

---

## Features

- **vs Computer** — Play against the Stockfish engine with adjustable difficulty (Beginner to Master)
- **Local 2-Player** — Pass-and-play on a single device with AI coaching for both players
- **Online Multiplayer** — Create or join a room via a shareable code for real-time play
- **Real-time AI Coaching** — Move classification (Brilliant, Best, Good, Inaccuracy, Mistake, Blunder) with explanations
- **Opening Theory** — Automatic opening identification with ECO codes and tactical tips
- **Evaluation Bar** — Live Stockfish position evaluation displayed alongside the board
- **Working Chess Clock** — 10-minute countdown per player with automatic game-over on timeout
- **Move History** — Full algebraic notation move list in the coach panel
- **Hint System** — Request the best move from Stockfish at any point
- **Pawn Promotion Dialog** — Visual piece selector on pawn promotion
- **Premium UI** — Dark cyberpunk neon glassmorphism design with smooth animations

---

## Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Frontend   | HTML5, Vanilla CSS, ES Modules      |
| Backend    | Node.js, Express.js                 |
| Real-time  | Socket.IO (WebSockets)              |
| Chess Engine | Stockfish 16 (WASM Web Worker)   |
| Chess Logic | chess.js                           |
| Fonts      | Google Fonts — Inter, JetBrains Mono|

---

## Project Structure

```
chess/
├── client/
│   ├── css/
│   │   └── style.css          # Full design system & component styles
│   ├── js/
│   │   ├── app.js             # Top-level orchestrator
│   │   ├── board.js           # Board renderer (CSS Grid + Drag & Drop)
│   │   ├── stockfish.js       # Stockfish WASM wrapper (serial queue)
│   │   ├── coach.js           # AI coaching feed & knowledge drops
│   │   ├── multiplayer.js     # Socket.IO client handlers
│   │   ├── openings.js        # ECO opening database
│   │   ├── chess.js           # chess.js library (move validation)
│   │   └── stockfish.engine.js # Stockfish WASM binary
│   └── index.html             # Single-page application entry point
├── server/
│   ├── index.js               # Express + Socket.IO server
│   └── aiCoach.js             # Server-side coaching logic
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- npm

### Installation

```bash
# Clone the repository
git clone https://github.com/ashhabakhtar/chess_master.git
cd chess_master

# Install dependencies
npm install
```

### Running the Development Server

```bash
npm run dev
```

The server will start at **http://localhost:3000**

### Running in Production

```bash
npm start
```

---

## Game Modes

### vs Computer
Select difficulty on the menu screen, then click **Start Game**. Stockfish will reply after every move. Adjustable engine depth:

| Difficulty   | Engine Depth |
|--------------|-------------|
| Beginner     | 3           |
| Intermediate | 8           |
| Advanced     | 12          |
| Master       | 18          |

### Local 2-Player
Two players share one device. The AI Coach analyzes both sides' moves in real time.

### Online Multiplayer
1. Click **Online Multiplayer** → **Create Room** to generate an 8-character room code.
2. Share the code with your opponent.
3. Your opponent enters the code under **Join Room**.
4. The game begins automatically when both players are connected.

---

## AI Coach

After every move, the AI Coach provides:

- **Move Classification** — color-coded badge (Brilliant ✨ / Best ⭐ / Excellent ✅ / Good 👍 / Inaccuracy ⚠️ / Mistake ❌ / Blunder 🤦)
- **Explanation** — contextual reasoning about why the move was or wasn't optimal
- **Evaluation Delta** — centipawn change shown alongside each move card
- **Opening Theory** — identified opening name + ECO code in the display bar
- **Knowledge Drops** — tactical pattern tips, endgame principles, and strategic concepts delivered periodically during the game

---

## Configuration

The engine depth can be changed in `client/js/app.js`:

```js
let engineDepth = 8; // lower = faster replies, higher = stronger play
```

Clock duration (default 10 minutes) can be changed in `client/js/app.js`:

```js
let whiteTime = 600; // seconds
let blackTime = 600; // seconds
```

---

## License

This project is licensed under the [MIT License.](LICENSE).

---

> Built with ♟ by [Ashhab Akhtar](https://github.com/ashhabakhtar)
