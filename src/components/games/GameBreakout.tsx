import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { soundFx } from '../../utils/sound';

interface GameProps {
  bestScore: number;
  onScoreUpdate: (score: number) => void;
}

const W = 480;
const H = 360;
const PADDLE_W = 84;
const PADDLE_H = 12;
const BALL_R = 7;

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  alive: boolean;
}

function createBricks(): Brick[] {
  const rows = 5;
  const cols = 8;
  const colors = ['#3B82F6', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444'];
  const padding = 8;
  const offsetTop = 40;
  const offsetLeft = 20;
  const brickW = (W - offsetLeft * 2 - padding * (cols - 1)) / cols;
  const brickH = 16;
  const list: Brick[] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      list.push({
        x: offsetLeft + c * (brickW + padding),
        y: offsetTop + r * (brickH + padding),
        w: brickW,
        h: brickH,
        color: colors[r],
        alive: true,
      });
    }
  }
  return list;
}

export function GameBreakout({ bestScore, onScoreUpdate }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'GAME_OVER' | 'WON'>('READY');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);

  const stateRef = useRef({
    paddleX: (W - PADDLE_W) / 2,
    ballX: W / 2,
    ballY: H - 46,
    dx: 3.1,
    dy: -3.2,
    bricks: createBricks(),
    keys: { left: false, right: false },
    score: 0,
    lives: 3,
  });

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#080C14';
    ctx.fillRect(0, 0, W, H);

    for (const b of s.bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(s.paddleX, H - 24, PADDLE_W, PADDLE_H);

    ctx.beginPath();
    ctx.arc(s.ballX, s.ballY, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
  }, []);

  const resetGame = useCallback(
    (autoPlay = true) => {
      stateRef.current = {
        paddleX: (W - PADDLE_W) / 2,
        ballX: W / 2,
        ballY: H - 46,
        dx: 3.1,
        dy: -3.2,
        bricks: createBricks(),
        keys: { left: false, right: false },
        score: 0,
        lives: 3,
      };
      setScore(0);
      setLives(3);
      setStatus(autoPlay ? 'PLAYING' : 'READY');
      drawFrame();
    },
    [drawFrame]
  );

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stateRef.current.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stateRef.current.keys.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    let raf = 0;

    const step = () => {
      const s = stateRef.current;
      if (s.keys.left) s.paddleX = Math.max(0, s.paddleX - 6);
      if (s.keys.right) s.paddleX = Math.min(W - PADDLE_W, s.paddleX + 6);

      s.ballX += s.dx;
      s.ballY += s.dy;

      if (s.ballX - BALL_R < 0) {
        s.ballX = BALL_R;
        s.dx = Math.abs(s.dx);
        soundFx.move();
      } else if (s.ballX + BALL_R > W) {
        s.ballX = W - BALL_R;
        s.dx = -Math.abs(s.dx);
        soundFx.move();
      }
      if (s.ballY - BALL_R < 0) {
        s.ballY = BALL_R;
        s.dy = Math.abs(s.dy);
        soundFx.move();
      }

      // Paddle hit
      const paddleTop = H - 24;
      if (
        s.dy > 0 &&
        s.ballY + BALL_R >= paddleTop &&
        s.ballY - BALL_R <= paddleTop + PADDLE_H &&
        s.ballX >= s.paddleX - 4 &&
        s.ballX <= s.paddleX + PADDLE_W + 4
      ) {
        const hitRatio = (s.ballX - (s.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
        s.dx = hitRatio * 4.4;
        s.dy = -Math.abs(s.dy);
        s.ballY = paddleTop - BALL_R;
        soundFx.hit();
      }

      // Brick collisions
      for (const b of s.bricks) {
        if (!b.alive) continue;
        if (
          s.ballX + BALL_R > b.x &&
          s.ballX - BALL_R < b.x + b.w &&
          s.ballY + BALL_R > b.y &&
          s.ballY - BALL_R < b.y + b.h
        ) {
          b.alive = false;
          s.dy = -s.dy;
          s.score += 20;
          setScore(s.score);
          onScoreUpdate(s.score);
          soundFx.score();
          break;
        }
      }

      if (s.bricks.every((b) => !b.alive)) {
        soundFx.win();
        drawFrame();
        setStatus('WON');
        return;
      }

      if (s.ballY - BALL_R > H) {
        s.lives -= 1;
        setLives(s.lives);
        if (s.lives <= 0) {
          soundFx.gameOver();
          drawFrame();
          setStatus('GAME_OVER');
          return;
        }
        s.ballX = W / 2;
        s.ballY = H - 46;
        s.dx = 3.1 * (Math.random() > 0.5 ? 1 : -1);
        s.dy = -3.2;
        soundFx.hit();
      }

      drawFrame();
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [drawFrame, onScoreUpdate, status]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (e.clientX - rect.left) * scaleX - PADDLE_W / 2;
    stateRef.current.paddleX = Math.max(0, Math.min(W - PADDLE_W, x));
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-lg mx-auto">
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
          <div>
            <div className="text-xs text-slate-400">Lives</div>
            <div className="text-xl font-mono font-semibold text-emerald-400 tabular-nums">{lives}</div>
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
          onPointerMove={handlePointerMove}
          className="block w-full h-auto touch-none cursor-ew-resize"
        />

        {status === 'READY' && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-lg font-semibold text-white">Brick Breaker</h3>
            <p className="text-sm text-slate-300">Move pointer or Left/Right keys to deflect the ball.</p>
            <button
              type="button"
              onClick={() => setStatus('PLAYING')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              Launch Ball
            </button>
          </div>
        )}

        {(status === 'GAME_OVER' || status === 'WON') && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <h3 className="text-xl font-semibold text-white">
              {status === 'WON' ? 'Arena Cleared' : 'Out of Lives'}
            </h3>
            <p className="text-sm text-slate-300">Final Score: {score}</p>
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
    </div>
  );
}
