import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AtlasGame,
  AtlasMeta,
  AtlasSystemMeta,
  PriceBand,
  QueryGamesOptions,
  SortMode,
} from './types/atlas';
import { queryGames } from './lib/queryGames';
import { registerWebMcpTools } from './webmcp/registerTools';
import { getSystemLabel, SORT_MODE_LABELS, type UILanguage } from './lib/formatters';
import { Header } from './components/Header';
import { LeftRail } from './components/LeftRail';
import { HeroStats } from './components/HeroStats';
import { FilterToolbar } from './components/FilterToolbar';
import { BentoHub } from './components/BentoHub';
import { FilteredGrid } from './components/FilteredGrid';
import { MechanicsDrawer } from './components/MechanicsDrawer';

interface FilterState {
  query: string;
  system: string;
  tag: string;
  mechanicId: string;
  priceBand: PriceBand;
  maxPriceCNY: number | undefined;
  onSaleOnly: boolean;
  sortBy: SortMode;
  limit: number | undefined;
  forceFilteredView: boolean;
}

const DEFAULT_FILTERS: FilterState = {
  query: '',
  system: 'all',
  tag: '',
  mechanicId: '',
  priceBand: 'all',
  maxPriceCNY: undefined,
  onSaleOnly: false,
  sortBy: 'discount_desc',
  limit: undefined,
  forceFilteredView: false,
};

