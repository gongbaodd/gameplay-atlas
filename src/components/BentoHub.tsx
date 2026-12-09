import { useMemo } from 'react';
import type { AtlasGame, AtlasSystemMeta } from '../types/atlas';
import { formatPlayerCount, formatPriceCNY, queryGames } from '../lib/queryGames';
import {
  formatCompactCount,
  formatGameTitle,
  getSystemLabel,
  getSystemMaterialIcon,
  type UILanguage,
} from '../lib/formatters';
import { GameCard } from './GameCard';
import { SafeImage } from './SafeImage';

interface BentoHubProps {
  games: AtlasGame[];
  systemsMeta: AtlasSystemMeta[];
  lang: UILanguage;
  onOpenDrawer: (game: AtlasGame) => void;
  onJumpSystem: (systemId: string) => void;
}

function pickGroupGames(
  games: AtlasGame[],
  targetSystems: string[],
  count: number,
  excludeSlugs: Set<string>
): AtlasGame[] {
  const candidates = queryGames(games, { sortBy: 'avg_players_desc' }).filter((g) =>
    g.systems.some((s) => targetSystems.includes(s))
  );
  const fresh = candidates.filter((g) => !excludeSlugs.has(g.slug));
  const picked = fresh.slice(0, count);
  if (picked.length < count) {
    for (const c of candidates) {
      if (picked.length >= count) break;
      if (!picked.some((p) => p.slug === c.slug)) {
        picked.push(c);
      }
    }
  }
  for (const p of picked) {
    excludeSlugs.add(p.slug);
  }
  return picked;
}

