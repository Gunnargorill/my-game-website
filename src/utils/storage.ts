import type { BookmarkItem, CloakSettings, GameId, HighScoreMap } from '../types/portal';

const FAVORITES_KEY = 'wayfinder_favorites_v1';
const SCORES_KEY = 'wayfinder_highscores_v1';
const BOOKMARKS_KEY = 'wayfinder_bookmarks_v1';
const HISTORY_KEY = 'wayfinder_proxy_history_v1';
const CLOAK_KEY = 'wayfinder_cloak_v1';

export const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-wiki',
    label: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    createdAt: 1700000001000,
  },
  {
    id: 'bm-ddg',
    label: 'DuckDuckGo Search',
    url: 'https://html.duckduckgo.com/html/',
    createdAt: 1700000002000,
  },
  {
    id: 'bm-mdn',
    label: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/en-US/',
    createdAt: 1700000003000,
  },
  {
    id: 'bm-gutenberg',
    label: 'Project Gutenberg',
    url: 'https://www.gutenberg.org/',
    createdAt: 1700000004000,
  },
];

export const DEFAULT_CLOAK_SETTINGS: CloakSettings = {
  presetId: 'default',
  tabTitle: 'Wayfinder — Unblocked Proxy & Instant Arcade',
  faviconHref: '',
  panicKey: 'Escape',
  panicAction: 'study-screen',
  panicRedirectUrl: 'https://en.wikipedia.org/wiki/Cellular_respiration',
};

export function loadFavorites(): GameId[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return ['2048', 'tetris'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return ['2048', 'tetris'];
  }
}

export function saveFavorites(ids: GameId[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHighScores(): HighScoreMap {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveHighScore(gameId: GameId, score: number): HighScoreMap {
  const current = loadHighScores();
  const prev = current[gameId] ?? 0;
  if (score > prev) {
    const next = { ...current, [gameId]: score };
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    return next;
  }
  return current;
}

export function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_BOOKMARKS;
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export function saveBookmarks(items: BookmarkItem[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProxyHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function pushProxyHistory(url: string): string[] {
  const existing = loadProxyHistory().filter((item) => item !== url);
  const next = [url, ...existing].slice(0, 8);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearProxyHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function loadCloakSettings(): CloakSettings {
  try {
    const raw = localStorage.getItem(CLOAK_KEY);
    if (!raw) return DEFAULT_CLOAK_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_CLOAK_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_CLOAK_SETTINGS;
  }
}

export function saveCloakSettings(settings: CloakSettings): void {
  try {
    localStorage.setItem(CLOAK_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
