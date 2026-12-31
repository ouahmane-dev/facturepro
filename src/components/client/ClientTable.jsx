import { useApp } from '../../context/AppContext';
import Table from '../ui/Table';
import Icon from '../ui/Icons';
import { initials, formatMoney } from '../../utils/format';
import { computeTotals } from '../../utils/totals';

export default function ClientTable({ clients, onOpen, onEdit, onDelete, sort, onSort }) {
  const { invoices, settings } = useApp();

  const stats = (id) => {
    const list = invoices.filter((i) => i.clientId === id && i.type === 'facture');
    const paid = list.filter((i) => i.status === 'payee')
      .reduce((s, i) => s + computeTotals(i.lines, i.tvaEnabled, i.tvaRate).ttc, 0);
    return { count: list.length, paid };
  };

  const columns = [
    { key: 'name', label: 'Client', sortable: true },
    { key: 'city', label: 'Ville', sortable: true },
    { key: 'email', label: 'Contact' },
    { key: 'ice', label: 'ICE' },
    { key: 'count', label: 'Factures', sortable: true, align: 'right' },
    { key: 'paid', label: 'CA payé', sortable: true, align: 'right' },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <Table columns={columns} sort={sort} onSort={onSort}>
      {clients.map((c) => {
        const s = stats(c.id);
        return (
          <tr key={c.id} onClick={() => onOpen(c)} className="row-click">
            <td>
              <span className="cell-client">
                <span className="avatar">{initials(c.name)}</span>
                <span><strong>{c.name}</strong><small className="muted block">{c.contact || '—'}</small></span>
              </span>
            </td>
            <td>{c.city || '—'}</td>
            <td><small className="stack"><span>{c.email || '—'}</span><span>{c.phone || ''}</span></small></td>
            <td className="mono">{c.ice || '—'}</td>
            <td className="num">{s.count}</td>
            <td className="num strong">{formatMoney(s.paid, settings.currency)}</td>
            <td className="num" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="icon-btn" title="Modifier" onClick={() => onEdit(c)}><Icon name="edit" size={15} /></button>
              <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => onDelete(c)}><Icon name="trash" size={15} /></button>
            </td>
          </tr>
        );
      })}
    </Table>
  );
}