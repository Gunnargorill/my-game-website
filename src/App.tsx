import { useCallback, useEffect, useState } from 'react';
import { BookmarksView } from './components/BookmarksView';
import { CloakSettingsView } from './components/CloakSettingsView';
import { GamesWorkspace } from './components/GamesWorkspace';
import { PanicCoverScreen } from './components/PanicCoverScreen';
import { ProxyWorkspace } from './components/ProxyWorkspace';
import type { BookmarkItem, CloakSettings, GameId, HighScoreMap, PortalView } from './types/portal';
import {
  loadBookmarks,
  loadCloakSettings,
  loadFavorites,
  loadHighScores,
  saveBookmarks,
  saveCloakSettings,
  saveFavorites,
  saveHighScore,
} from './utils/storage';

const NAV_ITEMS: Array<{ id: PortalView; label: string }> = [
  { id: 'proxy', label: 'Proxy' },
  { id: 'games', label: 'Games' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'cloak', label: 'Cloak' },
];

export default function App() {
  const [activeView, setActiveView] = useState<PortalView>('proxy');
  const [pendingProxyUrl, setPendingProxyUrl] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<GameId[]>(() => loadFavorites());
  const [highScores, setHighScores] = useState<HighScoreMap>(() => loadHighScores());
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks());
  const [cloakSettings, setCloakSettings] = useState<CloakSettings>(() => loadCloakSettings());
  const [panicActive, setPanicActive] = useState(false);

  const triggerPanic = useCallback(() => {
    if (cloakSettings.panicAction === 'redirect') {
      try {
        const parsed = new URL(cloakSettings.panicRedirectUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          window.location.replace(parsed.toString());
          return;
        }
      } catch {
        // Fallback to study cover screen if URL is malformed
      }
    }
    setPanicActive(true);
  }, [cloakSettings.panicAction, cloakSettings.panicRedirectUrl]);

  // Sync tab title and favicon disguise
  useEffect(() => {
    if (panicActive) {
      document.title = 'Module 04: Cellular Respiration — OpenCourse Reference';
      return;
    }
    document.title = cloakSettings.tabTitle;

    let iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (cloakSettings.faviconHref) {
      if (!iconEl) {
        iconEl = document.createElement('link');
        iconEl.rel = 'icon';
        document.head.appendChild(iconEl);
      }
      iconEl.href = cloakSettings.faviconHref;
    } else if (iconEl) {
      iconEl.remove();
    }
  }, [cloakSettings.faviconHref, cloakSettings.tabTitle, panicActive]);

  // Global panic shortcut listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (panicActive) {
        if (e.shiftKey && e.key === 'Escape') {
          e.preventDefault();
          setPanicActive(false);
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (isEditable && cloakSettings.panicKey === 'Backquote') {
        return;
      }

      if (
        (cloakSettings.panicKey === 'Escape' && e.key === 'Escape') ||
        (cloakSettings.panicKey === 'Backquote' && e.code === 'Backquote') ||
        (cloakSettings.panicKey === 'F9' && e.key === 'F9')
      ) {
        e.preventDefault();
        triggerPanic();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cloakSettings.panicKey, panicActive, triggerPanic]);

  const handleToggleFavorite = (id: GameId) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveFavorites(next);
      return next;
    });
  };

  const handleScoreUpdate = (id: GameId, score: number) => {
    setHighScores(saveHighScore(id, score));
  };

  const handleAddBookmark = (label: string, url: string) => {
    setBookmarks((prev) => {
      const filtered = prev.filter((b) => b.url !== url);
      const next: BookmarkItem[] = [
        { id: `bm-${Date.now()}`, label, url, createdAt: Date.now() },
        ...filtered,
      ];
      saveBookmarks(next);
      return next;
    });
  };

  const handleRemoveBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      saveBookmarks(next);
      return next;
    });
  };

  const handleLaunchInProxy = (url: string) => {
    setPendingProxyUrl(url);
    setActiveView('proxy');
  };

  const handleUpdateCloak = (next: CloakSettings) => {
    setCloakSettings(next);
    saveCloakSettings(next);
  };

  if (panicActive) {
    return <PanicCoverScreen onExitPanic={() => setPanicActive(false)} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-slate-100">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-slate-800/80 bg-[#0B0F17]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#proxy"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('proxy');
            }}
            className="text-lg font-display font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
          >
            Wayfinder
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-50 border-blue-500'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={triggerPanic}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            Panic Cover
          </button>
        </div>

        {/* Mobile navigation row */}
        <nav className="md:hidden border-t border-slate-800/80 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1">
        {activeView === 'proxy' && (
          <ProxyWorkspace
            pendingUrl={pendingProxyUrl}
            onConsumePendingUrl={() => setPendingProxyUrl(null)}
            bookmarks={bookmarks}
            onAddBookmark={handleAddBookmark}
            onQuickOpenGames={() => setActiveView('games')}
          />
        )}

        {activeView === 'games' && (
          <GamesWorkspace
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            highScores={highScores}
            onScoreUpdate={handleScoreUpdate}
          />
        )}

        {activeView === 'bookmarks' && (
          <BookmarksView
            bookmarks={bookmarks}
            onAddBookmark={handleAddBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            onLaunchUrl={handleLaunchInProxy}
          />
        )}

        {activeView === 'cloak' && (
          <CloakSettingsView
            settings={cloakSettings}
            onUpdateSettings={handleUpdateCloak}
            onTriggerPanic={triggerPanic}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Wayfinder Web Utility</span>
          <span>
            Panic shortcut: {cloakSettings.panicKey === 'Backquote' ? 'Backtick (`)' : cloakSettings.panicKey}
          </span>
        </div>
      </footer>
    </div>
  );
}
