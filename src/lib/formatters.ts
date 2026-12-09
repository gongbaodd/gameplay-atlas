import type { AtlasGame, AtlasSystemMeta, SortMode } from '../types/atlas';
import { formatPriceCNY } from './queryGames';

export type UILanguage = 'en' | 'zh';

const SYSTEM_ICON_MAP: Record<string, string> = {
  sprout: 'potted_plant',
  fish: 'phishing',
  flame: 'local_fire_department',
  pick: 'hardware',
  gear: 'precision_manufacturing',
  blocks: 'home_work',
  bag: 'inventory_2',
  puzzle: 'extension',
  swords: 'swords',
  compass: 'explore',
  people: 'groups',
  chart: 'trending_up',
};

const SYSTEM_ID_ICON_OVERRIDE: Record<string, string> = {
  farming: 'potted_plant',
  fishing: 'phishing',
  cooking: 'restaurant',
  gathering: 'hardware',
  automation: 'precision_manufacturing',
  building: 'home_work',
  inventory: 'inventory_2',
  puzzles: 'extension',
  combat: 'swords',
  exploration: 'explore',
  relationships: 'diversity_3',
  commerce: 'storefront',
  deckbuilding: 'style',
  progression: 'trending_up',
  survival: 'campground',
  stealth: 'visibility_off',
  defense: 'shield',
  cooperation: 'handshake',
  ecology: 'eco',
  matching: 'grid_on',
  projectiles: 'gps_fixed',
  movement: 'sprint',
  command: 'tactic',
  allocation: 'balance',
  narrative: 'forum',
  incremental: 'payments',
  rhythm: 'music_note',
  driving: 'directions_car',
};

export function getSystemMaterialIcon(systemId: string, atlasIconKey?: string): string {
  if (SYSTEM_ID_ICON_OVERRIDE[systemId]) {
    return SYSTEM_ID_ICON_OVERRIDE[systemId];
  }
  if (atlasIconKey && SYSTEM_ICON_MAP[atlasIconKey]) {
    return SYSTEM_ICON_MAP[atlasIconKey];
  }
  return 'category';
}

export function getSystemLabel(
  systemId: string,
  systemsMeta: AtlasSystemMeta[],
  lang: UILanguage
): string {
  const found = systemsMeta.find((s) => s.id === systemId);
  if (!found) return systemId;
  return lang === 'zh' ? found.nameZh : found.nameEn;
}

export function formatGameTitle(game: AtlasGame, lang: UILanguage): string {
  if (lang === 'zh' && game.nameZh) {
    return `${game.nameZh} · ${game.name}`;
  }
  return game.nameZh ? `${game.name} · ${game.nameZh}` : game.name;
}

export function formatCompactCount(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}k`;
  }
  return String(n);
}

export function formatLastUpdated(isoString: string | undefined, lang: UILanguage): string {
  if (!isoString) return lang === 'zh' ? '未知' : 'Unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  try {
    return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatDrawerMetrics(game: AtlasGame, lang: UILanguage): string {
  const pricePart = (() => {
    if (!game.priceCN) {
      return lang === 'zh' ? '非 Steam 平台' : 'Non-Steam';
    }
    if (!game.priceCN.availableInCN) {
      return 'CN N/A';
    }
    if (game.priceCN.isFree) {
      return lang === 'zh' ? '免费 (CN)' : 'Free';
    }
    const finalStr = formatPriceCNY(game.priceCN.final);
    if (game.priceCN.discountPercent > 0) {
      return `${finalStr} (-${game.priceCN.discountPercent}%)`;
    }
    return `${finalStr} (${lang === 'zh' ? '原价' : 'Base'})`;
  })();

  const playersPart = game.players?.avgPlayers30d != null
    ? `${game.players.avgPlayers30d >= 1000 ? `${(game.players.avgPlayers30d / 1000).toFixed(1)}k` : game.players.avgPlayers30d} avg`
    : '—';

  const reviewsPart = game.reviews
    ? `${game.reviews.positivePercent}% (${formatCompactCount(game.reviews.total)})`
    : '—';

  return `${pricePart} · ${playersPart} · ${reviewsPart}`;
}

export const SORT_MODE_LABELS: Record<SortMode, { en: string; zh: string }> = {
  discount_desc: { en: 'Highest Discount %', zh: '最高折扣 %' },
  avg_players_desc: { en: 'Most Avg Players (30d)', zh: '30日平均在线最高' },
  reviews_desc: { en: 'Highest Review %', zh: '好评率最高' },
  price_asc: { en: 'Lowest Price (¥)', zh: '价格最低 (¥)' },
  mechanics_desc: { en: 'Most Atlas Mechanics', zh: '收录机制最多' },
};

export const FALLBACK_CARD_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 215" fill="none">
      <rect width="460" height="215" fill="#181B26"/>
      <rect x="1" y="1" width="458" height="213" stroke="#484555" stroke-width="2"/>
      <circle cx="230" cy="95" r="28" fill="#272935" stroke="#6C4DF6" stroke-width="2"/>
      <path d="M218 95h24M230 83v24" stroke="#C9BFFF" stroke-width="2.5" stroke-linecap="round"/>
      <text x="230" y="148" text-anchor="middle" fill="#C9C4D8" font-family="sans-serif" font-size="13" font-weight="600">GAMEPLAY ATLAS × STEAM CN</text>
    </svg>`
  );
