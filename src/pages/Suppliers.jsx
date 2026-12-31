import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DOC_TYPES } from '../constants';
import SupplierForm from '../components/client/SupplierForm';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Card from '../components/ui/Card';
import Table from '../components/ui/Table';
import DocumentStatus from '../components/invoice/DocumentStatus';
import usePagination from '../hooks/usePagination';
import { formatMoney, formatDate, initials } from '../utils/format';
import { kindChipClass } from '../utils/documents';

export default function Suppliers() {
  const { suppliers, invoices, settings, addSupplier, updateSupplier, deleteSupplier, resolveInvoice } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(null);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e) => e.key === 'Escape' && setDrawer(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  const stats = (id) => {
    const docs = invoices.filter((i) => i.supplierId === id);
    const purchased = docs.filter((i) => i.type === 'bc' && i.status !== 'brouillon')
      .reduce((s, i) => s + resolveInvoice(i).totals.ttc, 0);
    return { count: docs.length, purchased };
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = suppliers.filter((s) => !needle || `${s.name} ${s.contact} ${s.email} ${s.city} ${s.ice}`.toLowerCase().includes(needle));
    const dir = sort.dir === 'asc' ? 1 : -1;
    const val = (s, key) => {
      if (key === 'count') return stats(s.id).count;
      if (key === 'purchased') return stats(s.id).purchased;
      return (s[key] || '').toLowerCase();
    };
    return [...list].sort((a, b) => {
      const va = val(a, sort.key); const vb = val(b, sort.key);
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suppliers, invoices, q, sort]);

  const { page, setPage, pages, slice } = usePagination(filtered, 8);
  const onSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));

  const drawerSupplier = drawer ? suppliers.find((s) => s.id === drawer) : null;
  const drawerDocs = drawerSupplier
    ? invoices.filter((i) => i.supplierId === drawerSupplier.id).map(resolveInvoice).sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const columns = [
    { key: 'name', label: 'Fournisseur', sortable: true },
    { key: 'city', label: 'Ville', sortable: true },
    { key: 'email', label: 'Contact' },
    { key: 'ice', label: 'ICE' },
    { key: 'count', label: 'Documents', sortable: true, align: 'right' },
    { key: 'purchased', label: 'Achats HT', sortable: true, align: 'right' },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Rechercher un fournisseur, une ville, un ICE…" />
        </div>
        <Button icon="plus" onClick={() => setModal({ mode: 'create' })}>Nouveau fournisseur</Button>
      </div>

      <Card bodyClass="no-pad">
        <Table columns={columns} sort={sort} onSort={onSort}>
          {slice.map((s) => {
            const st = stats(s.id);
            return (
              <tr key={s.id} className="row-click" onClick={() => setDrawer(s.id)}>
                <td>
                  <span className="cell-client">
                    <span className="avatar">{initials(s.name)}</span>
                    <span><strong>{s.name}</strong><small className="muted block">{s.contact || '—'}</small></span>
                  </span>
                </td>
                <td>{s.city || '—'}</td>
                <td><small className="stack"><span>{s.email || '—'}</span><span>{s.phone || ''}</span></small></td>
                <td className="mono">{s.ice || '—'}</td>
                <td className="num">{st.count}</td>
                <td className="num strong">{formatMoney(st.purchased, settings.currency)}</td>
                <td className="num" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="icon-btn" title="Modifier" onClick={() => setModal({ mode: 'edit', supplier: s })}><Icon name="edit" size={15} /></button>
                  <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => deleteSupplier(s.id)}><Icon name="trash" size={15} /></button>
                </td>
              </tr>
            );
          })}
        </Table>
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name="box" size={28} />
            <p>Aucun fournisseur trouvé.</p>
            <Button icon="plus" onClick={() => setModal({ mode: 'create' })}>Ajouter un fournisseur</Button>
          </div>
        )}
      </Card>

      <div className="list-footer">
        <span>{filtered.length} fournisseur{filtered.length > 1 ? 's' : ''}</span>
        {pages > 1 && (
          <div className="pagination">
            <button type="button" className="page-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><Icon name="left" size={14} /></button>
            <span>Page {page} / {pages}</span>
            <button type="button" className="page-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><Icon name="right" size={14} /></button>
          </div>
        )}
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} width={640}
        title={modal?.mode === 'edit' ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}>
        {modal && (
          <SupplierForm initial={modal.supplier} onCancel={() => setModal(null)}
            onSubmit={(data) => {
              if (modal.mode === 'edit') updateSupplier(modal.supplier.id, data);
              else addSupplier(data);
              setModal(null);
            }} />
        )}
      </Modal>

      {drawerSupplier && (
        <div className="drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(null)}>
          <aside className="drawer">
            <div className="drawer-head">
              <span className="avatar avatar-lg">{initials(drawerSupplier.name)}</span>
              <div><h3>{drawerSupplier.name}</h3><small>{drawerSupplier.contact} · {drawerSupplier.city}</small></div>
              <button type="button" className="icon-btn" onClick={() => setDrawer(null)} aria-label="Fermer"><Icon name="x" /></button>
            </div>
            <div className="drawer-body">
              <ul className="meta-list">
                <li><span>Email</span><strong>{drawerSupplier.email || '—'}</strong></li>
                <li><span>Téléphone</span><strong>{drawerSupplier.phone || '—'}</strong></li>
                <li><span>Adresse</span><strong>{drawerSupplier.address || '—'}</strong></li>
                <li><span>ICE / IF / RC</span><strong className="mono">{drawerSupplier.ice || '—'} · {drawerSupplier.if || '—'} · {drawerSupplier.rc || '—'}</strong></li>
                <li><span>Délai paiement</span><strong>{drawerSupplier.terms || 30} jours</strong></li>
              </ul>
              <h4 className="section-title">Documents ({drawerDocs.length})</h4>
              <ul className="list-rows">
                {drawerDocs.map((d) => (
                  <li key={d.id} className="row-item" onClick={() => navigate(`/${DOC_TYPES[d.type].route}/${d.id}`)}>
                    <div>
                      <strong className="mono">{d.number}</strong>
                      <small><span className={kindChipClass(d.type)}>{DOC_TYPES[d.type].label}</span> · {formatDate(d.date)}</small>
                    </div>
                    <div className="row-right"><strong>{formatMoney(d.totals.ttc, settings.currency)}</strong><DocumentStatus doc={d} /></div>
                  </li>
                ))}
                {drawerDocs.length === 0 && <p className="muted">Aucun document pour ce fournisseur.</p>}
              </ul>
            </div>
            <div className="drawer-foot">
              <Button icon="plus" onClick={() => navigate('/commandes/nouveau', { state: { supplierId: drawerSupplier.id } })}>Nouveau bon de commande</Button>
              <Button variant="secondary" icon="edit" onClick={() => { setModal({ mode: 'edit', supplier: drawerSupplier }); setDrawer(null); }}>Modifier</Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}