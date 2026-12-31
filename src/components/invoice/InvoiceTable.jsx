import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import Table from '../ui/Table';
import Icon from '../ui/Icons';
import InvoiceStatus from './InvoiceStatus';
import { formatDate, formatMoney, daysLate } from '../../utils/format';

export default function InvoiceTable({ invoices, selected, onToggle, onToggleAll, sort, onSort }) {
  const navigate = useNavigate();
  const { settings, deleteInvoices } = useApp();
  const allChecked = invoices.length > 0 && invoices.every((i) => selected.includes(i.id));

  const columns = [
    { key: 'select', label: <input type="checkbox" checked={allChecked} onChange={() => onToggleAll()} aria-label="Tout sélectionner" /> },
    { key: 'number', label: 'Numéro' },
    { key: 'client', label: 'Client' },
    { key: 'date', label: 'Date', sortable: true },
    { key: 'dueDate', label: 'Échéance', sortable: true },
    { key: 'amount', label: 'Total TTC', sortable: true, align: 'right' },
    { key: 'status', label: 'Statut' },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <Table columns={columns} sort={sort} onSort={onSort}>
      {invoices.map((inv) => (
        <tr key={inv.id} className={`row-click ${selected.includes(inv.id) ? 'row-selected' : ''}`}
          onClick={() => navigate(`/factures/${inv.id}`)}>
          <td onClick={(e) => e.stopPropagation()}>
            <input type="checkbox" checked={selected.includes(inv.id)} onChange={() => onToggle(inv.id)} aria-label={`Sélectionner ${inv.number}`} />
          </td>
          <td>
            <span className="cell-doc">
              <strong className="mono">{inv.number}</strong>
              {inv.type === 'devis' && <span className="tag-devis">Devis</span>}
            </span>
          </td>
          <td><strong>{inv.client.name}</strong><small className="muted block">{inv.client.city}</small></td>
          <td>{formatDate(inv.date)}</td>
          <td>{formatDate(inv.dueDate)}{inv.status === 'retard' && <small className="late">+{daysLate(inv.dueDate)} j</small>}</td>
          <td className="num strong">{formatMoney(inv.totals.ttc, settings.currency)}</td>
          <td><InvoiceStatus invoice={inv} editable /></td>
          <td className="num" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="icon-btn" title="Voir" onClick={() => navigate(`/factures/${inv.id}`)}><Icon name="eye" size={15} /></button>
            <button type="button" className="icon-btn" title="Modifier" onClick={() => navigate(`/factures/${inv.id}/modifier`)}><Icon name="edit" size={15} /></button>
            <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => deleteInvoices([inv.id])}><Icon name="trash" size={15} /></button>
          </td>
        </tr>
      ))}
    </Table>
  );
}