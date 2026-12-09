import fs from 'node:fs/promises';
import path from 'node:path';
import { CANONICAL_ATLAS_SYSTEMS } from './lib/atlas-systems.mjs';

const ROOT_DIR = process.cwd();
const CATALOG_PATH = path.join(ROOT_DIR, 'data', 'atlas-catalog.json');
const OVERRIDES_PATH = path.join(ROOT_DIR, 'data', 'steam-overrides.json');
const DEALS_OUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'atlas-deals.json');
const META_OUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'meta.json');
const STEAM_CACHE_DIR = path.join(ROOT_DIR, 'data', 'cache', 'steam');

const NO_CACHE = process.argv.includes('--no-cache');
const TTL_ARG = process.argv.find((a) => a.startsWith('--cache-ttl-hours='));
const CACHE_TTL_HOURS = TTL_ARG ? Math.max(0, Number(TTL_ARG.split('=')[1]) || 0) : null;

const STEAMSPY_TTL_MS = (CACHE_TTL_HOURS ?? 24) * 60 * 60 * 1000;
const STEAMCHARTS_TTL_MS = (CACHE_TTL_HOURS ?? 12) * 60 * 60 * 1000;
const PRICING_TTL_MS = (CACHE_TTL_HOURS ?? 6) * 60 * 60 * 1000;
const PLAYERS_TTL_MS = (CACHE_TTL_HOURS ?? 1) * 60 * 60 * 1000;

