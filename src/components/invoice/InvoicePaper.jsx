import { DOC_TYPES } from '../../constants';
import { formatDate, formatMoney, initials } from '../../utils/format';
import { computeTotals, lineHT } from '../../utils/totals';

export default function InvoicePaper({ invoice, client, settings, preview = false }) {
  const t = computeTotals(invoice.lines, invoice.tvaEnabled, invoice.tvaRate);
  const currency = settings.currency;
  const doc = DOC_TYPES[invoice.type];
  const status = invoice.status;
  const stamp = invoice.type === 'devis' ? 'DEVIS'
    : status === 'payee' ? 'PAYÉE'
    : status === 'retard' ? 'EN RETARD'
    : status === 'brouillon' ? 'BROUILLON'
    : null;

  return (
    <div className={`paper ${preview ? 'paper-preview' : ''}`}>
      <div className="paper-head">
        <div className="paper-brand">
          <span className="brand-mark">{initials(settings.issuer.name)}</span>
          <div><strong>{settings.issuer.name}</strong><small>{settings.issuer.owner}</small></div>
        </div>
        <div className="doc-meta">
          <h2>{doc.label}</h2>
          <span className="doc-number">{invoice.number || 'APERÇU'}</span>
        </div>
      </div>

      <div className="paper-parties">
        <div>
          <h4>Émetteur</h4>
          <p><strong>{settings.issuer.name}</strong><br />{settings.issuer.address}<br />{settings.issuer.email} · {settings.issuer.phone}</p>
          <p className="legal-ids">ICE : {settings.issuer.ice || '—'} · IF : {settings.issuer.if || '—'} · RC : {settings.issuer.rc || '—'}</p>
        </div>
        <div>
          <h4>Client</h4>
          <p>
            <strong>{client?.name || '—'}</strong>
            {client?.contact && <><br />{client.contact}</>}
            <br />{client?.address || client?.city || ''}
            {client?.email && <><br />{client.email}</>}
          </p>
          <p className="legal-ids">ICE : {client?.ice || '—'} · IF : {client?.if || '—'} · RC : {client?.rc || '—'}</p>
        </div>
        <div className="doc-dates">
          <div><span>Date</span><strong>{formatDate(invoice.date)}</strong></div>
          <div><span>{invoice.type === 'devis' ? 'Validité' : 'Échéance'}</span><strong>{formatDate(invoice.dueDate)}</strong></div>
        </div>
      </div>

      <table className="paper-lines">
        <thead>
          <tr><th>Désignation</th><th>Qté</th><th>PU</th><th>Rem.</th><th>Total HT</th></tr>
        </thead>
        <tbody>
          {(invoice.lines || []).map((l) => (
            <tr key={l.id}>
              <td>{l.label || <em className="muted">Prestation…</em>}</td>
              <td>{l.qty}</td>
              <td>{formatMoney(l.price, currency)}</td>
              <td>{+l.remise ? `${l.remise} %` : '—'}</td>
              <td>{formatMoney(lineHT(l), currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="paper-bottom">
        <div className="paper-notes">
          {invoice.notes && (<><h4>Conditions</h4><p>{invoice.notes}</p></>)}
          {!invoice.tvaEnabled && <p className="legal-ids">TVA non applicable — article 91 du CGI (auto-entrepreneur).</p>}
        </div>
        <div className="totals paper-totals">
          {t.remise > 0 && <div className="totals-row"><span>Remises</span><span>−{formatMoney(t.remise, currency)}</span></div>}
          <div className="totals-row"><span>Total HT</span><span>{formatMoney(t.ht, currency)}</span></div>
          <div className="totals-row"><span>{invoice.tvaEnabled ? `TVA (${invoice.tvaRate} %)` : 'TVA'}</span><span>{formatMoney(t.tva, currency)}</span></div>
          <div className="totals-row grand"><span>Total TTC</span><span>{formatMoney(t.ttc, currency)}</span></div>
        </div>
      </div>

      <div className="paper-foot">
        <span>{settings.issuer.website}</span>
        <span>{settings.issuer.name} — {settings.issuer.address}</span>
      </div>

      {stamp && <span className={`stamp stamp-${invoice.type === 'devis' ? 'devis' : status}`}>{stamp}</span>}
    </div>
  );
}