import { describe, expect, it } from 'vitest';
import type { AtlasGame } from '../../types/atlas';
import {
  findGame,
  formatPlayerCount,
  formatPriceCNY,
  queryGames,
} from '../queryGames';

function makeGame(overrides: Partial<AtlasGame> & { slug: string; name: string }): AtlasGame {
  return {
    nameZh: null,
    steamAppId: 1000,
    steamUrl: 'https://store.steampowered.com/app/1000/?cc=cn',
    headerImage: 'https://example.com/header.jpg',
    systems: ['combat'],
    tags: ['planning'],
    mechanicCount: 1,
    mechanics: [
      {
        id: 'combat-parry',
        nameEn: 'Timed Parry',
        nameZh: '弹反',
        system: 'combat',
        tags: ['timing'],
        summaryEn: 'Deflect attacks with tight timing.',
        summaryZh: '精确时机格挡反击。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/combat-parry/',
      },
    ],
    priceCN: {
      currency: 'CNY',
      initial: 6000,
      final: 3000,
      discountPercent: 50,
      initialFormatted: '¥ 60.00',
      finalFormatted: '¥ 30.00',
      isFree: false,
      availableInCN: true,
    },
    reviews: {
      positive: 950,
      negative: 50,
      total: 1000,
      positivePercent: 95,
      summaryLabel: 'Overwhelmingly Positive',
    },
    players: {
      avgPlayers30d: 10000,
      peakPlayers30d: 15000,
      currentPlayers: 9000,
      ccuYesterdayPeak: 14000,
    },
    updatedAt: '2026-12-09T18:00:00.000Z',
    ...overrides,
  };
}