const APPDETAILS_BATCH_SIZE = 30;
const APPDETAILS_BATCH_DELAY_MS = 300;
const STEAMSPY_INTERVAL_MS = 1080;
const STEAMCHARTS_INTERVAL_MS = 360;
const CURRENT_PLAYERS_INTERVAL_MS = 160;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeGameKey(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatCNY(fen) {
  return `¥ ${(fen / 100).toFixed(2)}`;
}

function makeUnavailablePriceCN() {
  return {
    currency: 'CNY',
    initial: 0,
    final: 0,
    discountPercent: 0,
    initialFormatted: '',
    finalFormatted: 'N/A (CN)',
    isFree: false,
    availableInCN: false,
  };
}

function makeFreePriceCN() {
  return {
    currency: 'CNY',
    initial: 0,
    final: 0,
    discountPercent: 0,
    initialFormatted: '¥ 0.00',
    finalFormatted: 'Free',
    isFree: true,
    availableInCN: true,
  };
}

function deriveReviewSummaryLabel(positivePercent, total) {
  if (total === 0) return 'No User Reviews';
  if (positivePercent >= 95 && total >= 500) return 'Overwhelmingly Positive';
  if (positivePercent >= 80 && total >= 50) return 'Very Positive';
  if (positivePercent >= 70) return 'Mostly Positive';
  if (positivePercent >= 40) return 'Mixed';
  if (positivePercent >= 20) return 'Mostly Negative';
  return 'Negative';
}

async function readFreshCache(filePath, ttlMs) {
  if (NO_CACHE) return null;
  try {
    const stat = await fs.stat(filePath);
    if (Date.now() - stat.mtimeMs > ttlMs) return null;
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeJsonPretty(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

async function fetchJsonWithRetry(url, { label = url, retries = 3, timeoutMs = 15000 } = {}) {
  const backoffs = [1000, 3000, 8000];
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'gameplay-atlas-tracker/1.0 (+https://github.com/gongbaodd/gameplay-atlas)',
          Accept: 'application/json,text/plain,*/*',
        },
      });
      clearTimeout(timer);

      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP ${res.status} (${label})`);
      }
      if (!res.ok) {
        // Non-retryable 4xx (e.g. 404 on SteamCharts)
        const err = new Error(`HTTP ${res.status} (${label})`);
        err.nonRetryable = true;
        throw err;
      }
      const text = await res.text();
      if (!text || text.trim().startsWith('<')) {
        const err = new Error(`Non-JSON response (${label})`);
        err.nonRetryable = true;
        throw err;
      }
      return JSON.parse(text);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (err?.nonRetryable || attempt >= retries) break;
      const waitMs = (backoffs[attempt] ?? 8000) + Math.floor(Math.random() * 400);
      await sleep(waitMs);
    }
  }
  throw lastErr;
}

async function fetchSteamCNPricing(appIds) {
  const priceMap = new Map();
  const missingIds = [];

  for (const appId of appIds) {
    const cached = await readFreshCache(
      path.join(STEAM_CACHE_DIR, 'pricing', `${appId}.json`),
      PRICING_TTL_MS
    );
    if (cached && cached.currency === 'CNY') {
      priceMap.set(appId, cached);
    } else {
      missingIds.push(appId);
    }
  }

  console.log(`[enrich-steam] Pricing: ${priceMap.size} cached, ${missingIds.length} to fetch`);

  const needsBasicCheck = [];
  for (let i = 0; i < missingIds.length; i += APPDETAILS_BATCH_SIZE) {
    const batch = missingIds.slice(i, i + APPDETAILS_BATCH_SIZE);
    const url = `https://store.steampowered.com/api/appdetails?appids=${batch.join(',')}&cc=cn&filters=price_overview`;

    try {
      const payload = await fetchJsonWithRetry(url, { label: `appdetails batch ${i / APPDETAILS_BATCH_SIZE + 1}` });
      for (const appId of batch) {
        const entry = payload?.[String(appId)];
        if (entry?.success === true && entry.data && !Array.isArray(entry.data) && entry.data.price_overview) {
          const po = entry.data.price_overview;
          const initial = Number.isFinite(po.initial) ? Math.max(0, Math.round(po.initial)) : 0;
          const final = Number.isFinite(po.final) ? Math.max(0, Math.round(po.final)) : 0;
          const discountPercent = Number.isFinite(po.discount_percent)
            ? Math.max(0, Math.min(100, Math.round(po.discount_percent)))
            : 0;
          const isFree = final === 0 && discountPercent === 0;
          const finalFormatted = (po.final_formatted && String(po.final_formatted).trim()) || (isFree ? 'Free' : formatCNY(final));
          const initialFormatted = (po.initial_formatted && String(po.initial_formatted).trim()) || formatCNY(initial);

          const priceCN = {
            currency: 'CNY',
            initial,
            final,
            discountPercent,
            initialFormatted,
            finalFormatted,
            isFree,
            availableInCN: true,
          };
          priceMap.set(appId, priceCN);
          await writeJsonPretty(path.join(STEAM_CACHE_DIR, 'pricing', `${appId}.json`), priceCN);
        } else if (entry?.success === true && Array.isArray(entry.data)) {
          needsBasicCheck.push(appId);
        } else {
          const unavailable = makeUnavailablePriceCN();
          priceMap.set(appId, unavailable);
          await writeJsonPretty(path.join(STEAM_CACHE_DIR, 'pricing', `${appId}.json`), unavailable);
        }
      }
    } catch (err) {
      console.warn(`[enrich-steam] Warning: pricing batch failed (${err.message}); degrading batch to N/A (CN)`);
      for (const appId of batch) {
        priceMap.set(appId, makeUnavailablePriceCN());
      }
    }

    if (i + APPDETAILS_BATCH_SIZE < missingIds.length) {
      await sleep(APPDETAILS_BATCH_DELAY_MS);
    }
  }

  if (needsBasicCheck.length > 0) {
    console.log(`[enrich-steam] Checking filters=basic for ${needsBasicCheck.length} F2P/unpriced apps...`);
  }

  for (let idx = 0; idx < needsBasicCheck.length; idx++) {
    const appId = needsBasicCheck[idx];
    const url = `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=cn&filters=basic`;
    let priceCN = makeUnavailablePriceCN();
    try {
      const payload = await fetchJsonWithRetry(url, { label: `appdetails basic ${appId}` });
      const entry = payload?.[String(appId)];
      if (entry?.success === true && entry.data?.is_free === true) {
        priceCN = makeFreePriceCN();
      }
    } catch (err) {
      console.warn(`[enrich-steam] Warning: filters=basic failed for ${appId}: ${err.message}`);
    }
    priceMap.set(appId, priceCN);
    await writeJsonPretty(path.join(STEAM_CACHE_DIR, 'pricing', `${appId}.json`), priceCN);
    if (idx + 1 < needsBasicCheck.length) {
      await sleep(APPDETAILS_BATCH_DELAY_MS);
    }
  }

  return priceMap;
}

