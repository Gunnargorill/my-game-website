import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

const COLS = 10;
const ROWS = 20;
const BLOCK = 22;

const SHAPES: Array<{ matrix: number[][]; color: string }> = [
  { matrix: [[1, 1, 1, 1]], color: '#38BDF8' }, // I
  { matrix: [[1, 1], [1, 1]], color: '#FACC15' }, // O
  { matrix: [[0, 1, 0], [1, 1, 1]], color: '#A78BFA' }, // T
  { matrix: [[1, 0, 0], [1, 1, 1]], color: '#3B82F6' }, // J
  { matrix: [[0, 0, 1], [1, 1, 1]], color: '#F97316' }, // L
  { matrix: [[0, 1, 1], [1, 1, 0]], color: '#22C55E' }, // S
  { matrix: [[1, 1, 0], [0, 1, 1]], color: '#EF4444' }, // Z
];

interface Piece {
  matrix: number[][];
  color: string;
  x: number;
  y: number;
}

function randomPiece(): Piece {
  const tpl = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return {
    matrix: tpl.matrix.map((r) => [...r]),
    color: tpl.color,
    x: Math.floor((COLS - tpl.matrix[0].length) / 2),
    y: 0,
  };
}

function rotateMatrix(matrix: number[][]): number[][] {
  const h = matrix.length;
  const w = matrix[0].length;
  const res = Array.from({ length: w }, () => Array(h).fill(0));
  for (let r = 0; r < h; r += 1) {
    for (let c = 0; c < w; c += 1) {
      res[c][h - 1 - r] = matrix[r][c];
    }
  }
  return res;
}

