import type { AtlasGame, AtlasSystemMeta } from '../types/atlas';
import type { UILanguage } from '../lib/formatters';
import { GameCard } from './GameCard';

interface FilteredGridProps {
  games: AtlasGame[];
  systemsMeta: AtlasSystemMeta[];
  activeFilterSummary: string[];
  lang: UILanguage;
  onOpenDrawer: (game: AtlasGame) => void;
  onResetAll: () => void;
}

export function FilteredGrid({
  games,
  systemsMeta,
  activeFilterSummary,
  lang,
  onOpenDrawer,
  onResetAll,
}: FilteredGridProps) {
  return (
    <section id="filtered-results-section" aria-label="Filtered Steam China games" className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-headline-md text-dark-on-surface">
          <span id="filtered-count" className="tabular-nums text-dark-primary">
            {games.length}
          </span>{' '}
          {lang === 'zh' ? '款符合条件的 Steam 国区游戏' : 'Matching Steam CN Games'}
        </h2>
      </div>

      {games.length === 0 ? (
        <div className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md">
          <span className="material-symbols-outlined text-display-lg text-dark-on-surface-variant" aria-hidden="true">
            search_off
          </span>
          <div className="flex flex-col gap-1 max-w-md">
            <h3 className="font-headline text-title-lg text-dark-on-surface">
              {lang === 'zh'
                ? '0 款 Steam 国区游戏符合当前筛选'
                : '0 Steam CN games match your filters'}
            </h3>
            {activeFilterSummary.length > 0 && (
              <p className="font-body text-body-sm text-dark-on-surface-variant">
                {lang === 'zh' ? '当前筛选条件: ' : 'Active filters: '}
                {activeFilterSummary.join(' · ')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary font-body text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              restart_alt
            </span>
            <span>{lang === 'zh' ? '重置全部筛选' : 'Reset all filters'}</span>
          </button>
        </div>
      ) : (
        <div
          id="filtered-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch"
        >
          {games.map((game) => (
            <GameCard
              key={game.slug}
              game={game}
              systemsMeta={systemsMeta}
              lang={lang}
              onOpenDrawer={onOpenDrawer}
            />
          ))}
        </div>
      )}
    </section>
  );
}
