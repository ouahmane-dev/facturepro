import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import DataTable from '../components/ui/DataTable';
import '../styles/reports.css';
import { BarSeries, AreaLine, DonutChart, HBarList, ChartLegend, PALETTE, compactNumber } from '../components/charts/Charts';
import {
  monthKeysBetween, monthLabels, buildSales, buildPurchases, buildStock, buildMovements,
  REASON_LABELS, TYPE_META, STOCK_STATUS, ABC_TONES,
} from '../utils/reports';
import { downloadCSV } from '../utils/csv';
import { formatMoney, formatDate, todayISO, toISO } from '../utils/format';
import '../styles/reports.css';

const TABS = [
  { id: 'apercu', label: 'Vue d’ensemble', icon: 'chart' },
  { id: 'ventes', label: 'Ventes', icon: 'wallet' },
  { id: 'stock', label: 'Stock & ABC', icon: 'archive' },
  { id: 'achats', label: 'Achats & fournisseurs', icon: 'download' },
  { id: 'mouvements', label: 'Mouvements', icon: 'refresh' },
];

const startMonthsAgo = (n) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - (n - 1));
  return toISO(d);
};

export default function Reports() {
  const {
    invoices, clients, catalog, settings, resolveInvoice, notify,
    movements = [], suppliers = [], warehouses = [],
  } = useApp();
  const navigate = useNavigate();
  const currency = settings.currency;
  const Money = (v) => formatMoney(v, currency);

  const [tab, setTab] = useState('apercu');
  const [preset, setPreset] = useState(6);
  const [from, setFrom] = useState(startMonthsAgo(6));
  const [to, setTo] = useState(todayISO());
  const [category, setCategory] = useState('all');
  const [supplierId, setSupplierId] = useState('all');
  const [clientId, setClientId] = useState('all');
  const [warehouseId, setWarehouseId] = useState('all');
  const [ventesQ, setVentesQ] = useState('');
  const [stockQ, setStockQ] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [mvtType, setMvtType] = useState('all');
  const [mvtReason, setMvtReason] = useState('all');
  const [mvtQ, setMvtQ] = useState('');

  const applyPreset = (m) => { setPreset(m); setFrom(startMonthsAgo(m)); setTo(todayISO()); };
  const resetFilters = () => {
    applyPreset(6); setCategory('all'); setSupplierId('all'); setClientId('all'); setWarehouseId('all');
    setVentesQ(''); setStockQ(''); setAlertsOnly(false); setMvtType('all'); setMvtReason('all'); setMvtQ('');
  };

  const keys = useMemo(() => monthKeysBetween(from, to), [from, to]);
  const labels = useMemo(() => monthLabels(keys), [keys]);
  const resolved = useMemo(() => invoices.map(resolveInvoice), [invoices, resolveInvoice]);
  const categories = useMemo(() => [...new Set(catalog.map((p) => p.category))], [catalog]);

  const f = { from, to, category, supplierId, warehouseId, clientId };
  const sales = useMemo(() => buildSales(resolved, catalog, keys, f), [resolved, catalog, keys, from, to, category, supplierId, warehouseId, clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  const purchases = useMemo(() => buildPurchases(movements, catalog, suppliers, keys, f), [movements, catalog, suppliers, keys, from, to, category, supplierId, warehouseId]); // eslint-disable-line react-hooks/exhaustive-deps
  const stock = useMemo(() => buildStock(catalog, sales, keys.length, f), [catalog, sales, keys.length, category, supplierId, warehouseId]); // eslint-disable-line react-hooks/exhaustive-deps
  const mvts = useMemo(() => buildMovements(movements, catalog, suppliers, warehouses, keys,
    { ...f, type: mvtType, reason: mvtReason, q: mvtQ }),
    [movements, catalog, suppliers, warehouses, keys, from, to, category, supplierId, warehouseId, mvtType, mvtReason, mvtQ]); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = (v, t) => (t > 0 ? `${Math.round((v / t) * 100)} %` : '—');
  const noMovements = movements.length === 0;

  /* ---------- Exports CSV par onglet ---------- */
  const exportCSV = () => {
    const stamp = `${from}_${to}`;
    if (tab === 'apercu') {
      downloadCSV(`rapport-synthese-${stamp}.csv`, [
        ['Mois', 'Factures', 'CA HT', 'TVA', 'CA TTC', 'Dont encaissé', 'Achats HT', 'Marge estimée'],
        ...keys.map((k) => [k, sales.byMonth[k].count, sales.byMonth[k].ht.toFixed(2), sales.byMonth[k].tva.toFixed(2), sales.byMonth[k].ttc.toFixed(2), sales.byMonth[k].paid.toFixed(2), (purchases.byMonth[k] || 0).toFixed(2), sales.byMonth[k].margin.toFixed(2)]),
      ]);
    } else if (tab === 'ventes') {
      downloadCSV(`rapport-ventes-produits-${stamp}.csv`, [
        ['SKU', 'Produit', 'Catégorie', 'Qté vendue', 'CA HT', 'Marge estimée', 'Part du CA'],
        ...sales.byProduct.map((r) => [r.sku, r.label, r.category, r.qty, r.ht.toFixed(2), r.margin.toFixed(2), pct(r.ht, sales.totals.ht)]),
      ]);
    } else if (tab === 'stock') {
      downloadCSV(`rapport-stock-abc-${stamp}.csv`, [
        ['SKU', 'Produit', 'Catégorie', 'Stock', 'Seuil', 'Statut', 'Valeur achat', 'Valeur vente', 'Marge %', 'Vendus (période)', 'Couverture (mois)', 'Classe ABC'],
        ...stock.rows.map((r) => [r.sku, r.label, r.category, r.stock, r.minStock, STOCK_STATUS[r.status].label, r.costValue.toFixed(2), r.saleValue.toFixed(2), r.marginPct.toFixed(1), r.sold, r.coverage == null ? '' : r.coverage.toFixed(1), r.abc]),
      ]);
    } else if (tab === 'achats') {
      downloadCSV(`rapport-achats-fournisseurs-${stamp}.csv`, [
        ['Fournisseur', 'Ville', 'Réceptions', 'Unités', 'Montant HT', 'Réfs fournies', 'Part des achats'],
        ...purchases.bySupplier.map((r) => [r.name, r.city, r.count, r.units, r.amount.toFixed(2), r.refs, pct(r.amount, purchases.totals.amount)]),
      ]);
    } else {
      downloadCSV(`rapport-mouvements-${stamp}.csv`, [
        ['Numéro', 'Date', 'Type', 'SKU', 'Produit', 'Dépôt', 'Qté signée', 'Motif', 'Référence', 'Stock après'],
        ...mvts.rows.map((r) => [r.number, r.date, TYPE_META[r.type].label, r.sku, r.label, r.warehouseName, r.signed, REASON_LABELS[r.reason] || r.reason, r.ref || '', r.stockAfter]),
      ]);
    }
    notify('Rapport exporté en CSV.');
  };

  /* ---------- Colonnes ---------- */
  const monthlyRows = keys.map((k) => ({
    id: k, mois: monthLabels([k])[0], count: sales.byMonth[k].count,
    ht: sales.byMonth[k].ht, tva: sales.byMonth[k].tva, ttc: sales.byMonth[k].ttc,
    paid: sales.byMonth[k].paid, achats: purchases.byMonth[k] || 0, margin: sales.byMonth[k].margin,
  }));

  const productCols = [
    { key: 'sku', label: 'SKU', render: (r) => <span className="mono">{r.sku}</span> },
    { key: 'label', label: 'Produit', strong: true },
    { key: 'category', label: 'Catégorie' },
    { key: 'qty', label: 'Qté', align: 'right' },
    { key: 'ht', label: 'CA HT', align: 'right', strong: true, render: (r) => Money(r.ht) },
    { key: 'margin', label: 'Marge est.', align: 'right', render: (r) => <span className={r.margin >= 0 ? 'text-emerald' : 'text-red'}>{Money(r.margin)}</span> },
    { key: 'share', label: 'Part', align: 'right', sortValue: (r) => r.ht, render: (r) => pct(r.ht, sales.totals.ht) },
  ];
  const clientCols = [
    { key: 'name', label: 'Client', strong: true },
    { key: 'city', label: 'Ville' },
    { key: 'count', label: 'Factures', align: 'right' },
    { key: 'ttc', label: 'CA TTC', align: 'right', strong: true, render: (r) => Money(r.ttc) },
    { key: 'paid', label: 'Encaissé', align: 'right', render: (r) => <span className="text-emerald">{Money(r.paid)}</span> },
    { key: 'unpaid', label: 'Impayé', align: 'right', sortValue: (r) => r.ttc - r.paid, render: (r) => <span className={r.ttc - r.paid > 0 ? 'text-red' : ''}>{Money(r.ttc - r.paid)}</span> },
    { key: 'share', label: 'Part', align: 'right', sortValue: (r) => r.ttc, render: (r) => pct(r.ttc, sales.totals.ttc) },
  ];
  const stockCols = [
    { key: 'sku', label: 'SKU', render: (r) => <span className="mono">{r.sku}</span> },
    { key: 'label', label: 'Produit', strong: true, render: (r) => <span>{r.label}<small className="muted block">{r.category}</small></span> },
    { key: 'stock', label: 'Stock', align: 'right', render: (r) => `${r.stock} ${r.unit}` },
    { key: 'minStock', label: 'Seuil', align: 'right' },
    { key: 'status', label: 'Statut', sortValue: (r) => ({ rupture: 0, bas: 1, ok: 2 }[r.status]), render: (r) => <Badge tone={STOCK_STATUS[r.status].tone}>{STOCK_STATUS[r.status].label}</Badge> },
    { key: 'costValue', label: 'Valeur achat', align: 'right', strong: true, render: (r) => Money(r.costValue) },
    { key: 'marginPct', label: 'Marge %', align: 'right', render: (r) => `${r.marginPct.toFixed(1)} %` },
    { key: 'sold', label: 'Vendus', align: 'right' },
    { key: 'coverage', label: 'Couverture', align: 'right', sortValue: (r) => r.coverage ?? 9999, render: (r) => r.coverage == null ? '—' : r.coverage >= 99 ? '99+ mois' : `${r.coverage.toFixed(1)} mois` },
    { key: 'abc', label: 'ABC', render: (r) => <Badge tone={ABC_TONES[r.abc]} dot={false}>{r.abc}</Badge> },
  ];
  const supplierCols = [
    { key: 'name', label: 'Fournisseur', strong: true },
    { key: 'city', label: 'Ville' },
    { key: 'count', label: 'Réceptions', align: 'right' },
    { key: 'units', label: 'Unités', align: 'right' },
    { key: 'amount', label: 'Montant HT', align: 'right', strong: true, render: (r) => Money(r.amount) },
    { key: 'refs', label: 'Réfs', align: 'right' },
    { key: 'share', label: 'Part', align: 'right', sortValue: (r) => r.amount, render: (r) => pct(r.amount, purchases.totals.amount) },
  ];
  const receiptCols = [
    { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
    { key: 'ref', label: 'BL', render: (r) => <span className="mono">{r.ref}</span> },
    { key: 'supplier', label: 'Fournisseur', strong: true },
    { key: 'label', label: 'Produit' },
    { key: 'qty', label: 'Qté', align: 'right' },
    { key: 'unitCost', label: 'Coût unit.', align: 'right', render: (r) => Money(r.unitCost) },
    { key: 'amount', label: 'Total HT', align: 'right', strong: true, render: (r) => Money(r.amount) },
  ];
  const mvtCols = [
    { key: 'number', label: 'N°', render: (r) => <span className="mono">{r.number}</span> },
    { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
    { key: 'type', label: 'Type', render: (r) => <Badge tone={TYPE_META[r.type].tone}>{TYPE_META[r.type].label}</Badge> },
    { key: 'label', label: 'Produit', strong: true, render: (r) => <span>{r.label}<small className="muted block mono">{r.sku}</small></span> },
    { key: 'warehouseName', label: 'Dépôt' },
    { key: 'signed', label: 'Qté', align: 'right', strong: true, render: (r) => <span className={r.signed >= 0 ? 'qty-in' : 'qty-out'}>{r.signed > 0 ? `+${r.signed}` : r.signed}</span> },
    { key: 'reason', label: 'Motif', sortValue: (r) => REASON_LABELS[r.reason] || r.reason, render: (r) => REASON_LABELS[r.reason] || r.reason },
    { key: 'ref', label: 'Référence', render: (r) => <span className="mono">{r.ref || '—'}</span> },
    { key: 'stockAfter', label: 'Stock après', align: 'right' },
  ];

  const ventesRows = sales.byProduct.filter((r) => {
    const q = ventesQ.trim().toLowerCase();
    return !q || `${r.label} ${r.sku} ${r.category}`.toLowerCase().includes(q);
  });
  const stockRows = stock.rows.filter((r) => {
    const q = stockQ.trim().toLowerCase();
    return (!alertsOnly || r.status !== 'ok') && (!q || `${r.label} ${r.sku} ${r.category}`.toLowerCase().includes(q));
  });

  const kpis = [
    { label: 'CA facturé TTC', value: Money(sales.totals.ttc), icon: 'wallet', tone: 'emerald', hint: `${sales.totals.invoices} facture${sales.totals.invoices > 1 ? 's' : ''} · ${Money(sales.totals.paid)} encaissé` },
    { label: 'Marge brute estimée', value: Money(sales.totals.margin), icon: 'tag', tone: 'gold', hint: pct(sales.totals.margin, sales.totals.ht) + ' du CA HT' },
    { label: 'Valeur du stock (achat)', value: Money(stock.totals.costValue), icon: 'archive', tone: 'blue', hint: `${stock.totals.refs} réfs · ${stock.totals.units} unités` },
    { label: 'Alertes stock', value: stock.totals.alerts, icon: 'alert', tone: 'red', hint: `${stock.totals.ruptures} rupture${stock.totals.ruptures > 1 ? 's' : ''} · ${stock.totals.alerts - stock.totals.ruptures} sous seuil` },
  ];

  return (
    <div className="stack-lg">
      <Card title="Critères d’analyse" className="no-print" action={
        <Button variant="ghost" size="sm" icon="refresh" onClick={resetFilters}>Réinitialiser</Button>
      }>
        <div className="report-filters">
          <Input label="Du" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset(0); }} />
          <Input label="Au" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset(0); }} />
          <Select label="Catégorie" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Toutes catégories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select label="Fournisseur" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="all">Tous fournisseurs</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="all">Tous clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select label="Dépôt" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="all">Tous dépôts</option>
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </div>
        <div className="report-presets">
          {[3, 6, 12].map((m) => (
            <button key={m} type="button" className={`chip ${preset === m ? 'active' : ''}`} onClick={() => applyPreset(m)}>{m} mois</button>
          ))}
          <span className="muted report-note">{keys.length} mois analysés · du {formatDate(from)} au {formatDate(to)}</span>
          <span className="spacer" />
          <Button variant="secondary" size="sm" icon="download" onClick={exportCSV}>Exporter l’onglet (CSV)</Button>
        </div>
      </Card>

      <div className="report-tabs no-print" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`report-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={16} />{t.label}
          </button>
        ))}
      </div>

      {/* ================= APERÇU ================= */}
      {tab === 'apercu' && (
        <>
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
          <Card title="Synthèse mensuelle" bodyClass="no-pad">
            <DataTable pageSize={12} initialSort={{ key: 'id', dir: 'asc' }} rows={monthlyRows}
              columns={[
                { key: 'mois', label: 'Mois', strong: true, sortValue: (r) => r.id },
                { key: 'count', label: 'Factures', align: 'right' },
                { key: 'ht', label: 'CA HT', align: 'right', render: (r) => Money(r.ht) },
                { key: 'tva', label: 'TVA', align: 'right', render: (r) => Money(r.tva) },
                { key: 'ttc', label: 'CA TTC', align: 'right', strong: true, render: (r) => Money(r.ttc) },
                { key: 'paid', label: 'Dont encaissé', align: 'right', render: (r) => <span className="text-emerald">{Money(r.paid)}</span> },
                { key: 'achats', label: 'Achats HT', align: 'right', render: (r) => Money(r.achats) },
                { key: 'margin', label: 'Marge est.', align: 'right', render: (r) => Money(r.margin) },
              ]}
              totals={(rows) => ({
                mois: 'TOTAL', count: rows.reduce((s, r) => s + r.count, 0),
                ht: Money(rows.reduce((s, r) => s + r.ht, 0)), tva: Money(rows.reduce((s, r) => s + r.tva, 0)),
                ttc: Money(rows.reduce((s, r) => s + r.ttc, 0)), paid: Money(rows.reduce((s, r) => s + r.paid, 0)),
                achats: Money(rows.reduce((s, r) => s + r.achats, 0)), margin: Money(rows.reduce((s, r) => s + r.margin, 0)),
              })} />
          </Card>
          <Card title="Ventes vs achats — évolution mensuelle" action={
            <ChartLegend series={[{ label: 'CA facturé TTC', color: '#0E9F6E' }, { label: 'Achats HT (réceptions)', color: '#2563EB' }]} />
          }>
            <AreaLine labels={labels} formatValue={Money}
              series={[
                { label: 'CA facturé TTC', color: '#0E9F6E', values: keys.map((k) => sales.byMonth[k].ttc) },
                { label: 'Achats HT', color: '#2563EB', values: keys.map((k) => purchases.byMonth[k] || 0) },
              ]} />
          </Card>
        </>
      )}

      {/* ================= VENTES ================= */}
      {tab === 'ventes' && (
        <>
          <div className="grid-2-1">
            <Card title="Top produits par CA HT">
              <HBarList formatValue={Money}
                items={sales.byProduct.slice(0, 8).map((r) => ({ label: r.label, value: r.ht }))} />
            </Card>
            <Card title="CA HT par catégorie">
              <DonutChart formatValue={Money} centerValue={compactNumber(sales.totals.ht)} centerLabel="CA HT"
                data={sales.byCategory.map((d, i) => ({ ...d, color: PALETTE[i % PALETTE.length] }))} />
            </Card>
          </div>
          <Card title={`Performance produits (${ventesRows.length})`} action={
            <div className="search-box report-search">
              <Icon name="search" size={15} />
              <input value={ventesQ} onChange={(e) => setVentesQ(e.target.value)} placeholder="Produit, SKU, catégorie…" />
            </div>
          } bodyClass="no-pad">
            <DataTable rows={ventesRows} columns={productCols} initialSort={{ key: 'ht', dir: 'desc' }} pageSize={8}
              totals={(rows) => ({
                label: 'TOTAL', qty: rows.reduce((s, r) => s + r.qty, 0),
                ht: Money(rows.reduce((s, r) => s + r.ht, 0)), margin: Money(rows.reduce((s, r) => s + r.margin, 0)),
              })} />
          </Card>
          <Card title={`Performance clients (${sales.byClient.length})`} bodyClass="no-pad">
            <DataTable rows={sales.byClient} columns={clientCols} initialSort={{ key: 'ttc', dir: 'desc' }} pageSize={8}
              totals={(rows) => ({
                name: 'TOTAL', count: rows.reduce((s, r) => s + r.count, 0),
                ttc: Money(rows.reduce((s, r) => s + r.ttc, 0)), paid: Money(rows.reduce((s, r) => s + r.paid, 0)),
                unpaid: Money(rows.reduce((s, r) => s + r.ttc - r.paid, 0)),
              })} />
          </Card>
        </>
      )}

      {/* ================= STOCK ================= */}
      {tab === 'stock' && (
        <>
          <div className="kpi-grid">
            <div className="card kpi kpi-blue"><span className="kpi-icon"><Icon name="archive" size={20} /></span>
              <span className="kpi-value">{Money(stock.totals.costValue)}</span>
              <span className="kpi-label">Valeur stock (achat)</span><span className="kpi-hint">{stock.totals.units} unités</span></div>
            <div className="card kpi kpi-emerald"><span className="kpi-icon"><Icon name="wallet" size={20} /></span>
              <span className="kpi-value">{Money(stock.totals.saleValue)}</span>
              <span className="kpi-label">Valeur stock (vente)</span><span className="kpi-hint">potentiel de CA</span></div>
            <div className="card kpi kpi-gold"><span className="kpi-icon"><Icon name="tag" size={20} /></span>
              <span className="kpi-value">{Money(stock.totals.potentialMargin)}</span>
              <span className="kpi-label">Marge potentielle</span><span className="kpi-hint">si tout est vendu</span></div>
            <div className="card kpi kpi-red"><span className="kpi-icon"><Icon name="alert" size={20} /></span>
              <span className="kpi-value">{stock.totals.alerts}</span>
              <span className="kpi-label">Réfs en alerte</span><span className="kpi-hint">{stock.totals.ruptures} rupture(s)</span></div>
          </div>
          <div className="grid-2-1">
            <Card title="Valeur du stock par catégorie (prix d’achat)">
              <HBarList formatValue={Money} items={stock.byCategory} />
            </Card>
            <Card title={`Alertes (${stock.alerts.length})`}>
              <ul className="list-rows">
                {stock.alerts.slice(0, 6).map((r) => (
                  <li key={r.id} className="row-item static">
                    <div><strong>{r.label}</strong><small className="mono muted">{r.sku} · seuil {r.minStock}</small></div>
                    <div className="row-right">
                      <span className="mono">{r.stock} {r.unit}</span>
                      <Badge tone={STOCK_STATUS[r.status].tone}>{STOCK_STATUS[r.status].label}</Badge>
                    </div>
                  </li>
                ))}
                {stock.alerts.length === 0 && <p className="muted">Aucune alerte — tous les stocks sont au-dessus des seuils.</p>}
              </ul>
            </Card>
          </div>
          <Card title={`Inventaire & analyse ABC (${stockRows.length} réfs)`} action={
            <div className="actions-row">
              <button type="button" className={`chip ${alertsOnly ? 'active' : ''}`} onClick={() => setAlertsOnly((v) => !v)}>
                <Icon name="alert" size={13} /> Alertes seules
              </button>
              <div className="search-box report-search">
                <Icon name="search" size={15} />
                <input value={stockQ} onChange={(e) => setStockQ(e.target.value)} placeholder="Produit, SKU…" />
              </div>
            </div>
          } bodyClass="no-pad">
            <DataTable rows={stockRows} columns={stockCols} initialSort={{ key: 'costValue', dir: 'desc' }} pageSize={10}
              totals={(rows) => ({
                label: 'TOTAL', stock: rows.reduce((s, r) => s + r.stock, 0),
                costValue: Money(rows.reduce((s, r) => s + r.costValue, 0)), sold: rows.reduce((s, r) => s + r.sold, 0),
              })} />
          </Card>
          <p className="muted report-note">
            ABC : A = 80 % de la valeur consommée sur la période, B = 15 % suivants, C = reste.
            Couverture = stock actuel ÷ ventes mensuelles moyennes.
          </p>
        </>
      )}

      {/* ================= ACHATS ================= */}
      {tab === 'achats' && (
        <>
          {noMovements && (
            <div className="info-banner"><Icon name="alert" size={16} />
              <span>Aucun mouvement en mémoire — réinitialisez la démo (Paramètres → Données) pour charger le jeu de données stock.</span>
            </div>
          )}
          <div className="grid-2-1">
            <Card title="Achats HT par mois (réceptions fournisseurs)" action={
              <ChartLegend series={[{ label: 'Achats HT', color: '#2563EB' }]} />
            }>
              <BarSeries labels={labels} formatValue={Money}
                series={[{ label: 'Achats HT', color: '#2563EB', values: keys.map((k) => purchases.byMonth[k] || 0) }]} />
            </Card>
            <Card title="Top fournisseurs">
              <HBarList formatValue={Money} items={purchases.bySupplier.slice(0, 6).map((r) => ({ label: r.name, value: r.amount }))} />
            </Card>
          </div>
          <Card title={`Fournisseurs (${purchases.bySupplier.length})`} bodyClass="no-pad">
            <DataTable rows={purchases.bySupplier} columns={supplierCols} initialSort={{ key: 'amount', dir: 'desc' }} pageSize={8}
              totals={(rows) => ({
                name: 'TOTAL', count: rows.reduce((s, r) => s + r.count, 0), units: rows.reduce((s, r) => s + r.units, 0),
                amount: Money(rows.reduce((s, r) => s + r.amount, 0)),
              })} />
          </Card>
          <Card title={`Détail des réceptions (${purchases.receipts.length})`} bodyClass="no-pad">
            <DataTable rows={purchases.receipts} columns={receiptCols} initialSort={{ key: 'date', dir: 'desc' }} pageSize={8}
              totals={(rows) => ({
                label: 'TOTAL', qty: rows.reduce((s, r) => s + r.qty, 0), amount: Money(rows.reduce((s, r) => s + r.amount, 0)),
              })} />
          </Card>
        </>
      )}

      {/* ================= MOUVEMENTS ================= */}
      {tab === 'mouvements' && (
        <>
          {noMovements && (
            <div className="info-banner"><Icon name="alert" size={16} />
              <span>Aucun mouvement en mémoire — réinitialisez la démo (Paramètres → Données) pour charger le jeu de données stock.</span>
            </div>
          )}
          <Card title="Flux de stock — unités entrées vs sorties" action={
            <ChartLegend series={[{ label: 'Entrées', color: '#0E9F6E' }, { label: 'Sorties', color: '#D9A441' }]} />
          }>
            <BarSeries labels={labels} formatValue={(v) => `${v} u`}
              series={[
                { label: 'Entrées', color: '#0E9F6E', values: keys.map((k) => mvts.byMonth[k].in) },
                { label: 'Sorties', color: '#D9A441', values: keys.map((k) => mvts.byMonth[k].out) },
              ]} />
          </Card>
          <Card title={`Journal des mouvements (${mvts.rows.length})`} action={
            <div className="actions-row">
              <select className="input select sort-select" value={mvtType} onChange={(e) => setMvtType(e.target.value)} aria-label="Type">
                <option value="all">Tous types</option>
                {Object.entries(TYPE_META).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}
              </select>
              <select className="input select sort-select" value={mvtReason} onChange={(e) => setMvtReason(e.target.value)} aria-label="Motif">
                <option value="all">Tous motifs</option>
                {Object.entries(REASON_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div className="search-box report-search">
                <Icon name="search" size={15} />
                <input value={mvtQ} onChange={(e) => setMvtQ(e.target.value)} placeholder="N°, BL, facture, produit…" />
              </div>
            </div>
          } bodyClass="no-pad">
            <DataTable rows={mvts.rows} columns={mvtCols} initialSort={{ key: 'date', dir: 'desc' }} pageSize={10}
              onRowClick={(r) => r.ref && r.ref.startsWith('FAC-') && r.invoiceId ? navigate(`/factures/${r.invoiceId}`) : null}
              totals={(rows) => ({
                label: 'TOTAL', signed: `+${rows.filter((r) => r.signed > 0).reduce((s, r) => s + r.signed, 0)} / ${rows.filter((r) => r.signed < 0).reduce((s, r) => s + r.signed, 0)}`,
              })} />
          </Card>
        </>
      )}
    </div>
  );
}