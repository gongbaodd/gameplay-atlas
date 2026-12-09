import { describe, expect, it } from 'vitest';
import type { AtlasGame, AtlasMeta } from '../../types/atlas';
import { findGame, queryGames } from '../queryGames';
import liveDealsJson from '../../../public/data/atlas-deals.json';
import liveMetaJson from '../../../public/data/meta.json';

const LIVE_GAMES = liveDealsJson as AtlasGame[];
const LIVE_META = liveMetaJson as AtlasMeta;

describe('Live 214-game dataset integrity & queryGames boundary probes', () => {
  it('matches meta.json counts and passes structural invariants across all 214 live games', () => {
    expect(LIVE_GAMES).toHaveLength(214);
    expect(LIVE_META.totalGames).toBe(214);
    expect(LIVE_META.totalSystems).toBe(28);
    expect(LIVE_META.systems).toHaveLength(28);

    const slugs = new Set<string>();
    for (const g of LIVE_GAMES) {
      expect(g.slug).toBeTruthy();
      expect(slugs.has(g.slug)).toBe(false);
      slugs.add(g.slug);

      expect(g.mechanics.length).toBeGreaterThanOrEqual(1);
      expect(g.mechanicCount).toBe(g.mechanics.length);
      for (const m of g.mechanics) {
        expect(m.atlasUrl).toMatch(
          /^https:\/\/gameplayatlas\.loopyhop\.com\/mechanic\/[a-z0-9_-]+\/$/
        );
      }
    }
  });

  it('handles limit boundaries (0, negative, 999, NaN) on live dataset', () => {
    expect(queryGames(LIVE_GAMES, { limit: 0 })).toHaveLength(1);
    expect(queryGames(LIVE_GAMES, { limit: -5 })).toHaveLength(1);
    expect(queryGames(LIVE_GAMES, { limit: 999 })).toHaveLength(50);
    expect(queryGames(LIVE_GAMES, { limit: Number.NaN })).toHaveLength(LIVE_GAMES.length);
  });

  it('handles maxPriceCNY boundaries (0, -5, and 0 with includeFree=false)', () => {
    const zeroMax = queryGames(LIVE_GAMES, { maxPriceCNY: 0 });
    expect(zeroMax).toHaveLength(LIVE_META.freeCount);
    expect(zeroMax.every((g) => g.priceCN?.availableInCN === true && g.priceCN.final === 0)).toBe(
      true
    );

    expect(queryGames(LIVE_GAMES, { maxPriceCNY: 0, includeFree: false })).toEqual([]);
    expect(queryGames(LIVE_GAMES, { maxPriceCNY: -5 })).toEqual([]);
  });

  it('matches system filter case-insensitively and treats All Systems as unfiltered', () => {
    const lower = queryGames(LIVE_GAMES, { system: 'automation' });
    const titleCase = queryGames(LIVE_GAMES, { system: 'Automation' });
    const upper = queryGames(LIVE_GAMES, { system: 'AUTOMATION' });

    expect(lower.length).toBeGreaterThan(0);
    expect(titleCase.map((g) => g.slug)).toEqual(lower.map((g) => g.slug));
    expect(upper.map((g) => g.slug)).toEqual(lower.map((g) => g.slug));

    expect(queryGames(LIVE_GAMES, { system: 'All Systems' })).toHaveLength(LIVE_GAMES.length);
    expect(queryGames(LIVE_GAMES, { system: 'ALL' })).toHaveLength(LIVE_GAMES.length);
    expect(queryGames(LIVE_GAMES, { system: 'nonexistent-system' })).toEqual([]);
  });

  it('excludes CN-unavailable and non-Steam games from price filters while preserving them in general sorting', () => {
    const cnUnavailable = LIVE_GAMES.filter(
      (g) => g.steamAppId !== null && g.priceCN?.availableInCN === false
    );
    const nonSteam = LIVE_GAMES.filter((g) => g.steamAppId === null);

    expect(cnUnavailable.length).toBe(2);
    expect(nonSteam.length).toBe(LIVE_META.nonSteamCount);

    const under80 = queryGames(LIVE_GAMES, { priceBand: 'under_80' });
    const under30 = queryGames(LIVE_GAMES, { priceBand: 'under_30' });
    const freeOnly = queryGames(LIVE_GAMES, { priceBand: 'free' });
    const onSale = queryGames(LIVE_GAMES, { onSaleOnly: true });

    expect(freeOnly).toHaveLength(LIVE_META.freeCount);
    expect(onSale).toHaveLength(LIVE_META.onSaleCount);

    for (const blocked of [...cnUnavailable, ...nonSteam]) {
      expect(under80.some((g) => g.slug === blocked.slug)).toBe(false);
      expect(under30.some((g) => g.slug === blocked.slug)).toBe(false);
      expect(freeOnly.some((g) => g.slug === blocked.slug)).toBe(false);
      expect(onSale.some((g) => g.slug === blocked.slug)).toBe(false);
    }

    // price_asc retains unavailable/non-Steam at the bottom
    const priceAsc = queryGames(LIVE_GAMES, { sortBy: 'price_asc' });
    expect(priceAsc).toHaveLength(LIVE_GAMES.length);
    const tailCount = cnUnavailable.length + nonSteam.length;
    const tailSlugs = new Set(priceAsc.slice(-tailCount).map((g) => g.slug));
    for (const blocked of [...cnUnavailable, ...nonSteam]) {
      expect(tailSlugs.has(blocked.slug)).toBe(true);
    }
  });

  it('supports findGame across live Steam, CN-unavailable, Free, and Non-Steam titles', () => {
    const nonSteam = findGame(LIVE_GAMES, { slug: 'candy-crush-saga' });
    expect(nonSteam?.steamAppId).toBeNull();
    expect(nonSteam?.priceCN).toBeNull();

    const cnUnavail = findGame(LIVE_GAMES, { slug: 'horizon-zero-dawn' });
    expect(cnUnavail?.steamAppId).toBe(1151640);
    expect(cnUnavail?.priceCN?.availableInCN).toBe(false);
    expect(cnUnavail?.priceCN?.finalFormatted).toBe('N/A (CN)');

    const byZh = findGame(LIVE_GAMES, { name: '杀戮尖塔' });
    expect(byZh?.slug).toBe('slay-the-spire');

    expect(findGame(LIVE_GAMES, { steamAppId: 0 })).toBeUndefined();
    expect(findGame(LIVE_GAMES, { slug: '   ' })).toBeUndefined();
  });

  it('has 28 unique system id, nameEn, and nameZh values in meta.json with no bare system IDs', () => {
    expect(LIVE_META.systems).toHaveLength(28);

    const ids = new Set(LIVE_META.systems.map((s) => s.id));
    const nameEns = new Set(LIVE_META.systems.map((s) => s.nameEn));
    const nameZhs = new Set(LIVE_META.systems.map((s) => s.nameZh));

    expect(ids.size).toBe(28);
    expect(nameEns.size).toBe(28);
    expect(nameZhs.size).toBe(28);

    for (const sys of LIVE_META.systems) {
      expect(sys.id.trim().length).toBeGreaterThan(0);
      expect(sys.nameEn.trim().length).toBeGreaterThan(0);
      expect(sys.nameZh.trim().length).toBeGreaterThan(0);
      expect(ids.has(sys.nameEn)).toBe(false);
      expect(ids.has(sys.nameZh)).toBe(false);
    }

    const automation = LIVE_META.systems.find((s) => s.id === 'automation');
    const progression = LIVE_META.systems.find((s) => s.id === 'progression');
    expect(automation?.nameEn).toBe('Crafting & automation');
    expect(progression?.nameEn).toBe('Progression & legacy');
  });
});
