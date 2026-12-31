import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { DOC_TYPES, DEMO_MODE } from '../constants';
import useLocalStorage from '../hooks/useLocalStorage';
import usePagination from '../hooks/usePagination';
import DocumentsTable from '../components/invoice/DocumentsTable';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Card from '../components/ui/Card';
import { formatMoney } from '../utils/format';
import { useDocType, docAmount, docUnits } from '../utils/documents';
import '../styles/documents.css';

const SORTS = [
  { value: 'date_desc', label: 'Plus récents' },
  { value: 'date_asc', label: 'Plus anciens' },
  { value: 'amount_desc', label: 'Montant ↓' },
  { value: 'amount_asc', label: 'Montant ↑' },
  { value: 'due_asc', label: 'Échéance proche' },
];

function computeKpis(cfg, all, currency) {
  const sum = (list) => list.reduce((s, d) => s + docAmount(d), 0);
  const units = (list) => list.reduce((s, d) => s + docUnits(d), 0);
  const active = all.filter((d) => d.rawStatus !== 'brouillon');
  const converted = all.filter((d) => d.convertedToId);
  const M = (v) => formatMoney(v, currency);
  switch (cfg.id) {
    case 'devis':
    case 'proforma': {
      const pending = all.filter((d) => d.rawStatus === 'envoyee');
      const accepted = all.filter((d) => ['accepte', 'converti'].includes(d.rawStatus) || d.convertedToId);
      return [
        { label: `${cfg.label}s émis`, value: all.length, icon: cfg.icon, tone: 'blue', hint: `${active.length} actif(s)` },
        { label: 'Montant total', value: M(sum(all)), icon: 'wallet', tone: 'emerald', hint: 'tous statuts' },
        { label: 'En attente', value: pending.length, icon: 'clock', tone: 'gold', hint: M(sum(pending)) },
        { label: 'Taux de conversion', value: all.length ? `${Math.round((converted.length / all.length) * 100)} %` : '—', icon: 'spark', tone: 'red', hint: `${converted.length} converti(s)` },
      ];
    }
    case 'facture': {
      const paid = all.filter((d) => d.rawStatus === 'payee');
      const late = all.filter((d) => d.status === 'retard');
      const pending = all.filter((d) => d.status === 'envoyee');
      return [
        { label: 'CA encaissé', value: M(sum(paid)), icon: 'wallet', tone: 'emerald', hint: `${paid.length} payée(s)` },
        { label: 'En attente', value: M(sum(pending)), icon: 'clock', tone: 'blue', hint: `${pending.length} envoyée(s)` },
        { label: 'En retard', value: M(sum(late)), icon: 'alert', tone: 'red', hint: `${late.length} à relancer` },
        { label: 'Factures', value: all.length, icon: 'invoice', tone: 'gold', hint: `${active.length} émise(s)` },
      ];
    }
    case 'bl': {
      const delivered = all.filter((d) => d.rawStatus === 'livree');
      const progress = all.filter((d) => ['prepare', 'expedie'].includes(d.rawStatus));
      return [
        { label: 'Bons de livraison', value: all.length, icon: 'box', tone: 'blue', hint: `${delivered.length} livré(s)` },
        { label: 'Unités livrées', value: units(delivered), icon: 'archive', tone: 'emerald', hint: 'total livré' },
        { label: 'En cours', value: progress.length, icon: 'clock', tone: 'gold', hint: 'préparés / expédiés' },
        { label: 'À facturer', value: all.filter((d) => !d.convertedToId && d.rawStatus === 'livree').length, icon: 'invoice', tone: 'red', hint: 'livrés non facturés' },
      ];
    }
    case 'avoir': {
      const applied = all.filter((d) => d.rawStatus === 'applique');
      const pending = all.filter((d) => d.rawStatus !== 'applique');
      return [
        { label: 'Avoirs émis', value: all.length, icon: 'restore', tone: 'blue', hint: `${applied.length} appliqué(s)` },
        { label: 'Total crédité', value: M(sum(all)), icon: 'wallet', tone: 'red', hint: 'montant négatif' },
        { label: 'En attente', value: pending.length, icon: 'clock', tone: 'gold', hint: M(sum(pending)) },
        { label: 'Avoir moyen', value: M(all.length ? sum(all) / all.length : 0), icon: 'tag', tone: 'emerald', hint: 'par avoir' },
      ];
    }
    case 'bc': {
      const confirmed = all.filter((d) => d.rawStatus === 'confirmee');
      const received = all.filter((d) => d.rawStatus === 'receptionnee');
      return [
        { label: 'Bons de commande', value: all.length, icon: 'book', tone: 'blue', hint: `${confirmed.length} confirmée(s)` },
        { label: 'Montant engagé', value: M(sum(active)), icon: 'wallet', tone: 'emerald', hint: 'hors brouillons' },
        { label: 'À réceptionner', value: confirmed.length, icon: 'clock', tone: 'gold', hint: M(sum(confirmed)) },
        { label: 'Réceptionnées', value: received.length, icon: 'check', tone: 'red', hint: 'commandes closes' },
      ];
    }
    case 'br': {
      const received = all.filter((d) => d.rawStatus === 'receptionne');
      return [
        { label: 'Bons de réception', value: all.length, icon: 'archive', tone: 'blue', hint: `${received.length} réceptionné(s)` },
        { label: 'Unités réceptionnées', value: units(received), icon: 'box', tone: 'emerald', hint: 'entrées stock' },
        { label: 'Valeur achat', value: M(sum(received)), icon: 'wallet', tone: 'gold', hint: 'prix d’achat' },
        { label: 'En attente', value: all.filter((d) => d.rawStatus === 'brouillon').length, icon: 'clock', tone: 'red', hint: 'brouillons' },
      ];
    }
    default:
      return [];
  }
}

