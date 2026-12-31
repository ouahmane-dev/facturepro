import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DOC_TYPES } from '../constants';
import DocumentPaper from '../components/invoice/DocumentPaper';
import DocumentStatus from '../components/invoice/DocumentStatus';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Icon from '../components/ui/Icons';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { formatDate, formatMoney, uid } from '../utils/format';
import { useDocType, docAmount, docUnits, kindChipClass } from '../utils/documents';
import '../styles/documents.css';

export default function DocumentDetail() {
  const cfg = useDocType();
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, settings, resolveInvoice, changeStatus, markPaid, deleteInvoices,
    duplicateInvoice, addTemplate, notify } = useApp();
  const [tplModal, setTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const raw = invoices.find((i) => i.id === id);

  if (!raw) {
    return (
      <div className="empty">
        <Icon name={cfg.icon} size={30} />
        <p>Document introuvable.</p>
        <Button variant="secondary" icon="back" onClick={() => navigate(`/${cfg.route}`)}>Retour</Button>
      </div>
    );
  }

  const doc = resolveInvoice(raw);
  const source = raw.sourceDocId ? invoices.find((i) => i.id === raw.sourceDocId) : null;
  const children = invoices.filter((i) => i.sourceDocId === raw.id || i.convertedToId === raw.id);
  const related = [...(source ? [source] : []), ...children.filter((c) => c.id !== source?.id)];

  const timeline = [
    { label: 'Créé le', date: raw.date, icon: 'plus', done: true },
    { label: 'Envoyé le', date: raw.sentAt, icon: 'send', done: Boolean(raw.sentAt) },
    { label: 'Confirmé le', date: raw.confirmedAt, icon: 'check', done: Boolean(raw.confirmedAt) },
    { label: 'Accepté le', date: raw.acceptedAt, icon: 'check', done: Boolean(raw.acceptedAt) },
    { label: 'Converti le', date: raw.convertedToId ? invoices.find((i) => i.id === raw.convertedToId)?.date : null, icon: 'spark', done: Boolean(raw.convertedToId) },
    { label: 'Préparé le', date: raw.preparedAt, icon: 'box', done: Boolean(raw.preparedAt) },
    { label: 'Expédié le', date: raw.shippedAt, icon: 'send', done: Boolean(raw.shippedAt) },
    { label: 'Livré le', date: raw.deliveredAt, icon: 'check', done: Boolean(raw.deliveredAt) },
    { label: 'Validé le', date: raw.validatedAt, icon: 'check', done: Boolean(raw.validatedAt) },
    { label: 'Appliqué le', date: raw.appliedAt, icon: 'check', done: Boolean(raw.appliedAt) },
    { label: 'Réceptionné le', date: raw.receivedAt, icon: 'archive', done: Boolean(raw.receivedAt) },
    { label: 'Payé le', date: raw.paidAt, icon: 'wallet', done: Boolean(raw.paidAt) },
  ].filter((t) => t.done || t.date);

  const quick = {
    devis: { brouillon: [['envoyee', 'Marquer envoyé', 'send']], envoyee: [['accepte', 'Marquer accepté', 'check']] },
    proforma: { brouillon: [['envoyee', 'Marquer envoyée', 'send']] },
    facture: { brouillon: [['envoyee', 'Marquer envoyée', 'send']], envoyee: [['payee', 'Marquer payée', 'check']] },
    bl: { brouillon: [['prepare', 'Marquer préparé', 'box']], prepare: [['expedie', 'Marquer expédié', 'send']], expedie: [['livree', 'Marquer livré', 'check']] },
    avoir: { brouillon: [['valide', 'Valider l’avoir', 'check']], valide: [['applique', 'Marquer appliqué', 'check']] },
    bc: { brouillon: [['confirmee', 'Confirmer la commande', 'check']], confirmee: [['receptionnee', 'Marquer réceptionnée', 'archive']] },
    br: { brouillon: [['receptionne', 'Marquer réceptionné', 'archive']] },
  }[cfg.id]?.[raw.status] || [];

  const convert = (target) => {
    const nid = duplicateInvoice(id, target);
    if (nid) navigate(`/${DOC_TYPES[target].route}/${nid}`);
  };

  const saveTemplate = () => {
    if (!tplName.trim()) return;
    addTemplate({
      name: tplName.trim(), type: raw.type,
      tvaEnabled: raw.tvaEnabled, tvaRate: raw.tvaRate,
      lines: raw.lines.map((l) => ({ ...l, id: uid() })), notes: raw.notes,
    });
    setTplModal(false); setTplName('');
  };

  return (
    <div className="stack-lg">
      <div className="actions-row detail-actions no-print">
        <Button variant="ghost" icon="back" onClick={() => navigate(`/${cfg.route}`)}>{cfg.label}s</Button>
        <span className="spacer" />
        <DocumentStatus doc={doc} editable />
        <Button variant="secondary" icon="edit" onClick={() => navigate(`/${cfg.route}/${id}/modifier`)}>Modifier</Button>
        <Button variant="secondary" icon="copy" onClick={() => { const nid = duplicateInvoice(id); if (nid) navigate(`/${cfg.route}/${nid}`); }}>Dupliquer</Button>
        {cfg.convertsTo.map((t) => (
          <Button key={t} variant="success" icon="spark" onClick={() => convert(t)}>{cfg.convertLabels[t]}</Button>
        ))}
        <Button variant="secondary" icon="layers" onClick={() => { setTplName(doc.number); setTplModal(true); }}>Modèle</Button>
        <Button icon="print" onClick={() => window.print()}>PDF / Imprimer</Button>
        <Button variant="danger" icon="trash" onClick={() => { deleteInvoices([id]); navigate(`/${cfg.route}`); }}>Supprimer</Button>
      </div>

      <div className="detail-grid">
        <DocumentPaper doc={doc} partner={doc.partner} settings={settings} sourceNumber={source?.number} />
        <aside className="stack-md no-print">
          <Card title="Résumé">
            <ul className="meta-list">
              <li><span>{cfg.partyLabel}</span><strong>{doc.partner.name}</strong></li>
              <li><span>Type</span><strong><span className={kindChipClass(cfg.id)}>{cfg.label}</span></strong></li>
              <li><span>{cfg.hidePrices ? 'Unités' : 'Total'}</span>
                <strong className={docAmount(doc) < 0 ? 'text-red' : ''}>
                  {cfg.hidePrices ? `${docUnits(doc)} u` : formatMoney(docAmount(doc), settings.currency)}
                </strong>
              </li>
              <li><span>{cfg.dueLabel}</span><strong>{formatDate(doc.dueDate)}</strong></li>
              {raw.paymentMethod && <li><span>Paiement</span><strong>{raw.paymentMethod}</strong></li>}
              {source && (
                <li><span>Document source</span>
                  <button type="button" className="link" onClick={() => navigate(`/${DOC_TYPES[source.type].route}/${source.id}`)}>{source.number}</button>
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

          {quick.length > 0 && (
            <div className="stack-md">
              {quick.map(([st, label, icon]) => (
                <Button key={st} variant="success" icon={icon}
                  onClick={() => (st === 'payee' ? markPaid(id) : changeStatus(id, st))}>{label}</Button>
              ))}
            </div>
          )}

          {related.length > 0 && (
            <Card title="Documents liés">
              <ul className="list-rows">
                {related.map((r) => (
                  <li key={r.id} className="row-item" onClick={() => navigate(`/${DOC_TYPES[r.type].route}/${r.id}`)}>
                    <div>
                      <strong className="mono">{r.number}</strong>
                      <small><span className={kindChipClass(r.type)}>{DOC_TYPES[r.type].label}</span> · {formatDate(r.date)}</small>
                    </div>
                    <Icon name="right" size={14} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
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