import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Can } from '../components/auth/Guards';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import InvoiceStatus from '../components/invoice/InvoiceStatus';
import { formatMoney, formatDate, monthKey, monthLabel, todayISO, daysLate } from '../utils/format';
import { downloadJSON } from '../utils/storage';
import { STATUS_META, DOC_TYPES } from '../constants';
import { kindChipClass } from '../utils/documents';
import '../styles/documents.css';

export default function Dashboard() {
  const { invoices, clients, settings, resolveInvoice, markPaid, markReminded, notify } = useApp();
  const navigate = useNavigate();
  const resolved = invoices.map(resolveInvoice);
  const factures = resolved.filter((i) => i.type === 'facture');
  const paid = factures.filter((i) => i.status === 'payee');
  const pending = factures.filter((i) => i.status === 'envoyee');
  const late = factures.filter((i) => i.status === 'retard');
  const sum = (list) => list.reduce((s, i) => s + i.totals.ttc, 0);
  const currency = settings.currency;
  const devisEnCours = invoices.filter((i) => i.type === 'devis' && !i.convertedToId).length;

  const months = [...Array(6)].map((_, k) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - k));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = factures.filter((i) => monthKey(i.date) === key);
    return {
      key,
      label: monthLabel(key),
      paid: sum(inMonth.filter((i) => i.status === 'payee')),
      pending: sum(inMonth.filter((i) => i.status === 'envoyee' || i.status === 'retard')),
    };
  });
  const max = Math.max(1, ...months.map((m) => m.paid + m.pending));

  const statusCounts = ['payee', 'envoyee', 'retard', 'brouillon'].map((s) => ({
    status: s, count: factures.filter((i) => i.status === s).length,
  }));
  const totalDocs = Math.max(1, factures.length);
  const donutColors = { payee: 'var(--emerald)', envoyee: 'var(--blue)', retard: 'var(--red)', brouillon: 'var(--slate)' };
  let acc = 0;
  const R = 15.9155;

  const recent = [...resolved].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  const relance = (inv) => {
    const subject = encodeURIComponent(`Relance — ${inv.number} (${inv.client.name})`);
    const body = encodeURIComponent(
      `Bonjour ${inv.client.contact || inv.client.name},\n\nSauf erreur de notre part, la facture ${inv.number} d’un montant de ${formatMoney(inv.totals.ttc, currency)} est arrivée à échéance le ${formatDate(inv.dueDate)} (${daysLate(inv.dueDate)} jours de retard).\n\nMerci de bien vouloir régulariser cette situation.\n\nCordialement,\n${settings.issuer.name}`
    );
    window.location.href = `mailto:${inv.client.email || ''}?subject=${subject}&body=${body}`;
    markReminded(inv.id);
    notify('Relance préparée dans votre messagerie.', { tone: 'info' });
  };

  const kpis = [
    { label: 'CA encaissé', value: formatMoney(sum(paid), currency), icon: 'wallet', tone: 'emerald', hint: `${paid.length} facture${paid.length > 1 ? 's' : ''} payée${paid.length > 1 ? 's' : ''}` },
    { label: 'En attente', value: formatMoney(sum(pending), currency), icon: 'clock', tone: 'blue', hint: `${pending.length} envoyée${pending.length > 1 ? 's' : ''}` },
    { label: 'En retard', value: formatMoney(sum(late), currency), icon: 'alert', tone: 'red', hint: `${late.length} à relancer` },
    { label: 'Clients actifs', value: clients.length, icon: 'clients', tone: 'gold', hint: `${devisEnCours} devis en cours` },
  ];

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

      <div className="grid-2-1">
        <Card title="Chiffre d’affaires — 6 derniers mois" action={
          <div className="legend">
            <span><i style={{ background: 'var(--emerald)' }} />Encaissé</span>
            <span><i style={{ background: 'var(--amber)' }} />En attente</span>
          </div>
        }>
          <div className="bars">
            {months.map((m) => (
              <div key={m.key} className="bar-col"
                title={`${m.label} — encaissé : ${formatMoney(m.paid, currency)} · en attente : ${formatMoney(m.pending, currency)}`}>
                <div className="bar-stack">
                  <div className="bar bar-pending" style={{ height: `${(m.pending / max) * 100}%` }} />
                  <div className="bar bar-paid" style={{ height: `${(m.paid / max) * 100}%` }} />
                </div>
                <span className="bar-label">{m.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Répartition des factures">
          <div className="donut-wrap">
            <svg viewBox="0 0 42 42" className="donut">
              <circle cx="21" cy="21" r={R} fill="none" stroke="var(--line)" strokeWidth="5" />
              {statusCounts.map(({ status, count }) => {
                const pct = (count / totalDocs) * 100;
                const el = pct > 0 ? (
                  <circle key={status} cx="21" cy="21" r={R} fill="none" stroke={donutColors[status]}
                    strokeWidth="5" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - acc} className="donut-seg" />
                ) : null;
                acc += pct;
                return el;
              })}
              <text x="21" y="20" textAnchor="middle" className="donut-num">{factures.length}</text>
              <text x="21" y="26" textAnchor="middle" className="donut-cap">factures</text>
            </svg>
            <ul className="donut-legend">
              {statusCounts.map(({ status, count }) => (
                <li key={status}><i style={{ background: donutColors[status] }} />{STATUS_META[status].label}<strong>{count}</strong></li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="grid-1-1">
        <Card title="Documents récents" action={<Link className="link" to="/factures">Tout voir</Link>}>
          <ul className="list-rows">
            {recent.map((inv) => (
              <li key={inv.id} className="row-item" onClick={() => navigate(`/${DOC_TYPES[inv.type]?.route || 'factures'}/${inv.id}`)}>
                <div>
                  <strong className="mono">{inv.number}</strong>
                  <small>
                    <span className={kindChipClass(inv.type)}>{DOC_TYPES[inv.type]?.label || inv.type}</span>
                    {' · '}{inv.partner?.name || inv.client?.name} · {formatDate(inv.date)}
                  </small>
                </div>
                <div className="row-right"><strong>{formatMoney(inv.totals.ttc, currency)}</strong><InvoiceStatus invoice={inv} /></div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title={`Relances à faire (${late.length})`}>
          {late.length === 0 ? (
            <div className="empty"><Icon name="check" size={26} /><p>Aucun retard de paiement. Excellent.</p></div>
          ) : (
            <ul className="list-rows">
              {late.map((inv) => (
                <li key={inv.id} className="row-item static">
                  <div>
                    <strong>{inv.client.name}</strong>
                    <small>{inv.number} · {daysLate(inv.dueDate)} j de retard{inv.remindedAt ? ` · relancé le ${formatDate(inv.remindedAt)}` : ''}</small>
                  </div>
                  <div className="row-right">
                    <strong className="text-red">{formatMoney(inv.totals.ttc, currency)}</strong>
                    <span className="row-actions">
                      <Button size="sm" variant="secondary" icon="mail" onClick={() => relance(inv)}>Relancer</Button>
                      <Button size="sm" variant="success" icon="check" onClick={() => markPaid(inv.id)}>Payée</Button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="actions-row">
        <Can perm="invoices.create"><Button icon="plus" onClick={() => navigate('/factures/nouveau')}>Nouvelle facture</Button></Can>
        <Can perm="devis.create"><Button variant="secondary" icon="invoice" onClick={() => navigate('/devis/nouveau')}>Nouveau devis</Button></Can>
        <Can perm="purchases.create"><Button variant="secondary" icon="book" onClick={() => navigate('/commandes/nouveau')}>Nouveau bon de commande</Button></Can>
        <Button variant="ghost" icon="clients" onClick={() => navigate('/clients', { state: { create: true } })}>Nouveau client</Button>
        <Button variant="ghost" icon="download" onClick={() => {
          downloadJSON(`facturepro-export-${todayISO()}.json`, { clients, invoices, settings });
          notify('Sauvegarde JSON téléchargée.');
        }}>Exporter les données</Button>
      </div>
    </div>
  );
}