import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../ui/Icons';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { downloadJSON } from '../../utils/storage';
import { todayISO, formatMoney, formatDate } from '../../utils/format';
import '../../styles/command.css';

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const PAGES = [
  { to: '/', icon: 'dashboard', label: 'Tableau de bord', perm: 'dashboard.view' },
  { to: '/devis', icon: 'invoice', label: 'Devis', perm: 'devis.view' },
  { to: '/proformas', icon: 'invoice', label: 'Proformas', perm: 'proforma.view' },
  { to: '/factures', icon: 'invoice', label: 'Factures', perm: 'invoices.view' },
  { to: '/livraisons', icon: 'box', label: 'Bons de livraison', perm: 'delivery.view' },
  { to: '/avoirs', icon: 'restore', label: 'Avoirs', perm: 'creditnotes.view' },
  { to: '/commandes', icon: 'book', label: 'Bons de commande', perm: 'purchases.view' },
  { to: '/receptions', icon: 'archive', label: 'Bons de réception', perm: 'purchases.view' },
  { to: '/paiements', icon: 'card', label: 'Paiements', perm: 'payments.view' },
  { to: '/relances', icon: 'bell', label: 'Relances', perm: 'reminders.view' },
  { to: '/clients', icon: 'clients', label: 'Clients', perm: 'clients.view' },
  { to: '/fournisseurs', icon: 'box', label: 'Fournisseurs', perm: 'suppliers.view' },
  { to: '/catalogue', icon: 'book', label: 'Catalogue & stock', perm: 'catalog.view' },
  { to: '/modeles', icon: 'layers', label: 'Modèles', perm: 'templates.view' },
  { to: '/rapports', icon: 'chart', label: 'Rapports', perm: 'reports.view' },
  { to: '/tva', icon: 'percent', label: 'TVA & déclarations', perm: 'tax.view' },
  { to: '/export', icon: 'sheet', label: 'Export comptable', perm: 'accounting.view' },
  { to: '/utilisateurs', icon: 'user', label: 'Utilisateurs', perm: 'users.view' },
  { to: '/roles', icon: 'shield', label: 'Rôles & permissions', perm: 'roles.view' },
  { to: '/journal', icon: 'history', label: 'Journal d’activité', perm: 'audit.view' },
  { to: '/corbeille', icon: 'trash', label: 'Corbeille', perm: 'trash.view' },
  { to: '/sauvegardes', icon: 'archive', label: 'Sauvegardes', perm: 'backups.view' },
  { to: '/parametres', icon: 'settings', label: 'Paramètres', perm: 'settings.view' },
  { to: '/profil', icon: 'user', label: 'Mon profil', perm: null },
];

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { invoices, clients, settings, catalog, templates, trash, resolveInvoice } = useApp();
  const { can, logout, currentUser } = useAuth();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => { if (open) { setQ(''); setActive(0); } }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  const items = useMemo(() => {
    const go = (to, state) => () => navigate(to, state ? { state } : undefined);
    const base = [
      ...PAGES.filter((p) => !p.perm || can(p.perm)).map((p) => ({ id: `page-${p.to}`, group: 'Navigation', icon: p.icon, label: p.label, hint: p.to, run: go(p.to) })),
      ...(can('invoices.create') ? [{ id: 'act-new-inv', group: 'Actions', icon: 'plus', label: 'Nouvelle facture', hint: 'Créer un document', run: go('/factures/nouveau') }] : []),
      ...(can('devis.create') ? [{ id: 'act-new-devis', group: 'Actions', icon: 'plus', label: 'Nouveau devis', hint: 'Créer un devis', run: go('/devis/nouveau') }] : []),
      ...(can('purchases.create') ? [{ id: 'act-new-bc', group: 'Actions', icon: 'plus', label: 'Nouveau bon de commande', hint: 'Achats', run: go('/commandes/nouveau') }] : []),
      ...(can('clients.create') ? [{ id: 'act-new-client', group: 'Actions', icon: 'clients', label: 'Nouveau client', hint: 'Ajouter une fiche', run: go('/clients', { create: true }) }] : []),
      ...(can('backups.view') ? [{ id: 'act-export', group: 'Actions', icon: 'download', label: 'Exporter la sauvegarde JSON', hint: 'Téléchargement immédiat',
        run: () => downloadJSON(`facturepro-export-${todayISO()}.json`, { clients, invoices, settings, catalog, templates, trash }) }] : []),
      { id: 'act-logout', group: 'Session', icon: 'logout', label: 'Se déconnecter', hint: currentUser?.email || '', run: () => { logout(); navigate('/login'); } },
    ];
    const needle = norm(q.trim());
    if (!needle) return base;
    const matched = base.filter((i) => norm(`${i.label} ${i.hint}`).includes(needle));
    const invHits = can('invoices.view') ? invoices.map(resolveInvoice)
      .filter((i) => norm(`${i.number} ${i.partner?.name || i.client?.name}`).includes(needle)).slice(0, 6)
      .map((i) => ({ id: `inv-${i.id}`, group: 'Documents', icon: 'invoice', label: i.number,
        hint: `${i.partner?.name || i.client?.name} · ${formatMoney(i.totals.ttc, settings.currency)} · ${formatDate(i.date)}`,
        run: go(`/${(i.type && require('../../config/docTypes').DOC_TYPES[i.type]?.route) || 'factures'}/${i.id}`) })) : [];
    const clientHits = can('clients.view') ? clients
      .filter((c) => norm(`${c.name} ${c.contact} ${c.city} ${c.email}`).includes(needle)).slice(0, 5)
      .map((c) => ({ id: `cli-${c.id}`, group: 'Clients', icon: 'clients', label: c.name, hint: `${c.city || '—'} · ${c.email || '—'}`, run: go('/clients') })) : [];
    return [...matched, ...invHits, ...clientHits];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, invoices, clients, settings, catalog, templates, trash, navigate, resolveInvoice, can, logout, currentUser]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  if (!open) return null;
  const exec = (item) => { if (!item) return; onClose(); item.run(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); exec(items[active]); }
    else if (e.key === 'Escape') onClose();
  };
  let lastGroup = null;

  return (
    <div className="palette-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Palette de commandes">
        <div className="palette-input">
          <Icon name="command" size={17} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Rechercher une page, un document, un client…" />
          <kbd>Échap</kbd>
        </div>
        <div className="palette-list" ref={listRef}>
          {items.length === 0 && <p className="palette-empty">Aucun résultat pour « {q} »</p>}
          {items.map((item, idx) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <div key={item.id}>
                {header && <p className="palette-group">{header}</p>}
                <button type="button" data-idx={idx} className={`palette-item ${idx === active ? 'active' : ''}`}
                  onMouseEnter={() => setActive(idx)} onClick={() => exec(item)}>
                  <Icon name={item.icon} size={16} />
                  <span className="palette-label">{item.label}</span>
                  <span className="palette-hint">{item.hint}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span>
          <span><kbd>Entrée</kbd> ouvrir</span>
          <span><kbd>Échap</kbd> fermer</span>
        </div>
      </div>
    </div>
  );
}