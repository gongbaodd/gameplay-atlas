import type { AtlasSystemMeta, PriceBand, SortMode } from '../types/atlas';
import {
  getSystemLabel,
  getSystemMaterialIcon,
  SORT_MODE_LABELS,
  type UILanguage,
} from '../lib/formatters';

interface FilterToolbarProps {
  systemsMeta: AtlasSystemMeta[];
  totalGames: number;
  query: string;
  system: string;
  tag: string;
  mechanicId: string;
  priceBand: PriceBand;
  maxPriceCNY: number | undefined;
  onSaleOnly: boolean;
  sortBy: SortMode;
  limit: number | undefined;
  hasActiveFilter: boolean;
  lang: UILanguage;
  onSortChange: (sortBy: SortMode) => void;
  onPriceBandChange: (band: PriceBand) => void;
  onOnSaleToggle: (checked: boolean) => void;
  onSystemChange: (systemId: string) => void;
  onClearTag: () => void;
  onClearMaxPrice: () => void;
  onClearLimit: () => void;
  onClearMechanic: () => void;
  onResetAll: () => void;
}

const PRICE_BANDS: { id: PriceBand; labelEn: string; labelZh: string }[] = [
  { id: 'all', labelEn: 'All', labelZh: '全部价格' },
  { id: 'under_30', labelEn: 'Under ¥30', labelZh: '¥30 以下' },
  { id: 'under_80', labelEn: 'Under ¥80', labelZh: '¥80 以下' },
  { id: 'free', labelEn: 'Free', labelZh: '免费游玩' },
];

const SORT_MODES: SortMode[] = [
  'discount_desc',
  'avg_players_desc',
  'reviews_desc',
  'price_asc',
  'mechanics_desc',
];