async function fetchSteamSpyAll(appIds) {
  const resultMap = new Map();
  let cacheHits = 0;
  let fetched = 0;
  let failed = 0;
  let lastReqAt = 0;

  for (const appId of appIds) {
    const cacheFile = path.join(STEAM_CACHE_DIR, 'steamspy', `${appId}.json`);
    const cached = await readFreshCache(cacheFile, STEAMSPY_TTL_MS);
    if (cached) {
      resultMap.set(appId, cached);
      cacheHits++;
      continue;
    }

    const elapsed = Date.now() - lastReqAt;
    if (elapsed < STEAMSPY_INTERVAL_MS) {
      await sleep(STEAMSPY_INTERVAL_MS - elapsed);
    }

    lastReqAt = Date.now();
    try {
      const d = await fetchJsonWithRetry(
        `https://steamspy.com/api.php?request=appdetails&appid=${appId}`,
        { label: `steamspy:${appId}`, retries: 2 }
      );
      const positive = Number(d?.positive) || 0;
      const negative = Number(d?.negative) || 0;
      const total = positive + negative;
      const positivePercent = total > 0 ? Math.round((positive / total) * 100) : 0;

      const parsed = {
        reviews: total > 0
          ? {
              positive,
              negative,
              total,
              positivePercent,
              summaryLabel: deriveReviewSummaryLabel(positivePercent, total),
            }
          : null,
        ccuYesterdayPeak: typeof d?.ccu === 'number' && Number.isFinite(d.ccu) && d.ccu >= 0 ? d.ccu : null,
        ownersEstimate: typeof d?.owners === 'string' && d.owners.trim() ? d.owners.trim() : undefined,
      };
      resultMap.set(appId, parsed);
      await writeJsonPretty(cacheFile, parsed);
      fetched++;
    } catch (err) {
      failed++;
      if (failed <= 10) {
        console.warn(`[enrich-steam] Warning: SteamSpy failed for ${appId}: ${err.message}`);
      }
      resultMap.set(appId, { reviews: null, ccuYesterdayPeak: null, ownersEstimate: undefined });
    }
  }

  console.log(`[enrich-steam] SteamSpy complete: ${cacheHits} cached, ${fetched} fetched, ${failed} degraded`);
  return resultMap;
}

async function fetchSteamChartsAll(appIds) {
  const resultMap = new Map();
  let cacheHits = 0;
  let fetched = 0;
  let failed = 0;
  let lastReqAt = 0;
  const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

  for (const appId of appIds) {
    const cacheFile = path.join(STEAM_CACHE_DIR, 'steamcharts', `${appId}.json`);
    const cached = await readFreshCache(cacheFile, STEAMCHARTS_TTL_MS);
    if (cached) {
      resultMap.set(appId, cached);
      cacheHits++;
      continue;
    }

    const elapsed = Date.now() - lastReqAt;
    if (elapsed < STEAMCHARTS_INTERVAL_MS) {
      await sleep(STEAMCHARTS_INTERVAL_MS - elapsed);
    }

    lastReqAt = Date.now();
    try {
      const rows = await fetchJsonWithRetry(
        `https://steamcharts.com/app/${appId}/chart-data.json`,
        { label: `steamcharts:${appId}`, retries: 1 }
      );
      const recent = Array.isArray(rows)
        ? rows.filter(
            (r) =>
              Array.isArray(r) &&
              typeof r[0] === 'number' &&
              r[0] >= cutoffMs &&
              typeof r[1] === 'number' &&
              Number.isFinite(r[1]) &&
              r[1] >= 0
          )
        : [];

      const stats =
        recent.length > 0
          ? {
              avgPlayers30d: Math.round(recent.reduce((acc, r) => acc + r[1], 0) / recent.length),
              peakPlayers30d: Math.max(...recent.map((r) => r[1])),
            }
          : { avgPlayers30d: null, peakPlayers30d: null };

      resultMap.set(appId, stats);
      await writeJsonPretty(cacheFile, stats);
      fetched++;
    } catch (err) {
      failed++;
      const empty = { avgPlayers30d: null, peakPlayers30d: null };
      resultMap.set(appId, empty);
      // Cache 404/empty briefly so repeated local runs aren't stalled, skipped on --no-cache
      if (String(err.message).includes('404') || String(err.message).includes('Non-JSON')) {
        await writeJsonPretty(cacheFile, empty);
      }
    }
  }

  console.log(`[enrich-steam] SteamCharts complete: ${cacheHits} cached, ${fetched} fetched, ${failed} unavailable`);
  return resultMap;
}

