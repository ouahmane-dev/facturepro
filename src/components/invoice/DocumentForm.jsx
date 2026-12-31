import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DOC_TYPES, TERMS_OPTIONS } from '../../constants';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Modal from '../ui/Modal';
import Card from '../ui/Card';
import ClientForm from '../client/ClientForm';
import SupplierForm from '../client/SupplierForm';
import DocumentLines from './DocumentLines';
import InvoiceTotals from './InvoiceTotals';
import DocumentPaper from './DocumentPaper';
import { todayISO, addDaysISO, uid } from '../../utils/format';

export default function DocumentForm({ cfg, initial, presetPartnerId, onSubmit, submitLabel, editing }) {
  const { clients, suppliers, settings, invoices, addClient, addSupplier, getClient, getSupplier } = useApp();
  const purchase = cfg.category === 'purchase';
  const parties = purchase ? suppliers : clients;
  const partnerKey = purchase ? 'supplierId' : 'clientId';
  const getParty = purchase ? getSupplier : getClient;

  const [form, setForm] = useState(() => initial ? { ...initial } : {
    type: cfg.id,
    [partnerKey]: presetPartnerId || parties[0]?.id || '',
    date: todayISO(),
    dueDate: addDaysISO(todayISO(), settings.terms ?? 30),
    tvaEnabled: settings.tvaEnabled,
    tvaRate: settings.tvaRate,
    lines: [{ id: uid(), label: '', qty: 1, price: 0, remise: 0 }],
    notes: settings.notes,
    sourceDocId: null,
  });
  const [partyModal, setPartyModal] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const partnerId = form[partnerKey];

  const refDocs = (cfg.refSources || [])
    .flatMap((t) => invoices.filter((i) => i.type === t))
    .filter((i) => i.id !== initial?.id);

  const onRef = (id) => {
    const src = invoices.find((i) => i.id === id);
    if (!src) { set('sourceDocId', null); return; }
    setForm((f) => ({
      ...f,
      sourceDocId: id,
      [partnerKey]: purchase ? (src.supplierId || f[partnerKey]) : (src.clientId || f[partnerKey]),
      lines: src.lines.map((l) => ({ ...l, id: uid() })),
    }));
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!partnerId) errs.partner = `Sélectionnez un ${cfg.partyLabel.toLowerCase()}.`;
    if (!form.date) errs.date = 'Date requise.';
    if (!form.lines.some((l) => l.label.trim() && +l.price > 0)) errs.lines = 'Ajoutez au moins une ligne avec un prix.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({
      ...form,
      type: cfg.id,
      lines: form.lines.map((l) => ({ ...l, qty: +l.qty || 0, price: +l.price || 0, remise: +l.remise || 0 })),
    });
  };

  const previewDoc = { ...form, number: initial?.number, status: initial?.status || cfg.defaultStatus };

  return (
    <form onSubmit={submit} className="editor-grid">
      <div className="editor-main">
        <Card title={cfg.label}>
          <div className="form-grid">
            <Select label={cfg.partyLabel} value={partnerId} error={errors.partner}
              onChange={(e) => set(partnerKey, e.target.value)}>
              <option value="">— Choisir —</option>
              {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Input label="Date" type="date" value={form.date} error={errors.date} onChange={(e) => set('date', e.target.value)} />
            <Input label={cfg.dueLabel} type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
            {refDocs.length > 0 && (
              <Select label="Document de référence (optionnel)" value={form.sourceDocId || ''} onChange={(e) => onRef(e.target.value)}>
                <option value="">— Aucun —</option>
                {refDocs.map((d) => (
                  <option key={d.id} value={d.id}>{d.number} · {DOC_TYPES[d.type]?.label}</option>
                ))}
              </Select>
            )}
          </div>
          <div className="actions-row">
            <Button variant="ghost" size="sm" icon="plus" onClick={() => setPartyModal(true)}>
              Nouveau {cfg.partyLabel.toLowerCase()}
            </Button>
            {!cfg.hidePrices && (
              <div className="terms-chips">
                {TERMS_OPTIONS.map((t) => (
                  <button key={t} type="button" className="chip" onClick={() => set('dueDate', addDaysISO(form.date, t))}>
                    {t === 0 ? 'Comptant' : `${t} j`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card title={purchase ? 'Articles commandés' : 'Lignes'} action={!cfg.hidePrices ? (
          <label className="switch">
            <input type="checkbox" checked={form.tvaEnabled} onChange={(e) => set('tvaEnabled', e.target.checked)} />
            <span className="slider" />
            <span className="switch-label">TVA {form.tvaRate} %</span>
          </label>
        ) : null}>
          <DocumentLines lines={form.lines} onChange={(lines) => set('lines', lines)}
            currency={settings.currency} mode={purchase ? 'purchase' : 'sales'} />
          {errors.lines && <p className="field-error">{errors.lines}</p>}
          {!cfg.hidePrices && (
            <div className="form-totals">
              <InvoiceTotals lines={form.lines} tvaEnabled={form.tvaEnabled} tvaRate={form.tvaRate} currency={settings.currency} />
            </div>
          )}
          {cfg.hidePrices && <p className="muted doc-form-hint">Les prix restent modifiables pour la valorisation, mais n’apparaissent pas sur le bon de livraison imprimé.</p>}
        </Card>

        <Card title="Conditions & notes">
          <Input as="textarea" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)}
            placeholder="Conditions, mentions…" />
        </Card>

        <div className="actions-row editor-actions">
          <Button type="submit" icon="save">{submitLabel}</Button>
          <Button variant="ghost" onClick={() => window.history.back()}>Annuler</Button>
        </div>
      </div>

      <aside className="preview-pane">
        <p className="preview-label">Aperçu en direct</p>
        <DocumentPaper doc={previewDoc} partner={getParty(partnerId)} settings={settings} preview />
      </aside>

      <Modal open={partyModal} onClose={() => setPartyModal(false)} title={`Nouveau ${cfg.partyLabel.toLowerCase()}`} width={640}>
        {purchase ? (
          <SupplierForm onCancel={() => setPartyModal(false)}
            onSubmit={(data) => { const p = addSupplier(data); set(partnerKey, p.id); setPartyModal(false); }} />
        ) : (
          <ClientForm onCancel={() => setPartyModal(false)}
            onSubmit={(data) => { const p = addClient(data); set(partnerKey, p.id); setPartyModal(false); }} />
        )}
      </Modal>
    </form>
  );
}