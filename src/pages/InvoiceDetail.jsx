import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import InvoicePaper from '../components/invoice/InvoicePaper';
import InvoiceStatus from '../components/invoice/InvoiceStatus';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Icon from '../components/ui/Icons';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { formatDate, formatMoney, daysLate, uid } from '../utils/format';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, settings, resolveInvoice, setStatus, markPaid, deleteInvoices,
    duplicateInvoice, markReminded, addTemplate, notify } = useApp();
  const [tplModal, setTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const raw = invoices.find((i) => i.id === id);

  if (!raw) {
    return (
      <div className="empty">
        <Icon name="invoice" size={30} />
        <p>Document introuvable.</p>
        <Button variant="secondary" icon="back" onClick={() => navigate('/factures')}>Retour aux factures</Button>
      </div>
    );
  }

  const inv = resolveInvoice(raw);
  const related = raw.sourceDevisId
    ? invoices.find((i) => i.id === raw.sourceDevisId)
    : raw.convertedToId ? invoices.find((i) => i.id === raw.convertedToId) : null;

  const timeline = [
    { label: 'Créé le', date: raw.date, icon: 'plus', done: true },
    { label: 'Envoyé le', date: raw.sentAt, icon: 'send', done: Boolean(raw.sentAt) },
    { label: `Relancé${raw.reminderCount > 1 ? ` (×${raw.reminderCount})` : ''} le`, date: raw.remindedAt, icon: 'mail', done: Boolean(raw.remindedAt) },
    { label: 'Payé le', date: raw.paidAt, icon: 'check', done: raw.status === 'payee' },
  ];

  const relance = () => {
    const subject = encodeURIComponent(`Relance — ${inv.number} (${inv.client.name})`);
    const body = encodeURIComponent(
      `Bonjour ${inv.client.contact || inv.client.name},\n\nSauf erreur de notre part, la facture ${inv.number} d’un montant de ${formatMoney(inv.totals.ttc, settings.currency)} est arrivée à échéance le ${formatDate(inv.dueDate)} (${daysLate(inv.dueDate)} jours de retard).\n\nMerci de bien vouloir régulariser cette situation.\n\nCordialement,\n${settings.issuer.name}`
    );
    window.location.href = `mailto:${inv.client.email || ''}?subject=${subject}&body=${body}`;
    markReminded(id);
    notify('Relance préparée dans votre messagerie.', { tone: 'info' });
  };

  const saveTemplate = () => {
    if (!tplName.trim()) return;
    addTemplate({
      name: tplName.trim(), type: raw.type,
      tvaEnabled: raw.tvaEnabled, tvaRate: raw.tvaRate,
      lines: raw.lines.map((l) => ({ ...l, id: uid() })), notes: raw.notes,
    });
    setTplModal(false);
    setTplName('');
  };

  return (
    <div className="stack-lg">
      <div className="actions-row detail-actions no-print">
        <Button variant="ghost" icon="back" onClick={() => navigate('/factures')}>Factures</Button>
        <span className="spacer" />
        <InvoiceStatus invoice={inv} editable />
        <Button variant="secondary" icon="edit" onClick={() => navigate(`/factures/${id}/modifier`)}>Modifier</Button>
        <Button variant="secondary" icon="copy" onClick={() => { const nid = duplicateInvoice(id); if (nid) navigate(`/factures/${nid}`); }}>Dupliquer</Button>
        <Button variant="secondary" icon="layers" onClick={() => { setTplName(inv.number); setTplModal(true); }}>Modèle</Button>
        {raw.type === 'devis' && !raw.convertedToId && (
          <Button variant="success" icon="spark" onClick={() => { const nid = duplicateInvoice(id, 'facture'); if (nid) navigate(`/factures/${nid}`); }}>
            Convertir en facture
          </Button>
        )}
        {inv.status === 'retard' && <Button variant="secondary" icon="mail" onClick={relance}>Relancer</Button>}
        <Button icon="print" onClick={() => window.print()}>PDF / Imprimer</Button>
        <Button variant="danger" icon="trash" onClick={() => { deleteInvoices([id]); navigate('/factures'); }}>Supprimer</Button>
      </div>

      <div className="detail-grid">
        <InvoicePaper invoice={inv} client={inv.client} settings={settings} />
        <aside className="stack-md no-print">
          <Card title="Résumé">
            <ul className="meta-list">
              <li><span>Client</span><strong>{inv.client.name}</strong></li>
              <li><span>Type</span><strong>{raw.type === 'devis' ? 'Devis' : 'Facture'}</strong></li>
              <li><span>Total TTC</span><strong>{formatMoney(inv.totals.ttc, settings.currency)}</strong></li>
              <li><span>Échéance</span><strong>{formatDate(inv.dueDate)}{inv.status === 'retard' && <em className="text-red"> (+{daysLate(inv.dueDate)} j)</em>}</strong></li>
              {raw.status === 'payee' && <li><span>Méthode</span><strong>{raw.paymentMethod || '—'}</strong></li>}
              {related && (
                <li><span>{raw.sourceDevisId ? 'Devis source' : 'Facture liée'}</span>
                  <button type="button" className="link" onClick={() => navigate(`/factures/${related.id}`)}>{related.number}</button>
                </li>
              )}
            </ul>
          </Card>
          <Card title="Suivi">
            <ul className="timeline">
              {timeline.map((t) => (
                <li key={t.label} className={`tl-item ${t.done ? 'done' : ''}`}>
                  <span className="tl-icon"><Icon name={t.icon} size={13} /></span>
                  <div><strong>{t.label}</strong><small>{t.date ? formatDate(t.date) : 'En attente'}</small></div>
                </li>
              ))}
            </ul>
          </Card>
          {inv.status === 'envoyee' && <Button variant="success" icon="check" onClick={() => markPaid(id)}>Marquer payée</Button>}
          {inv.status === 'brouillon' && <Button icon="send" onClick={() => setStatus(id, 'envoyee')}>Marquer envoyée</Button>}
        </aside>
      </div>

      <Modal open={tplModal} onClose={() => setTplModal(false)} title="Enregistrer comme modèle"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTplModal(false)}>Annuler</Button>
            <Button icon="layers" disabled={!tplName.trim()} onClick={saveTemplate}>Enregistrer le modèle</Button>
          </>
        }>
        <Input label="Nom du modèle" value={tplName} autoFocus
          onChange={(e) => setTplName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && saveTemplate()}
          hint="Les lignes, la TVA et les notes seront réutilisables en un clic." />
      </Modal>
    </div>
  );
}