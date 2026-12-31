import { useState } from 'react';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function SupplierForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial || {
    name: '', contact: '', email: '', phone: '', city: '', address: '', ice: '', if: '', rc: '', terms: 30,
  });
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Nom requis.';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Email invalide.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({ ...form, terms: +form.terms || 30 });
  };

  return (
    <form onSubmit={submit} className="client-form">
      <div className="form-grid">
        <Input label="Nom / Société *" value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} placeholder="Atlas Tech Distribution" />
        <Input label="Contact" value={form.contact} onChange={(e) => set('contact', e.target.value)} />
        <Input label="Email" type="email" value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
        <Input label="Téléphone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        <Input label="Ville" value={form.city} onChange={(e) => set('city', e.target.value)} />
        <Input label="Adresse" value={form.address} onChange={(e) => set('address', e.target.value)} />
        <Input label="ICE" value={form.ice} onChange={(e) => set('ice', e.target.value)} />
        <Input label="IF" value={form.if} onChange={(e) => set('if', e.target.value)} />
        <Input label="RC" value={form.rc} onChange={(e) => set('rc', e.target.value)} />
        <Input label="Délai de paiement (jours)" type="number" min="0" value={form.terms} onChange={(e) => set('terms', e.target.value)} />
      </div>
      <div className="actions-row">
        <Button type="submit" icon="check">Enregistrer</Button>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Annuler</Button>}
      </div>
    </form>
  );
}