export type PortalView = 'proxy' | 'games' | 'bookmarks' | 'cloak';

export type GameCategory = 'All' | 'Arcade' | 'Puzzle' | 'Strategy' | 'Favorites';

export type GameId =
  | '2048'
  | 'snake'
  | 'tetris'
  | 'breakout'
  | 'minesweeper'
  | 'flappy'
  | 'tictactoe'
  | 'dino';

export interface GameMeta {
  id: GameId;
  title: string;
  category: Exclude<GameCategory, 'All' | 'Favorites'>;
  summary: string;
  controls: string;
  coverImage?: string;
  accentColor: string;
  unitLabel: string;
}

export interface BookmarkItem {
  id: string;
  label: string;
  url: string;
  createdAt: number;
}

export interface QuickLinkItem {
  label: string;
  url: string;
  category: string;
  description: string;
}

export interface CloakPreset {
  id: string;
  name: string;
  tabTitle: string;
  faviconHref: string;
}

export interface CloakSettings {
  presetId: string;
  tabTitle: string;
  faviconHref: string;
  panicKey: 'Escape' | 'Backquote' | 'F9';
  panicAction: 'study-screen' | 'redirect';
  panicRedirectUrl: string;
}

export type HighScoreMap = Partial<Record<GameId, number>>;
