import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize2,
  Search,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAMES_CATALOG } from '../data/catalog';
import type { GameCategory, GameId, HighScoreMap } from '../types/portal';
import { isSoundMuted, setSoundMuted } from '../utils/sound';
import { GameCoverVisual } from './GameCoverVisual';
import { Game2048 } from './games/Game2048';
import { GameBreakout } from './games/GameBreakout';
import { GameDino } from './games/GameDino';
import { GameFlappy } from './games/GameFlappy';
import { GameMinesweeper } from './games/GameMinesweeper';
import { GameSnake } from './games/GameSnake';
import { GameTetris } from './games/GameTetris';
import { GameTicTacToe } from './games/GameTicTacToe';

interface GamesWorkspaceProps {
  favorites: GameId[];
  onToggleFavorite: (id: GameId) => void;
  highScores: HighScoreMap;
  onScoreUpdate: (id: GameId, score: number) => void;
}

const CATEGORIES: GameCategory[] = ['All', 'Arcade', 'Puzzle', 'Strategy', 'Favorites'];

export function GamesWorkspace({
  favorites,
  onToggleFavorite,
  highScores,
  onScoreUpdate,
}: GamesWorkspaceProps) {
  const [activeCategory, setActiveCategory] = useState<GameCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const stageRef = useRef<HTMLDivElement | null>(null);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAMES_CATALOG.filter((g) => {
      const matchesCat =
        activeCategory === 'All'
          ? true
          : activeCategory === 'Favorites'
          ? favorites.includes(g.id)
          : g.category === activeCategory;
      const matchesQuery =
        !q || g.title.toLowerCase().includes(q) || g.summary.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeCategory, favorites, searchQuery]);

  const activeGame = useMemo(
    () => GAMES_CATALOG.find((g) => g.id === activeGameId) ?? null,
    [activeGameId]
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const handleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  if (activeGame) {
    const best = highScores[activeGame.id] ?? 0;
    const handleScore = (val: number) => onScoreUpdate(activeGame.id, val);

    return (
      <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div
          ref={stageRef}
          className="bg-[#121824] border border-slate-800 rounded-xl overflow-hidden flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 bg-[#0E1420] border-b border-slate-800">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveGameId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All Games
              </button>
              <div>
                <h1 className="text-base font-display font-semibold text-slate-100">
                  {activeGame.title}
                </h1>
                <div className="text-xs text-slate-400">
                  {activeGame.category} · {activeGame.controls}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeGame.id)}
                aria-label="Toggle favorite"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    favorites.includes(activeGame.id)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-400'
                  }`}
                />
                {favorites.includes(activeGame.id) ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-2 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="Toggle fullscreen"
                className="p-2 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 flex items-center justify-center bg-[#0B0F17] min-h-[480px]">
            {activeGame.id === '2048' && <Game2048 bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'snake' && <GameSnake bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'tetris' && <GameTetris bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'breakout' && <GameBreakout bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'minesweeper' && (
              <GameMinesweeper bestScore={best} onScoreUpdate={handleScore} />
            )}
            {activeGame.id === 'flappy' && <GameFlappy bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'dino' && <GameDino bestScore={best} onScoreUpdate={handleScore} />}
            {activeGame.id === 'tictactoe' && (
              <GameTicTacToe bestScore={best} onScoreUpdate={handleScore} />
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-50 [text-wrap:balance]">
            Instant Unblocked Arcade
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400">
            Self-contained HTML5 games running locally in your browser with zero external ad scripts or blocked hosts.
          </p>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter games..."
            aria-label="Filter games"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#121824] border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Interactive Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#121824] border border-slate-800 rounded-lg overflow-x-auto max-w-full">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-slate-400 tabular-nums">
          {filteredGames.length} {filteredGames.length === 1 ? 'game' : 'games'} available
        </span>
      </div>

      {filteredGames.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#121824] p-12 text-center space-y-3">
          <p className="text-sm text-slate-300">No games match the current filter.</p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('All');
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
          >
            Show All Games
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredGames.map((game) => {
            const best = highScores[game.id] ?? 0;
            const isFav = favorites.includes(game.id);
            return (
              <div
                key={game.id}
                className="group rounded-xl bg-[#121824] border border-slate-800 hover:border-slate-700 overflow-hidden flex flex-col transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setActiveGameId(game.id)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#080C14] block text-left focus:outline-none"
                >
                  <GameCoverVisual game={game} />
                </button>

                <div className="p-4 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-display font-semibold text-slate-100">
                        {game.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(game.id)}
                        aria-label={isFav ? `Remove ${game.title} from favorites` : `Favorite ${game.title}`}
                        className="p-1 text-slate-400 hover:text-amber-400 transition-colors shrink-0"
                      >
                        <Star
                          className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`}
                        />
                      </button>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                      <span>{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {game.unitLabel} {best}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">
                      {game.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveGameId(game.id)}
                    className="w-full py-2 px-4 rounded-lg bg-slate-800 hover:bg-blue-600 text-xs font-medium text-slate-100 transition-colors"
                  >
                    Play Now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
