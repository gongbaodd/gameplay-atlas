import fs from 'node:fs/promises';
import path from 'node:path';
import { CANONICAL_ATLAS_SYSTEMS, mergeDynamicAtlasSystems } from './lib/atlas-systems.mjs';

const ATLAS_ORIGIN = 'https://gameplayatlas.loopyhop.com';
const ROOT_DIR = process.cwd();
const OVERRIDES_PATH = path.join(ROOT_DIR, 'data', 'steam-overrides.json');
const CATALOG_PATH = path.join(ROOT_DIR, 'data', 'atlas-catalog.json');
const STORESEARCH_CACHE_PATH = path.join(ROOT_DIR, 'data', 'cache', 'storesearch.json');

const NO_CACHE = process.argv.includes('--no-cache');
const MECHANIC_CONCURRENCY = 8;
const STORESEARCH_DELAY_MS = 280;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeGameKey(name) {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeTitleForComparison(name) {
  return String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2122|\u00ae|\u00a9/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function stripPunctuationForComparison(name) {
  return normalizeTitleForComparison(name)
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function toSlug(name) {
  const base = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'game';
}

async function fetchWithRetry(url, { asJson = true, retries = 3, label = url } = {}) {
  const backoffs = [600, 1800, 4500];
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'gameplay-atlas-tracker/1.0 (+https://github.com/gongbaodd/gameplay-atlas)',
          Accept: asJson ? 'application/json,text/plain,*/*' : 'text/html,application/javascript,*/*',
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${label}`);
      }
      return asJson ? await res.json() : await res.text();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const waitMs = (backoffs[attempt] ?? 4500) + Math.floor(Math.random() * 250);
        await sleep(waitMs);
      }
    }
  }
  throw lastError;
}

async function readJsonIfExists(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJsonPretty(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function extractAppIdFromUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  const patterns = [
    /store\.steampowered\.com\/app\/(\d+)/i,
    /\/steam\/apps\/(\d+)\//i,
    /steamcommunity\.com\/app\/(\d+)/i,
  ];
  for (const re of patterns) {
    const m = rawUrl.match(re);
    if (m) {
      const id = Number.parseInt(m[1], 10);
      if (Number.isInteger(id) && id > 0) return id;
    }
  }
  return null;
}

function resolveEmbeddedAppId(caseList) {
  const counts = new Map();
  const firstSeenOrder = [];
  for (const c of caseList) {
    const fields = [c.imageSource, c.originalImage, c.source];
    for (const f of fields) {
      const id = extractAppIdFromUrl(f);
      if (id !== null) {
        if (!counts.has(id)) {
          counts.set(id, 0);
          firstSeenOrder.push(id);
        }
        counts.set(id, counts.get(id) + 1);
      }
    }
  }
  if (firstSeenOrder.length === 0) return null;
  let bestId = firstSeenOrder[0];
  let bestCount = counts.get(bestId);
  for (const id of firstSeenOrder) {
    const c = counts.get(id);
    if (c > bestCount) {
      bestCount = c;
      bestId = id;
    }
  }
  return bestId;
}

function pickRichestCase(existing, incoming) {
  if (!existing) return incoming;
  const score = (c) =>
    (c.implementation?.en ? 2 : 0) +
    (c.implementation?.zh ? 1 : 0) +
    (c.observation?.en ? 2 : 0) +
    (c.observation?.zh ? 1 : 0) +
    (c.image ? 2 : 0) +
    (c.source ? 1 : 0) +
    (c.gameZh ? 1 : 0);
  return score(incoming) > score(existing) ? incoming : existing;
}

function matchStoreSearchItem(gameName, items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const targetNorm = normalizeTitleForComparison(gameName);
  const targetStripped = stripPunctuationForComparison(gameName);

  for (const item of items) {
    if (!item || item.type !== 'app' || typeof item.id !== 'number') continue;
    const itemNorm = normalizeTitleForComparison(item.name);
    if (itemNorm === targetNorm) {
      return { appId: item.id, matchedName: item.name, matchType: 'exact' };
    }
  }

  // Only allow stripped-punctuation fallback for non-trivial titles (>= 4 chars)
  if (targetStripped.length >= 4) {
    for (const item of items) {
      if (!item || item.type !== 'app' || typeof item.id !== 'number') continue;
      const itemStripped = stripPunctuationForComparison(item.name);
      if (itemStripped && itemStripped === targetStripped) {
        return { appId: item.id, matchedName: item.name, matchType: 'stripped' };
      }
    }
  }

  return null;
}

async function discoverAtlasAssets() {
  const html = await fetchWithRetry(`${ATLAS_ORIGIN}/`, {
    asJson: false,
    label: 'Gameplay Atlas homepage',
  });

  const primaryMatch = html.match(
    /<link[^>]+rel=["']preload["'][^>]+href=["'](\/assets\/[^"']+\/index\.json)["']/i
  );
  const fallbackMatch = html.match(/href=["'](\/assets\/[^"']+\/index\.json)["']/i);
  const indexPath = primaryMatch?.[1] ?? fallbackMatch?.[1];
  if (!indexPath) {
    throw new Error('Could not dynamically locate /assets/<hash>/index.json in Gameplay Atlas HTML');
  }

  const hashMatch = indexPath.match(/\/assets\/([^/]+)\/index\.json/i);
  if (!hashMatch) {
    throw new Error(`Could not derive atlasAssetHash from ${indexPath}`);
  }
  const atlasAssetHash = hashMatch[1];

  const appJsMatch = html.match(/src=["'](\/assets\/[^"']+\/app\.js)["']/i);
  const appJsPath = appJsMatch?.[1] ?? `/assets/${atlasAssetHash}/app.js`;

  return { indexPath, appJsPath, atlasAssetHash };
}

async function fetchMechanicDetails(mechanics, atlasAssetHash) {
  const cacheDir = path.join(ROOT_DIR, 'data', 'cache', 'atlas', atlasAssetHash, 'mechanics');
  await fs.mkdir(cacheDir, { recursive: true });

  const detailsMap = new Map();
  let cursor = 0;
  let cacheHits = 0;
  let fetchedCount = 0;

  async function worker() {
    while (cursor < mechanics.length) {
      const idx = cursor++;
      const mech = mechanics[idx];
      const cacheFile = path.join(cacheDir, `${mech.id}.json`);

      if (!NO_CACHE) {
        const cached = await readJsonIfExists(cacheFile, null);
        if (cached && cached.id === mech.id) {
          detailsMap.set(mech.id, cached);
          cacheHits++;
          continue;
        }
      }

      const url = `${ATLAS_ORIGIN}/assets/${atlasAssetHash}/mechanics/${mech.id}.json`;
      const detail = await fetchWithRetry(url, { asJson: true, label: `mechanic ${mech.id}` });
      detailsMap.set(mech.id, detail);
      fetchedCount++;
      await writeJsonPretty(cacheFile, detail);
    }
  }

  await Promise.all(Array.from({ length: MECHANIC_CONCURRENCY }, () => worker()));
  return { detailsMap, cacheHits, fetchedCount };
}

async function main() {
  console.log('[crawl-atlas] Discovering Gameplay Atlas asset paths...');
  const { indexPath, appJsPath, atlasAssetHash } = await discoverAtlasAssets();
  console.log(`[crawl-atlas] Discovered hash=${atlasAssetHash}, index=${indexPath}`);

  let systems = [...CANONICAL_ATLAS_SYSTEMS];
  try {
    const appJsText = await fetchWithRetry(`${ATLAS_ORIGIN}${appJsPath}`, {
      asJson: false,
      label: appJsPath,
    });
    systems = mergeDynamicAtlasSystems(appJsText, CANONICAL_ATLAS_SYSTEMS);
  } catch (err) {
    console.warn(`[crawl-atlas] Warning: could not parse ${appJsPath}, using canonical 28 systems: ${err.message}`);
  }

  const indexMechanics = await fetchWithRetry(`${ATLAS_ORIGIN}${indexPath}`, {
    asJson: true,
    label: indexPath,
  });
  if (!Array.isArray(indexMechanics)) {
    throw new Error('Expected /index.json to be a JSON Array');
  }
  console.log(`[crawl-atlas] Loaded ${indexMechanics.length} mechanics from index.json`);

  const { detailsMap, cacheHits, fetchedCount } = await fetchMechanicDetails(indexMechanics, atlasAssetHash);
  console.log(`[crawl-atlas] Mechanic details ready: ${detailsMap.size} total (${cacheHits} cached, ${fetchedCount} fetched)`);

  // Aggregate unique games keyed by normalizeGameKey(case.game)
  const gamesByKey = new Map();

  for (const mech of indexMechanics) {
    const detail = detailsMap.get(mech.id);
    const cases = Array.isArray(detail?.cases) && detail.cases.length > 0
      ? detail.cases
      : (Array.isArray(mech.cases) ? mech.cases : []);

    for (const c of cases) {
      if (!c || typeof c.game !== 'string' || !c.game.trim()) continue;
      const cleanName = c.game.trim().replace(/\s+/g, ' ');
      const key = normalizeGameKey(cleanName);

      if (!gamesByKey.has(key)) {
        gamesByKey.set(key, {
          key,
          name: cleanName,
          nameZh: null,
          allCases: [],
          mechanicsById: new Map(),
        });
      }

      const entry = gamesByKey.get(key);
      entry.allCases.push(c);
      if (!entry.nameZh && typeof c.gameZh === 'string' && c.gameZh.trim()) {
        entry.nameZh = c.gameZh.trim();
      }

      const prev = entry.mechanicsById.get(mech.id);
      const chosenCase = pickRichestCase(prev?.caseData, c);
      entry.mechanicsById.set(mech.id, {
        mech,
        caseData: chosenCase,
      });
    }
  }

  // Load manual overrides
  const overridesRaw = await readJsonIfExists(OVERRIDES_PATH, { byGameName: {} });
  const originalByGameName = (overridesRaw && typeof overridesRaw.byGameName === 'object' && overridesRaw.byGameName !== null)
    ? { ...overridesRaw.byGameName }
    : {};

  const normalizedOverrides = new Map();
  for (const [k, v] of Object.entries(originalByGameName)) {
    normalizedOverrides.set(normalizeGameKey(k), { key: k, value: v });
  }

  // Load storesearch cache
  const storesearchCache = NO_CACHE ? {} : await readJsonIfExists(STORESEARCH_CACHE_PATH, {});
  let storesearchDirty = false;
  let lastStoresearchCallAt = 0;

  let fromOverrides = 0;
  let fromOverridesNull = 0;
  let fromEmbeddedUrls = 0;
  let fromStoreSearch = 0;
  const unresolvedNames = [];
  const storesearchMatchesLog = [];

  const usedSlugs = new Set();
  const catalogGames = [];
  const allTagsSet = new Set();

  // Sort games deterministically by name
  const sortedEntries = [...gamesByKey.values()].sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of sortedEntries) {
    let steamAppId = null;
    let resolutionSource = 'unresolved';

    // Tier 1: Manual overrides (exact or normalized key)
    const exactOverrideHit = Object.prototype.hasOwnProperty.call(originalByGameName, entry.name);
    const normOverride = normalizedOverrides.get(entry.key);
    if (exactOverrideHit) {
      const val = originalByGameName[entry.name];
      if (typeof val === 'number' && Number.isInteger(val) && val > 0) {
        steamAppId = val;
        resolutionSource = 'override';
        fromOverrides++;
      } else if (val === null) {
        steamAppId = null;
        resolutionSource = 'override_null';
        fromOverridesNull++;
      }
    } else if (normOverride) {
      if (typeof normOverride.value === 'number' && Number.isInteger(normOverride.value) && normOverride.value > 0) {
        steamAppId = normOverride.value;
        resolutionSource = 'override';
        fromOverrides++;
      } else if (normOverride.value === null) {
        steamAppId = null;
        resolutionSource = 'override_null';
        fromOverridesNull++;
      }
    }

    // Tier 2: Embedded Steam URL extraction across all cases
    if (resolutionSource === 'unresolved') {
      const embeddedId = resolveEmbeddedAppId(entry.allCases);
      if (embeddedId !== null) {
        steamAppId = embeddedId;
        resolutionSource = 'embedded';
        fromEmbeddedUrls++;
      }
    }

    // Tier 3: Steam storesearch fallback
    if (resolutionSource === 'unresolved') {
      let searchResult = storesearchCache[entry.key];
      if (!searchResult) {
        const elapsed = Date.now() - lastStoresearchCallAt;
        if (elapsed < STORESEARCH_DELAY_MS) {
          await sleep(STORESEARCH_DELAY_MS - elapsed);
        }
        const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(entry.name)}&l=english&cc=cn`;
        try {
          lastStoresearchCallAt = Date.now();
          const payload = await fetchWithRetry(searchUrl, { asJson: true, label: `storesearch:${entry.name}` });
          searchResult = { items: Array.isArray(payload?.items) ? payload.items : [], fetchedAt: new Date().toISOString() };
          storesearchCache[entry.key] = searchResult;
          storesearchDirty = true;
        } catch (err) {
          console.warn(`[crawl-atlas] storesearch failed for "${entry.name}": ${err.message}`);
          searchResult = { items: [] };
        }
      }

      const matched = matchStoreSearchItem(entry.name, searchResult.items);
      if (matched) {
        steamAppId = matched.appId;
        resolutionSource = 'storesearch';
        fromStoreSearch++;
        storesearchMatchesLog.push(`"${entry.name}" -> ${matched.appId} ("${matched.matchedName}", ${matched.matchType})`);
      } else {
        unresolvedNames.push(entry.name);
        if (!Object.prototype.hasOwnProperty.call(originalByGameName, entry.name) && !normOverride) {
          originalByGameName[entry.name] = null;
        }
      }
    }

    // Build mechanics array
    const mechanics = [];
    for (const { mech, caseData } of entry.mechanicsById.values()) {
      const tags = Array.isArray(mech.tags) ? mech.tags : [];
      for (const t of tags) allTagsSet.add(t);

      const ref = {
        id: mech.id,
        nameEn: mech.name?.en ?? mech.id,
        nameZh: mech.name?.zh ?? mech.name?.en ?? mech.id,
        system: mech.system,
        tags,
        summaryEn: mech.summary?.en ?? '',
        summaryZh: mech.summary?.zh ?? '',
        atlasUrl: `${ATLAS_ORIGIN}/mechanic/${mech.id}/`,
      };
      if (caseData.implementation?.en) ref.implementationEn = caseData.implementation.en;
      if (caseData.implementation?.zh) ref.implementationZh = caseData.implementation.zh;
      if (caseData.observation?.en) ref.observationEn = caseData.observation.en;
      if (caseData.observation?.zh) ref.observationZh = caseData.observation.zh;
      if (caseData.source) ref.source = caseData.source;
      if (caseData.sourceLabel) ref.sourceLabel = caseData.sourceLabel;
      if (caseData.image) ref.image = caseData.image;
      if (caseData.imageKind === 'mechanic' || caseData.imageKind === 'system') {
        ref.imageKind = caseData.imageKind;
      }
      mechanics.push(ref);
    }

    const gameSystems = [...new Set(mechanics.map((m) => m.system))];
    const gameTags = [...new Set(mechanics.flatMap((m) => m.tags || []))];
    const fallbackImage = entry.allCases.find((c) => typeof c.image === 'string' && c.image.trim())?.image?.trim() ?? null;

    let slug = toSlug(entry.name);
    if (usedSlugs.has(slug)) {
      let suffix = 2;
      while (usedSlugs.has(`${slug}-${suffix}`)) suffix++;
      slug = `${slug}-${suffix}`;
    }
    usedSlugs.add(slug);

    catalogGames.push({
      slug,
      name: entry.name,
      nameZh: entry.nameZh,
      steamAppId,
      steamUrl: steamAppId !== null ? `https://store.steampowered.com/app/${steamAppId}/?cc=cn` : null,
      fallbackImage,
      systems: gameSystems,
      tags: gameTags,
      mechanicCount: mechanics.length,
      mechanics,
      resolutionSource,
    });
  }

  if (storesearchDirty) {
    await writeJsonPretty(STORESEARCH_CACHE_PATH, storesearchCache);
  }

  // Persist overrides (preserving all existing manually curated entries)
  const sortedOverrides = {};
  for (const k of Object.keys(originalByGameName).sort((a, b) => a.localeCompare(b))) {
    sortedOverrides[k] = originalByGameName[k];
  }
  await writeJsonPretty(OVERRIDES_PATH, { byGameName: sortedOverrides });

  // Compute system counts across catalog
  const systemCounts = new Map(systems.map((s) => [s.id, 0]));
  for (const g of catalogGames) {
    for (const sysId of g.systems) {
      systemCounts.set(sysId, (systemCounts.get(sysId) ?? 0) + 1);
    }
  }

  const catalog = {
    atlasAssetHash,
    crawledAt: new Date().toISOString(),
    totalMechanics: indexMechanics.length,
    systems: systems.map((s) => ({ ...s, count: systemCounts.get(s.id) ?? 0 })),
    tags: [...allTagsSet].sort(),
    games: catalogGames,
  };
  await writeJsonPretty(CATALOG_PATH, catalog);

  const totalGames = catalogGames.length;
  const steamMatched = catalogGames.filter((g) => g.steamAppId !== null).length;
  const resolutionRate = totalGames > 0 ? ((steamMatched / totalGames) * 100).toFixed(1) : '0.0';

  console.log('\n=== AppID Resolution Summary ===');
  console.log(`totalGames:        ${totalGames}`);
  console.log(`fromOverrides:     ${fromOverrides} (plus ${fromOverridesNull} explicit non-Steam overrides)`);
  console.log(`fromEmbeddedUrls:  ${fromEmbeddedUrls}`);
  console.log(`fromStoreSearch:   ${fromStoreSearch}`);
  console.log(`unresolved:        ${unresolvedNames.length}`);
  console.log(`steamMatched:      ${steamMatched}/${totalGames} (${resolutionRate}%)`);

  if (storesearchMatchesLog.length > 0) {
    console.log('\nStoresearch matches:');
    for (const line of storesearchMatchesLog) console.log(`  - ${line}`);
  }
  if (unresolvedNames.length > 0) {
    console.log('\nUnresolved titles (recorded as null in data/steam-overrides.json):');
    for (const name of unresolvedNames) console.log(`  - ${name}`);
  }
}

main().catch((err) => {
  console.error('[crawl-atlas] Fatal error:', err);
  process.exit(1);
});
