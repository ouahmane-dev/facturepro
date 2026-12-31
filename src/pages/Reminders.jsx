import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import { formatMoney, formatDate, daysLate, todayISO } from '../utils/format';

export default function Reminders() {
  const { invoices, settings, resolveInvoice, markReminded, snoozeReminder, unsnoozeReminder, markPaid, notify } = useApp();
  const navigate = useNavigate();

  const resolved = useMemo(() => invoices.map(resolveInvoice), [invoices, resolveInvoice]);
  const overdue = resolved.filter((i) => i.type === 'facture' && i.status === 'retard');
  const today = todayISO();
  const toRemind = overdue.filter((i) => !i.snoozedUntil || i.snoozedUntil <= today)
    .sort((a, b) => daysLate(b.dueDate) - daysLate(a.dueDate));
  const snoozed = overdue.filter((i) => i.snoozedUntil && i.snoozedUntil > today);
  const history = resolved.filter((i) => i.reminderCount > 0)
    .sort((a, b) => (b.remindedAt || '').localeCompare(a.remindedAt || ''));
  const totalLate = overdue.reduce((s, i) => s + i.totals.ttc, 0);
  const totalSent = resolved.reduce((s, i) => s + (i.reminderCount || 0), 0);

  const relance = (inv) => {
    const subject = encodeURIComponent(`Relance — ${inv.number} (${inv.client.name})`);
    const body = encodeURIComponent(
      `Bonjour ${inv.client.contact || inv.client.name},\n\nSauf erreur de notre part, la facture ${inv.number} d’un montant de ${formatMoney(inv.totals.ttc, settings.currency)} est arrivée à échéance le ${formatDate(inv.dueDate)} (${daysLate(inv.dueDate)} jours de retard).\n\nMerci de bien vouloir régulariser cette situation.\n\nCordialement,\n${settings.issuer.name}`
    );
    window.location.href = `mailto:${inv.client.email || ''}?subject=${subject}&body=${body}`;
    markReminded(inv.id);
    notify(`Relance n°${(inv.reminderCount || 0) + 1} préparée pour ${inv.client.name}.`, { tone: 'info' });
  };

  return (
    <div className="stack-lg">
      <div className="kpi-grid kpi-grid-3">
        <div className="card kpi kpi-red"><span className="kpi-icon"><Icon name="alert" size={20} /></span>
          <span className="kpi-value">{formatMoney(totalLate, settings.currency)}</span>
          <span className="kpi-label">Montant en retard</span><span className="kpi-hint">{overdue.length} facture{overdue.length > 1 ? 's' : ''}</span></div>
        <div className="card kpi kpi-gold"><span className="kpi-icon"><Icon name="bell" size={20} /></span>
          <span className="kpi-value">{toRemind.length}</span>
          <span className="kpi-label">À relancer aujourd’hui</span><span className="kpi-hint">{snoozed.length} reportée{snoozed.length > 1 ? 's' : ''}</span></div>
        <div className="card kpi kpi-blue"><span className="kpi-icon"><Icon name="send" size={20} /></span>
          <span className="kpi-value">{totalSent}</span>
          <span className="kpi-label">Relances envoyées</span><span className="kpi-hint">depuis le début</span></div>
      </div>

      <Card title={`À relancer (${toRemind.length})`}>
        {toRemind.length === 0 ? (
          <div className="empty"><Icon name="check" size={26} /><p>Rien à relancer aujourd’hui. Excellent.</p></div>
        ) : (
          <div className="reminder-grid">
            {toRemind.map((inv) => (
              <div key={inv.id} className="reminder-card">
                <div className="reminder-head">
                  <div>
                    <strong>{inv.client.name}</strong>
                    <small className="mono muted block">{inv.number}</small>
                  </div>
                  <Badge tone="danger">+{daysLate(inv.dueDate)} j</Badge>
                </div>
                <p className="reminder-amount">{formatMoney(inv.totals.ttc, settings.currency)}</p>
                <p className="muted reminder-meta">
                  Échéance : {formatDate(inv.dueDate)}
                  {inv.remindedAt && <> · relancé le {formatDate(inv.remindedAt)} (×{inv.reminderCount})</>}
                </p>
                <div className="actions-row">
                  <Button size="sm" icon="mail" onClick={() => relance(inv)}>Relancer</Button>
                  <Button size="sm" variant="secondary" icon="clock" onClick={() => snoozeReminder(inv.id, 3)}>+3 j</Button>
                  <Button size="sm" variant="secondary" icon="clock" onClick={() => snoozeReminder(inv.id, 7)}>+7 j</Button>
                  <Button size="sm" variant="success" icon="check" onClick={() => markPaid(inv.id)}>Payée</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {snoozed.length > 0 && (
        <Card title={`Relances reportées (${snoozed.length})`}>
          <ul className="list-rows">
            {snoozed.map((inv) => (
              <li key={inv.id} className="row-item static">
                <div>
                  <strong>{inv.client.name}</strong>
                  <small>{inv.number} · reprise le {formatDate(inv.snoozedUntil)}</small>
                </div>
                <div className="row-right">
                  <strong className="text-red">{formatMoney(inv.totals.ttc, settings.currency)}</strong>
                  <Button size="sm" variant="secondary" icon="restore" onClick={() => unsnoozeReminder(inv.id)}>Réactiver</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={`Historique des relances (${history.length})`}>
        {history.length === 0 ? (
          <p className="muted">Aucune relance envoyée pour le moment.</p>
        ) : (
          <ul className="list-rows">
            {history.map((inv) => (
              <li key={inv.id} className="row-item" onClick={() => navigate(`/factures/${inv.id}`)}>
                <div>
                  <strong>{inv.client.name}</strong>
                  <small>{inv.number} · dernière relance le {formatDate(inv.remindedAt)}</small>
                </div>
                <div className="row-right">
                  <Badge tone={inv.rawStatus === 'payee' ? 'success' : 'warning'}>
                    {inv.rawStatus === 'payee' ? 'Réglée après relance' : `${inv.reminderCount} relance${inv.reminderCount > 1 ? 's' : ''}`}
                  </Badge>
                  <strong>{formatMoney(inv.totals.ttc, settings.currency)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}