function collides(grid: (string | null)[][], piece: Piece, dx = 0, dy = 0, mat = piece.matrix): boolean {
  for (let r = 0; r < mat.length; r += 1) {
    for (let c = 0; c < mat[r].length; c += 1) {
      if (!mat[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && grid[ny][nx] !== null) return true;
    }
  }
  return false;
}

export function GameTetris({ bestScore, onScoreUpdate }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'>('READY');
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);

  const gridRef = useRef<(string | null)[][]>(
    Array.from({ length: ROWS }, () => Array(COLS).fill(null))
  );
  const pieceRef = useRef<Piece>(randomPiece());
  const nextPieceRef = useRef<Piece>(randomPiece());
  const scoreRef = useRef(0);
  const linesRef = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, COLS * BLOCK, ROWS * BLOCK);

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        ctx.strokeRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);
        const cell = gridRef.current[r][c];
        if (cell) {
          ctx.fillStyle = cell;
          ctx.fillRect(c * BLOCK + 1, r * BLOCK + 1, BLOCK - 2, BLOCK - 2);
        }
      }
    }

    const piece = pieceRef.current;
    // Ghost drop preview
    let ghostDy = 0;
    while (!collides(gridRef.current, piece, 0, ghostDy + 1)) {
      ghostDy += 1;
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    for (let r = 0; r < piece.matrix.length; r += 1) {
      for (let c = 0; c < piece.matrix[r].length; c += 1) {
        if (!piece.matrix[r][c]) continue;
        ctx.strokeRect(
          (piece.x + c) * BLOCK + 2,
          (piece.y + r + ghostDy) * BLOCK + 2,
          BLOCK - 4,
          BLOCK - 4
        );
      }
    }

    // Active piece
    ctx.fillStyle = piece.color;
    for (let r = 0; r < piece.matrix.length; r += 1) {
      for (let c = 0; c < piece.matrix[r].length; c += 1) {
        if (!piece.matrix[r][c]) continue;
        ctx.fillRect(
          (piece.x + c) * BLOCK + 1,
          (piece.y + r) * BLOCK + 1,
          BLOCK - 2,
          BLOCK - 2
        );
      }
    }

    // Next piece preview
    const nCanvas = nextCanvasRef.current;
    if (nCanvas) {
      const nCtx = nCanvas.getContext('2d');
      if (nCtx) {
        nCtx.fillStyle = '#080C14';
        nCtx.fillRect(0, 0, 88, 88);
        const np = nextPieceRef.current;
        const offsetX = Math.floor((88 - np.matrix[0].length * 16) / 2);
        const offsetY = Math.floor((88 - np.matrix.length * 16) / 2);
        nCtx.fillStyle = np.color;
        for (let r = 0; r < np.matrix.length; r += 1) {
          for (let c = 0; c < np.matrix[r].length; c += 1) {
            if (np.matrix[r][c]) {
              nCtx.fillRect(offsetX + c * 16 + 1, offsetY + r * 16 + 1, 14, 14);
            }
          }
        }
      }
    }
  }, []);

  const resetGame = useCallback(
    (autoStart = true) => {
      gridRef.current = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      pieceRef.current = randomPiece();
      nextPieceRef.current = randomPiece();
      scoreRef.current = 0;
      linesRef.current = 0;
      setScore(0);
      setLines(0);
      setLevel(1);
      setStatus(autoStart ? 'PLAYING' : 'READY');
      draw();
    },
    [draw]
  );

  const lockAndAdvance = useCallback(() => {
    const piece = pieceRef.current;
    const grid = gridRef.current;
    for (let r = 0; r < piece.matrix.length; r += 1) {
      for (let c = 0; c < piece.matrix[r].length; c += 1) {
        if (!piece.matrix[r][c]) continue;
        const gy = piece.y + r;
        const gx = piece.x + c;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
          grid[gy][gx] = piece.color;
        }
      }
    }

    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r -= 1) {
      if (grid[r].every((cell) => cell !== null)) {
        grid.splice(r, 1);
        grid.unshift(Array(COLS).fill(null));
        cleared += 1;
        r += 1;
      }
    }

    if (cleared > 0) {
      const pointsTable = [0, 100, 300, 500, 800];
      const currentLevel = Math.floor(linesRef.current / 10) + 1;
      scoreRef.current += (pointsTable[cleared] || 800) * currentLevel;
      linesRef.current += cleared;
      setScore(scoreRef.current);
      setLines(linesRef.current);
      setLevel(Math.floor(linesRef.current / 10) + 1);
      onScoreUpdate(scoreRef.current);
      soundFx.score();
    } else {
      soundFx.move();
    }

    const incoming = nextPieceRef.current;
    nextPieceRef.current = randomPiece();
    pieceRef.current = incoming;

    if (collides(grid, incoming, 0, 0)) {
      soundFx.gameOver();
      setStatus('GAME_OVER');
    }
    draw();
  }, [draw, onScoreUpdate]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status !== 'PLAYING') {
        if (e.key === ' ' && (status === 'READY' || status === 'PAUSED')) {
          e.preventDefault();
          setStatus('PLAYING');
        }
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const p = pieceRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (!collides(gridRef.current, p, -1, 0)) {
          p.x -= 1;
          draw();
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (!collides(gridRef.current, p, 1, 0)) {
          p.x += 1;
          draw();
        }
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (!collides(gridRef.current, p, 0, 1)) {
          p.y += 1;
          draw();
        } else {
          lockAndAdvance();
        }
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        const rotated = rotateMatrix(p.matrix);
        if (!collides(gridRef.current, p, 0, 0, rotated)) {
          p.matrix = rotated;
          draw();
        } else if (!collides(gridRef.current, p, -1, 0, rotated)) {
          p.x -= 1;
          p.matrix = rotated;
          draw();
        } else if (!collides(gridRef.current, p, 1, 0, rotated)) {
          p.x += 1;
          p.matrix = rotated;
          draw();
        }
      } else if (e.key === ' ') {
        while (!collides(gridRef.current, p, 0, 1)) {
          p.y += 1;
        }
        lockAndAdvance();
      } else if (e.key === 'p' || e.key === 'P') {
        setStatus('PAUSED');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draw, lockAndAdvance, status]);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const dropMs = Math.max(140, 650 - (level - 1) * 55);
    const id = window.setInterval(() => {
      const p = pieceRef.current;
      if (!collides(gridRef.current, p, 0, 1)) {
        p.y += 1;
        draw();
      } else {
        lockAndAdvance();
      }
    }, dropMs);
    return () => window.clearInterval(id);
  }, [draw, level, lockAndAdvance, status]);

  return (
    <div className="flex flex-col sm:flex-row items-center sm:items-start justify-center gap-6 w-full max-w-lg mx-auto">
      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#080C14] shrink-0">
        <canvas ref={canvasRef} width={COLS * BLOCK} height={ROWS * BLOCK} className="block" />
        {status === 'READY' && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-3 p-4 text-center">
            <h3 className="text-lg font-semibold text-white">Block Stack</h3>
            <p className="text-xs text-slate-300">Arrows move &amp; rotate, Space drops instantly.</p>
            <button
              type="button"
              onClick={() => setStatus('PLAYING')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Start Game
            </button>
          </div>
        )}
        {status === 'PAUSED' && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-3">
            <h3 className="text-lg font-semibold text-white">Paused</h3>
            <button
              type="button"
              onClick={() => setStatus('PLAYING')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Resume
            </button>
          </div>
        )}
        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-4 text-center">
            <h3 className="text-lg font-semibold text-white">Stack Overflow</h3>
            <p className="text-xs text-slate-300">Final Score: {score}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 w-full sm:w-44">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 space-y-3">
          <div>
            <div className="text-xs text-slate-400">Next Piece</div>
            <canvas
              ref={nextCanvasRef}
              width={88}
              height={88}
              className="mt-2 rounded-lg border border-slate-800 bg-[#080C14]"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 pt-2 border-t border-slate-800">
            <div>
              <div className="text-xs text-slate-400">Score</div>
              <div className="text-lg font-mono font-semibold text-slate-100 tabular-nums">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Best</div>
              <div className="text-lg font-mono font-semibold text-amber-400 tabular-nums">
                {Math.max(bestScore, score)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Lines · Level</div>
              <div className="text-sm font-mono text-slate-200 tabular-nums">
                {lines} · Lv {level}
              </div>
            </div>
          </div>
        </div>

        <div className="flex sm:flex-col gap-2">
          <button
            type="button"
            disabled={status === 'GAME_OVER'}
            onClick={() => setStatus((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors"
          >
            {status === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {status === 'PLAYING' ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => resetGame(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}
