import type { AtlasGame, QueryGamesOptions, SortMode } from '../types/atlas';

export function formatPriceCNY(fen: number): string {
  if (!Number.isFinite(fen)) return '¥0.00';
  return `¥${(fen / 100).toFixed(2)}`;
}

export function formatPlayerCount(count: number | null | undefined): string {
  if (count == null || !Number.isFinite(count)) {
    return '—';
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(2)}M avg`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k avg`;
  }
  return `${Math.round(count)} avg`;
}

export function findGame(
  games: AtlasGame[],
  ref: { slug?: string; name?: string; steamAppId?: number }
): AtlasGame | undefined {
  if (!ref) return undefined;

  if (ref.steamAppId != null) {
    const byAppId = games.find((g) => g.steamAppId === ref.steamAppId);
    if (byAppId) return byAppId;
  }

  if (ref.slug && ref.slug.trim() !== '') {
    const targetSlug = ref.slug.trim().toLowerCase();
    const bySlug = games.find((g) => g.slug.toLowerCase() === targetSlug);
    if (bySlug) return bySlug;
  }

  if (ref.name && ref.name.trim() !== '') {
    const targetName = ref.name.trim().toLowerCase();
    const byName = games.find(
      (g) =>
        g.name.trim().toLowerCase() === targetName ||
        (g.nameZh != null && g.nameZh.trim().toLowerCase() === targetName)
    );
    if (byName) return byName;
  }

  return undefined;
}

function getAvailableFinalPrice(game: AtlasGame): number {
  return game.priceCN?.availableInCN ? game.priceCN.final : Number.POSITIVE_INFINITY;
}

function compareNumbersAsc(a: number, b: number): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareGames(a: AtlasGame, b: AtlasGame, sortBy: SortMode): number {
  switch (sortBy) {
    case 'discount_desc': {
      const diff = (b.priceCN?.discountPercent ?? -1) - (a.priceCN?.discountPercent ?? -1);
      if (diff !== 0) return diff;
      const priceDiff = compareNumbersAsc(getAvailableFinalPrice(a), getAvailableFinalPrice(b));
      if (priceDiff !== 0) return priceDiff;
      const mechDiff = b.mechanicCount - a.mechanicCount;
      if (mechDiff !== 0) return mechDiff;
      return a.slug.localeCompare(b.slug);
    }
    case 'avg_players_desc': {
      const diff = (b.players?.avgPlayers30d ?? -1) - (a.players?.avgPlayers30d ?? -1);
      if (diff !== 0) return diff;
      const mechDiff = b.mechanicCount - a.mechanicCount;
      if (mechDiff !== 0) return mechDiff;
      return a.slug.localeCompare(b.slug);
    }
    case 'reviews_desc': {
      const diff = (b.reviews?.positivePercent ?? -1) - (a.reviews?.positivePercent ?? -1);
      if (diff !== 0) return diff;
      const totalDiff = (b.reviews?.total ?? -1) - (a.reviews?.total ?? -1);
      if (totalDiff !== 0) return totalDiff;
      return a.slug.localeCompare(b.slug);
    }
    case 'price_asc': {
      const priceDiff = compareNumbersAsc(getAvailableFinalPrice(a), getAvailableFinalPrice(b));
      if (priceDiff !== 0) return priceDiff;
      const discDiff = (b.priceCN?.discountPercent ?? -1) - (a.priceCN?.discountPercent ?? -1);
      if (discDiff !== 0) return discDiff;
      return a.slug.localeCompare(b.slug);
    }
    case 'mechanics_desc': {
      const mechDiff = b.mechanicCount - a.mechanicCount;
      if (mechDiff !== 0) return mechDiff;
      const revDiff = (b.reviews?.positivePercent ?? -1) - (a.reviews?.positivePercent ?? -1);
      if (revDiff !== 0) return revDiff;
      return a.slug.localeCompare(b.slug);
    }
  }
}

