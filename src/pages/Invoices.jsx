import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import useLocalStorage from '../hooks/useLocalStorage';
import usePagination from '../hooks/usePagination';
import InvoiceTable from '../components/invoice/InvoiceTable';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Card from '../components/ui/Card';
import { formatMoney } from '../utils/format';
import { VIEWS_KEY, DEMO_MODE } from '../constants';

const STATUS_FILTERS = [
  { value: 'all', label: 'Tous' },
  { value: 'brouillon', label: 'Brouillons' },
  { value: 'envoyee', label: 'Envoyées' },
  { value: 'payee', label: 'Payées' },
  { value: 'retard', label: 'En retard' },
  { value: 'devis', label: 'Devis' },
];
const SORTS = [
  { value: 'date_desc', label: 'Plus récentes' },
  { value: 'date_asc', label: 'Plus anciennes' },
  { value: 'amount_desc', label: 'Montant ↓' },
  { value: 'amount_asc', label: 'Montant ↑' },
  { value: 'due_asc', label: 'Échéance proche' },
];

export default function Invoices() {
  const { invoices, resolveInvoice, deleteInvoices, setStatus, settings, notify } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('date_desc');
  const [selected, setSelected] = useState([]);
  const [views, setViews] = useLocalStorage(VIEWS_KEY, []);
  const [savingView, setSavingView] = useState(false);
  const [viewName, setViewName] = useState('');

  const resolved = useMemo(() => invoices.map(resolveInvoice), [invoices, resolveInvoice]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = resolved.filter((i) => {
      if (status === 'devis') { if (i.type !== 'devis') return false; }
      else if (status !== 'all' && i.status !== status) return false;
      if (needle && !`${i.number} ${i.client.name} ${i.notes || ''}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const by = {
      date_desc: (a, b) => b.date.localeCompare(a.date),
      date_asc: (a, b) => a.date.localeCompare(b.date),
      amount_desc: (a, b) => b.totals.ttc - a.totals.ttc,
      amount_asc: (a, b) => a.totals.ttc - b.totals.ttc,
      due_asc: (a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''),
    };
    return [...list].sort(by[sort] || by.date_desc);
  }, [resolved, q, status, sort]);

  const { page, setPage, pages, slice } = usePagination(filtered, 8);
  const totalTTC = filtered.reduce((s, i) => s + i.totals.ttc, 0);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => setSelected((s) =>
    slice.every((i) => s.includes(i.id))
      ? s.filter((id) => !slice.some((i) => i.id === id))
      : [...new Set([...s, ...slice.map((i) => i.id)])]
  );

  const bulkPaid = () => {
    selected.forEach((id) => setStatus(id, 'payee', true));
    notify(`${selected.length} document${selected.length > 1 ? 's' : ''} marqué${selected.length > 1 ? 's' : ''} payé${selected.length > 1 ? 's' : ''}.`);
    setSelected([]);
  };
  const bulkDelete = () => { deleteInvoices(selected); setSelected([]); };

  const applyView = (v) => { setQ(v.q); setStatusFilter(v.status); setSort(v.sort); setPage(1); };
  const saveView = () => {
    if (!viewName.trim()) return;
    setViews([...views, { id: Date.now(), name: viewName.trim(), q, status, sort }]);
    setViewName('');
    setSavingView(false);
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

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Rechercher un numéro, un client…" />
        </div>
        <select className="input select sort-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <Button icon="plus" onClick={() => navigate('/factures/nouvelle')}>Nouveau</Button>
      </div>

      <div className="view-chips">
        {STATUS_FILTERS.map((f) => (
          <button key={f.value} type="button" className={`chip ${status === f.value ? 'active' : ''}`}
            onClick={() => { setStatusFilter(f.value); setPage(1); }}>{f.label}</button>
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
          {DEMO_MODE ? (
            <span className="bulk-demo-note">
              <Icon name="lock" size={14} />
              Actions groupées désactivées en mode démonstration — ouvrez un document pour le modifier ou le supprimer.
            </span>
          ) : (
            <>
              <Button size="sm" variant="success" icon="check" onClick={bulkPaid}>Marquer payées</Button>
              <Button size="sm" variant="danger" icon="trash" onClick={bulkDelete}>Supprimer</Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Effacer</Button>
        </div>
      )}

      <Card bodyClass="no-pad">
        <InvoiceTable invoices={slice} selected={selected} onToggle={toggle} onToggleAll={toggleAll} sort={tableSort} onSort={onSort} />
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name="invoice" size={28} />
            <p>Aucun document ne correspond.</p>
            <Button icon="plus" onClick={() => navigate('/factures/nouvelle')}>Créer une facture</Button>
          </div>
        )}
      </Card>

      <div className="list-footer">
        <span>{filtered.length} document{filtered.length > 1 ? 's' : ''} · Total TTC <strong>{formatMoney(totalTTC, settings.currency)}</strong></span>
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