async function fetchCurrentPlayersAll(appIds) {
  const resultMap = new Map();
  let cacheHits = 0;
  let fetched = 0;
  let failed = 0;
  let lastReqAt = 0;

  for (const appId of appIds) {
    const cacheFile = path.join(STEAM_CACHE_DIR, 'players', `${appId}.json`);
    const cached = await readFreshCache(cacheFile, PLAYERS_TTL_MS);
    if (cached && typeof cached === 'object' && 'currentPlayers' in cached) {
      resultMap.set(appId, cached.currentPlayers);
      cacheHits++;
      continue;
    }

    const elapsed = Date.now() - lastReqAt;
    if (elapsed < CURRENT_PLAYERS_INTERVAL_MS) {
      await sleep(CURRENT_PLAYERS_INTERVAL_MS - elapsed);
    }

    lastReqAt = Date.now();
    try {
      const json = await fetchJsonWithRetry(
        `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`,
        { label: `currentPlayers:${appId}`, retries: 1 }
      );
      const count =
        json?.response?.result === 1 &&
        typeof json.response.player_count === 'number' &&
        Number.isFinite(json.response.player_count) &&
        json.response.player_count >= 0
          ? json.response.player_count
          : null;
      resultMap.set(appId, count);
      await writeJsonPretty(cacheFile, { currentPlayers: count });
      fetched++;
    } catch {
      failed++;
      resultMap.set(appId, null);
    }
  }

  console.log(`[enrich-steam] CurrentPlayers complete: ${cacheHits} cached, ${fetched} fetched, ${failed} degraded`);
  return resultMap;
}

