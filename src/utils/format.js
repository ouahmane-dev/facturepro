export const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const toISO = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const todayISO = () => toISO(new Date());

export const addDaysISO = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISO(d);
};

export const formatMoney = (n, currency = 'MAD') =>
  new Intl.NumberFormat('fr-MA', { style: 'currency', currency, maximumFractionDigits: 2 })
    .format(Number.isFinite(+n) ? +n : 0);

export const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const monthKey = (iso) => (iso || '').slice(0, 7);

export const monthLabel = (key) =>
  new Date(`${key}-01T00:00:00`).toLocaleDateString('fr-FR', { month: 'short' });

export const daysLate = (iso) => {
  if (!iso) return 0;
  const ms = new Date(`${todayISO()}T00:00:00`) - new Date(`${iso}T00:00:00`);
  return Math.max(0, Math.round(ms / 86400000));
};

export const isOverdue = (inv) =>
  inv.type === 'facture' && inv.status === 'envoyee' && inv.dueDate && daysLate(inv.dueDate) > 0;

export const effectiveStatus = (inv) => (isOverdue(inv) ? 'retard' : inv.status);

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';