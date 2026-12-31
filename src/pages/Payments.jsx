import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Table from '../components/ui/Table';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import { PAYMENT_METHODS } from '../constants';
import { formatMoney, formatDate, monthKey, monthLabel, todayISO } from '../utils/format';

export default function Payments() {
  const { invoices, clients, settings, resolveInvoice, markPaid, updateInvoice, notify } = useApp();
  const navigate = useNavigate();
  const [month, setMonth] = useState('all');
  const [clientId, setClientId] = useState('all');
  const [method, setMethod] = useState('all');
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [modal, setModal] = useState(false);
  const [payForm, setPayForm] = useState({ invoiceId: '', date: todayISO(), method: PAYMENT_METHODS[0] });

  const resolved = useMemo(() => invoices.map(resolveInvoice), [invoices, resolveInvoice]);
  const paid = resolved.filter((i) => i.type === 'facture' && i.rawStatus === 'payee' && i.paidAt);
  const unpaid = resolved.filter((i) => i.type === 'facture' && i.rawStatus !== 'payee');

  const months = useMemo(() => [...new Set(paid.map((i) => monthKey(i.paidAt)))].sort().reverse(), [paid]);

  const filtered = useMemo(() => {
    const list = paid.filter((i) =>
      (month === 'all' || monthKey(i.paidAt) === month) &&
      (clientId === 'all' || i.clientId === clientId) &&
      (method === 'all' || i.paymentMethod === method));
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = sort.key === 'amount' ? a.totals.ttc : a.paidAt;
      const vb = sort.key === 'amount' ? b.totals.ttc : b.paidAt;
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
  }, [paid, month, clientId, method, sort]);

  const total = filtered.reduce((s, i) => s + i.totals.ttc, 0);
  const thisMonth = paid.filter((i) => monthKey(i.paidAt) === monthKey(todayISO()))
    .reduce((s, i) => s + i.totals.ttc, 0);
  const avgDelay = filtered.length
    ? Math.round(filtered.reduce((s, i) => s + Math.max(0, Math.round((new Date(i.paidAt) - new Date(i.date)) / 86400000)), 0) / filtered.length)
    : 0;

  const onSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

  const cancelPayment = (inv) => {
    const prev = { status: inv.rawStatus, paidAt: inv.paidAt, paymentMethod: inv.paymentMethod };
    updateInvoice(inv.id, { status: 'envoyee', paidAt: null, paymentMethod: null });
    notify(`Paiement de ${inv.number} annulé.`, {
      tone: 'info', actionLabel: 'Annuler', onAction: () => updateInvoice(inv.id, prev),
    });
  };

  const submitPayment = () => {
    if (!payForm.invoiceId) return;
    markPaid(payForm.invoiceId, { method: payForm.method, date: payForm.date });
    setModal(false);
    setPayForm({ invoiceId: '', date: todayISO(), method: PAYMENT_METHODS[0] });
  };

  const columns = [
    { key: 'date', label: 'Date paiement', sortable: true },
    { key: 'number', label: 'Facture' },
    { key: 'client', label: 'Client' },
    { key: 'method', label: 'Méthode' },
    { key: 'amount', label: 'Montant', sortable: true, align: 'right' },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <div className="stack-lg">
      <div className="kpi-grid">
        <div className="card kpi kpi-emerald"><span className="kpi-icon"><Icon name="wallet" size={20} /></span>
          <span className="kpi-value">{formatMoney(total, settings.currency)}</span>
          <span className="kpi-label">Encaissé (filtre)</span><span className="kpi-hint">{filtered.length} paiement{filtered.length > 1 ? 's' : ''}</span></div>
        <div className="card kpi kpi-gold"><span className="kpi-icon"><Icon name="calendar" size={20} /></span>
          <span className="kpi-value">{formatMoney(thisMonth, settings.currency)}</span>
          <span className="kpi-label">Ce mois-ci</span><span className="kpi-hint">tous clients</span></div>
        <div className="card kpi kpi-blue"><span className="kpi-icon"><Icon name="card" size={20} /></span>
          <span className="kpi-value">{paid.length}</span>
          <span className="kpi-label">Paiements totaux</span><span className="kpi-hint">{unpaid.length} en attente</span></div>
        <div className="card kpi kpi-red"><span className="kpi-icon"><Icon name="clock" size={20} /></span>
          <span className="kpi-value">{avgDelay} j</span>
          <span className="kpi-label">Délai moyen</span><span className="kpi-hint">émission → encaissement</span></div>
      </div>

      <div className="toolbar">
        <select className="input select sort-select" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mois">
          <option value="all">Tous les mois</option>
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)} {m.slice(0, 4)}</option>)}
        </select>
        <select className="input select sort-select" value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="Client">
          <option value="all">Tous les clients</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input select sort-select" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Méthode">
          <option value="all">Toutes méthodes</option>
          {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <span className="spacer" />
        <Button icon="plus" onClick={() => setModal(true)}>Enregistrer un paiement</Button>
      </div>

      <Card bodyClass="no-pad">
        <Table columns={columns} sort={sort} onSort={onSort}>
          {filtered.map((inv) => (
            <tr key={inv.id} className="row-click" onClick={() => navigate(`/factures/${inv.id}`)}>
              <td>{formatDate(inv.paidAt)}</td>
              <td><strong className="mono">{inv.number}</strong></td>
              <td><strong>{inv.client.name}</strong><small className="muted block">{inv.client.city}</small></td>
              <td onClick={(e) => e.stopPropagation()}>
                <select className="input select method-select" value={inv.paymentMethod || PAYMENT_METHODS[0]}
                  aria-label="Méthode de paiement"
                  onChange={(e) => updateInvoice(inv.id, { paymentMethod: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </td>
              <td className="num strong text-emerald">{formatMoney(inv.totals.ttc, settings.currency)}</td>
              <td className="num" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="icon-btn" title="Voir la facture" onClick={() => navigate(`/factures/${inv.id}`)}><Icon name="eye" size={15} /></button>
                <button type="button" className="icon-btn danger" title="Annuler le paiement" onClick={() => cancelPayment(inv)}><Icon name="restore" size={15} /></button>
              </td>
            </tr>
          ))}
        </Table>
        {filtered.length === 0 && (
          <div className="empty">
            <Icon name="card" size={28} />
            <p>Aucun paiement ne correspond aux filtres.</p>
            <Button icon="plus" onClick={() => setModal(true)}>Enregistrer un paiement</Button>
          </div>
        )}
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title="Enregistrer un paiement"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button>
            <Button icon="check" disabled={!payForm.invoiceId} onClick={submitPayment}>Valider le paiement</Button>
          </>
        }>
        <div className="stack-md">
          <Select label="Facture" value={payForm.invoiceId}
            onChange={(e) => setPayForm((f) => ({ ...f, invoiceId: e.target.value }))}>
            <option value="">— Choisir une facture impayée —</option>
            {unpaid.map((i) => (
              <option key={i.id} value={i.id}>
                {i.number} — {i.client.name} — {formatMoney(i.totals.ttc, settings.currency)}
              </option>
            ))}
          </Select>
          <div className="form-grid">
            <Input label="Date du paiement" type="date" value={payForm.date}
              onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))} />
            <Select label="Méthode" value={payForm.method}
              onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </Select>
          </div>
          {unpaid.length === 0 && <p className="muted">Toutes les factures sont déjà payées.</p>}
        </div>
      </Modal>
    </div>
  );
}