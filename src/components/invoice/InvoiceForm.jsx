import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Modal from '../ui/Modal';
import Card from '../ui/Card';
import ClientForm from '../client/ClientForm';
import InvoiceLines from './InvoiceLines';
import InvoiceTotals from './InvoiceTotals';
import InvoicePaper from './InvoicePaper';
import { DOC_TYPES, TERMS_OPTIONS } from '../../constants';
import { todayISO, addDaysISO, uid } from '../../utils/format';

export default function InvoiceForm({ initial, presetClientId, onSubmit, submitLabel = 'Enregistrer', editing = false }) {
  const { clients, settings, addClient, getClient } = useApp();
  const [form, setForm] = useState(() => initial ? { ...initial } : {
    type: 'facture',
    clientId: presetClientId || clients[0]?.id || '',
    date: todayISO(),
    dueDate: addDaysISO(todayISO(), settings.terms ?? 30),
    tvaEnabled: settings.tvaEnabled,
    tvaRate: settings.tvaRate,
    lines: [{ id: uid(), label: '', qty: 1, price: 0, remise: 0 }],
    notes: settings.notes,
  });
  const [clientModal, setClientModal] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.clientId) errs.clientId = 'Sélectionnez un client.';
    if (!form.date) errs.date = 'Date requise.';
    if (!form.lines.some((l) => l.label.trim() && +l.price > 0)) errs.lines = 'Ajoutez au moins une prestation avec un prix.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({
      ...form,
      lines: form.lines.map((l) => ({ ...l, qty: +l.qty || 0, price: +l.price || 0, remise: +l.remise || 0 })),
    });
  };

  const previewInvoice = { ...form, number: initial?.number, status: initial?.status || 'brouillon' };

  return (
    <form onSubmit={submit} className="editor-grid">
      <div className="editor-main">
        <Card title="Document">
          <div className="form-grid">
            <Select label="Type" value={form.type} disabled={editing} onChange={(e) => set('type', e.target.value)}>
              {Object.entries(DOC_TYPES).map(([v, d]) => <option key={v} value={v}>{d.label}</option>)}
            </Select>
            <Select label="Client" value={form.clientId} error={errors.clientId} onChange={(e) => set('clientId', e.target.value)}>
              <option value="">— Choisir —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Input label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => set('date', e.target.value)} />
            <Input label={form.type === 'devis' ? 'Valable jusqu’au' : 'Échéance'} type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
          </div>
          <div className="actions-row">
            <Button variant="ghost" size="sm" icon="plus" onClick={() => setClientModal(true)}>Nouveau client</Button>
            <div className="terms-chips">
              {TERMS_OPTIONS.map((t) => (
                <button key={t} type="button" className="chip" onClick={() => set('dueDate', addDaysISO(form.date, t))}>
                  {t === 0 ? 'Comptant' : `${t} j`}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Prestations" action={
          <label className="switch">
            <input type="checkbox" checked={form.tvaEnabled} onChange={(e) => set('tvaEnabled', e.target.checked)} />
            <span className="slider" />
            <span className="switch-label">TVA {form.tvaRate} %</span>
          </label>
        }>
          <InvoiceLines lines={form.lines} onChange={(lines) => set('lines', lines)} currency={settings.currency} />
          {errors.lines && <p className="field-error">{errors.lines}</p>}
          <div className="form-totals">
            <InvoiceTotals lines={form.lines} tvaEnabled={form.tvaEnabled} tvaRate={form.tvaRate} currency={settings.currency} />
          </div>
        </Card>

        <Card title="Conditions & notes">
          <Input as="textarea" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)}
            placeholder="Conditions de paiement, mentions légales…" />
        </Card>

        <div className="actions-row editor-actions">
          <Button type="submit" icon="save">{submitLabel}</Button>
          <Button variant="ghost" onClick={() => window.history.back()}>Annuler</Button>
        </div>
      </div>

      <aside className="preview-pane">
        <p className="preview-label">Aperçu en direct</p>
        <InvoicePaper invoice={previewInvoice} client={getClient(form.clientId)} settings={settings} preview />
      </aside>

      <Modal open={clientModal} onClose={() => setClientModal(false)} title="Nouveau client" width={640}>
        <ClientForm onCancel={() => setClientModal(false)}
          onSubmit={(data) => { const c = addClient(data); set('clientId', c.id); setClientModal(false); }} />
      </Modal>
    </form>
  );
}