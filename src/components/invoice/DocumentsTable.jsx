import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { DOC_TYPES } from '../../constants';
import Table from '../ui/Table';
import Icon from '../ui/Icons';
import Button from '../ui/Button';
import DocumentStatus from './DocumentStatus';
import { formatDate, formatMoney } from '../../utils/format';
import { kindChipClass, docAmount, docUnits } from '../../utils/documents';

export default function DocumentsTable({ docs, cfg, selected, onToggle, onToggleAll, sort, onSort }) {
  const navigate = useNavigate();
  const { settings, deleteInvoices, duplicateInvoice } = useApp();
  const allChecked = docs.length > 0 && docs.every((d) => selected.includes(d.id));
  const hidePrices = Boolean(cfg.hidePrices);
  const primaryTarget = cfg.convertsTo[0];

  const convert = (d) => {
    const nid = duplicateInvoice(d.id, primaryTarget);
    if (nid) navigate(`/${DOC_TYPES[primaryTarget].route}/${nid}`);
  };

  const columns = [
    { key: 'select', label: <input type="checkbox" checked={allChecked} onChange={onToggleAll} aria-label="Tout sélectionner" /> },
    { key: 'number', label: 'Numéro' },
    { key: 'partner', label: cfg.partyLabel },
    { key: 'date', label: 'Date', sortable: true },
    { key: 'dueDate', label: cfg.dueLabel, sortable: true },
    { key: 'amount', label: hidePrices ? 'Unités' : 'Montant', sortable: true, align: 'right' },
    { key: 'status', label: 'Statut' },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <Table columns={columns} sort={sort} onSort={onSort}>
      {docs.map((d) => (
        <tr key={d.id} className={`row-click ${selected.includes(d.id) ? 'row-selected' : ''}`}
          onClick={() => navigate(`/${cfg.route}/${d.id}`)}>
          <td onClick={(e) => e.stopPropagation()}>
            <input type="checkbox" checked={selected.includes(d.id)} onChange={() => onToggle(d.id)} aria-label={`Sélectionner ${d.number}`} />
          </td>
          <td>
            <span className="cell-doc">
              <strong className="mono">{d.number}</strong>
              <span className={kindChipClass(d.type)}>{cfg.label}</span>
            </span>
          </td>
          <td><strong>{d.partner.name}</strong><small className="muted block">{d.partner.city}</small></td>
          <td>{formatDate(d.date)}</td>
          <td>{formatDate(d.dueDate)}</td>
          <td className="num strong">
            {hidePrices ? `${docUnits(d)} u` : (
              <span className={docAmount(d) < 0 ? 'text-red' : ''}>{formatMoney(docAmount(d), settings.currency)}</span>
            )}
          </td>
          <td><DocumentStatus doc={d} editable /></td>
          <td className="num" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="icon-btn" title="Voir" onClick={() => navigate(`/${cfg.route}/${d.id}`)}><Icon name="eye" size={15} /></button>
            <button type="button" className="icon-btn" title="Modifier" onClick={() => navigate(`/${cfg.route}/${d.id}/modifier`)}><Icon name="edit" size={15} /></button>
            {primaryTarget && !d.convertedToId && (
              <Button size="sm" variant="success" icon="spark" onClick={() => convert(d)}>{cfg.convertLabels[primaryTarget]}</Button>
            )}
            <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => deleteInvoices([d.id])}><Icon name="trash" size={15} /></button>
          </td>
        </tr>
      ))}
    </Table>
  );
}