export function FilterToolbar({
  systemsMeta,
  totalGames,
  query,
  system,
  tag,
  mechanicId,
  priceBand,
  maxPriceCNY,
  onSaleOnly,
  sortBy,
  limit,
  hasActiveFilter,
  lang,
  onSortChange,
  onPriceBandChange,
  onOnSaleToggle,
  onSystemChange,
  onClearTag,
  onClearMaxPrice,
  onClearLimit,
  onClearMechanic,
  onResetAll,
}: FilterToolbarProps) {
  const normalizedSystem = system.trim().toLowerCase();
  const isAllSystem =
    normalizedSystem === '' ||
    normalizedSystem === 'all' ||
    normalizedSystem === 'all systems';

  const hasExtraBadges =
    tag !== '' ||
    maxPriceCNY !== undefined ||
    limit !== undefined ||
    mechanicId !== '' ||
    query.trim() !== '';

  return (
    <section
      id="filter-toolbar"
      aria-label="Filter and sort controls"
      className="bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          {/* Sort Select */}
          <label htmlFor="sort-select" className="inline-flex items-center gap-gutter-sm">
            <span className="font-body text-label-md text-dark-on-surface-variant">
              {lang === 'zh' ? '排序:' : 'Sorted by:'}
            </span>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              className="rounded-md bg-dark-secondary text-dark-on-secondary border-none font-body text-label-md py-1.5 pl-3 pr-8 cursor-pointer focus:ring-2 focus:ring-dark-primary"
            >
              {SORT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {lang === 'zh' ? SORT_MODE_LABELS[mode].zh : SORT_MODE_LABELS[mode].en}
                </option>
              ))}
            </select>
          </label>

          {/* CNY Price Band Pills */}
          <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="CNY Price Bands">
            <span className="font-body text-label-md text-dark-on-surface-variant mr-1">
              {lang === 'zh' ? '国区价格:' : 'CNY Price:'}
            </span>
            {PRICE_BANDS.map((band) => {
              const active = priceBand === band.id;
              return (
                <button
                  key={band.id}
                  type="button"
                  data-price-band={band.id}
                  aria-pressed={active}
                  onClick={() => onPriceBandChange(band.id)}
                  className={`px-2.5 py-1 rounded font-body text-label-md transition-colors duration-state-change ${
                    active
                      ? 'bg-dark-surface-container-high text-dark-on-surface border border-dark-primary'
                      : 'text-dark-on-surface-variant hover:text-dark-on-surface border border-transparent'
                  }`}
                >
                  {lang === 'zh' ? band.labelZh : band.labelEn}
                </button>
              );
            })}
          </div>

          {/* On Sale Only Toggle */}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              id="on-sale-toggle"
              type="checkbox"
              checked={onSaleOnly}
              onChange={(e) => onOnSaleToggle(e.target.checked)}
              className="w-4 h-4 rounded bg-dark-surface-container border-dark-outline-variant text-dark-primary-container accent-dark-primary-container cursor-pointer"
            />
            <span className="font-body text-label-md text-dark-on-surface">
              {lang === 'zh' ? '仅看促销折扣' : 'On Sale Only'}
            </span>
          </label>
        </div>

        {hasActiveFilter && (
          <button
            id="reset-filters-btn"
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-primary font-body text-label-md hover:border-dark-primary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              restart_alt
            </span>
            <span>{lang === 'zh' ? '重置筛选' : 'Reset filters'}</span>
          </button>
        )}
      </div>

      {/* Removable Active Constraint Badges */}
      {hasExtraBadges && (
        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            {lang === 'zh' ? '已启用条件:' : 'Active constraints:'}
          </span>

          {mechanicId !== '' && (
            <button
              type="button"
              onClick={onClearMechanic}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-primary-container/20 border border-dark-primary text-dark-primary font-body text-body-sm hover:bg-dark-primary-container/30"
            >
              <span>
                {lang === 'zh' ? '机制:' : 'Mechanic:'} {mechanicId}
              </span>
              <span aria-hidden="true">×</span>
            </button>
          )}

          {tag !== '' && (
            <button
              type="button"
              onClick={onClearTag}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-primary-container/20 border border-dark-primary text-dark-primary font-body text-body-sm hover:bg-dark-primary-container/30"
            >
              <span>
                {lang === 'zh' ? '标签:' : 'Tag:'} {tag}
              </span>
              <span aria-hidden="true">×</span>
            </button>
          )}

          {maxPriceCNY !== undefined && (
            <button
              type="button"
              onClick={onClearMaxPrice}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-secondary/20 border border-dark-secondary text-dark-secondary font-mono text-mono-sm hover:bg-dark-secondary/30"
            >
              <span>Max ¥{maxPriceCNY}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}

          {limit !== undefined && (
            <button
              type="button"
              onClick={onClearLimit}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-mono text-mono-sm hover:border-dark-primary"
            >
              <span>Limit: {limit}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      )}

      {/* 28 Gameplay Atlas Systems Pills */}
      <div
        id="system-pills"
        role="group"
        aria-label="Gameplay Atlas Systems"
        className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant"
      >
        <button
          type="button"
          data-system-pill="all"
          aria-pressed={isAllSystem}
          onClick={() => onSystemChange('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-body text-label-md transition-colors duration-state-change ${
            isAllSystem
              ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary-container'
              : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-primary hover:text-dark-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            apps
          </span>
          <span>{lang === 'zh' ? '全部系统' : 'All Systems'}</span>
          <span className="font-mono text-mono-sm opacity-80 tabular-nums">{totalGames}</span>
        </button>

        {systemsMeta.map((sys) => {
          const active = normalizedSystem === sys.id.toLowerCase();
          return (
            <button
              key={sys.id}
              type="button"
              data-system-pill={sys.id}
              aria-pressed={active}
              onClick={() => onSystemChange(sys.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-body text-label-md transition-colors duration-state-change ${
                active
                  ? 'bg-dark-primary-container text-dark-on-primary-container border-dark-primary-container'
                  : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-primary hover:text-dark-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {getSystemMaterialIcon(sys.id, sys.icon)}
              </span>
              <span>{getSystemLabel(sys.id, systemsMeta, lang)}</span>
              <span className="font-mono text-mono-sm opacity-75 tabular-nums">{sys.count}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
