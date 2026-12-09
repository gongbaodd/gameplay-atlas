import type { AtlasGame, AtlasSystemMeta } from '../types/atlas';
import { formatPriceCNY, formatPlayerCount } from '../lib/queryGames';
import {
  formatCompactCount,
  formatGameTitle,
  getSystemLabel,
  type UILanguage,
} from '../lib/formatters';
import { SafeImage } from './SafeImage';

interface GameCardProps {
  game: AtlasGame;
  systemsMeta: AtlasSystemMeta[];
  lang: UILanguage;
  isHero?: boolean;
  onOpenDrawer: (game: AtlasGame) => void;
}

export function GameCard({
  game,
  systemsMeta,
  lang,
  isHero = false,
  onOpenDrawer,
}: GameCardProps) {
  const shownMechs = game.mechanics.slice(0, 2);
  const extraCount = game.mechanics.length - shownMechs.length;
  const fallbackMechImage = game.mechanics.find((m) => m.image)?.image ?? null;
  const primarySystemId = game.systems[0] ?? '';
  const primarySystemLabel = primarySystemId
    ? getSystemLabel(primarySystemId, systemsMeta, lang)
    : 'Atlas';
  const title = formatGameTitle(game, lang);

  const renderStatusBadge = () => {
    const p = game.priceCN;
    if (game.steamAppId === null || p === null) {
      return (
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-dark-surface-container-lowest/95 border border-dark-outline-variant text-dark-on-surface-variant font-mono text-mono-sm">
          Non-Steam
        </span>
      );
    }
    if (!p.availableInCN) {
      return (
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-dark-error-container text-dark-on-error-container font-mono text-mono-sm">
          CN N/A
        </span>
      );
    }
    if (p.isFree) {
      return (
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-dark-tertiary text-dark-on-tertiary font-mono text-mono-sm font-bold">
          FREE
        </span>
      );
    }
    if (p.discountPercent > 0) {
      return (
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm font-bold tabular-nums">
          -{p.discountPercent}%
        </span>
      );
    }
    return (
      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-dark-surface-container-lowest/90 text-dark-on-surface-variant font-mono text-mono-sm">
        {lang === 'zh' ? '原价' : 'Base Price'}
      </span>
    );
  };

  const renderPriceBlock = () => {
    const p = game.priceCN;
    if (game.steamAppId === null || p === null) {
      return (
        <span className="font-mono text-mono-sm text-dark-on-surface-variant">
          {lang === 'zh' ? '非 Steam' : 'Non-Steam'}
        </span>
      );
    }
    if (!p.availableInCN) {
      return (
        <span className="font-mono text-mono-sm text-dark-error">
          CN N/A
        </span>
      );
    }
    if (p.isFree) {
      return (
        <span className="font-mono text-mono-md text-dark-tertiary">
          {lang === 'zh' ? '免费' : 'Free'}
        </span>
      );
    }
    return (
      <div className="flex items-baseline gap-1.5 tabular-nums">
        <span className="font-mono text-mono-md text-dark-on-surface">
          {formatPriceCNY(p.final)}
        </span>
        {p.discountPercent > 0 && (
          <span className="font-mono text-mono-sm text-dark-on-surface-variant line-through">
            {formatPriceCNY(p.initial)}
          </span>
        )}
      </div>
    );
  };

  return (
    <article className="bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary/60 rounded-md overflow-hidden flex flex-col justify-between h-full transition-colors duration-state-change">
      <div>
        <div
          className={`relative ${isHero ? 'aspect-[16/9]' : 'aspect-[16/10]'} bg-dark-surface-container-high`}
        >
          <SafeImage
            src={game.headerImage}
            fallbackSrc={fallbackMechImage}
            alt={title}
            className="block w-full h-full object-cover"
          />
          {renderStatusBadge()}
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-dark-surface-container-lowest/90 text-dark-primary font-body text-body-sm max-w-[60%] truncate">
            {primarySystemLabel}
          </span>
        </div>

        <div className="p-gutter-sm flex flex-col gap-2">
          <h3
            className={`font-headline ${isHero ? 'text-title-lg' : 'text-title-md'} text-dark-on-surface text-balance line-clamp-2`}
          >
            {title}
          </h3>

          {/* Three Steam CN Metrics Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-y border-dark-outline-variant">
            <div className="inline-flex items-center gap-1 text-dark-on-surface-variant tabular-nums">
              <span className="material-symbols-outlined text-body-md text-dark-primary" aria-hidden="true">
                group
              </span>
              <span className="font-mono text-mono-sm">
                {formatPlayerCount(game.players?.avgPlayers30d)}
              </span>
            </div>

            <span className="font-mono text-mono-sm text-dark-tertiary tabular-nums">
              {game.reviews
                ? `${game.reviews.positivePercent}% · ${formatCompactCount(game.reviews.total)}`
                : '—'}
            </span>

            {renderPriceBlock()}
          </div>

          {/* Clickable Gameplay Atlas Mechanic Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {shownMechs.map((m) => (
              <a
                key={m.id}
                href={m.atlasUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dark-surface-container-high text-dark-on-surface-variant hover:text-dark-primary font-body text-body-sm transition-colors duration-state-change max-w-full"
              >
                <span className="truncate">{lang === 'zh' ? m.nameZh : m.nameEn}</span>
                <span className="material-symbols-outlined text-body-sm shrink-0" aria-hidden="true">
                  open_in_new
                </span>
              </a>
            ))}

            {extraCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenDrawer(game)}
                className="px-2 py-0.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-primary hover:border-dark-primary font-mono text-mono-sm tabular-nums"
              >
                +{extraCount} {lang === 'zh' ? '更多' : 'more'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dual Action Footer */}
      <div className="px-gutter-sm pb-gutter-sm pt-1 flex items-center gap-2">
        {game.steamUrl ? (
          <a
            href={game.steamUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary font-body text-label-md whitespace-nowrap transition-colors duration-state-change"
          >
            <span>Steam CN</span>
            <span className="material-symbols-outlined text-body-sm shrink-0" aria-hidden="true">
              open_in_new
            </span>
          </a>
        ) : (
          <span
            aria-disabled="true"
            className="min-w-0 flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-dark-surface-container-high text-dark-on-surface-variant/60 font-body text-label-md whitespace-nowrap cursor-not-allowed select-none"
          >
            <span>{lang === 'zh' ? '非 Steam' : 'Not on Steam'}</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => onOpenDrawer(game)}
          className="min-w-0 flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary font-body text-label-md whitespace-nowrap transition-colors duration-state-change"
        >
          <span>{lang === 'zh' ? '玩法机制' : 'Mechanics'}</span>
          <span className="material-symbols-outlined text-body-sm shrink-0" aria-hidden="true">
            extension
          </span>
        </button>
      </div>
    </article>
  );
}
