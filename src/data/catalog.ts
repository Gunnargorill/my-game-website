import cover2048 from '../assets/images/game_cover_2048_1796577780196.jpg';
import coverBreakout from '../assets/images/game_cover_breakout_1796577779973.jpg';
import coverMinesweeper from '../assets/images/game_cover_minesweeper_1796577779818.jpg';
import coverTetris from '../assets/images/game_cover_tetris_1796577780275.jpg';
import type { CloakPreset, GameMeta, QuickLinkItem } from '../types/portal';

export const GAMES_CATALOG: GameMeta[] = [
  {
    id: '2048',
    title: '2048 Grid',
    category: 'Puzzle',
    summary: 'Slide matching numbered tiles together to reach the 2048 keystone.',
    controls: 'Arrow keys, WASD, or swipe',
    coverImage: cover2048,
    accentColor: '#3B82F6',
    unitLabel: 'Best',
  },
  {
    id: 'tetris',
    title: 'Block Stack',
    category: 'Puzzle',
    summary: 'Rotate and drop geometric tetrominoes to clear full horizontal rows.',
    controls: 'Arrows move/rotate · Space hard drop',
    coverImage: coverTetris,
    accentColor: '#F59E0B',
    unitLabel: 'Best',
  },
  {
    id: 'minesweeper',
    title: 'Mine Grid',
    category: 'Strategy',
    summary: 'Deduce hidden mine coordinates from adjacent tile numbers without detonating.',
    controls: 'Left click reveal · Right click flag',
    coverImage: coverMinesweeper,
    accentColor: '#EF4444',
    unitLabel: 'Wins',
  },
  {
    id: 'breakout',
    title: 'Brick Breaker',
    category: 'Arcade',
    summary: 'Deflect the kinetic sphere with your paddle to shatter layered brick walls.',
    controls: 'Mouse or A/D / Left/Right arrows',
    coverImage: coverBreakout,
    accentColor: '#10B981',
    unitLabel: 'Best',
  },
  {
    id: 'snake',
    title: 'Grid Serpent',
    category: 'Arcade',
    summary: 'Guide an accelerating serpent across the arena while avoiding walls and tail.',
    controls: 'Arrow keys or WASD',
    accentColor: '#22C55E',
    unitLabel: 'Best',
  },
  {
    id: 'flappy',
    title: 'Aero Glide',
    category: 'Arcade',
    summary: 'Thread through vertical barrier gaps with timed upward impulses.',
    controls: 'Space, Up Arrow, or Click',
    accentColor: '#38BDF8',
    unitLabel: 'Best',
  },
  {
    id: 'dino',
    title: 'Horizon Dash',
    category: 'Arcade',
    summary: 'Sprint across the monochrome horizon, vaulting obstacles as pace climbs.',
    controls: 'Space/Up jump · Down duck',
    accentColor: '#A78BFA',
    unitLabel: 'Best',
  },
  {
    id: 'tictactoe',
    title: 'Tactical Noughts',
    category: 'Strategy',
    summary: 'Challenge an optimal minimax bot or play locally in two-player mode.',
    controls: 'Click any open square',
    accentColor: '#60A5FA',
    unitLabel: 'Wins',
  },
];

export const QUICK_PROXY_LINKS: QuickLinkItem[] = [
  {
    label: 'DuckDuckGo',
    url: 'https://html.duckduckgo.com/html/',
    category: 'Search',
    description: 'Lightweight HTML web search with zero tracking scripts.',
  },
  {
    label: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    category: 'Reference',
    description: 'Full encyclopedia articles, citations, and media browsing.',
  },
  {
    label: 'Archive.org',
    url: 'https://archive.org/',
    category: 'Library',
    description: 'Public digital library of books, software, and web history.',
  },
  {
    label: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/en-US/',
    category: 'Documentation',
    description: 'HTML, CSS, and JavaScript standards reference.',
  },
  {
    label: 'Project Gutenberg',
    url: 'https://www.gutenberg.org/',
    category: 'Reading',
    description: 'Over 70,000 free public domain eBooks.',
  },
  {
    label: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    category: 'News',
    description: 'Minimalist technology and engineering link aggregator.',
  },
];

function makeSvgFavicon(bg: string, letter: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${bg}"/><text x="16" y="22" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="18" fill="#ffffff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const CLOAK_PRESETS: CloakPreset[] = [
  {
    id: 'default',
    name: 'Wayfinder Default',
    tabTitle: 'Wayfinder — Unblocked Proxy & Instant Arcade',
    faviconHref: '',
  },
  {
    id: 'docs',
    name: 'Google Docs',
    tabTitle: 'Research Essay Draft - Google Docs',
    faviconHref: makeSvgFavicon('#2563EB', 'D'),
  },
  {
    id: 'canvas',
    name: 'Canvas Dashboard',
    tabTitle: 'Dashboard — Course Modules',
    faviconHref: makeSvgFavicon('#DC2626', 'C'),
  },
  {
    id: 'khan',
    name: 'Khan Academy',
    tabTitle: 'AP Calculus BC | Khan Academy',
    faviconHref: makeSvgFavicon('#059669', 'K'),
  },
  {
    id: 'wiki',
    name: 'Wikipedia',
    tabTitle: 'Cellular respiration - Wikipedia',
    faviconHref: makeSvgFavicon('#334155', 'W'),
  },
];