export function BentoHub({
  games,
  systemsMeta,
  lang,
  onOpenDrawer,
  onJumpSystem,
}: BentoHubProps) {
  const {
    combatGroup,
    automationGroup,
    hotDiscounts,
    survivalGroup,
    movementGroup,
    topReviewed,
  } = useMemo(() => {
    const used = new Set<string>();
    const combat = pickGroupGames(games, ['combat', 'exploration'], 3, used);
    const automation = pickGroupGames(games, ['automation', 'deckbuilding'], 2, used);
    const survival = pickGroupGames(games, ['survival', 'building'], 2, used);
    const movement = pickGroupGames(games, ['farming', 'movement'], 2, used);

    const hot = queryGames(games, {
      onSaleOnly: true,
      sortBy: 'discount_desc',
      limit: 8,
    });

    const reviewedActive = queryGames(games, {
      sortBy: 'reviews_desc',
      minAvgPlayers30d: 5000,
      limit: 3,
    });
    const reviewed =
      reviewedActive.length >= 3
        ? reviewedActive
        : queryGames(games, { sortBy: 'reviews_desc', limit: 3 });

    return {
      combatGroup: combat,
      automationGroup: automation,
      hotDiscounts: hot,
      survivalGroup: survival,
      movementGroup: movement,
      topReviewed: reviewed,
    };
  }, [games]);

  return (
    <div id="bento-hub" className="flex flex-col gap-gutter-xl">
      {/* Bento Row 1: Combat & Exploration | Automation & Deckbuilding | Hot CN Discounts */}
      <section
        aria-label="Top system bento sections and hot Steam China discounts"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
      >
        {/* Group 1: Combat & Exploration (5 cols) */}
        <div className="lg:col-span-5 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
              {lang === 'zh' ? '战斗与探索' : 'Combat & Exploration'}
            </h2>
            <button
              type="button"
              onClick={() => onJumpSystem('combat')}
              className="font-body text-label-md text-dark-primary hover:underline"
            >
              {lang === 'zh' ? '筛选战斗' : 'Filter Combat'}
            </button>
          </div>
          <div className="flex flex-col gap-gutter-md flex-1">
            {combatGroup[0] && (
              <GameCard
                game={combatGroup[0]}
                systemsMeta={systemsMeta}
                lang={lang}
                isHero
                onOpenDrawer={onOpenDrawer}
              />
            )}
            {combatGroup.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md flex-1">
                {combatGroup.slice(1, 3).map((g) => (
                  <GameCard
                    key={g.slug}
                    game={g}
                    systemsMeta={systemsMeta}
                    lang={lang}
                    onOpenDrawer={onOpenDrawer}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Group 2: Automation & Deckbuilding (4 cols) */}
        <div className="lg:col-span-4 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
              {lang === 'zh' ? '自动化与卡组构筑' : 'Automation & Deckbuilding'}
            </h2>
            <button
              type="button"
              onClick={() => onJumpSystem('automation')}
              className="font-body text-label-md text-dark-primary hover:underline"
            >
              {lang === 'zh' ? '筛选自动化' : 'Filter Automation'}
            </button>
          </div>
          <div className="flex flex-col gap-gutter-md flex-1">
            {automationGroup[0] && (
              <GameCard
                game={automationGroup[0]}
                systemsMeta={systemsMeta}
                lang={lang}
                isHero
                onOpenDrawer={onOpenDrawer}
              />
            )}
            {automationGroup[1] && (
              <GameCard
                game={automationGroup[1]}
                systemsMeta={systemsMeta}
                lang={lang}
                onOpenDrawer={onOpenDrawer}
              />
            )}
          </div>
        </div>

        {/* Group 3: Hot CN Discounts (3 cols, capped at top 8) */}
        <div className="lg:col-span-3 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-title-md text-dark-secondary"
              aria-hidden="true"
            >
              local_fire_department
            </span>
            <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
              {lang === 'zh' ? '国区热门折扣榜' : 'Hot CN Discounts'}
            </h2>
          </div>

          <ol className="flex flex-col gap-gutter-sm flex-1 justify-start">
            {hotDiscounts.map((g, idx) => {
              const title = formatGameTitle(g, lang);
              const fallbackImg = g.mechanics.find((m) => m.image)?.image ?? null;
              return (
                <li
                  key={g.slug}
                  className="flex items-center gap-gutter-sm px-2 py-1.5 rounded-md bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary/60 transition-colors duration-state-change"
                >
                  <span className="font-mono text-mono-sm text-dark-on-surface-variant w-5 text-center tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <SafeImage
                    src={g.headerImage}
                    fallbackSrc={fallbackImg}
                    alt={title}
                    className="w-14 h-9 rounded-sm object-cover shrink-0 bg-dark-surface-container-high"
                  />
                  <div className="min-w-0 flex-1">
                    {g.steamUrl ? (
                      <a
                        href={g.steamUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block font-headline text-label-md text-dark-on-surface hover:text-dark-primary truncate"
                      >
                        {title}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenDrawer(g)}
                        className="block w-full text-left font-headline text-label-md text-dark-on-surface hover:text-dark-primary truncate"
                      >
                        {title}
                      </button>
                    )}
                    {g.priceCN && (
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 tabular-nums">
                        <span className="px-1.5 py-0.5 rounded bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm font-bold">
                          -{g.priceCN.discountPercent}%
                        </span>
                        <span className="font-mono text-mono-sm text-dark-on-surface">
                          {formatPriceCNY(g.priceCN.final)}
                        </span>
                        <span className="font-mono text-mono-sm text-dark-on-surface-variant line-through">
                          {formatPriceCNY(g.priceCN.initial)}
                        </span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Bento Row 2: Survival & Colony Building | Farming & Movement */}
      <section
        aria-label="Survival and Farming bento sections"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
      >
        <div className="lg:col-span-7 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
              {lang === 'zh' ? '生存与基地建造' : 'Survival & Colony Building'}
            </h2>
            <button
              type="button"
              onClick={() => onJumpSystem('survival')}
              className="font-body text-label-md text-dark-primary hover:underline"
            >
              {lang === 'zh' ? '筛选生存' : 'Filter Survival'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md flex-1">
            {survivalGroup.map((g) => (
              <GameCard
                key={g.slug}
                game={g}
                systemsMeta={systemsMeta}
                lang={lang}
                onOpenDrawer={onOpenDrawer}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
              {lang === 'zh' ? '种田与移动操控' : 'Farming & Movement'}
            </h2>
            <button
              type="button"
              onClick={() => onJumpSystem('movement')}
              className="font-body text-label-md text-dark-primary hover:underline"
            >
              {lang === 'zh' ? '筛选移动' : 'Filter Movement'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md flex-1">
            {movementGroup.map((g) => (
              <GameCard
                key={g.slug}
                game={g}
                systemsMeta={systemsMeta}
                lang={lang}
                onOpenDrawer={onOpenDrawer}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Explore by Gameplay Atlas Systems */}
      <section
        id="mechanics-section"
        aria-label="Explore by Gameplay Atlas systems"
        className="flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
            {lang === 'zh' ? '按 Gameplay Atlas 28 大系统浏览' : 'Explore by Gameplay Atlas Systems'}
          </h2>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh' ? '点击任意系统筛选 Steam 国区游戏' : 'Click any system to filter Steam CN deals'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-gutter-sm">
          {systemsMeta.map((sys) => (
            <button
              key={sys.id}
              type="button"
              onClick={() => onJumpSystem(sys.id)}
              className="bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-primary rounded-md p-gutter-sm flex flex-col items-center justify-center gap-1.5 text-center transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg text-dark-primary" aria-hidden="true">
                {getSystemMaterialIcon(sys.id, sys.icon)}
              </span>
              <span className="font-body text-label-md text-dark-on-surface line-clamp-2">
                {getSystemLabel(sys.id, systemsMeta, lang)}
              </span>
              <span className="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                {sys.count} {lang === 'zh' ? '款' : 'games'}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Top Reviewed & Active on Steam CN */}
      <section
        id="reviews-section"
        aria-label="Top Steam reviews and 30-day average players"
        className="flex flex-col gap-gutter-md"
      >
        <h2 className="font-headline text-title-md text-dark-on-surface uppercase tracking-wide">
          {lang === 'zh' ? 'Steam 国区高分热玩榜' : 'Top Reviewed & Active on Steam CN'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
          {topReviewed.map((g) => {
            const title = formatGameTitle(g, lang);
            const fallbackImg = g.mechanics.find((m) => m.image)?.image ?? null;
            const primarySys = g.systems[0] ? getSystemLabel(g.systems[0], systemsMeta, lang) : 'Atlas';
            const badgeText = !g.priceCN
              ? 'Non-Steam'
              : !g.priceCN.availableInCN
                ? 'CN N/A'
                : g.priceCN.isFree
                  ? 'FREE'
                  : g.priceCN.discountPercent > 0
                    ? `-${g.priceCN.discountPercent}%`
                    : 'Base';

            const badgeClass =
              g.priceCN?.availableInCN && g.priceCN.discountPercent > 0
                ? 'bg-dark-secondary text-dark-on-secondary'
                : g.priceCN?.isFree
                  ? 'bg-dark-tertiary text-dark-on-tertiary'
                  : 'bg-dark-surface-container-high text-dark-on-surface-variant';

            const priceDisplay = !g.priceCN
              ? 'Non-Steam'
              : !g.priceCN.availableInCN
                ? 'CN N/A'
                : g.priceCN.isFree
                  ? 'Free'
                  : formatPriceCNY(g.priceCN.final);

            return (
              <article
                key={g.slug}
                className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-md">
                  <SafeImage
                    src={g.headerImage}
                    fallbackSrc={fallbackImg}
                    alt={title}
                    className="w-20 h-20 rounded-md object-cover shrink-0 bg-dark-surface-container-high"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="font-headline text-title-md text-dark-on-surface truncate">
                        {title}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-mono-sm font-bold tabular-nums shrink-0 ${badgeClass}`}
                      >
                        {badgeText}
                      </span>
                    </div>
                    <span className="block font-body text-body-sm text-dark-primary mb-1 truncate">
                      {primarySys} · {g.mechanicCount}{' '}
                      {lang === 'zh' ? '个机制' : 'Atlas Mechanics'}
                    </span>
                    <p className="font-mono text-mono-sm text-dark-tertiary tabular-nums">
                      {g.reviews
                        ? `${g.reviews.positivePercent}% · ${formatCompactCount(g.reviews.total)}`
                        : '—'}{' '}
                      ({formatPlayerCount(g.players?.avgPlayers30d)})
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-gutter-sm border-t border-dark-outline-variant">
                  <span className="font-mono text-mono-md text-dark-on-surface tabular-nums">
                    {priceDisplay}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDrawer(g)}
                    className="px-3 py-1.5 rounded-md bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary font-body text-label-md transition-colors duration-state-change"
                  >
                    {lang === 'zh' ? '查看机制详情' : 'Inspect Mechanics'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
