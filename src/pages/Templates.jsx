import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import InvoiceLines from '../components/invoice/InvoiceLines';
import { DOC_TYPES } from '../constants';
import { formatMoney, uid } from '../utils/format';
import { computeTotals } from '../utils/totals';

const blank = (settings) => ({
  name: '', type: 'facture', tvaEnabled: settings.tvaEnabled, tvaRate: settings.tvaRate,
  lines: [{ id: uid(), label: '', qty: 1, price: 0, remise: 0 }], notes: settings.notes,
});

export default function Templates() {
  const { templates, settings, addTemplate, updateTemplate, duplicateTemplate, deleteTemplate } = useApp();
  const navigate = useNavigate();
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});

  const openCreate = () => { setForm(blank(settings)); setErrors({}); setModal({ mode: 'create' }); };
  const openEdit = (tpl) => {
    setForm({ ...tpl, lines: tpl.lines.map((l) => ({ ...l })) });
    setErrors({});
    setModal({ mode: 'edit', tpl });
  };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Nom requis.';
    if (!form.lines.some((l) => l.label.trim() && +l.price > 0)) errs.lines = 'Au moins une prestation avec un prix.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const data = {
      name: form.name.trim(), type: form.type, tvaEnabled: form.tvaEnabled, tvaRate: +form.tvaRate,
      lines: form.lines.map((l) => ({ ...l, qty: +l.qty || 0, price: +l.price || 0, remise: +l.remise || 0 })),
      notes: form.notes,
    };
    if (modal.mode === 'edit') updateTemplate(modal.tpl.id, data);
    else addTemplate(data);
    setModal(null);
  };

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <p className="muted toolbar-note">
          <Icon name="layers" size={15} /> Des documents types prêts à l’emploi : appliquez un modèle,
          ajustez le client et les dates, envoyez.
        </p>
        <span className="spacer" />
        <Button icon="plus" onClick={openCreate}>Nouveau modèle</Button>
      </div>

      <div className="template-grid">
        {templates.map((tpl) => {
          const t = computeTotals(tpl.lines, tpl.tvaEnabled, tpl.tvaRate);
          return (
            <Card key={tpl.id} className="template-card">
              <div className="template-head">
                <span className="template-icon"><Icon name="layers" size={18} /></span>
                <Badge tone={tpl.type === 'devis' ? 'warning' : 'info'} dot={false}>
                  {DOC_TYPES[tpl.type].label}
                </Badge>
              </div>
              <h3 className="template-name">{tpl.name}</h3>
              <ul className="template-lines">
                {tpl.lines.slice(0, 3).map((l) => (
                  <li key={l.id}><span>{l.label}</span><span className="mono">×{l.qty}</span></li>
                ))}
                {tpl.lines.length > 3 && <li className="muted">+ {tpl.lines.length - 3} autre{tpl.lines.length - 3 > 1 ? 's' : ''} ligne{tpl.lines.length - 3 > 1 ? 's' : ''}</li>}
              </ul>
              <div className="template-total">
                <span>Total TTC</span>
                <strong>{formatMoney(t.ttc, settings.currency)}</strong>
              </div>
              <div className="actions-row template-actions">
                <Button size="sm" icon="spark" onClick={() => navigate(`/${DOC_TYPES[tpl.type]?.route || 'factures'}/nouveau`, { state: { templateId: tpl.id } })}>Utiliser</Button>
                <button type="button" className="icon-btn" title="Modifier" onClick={() => openEdit(tpl)}><Icon name="edit" size={15} /></button>
                <button type="button" className="icon-btn" title="Dupliquer" onClick={() => duplicateTemplate(tpl.id)}><Icon name="copy" size={15} /></button>
                <button type="button" className="icon-btn danger" title="Supprimer" onClick={() => deleteTemplate(tpl.id)}><Icon name="trash" size={15} /></button>
              </div>
            </Card>
          );
        })}
      </div>

      {templates.length === 0 && (
        <div className="empty">
          <Icon name="layers" size={28} />
          <p>Aucun modèle. Créez-en un, ou enregistrez une facture existante comme modèle depuis sa page détail.</p>
          <Button icon="plus" onClick={openCreate}>Nouveau modèle</Button>
        </div>
      )}

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} width={860}
        title={modal?.mode === 'edit' ? 'Modifier le modèle' : 'Nouveau modèle'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(null)}>Annuler</Button>
            <Button icon="check" onClick={submit}>Enregistrer le modèle</Button>
          </>
        }>
        {form && (
          <div className="stack-md">
            <div className="form-grid">
              <Input label="Nom du modèle *" value={form.name} error={errors.name} autoFocus
                onChange={(e) => set('name', e.target.value)} placeholder="Maintenance mensuelle" />
              <Select label="Type de document" value={form.type} onChange={(e) => set('type', e.target.value)}>
                {Object.entries(DOC_TYPES).map(([v, d]) => <option key={v} value={v}>{d.label}</option>)}
              </Select>
            </div>
            <label className="switch">
              <input type="checkbox" checked={form.tvaEnabled} onChange={(e) => set('tvaEnabled', e.target.checked)} />
              <span className="slider" />
              <span className="switch-label">TVA {form.tvaRate} %</span>
            </label>
            <InvoiceLines lines={form.lines} onChange={(lines) => set('lines', lines)} currency={settings.currency} />
            {errors.lines && <p className="field-error">{errors.lines}</p>}
            <Input as="textarea" rows={2} label="Notes / conditions" value={form.notes}
              onChange={(e) => set('notes', e.target.value)} />
          </div>
        )}
      </Modal>
    </div>
  );
}