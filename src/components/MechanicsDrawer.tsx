import { useEffect, useRef } from 'react';
import type { AtlasGame, AtlasSystemMeta } from '../types/atlas';
import {
  formatDrawerMetrics,
  formatGameTitle,
  getSystemLabel,
  type UILanguage,
} from '../lib/formatters';
import { SafeImage } from './SafeImage';

interface MechanicsDrawerProps {
  game: AtlasGame | null;
  systemsMeta: AtlasSystemMeta[];
  lang: UILanguage;
  onClose: () => void;
}

export function MechanicsDrawer({
  game,
  systemsMeta,
  lang,
  onClose,
}: MechanicsDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!game) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [game, onClose]);

  if (!game) return null;

  const primarySys = game.systems[0]
    ? getSystemLabel(game.systems[0], systemsMeta, lang)
    : 'Gameplay Atlas';
  const title = formatGameTitle(game, lang);
  const metricsText = formatDrawerMetrics(game, lang);

  return (
    <div
      id="mechanics-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-game-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-dark-surface-container-lowest/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] bg-dark-surface-container-low border border-dark-outline-variant rounded-lg p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md overscroll-contain">
        {/* Header */}
        <div className="flex items-start justify-between gap-gutter-md border-b border-dark-outline-variant pb-gutter-md shrink-0">
          <div className="min-w-0">
            <span
              id="modal-system-badge"
              className="inline-block px-2.5 py-0.5 rounded bg-dark-surface-container-high text-dark-primary font-body text-label-md mb-1"
            >
              {primarySys} · {game.mechanicCount}{' '}
              {lang === 'zh' ? '个收录机制' : 'Collected Mechanics'}
            </span>
            <h2
              id="modal-game-title"
              className="font-headline text-headline-md text-dark-on-surface text-balance"
            >
              {title}
            </h2>
            <p
              id="modal-game-metrics"
              className="font-mono text-mono-sm text-dark-on-surface-variant mt-1 tabular-nums"
            >
              {metricsText}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            id="modal-close-btn"
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭机制详情弹窗' : 'Close mechanics drawer'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Mechanics List */}
        <div
          id="modal-mechanics-list"
          className="flex flex-col gap-gutter-sm overflow-y-auto overscroll-contain pr-1 flex-1 min-h-0"
        >
          {game.mechanics.map((m) => {
            const mechTitle = lang === 'zh' ? `${m.nameZh} · ${m.nameEn}` : `${m.nameEn} · ${m.nameZh}`;
            const summary = lang === 'zh' ? m.summaryZh || m.summaryEn : m.summaryEn || m.summaryZh;
            const implementation =
              lang === 'zh'
                ? m.implementationZh || m.implementationEn
                : m.implementationEn || m.implementationZh;
            const sysLabel = getSystemLabel(m.system, systemsMeta, lang);

            return (
              <div
                key={m.id}
                className="bg-dark-surface-container border border-dark-outline-variant rounded-md p-gutter-sm flex flex-col sm:flex-row items-start justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                  {m.image && (
                    <SafeImage
                      src={m.image}
                      alt={mechTitle}
                      className="w-20 h-14 rounded-sm object-cover shrink-0 bg-dark-surface-container-high border border-dark-outline-variant"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <span className="font-headline text-title-md text-dark-on-surface">
                        {mechTitle}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-dark-surface-container-high text-dark-primary font-body text-body-sm">
                        {sysLabel}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-dark-on-surface-variant">
                      {summary}
                    </p>
                    {implementation && (
                      <p className="font-body text-body-sm text-dark-on-surface mt-1">
                        {implementation}
                      </p>
                    )}
                  </div>
                </div>

                <a
                  href={m.atlasUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-dark-surface-container-high text-dark-primary hover:bg-dark-primary-container hover:text-dark-on-primary-container font-body text-label-md transition-colors duration-state-change"
                >
                  <span>Atlas</span>
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    open_in_new
                  </span>
                </a>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-dark-outline-variant shrink-0">
          {game.steamUrl ? (
            <a
              id="modal-steam-link"
              href={game.steamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary font-body text-label-md transition-colors duration-state-change"
            >
              <span>Steam CN</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                open_in_new
              </span>
            </a>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-dark-surface-container-high text-dark-on-surface-variant/70 font-body text-label-md cursor-not-allowed select-none"
            >
              <span>{lang === 'zh' ? '非 Steam 平台游戏' : 'Not on Steam'}</span>
            </span>
          )}

          <a
            href="https://gameplayatlas.loopyhop.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary font-body text-label-md transition-colors duration-state-change"
          >
            <span>{lang === 'zh' ? '打开 Gameplay Atlas' : 'Open Gameplay Atlas'}</span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              open_in_new
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
