
import { Chess } from
  "https://esm.sh/chess.js@1.4.0";

const game = new Chess();

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const substatusEl = document.getElementById("substatus");
const hintEl = document.getElementById("hint");
const difficultyEl = document.getElementById("difficulty");
const colorEl = document.getElementById("color");

const symbols = {
  wk: "♔", wq: "♕", wr: "♖",
  wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜",
  bb: "♝", bn: "♞", bp: "♟"
};

let selected = null;
let legalTargets = [];
let humanColor = "w";
let thinking = false;
let history = [];

function savePosition() {
  history.push(game.fen());
}

function render() {
  boardEl.innerHTML = "";

  const rows = humanColor === "w"
    ? [8,7,6,5,4,3,2,1]
    : [1,2,3,4,5,6,7,8];

  const cols = humanColor === "w"
    ? ["a","b","c","d","e","f","g","h"]
    : ["h","g","f","e","d","c","b","a"];

  for (const rank of rows) {
    for (let i = 0; i < 8; i++) {
      const file = cols[i];
      const square = file + rank;
      const piece = game.get(square);

      const button = document.createElement("button");
      button.className = "square " +
        ((i + rank) % 2 ? "dark" : "light");

      button.setAttribute("aria-label", square);

      if (square === selected) {
        button.classList.add("selected");
      }

      if (legalTargets.includes(square)) {
        button.classList.add("target");
      }

      if (piece) {
        const span = document.createElement("span");
        span.textContent = symbols[piece.color + piece.type];
        span.className = piece.color === "w"
          ? "piece-white" : "piece-black";
        button.appendChild(span);
      }

      button.addEventListener("click", () => onSquare(square));
      boardEl.appendChild(button);
    }
  }

  updateStatus();
}

function updateStatus() {
  if (game.isCheckmate()) {
    statusEl.textContent = "¡Jaque mate!";
    substatusEl.textContent =
      game.turn() === "w" ? "Ganan las negras" : "Ganan las blancas";
  } else if (game.isDraw()) {
    statusEl.textContent = "Partida empatada";
    substatusEl.textContent = "La partida ha terminado";
  } else {
    statusEl.textContent = game.isCheck()
      ? "¡Jaque!" : "Partida en curso";

    substatusEl.textContent =
      "Turno de " +
      (game.turn() === "w" ? "blancas" : "negras");
  }

  if (thinking) {
    hintEl.textContent = "El ordenador está pensando...";
  } else if (game.isGameOver()) {
    hintEl.textContent = "Puedes iniciar una nueva partida.";
  } else {
    hintEl.textContent =
      "Toca una pieza y después su casilla de destino.";
  }
}

function onSquare(square) {
  if (thinking || game.isGameOver() ||
      game.turn() !== humanColor) return;

  if (selected && legalTargets.includes(square)) {
    savePosition();

    game.move({
      from: selected,
      to: square,
      promotion: "q"
    });

    selected = null;
    legalTargets = [];
    render();

    if (!game.isGameOver()) {
      setTimeout(computerMove, 250);
    }
    return;
  }

  const piece = game.get(square);

  if (piece && piece.color === humanColor) {
    selected = square;
    legalTargets = game.moves({
      square,
      verbose: true
    }).map(move => move.to);
  } else {
    selected = null;
    legalTargets = [];
  }

  render();
}

const values = {
  p: 100, n: 320, b: 330,
  r: 500, q: 900, k: 20000
};

function evaluate(color) {
  let score = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue;

      const value = values[piece.type];
      score += piece.color === color ? value : -value;
    }
  }

  return score;
}

function minimax(depth, aiColor, alpha, beta) {
  if (game.isGameOver() || depth === 0) {
    return evaluate(aiColor);
  }

  const moves = game.moves({ verbose: true });
  const maximizing = game.turn() === aiColor;

  let best = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    game.move(move);
    const score = minimax(depth - 1, aiColor, alpha, beta);
    game.undo();

    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }

    if (beta <= alpha) break;
  }

  return best;
}

function computerMove() {
  if (game.isGameOver()) return;

  thinking = true;
  render();

  setTimeout(() => {
    const moves = game.moves({ verbose: true });

    if (!moves.length) {
      thinking = false;
      render();
      return;
    }

    const level = Number(difficultyEl.value);
    const aiColor = game.turn();
    let chosen;

    if (level === 1) {
      chosen = moves[
        Math.floor(Math.random() * moves.length)
      ];
    } else if (level === 2) {
      let best = -Infinity;

      for (const move of moves) {
        game.move(move);
        const score = evaluate(aiColor);
        game.undo();

        if (score > best) {
          best = score;
          chosen = move;
        }
      }
    } else {
      let best = -Infinity;

      for (const move of moves) {
        game.move(move);
        const score = minimax(
          2, aiColor, -Infinity, Infinity
        );
        game.undo();

        if (score > best) {
          best = score;
          chosen = move;
        }
      }
    }

    if (chosen) {
      savePosition();
      game.move(chosen);
    }

    thinking = false;
    render();
  }, 100);
}

function newGame() {
  game.reset();
  selected = null;
  legalTargets = [];
  thinking = false;
  history = [];
  humanColor = colorEl.value;
  render();

  if (humanColor === "b") {
    setTimeout(computerMove, 300);
  }
}

document.getElementById("restart")
  .addEventListener("click", newGame);

document.getElementById("undo")
  .addEventListener("click", () => {
    if (thinking || history.length === 0) return;

    game.load(history.pop());

    if (history.length > 0 &&
        game.turn() !== humanColor) {
      game.load(history.pop());
    }

    selected = null;
    legalTargets = [];
    render();
  });

colorEl.addEventListener("change", newGame);

render();
