import { useLocation } from 'react-router-dom';
import { DOC_TYPES } from '../config/docTypes';

export function useDocType() {
  const { pathname } = useLocation();
  const seg = pathname.split('/').filter(Boolean)[0];
  return Object.values(DOC_TYPES).find((d) => d.route === seg) || DOC_TYPES.facture;
}

export const kindChipClass = (type) => `kind-chip kind-${type || 'facture'}`;

export function docStatusMeta(doc) {
  const cfg = DOC_TYPES[doc.type] || DOC_TYPES.facture;
  if (doc.convertedToId && cfg.statusMeta.converti) return cfg.statusMeta.converti;
  return cfg.statusMeta[doc.status] || cfg.statusMeta[cfg.defaultStatus] || { label: doc.status, tone: 'neutral' };
}

export const docAmount = (doc) => (doc.totals?.ttc || 0) * (DOC_TYPES[doc.type]?.sign || 1);
export const docUnits = (doc) => (doc.lines || []).reduce((s, l) => s + (+l.qty || 0), 0);