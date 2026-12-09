import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const DEALS_PATH = path.join(ROOT_DIR, 'public', 'data', 'atlas-deals.json');
const META_PATH = path.join(ROOT_DIR, 'public', 'data', 'meta.json');

const ATLAS_URL_REGEX = /^https:\/\/gameplayatlas\.loopyhop\.com\/mechanic\/[a-z0-9_-]+\/$/;

async function main() {
  const errors = [];

  let deals;
  let meta;
  try {
    deals = JSON.parse(await fs.readFile(DEALS_PATH, 'utf8'));
  } catch (err) {
    console.error(`[validate-data] Failed to read ${DEALS_PATH}: ${err.message}`);
    process.exit(1);
  }
  try {
    meta = JSON.parse(await fs.readFile(META_PATH, 'utf8'));
  } catch (err) {
    console.error(`[validate-data] Failed to read ${META_PATH}: ${err.message}`);
    process.exit(1);
  }

  // Rule 1: non-empty array, unique non-empty slug, non-empty name
  if (!Array.isArray(deals) || deals.length === 0) {
    errors.push('atlas-deals.json must be a non-empty array');
  } else {
    const seenSlugs = new Set();

    for (let i = 0; i < deals.length; i++) {
      const g = deals[i];
      const label = g?.name || `index[${i}]`;

      if (typeof g?.slug !== 'string' || !g.slug.trim()) {
        errors.push(`${label}: empty or invalid slug`);
      } else if (seenSlugs.has(g.slug)) {
        errors.push(`${label}: duplicate slug "${g.slug}"`);
      } else {
        seenSlugs.add(g.slug);
      }

      if (typeof g?.name !== 'string' || !g.name.trim()) {
        errors.push(`${label}: empty or invalid name`);
      }

      // Rule 2: mechanicCount === mechanics.length >= 1; systems.length >= 1; all mechanic.system in game.systems
      if (!Array.isArray(g?.mechanics) || g.mechanics.length < 1) {
        errors.push(`${label}: mechanics must be a non-empty array`);
      } else {
        if (g.mechanicCount !== g.mechanics.length) {
          errors.push(`${label}: mechanicCount (${g.mechanicCount}) !== mechanics.length (${g.mechanics.length})`);
        }
        if (!Array.isArray(g.systems) || g.systems.length < 1) {
          errors.push(`${label}: systems must be a non-empty array`);
        }
        const sysSet = new Set(Array.isArray(g.systems) ? g.systems : []);
        for (const m of g.mechanics) {
          if (!sysSet.has(m.system)) {
            errors.push(`${label}: mechanic "${m.id}" system "${m.system}" missing from game.systems`);
          }
          // Rule 3: strict atlasUrl regex
          if (typeof m.atlasUrl !== 'string' || !ATLAS_URL_REGEX.test(m.atlasUrl)) {
            errors.push(`${label}: invalid atlasUrl "${m.atlasUrl}"`);
          }
        }
      }

      // Rule 4 & 5: Non-Steam vs Steam invariants
      if (g.steamAppId === null) {
        if (g.steamUrl !== null) errors.push(`${label}: non-Steam game must have steamUrl === null`);
        if (g.priceCN !== null) errors.push(`${label}: non-Steam game must have priceCN === null`);
        if (g.reviews !== null) errors.push(`${label}: non-Steam game must have reviews === null`);
        if (g.players !== null) errors.push(`${label}: non-Steam game must have players === null`);
      } else {
        const expectedSteamUrl = `https://store.steampowered.com/app/${g.steamAppId}/?cc=cn`;
        if (typeof g.steamAppId !== 'number' || !Number.isInteger(g.steamAppId) || g.steamAppId <= 0) {
          errors.push(`${label}: invalid steamAppId "${g.steamAppId}"`);
        }
        if (g.steamUrl !== expectedSteamUrl) {
          errors.push(`${label}: steamUrl "${g.steamUrl}" !== "${expectedSteamUrl}"`);
        }
        if (!g.priceCN || typeof g.priceCN !== 'object') {
          errors.push(`${label}: Steam game must have non-null priceCN`);
        } else if (g.priceCN.currency !== 'CNY') {
          errors.push(`${label}: priceCN.currency "${g.priceCN.currency}" !== "CNY"`);
        }
      }

      // Rule 6: Price invariants
      if (g.priceCN !== null && typeof g.priceCN === 'object') {
        const p = g.priceCN;
        if (p.availableInCN === true) {
          if (!(typeof p.initial === 'number' && p.initial >= 0)) {
            errors.push(`${label}: availableInCN priceCN.initial must be >= 0`);
          }
          if (!(typeof p.final === 'number' && p.final >= 0)) {
            errors.push(`${label}: availableInCN priceCN.final must be >= 0`);
          }
          if (!(typeof p.discountPercent === 'number' && p.discountPercent >= 0 && p.discountPercent <= 100)) {
            errors.push(`${label}: availableInCN discountPercent out of range 0..100`);
          }
          if (typeof p.finalFormatted !== 'string' || p.finalFormatted.length === 0) {
            errors.push(`${label}: availableInCN finalFormatted must be non-empty`);
          }
        } else if (p.availableInCN === false) {
          if (p.initial !== 0 || p.final !== 0 || p.discountPercent !== 0 || p.isFree !== false) {
            errors.push(`${label}: unavailableInCN game must have initial=0, final=0, discountPercent=0, isFree=false`);
          }
        } else {
          errors.push(`${label}: priceCN.availableInCN must be boolean`);
        }

        if (p.isFree === true) {
          if (p.availableInCN !== true || p.initial !== 0 || p.final !== 0 || p.discountPercent !== 0) {
            errors.push(`${label}: isFree game must have availableInCN=true, initial=0, final=0, discountPercent=0`);
          }
        }

        if ((p.discountPercent ?? 0) > 0) {
          if (
            p.availableInCN !== true ||
            p.isFree !== false ||
            !(p.final < p.initial) ||
            !(typeof p.initialFormatted === 'string' && p.initialFormatted.length > 0) ||
            !(typeof p.finalFormatted === 'string' && p.finalFormatted.length > 0)
          ) {
            errors.push(`${label}: discounted game failed priceCN invariant`);
          }
        }
      }

      // Rule 7: Reviews & Players invariants
      if (g.reviews !== null && typeof g.reviews === 'object') {
        const r = g.reviews;
        if (!(typeof r.positivePercent === 'number' && r.positivePercent >= 0 && r.positivePercent <= 100)) {
          errors.push(`${label}: reviews.positivePercent out of 0..100`);
        }
        if (r.total !== r.positive + r.negative) {
          errors.push(`${label}: reviews.total (${r.total}) !== positive + negative (${r.positive + r.negative})`);
        }
      }
      if (g.players !== null && typeof g.players === 'object') {
        for (const field of ['avgPlayers30d', 'peakPlayers30d', 'currentPlayers', 'ccuYesterdayPeak']) {
          const val = g.players[field];
          if (val !== null && val !== undefined && (typeof val !== 'number' || val < 0 || !Number.isFinite(val))) {
            errors.push(`${label}: players.${field} invalid (${val})`);
          }
        }
      }
    }
  }

  // Rule 8: meta.json cross-check
  if (meta?.region !== 'CN') errors.push(`meta.region "${meta?.region}" !== "CN"`);
  if (meta?.currency !== 'CNY') errors.push(`meta.currency "${meta?.currency}" !== "CNY"`);
  if (meta?.totalSystems !== 28) errors.push(`meta.totalSystems (${meta?.totalSystems}) !== 28`);
  if (!Array.isArray(meta?.systems) || meta.systems.length !== 28) {
    errors.push(`meta.systems length (${meta?.systems?.length}) !== 28`);
  }

  if (Array.isArray(deals)) {
    const expectedTotalGames = deals.length;
    const expectedSteamMatched = deals.filter((g) => g.steamAppId !== null).length;
    const expectedCnAvailable = deals.filter((g) => g.priceCN?.availableInCN === true).length;
    const expectedOnSale = deals.filter((g) => g.priceCN?.availableInCN === true && g.priceCN.discountPercent > 0).length;
    const expectedFree = deals.filter((g) => g.priceCN?.availableInCN === true && g.priceCN.isFree === true).length;
    const expectedNonSteam = deals.filter((g) => g.steamAppId === null).length;

    if (meta?.totalGames !== expectedTotalGames) errors.push(`meta.totalGames (${meta?.totalGames}) !== ${expectedTotalGames}`);
    if (meta?.steamMatchedGames !== expectedSteamMatched) errors.push(`meta.steamMatchedGames (${meta?.steamMatchedGames}) !== ${expectedSteamMatched}`);
    if (meta?.cnAvailableGames !== expectedCnAvailable) errors.push(`meta.cnAvailableGames (${meta?.cnAvailableGames}) !== ${expectedCnAvailable}`);
    if (meta?.onSaleCount !== expectedOnSale) errors.push(`meta.onSaleCount (${meta?.onSaleCount}) !== ${expectedOnSale}`);
    if (meta?.freeCount !== expectedFree) errors.push(`meta.freeCount (${meta?.freeCount}) !== ${expectedFree}`);
    if (meta?.nonSteamCount !== expectedNonSteam) errors.push(`meta.nonSteamCount (${meta?.nonSteamCount}) !== ${expectedNonSteam}`);

    if (Array.isArray(meta?.systems)) {
      const systemIds = new Set(meta.systems.map((s) => s?.id).filter(Boolean));
      const seenIds = new Set();
      const seenNameEn = new Set();
      const seenNameZh = new Set();

      for (const sys of meta.systems) {
        if (typeof sys?.id !== 'string' || !sys.id.trim()) {
          errors.push('meta.systems entry has empty id');
        } else if (seenIds.has(sys.id)) {
          errors.push(`meta.systems duplicate id "${sys.id}"`);
        } else {
          seenIds.add(sys.id);
        }

        if (typeof sys?.nameEn !== 'string' || sys.nameEn.trim().length === 0) {
          errors.push(`meta.systems["${sys?.id}"] has empty nameEn`);
        } else if (systemIds.has(sys.nameEn)) {
          errors.push(`meta.systems["${sys?.id}"].nameEn "${sys.nameEn}" matches a system id`);
        } else if (seenNameEn.has(sys.nameEn)) {
          errors.push(`meta.systems duplicate nameEn "${sys.nameEn}"`);
        } else {
          seenNameEn.add(sys.nameEn);
        }

        if (typeof sys?.nameZh !== 'string' || sys.nameZh.trim().length === 0) {
          errors.push(`meta.systems["${sys?.id}"] has empty nameZh`);
        } else if (systemIds.has(sys.nameZh)) {
          errors.push(`meta.systems["${sys?.id}"].nameZh "${sys.nameZh}" matches a system id`);
        } else if (seenNameZh.has(sys.nameZh)) {
          errors.push(`meta.systems duplicate nameZh "${sys.nameZh}"`);
        } else {
          seenNameZh.add(sys.nameZh);
        }

        const expectedCount = deals.filter((g) => Array.isArray(g.systems) && g.systems.includes(sys.id)).length;
        if (sys.count !== expectedCount) {
          errors.push(`meta.systems["${sys.id}"].count (${sys.count}) !== ${expectedCount}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[validate-data] FAILED with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 50)) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[validate-data] PASSED (0 errors): ${meta.totalGames} games, ${meta.totalMechanics} mechanics, ` +
      `${meta.totalSystems} systems, ${meta.steamMatchedGames} Steam matched, ` +
      `${meta.cnAvailableGames} CN available, ${meta.onSaleCount} on sale, ` +
      `${meta.freeCount} free, ${meta.nonSteamCount} non-Steam.`
  );
}

main().catch((err) => {
  console.error('[validate-data] Fatal error:', err);
  process.exit(1);
});
