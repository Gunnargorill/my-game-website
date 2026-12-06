import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

const W = 540;
const H = 260;
const GROUND_Y = 212;

interface Obstacle {
  x: number;
  w: number;
  h: number;
  yOffset: number;
}

export function GameDino({ bestScore, onScoreUpdate }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'GAME_OVER'>('READY');
  const [score, setScore] = useState(0);

  const stateRef = useRef({
    dinoY: GROUND_Y - 40,
    velY: 0,
    ducking: false,
    obstacles: [] as Obstacle[],
    frame: 0,
    speed: 4.5,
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

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(W, GROUND_Y);
    ctx.stroke();

    // Runner block
    const dinoH = s.ducking ? 24 : 40;
    const dinoW = s.ducking ? 34 : 26;
    const drawY = s.ducking && s.dinoY >= GROUND_Y - 42 ? GROUND_Y - dinoH : s.dinoY;
    ctx.fillStyle = '#A78BFA';
    ctx.fillRect(54, drawY, dinoW, dinoH);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(54 + dinoW - 8, drawY + 6, 4, 4);

    // Obstacles
    ctx.fillStyle = '#64748B';
    for (const o of s.obstacles) {
      ctx.fillRect(o.x, GROUND_Y - o.h - o.yOffset, o.w, o.h);
    }
  }, []);

  const resetGame = useCallback(
    (autoPlay = true) => {
      stateRef.current = {
        dinoY: GROUND_Y - 40,
        velY: 0,
        ducking: false,
        obstacles: [{ x: W + 60, w: 20, h: 36, yOffset: 0 }],
        frame: 0,
        speed: 4.5,
        score: 0,
      };
      setScore(0);
      setStatus(autoPlay ? 'PLAYING' : 'READY');
      draw();
    },
    [draw]
  );

  const jump = useCallback(() => {
    if (status === 'READY') {
      resetGame(true);
      soundFx.move();
      return;
    }
    if (status === 'PLAYING') {
      const s = stateRef.current;
      if (s.dinoY >= GROUND_Y - 41) {
        s.velY = -10.8;
        soundFx.move();
      }
    }
  }, [resetGame, status]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        if (status === 'GAME_OVER') resetGame(true);
        else jump();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        stateRef.current.ducking = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        stateRef.current.ducking = false;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [jump, resetGame, status]);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    let raf = 0;

    const tick = () => {
      const s = stateRef.current;
      s.frame += 1;
      s.speed = Math.min(9.5, 4.5 + s.frame * 0.0018);

      s.velY += 0.56;
      s.dinoY += s.velY;
      if (s.dinoY > GROUND_Y - 40) {
        s.dinoY = GROUND_Y - 40;
        s.velY = 0;
      }

      const lastObs = s.obstacles[s.obstacles.length - 1];
      if (!lastObs || lastObs.x < W - (180 + Math.random() * 160)) {
        const aerial = s.frame > 300 && Math.random() < 0.25;
        s.obstacles.push({
          x: W + 20,
          w: aerial ? 28 : 18 + Math.floor(Math.random() * 14),
          h: aerial ? 18 : 26 + Math.floor(Math.random() * 22),
          yOffset: aerial ? 32 : 0,
        });
      }

      for (const o of s.obstacles) {
        o.x -= s.speed;
      }
      s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);

      if (s.frame % 6 === 0) {
        s.score += 1;
        setScore(s.score);
        onScoreUpdate(s.score);
      }

      const dinoH = s.ducking ? 24 : 40;
      const dinoW = s.ducking ? 34 : 26;
      const dinoTop = s.ducking && s.dinoY >= GROUND_Y - 42 ? GROUND_Y - dinoH : s.dinoY;
      const dinoBox = { x: 56, y: dinoTop + 2, w: dinoW - 4, h: dinoH - 4 };

      const hit = s.obstacles.some((o) => {
        const oy = GROUND_Y - o.h - o.yOffset;
        return (
          dinoBox.x < o.x + o.w &&
          dinoBox.x + dinoBox.w > o.x &&
          dinoBox.y < oy + o.h &&
          dinoBox.y + dinoBox.h > oy
        );
      });

      draw();

      if (hit) {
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
    <div className="flex flex-col items-center gap-4 w-full max-w-xl mx-auto">
      <div className="w-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Distance</div>
            <div className="text-xl font-mono font-semibold text-slate-100 tabular-nums">{score}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best</div>
            <div className="text-xl font-mono font-semibold text-violet-400 tabular-nums">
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
          onPointerDown={jump}
          className="block w-full h-auto cursor-pointer touch-none"
        />

        {status === 'READY' && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3 p-6 text-center pointer-events-none">
            <h3 className="text-lg font-semibold text-white">Horizon Dash</h3>
            <p className="text-sm text-slate-300">Press Space or click to jump · Hold Down to duck.</p>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-xl font-semibold text-white">Run Ended</h3>
            <p className="text-sm text-slate-300">Distance: {score}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Run Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