async function main() {
  const catalogRaw = await fs.readFile(CATALOG_PATH, 'utf8');
  const catalog = JSON.parse(catalogRaw);

  let overridesByName = {};
  try {
    const ovRaw = await fs.readFile(OVERRIDES_PATH, 'utf8');
    const ov = JSON.parse(ovRaw);
    if (ov && typeof ov.byGameName === 'object' && ov.byGameName !== null) {
      overridesByName = ov.byGameName;
    }
  } catch {
    // optional
  }

  const normalizedOverrides = new Map();
  for (const [k, v] of Object.entries(overridesByName)) {
    normalizedOverrides.set(normalizeGameKey(k), v);
  }

  const gamesWithOverrides = catalog.games.map((g) => {
    let steamAppId = g.steamAppId ?? null;
    if (Object.prototype.hasOwnProperty.call(overridesByName, g.name)) {
      steamAppId = overridesByName[g.name];
    } else if (normalizedOverrides.has(normalizeGameKey(g.name))) {
      steamAppId = normalizedOverrides.get(normalizeGameKey(g.name));
    }
    return {
      ...g,
      steamAppId: typeof steamAppId === 'number' && Number.isInteger(steamAppId) && steamAppId > 0 ? steamAppId : null,
    };
  });

  const uniqueAppIds = [...new Set(gamesWithOverrides.map((g) => g.steamAppId).filter((id) => id !== null))];
  console.log(`[enrich-steam] Enriching ${gamesWithOverrides.length} games (${uniqueAppIds.length} unique Steam AppIDs, noCache=${NO_CACHE})`);

  // Run independent host pipelines in parallel, each respecting its own per-host rate limit
  const [priceMap, steamSpyMap, steamChartsMap, currentPlayersMap] = await Promise.all([
    fetchSteamCNPricing(uniqueAppIds),
    fetchSteamSpyAll(uniqueAppIds),
    fetchSteamChartsAll(uniqueAppIds),
    fetchCurrentPlayersAll(uniqueAppIds),
  ]);

  const nowIso = new Date().toISOString();

  const deals = gamesWithOverrides.map((g) => {
    const appId = g.steamAppId;
    if (appId === null) {
      return {
        slug: g.slug,
        name: g.name,
        nameZh: g.nameZh ?? null,
        steamAppId: null,
        steamUrl: null,
        headerImage: g.fallbackImage ?? null,
        systems: g.systems,
        tags: g.tags,
        mechanicCount: g.mechanics.length,
        mechanics: g.mechanics,
        priceCN: null,
        reviews: null,
        players: null,
        updatedAt: nowIso,
      };
    }

    const priceCN = priceMap.get(appId) ?? makeUnavailablePriceCN();
    const spy = steamSpyMap.get(appId) ?? { reviews: null, ccuYesterdayPeak: null, ownersEstimate: undefined };
    const charts = steamChartsMap.get(appId) ?? { avgPlayers30d: null, peakPlayers30d: null };
    const currentPlayers = currentPlayersMap.get(appId) ?? null;

    const players = {
      avgPlayers30d: charts.avgPlayers30d,
      peakPlayers30d: charts.peakPlayers30d,
      currentPlayers,
      ccuYesterdayPeak: spy.ccuYesterdayPeak,
      ...(spy.ownersEstimate ? { ownersEstimate: spy.ownersEstimate } : {}),
    };

    return {
      slug: g.slug,
      name: g.name,
      nameZh: g.nameZh ?? null,
      steamAppId: appId,
      steamUrl: `https://store.steampowered.com/app/${appId}/?cc=cn`,
      headerImage: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
      systems: g.systems,
      tags: g.tags,
      mechanicCount: g.mechanics.length,
      mechanics: g.mechanics,
      priceCN,
      reviews: spy.reviews,
      players,
      updatedAt: nowIso,
    };
  });

  // Sort default deals output cleanly by discount desc -> avgPlayers30d desc -> mechanicCount desc
  deals.sort((a, b) => {
    const discDiff = (b.priceCN?.discountPercent ?? -1) - (a.priceCN?.discountPercent ?? -1);
    if (discDiff !== 0) return discDiff;
    const avgDiff = (b.players?.avgPlayers30d ?? -1) - (a.players?.avgPlayers30d ?? -1);
    if (avgDiff !== 0) return avgDiff;
    return b.mechanicCount - a.mechanicCount;
  });

  const baseSystems =
    Array.isArray(catalog.systems) && catalog.systems.length === 28
      ? catalog.systems
      : CANONICAL_ATLAS_SYSTEMS;

  const sysCounts = new Map(baseSystems.map((s) => [s.id, 0]));
  const allTags = new Set();

  for (const g of deals) {
    for (const sysId of g.systems) {
      sysCounts.set(sysId, (sysCounts.get(sysId) ?? 0) + 1);
    }
    for (const tag of g.tags) {
      allTags.add(tag);
    }
  }

  const meta = {
    region: 'CN',
    currency: 'CNY',
    lastUpdated: nowIso,
    atlasAssetHash: catalog.atlasAssetHash,
    totalGames: deals.length,
    totalMechanics: catalog.totalMechanics ?? deals.reduce((s, g) => s + g.mechanicCount, 0),
    totalSystems: baseSystems.length,
    steamMatchedGames: deals.filter((g) => g.steamAppId !== null).length,
    cnAvailableGames: deals.filter((g) => g.priceCN?.availableInCN === true).length,
    onSaleCount: deals.filter((g) => g.priceCN?.availableInCN === true && g.priceCN.discountPercent > 0).length,
    freeCount: deals.filter((g) => g.priceCN?.availableInCN === true && g.priceCN.isFree === true).length,
    nonSteamCount: deals.filter((g) => g.steamAppId === null).length,
    systems: baseSystems.map((s) => ({
      id: s.id,
      nameEn: s.nameEn,
      nameZh: s.nameZh,
      icon: s.icon,
      count: sysCounts.get(s.id) ?? 0,
    })),
    tags: [...allTags].sort(),
  };

  await writeJsonPretty(DEALS_OUT_PATH, deals);
  await writeJsonPretty(META_OUT_PATH, meta);

  console.log('\n=== Steam CN Enrichment Summary ===');
  console.log(`totalGames:        ${meta.totalGames}`);
  console.log(`totalMechanics:    ${meta.totalMechanics}`);
  console.log(`steamMatchedGames: ${meta.steamMatchedGames}`);
  console.log(`cnAvailableGames:  ${meta.cnAvailableGames}`);
  console.log(`onSaleCount:       ${meta.onSaleCount}`);
  console.log(`freeCount:         ${meta.freeCount}`);
  console.log(`nonSteamCount:     ${meta.nonSteamCount}`);
  console.log(`withReviews:       ${deals.filter((g) => g.reviews !== null).length}`);
  console.log(`with30dPlayers:    ${deals.filter((g) => g.players?.avgPlayers30d != null).length}`);
}

main().catch((err) => {
  console.error('[enrich-steam] Fatal error:', err);
  process.exit(1);
});
