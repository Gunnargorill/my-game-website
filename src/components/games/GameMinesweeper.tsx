import { useCallback, useEffect, useState } from 'react';
import { Flag, RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

interface Cell {
  isMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

type DifficultyKey = 'easy' | 'medium';

const DIFFICULTIES: Record<DifficultyKey, { rows: number; cols: number; mines: number; label: string }> = {
  easy: { rows: 9, cols: 9, mines: 10, label: '9×9 (10 Mines)' },
  medium: { rows: 12, cols: 12, mines: 24, label: '12×12 (24 Mines)' },
};

const NUM_COLORS: Record<number, string> = {
  1: 'text-blue-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-indigo-300',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-slate-200',
  8: 'text-slate-400',
};

function createEmptyGrid(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      isMine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function populateMines(grid: Cell[][], mines: number, safeR: number, safeC: number): Cell[][] {
  const rows = grid.length;
  const cols = grid[0].length;
  const copy = grid.map((r) => r.map((c) => ({ ...c })));
  let placed = 0;

  while (placed < mines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (copy[r][c].isMine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    copy[r][c].isMine = true;
    placed += 1;
  }

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (copy[r][c].isMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && copy[nr][nc].isMine) {
            count += 1;
          }
        }
      }
      copy[r][c].adjacent = count;
    }
  }
  return copy;
}

export function GameMinesweeper({ bestScore, onScoreUpdate }: GameProps) {
  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const cfg = DIFFICULTIES[difficulty];
  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid(cfg.rows, cfg.cols));
  const [initialized, setInitialized] = useState(false);
  const [status, setStatus] = useState<'PLAYING' | 'WON' | 'LOST'>('PLAYING');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [flagMode, setFlagMode] = useState(false);

  const resetBoard = useCallback((diff: DifficultyKey) => {
    const nextCfg = DIFFICULTIES[diff];
    setGrid(createEmptyGrid(nextCfg.rows, nextCfg.cols));
    setInitialized(false);
    setStatus('PLAYING');
    setElapsedSec(0);
  }, []);

  useEffect(() => {
    if (!initialized || status !== 'PLAYING') return;
    const id = window.setInterval(() => setElapsedSec((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [initialized, status]);

  const revealCell = (r: number, c: number) => {
    if (status !== 'PLAYING') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    let working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (working[r][c].flagged || working[r][c].revealed) return;

    if (!initialized) {
      working = populateMines(working, cfg.mines, r, c);
      setInitialized(true);
    }

    if (working[r][c].isMine) {
      for (let rr = 0; rr < cfg.rows; rr += 1) {
        for (let cc = 0; cc < cfg.cols; cc += 1) {
          if (working[rr][cc].isMine) working[rr][cc].revealed = true;
        }
      }
      setGrid(working);
      setStatus('LOST');
      soundFx.gameOver();
      return;
    }

    const queue: Array<[number, number]> = [[r, c]];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      const cell = working[cr][cc];
      if (cell.revealed || cell.flagged) continue;
      cell.revealed = true;
      if (cell.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (
              nr >= 0 &&
              nr < cfg.rows &&
              nc >= 0 &&
              nc < cfg.cols &&
              !working[nr][nc].revealed
            ) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }

    let safeUnrevealed = 0;
    for (let rr = 0; rr < cfg.rows; rr += 1) {
      for (let cc = 0; cc < cfg.cols; cc += 1) {
        if (!working[rr][cc].isMine && !working[rr][cc].revealed) {
          safeUnrevealed += 1;
        }
      }
    }

    setGrid(working);
    if (safeUnrevealed === 0) {
      setStatus('WON');
      soundFx.win();
      onScoreUpdate(bestScore + 1);
    } else {
      soundFx.move();
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (status !== 'PLAYING') return;
    if (grid[r][c].revealed) return;
    const next = grid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].flagged = !next[r][c].flagged;
    setGrid(next);
    soundFx.hit();
  };

  const flagsCount = grid.flat().filter((c) => c.flagged).length;

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-lg mx-auto">
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5">
          <div>
            <div className="text-xs text-slate-400">Mines Left</div>
            <div className="text-lg font-mono font-semibold text-slate-100 tabular-nums">
              {Math.max(0, cfg.mines - flagsCount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Time</div>
            <div className="text-lg font-mono font-semibold text-slate-100 tabular-nums">{elapsedSec}s</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Wins</div>
            <div className="text-lg font-mono font-semibold text-emerald-400 tabular-nums">{bestScore}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Grid difficulty"
            value={difficulty}
            onChange={(e) => {
              const next = e.target.value as DifficultyKey;
              setDifficulty(next);
              resetBoard(next);
            }}
            className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="easy">{DIFFICULTIES.easy.label}</option>
            <option value="medium">{DIFFICULTIES.medium.label}</option>
          </select>
          <button
            type="button"
            onClick={() => setFlagMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
              flagMode
                ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            {flagMode ? 'Flag On' : 'Flag'}
          </button>
          <button
            type="button"
            onClick={() => resetBoard(difficulty)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div
        className="grid gap-1 bg-[#080C14] border border-slate-800 p-2.5 rounded-xl select-none"
        style={{
          gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
        }}
      >
        {grid.map((row, r) =>
          row.map((cell, c) => {
            const sizeCls = difficulty === 'easy' ? 'w-9 h-9 text-sm' : 'w-7 h-7 sm:w-8 sm:h-8 text-xs';
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => revealCell(r, c)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleFlag(r, c);
                }}
                className={`${sizeCls} rounded-md font-mono font-bold flex items-center justify-center transition-colors ${
                  cell.revealed
                    ? cell.isMine
                      ? 'bg-rose-600/30 border border-rose-500/60 text-rose-300'
                      : 'bg-slate-900 border border-slate-800/80'
                    : 'bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-200'
                }`}
              >
                {cell.revealed ? (
                  cell.isMine ? (
                    '✕'
                  ) : cell.adjacent > 0 ? (
                    <span className={NUM_COLORS[cell.adjacent] || 'text-slate-200'}>
                      {cell.adjacent}
                    </span>
                  ) : (
                    ''
                  )
                ) : cell.flagged ? (
                  <Flag className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  ''
                )}
              </button>
            );
          })
        )}
      </div>

      {status !== 'PLAYING' && (
        <div className="flex items-center gap-3 text-sm font-medium">
          <span className={status === 'WON' ? 'text-emerald-400' : 'text-rose-400'}>
            {status === 'WON' ? `Board cleared in ${elapsedSec}s` : 'Mine triggered'}
          </span>
          <button
            type="button"
            onClick={() => resetBoard(difficulty)}
            className="text-blue-400 hover:text-blue-300 underline"
          >
            Play again
          </button>
        </div>
      )}
    </div>
  );
}
