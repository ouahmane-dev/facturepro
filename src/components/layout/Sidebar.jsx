import { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../ui/Icons';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../auth/Guards';
import useLocalStorage from '../../hooks/useLocalStorage';
import { APP_NAME, APP_VERSION, NAV_KEY, DEMO_MODE } from '../../constants';
import { isOverdue, initials } from '../../utils/format';
import '../../styles/sidebar.css';
import '../../styles/auth.css';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export default function Sidebar({ open, onClose, onSearch }) {
  const { invoices, clients, suppliers, templates, trash, lastSavedAt } = useApp();
  const { currentUser, can, logout } = useAuth();
  const [collapsed, setCollapsed] = useLocalStorage(NAV_KEY, {});
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const lateCount = invoices.filter((i) => i.type === 'facture' && isOverdue(i)).length;
  const countType = (t) => invoices.filter((i) => i.type === t).length;

  const sections = [
    { id: 'pilotage', label: 'Pilotage', items: [
      { to: '/', icon: 'dashboard', label: 'Tableau de bord', end: true, perm: 'dashboard.view' },
      { to: '/paiements', icon: 'card', label: 'Paiements', perm: 'payments.view' },
      { to: '/relances', icon: 'bell', label: 'Relances', badge: lateCount, alert: true, perm: 'reminders.view' },
    ]},
    { id: 'ventes', label: 'Ventes', items: [
      { to: '/devis', icon: 'invoice', label: 'Devis', badge: countType('devis'), perm: 'devis.view' },
      { to: '/proformas', icon: 'invoice', label: 'Proformas', badge: countType('proforma'), perm: 'proforma.view' },
      { to: '/factures', icon: 'invoice', label: 'Factures', badge: countType('facture'), perm: 'invoices.view' },
      { to: '/livraisons', icon: 'box', label: 'Bons de livraison', badge: countType('bl'), perm: 'delivery.view' },
      { to: '/avoirs', icon: 'restore', label: 'Avoirs', badge: countType('avoir'), perm: 'creditnotes.view' },
    ]},
    { id: 'achats', label: 'Achats', items: [
      { to: '/commandes', icon: 'book', label: 'Bons de commande', badge: countType('bc'), perm: 'purchases.view' },
      { to: '/receptions', icon: 'archive', label: 'Bons de réception', badge: countType('br'), perm: 'purchases.view' },
    ]},
    { id: 'repertoire', label: 'Répertoire', items: [
      { to: '/clients', icon: 'clients', label: 'Clients', badge: clients.length, perm: 'clients.view' },
      { to: '/fournisseurs', icon: 'box', label: 'Fournisseurs', badge: suppliers.length, perm: 'suppliers.view' },
      { to: '/catalogue', icon: 'book', label: 'Catalogue & stock', perm: 'catalog.view' },
      { to: '/modeles', icon: 'layers', label: 'Modèles', badge: templates.length, perm: 'templates.view' },
    ]},
    { id: 'finances', label: 'Finances', items: [
      { to: '/rapports', icon: 'chart', label: 'Rapports', perm: 'reports.view' },
      { to: '/tva', icon: 'percent', label: 'TVA & déclarations', perm: 'tax.view' },
      { to: '/export', icon: 'sheet', label: 'Export comptable', perm: 'accounting.view' },
    ]},
    { id: 'administration', label: 'Administration', items: [
      { to: '/utilisateurs', icon: 'user', label: 'Utilisateurs', perm: 'users.view' },
      { to: '/roles', icon: 'shield', label: 'Rôles & permissions', perm: 'roles.view' },
      { to: '/journal', icon: 'history', label: 'Journal d’activité', perm: 'audit.view' },
    ]},
    { id: 'systeme', label: 'Système', items: [
      { to: '/corbeille', icon: 'trash', label: 'Corbeille', badge: trash.length, perm: 'trash.view' },
      { to: '/sauvegardes', icon: 'archive', label: 'Sauvegardes', perm: 'backups.view' },
      { to: '/parametres', icon: 'settings', label: 'Paramètres', perm: 'settings.view' },
    ]},
  ].map((s) => ({ ...s, items: s.items.filter((l) => can(l.perm)) })).filter((s) => s.items.length > 0);

  const matches = (to) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));

  useEffect(() => {
    const section = sections.find((s) => s.items.some((l) => matches(l.to)));
    if (section && collapsed[section.id]) setCollapsed((c) => ({ ...c, [section.id]: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const toggle = (id) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));
  const savedTime = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—';

  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">FP</span>
          <div><strong>{APP_NAME}</strong><small>Stock · Facturation</small></div>
        </div>

        <button type="button" className="nav-search" onClick={() => { onClose(); onSearch(); }}>
          <Icon name="search" size={15} /><span>Rechercher…</span><kbd>{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
        </button>

        <nav className="nav nav-scroll" aria-label="Navigation principale">
          {sections.map((s) => {
            const isCollapsed = Boolean(collapsed[s.id]);
            return (
              <div key={s.id} className="nav-group">
                <button type="button" className="nav-section-btn" onClick={() => toggle(s.id)} aria-expanded={!isCollapsed} aria-controls={`nav-group-${s.id}`}>
                  <span>{s.label}</span>
                  <Icon name="down" size={13} className={`nav-chevron ${isCollapsed ? 'closed' : ''}`} />
                </button>
                <div id={`nav-group-${s.id}`} role="region" aria-label={s.label} aria-hidden={isCollapsed}
                  className={`nav-group-body ${isCollapsed ? 'collapsed' : ''}`}>
                  <div className="nav-group-inner">
                    {s.items.map((l) => (
                      <NavLink key={l.to} to={l.to} end={l.end} onClick={onClose} tabIndex={isCollapsed ? -1 : undefined}
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                        <Icon name={l.icon} size={17} /><span>{l.label}</span>
                        {l.badge > 0 && <span className={`nav-badge ${l.alert ? 'alert' : ''}`}>{l.badge}</span>}
                      </NavLink>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="save-indicator" title="Sauvegarde automatique dans ce navigateur">
            <span className="save-dot" /><span>Sauvegarde auto · {savedTime}</span>
            {DEMO_MODE && <span className="version-chip demo-chip">Démo</span>}
            <span className={`version-chip ${DEMO_MODE ? 'tight' : ''}`}>v{APP_VERSION}</span>
          </div>
          {currentUser && (
            <div className="foot-user">
              <button type="button" className="foot-user-id" onClick={() => { onClose(); navigate('/profil'); }} title="Mon profil">
                <span className="avatar avatar-gold">{initials(currentUser.name)}</span>
                <span className="foot-user-info">
                  <strong>{currentUser.name}</strong>
                  <RoleBadge role={currentUser.role} size="sm" />
                </span>
              </button>
              <button type="button" className="foot-logout" title="Se déconnecter"
                onClick={() => { logout(); navigate('/login'); }}>
                <Icon name="logout" size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}