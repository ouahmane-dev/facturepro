import { DOC_TYPES } from '../../constants';
import { docStatusMeta } from '../../utils/documents';
import { useApp } from '../../context/AppContext';
import Badge from '../ui/Badge';

export default function DocumentStatus({ doc, editable = false }) {
  const { changeStatus } = useApp();
  const cfg = DOC_TYPES[doc.type] || DOC_TYPES.facture;
  const meta = docStatusMeta(doc);

  if (!editable || !cfg.inlineStatus || doc.convertedToId) {
    return <Badge tone={meta.tone}>{meta.label}</Badge>;
  }

  return (
    <span className={`status-select tone-${meta.tone}`} onClick={(e) => e.stopPropagation()}>
      <span className="badge-dot" />
      <select value={doc.rawStatus} aria-label="Changer le statut"
        onChange={(e) => changeStatus(doc.id, e.target.value)}>
        {cfg.statusFlow.map((s) => <option key={s} value={s}>{cfg.statusMeta[s].label}</option>)}
      </select>
    </span>
  );
}