import type {
  AtlasGame,
  AtlasMeta,
  QueryGamesOptions,
  SortMode,
} from '../types/atlas';
import { findGame, queryGames } from '../lib/queryGames';

export interface RegisterWebMcpToolsParams {
  games: AtlasGame[];
  meta: AtlasMeta | null;
  onSyncUI?: (options: QueryGamesOptions) => void;
}

export interface WebMcpRegistrationResult {
  registered: boolean;
  toolNames: string[];
  cleanup: () => void;
  ready?: Promise<void>;
}

interface ModelContextToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (args?: Record<string, unknown>) => Promise<{
    content: Array<{ type: 'text'; text: string }>;
  }>;
}

interface ModelContextLike {
  registerTool?: (tool: ModelContextToolDefinition) => unknown;
  unregisterTool?: (name: string) => void;
}

const VALID_SORT_MODES: ReadonlySet<SortMode> = new Set<SortMode>([
  'discount_desc',
  'avg_players_desc',
  'reviews_desc',
  'price_asc',
  'mechanics_desc',
]);

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

function clampLimit(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(1, Math.min(50, Math.floor(raw)));
}

function toEnvelope(payload: Record<string, unknown>) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(payload),
      },
    ],
  };
}

function serializeGameForWebMCP(game: AtlasGame) {
  return {
    slug: game.slug,
    name: game.name,
    nameZh: game.nameZh,
    steamAppId: game.steamAppId,
    steamUrl: game.steamUrl,
    systems: game.systems,
    tags: game.tags,
    mechanicCount: game.mechanicCount,
    priceCN: game.priceCN,
    reviews: game.reviews,
    players: game.players,
    mechanics: game.mechanics.map((m) => ({
      id: m.id,
      nameEn: m.nameEn,
      nameZh: m.nameZh,
      system: m.system,
      atlasUrl: m.atlasUrl,
    })),
  };
}

function serializeGameDetailForWebMCP(game: AtlasGame) {
  return {
    slug: game.slug,
    name: game.name,
    nameZh: game.nameZh,
    steamAppId: game.steamAppId,
    steamUrl: game.steamUrl,
    headerImage: game.headerImage,
    systems: game.systems,
    tags: game.tags,
    mechanicCount: game.mechanicCount,
    priceCN: game.priceCN,
    reviews: game.reviews,
    players: game.players,
    mechanics: game.mechanics.map((m) => ({
      id: m.id,
      nameEn: m.nameEn,
      nameZh: m.nameZh,
      system: m.system,
      tags: m.tags ?? [],
      summaryEn: m.summaryEn,
      summaryZh: m.summaryZh,
      implementationEn: m.implementationEn,
      implementationZh: m.implementationZh,
      observationEn: m.observationEn,
      observationZh: m.observationZh,
      atlasUrl: m.atlasUrl,
    })),
  };
}

