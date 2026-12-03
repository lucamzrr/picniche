import type { Route } from '../hooks/useHashRoute';
import { IconCamera, IconCompass, IconHeart, IconMap, IconUsers } from './Icons';

export function TabBar({ route, favCount }: { route: Route; favCount: number }) {
  const tabs = [
    { href: '#explorer', name: 'explorer', label: 'Explorer', icon: <IconCompass /> },
    { href: '#carte', name: 'carte', label: 'Carte', icon: <IconMap /> },
    { href: '#favoris', name: 'favoris', label: 'Favoris', icon: <IconHeart /> },
    { href: '#poses', name: 'poses', label: 'Poses', icon: <IconCamera /> },
    { href: '#sorties', name: 'sorties', label: 'Sorties', icon: <IconUsers /> },
  ];
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {tabs.map((t) => {
        const active = route.name === t.name;
        return (
          <a key={t.name} href={t.href} className={`tab ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
            <span className="tab-icon">
              {t.icon}
              {t.name === 'favoris' && favCount > 0 && <span className="tab-badge">{favCount}</span>}
            </span>
            <span className="tab-label">{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
