export type SortMode =
  | 'discount_desc'
  | 'avg_players_desc'
  | 'reviews_desc'
  | 'price_asc'
  | 'mechanics_desc';

export type PriceBand = 'all' | 'under_30' | 'under_80' | 'free';

export interface AtlasMechanicRef {
  id: string;                 // e.g. "automation-belt-routing"
  nameEn: string;             // e.g. "Conveyor routing"
  nameZh: string;             // e.g. "传送带路径规划"
  system: string;             // e.g. "automation" (one of 28 system IDs)
  tags?: string[];            // e.g. ["spatial", "optimization", "planning"]
  summaryEn: string;
  summaryZh: string;
  implementationEn?: string;
  implementationZh?: string;
  observationEn?: string;
  observationZh?: string;
  source?: string;
  sourceLabel?: string;
  image?: string;             // Gameplay Atlas screenshot URL
  imageKind?: 'mechanic' | 'system';
  atlasUrl: string;           // https://gameplayatlas.loopyhop.com/mechanic/<id>/
}

export interface SteamPriceCN {
  currency: 'CNY';
  initial: number;            // fen (integer, e.g. 13000 = ¥130.00; 0 if free or CN-unavailable)
  final: number;              // fen (integer)
  discountPercent: number;    // 0..100 integer
  initialFormatted: string;   // e.g. "¥ 130.00" (or "¥ 0.00" when free; "" when CN-unavailable)
  finalFormatted: string;     // e.g. "¥ 65.00" (or "Free" when free; "N/A (CN)" when CN-unavailable)
  isFree: boolean;
  availableInCN: boolean;
}

export interface SteamReviews {
  positive: number;
  negative: number;
  total: number;
  positivePercent: number;    // 0..100 integer: total > 0 ? Math.round((positive / total) * 100) : 0
  summaryLabel: string;       // e.g. "Overwhelmingly Positive"
}

export interface PlayerStats {
  avgPlayers30d: number | null;
  peakPlayers30d: number | null;
  currentPlayers: number | null;
  ccuYesterdayPeak: number | null;
  ownersEstimate?: string;    // e.g. "5,000,000 .. 10,000,000"
}

export interface AtlasGame {
  slug: string;               // unique URL-safe kebab-case slug derived from `name`
  name: string;               // English title from Gameplay Atlas `case.game`
  nameZh: string | null;      // Chinese title from `case.gameZh`
  steamAppId: number | null;
  steamUrl: string | null;    // https://store.steampowered.com/app/<appid>/?cc=cn
  headerImage: string | null; // Steam header.jpg or Gameplay Atlas fallback image
  systems: string[];          // unique Gameplay Atlas system IDs collected across game's mechanics
  tags: string[];             // unique Gameplay Atlas tag IDs collected across game's mechanics
  mechanicCount: number;      // === mechanics.length (>= 1)
  mechanics: AtlasMechanicRef[];
  priceCN: SteamPriceCN | null;
  reviews: SteamReviews | null;
  players: PlayerStats | null;
  updatedAt: string;          // ISO-8601
}

export interface AtlasSystemMeta {
  id: string;                 // e.g. "automation"
  nameEn: string;             // e.g. "Crafting & automation"
  nameZh: string;             // e.g. "制造与自动化"
  icon: string;               // Gameplay Atlas icon key (UI maps to Material Symbols)
  count: number;              // number of games in catalog belonging to this system
}

export interface AtlasMeta {
  region: 'CN';
  currency: 'CNY';
  lastUpdated: string;        // ISO-8601
  atlasAssetHash: string;
  totalGames: number;
  totalMechanics: number;
  totalSystems: number;       // 28
  steamMatchedGames: number;
  cnAvailableGames: number;
  onSaleCount: number;
  freeCount: number;
  nonSteamCount: number;
  systems: AtlasSystemMeta[];
  tags: string[];
}

export interface QueryGamesOptions {
  query?: string;
  system?: string;            // system ID (e.g. "automation") or "all" / "All Systems"
  tag?: string;
  mechanicId?: string;        // matches mechanic.id, nameEn (case-insensitive), or nameZh
  priceBand?: PriceBand;
  maxPriceCNY?: number;       // inclusive ceiling in CNY yuan (e.g. 30 => final <= 3000 fen)
  onSaleOnly?: boolean;
  includeFree?: boolean;      // default true; set false to exclude isFree games
  includeUnavailable?: boolean; // default true; priceBand/maxPriceCNY/onSaleOnly require availableInCN === true
  minReviewPercent?: number;
  minAvgPlayers30d?: number;
  sortBy?: SortMode;
  limit?: number;
}
