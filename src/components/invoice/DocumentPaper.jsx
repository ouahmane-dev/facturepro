import { DOC_TYPES } from '../../constants';
import { docStatusMeta } from '../../utils/documents';
import { formatDate, formatMoney, initials } from '../../utils/format';
import { computeTotals, lineHT } from '../../utils/totals';

export default function DocumentPaper({ doc, partner, settings, preview = false, sourceNumber = null }) {
  const cfg = DOC_TYPES[doc.type] || DOC_TYPES.facture;
  const t = computeTotals(doc.lines, doc.tvaEnabled, doc.tvaRate);
  const currency = settings.currency;
  const hidePrices = Boolean(cfg.hidePrices);
  const sign = cfg.sign || 1;
  const units = (doc.lines || []).reduce((s, l) => s + (+l.qty || 0), 0);
  const meta = docStatusMeta(doc);
  const stamp = cfg.stampText
    || (doc.status === 'payee' ? 'PAYÉE' : doc.status === 'retard' ? 'EN RETARD' : doc.status === 'brouillon' ? 'BROUILLON' : null);
  const stampClass = cfg.stampText ? `stamp-${doc.type}` : `stamp-${doc.status}`;

  return (
    <div className={`paper ${preview ? 'paper-preview' : ''} ${hidePrices ? 'paper-bl' : ''}`}>
      <div className="paper-head">
        <div className="paper-brand">
          <span className="brand-mark">{initials(settings.issuer.name)}</span>
          <div><strong>{settings.issuer.name}</strong><small>{settings.issuer.owner}</small></div>
        </div>
        <div className="doc-meta">
          <h2>{cfg.label}</h2>
          <span className="doc-number">{doc.number || 'APERÇU'}</span>
          {sourceNumber && <span className="doc-ref">Réf. {sourceNumber}</span>}
        </div>
      </div>

      <div className="paper-parties">
        <div>
          <h4>Émetteur</h4>
          <p><strong>{settings.issuer.name}</strong><br />{settings.issuer.address}<br />{settings.issuer.email} · {settings.issuer.phone}</p>
          <p className="legal-ids">ICE : {settings.issuer.ice || '—'} · IF : {settings.issuer.if || '—'} · RC : {settings.issuer.rc || '—'}</p>
        </div>
        <div>
          <h4>{cfg.partyLabel}</h4>
          <p>
            <strong>{partner?.name || '—'}</strong>
            {partner?.contact && <><br />{partner.contact}</>}
            <br />{partner?.address || partner?.city || ''}
            {partner?.email && <><br />{partner.email}</>}
          </p>
          <p className="legal-ids">ICE : {partner?.ice || '—'} · IF : {partner?.if || '—'} · RC : {partner?.rc || '—'}</p>
        </div>
        <div className="doc-dates">
          <div><span>Date</span><strong>{formatDate(doc.date)}</strong></div>
          <div><span>{cfg.dueLabel}</span><strong>{formatDate(doc.dueDate)}</strong></div>
        </div>
      </div>

      <table className="paper-lines">
        <thead>
          {hidePrices ? (
            <tr><th>Désignation</th><th>Qté</th><th>Unité</th></tr>
          ) : (
            <tr><th>Désignation</th><th>Qté</th><th>PU</th><th>Rem.</th><th>Total HT</th></tr>
          )}
        </thead>
        <tbody>
          {(doc.lines || []).map((l) => (
            hidePrices ? (
              <tr key={l.id}>
                <td>{l.label || <em className="muted">Article…</em>}</td>
                <td>{l.qty}</td>
                <td>pcs</td>
              </tr>
            ) : (
              <tr key={l.id}>
                <td>{l.label || <em className="muted">Prestation…</em>}</td>
                <td>{l.qty}</td>
                <td>{formatMoney(l.price, currency)}</td>
                <td>{+l.remise ? `${l.remise} %` : '—'}</td>
                <td>{formatMoney(lineHT(l), currency)}</td>
              </tr>
            )
          ))}
        </tbody>
      </table>

      <div className="paper-bottom">
        <div className="paper-notes">
          {doc.notes && (<><h4>Conditions</h4><p>{doc.notes}</p></>)}
          {!doc.tvaEnabled && !hidePrices && <p className="legal-ids">TVA non applicable — article 91 du CGI (auto-entrepreneur).</p>}
          {hidePrices && <p className="legal-ids">Bon de livraison — ne tient pas lieu de facture. Marchandise reçue en bon état.</p>}
        </div>
        {hidePrices ? (
          <div className="paper-unit-summary">
            <span>Total unités livrées</span>
            <strong>{units}</strong>
          </div>
        ) : (
          <div className={`totals paper-totals ${sign < 0 ? 'totals-credit' : ''}`}>
            {t.remise > 0 && <div className="totals-row"><span>Remises</span><span>−{formatMoney(t.remise, currency)}</span></div>}
            <div className="totals-row"><span>Total HT</span><span>{formatMoney(t.ht * sign, currency)}</span></div>
            <div className="totals-row"><span>{doc.tvaEnabled ? `TVA (${doc.tvaRate} %)` : 'TVA'}</span><span>{formatMoney(t.tva * sign, currency)}</span></div>
            <div className="totals-row grand"><span>{sign < 0 ? 'Total à déduire' : 'Total TTC'}</span><span>{formatMoney(t.ttc * sign, currency)}</span></div>
          </div>
        )}
      </div>

      <div className="paper-foot">
        <span>{settings.issuer.website}</span>
        <span>{settings.issuer.name} — {settings.issuer.address}</span>
      </div>

      {stamp && <span className={`stamp ${stampClass}`}>{stamp}</span>}
      {!preview && <span className="paper-status-note">{meta.label}</span>}
    </div>
  );
}