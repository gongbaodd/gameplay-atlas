import { useMemo } from 'react';
import type { AtlasGame, AtlasMechanicRef, AtlasMeta } from '../types/atlas';
import { formatPriceCNY } from '../lib/queryGames';
import type { UILanguage } from '../lib/formatters';

interface HeroStatsProps {
  games: AtlasGame[];
  meta: AtlasMeta | null;
  searchQuery: string;
  activeMechanicId: string;
  lang: UILanguage;
  onSearchChange: (value: string) => void;
  onSelectMechanic: (mechanicId: string) => void;
}

export function HeroStats({
  games,
  meta,
  searchQuery,
  activeMechanicId,
  lang,
  onSearchChange,
  onSelectMechanic,
}: HeroStatsProps) {
  const stats = useMemo(() => {
    const totalGames = meta?.totalGames ?? games.length;
    const totalMechanics = meta?.totalMechanics ?? games.reduce((acc, g) => acc + g.mechanicCount, 0);
    const totalSystems = meta?.totalSystems ?? 28;

    let maxDiscount = 0;
    let lowestPaidCN: number | null = null;
    let peakAvgPlayers = 0;

    for (const g of games) {
      if (g.priceCN?.availableInCN) {
        if (g.priceCN.discountPercent > maxDiscount) {
          maxDiscount = g.priceCN.discountPercent;
        }
        if (!g.priceCN.isFree && g.priceCN.final > 0) {
          if (lowestPaidCN === null || g.priceCN.final < lowestPaidCN) {
            lowestPaidCN = g.priceCN.final;
          }
        }
      }
      if (g.players?.avgPlayers30d != null && g.players.avgPlayers30d > peakAvgPlayers) {
        peakAvgPlayers = g.players.avgPlayers30d;
      }
    }

    const onSaleCount =
      meta?.onSaleCount ??
      games.filter((g) => g.priceCN?.availableInCN && g.priceCN.discountPercent > 0).length;

    return {
      totalGames,
      totalMechanics,
      totalSystems,
      maxDiscount,
      onSaleCount,
      lowestPaidStr: lowestPaidCN !== null ? formatPriceCNY(lowestPaidCN) : '¥0.00',
      peakPlayersStr:
        peakAvgPlayers >= 1000
          ? `${(peakAvgPlayers / 1000).toFixed(1)}k`
          : peakAvgPlayers > 0
            ? String(peakAvgPlayers)
            : '—',
    };
  }, [games, meta]);

  const trendingMechanics = useMemo<AtlasMechanicRef[]>(() => {
    const counts = new Map<string, { mech: AtlasMechanicRef; count: number }>();
    for (const g of games) {
      for (const m of g.mechanics) {
        const entry = counts.get(m.id);
        if (entry) {
          entry.count += 1;
        } else {
          counts.set(m.id, { mech: m, count: 1 });
        }
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.mech.nameEn.localeCompare(b.mech.nameEn))
      .slice(0, 4)
      .map((item) => item.mech);
  }, [games]);

  return (
    <section
      aria-label="Hero and live Gameplay Atlas statistics"
      className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center"
    >
      <div className="lg:col-span-7 flex flex-col gap-gutter-md min-w-0">
        <span className="font-mono text-label-md text-dark-primary tracking-wider uppercase tabular-nums">
          {stats.totalGames} {lang === 'zh' ? '款游戏' : 'GAMES'} · {stats.totalMechanics}{' '}
          {lang === 'zh' ? '个机制' : 'MECHANICS'} · {stats.totalSystems}{' '}
          {lang === 'zh' ? '个系统' : 'SYSTEMS'}
        </span>

        <h1
          id="main-heading"
          tabIndex={-1}
          className="font-headline text-display-lg-mobile lg:text-display-lg text-dark-on-surface text-balance uppercase focus:outline-none"
        >
          {lang === 'zh'
            ? '按玩法机制探索 Steam 国区折扣'
            : 'Steam China Deals by Gameplay Mechanics'}
        </h1>

        <p className="font-body text-body-md text-dark-on-surface-variant text-pretty max-w-xl">
          {lang === 'zh'
            ? '实时对比 Steam 中国区 (CNY ¥) 折扣价格、30日平均在线人数与 Gameplay Atlas 28 大玩法系统机制。'
            : 'Compare live Steam China (CNY ¥) discounts, 30-day average player counts, and collected Gameplay Atlas mechanics across 28 game systems.'}
        </p>

        <form
          id="hero-search-form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            document.getElementById('filter-toolbar')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="flex items-center w-full max-w-xl bg-dark-surface-container-low border border-dark-outline-variant rounded-md px-gutter-md py-gutter-sm focus-within:border-dark-primary transition-colors duration-state-change"
        >
          <label htmlFor="search-input" className="sr-only">
            {lang === 'zh'
              ? '搜索游戏中文/英文标题、玩法系统、标签或机制'
              : 'Search bilingual game titles, systems, tags, or mechanics'}
          </label>
          <input
            id="search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              lang === 'zh'
                ? '搜索中文/英文游戏名、系统、标签或机制...'
                : 'Search title (English/中文), system, tag, or mechanic...'
            }
            className="w-full min-w-0 bg-transparent border-none p-0 text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none"
          />
          {searchQuery !== '' && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={lang === 'zh' ? '清空搜索' : 'Clear search'}
              className="ml-2 inline-flex items-center justify-center text-dark-on-surface-variant hover:text-dark-on-surface"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          )}
          <button
            type="submit"
            aria-label={lang === 'zh' ? '搜索' : 'Search'}
            className="ml-gutter-sm inline-flex items-center justify-center text-dark-on-surface-variant hover:text-dark-primary"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              search
            </span>
          </button>
        </form>

        {trendingMechanics.length > 0 && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-body-sm text-dark-on-surface-variant">
              {lang === 'zh' ? '热门机制:' : 'Trending Mechanics:'}
            </span>
            {trendingMechanics.map((m) => {
              const isSelected = activeMechanicId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectMechanic(isSelected ? '' : m.id);
                    if (!isSelected) {
                      document.getElementById('filter-toolbar')?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className={`px-2.5 py-1 rounded border font-body text-body-sm transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary-container'
                      : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-primary hover:text-dark-primary'
                  }`}
                >
                  #{lang === 'zh' ? m.nameZh : m.nameEn}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
          <a
            href="#bento-hub"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary font-body text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              deployed_code
            </span>
            <span>{lang === 'zh' ? '探索 Bento 折扣' : 'Explore Bento Deals'}</span>
          </a>
          <a
            href="#filter-toolbar"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary font-body text-label-lg transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              tune
            </span>
            <span>{lang === 'zh' ? '筛选与排序 (CNY)' : 'Filter & Sort (CNY)'}</span>
          </a>
        </div>
      </div>

      {/* 2x2 Bento Stat Grid */}
      <div className="lg:col-span-5 grid grid-cols-2 gap-gutter-md">
        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="material-symbols-outlined text-title-lg text-dark-primary" aria-hidden="true">
            extension
          </span>
          <span className="font-mono text-headline-md text-dark-on-surface tabular-nums">
            {stats.totalGames} / {stats.totalMechanics}
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh' ? '收录游戏 / 机制数' : 'Atlas Games & Mechanics'}
          </span>
        </div>

        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="material-symbols-outlined text-title-lg text-dark-secondary" aria-hidden="true">
            percent
          </span>
          <span className="font-mono text-headline-md text-dark-secondary tabular-nums">
            -{stats.maxDiscount}% OFF
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh'
              ? `国区最高折扣 · ${stats.onSaleCount} 款促销`
              : `Top CN Sale · ${stats.onSaleCount} On Sale`}
          </span>
        </div>

        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="material-symbols-outlined text-title-lg text-dark-tertiary" aria-hidden="true">
            currency_yen
          </span>
          <span className="font-mono text-headline-md text-dark-on-surface tabular-nums">
            {stats.lowestPaidStr}
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh' ? '国区最低付费价' : 'Lowest Paid CN Deal'}
          </span>
        </div>

        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
          <span className="material-symbols-outlined text-title-lg text-dark-primary" aria-hidden="true">
            group
          </span>
          <span className="font-mono text-headline-md text-dark-on-surface tabular-nums">
            {stats.peakPlayersStr}
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh' ? '30日最高平均在线' : 'Peak 30d Avg Players'}
          </span>
        </div>
      </div>
    </section>
  );
}
