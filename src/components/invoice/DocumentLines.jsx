import { useRef, useState } from 'react';
import Icon from '../ui/Icons';
import Button from '../ui/Button';
import { useApp } from '../../context/AppContext';
import { uid, formatMoney } from '../../utils/format';
import { lineHT } from '../../utils/totals';

const emptyLine = () => ({ id: uid(), label: '', qty: 1, price: 0, remise: 0 });

export default function DocumentLines({ lines, onChange, currency, mode = 'sales' }) {
  const { catalog } = useApp();
  const dragIndex = useRef(null);
  const [overIndex, setOverIndex] = useState(null);
  const purchase = mode === 'purchase';
  const priceOf = (p) => (purchase ? p.purchasePrice : p.price);
  const listId = purchase ? 'catalog-purchase-presets' : 'catalog-presets';

  const patch = (id, key, value) => onChange(lines.map((l) => (l.id === id ? { ...l, [key]: value } : l)));

  const onLabel = (l, value) => {
    const match = catalog.find((c) => c.label === value);
    if (match && !+l.price) {
      onChange(lines.map((x) => (x.id === l.id ? { ...x, label: value, price: priceOf(match) } : x)));
    } else {
      patch(l.id, 'label', value);
    }
  };

  const remove = (id) => onChange(lines.filter((l) => l.id !== id));
  const move = (from, to) => {
    if (to < 0 || to >= lines.length || from === to) return;
    const next = [...lines];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const add = (item) => onChange([...lines, item
    ? { ...emptyLine(), label: item.label, price: priceOf(item) }
    : emptyLine()]);

  return (
    <div className="lines">
      <div className="lines-head">
        <span /><span>Désignation</span><span>Qté</span>
        <span>{purchase ? 'Prix d’achat' : 'Prix unit.'}</span>
        <span>Rem. %</span><span>Total HT</span><span />
      </div>
      {lines.map((l, i) => (
        <div key={l.id} className={`line-row ${overIndex === i ? 'drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOverIndex(i); }}
          onDragLeave={() => setOverIndex((v) => (v === i ? null : v))}
          onDrop={(e) => {
            e.preventDefault();
            if (dragIndex.current !== null) move(dragIndex.current, i);
            dragIndex.current = null;
            setOverIndex(null);
          }}>
          <button type="button" className="drag-handle" draggable title="Glisser pour réordonner"
            onDragStart={(e) => { dragIndex.current = i; e.dataTransfer.effectAllowed = 'move'; }}
            onDragEnd={() => { dragIndex.current = null; setOverIndex(null); }}>
            <Icon name="grip" size={15} />
          </button>
          <input className="input" value={l.label} placeholder="Article ou prestation…" list={listId}
            onChange={(e) => onLabel(l, e.target.value)} />
          <input className="input num" type="number" min="0" step="1" value={l.qty}
            onChange={(e) => patch(l.id, 'qty', e.target.value)} />
          <input className="input num" type="number" min="0" step="0.01" value={l.price}
            onChange={(e) => patch(l.id, 'price', e.target.value)} />
          <input className="input num" type="number" min="0" max="100" step="1" value={l.remise}
            onChange={(e) => patch(l.id, 'remise', e.target.value)} />
          <span className="line-total">{formatMoney(lineHT(l), currency)}</span>
          <span className="line-tools">
            <button type="button" className="icon-btn" title="Monter" disabled={i === 0} onClick={() => move(i, i - 1)}><Icon name="up" size={14} /></button>
            <button type="button" className="icon-btn" title="Descendre" disabled={i === lines.length - 1} onClick={() => move(i, i + 1)}><Icon name="down" size={14} /></button>
            <button type="button" className="icon-btn danger" title="Supprimer la ligne" disabled={lines.length === 1} onClick={() => remove(l.id)}><Icon name="trash" size={14} /></button>
          </span>
        </div>
      ))}
      <datalist id={listId}>
        {catalog.map((p) => <option key={p.id} value={p.label} />)}
      </datalist>
      <div className="lines-foot">
        <Button variant="secondary" size="sm" icon="plus" onClick={() => add()}>Ajouter une ligne</Button>
        <select className="input select catalog-insert" value="" aria-label="Insérer depuis le catalogue"
          onChange={(e) => { const item = catalog.find((c) => c.id === e.target.value); if (item) add(item); }}>
          <option value="" disabled>Insérer depuis le catalogue…</option>
          {catalog.map((c) => (
            <option key={c.id} value={c.id}>{c.label} — {formatMoney(priceOf(c), currency)}</option>
          ))}
        </select>
        <div className="preset-chips">
          {catalog.slice(0, 4).map((p) => (
            <button key={p.id} type="button" className="chip" onClick={() => add(p)}>
              {p.label.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}