export function App() {
  const [games, setGames] = useState<AtlasGame[]>([]);
  const [meta, setMeta] = useState<AtlasMeta | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [lang, setLang] = useState<UILanguage>('en');
  const [drawerGame, setDrawerGame] = useState<AtlasGame | null>(null);

  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  useEffect(() => {
    const el = shellRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el && 'inert' in el) {
      el.inert = drawerGame !== null;
    }
  }, [drawerGame]);

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const baseUrl = import.meta.env.BASE_URL || './';
        const [dealsRes, metaRes] = await Promise.all([
          fetch(`${baseUrl}data/atlas-deals.json`),
          fetch(`${baseUrl}data/meta.json`),
        ]);
        if (!dealsRes.ok) {
          throw new Error(`Failed to load atlas-deals.json (${dealsRes.status})`);
        }
        if (!metaRes.ok) {
          throw new Error(`Failed to load meta.json (${metaRes.status})`);
        }
        const [dealsJson, metaJson] = (await Promise.all([
          dealsRes.json(),
          metaRes.json(),
        ])) as [AtlasGame[], AtlasMeta];
        if (!cancelled) {
          setGames(Array.isArray(dealsJson) ? dealsJson : []);
          setMeta(metaJson);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load catalog data');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  const systemsMeta: AtlasSystemMeta[] = useMemo(() => meta?.systems ?? [], [meta]);

  const isFilteredView = useMemo(() => {
    const normSys = filters.system.trim().toLowerCase();
    const hasSystem = normSys !== '' && normSys !== 'all' && normSys !== 'all systems';
    return (
      filters.query.trim() !== '' ||
      hasSystem ||
      filters.tag.trim() !== '' ||
      filters.mechanicId.trim() !== '' ||
      filters.priceBand !== 'all' ||
      filters.maxPriceCNY !== undefined ||
      filters.onSaleOnly ||
      filters.sortBy !== 'discount_desc' ||
      filters.limit !== undefined ||
      filters.forceFilteredView
    );
  }, [filters]);

  const filteredGames = useMemo(() => {
    if (!isFilteredView) return [];
    return queryGames(games, {
      query: filters.query || undefined,
      system: filters.system,
      tag: filters.tag || undefined,
      mechanicId: filters.mechanicId || undefined,
      priceBand: filters.priceBand,
      maxPriceCNY: filters.maxPriceCNY,
      onSaleOnly: filters.onSaleOnly,
      sortBy: filters.sortBy,
      limit: filters.limit,
    });
  }, [games, filters, isFilteredView]);

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (filters.query.trim()) parts.push(`Search: "${filters.query.trim()}"`);
    const normSys = filters.system.trim().toLowerCase();
    if (normSys !== '' && normSys !== 'all' && normSys !== 'all systems') {
      parts.push(`System: ${getSystemLabel(filters.system, systemsMeta, lang)}`);
    }
    if (filters.tag) parts.push(`Tag: ${filters.tag}`);
    if (filters.mechanicId) parts.push(`Mechanic: ${filters.mechanicId}`);
    if (filters.priceBand !== 'all') parts.push(`Price: ${filters.priceBand}`);
    if (filters.maxPriceCNY !== undefined) parts.push(`Max ¥${filters.maxPriceCNY}`);
    if (filters.onSaleOnly) parts.push('On Sale Only');
    if (filters.sortBy !== 'discount_desc') {
      parts.push(`Sort: ${lang === 'zh' ? SORT_MODE_LABELS[filters.sortBy].zh : SORT_MODE_LABELS[filters.sortBy].en}`);
    }
    if (filters.limit !== undefined) parts.push(`Limit: ${filters.limit}`);
    return parts;
  }, [filters, systemsMeta, lang]);

  const handleResetAll = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleJumpSystem = useCallback((systemId: string) => {
    setFilters((prev) => ({
      ...prev,
      system: systemId,
      forceFilteredView: true,
    }));
    document.getElementById('filter-toolbar')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerGame(null);
  }, []);

  const handleSyncUI = useCallback(
    (options: QueryGamesOptions) => {
      const rawSystem = options.system?.trim() ?? '';
      let normalizedSystem = 'all';
      if (
        rawSystem !== '' &&
        rawSystem.toLowerCase() !== 'all' &&
        rawSystem.toLowerCase() !== 'all systems'
      ) {
        const matchedSys = systemsMeta.find(
          (s) =>
            s.id.toLowerCase() === rawSystem.toLowerCase() ||
            s.nameEn.toLowerCase() === rawSystem.toLowerCase() ||
            s.nameZh === rawSystem
        );
        normalizedSystem = matchedSys ? matchedSys.id : rawSystem.toLowerCase();
      }

      setFilters({
        query: options.query ?? '',
        system: normalizedSystem,
        tag: options.tag ?? '',
        mechanicId: options.mechanicId ?? '',
        priceBand: options.priceBand ?? 'all',
        maxPriceCNY: options.maxPriceCNY,
        onSaleOnly: options.onSaleOnly ?? false,
        sortBy: options.sortBy ?? 'discount_desc',
        limit: options.limit,
        forceFilteredView: true,
      });
    },
    [systemsMeta]
  );

  useEffect(() => {
    if (games.length === 0) return;
    const reg = registerWebMcpTools({
      games,
      meta,
      onSyncUI: handleSyncUI,
    });
    return () => {
      reg.cleanup();
    };
  }, [games, meta, handleSyncUI]);

  return (
    <>
      <div ref={shellRef} className="min-h-screen flex flex-col">
        <a href="#main-heading" className="skip-link">
          {lang === 'zh' ? '跳至主要内容' : 'Skip to main content'}
        </a>

        <Header
          meta={meta}
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'en' ? 'zh' : 'en'))}
        />

        <div id="top" className="flex-1 flex min-w-0">
          <LeftRail lang={lang} />

          <main className="flex-1 min-w-0 max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-xl">
            <HeroStats
              games={games}
              meta={meta}
              searchQuery={filters.query}
              activeMechanicId={filters.mechanicId}
              lang={lang}
              onSearchChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
              onSelectMechanic={(mechId) =>
                setFilters((prev) => ({
                  ...prev,
                  mechanicId: mechId,
                  forceFilteredView: mechId !== '',
                }))
              }
            />

            <FilterToolbar
              systemsMeta={systemsMeta}
              totalGames={meta?.totalGames ?? games.length}
              query={filters.query}
              system={filters.system}
              tag={filters.tag}
              mechanicId={filters.mechanicId}
              priceBand={filters.priceBand}
              maxPriceCNY={filters.maxPriceCNY}
              onSaleOnly={filters.onSaleOnly}
              sortBy={filters.sortBy}
              limit={filters.limit}
              hasActiveFilter={isFilteredView}
              lang={lang}
              onSortChange={(sortBy) =>
                setFilters((prev) => ({ ...prev, sortBy, forceFilteredView: true }))
              }
              onPriceBandChange={(priceBand) =>
                setFilters((prev) => ({ ...prev, priceBand }))
              }
              onOnSaleToggle={(onSaleOnly) =>
                setFilters((prev) => ({ ...prev, onSaleOnly }))
              }
              onSystemChange={(system) =>
                setFilters((prev) => ({
                  ...prev,
                  system,
                  forceFilteredView: system !== 'all',
                }))
              }
              onClearTag={() =>
                setFilters((prev) => ({ ...prev, tag: '', forceFilteredView: false }))
              }
              onClearMaxPrice={() =>
                setFilters((prev) => ({ ...prev, maxPriceCNY: undefined, forceFilteredView: false }))
              }
              onClearLimit={() =>
                setFilters((prev) => ({ ...prev, limit: undefined, forceFilteredView: false }))
              }
              onClearMechanic={() =>
                setFilters((prev) => ({ ...prev, mechanicId: '', forceFilteredView: false }))
              }
              onResetAll={handleResetAll}
            />

            {loading ? (
              <div
                aria-busy="true"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-72 rounded-md bg-dark-surface-container-low border border-dark-outline-variant animate-pulse"
                  />
                ))}
              </div>
            ) : error ? (
              <div
                role="alert"
                className="bg-dark-error-container/20 border border-dark-error rounded-lg p-gutter-lg text-dark-error font-body text-body-md"
              >
                {error}
              </div>
            ) : isFilteredView ? (
              <FilteredGrid
                games={filteredGames}
                systemsMeta={systemsMeta}
                activeFilterSummary={activeFilterSummary}
                lang={lang}
                onOpenDrawer={setDrawerGame}
                onResetAll={handleResetAll}
              />
            ) : (
              <BentoHub
                games={games}
                systemsMeta={systemsMeta}
                lang={lang}
                onOpenDrawer={setDrawerGame}
                onJumpSystem={handleJumpSystem}
              />
            )}
          </main>
        </div>

        <footer className="border-t border-dark-outline-variant bg-dark-surface-container-lowest py-gutter-lg px-gutter-md lg:px-gutter-lg">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-lg text-dark-primary" aria-hidden="true">
                stadia_controller
              </span>
              <span className="font-headline text-label-lg text-dark-on-surface">
                SteamVault × Gameplay Atlas
              </span>
              <span className="font-mono text-body-sm text-dark-on-surface-variant tabular-nums">
                {meta?.totalGames ?? games.length} Games ·{' '}
                {meta?.totalMechanics ?? games.reduce((a, g) => a + g.mechanicCount, 0)} Mechanics ·{' '}
                {meta?.totalSystems ?? 28} Systems
              </span>
            </div>
            <span className="font-body text-body-sm text-dark-on-surface-variant">
              {lang === 'zh'
                ? 'Steam 中国区 (CNY ¥) 实时定价与 30 日玩家统计'
                : 'Steam China (CNY ¥) pricing & 30d player stats'}
            </span>
          </div>
        </footer>
      </div>

      <MechanicsDrawer
        game={drawerGame}
        systemsMeta={systemsMeta}
        lang={lang}
        onClose={handleCloseDrawer}
      />
    </>
  );
}

export default App;
