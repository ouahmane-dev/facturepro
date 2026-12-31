import { computeTotals } from '../../utils/totals';
import { formatMoney } from '../../utils/format';

export default function InvoiceTotals({ lines, tvaEnabled, tvaRate = 20, currency = 'MAD' }) {
  const t = computeTotals(lines, tvaEnabled, tvaRate);
  return (
    <div className="totals">
      {t.remise > 0 && (
        <>
          <div className="totals-row"><span>Sous-total brut</span><span>{formatMoney(t.brut, currency)}</span></div>
          <div className="totals-row discount"><span>Remises</span><span>−{formatMoney(t.remise, currency)}</span></div>
        </>
      )}
      <div className="totals-row"><span>Total HT</span><span>{formatMoney(t.ht, currency)}</span></div>
      <div className="totals-row">
        <span>{tvaEnabled ? `TVA (${tvaRate} %)` : 'TVA non applicable'}</span>
        <span>{formatMoney(t.tva, currency)}</span>
      </div>
      <div className="totals-row grand"><span>Total TTC</span><span>{formatMoney(t.ttc, currency)}</span></div>
    </div>
  );
}