export default function DocumentList() {
  const cfg = useDocType();
  const { invoices, resolveInvoice, deleteInvoices, changeStatus, settings, notify } = useApp();
  const { can } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('date_desc');
  const [selected, setSelected] = useState([]);
  const [views, setViews] = useLocalStorage(`facturepro.views.${cfg.id}.v1`, []);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');

  const all = useMemo(
    () => invoices.filter((i) => i.type === cfg.id).map(resolveInvoice),
    [invoices, cfg.id, resolveInvoice]
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = all.filter((d) => {
      if (status !== 'all' && d.status !== status && d.rawStatus !== status) return false;
      if (needle && !`${d.number} ${d.partner.name} ${d.notes || ''}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const by = {
      date_desc: (a, b) => b.date.localeCompare(a.date),
      date_asc: (a, b) => a.date.localeCompare(b.date),
      amount_desc: (a, b) => docAmount(b) - docAmount(a),
      amount_asc: (a, b) => docAmount(a) - docAmount(b),
      due_asc: (a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''),
    };
    return [...list].sort(by[sort] || by.date_desc);
  }, [all, q, status, sort]);

  const { page, setPage, pages, slice } = usePagination(filtered, 8);
  const kpis = computeKpis(cfg, all, settings.currency);
  const totalAmount = filtered.reduce((s, d) => s + docAmount(d), 0);
  const totalUnits = filtered.reduce((s, d) => s + docUnits(d), 0);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => setSelected((s) =>
    slice.every((d) => s.includes(d.id))
      ? s.filter((id) => !slice.some((d) => d.id === id))
      : [...new Set([...s, ...slice.map((d) => d.id)])]
  );

  const bulkDelete = () => { deleteInvoices(selected); setSelected([]); };
  const bulkStatus = (st) => {
    selected.forEach((id) => changeStatus(id, st, true));
    notify(`${selected.length} document(s) mis à jour.`);
    setSelected([]);
  };

  const applyView = (v) => { setQ(v.q); setStatus(v.status); setSort(v.sort); setPage(1); };
  const saveView = () => {
    if (!viewName.trim()) return;
    setViews([...views, { id: Date.now(), name: viewName.trim(), q, status, sort }]);
    setViewName(''); setSavingView(false);
    notify('Vue enregistrée.');
  };

  const tableSort = {
    key: sort.startsWith('date') ? 'date' : sort.startsWith('amount') ? 'amount' : sort === 'due_asc' ? 'dueDate' : null,
    dir: sort.endsWith('asc') ? 'asc' : 'desc',
  };
  const onSort = (key) => {
    if (key === 'date') setSort(sort === 'date_desc' ? 'date_asc' : 'date_desc');
    else if (key === 'amount') setSort(sort === 'amount_desc' ? 'amount_asc' : 'amount_desc');
    else if (key === 'dueDate') setSort('due_asc');
  };

  const statusFilters = [{ value: 'all', label: 'Tous' }, ...cfg.statusFlow.map((s) => ({ value: s, label: cfg.statusMeta[s].label }))];
  const canCreate = can(`${cfg.perm}.create`);
  const canDelete = can(`${cfg.perm}.delete`) || can(`${cfg.perm}.manage`);

  return (
    <div className="stack-lg">
      <div className="kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className={`card kpi kpi-${k.tone}`}>
            <span className="kpi-icon"><Icon name={k.icon} size={20} /></span>
            <span className="kpi-value">{k.value}</span>
            <span className="kpi-label">{k.label}</span>
            <span className="kpi-hint">{k.hint}</span>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={`Rechercher un ${cfg.label.toLowerCase()}, un ${cfg.partyLabel.toLowerCase()}…`} />
        </div>
        <select className="input select sort-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        {canCreate && <Button icon="plus" onClick={() => navigate(`/${cfg.route}/nouveau`)}>{cfg.createLabel}</Button>}
      </div>

      <div className="view-chips">
        {statusFilters.map((f) => (
          <button key={f.value} type="button" className={`chip ${status === f.value ? 'active' : ''}`}
            onClick={() => { setStatus(f.value); setPage(1); }}>
            {f.label}
            <span className="chip-count">{f.value === 'all' ? all.length : all.filter((d) => d.rawStatus === f.value).length}</span>
          </button>
        ))}
        <span className="chips-sep" />
        {views.map((v) => (
          <span key={v.id} className={`chip saved ${status === v.status && q === v.q && sort === v.sort ? 'active' : ''}`}>
            <button type="button" onClick={() => applyView(v)}>{v.name}</button>
            <button type="button" className="chip-x" aria-label="Supprimer la vue" onClick={() => setViews(views.filter((x) => x.id !== v.id))}>
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        {savingView ? (
          <span className="save-view">
            <input autoFocus value={viewName} onChange={(e) => setViewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveView()} placeholder="Nom de la vue" />
            <button type="button" className="icon-btn" onClick={saveView} aria-label="Enregistrer"><Icon name="check" size={14} /></button>
          </span>
        ) : (
          <button type="button" className="chip ghost" onClick={() => setSavingView(true)}><Icon name="plus" size={12} /> Enregistrer la vue</button>
        )}
      </div>

      {selected.length > 0 && (
        <div className="bulk-bar">
          <strong>{selected.length} sélectionné{selected.length > 1 ? 's' : ''}</strong>
          {DEMO_MODE && selected.length > 1 ? (
            <span className="bulk-demo-note">
              <Icon name="lock" size={14} />
              Actions groupées désactivées en mode démonstration — ouvrez un document pour le modifier.
            </span>
          ) : (
            <>
              {canDelete && <Button size="sm" variant="danger" icon="trash" onClick={bulkDelete}>Supprimer</Button>}
              {selected.length === 1 && cfg.statusFlow.slice(1).map((s) => (
                <Button key={s} size="sm" variant="secondary" onClick={() => bulkStatus(s)}>{cfg.statusMeta[s].label}</Button>
              ))}
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Effacer</Button>
        </div>
      )}

      <Card bodyClass="no-pad">
        <DocumentsTable docs={slice} cfg={cfg} selected={selected} onToggle={toggle} onToggleAll={toggleAll} sort={tableSort} onSort={onSort} />
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name={cfg.icon} size={28} />
            <p>Aucun {cfg.label.toLowerCase()} ne correspond.</p>
            {canCreate && <Button icon="plus" onClick={() => navigate(`/${cfg.route}/nouveau`)}>{cfg.createLabel}</Button>}
          </div>
        )}
      </Card>

      <div className="list-footer">
        <span>
          {filtered.length} document{filtered.length > 1 ? 's' : ''} ·{' '}
          {cfg.hidePrices
            ? <><strong>{totalUnits}</strong> unités</>
            : <>Total <strong className={totalAmount < 0 ? 'text-red' : ''}>{formatMoney(totalAmount, settings.currency)}</strong></>}
        </span>
        {pages > 1 && (
          <div className="pagination">
            <button type="button" className="page-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><Icon name="left" size={14} /></button>
            <span>Page {page} / {pages}</span>
            <button type="button" className="page-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><Icon name="right" size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}