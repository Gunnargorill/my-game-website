import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

const W = 440;
const H = 340;
const GRAVITY = 0.34;
const JUMP_IMPULSE = -6.2;
const PIPE_W = 52;
const PIPE_GAP = 112;

interface Pipe {
  x: number;
  topH: number;
  passed: boolean;
}

export function GameFlappy({ bestScore, onScoreUpdate }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'GAME_OVER'>('READY');
  const [score, setScore] = useState(0);

  const stateRef = useRef({
    birdY: H / 2,
    velY: 0,
    pipes: [] as Pipe[],
    frame: 0,
    score: 0,
  });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, W, H);

    // Subtle horizon grid lines
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1;
    for (let y = 40; y < H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    for (const p of s.pipes) {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#334155';
      ctx.fillRect(p.x, 0, PIPE_W, p.topH);
      ctx.strokeRect(p.x, 0, PIPE_W, p.topH);

      const bottomY = p.topH + PIPE_GAP;
      ctx.fillRect(p.x, bottomY, PIPE_W, H - bottomY);
      ctx.strokeRect(p.x, bottomY, PIPE_W, H - bottomY);
    }

    // Glidercraft
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(88, s.birdY - 11, 28, 22);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(108, s.birdY - 6, 5, 5);
  }, []);

  const resetGame = useCallback(
    (autoPlay = true) => {
      stateRef.current = {
        birdY: H / 2,
        velY: autoPlay ? JUMP_IMPULSE : 0,
        pipes: [{ x: W + 40, topH: 90, passed: false }],
        frame: 0,
        score: 0,
      };
      setScore(0);
      setStatus(autoPlay ? 'PLAYING' : 'READY');
      draw();
    },
    [draw]
  );

  const flap = useCallback(() => {
    if (status === 'READY') {
      resetGame(true);
      soundFx.move();
      return;
    }
    if (status === 'PLAYING') {
      stateRef.current.velY = JUMP_IMPULSE;
      soundFx.move();
    }
  }, [resetGame, status]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        if (status === 'GAME_OVER') {
          resetGame(true);
        } else {
          flap();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flap, resetGame, status]);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    let raf = 0;

    const tick = () => {
      const s = stateRef.current;
      s.frame += 1;
      s.velY += GRAVITY;
      s.birdY += s.velY;

      if (s.frame % 92 === 0) {
        const minH = 44;
        const maxH = H - PIPE_GAP - 44;
        const topH = Math.floor(minH + Math.random() * (maxH - minH));
        s.pipes.push({ x: W + 10, topH, passed: false });
      }

      for (const p of s.pipes) {
        p.x -= 2.4;
        if (!p.passed && p.x + PIPE_W < 88) {
          p.passed = true;
          s.score += 1;
          setScore(s.score);
          onScoreUpdate(s.score);
          soundFx.score();
        }
      }
      s.pipes = s.pipes.filter((p) => p.x + PIPE_W > -10);

      // Collision
      const hitBoundary = s.birdY - 11 < 0 || s.birdY + 11 > H;
      const hitPipe = s.pipes.some((p) => {
        const withinX = 88 + 26 > p.x && 88 + 2 < p.x + PIPE_W;
        if (!withinX) return false;
        return s.birdY - 10 < p.topH || s.birdY + 10 > p.topH + PIPE_GAP;
      });

      draw();

      if (hitBoundary || hitPipe) {
        soundFx.gameOver();
        setStatus('GAME_OVER');
        return;
      }

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [draw, onScoreUpdate, status]);

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Gates Cleared</div>
            <div className="text-xl font-mono font-semibold text-slate-100 tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best</div>
            <div className="text-xl font-mono font-semibold text-sky-400 tabular-nums">
              {Math.max(bestScore, score)}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => resetGame(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restart
        </button>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#080C14] w-full">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={flap}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {status === 'READY' && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3 p-6 text-center pointer-events-none">
            <h3 className="text-lg font-semibold text-white">Aero Glide</h3>
            <p className="text-sm text-slate-300">Click anywhere or press Space to boost upward.</p>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-xl font-semibold text-white">Flight Ended</h3>
            <p className="text-sm text-slate-300">Gates Cleared: {score}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Fly Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