export function registerWebMcpTools({
  games,
  meta,
  onSyncUI,
}: RegisterWebMcpToolsParams): WebMcpRegistrationResult {
  const modelContext: ModelContextLike | null =
    (typeof document !== 'undefined'
      ? (document as unknown as { modelContext?: ModelContextLike }).modelContext
      : undefined) ??
    (typeof navigator !== 'undefined'
      ? (navigator as unknown as { modelContext?: ModelContextLike }).modelContext
      : undefined) ??
    null;

  if (!modelContext || typeof modelContext.registerTool !== 'function') {
    return {
      registered: false,
      toolNames: [],
      cleanup: () => {},
    };
  }

  const lastUpdated = meta?.lastUpdated ?? new Date().toISOString();

  const toolDefs: ModelContextToolDefinition[] = [
    {
      name: 'get_top_discounted_games',
      description:
        'Get the highest discounted Steam China (CNY ¥) games mapped to Gameplay Atlas mechanics.',
      annotations: { readOnlyHint: true },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          system: { type: 'string' },
          maxPriceCNY: { type: 'number', minimum: 0 },
          minReviewPercent: { type: 'number', minimum: 0, maximum: 100 },
          minAvgPlayers30d: { type: 'number', minimum: 0 },
        },
      },
      execute: async (args = {}) => {
        const resultGames = queryGames(games, {
          system: typeof args.system === 'string' ? args.system : undefined,
          maxPriceCNY: typeof args.maxPriceCNY === 'number' ? args.maxPriceCNY : undefined,
          minReviewPercent:
            typeof args.minReviewPercent === 'number' ? args.minReviewPercent : undefined,
          minAvgPlayers30d:
            typeof args.minAvgPlayers30d === 'number' ? args.minAvgPlayers30d : undefined,
          onSaleOnly: true,
          includeUnavailable: false,
          sortBy: 'discount_desc',
          limit: clampLimit(args.limit, 10),
        });

        return toEnvelope({
          region: 'CN',
          currency: 'CNY',
          lastUpdated,
          count: resultGames.length,
          games: resultGames.map(serializeGameForWebMCP),
        });
      },
    },
    {
      name: 'get_cheapest_games',
      description:
        'Get the lowest-priced Steam China (CNY ¥) games mapped to Gameplay Atlas mechanics.',
      annotations: { readOnlyHint: true },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
          onSaleOnly: { type: 'boolean', default: true },
          includeFree: { type: 'boolean', default: false },
          system: { type: 'string' },
          minReviewPercent: { type: 'number', minimum: 0, maximum: 100 },
          minAvgPlayers30d: { type: 'number', minimum: 0 },
        },
      },
      execute: async (args = {}) => {
        const resultGames = queryGames(games, {
          system: typeof args.system === 'string' ? args.system : undefined,
          minReviewPercent:
            typeof args.minReviewPercent === 'number' ? args.minReviewPercent : undefined,
          minAvgPlayers30d:
            typeof args.minAvgPlayers30d === 'number' ? args.minAvgPlayers30d : undefined,
          onSaleOnly: typeof args.onSaleOnly === 'boolean' ? args.onSaleOnly : true,
          includeFree: typeof args.includeFree === 'boolean' ? args.includeFree : false,
          includeUnavailable: false,
          sortBy: 'price_asc',
          limit: clampLimit(args.limit, 10),
        });

        return toEnvelope({
          region: 'CN',
          currency: 'CNY',
          lastUpdated,
          count: resultGames.length,
          games: resultGames.map(serializeGameForWebMCP),
        });
      },
    },
    {
      name: 'search_atlas_games',
      description:
        'Search Steam China games by title, Gameplay Atlas system, tag, CNY price, or sort order, optionally syncing the web UI.',
      annotations: { readOnlyHint: true },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          query: { type: 'string' },
          system: { type: 'string' },
          tag: { type: 'string' },
          onSaleOnly: { type: 'boolean' },
          maxPriceCNY: { type: 'number', minimum: 0 },
          sortBy: {
            type: 'string',
            enum: [
              'discount_desc',
              'avg_players_desc',
              'reviews_desc',
              'price_asc',
              'mechanics_desc',
            ],
          },
          limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          syncUI: { type: 'boolean', default: false },
        },
      },
      execute: async (args = {}) => {
        const sortBy =
          typeof args.sortBy === 'string' && VALID_SORT_MODES.has(args.sortBy as SortMode)
            ? (args.sortBy as SortMode)
            : undefined;

        const queryOptions: QueryGamesOptions = {
          query: typeof args.query === 'string' ? args.query : undefined,
          system: typeof args.system === 'string' ? args.system : undefined,
          tag: typeof args.tag === 'string' ? args.tag : undefined,
          onSaleOnly: typeof args.onSaleOnly === 'boolean' ? args.onSaleOnly : undefined,
          maxPriceCNY: typeof args.maxPriceCNY === 'number' ? args.maxPriceCNY : undefined,
          sortBy,
          limit: clampLimit(args.limit, 20),
        };

        const resultGames = queryGames(games, queryOptions);

        if (args.syncUI === true && onSyncUI) {
          onSyncUI(queryOptions);
        }

        return toEnvelope({
          region: 'CN',
          currency: 'CNY',
          lastUpdated,
          count: resultGames.length,
          games: resultGames.map(serializeGameForWebMCP),
        });
      },
    },
    {
      name: 'get_game_mechanics',
      description:
        'Get full Steam China pricing, player stats, reviews, and collected Gameplay Atlas mechanics for a specific game.',
      annotations: { readOnlyHint: true },
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          slug: { type: 'string' },
          name: { type: 'string' },
          steamAppId: { type: 'integer', minimum: 1 },
        },
      },
      execute: async (args = {}) => {
        const slug = typeof args.slug === 'string' && args.slug.trim() !== '' ? args.slug : undefined;
        const name = typeof args.name === 'string' && args.name.trim() !== '' ? args.name : undefined;
        const steamAppId =
          typeof args.steamAppId === 'number' && Number.isFinite(args.steamAppId)
            ? args.steamAppId
            : undefined;

        if (!slug && !name && steamAppId == null) {
          return toEnvelope({
            region: 'CN',
            currency: 'CNY',
            lastUpdated,
            found: false,
            error: 'Provide slug, name, or steamAppId',
          });
        }

        const matched = findGame(games, { slug, name, steamAppId });
        if (!matched) {
          return toEnvelope({
            region: 'CN',
            currency: 'CNY',
            lastUpdated,
            found: false,
            error: 'Game not found',
          });
        }

        return toEnvelope({
          region: 'CN',
          currency: 'CNY',
          lastUpdated,
          found: true,
          game: serializeGameDetailForWebMCP(matched),
        });
      },
    },
  ];

  let disposed = false;
  const registeredHandles: Array<{ name: string; handle: unknown }> = [];

  const invokeCleanupHandle = (name: string, handle: unknown) => {
    try {
      if (typeof handle === 'function') {
        (handle as () => void)();
      } else if (
        handle !== null &&
        typeof handle === 'object' &&
        'unregister' in handle &&
        typeof (handle as { unregister?: unknown }).unregister === 'function'
      ) {
        (handle as { unregister: () => void }).unregister();
      } else if (typeof modelContext.unregisterTool === 'function') {
        modelContext.unregisterTool(name);
      }
    } catch {
      // Host browser rejections never break the UI
    }
  };

  const ready = (async () => {
    for (const def of toolDefs) {
      if (disposed) break;
      try {
        const result = modelContext.registerTool!(def);
        const handle = isThenable(result) ? await result : result;
        if (disposed) {
          invokeCleanupHandle(def.name, handle);
          break;
        }
        registeredHandles.push({ name: def.name, handle });
      } catch {
        // Host browser rejections never break the UI
      }
    }
  })();

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    while (registeredHandles.length > 0) {
      const entry = registeredHandles.pop()!;
      invokeCleanupHandle(entry.name, entry.handle);
    }
  };

  return {
    registered: true,
    toolNames: toolDefs.map((d) => d.name),
    cleanup,
    ready,
  };
}
