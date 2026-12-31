import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import CommandPalette from './CommandPalette';
import Icon from '../ui/Icons';
import { useApp } from '../../context/AppContext';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { pathname } = useLocation();
  const { toasts, dismissToast } = useApp();

  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0); }, [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} onSearch={() => setPaletteOpen(true)} />
      <div className="main">
        <Header onMenu={() => setMenuOpen(true)} onSearch={() => setPaletteOpen(true)} />
        <main className="page" key={pathname}>
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <Icon name={t.tone === 'danger' ? 'alert' : t.tone === 'info' ? 'clock' : 'check'} size={16} />
            <span>{t.message}</span>
            {t.actionLabel && (
              <button type="button" className="toast-action" onClick={() => { t.onAction?.(); dismissToast(t.id); }}>
                {t.actionLabel}
              </button>
            )}
            <button type="button" className="icon-btn" onClick={() => dismissToast(t.id)} aria-label="Fermer"><Icon name="x" size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}