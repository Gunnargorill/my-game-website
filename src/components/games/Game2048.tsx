import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

type Board = number[][];

const TILE_COLORS: Record<number, string> = {
  0: 'bg-[#0F172A] text-transparent border-[#1E293B]',
  2: 'bg-slate-800 text-slate-100 border-slate-700',
  4: 'bg-slate-700 text-slate-50 border-slate-600',
  8: 'bg-blue-900/80 text-blue-100 border-blue-700',
  16: 'bg-blue-700 text-white border-blue-500',
  32: 'bg-indigo-600 text-white border-indigo-400',
  64: 'bg-sky-600 text-white border-sky-400',
  128: 'bg-amber-600 text-white border-amber-400',
  256: 'bg-amber-500 text-slate-950 border-amber-300',
  512: 'bg-emerald-600 text-white border-emerald-400',
  1024: 'bg-emerald-500 text-slate-950 border-emerald-300',
  2048: 'bg-yellow-400 text-slate-950 border-yellow-200',
};

function createEmptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const copy = board.map((row) => [...row]);
  copy[r][c] = Math.random() < 0.9 ? 2 : 4;
  return copy;
}

function slideRowLeft(row: number[]): { nextRow: number[]; gained: number } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i += 1;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { nextRow: merged, gained };
}

function rotateClockwise(board: Board): Board {
  const next = createEmptyBoard();
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      next[c][3 - r] = board[r][c];
    }
  }
  return next;
}

function boardsEqual(a: Board, b: Board): boolean {
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

function canMove(board: Board): boolean {
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      if (board[r][c] === 0) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
    }
  }
  return false;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(createEmptyBoard()));
}

export function Game2048({ bestScore, onScoreUpdate }: GameProps) {
  const [board, setBoard] = useState<Board>(() => initBoard());
  const [score, setScore] = useState(0);
  const [prevState, setPrevState] = useState<{ board: Board; score: number } | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [won2048, setWon2048] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const resetGame = useCallback(() => {
    setBoard(initBoard());
    setScore(0);
    setPrevState(null);
    setGameOver(false);
    setWon2048(false);
  }, []);

  const performMove = useCallback(
    (direction: 'left' | 'right' | 'up' | 'down') => {
      if (gameOver) return;
      const rotations =
        direction === 'left' ? 0 : direction === 'down' ? 1 : direction === 'right' ? 2 : 3;

      let rotated = board.map((r) => [...r]);
      for (let i = 0; i < rotations; i += 1) rotated = rotateClockwise(rotated);

      let gainedTotal = 0;
      const slid = rotated.map((row) => {
        const { nextRow, gained } = slideRowLeft(row);
        gainedTotal += gained;
        return nextRow;
      });

      let restored = slid;
      for (let i = 0; i < (4 - rotations) % 4; i += 1) {
        restored = rotateClockwise(restored);
      }

      if (boardsEqual(board, restored)) return;

      const withNewTile = addRandomTile(restored);
      const nextScore = score + gainedTotal;
      setPrevState({ board, score });
      setBoard(withNewTile);
      setScore(nextScore);
      onScoreUpdate(nextScore);

      if (gainedTotal > 0) soundFx.score();
      else soundFx.move();

      if (!won2048 && withNewTile.some((row) => row.some((v) => v >= 2048))) {
        setWon2048(true);
        soundFx.win();
      }

      if (!canMove(withNewTile)) {
        setGameOver(true);
        soundFx.gameOver();
      }
    },
    [board, gameOver, onScoreUpdate, score, won2048]
  );

  const handleUndo = () => {
    if (!prevState) return;
    setBoard(prevState.board);
    setScore(prevState.score);
    setPrevState(null);
    setGameOver(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') performMove('left');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') performMove('right');
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') performMove('up');
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') performMove('down');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performMove]);

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Score</div>
            <div className="text-xl font-mono font-semibold text-slate-100 tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best</div>
            <div className="text-xl font-mono font-semibold text-blue-400 tabular-nums">
              {Math.max(bestScore, score)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!prevState}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Game
          </button>
        </div>
      </div>

      <div
        className="relative w-full aspect-square bg-[#080C14] border border-slate-800 rounded-xl p-3 grid grid-cols-4 gap-2.5 select-none touch-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStart.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStart.current.x;
          const dy = t.clientY - touchStart.current.y;
          touchStart.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) performMove(dx > 0 ? 'right' : 'left');
          else performMove(dy > 0 ? 'down' : 'up');
        }}
      >
        {board.flatMap((row, r) =>
          row.map((value, c) => {
            const colorClass =
              TILE_COLORS[value] || 'bg-yellow-300 text-slate-950 border-yellow-100';
            const sizeClass =
              value >= 1024 ? 'text-xl' : value >= 128 ? 'text-2xl' : 'text-3xl';
            return (
              <div
                key={`${r}-${c}`}
                className={`flex items-center justify-center rounded-lg border font-mono font-bold tabular-nums transition-colors duration-100 ${colorClass} ${sizeClass}`}
              >
                {value > 0 ? value : ''}
              </div>
            );
          })
        )}

        {gameOver && (
          <div className="absolute inset-0 rounded-xl bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-xl font-semibold text-white">No Moves Remaining</h3>
            <p className="text-sm text-slate-300">Final Score: {score}</p>
            <button
              type="button"
              onClick={resetGame}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      {won2048 && !gameOver && (
        <p className="text-xs text-emerald-400 font-medium">
          2048 reached — keep sliding for an even higher score.
        </p>
      )}
    </div>
  );
}
