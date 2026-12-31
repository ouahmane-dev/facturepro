import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import InvoiceForm from '../components/invoice/InvoiceForm';
import Button from '../components/ui/Button';
import { todayISO, addDaysISO, uid } from '../utils/format';

export default function NewInvoice() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { invoices, templates, clients, settings, addInvoice, updateInvoice, notify } = useApp();
  const editing = Boolean(id);
  const existing = editing ? invoices.find((i) => i.id === id) : null;

  if (editing && !existing) {
    return (
      <div className="empty">
        <p>Document introuvable.</p>
        <Button variant="secondary" icon="back" onClick={() => navigate('/factures')}>Retour aux factures</Button>
      </div>
    );
  }

  let initial = existing ? {
    type: existing.type, clientId: existing.clientId, date: existing.date, dueDate: existing.dueDate,
    tvaEnabled: existing.tvaEnabled, tvaRate: existing.tvaRate, lines: existing.lines,
    notes: existing.notes, number: existing.number, status: existing.status,
  } : null;

  const state = location.state || {};
  if (!editing && !initial) {
    const tpl = state.templateId ? templates.find((t) => t.id === state.templateId) : null;
    const presetLines = tpl ? tpl.lines : state.lines;
    if (presetLines) {
      initial = {
        type: tpl?.type || 'facture',
        clientId: state.clientId || clients[0]?.id || '',
        date: todayISO(),
        dueDate: addDaysISO(todayISO(), settings.terms ?? 30),
        tvaEnabled: tpl?.tvaEnabled ?? settings.tvaEnabled,
        tvaRate: tpl?.tvaRate ?? settings.tvaRate,
        lines: presetLines.map((l) => ({ id: uid(), label: l.label, qty: l.qty ?? 1, price: l.price ?? 0, remise: l.remise ?? 0 })),
        notes: tpl?.notes ?? settings.notes,
      };
    }
  }

  const onSubmit = (data) => {
    if (editing) {
      updateInvoice(id, data);
      notify('Document mis à jour.');
      navigate(`/factures/${id}`);
    } else {
      const newId = addInvoice(data);
      navigate(`/factures/${newId}`);
    }
  };

  return (
    <InvoiceForm initial={initial} presetClientId={state.clientId} editing={editing}
      onSubmit={onSubmit} submitLabel={editing ? 'Enregistrer les modifications' : 'Créer le document'} />
  );
}