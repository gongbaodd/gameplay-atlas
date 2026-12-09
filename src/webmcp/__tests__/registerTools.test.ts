import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtlasGame, AtlasMeta } from '../../types/atlas';
import { registerWebMcpTools } from '../registerTools';

const SAMPLE_META: AtlasMeta = {
  region: 'CN',
  currency: 'CNY',
  lastUpdated: '2026-12-09T18:00:00.000Z',
  atlasAssetHash: 'fe93b4be8ae4079e',
  totalGames: 4,
  totalMechanics: 10,
  totalSystems: 28,
  steamMatchedGames: 3,
  cnAvailableGames: 2,
  onSaleCount: 1,
  freeCount: 1,
  nonSteamCount: 1,
  systems: [
    { id: 'automation', nameEn: 'Crafting & automation', nameZh: '制造与自动化', icon: 'gear', count: 1 },
    { id: 'deckbuilding', nameEn: 'Decks & synergies', nameZh: '卡组与效果构筑', icon: 'bag', count: 1 },
  ],
  tags: ['planning', 'spatial'],
};

const SAMPLE_GAMES: AtlasGame[] = [
  {
    slug: 'slay-the-spire',
    name: 'Slay the Spire',
    nameZh: '杀戮尖塔',
    steamAppId: 646570,
    steamUrl: 'https://store.steampowered.com/app/646570/?cc=cn',
    headerImage: 'https://example.com/sts.jpg',
    systems: ['deckbuilding', 'combat'],
    tags: ['planning'],
    mechanicCount: 2,
    mechanics: [
      {
        id: 'deck-intent',
        nameEn: 'Enemy Intent Telegraph',
        nameZh: '敌人意图预告',
        system: 'deckbuilding',
        summaryEn: 'Telegraph enemy moves.',
        summaryZh: '预告敌人意图。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/deck-intent/',
      },
      {
        id: 'deck-thinning',
        nameEn: 'Deck Thinning',
        nameZh: '精简牌组',
        system: 'deckbuilding',
        summaryEn: 'Skip or remove cards.',
        summaryZh: '跳过或移除卡牌。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/deck-thinning/',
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
    reviews: {
      positive: 98000,
      negative: 2000,
      total: 100000,
      positivePercent: 98,
      summaryLabel: 'Overwhelmingly Positive',
    },
    players: {
      avgPlayers30d: 14850,
      peakPlayers30d: 21000,
      currentPlayers: 12000,
      ccuYesterdayPeak: 19000,
    },
    updatedAt: '2026-12-09T18:00:00.000Z',
  },
  {
    slug: 'clicker-heroes',
    name: 'Clicker Heroes',
    nameZh: '点击英雄',
    steamAppId: 363970,
    steamUrl: 'https://store.steampowered.com/app/363970/?cc=cn',
    headerImage: 'https://example.com/ch.jpg',
    systems: ['incremental'],
    tags: ['progression'],
    mechanicCount: 1,
    mechanics: [
      {
        id: 'inc-prestige',
        nameEn: 'Prestige Reset',
        nameZh: '转生重置',
        system: 'incremental',
        summaryEn: 'Reset run for permanent bonus.',
        summaryZh: '重置换取永久加成。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/inc-prestige/',
      },
    ],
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
    reviews: {
      positive: 8900,
      negative: 1100,
      total: 10000,
      positivePercent: 89,
      summaryLabel: 'Very Positive',
    },
    players: {
      avgPlayers30d: 2150,
      peakPlayers30d: 3000,
      currentPlayers: 1900,
      ccuYesterdayPeak: 2600,
    },
    updatedAt: '2026-12-09T18:00:00.000Z',
  },
  {
    slug: 'horizon-zero-dawn',
    name: 'Horizon Zero Dawn',
    nameZh: '地平线 零之曙光',
    steamAppId: 1151640,
    steamUrl: 'https://store.steampowered.com/app/1151640/?cc=cn',
    headerImage: 'https://example.com/hzd.jpg',
    systems: ['combat'],
    tags: ['spatial'],
    mechanicCount: 1,
    mechanics: [
      {
        id: 'combat-weakpoint',
        nameEn: 'Component Stripping',
        nameZh: '部位破坏',
        system: 'combat',
        summaryEn: 'Target armor plates.',
        summaryZh: '瞄准破坏机械部件。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/combat-weakpoint/',
      },
    ],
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
    reviews: {
      positive: 8800,
      negative: 1200,
      total: 10000,
      positivePercent: 88,
      summaryLabel: 'Very Positive',
    },
    players: {
      avgPlayers30d: 1950,
      peakPlayers30d: 2500,
      currentPlayers: 1600,
      ccuYesterdayPeak: 2100,
    },
    updatedAt: '2026-12-09T18:00:00.000Z',
  },
  {
    slug: 'mario-kart-8-deluxe',
    name: 'Mario Kart 8 Deluxe',
    nameZh: '马力欧卡丁车8 豪华版',
    steamAppId: null,
    steamUrl: null,
    headerImage: 'https://example.com/mk8.jpg',
    systems: ['driving'],
    tags: ['timing'],
    mechanicCount: 1,
    mechanics: [
      {
        id: 'driving-drift-boost',
        nameEn: 'Drift Mini-Turbo',
        nameZh: '漂移积气加速',
        system: 'driving',
        summaryEn: 'Charge turbo during drift.',
        summaryZh: '漂移期间积累加速。',
        atlasUrl: 'https://gameplayatlas.loopyhop.com/mechanic/driving-drift-boost/',
      },
    ],
    priceCN: null,
    reviews: null,
    players: null,
    updatedAt: '2026-12-09T18:00:00.000Z',
  },
];

function clearModelContexts() {
  delete (document as unknown as Record<string, unknown>).modelContext;
  delete (navigator as unknown as Record<string, unknown>).modelContext;
}

describe('registerWebMcpTools', () => {
  beforeEach(() => {
    clearModelContexts();
  });

  afterEach(() => {
    clearModelContexts();
    vi.restoreAllMocks();
  });

  it('no-ops gracefully when neither document.modelContext nor navigator.modelContext is present', () => {
    const res = registerWebMcpTools({ games: SAMPLE_GAMES, meta: SAMPLE_META });
    expect(res.registered).toBe(false);
    expect(res.toolNames).toEqual([]);
    expect(() => res.cleanup()).not.toThrow();
  });

  it('registers all 4 tools on document.modelContext and supports function cleanup handles', async () => {
    const unregisterFns = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    let idx = 0;
    const registerTool = vi.fn(() => unregisterFns[idx++]);
    (document as unknown as Record<string, unknown>).modelContext = { registerTool };

    const res = registerWebMcpTools({ games: SAMPLE_GAMES, meta: SAMPLE_META });
    await res.ready;

    expect(res.registered).toBe(true);
    expect(res.toolNames).toEqual([
      'get_top_discounted_games',
      'get_cheapest_games',
      'search_atlas_games',
      'get_game_mechanics',
    ]);
    expect(registerTool).toHaveBeenCalledTimes(4);

    res.cleanup();
    for (const fn of unregisterFns) {
      expect(fn).toHaveBeenCalledTimes(1);
    }
  });

  it('falls back to navigator.modelContext and supports { unregister } and unregisterTool(name) cleanup', async () => {
    const unregisterObj = { unregister: vi.fn() };
    const unregisterTool = vi.fn();
    let count = 0;
    const registerTool = vi.fn(() => {
      count += 1;
      return count === 1 ? unregisterObj : undefined;
    });

    (navigator as unknown as Record<string, unknown>).modelContext = {
      registerTool,
      unregisterTool,
    };

    const res = registerWebMcpTools({ games: SAMPLE_GAMES, meta: SAMPLE_META });
    await res.ready;
    res.cleanup();

    expect(unregisterObj.unregister).toHaveBeenCalledTimes(1);
    expect(unregisterTool).toHaveBeenCalledTimes(3);
  });

  it('guards against StrictMode async unmount race before registerTool resolves', async () => {
    let resolveFirst!: (val: () => void) => void;
    const firstCleanup = vi.fn();
    const registerTool = vi.fn(
      () =>
        new Promise<() => void>((resolve) => {
          resolveFirst = resolve;
        })
    );
    (document as unknown as Record<string, unknown>).modelContext = { registerTool };

    const res = registerWebMcpTools({ games: SAMPLE_GAMES, meta: SAMPLE_META });
    // Unmount immediately while first registerTool promise is still pending
    res.cleanup();

    resolveFirst(firstCleanup);
    await res.ready;

    expect(registerTool).toHaveBeenCalledTimes(1);
    expect(firstCleanup).toHaveBeenCalledTimes(1);
  });

  it('executes all 4 registered tools returning structured CNY deal JSON, links, and syncUI', async () => {
    const registeredMap = new Map<
      string,
      { execute: (args?: Record<string, unknown>) => Promise<{ content: Array<{ type: string; text: string }> }> }
    >();
    const registerTool = vi.fn((def) => {
      registeredMap.set(def.name, def);
    });
    (document as unknown as Record<string, unknown>).modelContext = { registerTool };

    const onSyncUI = vi.fn();
    const res = registerWebMcpTools({
      games: SAMPLE_GAMES,
      meta: SAMPLE_META,
      onSyncUI,
    });
    await res.ready;

    // 1. get_top_discounted_games
    const topRes = await registeredMap.get('get_top_discounted_games')!.execute({ limit: 5 });
    const topJson = JSON.parse(topRes.content[0].text);
    expect(topJson.region).toBe('CN');
    expect(topJson.currency).toBe('CNY');
    expect(topJson.lastUpdated).toBe(SAMPLE_META.lastUpdated);
    expect(topJson.count).toBe(1);
    expect(topJson.games[0].slug).toBe('slay-the-spire');
    expect(topJson.games[0].steamUrl).toBe('https://store.steampowered.com/app/646570/?cc=cn');
    expect(topJson.games[0].mechanics[0].atlasUrl).toBe(
      'https://gameplayatlas.loopyhop.com/mechanic/deck-intent/'
    );

    // 2. get_cheapest_games (default onSaleOnly: true, includeFree: false)
    const cheapPaidRes = await registeredMap.get('get_cheapest_games')!.execute({});
    const cheapPaidJson = JSON.parse(cheapPaidRes.content[0].text);
    expect(cheapPaidJson.count).toBe(1);
    expect(cheapPaidJson.games[0].slug).toBe('slay-the-spire');

    const cheapWithFreeRes = await registeredMap
      .get('get_cheapest_games')!
      .execute({ onSaleOnly: false, includeFree: true });
    const cheapWithFreeJson = JSON.parse(cheapWithFreeRes.content[0].text);
    expect(cheapWithFreeJson.games.map((g: AtlasGame) => g.slug)).toEqual([
      'clicker-heroes',
      'slay-the-spire',
    ]);

    // 3. search_atlas_games with syncUI: true
    const searchRes = await registeredMap.get('search_atlas_games')!.execute({
      system: 'deckbuilding',
      maxPriceCNY: 30,
      onSaleOnly: true,
      sortBy: 'price_asc',
      limit: 10,
      syncUI: true,
    });
    const searchJson = JSON.parse(searchRes.content[0].text);
    expect(searchJson.count).toBe(1);
    expect(searchJson.games[0].slug).toBe('slay-the-spire');
    expect(onSyncUI).toHaveBeenCalledTimes(1);
    expect(onSyncUI).toHaveBeenCalledWith(
      expect.objectContaining({
        system: 'deckbuilding',
        maxPriceCNY: 30,
        onSaleOnly: true,
        sortBy: 'price_asc',
        limit: 10,
      })
    );

    // 4. get_game_mechanics — validation error, ZH match, and non-Steam match
    const missingArgRes = await registeredMap.get('get_game_mechanics')!.execute({});
    const missingArgJson = JSON.parse(missingArgRes.content[0].text);
    expect(missingArgJson.found).toBe(false);
    expect(missingArgJson.error).toContain('Provide slug, name, or steamAppId');

    const notFoundRes = await registeredMap
      .get('get_game_mechanics')!
      .execute({ slug: 'does-not-exist' });
    expect(JSON.parse(notFoundRes.content[0].text).found).toBe(false);

    const zhMatchRes = await registeredMap
      .get('get_game_mechanics')!
      .execute({ name: '马力欧卡丁车8 豪华版' });
    const zhMatchJson = JSON.parse(zhMatchRes.content[0].text);
    expect(zhMatchJson.found).toBe(true);
    expect(zhMatchJson.game.slug).toBe('mario-kart-8-deluxe');
    expect(zhMatchJson.game.steamUrl).toBeNull();
    expect(zhMatchJson.game.mechanics[0].atlasUrl).toBe(
      'https://gameplayatlas.loopyhop.com/mechanic/driving-drift-boost/'
    );
  });
});
