import type { AtlasMeta } from '../types/atlas';
import { formatLastUpdated, type UILanguage } from '../lib/formatters';

interface HeaderProps {
  meta: AtlasMeta | null;
  lang: UILanguage;
  onToggleLang: () => void;
}

export function Header({ meta, lang, onToggleLang }: HeaderProps) {
  const updatedText = meta ? formatLastUpdated(meta.lastUpdated, lang) : '—';

  return (
    <header className="sticky top-0 z-30 bg-dark-surface-container-lowest border-b border-dark-outline-variant">
      <div className="max-w-7xl mx-auto px-gutter-md lg:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm lg:gap-gutter-md">
        <div className="flex items-center gap-gutter-lg min-w-0">
          <a href="#top" className="flex items-center gap-gutter-sm shrink-0">
            <div className="w-9 h-9 rounded-md bg-dark-primary-container text-dark-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                stadia_controller
              </span>
            </div>
            <div>
              <span className="block font-headline text-title-md text-dark-on-surface">
                STEAMVAULT
              </span>
              <span className="block font-body text-body-sm text-dark-on-surface-variant">
                GAMEPLAY ATLAS × STEAM CN
              </span>
            </div>
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-lg">
            <a
              href="#top"
              className="font-body text-label-md text-dark-on-surface hover:text-dark-primary transition-colors"
            >
              {lang === 'zh' ? '首页' : 'Home'}
            </a>
            <a
              href="#bento-hub"
              className="font-body text-label-md text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
            >
              {lang === 'zh' ? '折扣看板' : 'Deals Bento'}
            </a>
            <a
              href="#filter-toolbar"
              className="font-body text-label-md text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
            >
              {lang === 'zh' ? '系统筛选' : 'Systems'}
            </a>
            <a
              href="#mechanics-section"
              className="font-body text-label-md text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
            >
              {lang === 'zh' ? '机制分类' : 'Mechanics'}
            </a>
            <a
              href="#reviews-section"
              className="font-body text-label-md text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
            >
              {lang === 'zh' ? '高分热玩' : 'Top Rated'}
            </a>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-mono text-mono-sm"
            title="Steam China Storefront (CNY)"
          >
            <span className="material-symbols-outlined text-body-md text-dark-secondary" aria-hidden="true">
              public
            </span>
            <span>CN · ¥ CNY</span>
          </span>

          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant font-mono text-mono-sm"
            title={meta?.lastUpdated ?? ''}
          >
            <span className="material-symbols-outlined text-body-md text-dark-primary" aria-hidden="true">
              schedule
            </span>
            <span>
              {lang === 'zh' ? '更新:' : 'Last Updated:'} {updatedText}
            </span>
          </span>

          <button
            type="button"
            onClick={onToggleLang}
            aria-pressed={lang === 'zh'}
            aria-label={lang === 'zh' ? 'Switch display language to English' : '切换为中文优先显示'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface hover:border-dark-primary font-body text-label-md transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-body-md text-dark-primary" aria-hidden="true">
              translate
            </span>
            <span>{lang === 'zh' ? '中文 · EN' : 'EN · 中文'}</span>
          </button>

          <a
            href="https://gameplayatlas.loopyhop.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-dark-primary-container text-dark-on-primary-container hover:bg-dark-primary hover:text-dark-on-primary transition-colors duration-state-change font-body text-label-md"
          >
            <span>Gameplay Atlas</span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              open_in_new
            </span>
          </a>
        </div>
      </div>
    </header>
  );
}
