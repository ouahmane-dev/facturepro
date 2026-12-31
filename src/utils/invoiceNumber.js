import { DOC_TYPES } from '../constants';

export function nextNumber(invoices, type, settings, dateISO) {
  const year = (dateISO || '').slice(0, 4) || String(new Date().getFullYear());
  const prefix = settings?.prefix?.[type] || DOC_TYPES[type]?.prefix || 'DOC';
  const re = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  (invoices || []).forEach((i) => {
    const m = (i.number || '').match(re);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`;
}