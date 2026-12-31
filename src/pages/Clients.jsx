import { useMemo, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import ClientTable from '../components/client/ClientTable';
import ClientForm from '../components/client/ClientForm';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Card from '../components/ui/Card';
import InvoiceStatus from '../components/invoice/InvoiceStatus';
import usePagination from '../hooks/usePagination';
import { formatMoney, formatDate, initials } from '../utils/format';
import { DOC_TYPES } from '../constants';

export default function Clients() {
  const { clients, invoices, settings, addClient, updateClient, deleteClient, resolveInvoice } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(null);

  useEffect(() => { if (location.state?.create) setModal({ mode: 'create' }); }, [location.state]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => e.key === 'Escape' && setDrawer(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = clients.filter((c) => !needle || `${c.name} ${c.contact} ${c.email} ${c.city} ${c.ice}`.toLowerCase().includes(needle));
    const dir = sort.dir === 'asc' ? 1 : -1;
    const val = (c, key) => {
      if (key === 'count') return invoices.filter((i) => i.clientId === c.id).length;
      if (key === 'paid') return invoices.filter((i) => i.clientId === c.id && i.status === 'payee')
        .reduce((s, i) => s + resolveInvoice(i).totals.ttc, 0);
      return (c[key] || '').toLowerCase();
    };
    return [...list].sort((a, b) => {
      const va = val(a, sort.key);
      const vb = val(b, sort.key);
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
  }, [clients, invoices, q, sort, resolveInvoice]);

  const { page, setPage, pages, slice } = usePagination(filtered, 8);
  const onSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));

  const drawerClient = drawer ? clients.find((c) => c.id === drawer) : null;
  const drawerInvoices = drawerClient
  ? invoices.filter((i) => i.clientId === drawerClient.id && DOC_TYPES[i.type]?.category === 'sales').map(resolveInvoice).sort((a, b) => b.date.localeCompare(a.date))
  : [];
  const drawerPaid = drawerInvoices.filter((i) => i.status === 'payee').reduce((s, i) => s + i.totals.ttc, 0);

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Rechercher un client, une ville, un ICE…" />
        </div>
        <Button icon="plus" onClick={() => setModal({ mode: 'create' })}>Nouveau client</Button>
      </div>

      <Card bodyClass="no-pad">
        <ClientTable clients={slice} sort={sort} onSort={onSort}
          onOpen={(c) => setDrawer(c.id)}
          onEdit={(c) => setModal({ mode: 'edit', client: c })}
          onDelete={(c) => deleteClient(c.id)} />
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name="clients" size={28} />
            <p>Aucun client trouvé.</p>
            <Button icon="plus" onClick={() => setModal({ mode: 'create' })}>Ajouter un client</Button>
          </div>
        )}
      </Card>

      <div className="list-footer">
        <span>{filtered.length} client{filtered.length > 1 ? 's' : ''}</span>
        {pages > 1 && (
          <div className="pagination">
            <button type="button" className="page-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><Icon name="left" size={14} /></button>
            <span>Page {page} / {pages}</span>
            <button type="button" className="page-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><Icon name="right" size={14} /></button>
          </div>
        )}
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} width={640}
        title={modal?.mode === 'edit' ? 'Modifier le client' : 'Nouveau client'}>
        {modal && (
          <ClientForm initial={modal.client} onCancel={() => setModal(null)}
            onSubmit={(data) => {
              if (modal.mode === 'edit') updateClient(modal.client.id, data);
              else addClient(data);
              setModal(null);
            }} />
        )}
      </Modal>

      {drawerClient && (
        <div className="drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(null)}>
          <aside className="drawer">
            <div className="drawer-head">
              <span className="avatar avatar-lg">{initials(drawerClient.name)}</span>
              <div><h3>{drawerClient.name}</h3><small>{drawerClient.contact} · {drawerClient.city}</small></div>
              <button type="button" className="icon-btn" onClick={() => setDrawer(null)} aria-label="Fermer"><Icon name="x" /></button>
            </div>
            <div className="drawer-body">
              <ul className="meta-list">
                <li><span>Email</span><strong>{drawerClient.email || '—'}</strong></li>
                <li><span>Téléphone</span><strong>{drawerClient.phone || '—'}</strong></li>
                <li><span>Adresse</span><strong>{drawerClient.address || '—'}</strong></li>
                <li><span>ICE / IF / RC</span><strong className="mono">{drawerClient.ice || '—'} · {drawerClient.if || '—'} · {drawerClient.rc || '—'}</strong></li>
                <li><span>CA encaissé</span><strong className="text-emerald">{formatMoney(drawerPaid, settings.currency)}</strong></li>
              </ul>
              <h4 className="section-title">Documents ({drawerInvoices.length})</h4>
              <ul className="list-rows">
                {drawerInvoices.map((inv) => (
                  <li key={inv.id} className="row-item" onClick={() => navigate(`/factures/${inv.id}`)}>
                    <div><strong className="mono">{inv.number}</strong><small>{formatDate(inv.date)}</small></div>
                    <div className="row-right"><strong>{formatMoney(inv.totals.ttc, settings.currency)}</strong><InvoiceStatus invoice={inv} /></div>
                  </li>
                ))}
                {drawerInvoices.length === 0 && <p className="muted">Aucun document pour ce client.</p>}
              </ul>
            </div>
            <div className="drawer-foot">
              <Button icon="plus" onClick={() => navigate('/factures/nouvelle', { state: { clientId: drawerClient.id } })}>Nouvelle facture</Button>
              <Button variant="secondary" icon="edit" onClick={() => { setModal({ mode: 'edit', client: drawerClient }); setDrawer(null); }}>Modifier</Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}