const FIXTURE: AtlasGame[] = [
  makeGame({
    slug: 'slay-the-spire',
    name: 'Slay the Spire',
    nameZh: '杀戮尖塔',
    steamAppId: 646570,
    steamUrl: 'https://store.steampowered.com/app/646570/?cc=cn',
    systems: ['deckbuilding', 'combat'],
    tags: ['planning', 'risk'],
    mechanicCount: 3,
    mechanics: [
      {
        id: 'deck-intent',
        nameEn: 'Enemy Intent Telegraph',
        nameZh: '敌人意图预告',
        system: 'deckbuilding',
        summaryEn: 'Shows enemy next turn action.',
        summaryZh: '展示敌人下回合行动。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/deck-intent/',
      },
      {
        id: 'deck-thinning',
        nameEn: 'Deck Thinning',
        nameZh: '牌组精简',
        system: 'deckbuilding',
        summaryEn: 'Remove weak cards.',
        summaryZh: '移除弱牌。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/deck-thinning/',
      },
      {
        id: 'combat-relics',
        nameEn: 'Relic Synergies',
        nameZh: '遗物联动',
        system: 'combat',
        summaryEn: 'Passive modifiers.',
        summaryZh: '被动遗物效果。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/combat-relics/',
      },
    ],
    priceCN: {
      currency: 'CNY',
      initial: 8800,
      final: 2200,
      discountPercent: 75,
      initialFormatted: '¥ 88.00',
      finalFormatted: '¥ 22.00',
      isFree: false,
      availableInCN: true,
    },
    reviews: { positive: 98000, negative: 2000, total: 100000, positivePercent: 98, summaryLabel: 'Overwhelmingly Positive' },
    players: { avgPlayers30d: 14850, peakPlayers30d: 22000, currentPlayers: 12000, ccuYesterdayPeak: 19000 },
  }),
  makeGame({
    slug: 'celeste',
    name: 'Celeste',
    nameZh: '蔚蓝',
    steamAppId: 504230,
    steamUrl: 'https://store.steampowered.com/app/504230/?cc=cn',
    systems: ['movement'],
    tags: ['precision', 'dexterity'],
    mechanicCount: 2,
    priceCN: {
      currency: 'CNY',
      initial: 6800,
      final: 1700,
      discountPercent: 75,
      initialFormatted: '¥ 68.00',
      finalFormatted: '¥ 17.00',
      isFree: false,
      availableInCN: true,
    },
    reviews: { positive: 9700, negative: 300, total: 10000, positivePercent: 97, summaryLabel: 'Overwhelmingly Positive' },
    players: { avgPlayers30d: 1840, peakPlayers30d: 2400, currentPlayers: 1500, ccuYesterdayPeak: 2000 },
  }),
  makeGame({
    slug: 'factorio',
    name: 'Factorio',
    nameZh: '异星工厂',
    steamAppId: 427520,
    steamUrl: 'https://store.steampowered.com/app/427520/?cc=cn',
    systems: ['automation', 'defense'],
    tags: ['spatial', 'optimization'],
    mechanicCount: 5,
    mechanics: [
      {
        id: 'automation-belt-routing',
        nameEn: 'Conveyor routing',
        nameZh: '传送带路径规划',
        system: 'automation',
        summaryEn: 'Route items on belts.',
        summaryZh: '用传送带运输物品。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/automation-belt-routing/',
      },
    ],
    priceCN: {
      currency: 'CNY',
      initial: 13000,
      final: 13000,
      discountPercent: 0,
      initialFormatted: '¥ 130.00',
      finalFormatted: '¥ 130.00',
      isFree: false,
      availableInCN: true,
    },
    reviews: { positive: 194000, negative: 6000, total: 200000, positivePercent: 97, summaryLabel: 'Overwhelmingly Positive' },
    players: { avgPlayers30d: 28400, peakPlayers30d: 35000, currentPlayers: 25000, ccuYesterdayPeak: 31000 },
  }),
  makeGame({
    slug: 'clicker-heroes',
    name: 'Clicker Heroes',
    nameZh: '点击英雄',
    steamAppId: 363970,
    steamUrl: 'https://store.steampowered.com/app/363970/?cc=cn',
    systems: ['incremental'],
    tags: ['progression'],
    mechanicCount: 2,
    priceCN: {
      currency: 'CNY',
      initial: 0,
      final: 0,
      discountPercent: 0,
      initialFormatted: '¥ 0.00',
      finalFormatted: 'Free',
      isFree: true,
      availableInCN: true,
    },
    reviews: { positive: 8900, negative: 1100, total: 10000, positivePercent: 89, summaryLabel: 'Very Positive' },
    players: { avgPlayers30d: 2150, peakPlayers30d: 3000, currentPlayers: 1900, ccuYesterdayPeak: 2500 },
  }),
  makeGame({
    slug: 'horizon-zero-dawn',
    name: 'Horizon Zero Dawn',
    nameZh: '地平线 零之曙光',
    steamAppId: 1151640,
    steamUrl: 'https://store.steampowered.com/app/1151640/?cc=cn',
    systems: ['combat'],
    tags: ['discovery'],
    mechanicCount: 2,
    priceCN: {
      currency: 'CNY',
      initial: 0,
      final: 0,
      discountPercent: 0,
      initialFormatted: '',
      finalFormatted: 'N/A (CN)',
      isFree: false,
      availableInCN: false,
    },
    reviews: { positive: 8800, negative: 1200, total: 10000, positivePercent: 88, summaryLabel: 'Very Positive' },
    players: { avgPlayers30d: 1950, peakPlayers30d: 2600, currentPlayers: 1700, ccuYesterdayPeak: 2200 },
  }),
  makeGame({
    slug: 'mario-kart-8-deluxe',
    name: 'Mario Kart 8 Deluxe',
    nameZh: '马力欧卡丁车8 豪华版',
    steamAppId: null,
    steamUrl: null,
    systems: ['driving'],
    tags: ['timing'],
    mechanicCount: 4,
    priceCN: null,
    reviews: null,
    players: null,
  }),
];

