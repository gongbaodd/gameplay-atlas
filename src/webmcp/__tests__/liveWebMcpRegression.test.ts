import React, { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AtlasGame, AtlasMeta } from '../../types/atlas';
import { registerWebMcpTools } from '../registerTools';
import { App } from '../../App';
import liveDealsJson from '../../../public/data/atlas-deals.json';
import liveMetaJson from '../../../public/data/meta.json';

const LIVE_GAMES = liveDealsJson as AtlasGame[];
const LIVE_META = liveMetaJson as AtlasMeta;

interface RegisteredTool {
  name: string;
  execute: (args?: Record<string, unknown>) => Promise<{
    content: Array<{ type: string; text: string }>;
  }>;
}

function clearModelContexts() {
  delete (document as unknown as Record<string, unknown>).modelContext;
  delete (navigator as unknown as Record<string, unknown>).modelContext;
}

describe('Live 214-game WebMCP & StrictMode regression probes', () => {
  beforeEach(() => {
    clearModelContexts();
  });

  afterEach(() => {
    cleanup();
    clearModelContexts();
    vi.restoreAllMocks();
  });

  it('probes all 4 WebMCP tools against the live 214-game dataset and edge-case arguments', async () => {
    const tools = new Map<string, RegisteredTool>();
    (document as unknown as Record<string, unknown>).modelContext = {
      registerTool: vi.fn((def: RegisteredTool) => {
        tools.set(def.name, def);
      }),
    };

    const onSyncUI = vi.fn();
    const reg = registerWebMcpTools({
      games: LIVE_GAMES,
      meta: LIVE_META,
      onSyncUI,
    });
    await reg.ready;

    // 1. get_top_discounted_games edge cases
    const topZeroLimit = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ limit: 0 })).content[0].text
    );
    expect(topZeroLimit.count).toBe(1);
    expect(topZeroLimit.games[0].priceCN.discountPercent).toBeGreaterThan(0);

    const topHugeLimit = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ limit: 999 })).content[0].text
    );
    expect(topHugeLimit.count).toBe(LIVE_META.onSaleCount);

    const topZeroMaxPrice = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ maxPriceCNY: 0 })).content[0].text
    );
    expect(topZeroMaxPrice.count).toBe(0);

    const topNegativePrice = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ maxPriceCNY: -5 })).content[0].text
    );
    expect(topNegativePrice.count).toBe(0);

    const topAutoMixed = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ system: 'Automation' })).content[0]
        .text
    );
    const topAutoLower = JSON.parse(
      (await tools.get('get_top_discounted_games')!.execute({ system: 'automation' })).content[0]
        .text
    );
    expect(topAutoMixed.games.map((g: AtlasGame) => g.slug)).toEqual(
      topAutoLower.games.map((g: AtlasGame) => g.slug)
    );

    // 2. get_cheapest_games edge cases
    const cheapDefault = JSON.parse(
      (await tools.get('get_cheapest_games')!.execute({ limit: 999 })).content[0].text
    );
    expect(cheapDefault.games.every((g: AtlasGame) => g.priceCN && !g.priceCN.isFree && g.priceCN.discountPercent > 0)).toBe(true);

    const cheapWithFree = JSON.parse(
      (await tools.get('get_cheapest_games')!.execute({ onSaleOnly: false, includeFree: true, limit: 50 })).content[0].text
    );
    expect(cheapWithFree.games.slice(0, LIVE_META.freeCount).every((g: AtlasGame) => g.priceCN?.isFree === true)).toBe(true);

    // 3. search_atlas_games with syncUI: true + tag + mixed-case system + limit clamping
    const searchRes = JSON.parse(
      (
        await tools.get('search_atlas_games')!.execute({
          system: 'Automation',
          tag: 'spatial',
          limit: 999,
          syncUI: true,
        })
      ).content[0].text
    );
    expect(searchRes.count).toBeGreaterThan(0);
    expect(searchRes.games.every((g: AtlasGame) => g.systems.includes('automation') && g.tags.includes('spatial'))).toBe(true);
    expect(onSyncUI).toHaveBeenCalledWith(
      expect.objectContaining({
        system: 'Automation',
        tag: 'spatial',
        limit: 50,
      })
    );

    // 4. get_game_mechanics across non-Steam, CN-unavailable, Free, missing args, unknown game
    const nonSteam = JSON.parse(
      (await tools.get('get_game_mechanics')!.execute({ slug: 'candy-crush-saga' })).content[0].text
    );
    expect(nonSteam.found).toBe(true);
    expect(nonSteam.game.steamAppId).toBeNull();
    expect(nonSteam.game.steamUrl).toBeNull();
    expect(nonSteam.game.priceCN).toBeNull();
    expect(nonSteam.game.mechanics.length).toBeGreaterThanOrEqual(1);

    const cnUnavail = JSON.parse(
      (await tools.get('get_game_mechanics')!.execute({ slug: 'horizon-zero-dawn' })).content[0].text
    );
    expect(cnUnavail.found).toBe(true);
    expect(cnUnavail.game.priceCN.availableInCN).toBe(false);
    expect(cnUnavail.game.priceCN.finalFormatted).toBe('N/A (CN)');
    expect(cnUnavail.game.steamUrl).toBe('https://store.steampowered.com/app/1151640/?cc=cn');

    const freeGame = JSON.parse(
      (await tools.get('get_game_mechanics')!.execute({ slug: 'dota-underlords' })).content[0].text
    );
    expect(freeGame.found).toBe(true);
    expect(freeGame.game.priceCN.isFree).toBe(true);
    expect(freeGame.game.priceCN.finalFormatted).toBe('Free');

    const whitespaceArgs = JSON.parse(
      (await tools.get('get_game_mechanics')!.execute({ slug: '   ', name: '' })).content[0].text
    );
    expect(whitespaceArgs.found).toBe(false);
    expect(whitespaceArgs.error).toContain('Provide slug, name, or steamAppId');

    const unknownGame = JSON.parse(
      (await tools.get('get_game_mechanics')!.execute({ steamAppId: 999999999 })).content[0].text
    );
    expect(unknownGame.found).toBe(false);
    expect(unknownGame.error).toBe('Game not found');
  });

  it('survives rapid StrictMode mount-unmount-remount and syncUI + tag rendering in App', async () => {
    const tools = new Map<string, RegisteredTool>();
    const unregisterCalls: string[] = [];
    const registerTool = vi.fn((def: RegisteredTool) => {
      tools.set(def.name, def);
      return () => {
        unregisterCalls.push(def.name);
        tools.delete(def.name);
      };
    });
    (document as unknown as Record<string, unknown>).modelContext = { registerTool };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('atlas-deals.json')) {
          return new Response(JSON.stringify(LIVE_GAMES), { status: 200 });
        }
        if (url.includes('meta.json')) {
          return new Response(JSON.stringify(LIVE_META), { status: 200 });
        }
        return new Response('Not Found', { status: 404 });
      })
    );

    const consoleErrors: unknown[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => {
      consoleErrors.push(args);
    });

    const { unmount } = render(React.createElement(StrictMode, null, React.createElement(App)));

    await waitFor(() => {
      expect(tools.size).toBe(4);
      expect(screen.getByText(/214 \/ 280/)).toBeTruthy();
    });

    expect(tools.has('search_atlas_games')).toBe(true);

    // Invoke search_atlas_games with syncUI: true + tag + mixed-case system
    await act(async () => {
      await tools.get('search_atlas_games')!.execute({
        system: 'Automation',
        tag: 'spatial',
        syncUI: true,
      });
    });

    await waitFor(() => {
      expect(document.getElementById('filtered-results-section')).not.toBeNull();
      expect(screen.getByText(/Tag: spatial/)).toBeTruthy();
    });

    // Search for CN-unavailable game and open Mechanics Drawer
    await act(async () => {
      await tools.get('search_atlas_games')!.execute({
        query: 'Horizon Zero Dawn',
        syncUI: true,
      });
    });

    await waitFor(() => {
      expect(screen.getByText(/Horizon Zero Dawn/)).toBeTruthy();
    });

    const mechBtn = screen.getAllByRole('button', { name: /Mechanics/i })[0];
    await act(async () => {
      mechBtn.click();
    });

    await waitFor(() => {
      const modal = document.getElementById('mechanics-modal');
      expect(modal).not.toBeNull();
      expect(document.getElementById('modal-game-metrics')?.textContent).toContain('CN N/A');
    });

    unmount();
    expect(tools.size).toBe(0);
    expect(unregisterCalls).toHaveLength(4);
    expect(consoleErrors).toEqual([]);
  });

  it('handles rapid sequential mount-unmount-remount cycles without leaking tool registrations', async () => {
    const active = new Map<string, number>();
    let seq = 0;
    (document as unknown as Record<string, unknown>).modelContext = {
      registerTool: vi.fn((def: RegisteredTool) => {
        const id = ++seq;
        active.set(`${def.name}#${id}`, id);
        return () => {
          active.delete(`${def.name}#${id}`);
        };
      }),
    };

    const r1 = registerWebMcpTools({ games: LIVE_GAMES, meta: LIVE_META });
    r1.cleanup();
    const r2 = registerWebMcpTools({ games: LIVE_GAMES, meta: LIVE_META });
    r2.cleanup();
    const r3 = registerWebMcpTools({ games: LIVE_GAMES, meta: LIVE_META });
    await Promise.all([r1.ready, r2.ready, r3.ready]);

    expect(active.size).toBe(4);
    r3.cleanup();
    expect(active.size).toBe(0);
  });

  it('continues registering remaining tools if host registerTool throws or rejects for one tool', async () => {
    const registered: string[] = [];
    const registerTool = vi.fn((def: RegisteredTool) => {
      if (def.name === 'get_cheapest_games') {
        return Promise.reject(new Error('host rejected tool'));
      }
      registered.push(def.name);
      return () => {
        throw new Error('cleanup error should be swallowed');
      };
    });
    (document as unknown as Record<string, unknown>).modelContext = { registerTool };

    const res = registerWebMcpTools({ games: LIVE_GAMES, meta: LIVE_META });
    await res.ready;

    expect(registered).toEqual([
      'get_top_discounted_games',
      'search_atlas_games',
      'get_game_mechanics',
    ]);
    expect(() => res.cleanup()).not.toThrow();
  });
});
