import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { DOC_TYPES } from '../constants';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Table from '../components/ui/Table';
import InvoiceStatus from '../components/invoice/InvoiceStatus';
import { formatDate, formatMoney, todayISO } from '../utils/format';
import { downloadCSV, downloadText, toCSV, fecAmount, fecDate } from '../utils/csv';

const signOf = (i) => (i.type === 'avoir' ? -1 : 1);

export default function AccountingExport() {
  const { invoices, clients, settings, resolveInvoice, notify } = useApp();
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(todayISO());
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [clientId, setClientId] = useState('all');

  const filtered = useMemo(() => {
    return invoices.map(resolveInvoice).filter((i) =>
      i.date >= from && i.date <= to &&
      (type === 'all' || i.type === type) &&
      (status === 'all' || i.status === status) &&
      (clientId === 'all' || i.clientId === clientId))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [invoices, from, to, type, status, clientId, resolveInvoice]);

  const totals = filtered.reduce((t, i) => {
    const s = signOf(i);
    return { ht: t.ht + i.totals.ht * s, tva: t.tva + i.totals.tva * s, ttc: t.ttc + i.totals.ttc * s };
  }, { ht: 0, tva: 0, ttc: 0 });

  const exportCSV = () => {
    downloadCSV(`facturepro-compta-${from}-${to}.csv`, [
      ['Date', 'Pièce', 'Type', 'Client / Fournisseur', 'ICE', 'Total HT', 'TVA', 'Total TTC', 'Statut', 'Payé le', 'Méthode'],
      ...filtered.map((i) => {
        const s = signOf(i);
        return [
          i.date, i.number, DOC_TYPES[i.type]?.label || i.type, i.partner?.name || i.client?.name || '', i.partner?.ice || i.client?.ice || '',
          (i.totals.ht * s).toFixed(2), (i.totals.tva * s).toFixed(2), (i.totals.ttc * s).toFixed(2),
          i.status, i.paidAt || '', i.paymentMethod || '',
        ];
      }),
    ]);
    notify(`${filtered.length} écriture${filtered.length > 1 ? 's' : ''} exportée${filtered.length > 1 ? 's' : ''} en CSV.`);
  };

  const exportFEC = () => {
    const pieces = filtered.filter((i) => (i.type === 'facture' || i.type === 'avoir') && i.rawStatus !== 'brouillon');
    if (!pieces.length) {
      notify('Aucune facture ou avoir émis sur la sélection.', { tone: 'danger' });
      return;
    }
    const header = ['JournalCode', 'JournalLib', 'EcritureNum', 'EcritureDate', 'CompteNum', 'CompteLib',
      'PieceRef', 'PieceDate', 'EcritureLib', 'Debit', 'Credit'];
    const rows = [header];
    pieces.forEach((i, idx) => {
      const s = signOf(i);
      const num = `E${String(idx + 1).padStart(5, '0')}`;
      const lib = `${i.number} — ${i.partner?.name || i.client?.name || ''}`;
      const journal = i.type === 'avoir' ? 'AV' : 'VTE';
      const journalLib = i.type === 'avoir' ? 'Avoirs' : 'Ventes';
      rows.push([journal, journalLib, num, fecDate(i.date), '411000', i.partner?.name || i.client?.name || '', i.number, fecDate(i.date), lib, fecAmount(i.totals.ttc * s), fecAmount(0)]);
      rows.push([journal, journalLib, num, fecDate(i.date), '706000', 'Prestations de services', i.number, fecDate(i.date), lib, fecAmount(0), fecAmount(i.totals.ht * s)]);
      if (i.totals.tva > 0) {
        rows.push([journal, journalLib, num, fecDate(i.date), '445710', 'TVA collectée', i.number, fecDate(i.date), lib, fecAmount(0), fecAmount(i.totals.tva * s)]);
      }
    });
    downloadText(`FEC-${settings.issuer.if || 'export'}-${from}-${to}.txt`, toCSV(rows, '\t'), 'text/plain;charset=utf-8', false);
    notify(`FEC simplifié généré : ${pieces.length} pièce${pieces.length > 1 ? 's' : ''}, ${rows.length - 1} lignes.`);
  };

  const columns = [
    { key: 'date', label: 'Date' },
    { key: 'number', label: 'Pièce' },
    { key: 'client', label: 'Tiers' },
    { key: 'ht', label: 'HT', align: 'right' },
    { key: 'tva', label: 'TVA', align: 'right' },
    { key: 'ttc', label: 'TTC', align: 'right' },
    { key: 'status', label: 'Statut' },
  ];

  return (
    <div className="stack-lg">
      <Card title="Périmètre de l’export">
        <div className="form-grid export-filters">
          <Input label="Du" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="Au" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">Tous les types</option>
            {Object.values(DOC_TYPES).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </Select>
          <Select label="Statut" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Tous les statuts</option>
            <option value="brouillon">Brouillon</option>
            <option value="envoyee">Envoyée</option>
            <option value="payee">Payée</option>
            <option value="retard">En retard</option>
          </Select>
          <Select label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="all">Tous les clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        <div className="actions-row">
          <Button icon="download" onClick={exportCSV} disabled={!filtered.length}>Exporter CSV (Excel)</Button>
          <Button variant="secondary" icon="sheet" onClick={exportFEC}>Exporter FEC simplifié</Button>
        </div>
      </Card>

      <div className="export-summary">
        <div><span>Écritures</span><strong>{filtered.length}</strong></div>
        <div><span>Total HT</span><strong>{formatMoney(totals.ht, settings.currency)}</strong></div>
        <div><span>TVA</span><strong>{formatMoney(totals.tva, settings.currency)}</strong></div>
        <div><span>Total TTC</span><strong className="text-emerald">{formatMoney(totals.ttc, settings.currency)}</strong></div>
      </div>

      <Card title="Aperçu des écritures" bodyClass="no-pad">
        <Table columns={columns}>
          {filtered.slice(0, 8).map((i) => {
            const s = signOf(i);
            return (
              <tr key={i.id}>
                <td>{formatDate(i.date)}</td>
                <td><strong className="mono">{i.number}</strong></td>
                <td>{i.partner?.name || i.client?.name}</td>
                <td className="num">{formatMoney(i.totals.ht * s, settings.currency)}</td>
                <td className="num">{formatMoney(i.totals.tva * s, settings.currency)}</td>
                <td className="num strong">{formatMoney(i.totals.ttc * s, settings.currency)}</td>
                <td><InvoiceStatus invoice={i} /></td>
              </tr>
            );
          })}
        </Table>
        {filtered.length > 8 && <p className="preview-more muted">… et {filtered.length - 8} autre{filtered.length - 8 > 1 ? 's' : ''} écriture{filtered.length - 8 > 1 ? 's' : ''} dans l’export.</p>}
        {filtered.length === 0 && (
          <div className="empty"><Icon name="sheet" size={28} /><p>Aucune écriture sur ce périmètre.</p></div>
        )}
      </Card>

      <div className="info-banner">
        <Icon name="alert" size={16} />
        <span>Le FEC simplifié utilise les comptes <strong>411000</strong> (clients), <strong>706000</strong> (prestations)
          et <strong>445710</strong> (TVA collectée). Les avoirs sont inclus en négatif. Faites-le valider par votre comptable.</span>
      </div>
    </div>
  );
}