describe('formatters in queryGames.ts', () => {
  it('formats CNY fen to yuan with two decimals', () => {
    expect(formatPriceCNY(0)).toBe('¥0.00');
    expect(formatPriceCNY(2400)).toBe('¥24.00');
    expect(formatPriceCNY(2992)).toBe('¥29.92');
    expect(formatPriceCNY(13000)).toBe('¥130.00');
    expect(formatPriceCNY(Number.NaN)).toBe('¥0.00');
  });

  it('formats player counts cleanly', () => {
    expect(formatPlayerCount(null)).toBe('—');
    expect(formatPlayerCount(undefined)).toBe('—');
    expect(formatPlayerCount(850)).toBe('850 avg');
    expect(formatPlayerCount(48200)).toBe('48.2k avg');
    expect(formatPlayerCount(1_250_000)).toBe('1.25M avg');
  });
});

describe('findGame priority and matching', () => {
  it('prioritizes steamAppId > slug > name/nameZh', () => {
    const byAppId = findGame(FIXTURE, {
      steamAppId: 427520,
      slug: 'celeste',
      name: 'Slay the Spire',
    });
    expect(byAppId?.slug).toBe('factorio');

    const bySlug = findGame(FIXTURE, {
      slug: ' CELESTE ',
      name: 'Factorio',
    });
    expect(bySlug?.slug).toBe('celeste');

    const byNameEn = findGame(FIXTURE, { name: '  slay the spire ' });
    expect(byNameEn?.slug).toBe('slay-the-spire');

    const byNameZh = findGame(FIXTURE, { name: '马力欧卡丁车8 豪华版' });
    expect(byNameZh?.slug).toBe('mario-kart-8-deluxe');

    expect(findGame(FIXTURE, { slug: 'non-existent' })).toBeUndefined();
  });
});

