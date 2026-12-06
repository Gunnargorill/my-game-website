import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

interface Point {
  x: number;
  y: number;
}

const GRID_SIZE = 20;
const CELL_PX = 20;
const CANVAS_PX = GRID_SIZE * CELL_PX;

function randomFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const candidates: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x += 1) {
    for (let y = 0; y < GRID_SIZE; y += 1) {
      if (!occupied.has(`${x},${y}`)) candidates.push({ x, y });
    }
  }
  return candidates[Math.floor(Math.random() * candidates.length)] ?? { x: 10, y: 10 };
}

export function GameSnake({ bestScore, onScoreUpdate }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'>('READY');
  const [score, setScore] = useState(0);
  const [speedMs, setSpeedMs] = useState<number>(115);

  const snakeRef = useRef<Point[]>([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const scoreRef = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID_SIZE; i += 1) {
      const pos = i * CELL_PX;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, CANVAS_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(CANVAS_PX, pos);
      ctx.stroke();
    }

    const food = foodRef.current;
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(
      food.x * CELL_PX + CELL_PX / 2,
      food.y * CELL_PX + CELL_PX / 2,
      CELL_PX * 0.34,
      0,
      Math.PI * 2
    );
    ctx.fill();

    snakeRef.current.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#4ADE80' : '#22C55E';
      ctx.fillRect(seg.x * CELL_PX + 2, seg.y * CELL_PX + 2, CELL_PX - 4, CELL_PX - 4);
    });
  }, []);

  const resetGame = useCallback(
    (autoStart = true) => {
      const startSnake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 },
      ];
      snakeRef.current = startSnake;
      dirRef.current = { x: 1, y: 0 };
      nextDirRef.current = { x: 1, y: 0 };
      foodRef.current = randomFood(startSnake);
      scoreRef.current = 0;
      setScore(0);
      setStatus(autoStart ? 'PLAYING' : 'READY');
      draw();
    },
    [draw]
  );

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const d = dirRef.current;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (d.y !== 1) nextDirRef.current = { x: 0, y: -1 };
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        if (d.y !== -1) nextDirRef.current = { x: 0, y: 1 };
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (d.x !== 1) nextDirRef.current = { x: -1, y: 0 };
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (d.x !== -1) nextDirRef.current = { x: 1, y: 0 };
      } else if (e.key === ' ') {
        setStatus((prev) =>
          prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' || prev === 'READY' ? 'PLAYING' : prev
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (status !== 'PLAYING') return;

    const timer = window.setInterval(() => {
      const nextDir = nextDirRef.current;
      dirRef.current = nextDir;
      const head = snakeRef.current[0];
      const nextHead = { x: head.x + nextDir.x, y: head.y + nextDir.y };

      if (
        nextHead.x < 0 ||
        nextHead.x >= GRID_SIZE ||
        nextHead.y < 0 ||
        nextHead.y >= GRID_SIZE
      ) {
        soundFx.gameOver();
        setStatus('GAME_OVER');
        return;
      }

      const eating = nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;
      const bodyToCheck = eating ? snakeRef.current : snakeRef.current.slice(0, -1);
      if (bodyToCheck.some((p) => p.x === nextHead.x && p.y === nextHead.y)) {
        soundFx.gameOver();
        setStatus('GAME_OVER');
        return;
      }

      const updatedSnake = [nextHead, ...snakeRef.current];
      if (!eating) {
        updatedSnake.pop();
      } else {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        onScoreUpdate(scoreRef.current);
        foodRef.current = randomFood(updatedSnake);
        soundFx.score();
      }

      snakeRef.current = updatedSnake;
      draw();
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [draw, onScoreUpdate, speedMs, status]);

  const setDirectionBtn = (x: number, y: number) => {
    const d = dirRef.current;
    if (d.x + x === 0 && d.y + y === 0) return;
    nextDirRef.current = { x, y };
    if (status === 'READY') setStatus('PLAYING');
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Score</div>
            <div className="text-xl font-mono font-semibold text-slate-100 tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best</div>
            <div className="text-xl font-mono font-semibold text-emerald-400 tabular-nums">
              {Math.max(bestScore, score)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Snake speed"
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={145}>Slow</option>
            <option value={115}>Normal</option>
            <option value={80}>Fast</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setStatus((s) => (s === 'PLAYING' ? 'PAUSED' : s === 'GAME_OVER' ? 'PLAYING' : 'PLAYING'))
            }
            disabled={status === 'GAME_OVER'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors"
          >
            {status === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {status === 'PLAYING' ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => resetGame(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#080C14]">
        <canvas ref={canvasRef} width={CANVAS_PX} height={CANVAS_PX} className="block max-w-full h-auto" />

        {status === 'READY' && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-lg font-semibold text-white">Grid Serpent</h3>
            <p className="text-sm text-slate-300">Collect orange nodes without hitting walls or tail.</p>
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
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3">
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
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-xl font-semibold text-white">Collision Detected</h3>
            <p className="text-sm text-slate-300">Score: {score}</p>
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

      <div className="grid grid-cols-3 gap-1.5 w-36 sm:hidden">
        <div />
        <button
          type="button"
          onClick={() => setDirectionBtn(0, -1)}
          className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200"
        >
          Up
        </button>
        <div />
        <button
          type="button"
          onClick={() => setDirectionBtn(-1, 0)}
          className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200"
        >
          Left
        </button>
        <button
          type="button"
          onClick={() => setDirectionBtn(0, 1)}
          className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200"
        >
          Down
        </button>
        <button
          type="button"
          onClick={() => setDirectionBtn(1, 0)}
          className="py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200"
        >
          Right
        </button>
      </div>
    </div>
  );
}
