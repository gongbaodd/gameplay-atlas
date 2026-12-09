import type { UILanguage } from '../lib/formatters';

interface LeftRailProps {
  lang: UILanguage;
}

export function LeftRail({ lang }: LeftRailProps) {
  const items = [
    { href: '#top', icon: 'home', labelEn: 'Home', labelZh: '首页', active: true },
    { href: '#bento-hub', icon: 'grid_view', labelEn: 'Bento', labelZh: '看板', active: false },
    { href: '#filter-toolbar', icon: 'category', labelEn: 'Systems', labelZh: '系统', active: false },
    { href: '#mechanics-section', icon: 'extension', labelEn: 'Atlas', labelZh: '机制', active: false },
    { href: '#reviews-section', icon: 'local_fire_department', labelEn: 'Hot', labelZh: '热门', active: false },
  ];

  return (
    <aside
      aria-label="Quick navigation"
      className="hidden lg:flex flex-col items-center gap-gutter-md w-20 shrink-0 py-gutter-lg bg-dark-surface-container-lowest border-r border-dark-outline-variant"
    >
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          className={`flex flex-col items-center gap-1 px-2 py-2 rounded-md w-14 text-center transition-colors duration-state-change ${
            item.active
              ? 'bg-dark-surface-container-high text-dark-primary'
              : 'text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-container'
          }`}
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {item.icon}
          </span>
          <span className="font-body text-body-sm">
            {lang === 'zh' ? item.labelZh : item.labelEn}
          </span>
        </a>
      ))}
    </aside>
  );
}
