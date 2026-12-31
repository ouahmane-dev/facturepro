export const csvEscape = (v, delimiter = ';') => {
  const s = String(v ?? '');
  return s.includes(delimiter) || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
};

export const toCSV = (rows, delimiter = ';') =>
  rows.map((r) => r.map((c) => csvEscape(c, delimiter)).join(delimiter)).join('\r\n');

export function downloadText(filename, content, mime = 'text/csv;charset=utf-8', bom = true) {
  const blob = new Blob([bom ? '\uFEFF' + content : content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const downloadCSV = (filename, rows, delimiter = ';') =>
  downloadText(filename, toCSV(rows, delimiter), 'text/csv;charset=utf-8', true);

export const fecAmount = (n) => (+n || 0).toFixed(2).replace('.', ',');
export const fecDate = (iso) => (iso || '').replace(/-/g, '');