import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Table from '../components/ui/Table';
import { formatMoney } from '../utils/format';
import { downloadCSV } from '../utils/csv';

const MONTH_NAMES = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export default function TaxReport() {
  const { invoices, settings, resolveInvoice, notify } = useApp();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(String(currentYear));
  const [quarter, setQuarter] = useState('all');
  const [mode, setMode] = useState('debits');

  const resolved = useMemo(() => invoices.map(resolveInvoice), [invoices, resolveInvoice]);
  const years = useMemo(() => {
    const list = [...new Set(resolved.map((i) => i.date.slice(0, 4)))].sort().reverse();
    if (!list.includes(String(currentYear))) list.unshift(String(currentYear));
    return list;
  }, [resolved, currentYear]);

  const rows = useMemo(() => {
    const monthsIdx = quarter === 'all'
      ? [...Array(12).keys()]
      : [...Array(3).keys()].map((k) => (Number(quarter) - 1) * 3 + k);
    return monthsIdx.map((m) => {
      const list = resolved.filter((i) => {
        if (i.type !== 'facture') return false;
        if (mode === 'debits') {
          if (i.rawStatus === 'brouillon') return false;
          return i.date.slice(0, 4) === year && Number(i.date.slice(5, 7)) - 1 === m;
        }
        if (i.rawStatus !== 'payee' || !i.paidAt) return false;
        return i.paidAt.slice(0, 4) === year && Number(i.paidAt.slice(5, 7)) - 1 === m;
      });
      return {
        month: MONTH_NAMES[m],
        count: list.length,
        ht: list.reduce((s, i) => s + i.totals.ht, 0),
        tva: list.reduce((s, i) => s + i.totals.tva, 0),
        ttc: list.reduce((s, i) => s + i.totals.ttc, 0),
      };
    });
  }, [resolved, year, quarter, mode]);

  const totals = rows.reduce((t, r) => ({
    count: t.count + r.count, ht: t.ht + r.ht, tva: t.tva + r.tva, ttc: t.ttc + r.ttc,
  }), { count: 0, ht: 0, tva: 0, ttc: 0 });

  const scopeLabel = quarter === 'all' ? `Année ${year}` : `T${quarter} ${year}`;

  const exportCSV = () => {
    downloadCSV(`facturepro-tva-${scopeLabel.replace(/\s/g, '-')}.csv`, [
      ['Mois', 'Factures', 'Total HT', 'TVA collectée', 'Total TTC'],
      ...rows.map((r) => [r.month, r.count, r.ht.toFixed(2), r.tva.toFixed(2), r.ttc.toFixed(2)]),
      ['TOTAL', totals.count, totals.ht.toFixed(2), totals.tva.toFixed(2), totals.ttc.toFixed(2)],
    ]);
    notify(`Déclaration ${scopeLabel} exportée en CSV.`);
  };

  const columns = [
    { key: 'month', label: 'Mois' },
    { key: 'count', label: 'Factures', align: 'right' },
    { key: 'ht', label: 'Total HT', align: 'right' },
    { key: 'tva', label: 'TVA collectée', align: 'right' },
    { key: 'ttc', label: 'Total TTC', align: 'right' },
  ];

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <select className="input select sort-select" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Année">
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
        <select className="input select sort-select" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Régime de TVA">
          <option value="debits">TVA sur les débits (facturation)</option>
          <option value="encaissements">TVA sur les encaissements</option>
        </select>
        <span className="spacer" />
        <Button variant="secondary" icon="download" onClick={exportCSV}>Exporter la déclaration CSV</Button>
      </div>

      <div className="view-chips">
        {['1', '2', '3', '4', 'all'].map((q) => (
          <button key={q} type="button" className={`chip ${quarter === q ? 'active' : ''}`} onClick={() => setQuarter(q)}>
            {q === 'all' ? 'Année complète' : `T${q}`}
          </button>
        ))}
      </div>

      {!settings.tvaEnabled && (
        <div className="info-banner">
          <Icon name="alert" size={16} />
          <span>Vous êtes configuré en <strong>auto-entrepreneur</strong> : TVA non applicable (article 91 du CGI).
            Les montants de TVA ci-dessous seront donc à zéro.</span>
        </div>
      )}

      <div className="kpi-grid kpi-grid-3">
        <div className="card kpi kpi-emerald"><span className="kpi-icon"><Icon name="percent" size={20} /></span>
          <span className="kpi-value">{formatMoney(totals.tva, settings.currency)}</span>
          <span className="kpi-label">TVA collectée — {scopeLabel}</span>
          <span className="kpi-hint">{mode === 'debits' ? 'sur les débits' : 'sur les encaissements'}</span></div>
        <div className="card kpi kpi-blue"><span className="kpi-icon"><Icon name="sheet" size={20} /></span>
          <span className="kpi-value">{formatMoney(totals.ht, settings.currency)}</span>
          <span className="kpi-label">Chiffre d’affaires HT</span><span className="kpi-hint">{totals.count} facture{totals.count > 1 ? 's' : ''}</span></div>
        <div className="card kpi kpi-gold"><span className="kpi-icon"><Icon name="wallet" size={20} /></span>
          <span className="kpi-value">{formatMoney(totals.ttc, settings.currency)}</span>
          <span className="kpi-label">Total TTC</span>
          <span className="kpi-hint"><Badge tone={settings.tvaEnabled ? 'success' : 'neutral'} dot={false}>{settings.tvaEnabled ? `Régime normal ${settings.tvaRate} %` : 'Exonéré'}</Badge></span></div>
      </div>

      <Card title={`Détail mensuel — ${scopeLabel}`} bodyClass="no-pad">
        <Table columns={columns}>
          {rows.map((r) => (
            <tr key={r.month}>
              <td>{r.month}</td>
              <td className="num">{r.count}</td>
              <td className="num">{formatMoney(r.ht, settings.currency)}</td>
              <td className="num strong text-emerald">{formatMoney(r.tva, settings.currency)}</td>
              <td className="num">{formatMoney(r.ttc, settings.currency)}</td>
            </tr>
          ))}
          <tr className="total-row">
            <td><strong>TOTAL</strong></td>
            <td className="num strong">{totals.count}</td>
            <td className="num strong">{formatMoney(totals.ht, settings.currency)}</td>
            <td className="num strong text-emerald">{formatMoney(totals.tva, settings.currency)}</td>
            <td className="num strong">{formatMoney(totals.ttc, settings.currency)}</td>
          </tr>
        </Table>
      </Card>
      <p className="muted">Document d’aide à la déclaration — à valider avec votre comptable avant dépôt.</p>
    </div>
  );
}