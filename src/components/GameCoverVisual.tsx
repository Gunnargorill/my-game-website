import { useState } from 'react';
import type { GameMeta } from '../types/portal';

interface GameCoverVisualProps {
  game: GameMeta;
}

function ProceduralCover({ game }: { game: GameMeta }) {
  if (game.id === 'snake') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" aria-hidden="true">
        <rect width="400" height="300" fill="#0F172A" />
        <g stroke="#1E293B" strokeWidth="1">
          {[60, 120, 180, 240].map((y) => (
            <line key={y} x1="0" y1={y} x2="400" y2={y} />
          ))}
          {[80, 160, 240, 320].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="300" />
          ))}
        </g>
        <rect x="88" y="188" width="44" height="44" rx="6" fill="#15803D" />
        <rect x="136" y="188" width="44" height="44" rx="6" fill="#16A34A" />
        <rect x="136" y="140" width="44" height="44" rx="6" fill="#22C55E" />
        <rect x="136" y="92" width="44" height="44" rx="6" fill="#22C55E" />
        <rect x="184" y="92" width="44" height="44" rx="6" fill="#4ADE80" />
        <circle cx="294" cy="114" r="14" fill="#F97316" />
      </svg>
    );
  }

  if (game.id === 'flappy') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" aria-hidden="true">
        <rect width="400" height="300" fill="#0F172A" />
        <rect x="180" y="0" width="52" height="92" rx="4" fill="#1E293B" stroke="#334155" />
        <rect x="180" y="198" width="52" height="102" rx="4" fill="#1E293B" stroke="#334155" />
        <rect x="310" y="0" width="52" height="130" rx="4" fill="#1E293B" stroke="#334155" />
        <rect x="310" y="230" width="52" height="70" rx="4" fill="#1E293B" stroke="#334155" />
        <path
          d="M 40 165 Q 85 120 128 148"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          opacity="0.6"
        />
        <rect x="108" y="132" width="32" height="24" rx="6" fill="#38BDF8" />
        <circle cx="131" cy="141" r="3" fill="#0F172A" />
      </svg>
    );
  }

  if (game.id === 'dino') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" aria-hidden="true">
        <rect width="400" height="300" fill="#0F172A" />
        <line x1="0" y1="224" x2="400" y2="224" stroke="#334155" strokeWidth="2" />
        <rect x="78" y="132" width="38" height="48" rx="4" fill="#A78BFA" />
        <rect x="98" y="122" width="28" height="22" rx="4" fill="#C4B5FD" />
        <rect x="246" y="176" width="22" height="48" rx="3" fill="#475569" />
        <rect x="234" y="190" width="12" height="20" rx="2" fill="#475569" />
        <rect x="268" y="186" width="12" height="20" rx="2" fill="#475569" />
        <rect x="330" y="188" width="18" height="36" rx="3" fill="#334155" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 400 300" className="w-full h-full" aria-hidden="true">
      <rect width="400" height="300" fill="#0F172A" />
      <g stroke="#334155" strokeWidth="4" strokeLinecap="round">
        <line x1="162" y1="54" x2="162" y2="246" />
        <line x1="238" y1="54" x2="238" y2="246" />
        <line x1="104" y1="114" x2="296" y2="114" />
        <line x1="104" y1="186" x2="296" y2="186" />
      </g>
      <g stroke="#3B82F6" strokeWidth="5" strokeLinecap="round">
        <line x1="116" y1="68" x2="144" y2="96" />
        <line x1="144" y1="68" x2="116" y2="96" />
        <line x1="186" y1="136" x2="214" y2="164" />
        <line x1="214" y1="136" x2="186" y2="164" />
      </g>
      <circle cx="272" cy="82" r="16" fill="none" stroke="#F8FAFC" strokeWidth="5" />
      <circle cx="130" cy="218" r="16" fill="none" stroke="#F8FAFC" strokeWidth="5" />
    </svg>
  );
}

export function GameCoverVisual({ game }: GameCoverVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (game.coverImage && !imgError) {
    return (
      <img
        src={game.coverImage}
        alt={`${game.title} game preview`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
    );
  }

  return <ProceduralCover game={game} />;
}
