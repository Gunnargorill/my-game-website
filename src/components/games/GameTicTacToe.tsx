import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

type CellVal = 'X' | 'O' | null;
type OpponentMode = 'bot-hard' | 'bot-casual' | 'local';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: CellVal[]): { winner: CellVal; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: null };
}

function minimax(board: CellVal[], depth: number, isMax: boolean): number {
  const { winner } = checkWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (board.every(Boolean)) return 0;

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < 9; i += 1) {
      if (!board[i]) {
        board[i] = 'O';
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i += 1) {
      if (!board[i]) {
        board[i] = 'X';
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = null;
      }
    }
    return best;
  }
}

function chooseBotMove(board: CellVal[], mode: OpponentMode): number {
  const open = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (open.length === 0) return -1;

  if (mode === 'bot-casual' && Math.random() < 0.45) {
    return open[Math.floor(Math.random() * open.length)];
  }

  let bestScore = -Infinity;
  let bestMove = open[0];
  for (const idx of open) {
    board[idx] = 'O';
    const score = minimax(board, 0, false);
    board[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

export function GameTicTacToe({ bestScore, onScoreUpdate }: GameProps) {
  const [board, setBoard] = useState<CellVal[]>(Array(9).fill(null));
  const [mode, setMode] = useState<OpponentMode>('bot-hard');
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [botThinking, setBotThinking] = useState(false);

  const { winner, line } = checkWinner(board);
  const isDraw = !winner && board.every(Boolean);

  const resetRound = useCallback(() => {
    setBoard(Array(9).fill(null));
    setTurn('X');
    setBotThinking(false);
  }, []);

  useEffect(() => {
    if (mode === 'local' || turn !== 'O' || winner || isDraw) return;
    setBotThinking(true);
    const timer = window.setTimeout(() => {
      const copy = [...board];
      const move = chooseBotMove(copy, mode);
      if (move !== -1) {
        copy[move] = 'O';
        setBoard(copy);
        const result = checkWinner(copy);
        if (result.winner) soundFx.gameOver();
        else soundFx.move();
        setTurn('X');
      }
      setBotThinking(false);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [board, isDraw, mode, turn, winner]);

  const handleCellClick = (idx: number) => {
    if (board[idx] || winner || isDraw || botThinking) return;
    if (mode !== 'local' && turn !== 'X') return;

    const next = [...board];
    next[idx] = turn;
    setBoard(next);

    const res = checkWinner(next);
    if (res.winner) {
      soundFx.win();
      if (res.winner === 'X') {
        onScoreUpdate(bestScore + 1);
      }
    } else if (next.every(Boolean)) {
      soundFx.hit();
    } else {
      soundFx.move();
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-sm mx-auto">
      <div className="w-full flex items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-400">Player X Wins</div>
          <div className="text-xl font-mono font-semibold text-blue-400 tabular-nums">{bestScore}</div>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Opponent mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as OpponentMode);
              resetRound();
            }}
            className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="bot-hard">Bot (Optimal)</option>
            <option value="bot-casual">Bot (Casual)</option>
            <option value="local">2-Player Local</option>
          </select>
          <button
            type="button"
            onClick={resetRound}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 w-full aspect-square bg-[#080C14] border border-slate-800 p-3 rounded-xl">
        {board.map((cell, i) => {
          const isWinningCell = line?.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => handleCellClick(i)}
              className={`rounded-lg border text-4xl font-display font-bold flex items-center justify-center transition-colors ${
                isWinningCell
                  ? 'bg-blue-600/20 border-blue-500 text-white'
                  : 'bg-[#121824] border-slate-800 hover:bg-slate-800/80'
              } ${cell === 'X' ? 'text-blue-400' : 'text-slate-100'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <div className="text-sm font-medium text-slate-300">
        {winner
          ? `${winner === 'X' ? 'Player X' : mode === 'local' ? 'Player O' : 'Bot (O)'} wins this round`
          : isDraw
          ? 'Round ended in a draw'
          : botThinking
          ? 'Bot is calculating move...'
          : `${turn === 'X' ? 'Player X' : mode === 'local' ? 'Player O' : 'Bot'} turn`}
      </div>
    </div>
  );
}
