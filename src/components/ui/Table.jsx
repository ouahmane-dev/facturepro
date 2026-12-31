import Icon from './Icons';

export default function Table({ columns, sort, onSort, children }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={c.align ? { textAlign: c.align } : undefined}>
                {c.sortable ? (
                  <button type="button" className={`th-btn ${sort?.key === c.key ? 'sorted' : ''}`} onClick={() => onSort?.(c.key)}>
                    {c.label}
                    <Icon name={sort?.key === c.key && sort.dir === 'asc' ? 'up' : 'down'} size={13} />
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}