export const CANONICAL_ATLAS_SYSTEMS = [
  { id: 'farming', nameEn: 'Farming & growth', nameZh: '种田与生长', icon: 'sprout' },
  { id: 'fishing', nameEn: 'Fishing & catching', nameZh: '钓鱼与捕获', icon: 'fish' },
  { id: 'cooking', nameEn: 'Cooking & food', nameZh: '烹饪与料理', icon: 'flame' },
  { id: 'gathering', nameEn: 'Gathering & mining', nameZh: '采集与挖矿', icon: 'pick' },
  { id: 'automation', nameEn: 'Crafting & automation', nameZh: '制造与自动化', icon: 'gear' },
  { id: 'building', nameEn: 'Building & space', nameZh: '建造与空间', icon: 'blocks' },
  { id: 'inventory', nameEn: 'Inventory & resources', nameZh: '背包与资源', icon: 'bag' },
  { id: 'puzzles', nameEn: 'Puzzles & deduction', nameZh: '解谜与推理', icon: 'puzzle' },
  { id: 'combat', nameEn: 'Combat & tactics', nameZh: '战斗与对抗', icon: 'swords' },
  { id: 'exploration', nameEn: 'Exploration & routes', nameZh: '探索与通路', icon: 'compass' },
  { id: 'relationships', nameEn: 'Social & relationships', nameZh: '社交与关系', icon: 'people' },
  { id: 'commerce', nameEn: 'Business & trade', nameZh: '经营与交易', icon: 'chart' },
  { id: 'deckbuilding', nameEn: 'Decks & synergies', nameZh: '卡组与效果构筑', icon: 'bag' },
  { id: 'progression', nameEn: 'Progression & legacy', nameZh: '成长与跨局继承', icon: 'chart' },
  { id: 'survival', nameEn: 'Survival & needs', nameZh: '生存与身体状态', icon: 'flame' },
  { id: 'stealth', nameEn: 'Stealth & identity', nameZh: '潜行与身份', icon: 'compass' },
  { id: 'defense', nameEn: 'Defense & waves', nameZh: '防守与波次', icon: 'blocks' },
  { id: 'cooperation', nameEn: 'Cooperation & social play', nameZh: '合作与多人博弈', icon: 'people' },
  { id: 'ecology', nameEn: 'Breeding & ecology', nameZh: '繁育与生态', icon: 'sprout' },
  { id: 'matching', nameEn: 'Matching & merging', nameZh: '消除与合并', icon: 'puzzle' },
  { id: 'projectiles', nameEn: 'Aiming & projectiles', nameZh: '瞄准与投射', icon: 'swords' },
  { id: 'movement', nameEn: 'Movement & traversal', nameZh: '移动与穿越', icon: 'compass' },
  { id: 'command', nameEn: 'Unit coordination', nameZh: '单位调度', icon: 'people' },
  { id: 'allocation', nameEn: 'Drafting & allocation', nameZh: '轮选与争夺', icon: 'blocks' },
  { id: 'narrative', nameEn: 'Dialogue & event choices', nameZh: '对话与事件选择', icon: 'people' },
  { id: 'incremental', nameEn: 'Income & accumulation', nameZh: '收益与积累', icon: 'chart' },
  { id: 'rhythm', nameEn: 'Beats & timing', nameZh: '节拍与时序', icon: 'gear' },
  { id: 'driving', nameEn: 'Vehicle handling', nameZh: '载具操控', icon: 'compass' },
];

function extractSystemsArrayBody(appJsText) {
  const startMatch = /const\s+systems\s*=\s*\[/.exec(appJsText);
  if (!startMatch) return null;
  const openBracketIdx = startMatch.index + startMatch[0].length - 1;
  let depth = 0;
  let inQuote = null;
  let escaped = false;

  for (let i = openBracketIdx; i < appJsText.length; i++) {
    const ch = appJsText[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (inQuote) {
      if (ch === '\\') escaped = true;
      else if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inQuote = ch;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return appJsText.slice(openBracketIdx + 1, i);
      }
    }
  }
  return null;
}

/**
 * Parses `const systems = [ ['id','nameZh','nameEn','icon'], ... ];` from Gameplay Atlas app.js
 * and merges any valid updated/new entries onto the canonical 28-system baseline.
 */
export function parseSystemsFromAppJs(appJsText) {
  if (typeof appJsText !== 'string' || !appJsText) return [];
  const arrayBody = extractSystemsArrayBody(appJsText);
  if (!arrayBody) return [];

  const knownIds = new Set(CANONICAL_ATLAS_SYSTEMS.map((s) => s.id));
  const parsed = [];
  const seenIds = new Set();
  const rowRegex = /\[\s*(['"])([^'"]+)\1\s*,\s*(['"])([^'"]+)\3\s*,\s*(['"])([^'"]+)\5\s*,\s*(['"])([^'"]+)\7\s*\]/g;
  let match;
  while ((match = rowRegex.exec(arrayBody)) !== null) {
    const id = match[2].trim();
    const nameZh = match[4].trim();
    const nameEn = match[6].trim();
    const icon = match[8].trim();
    if (!id || seenIds.has(id)) continue;
    if (!nameZh || !nameEn || knownIds.has(nameZh) || knownIds.has(nameEn)) continue;
    seenIds.add(id);
    parsed.push({ id, nameZh, nameEn, icon });
  }
  return parsed;
}

export function mergeDynamicAtlasSystems(appJsText, baseSystems = CANONICAL_ATLAS_SYSTEMS) {
  const byId = new Map(baseSystems.map((s) => [s.id, { ...s }]));
  const knownIds = new Set(baseSystems.map((s) => s.id));
  const dynamic = parseSystemsFromAppJs(appJsText);
  for (const item of dynamic) {
    if (!item.id) continue;
    if (knownIds.has(item.nameEn) || knownIds.has(item.nameZh)) continue;
    const existing = byId.get(item.id);
    if (existing) {
      byId.set(item.id, {
        id: item.id,
        nameEn: item.nameEn && !knownIds.has(item.nameEn) ? item.nameEn : existing.nameEn,
        nameZh: item.nameZh && !knownIds.has(item.nameZh) ? item.nameZh : existing.nameZh,
        icon: item.icon && !knownIds.has(item.icon) ? item.icon : existing.icon,
      });
    } else if (item.nameEn && item.nameZh) {
      byId.set(item.id, item);
      knownIds.add(item.id);
    }
  }
  return [...byId.values()];
}