export function queryGames(games: AtlasGame[], options: QueryGamesOptions = {}): AtlasGame[] {
  const query = options.query?.trim().toLowerCase() ?? '';
  const systemRaw = options.system?.trim() ?? '';
  const systemNeedle =
    systemRaw !== '' &&
    systemRaw.toLowerCase() !== 'all' &&
    systemRaw.toLowerCase() !== 'all systems'
      ? systemRaw.toLowerCase()
      : '';
  const tagNeedle = options.tag?.trim().toLowerCase() ?? '';
  const mechRaw = options.mechanicId?.trim() ?? '';
  const mechLower = mechRaw.toLowerCase();
  const priceBand = options.priceBand ?? 'all';
  const maxPriceFen =
    typeof options.maxPriceCNY === 'number' && Number.isFinite(options.maxPriceCNY)
      ? Math.round(options.maxPriceCNY * 100)
      : null;
  const onSaleOnly = options.onSaleOnly === true;
  const includeFree = options.includeFree !== false;
  const includeUnavailable = options.includeUnavailable !== false;
  const minReviewPercent =
    typeof options.minReviewPercent === 'number' && Number.isFinite(options.minReviewPercent)
      ? options.minReviewPercent
      : null;
  const minAvgPlayers30d =
    typeof options.minAvgPlayers30d === 'number' && Number.isFinite(options.minAvgPlayers30d)
      ? options.minAvgPlayers30d
      : null;
  const sortBy: SortMode = options.sortBy ?? 'discount_desc';

  const filtered = games.filter((game) => {
    if (query !== '') {
      const matchesTitle =
        game.name.toLowerCase().includes(query) ||
        (game.nameZh != null && game.nameZh.toLowerCase().includes(query)) ||
        game.slug.toLowerCase().includes(query);
      const matchesSystem = game.systems.some((s) => s.toLowerCase().includes(query));
      const matchesTag = game.tags.some((t) => t.toLowerCase().includes(query));
      const matchesMech = game.mechanics.some(
        (m) =>
          m.id.toLowerCase().includes(query) ||
          m.nameEn.toLowerCase().includes(query) ||
          m.nameZh.toLowerCase().includes(query)
      );
      if (!matchesTitle && !matchesSystem && !matchesTag && !matchesMech) {
        return false;
      }
    }

    if (systemNeedle !== '') {
      if (!game.systems.some((s) => s.toLowerCase() === systemNeedle)) {
        return false;
      }
    }

    if (tagNeedle !== '') {
      if (!game.tags.some((t) => t.toLowerCase() === tagNeedle)) {
        return false;
      }
    }

    if (mechRaw !== '') {
      const matchesMech = game.mechanics.some(
        (m) =>
          m.id === mechRaw ||
          m.id.toLowerCase() === mechLower ||
          m.nameEn.toLowerCase() === mechLower ||
          m.nameZh === mechRaw
      );
      if (!matchesMech) {
        return false;
      }
    }

    if (!includeUnavailable && game.priceCN?.availableInCN !== true) {
      return false;
    }

    if (!includeFree && game.priceCN?.isFree === true) {
      return false;
    }

    if (priceBand === 'free') {
      if (!(game.priceCN?.availableInCN === true && game.priceCN.isFree === true)) {
        return false;
      }
    } else if (priceBand === 'under_30') {
      if (!(game.priceCN?.availableInCN === true && game.priceCN.final < 3000)) {
        return false;
      }
    } else if (priceBand === 'under_80') {
      if (!(game.priceCN?.availableInCN === true && game.priceCN.final < 8000)) {
        return false;
      }
    }

    if (maxPriceFen !== null) {
      if (!(game.priceCN?.availableInCN === true && game.priceCN.final <= maxPriceFen)) {
        return false;
      }
    }

    if (onSaleOnly) {
      if (!(game.priceCN?.availableInCN === true && game.priceCN.discountPercent > 0)) {
        return false;
      }
    }

    if (minReviewPercent !== null) {
      if ((game.reviews?.positivePercent ?? -1) < minReviewPercent) {
        return false;
      }
    }

    if (minAvgPlayers30d !== null) {
      if ((game.players?.avgPlayers30d ?? -1) < minAvgPlayers30d) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => compareGames(a, b, sortBy));

  if (typeof options.limit === 'number' && Number.isFinite(options.limit)) {
    const clamped = Math.max(1, Math.min(50, Math.floor(options.limit)));
    return sorted.slice(0, clamped);
  }

  return sorted;
}