describe('queryGames filtering, edge cases, and sort tie-breakers', () => {
  it('searches across EN/ZH titles, systems, tags, and mechanics', () => {
    expect(queryGames(FIXTURE, { query: '异星' }).map((g) => g.slug)).toEqual(['factorio']);
    expect(queryGames(FIXTURE, { query: '传送带' }).map((g) => g.slug)).toEqual(['factorio']);
    expect(queryGames(FIXTURE, { query: 'spatial' }).map((g) => g.slug)).toEqual(['factorio']);
    expect(queryGames(FIXTURE, { query: 'driving' }).map((g) => g.slug)).toEqual([
      'mario-kart-8-deluxe',
    ]);
  });

  it('filters by system (case-insensitive) and treats all / All Systems as unfiltered', () => {
    expect(queryGames(FIXTURE, { system: 'AUTOMATION' }).map((g) => g.slug)).toEqual(['factorio']);
    expect(queryGames(FIXTURE, { system: 'All Systems' })).toHaveLength(FIXTURE.length);
    expect(queryGames(FIXTURE, { system: 'all' })).toHaveLength(FIXTURE.length);
  });

  it('filters by tag and mechanicId (id, nameEn, nameZh)', () => {
    expect(queryGames(FIXTURE, { tag: 'OPTIMIZATION' }).map((g) => g.slug)).toEqual(['factorio']);
    expect(
      queryGames(FIXTURE, { mechanicId: 'automation-belt-routing' }).map((g) => g.slug)
    ).toEqual(['factorio']);
    expect(queryGames(FIXTURE, { mechanicId: 'conveyor routing' }).map((g) => g.slug)).toEqual([
      'factorio',
    ]);
    expect(queryGames(FIXTURE, { mechanicId: '传送带路径规划' }).map((g) => g.slug)).toEqual([
      'factorio',
    ]);
  });

  it('enforces all 4 CNY price bands and excludes CN-unavailable & non-Steam games from price filters', () => {
    expect(queryGames(FIXTURE, { priceBand: 'all' })).toHaveLength(FIXTURE.length);
    expect(queryGames(FIXTURE, { priceBand: 'free' }).map((g) => g.slug)).toEqual([
      'clicker-heroes',
    ]);
    expect(queryGames(FIXTURE, { priceBand: 'under_30' }).map((g) => g.slug)).toEqual([
      'celeste',
      'slay-the-spire',
      'clicker-heroes',
    ]);
    expect(queryGames(FIXTURE, { priceBand: 'under_80' }).map((g) => g.slug)).toEqual([
      'celeste',
      'slay-the-spire',
      'clicker-heroes',
    ]);
    expect(queryGames(FIXTURE, { maxPriceCNY: 22 }).map((g) => g.slug)).toEqual([
      'celeste',
      'slay-the-spire',
      'clicker-heroes',
    ]);
  });

  it('supports onSaleOnly, includeFree, includeUnavailable, minReviewPercent, minAvgPlayers30d', () => {
    expect(queryGames(FIXTURE, { onSaleOnly: true }).map((g) => g.slug)).toEqual([
      'celeste',
      'slay-the-spire',
    ]);

    const paidOnly = queryGames(FIXTURE, { includeFree: false, includeUnavailable: false });
    expect(paidOnly.map((g) => g.slug)).not.toContain('clicker-heroes');
    expect(paidOnly.map((g) => g.slug)).not.toContain('horizon-zero-dawn');
    expect(paidOnly.map((g) => g.slug)).not.toContain('mario-kart-8-deluxe');

    expect(
      queryGames(FIXTURE, { minReviewPercent: 97, minAvgPlayers30d: 10000 }).map((g) => g.slug)
    ).toEqual(['slay-the-spire', 'factorio']);
  });

  it('sorts accurately with all 5 sort modes and tie-breakers', () => {
    // discount_desc: 75% tie -> celeste (¥17) before slay-the-spire (¥22); 0% tie -> clicker-heroes (¥0) -> factorio (¥130) -> horizon (CN N/A) -> mario-kart (null)
    expect(queryGames(FIXTURE, { sortBy: 'discount_desc' }).map((g) => g.slug)).toEqual([
      'celeste',
      'slay-the-spire',
      'clicker-heroes',
      'factorio',
      'horizon-zero-dawn',
      'mario-kart-8-deluxe',
    ]);

    // avg_players_desc: factorio (28.4k) -> slay-the-spire (14.85k) -> clicker-heroes -> horizon -> celeste -> mario-kart (null)
    expect(queryGames(FIXTURE, { sortBy: 'avg_players_desc' }).map((g) => g.slug)).toEqual([
      'factorio',
      'slay-the-spire',
      'clicker-heroes',
      'horizon-zero-dawn',
      'celeste',
      'mario-kart-8-deluxe',
    ]);

    // reviews_desc: slay-the-spire (98%) -> 97% tie (factorio 200k before celeste 10k)
    expect(queryGames(FIXTURE, { sortBy: 'reviews_desc' }).map((g) => g.slug)).toEqual([
      'slay-the-spire',
      'factorio',
      'celeste',
      'clicker-heroes',
      'horizon-zero-dawn',
      'mario-kart-8-deluxe',
    ]);

    // price_asc: free (¥0) -> celeste (¥17) -> slay-the-spire (¥22) -> factorio (¥130) -> unavailable/non-steam at bottom
    expect(queryGames(FIXTURE, { sortBy: 'price_asc' }).map((g) => g.slug)).toEqual([
      'clicker-heroes',
      'celeste',
      'slay-the-spire',
      'factorio',
      'horizon-zero-dawn',
      'mario-kart-8-deluxe',
    ]);

    // mechanics_desc: factorio (5) -> mario-kart (4) -> slay-the-spire (3) -> 2-mech tie broken by review% (celeste 97 > clicker 89 > horizon 88)
    expect(queryGames(FIXTURE, { sortBy: 'mechanics_desc' }).map((g) => g.slug)).toEqual([
      'factorio',
      'mario-kart-8-deluxe',
      'slay-the-spire',
      'celeste',
      'clicker-heroes',
      'horizon-zero-dawn',
    ]);
  });

  it('clamps limit between 1 and 50', () => {
    expect(queryGames(FIXTURE, { limit: 0 })).toHaveLength(1);
    expect(queryGames(FIXTURE, { limit: 2 })).toHaveLength(2);
    expect(queryGames(FIXTURE, { limit: 100 })).toHaveLength(FIXTURE.length);
  });
});
