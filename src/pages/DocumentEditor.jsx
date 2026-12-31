import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import DocumentForm from '../components/invoice/DocumentForm';
import Button from '../components/ui/Button';
import { useDocType } from '../utils/documents';
import { todayISO, addDaysISO, uid } from '../utils/format';

export default function DocumentEditor() {
  const cfg = useDocType();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { invoices, templates, clients, suppliers, settings, addInvoice, updateInvoice, notify } = useApp();
  const editing = Boolean(id);
  const existing = editing ? invoices.find((i) => i.id === id) : null;

  if (editing && !existing) {
    return (
      <div className="empty">
        <p>Document introuvable.</p>
        <Button variant="secondary" icon="back" onClick={() => navigate(`/${cfg.route}`)}>Retour</Button>
      </div>
    );
  }

  const purchase = cfg.category === 'purchase';
  const parties = purchase ? suppliers : clients;
  const partnerKey = purchase ? 'supplierId' : 'clientId';

  let initial = existing ? { ...existing } : null;
  const state = location.state || {};
  if (!editing && !initial) {
    const tpl = state.templateId ? templates.find((t) => t.id === state.templateId) : null;
    const presetLines = tpl ? tpl.lines : state.lines;
    if (presetLines) {
      initial = {
        type: cfg.id,
        [partnerKey]: state.partnerId || state.clientId || state.supplierId || parties[0]?.id || '',
        date: todayISO(),
        dueDate: addDaysISO(todayISO(), settings.terms ?? 30),
        tvaEnabled: tpl?.tvaEnabled ?? settings.tvaEnabled,
        tvaRate: tpl?.tvaRate ?? settings.tvaRate,
        lines: presetLines.map((l) => ({ id: uid(), label: l.label, qty: l.qty ?? 1, price: l.price ?? 0, remise: l.remise ?? 0 })),
        notes: tpl?.notes ?? settings.notes,
        sourceDocId: null,
      };
    }
  }

  const onSubmit = (data) => {
    if (editing) {
      updateInvoice(id, data);
      notify('Document mis à jour.');
      navigate(`/${cfg.route}/${id}`);
    } else {
      const newId = addInvoice(data);
      navigate(`/${cfg.route}/${newId}`);
    }
  };

  return (
    <DocumentForm cfg={cfg} initial={initial} presetPartnerId={state.partnerId || state.clientId || state.supplierId}
      editing={editing} onSubmit={onSubmit}
      submitLabel={editing ? 'Enregistrer les modifications' : `Créer ${cfg.article === 'l’' ? 'l’' : cfg.article + ' '}${cfg.label.toLowerCase()}`} />
  );
}