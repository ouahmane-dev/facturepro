import { DOC_TYPES } from '../../constants';
import { docStatusMeta } from '../../utils/documents';
import { useApp } from '../../context/AppContext';
import Badge from '../ui/Badge';

export default function InvoiceStatus({ invoice, editable = false }) {
  const { changeStatus } = useApp();
  const cfg = DOC_TYPES[invoice.type] || DOC_TYPES.facture;
  const meta = docStatusMeta(invoice);

  if (!editable || !cfg.inlineStatus || invoice.convertedToId) {
    return <Badge tone={meta.tone}>{meta.label}</Badge>;
  }

  return (
    <span className={`status-select tone-${meta.tone}`} onClick={(e) => e.stopPropagation()}>
      <span className="badge-dot" />
      <select value={invoice.rawStatus} aria-label="Changer le statut"
        onChange={(e) => changeStatus(invoice.id, e.target.value)}>
        {cfg.statusFlow.map((s) => <option key={s} value={s}>{cfg.statusMeta[s].label}</option>)}
      </select>
    </span>
  );
}