import { useMemo, useState } from 'react';
import Table from './Table';
import Icon from './Icons';
import usePagination from '../../hooks/usePagination';

export default function DataTable({
  columns, rows, rowKey, initialSort = null, pageSize = 8,
  totals, empty = 'Aucune donnée sur ce périmètre.', onRowClick,
}) {
  const [sort, setSort] = useState(initialSort);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const val = col.sortValue || ((r) => r[sort.key]);
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = val(a); const vb = val(b);
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va ?? '').localeCompare(String(vb ?? ''), 'fr') * dir;
    });
  }, [rows, sort, columns]);

  const { page, setPage, pages, slice } = usePagination(sorted, Math.max(1, pageSize));
  const onSort = (key) => setSort((s) => ({ key, dir: s?.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
  const totalCells = totals ? totals(sorted) : null;
  const keyOf = rowKey || ((r, i) => r.id ?? i);

  return (
    <div className="datatable">
      <Table columns={columns.map((c) => ({ key: c.key, label: c.label, align: c.align, sortable: c.sortable !== false }))}
        sort={sort} onSort={onSort}>
        {slice.map((r, i) => (
          <tr key={keyOf(r, i)} className={onRowClick ? 'row-click' : ''} onClick={onRowClick ? () => onRowClick(r) : undefined}>
            {columns.map((c) => (
              <td key={c.key} className={`${c.align === 'right' ? 'num' : ''} ${c.strong ? 'strong' : ''}`}>
                {c.render ? c.render(r) : (r[c.key] ?? '—')}
              </td>
            ))}
          </tr>
        ))}
        {totalCells && (
          <tr className="total-row">
            {columns.map((c) => (
              <td key={c.key} className={`${c.align === 'right' ? 'num' : ''} strong`}>{totalCells[c.key] ?? ''}</td>
            ))}
          </tr>
        )}
      </Table>
      {rows.length === 0 && <div className="empty"><Icon name="chart" size={26} /><p>{empty}</p></div>}
      {pages > 1 && (
        <div className="list-footer datatable-foot">
          <span>{rows.length} ligne{rows.length > 1 ? 's' : ''}</span>
          <div className="pagination">
            <button type="button" className="page-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><Icon name="left" size={14} /></button>
            <span>Page {page} / {pages}</span>
            <button type="button" className="page-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><Icon name="right" size={14} /></button>
          </div>
        </div>
      )}
    </div>
  );
}