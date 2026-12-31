import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Badge from '../components/ui/Badge';
import { CURRENCIES, TERMS_OPTIONS, DEMO_MODE } from '../constants';
import { downloadJSON, readJSONFile } from '../utils/storage';
import { todayISO } from '../utils/format';
import '../styles/settings.css';

function Lock({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icon">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export default function Settings() {
  const { settings, clients, invoices, catalog, templates, trash,
    updateSettings, importData, resetDemo, notify } = useApp();
  const locked = DEMO_MODE;
  const [draft, setDraft] = useState(settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => { setDraft(settings); }, [settings]);

  const set = (k, v) => { if (locked) return; setDraft((d) => ({ ...d, [k]: v })); };
  const setIssuer = (k, v) => { if (locked) return; setDraft((d) => ({ ...d, issuer: { ...d.issuer, [k]: v } })); };
  const dirty = !locked && JSON.stringify(draft) !== JSON.stringify(settings);
  const lockTitle = locked ? 'Verrouillé en mode démonstration' : undefined;

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || locked) return;
    try {
      const data = await readJSONFile(file);
      importData(data);
    } catch {
      notify('Fichier JSON illisible.', { tone: 'danger' });
    }
  };

  const exportAll = () => {
    downloadJSON(`facturepro-export-${todayISO()}.json`, { clients, invoices, settings, catalog, templates, trash });
    notify('Sauvegarde JSON téléchargée.');
  };

  const lockBadge = locked ? <Badge tone="warning" dot={false}><Lock size={12} /> Verrouillé</Badge> : null;

  return (
    <div className="stack-lg settings-grid">
      {locked && (
        <div className="demo-banner">
          <span className="demo-banner-icon"><Lock size={20} /></span>
          <div>
            <strong>Mode démonstration</strong>
            <p>Instance publique avec des données fictives : l’identité de l’émetteur et les règles de
              facturation sont en lecture seule. Tout le reste de l’application reste librement manipulable —
              créez, modifiez, supprimez, puis réinitialisez la démo à tout moment.</p>
          </div>
          <Badge tone="warning" dot={false}>Lecture seule</Badge>
        </div>
      )}

      <Card title="Identité de l’émetteur" action={lockBadge}>
        <div className="form-grid" title={lockTitle}>
          <Input label="Société" value={draft.issuer.name} readOnly={locked} onChange={(e) => setIssuer('name', e.target.value)} />
          <Input label="Responsable" value={draft.issuer.owner} readOnly={locked} onChange={(e) => setIssuer('owner', e.target.value)} />
          <Input label="Adresse" value={draft.issuer.address} readOnly={locked} onChange={(e) => setIssuer('address', e.target.value)} />
          <Input label="Site web" value={draft.issuer.website} readOnly={locked} onChange={(e) => setIssuer('website', e.target.value)} />
          <Input label="Email" value={draft.issuer.email} readOnly={locked} onChange={(e) => setIssuer('email', e.target.value)} />
          <Input label="Téléphone" value={draft.issuer.phone} readOnly={locked} onChange={(e) => setIssuer('phone', e.target.value)} />
          <Input label="ICE" value={draft.issuer.ice} readOnly={locked} onChange={(e) => setIssuer('ice', e.target.value)} />
          <Input label="IF" value={draft.issuer.if} readOnly={locked} onChange={(e) => setIssuer('if', e.target.value)} />
          <Input label="RC" value={draft.issuer.rc} readOnly={locked} onChange={(e) => setIssuer('rc', e.target.value)} />
        </div>
      </Card>

      <Card title="Règles de facturation" action={lockBadge}>
        <div className="form-grid" title={lockTitle}>
          <div className="field">
            <span className="field-label">TVA par défaut</span>
            <label className={`switch ${locked ? 'switch-locked' : ''}`}>
              <input type="checkbox" checked={draft.tvaEnabled} disabled={locked}
                onChange={(e) => set('tvaEnabled', e.target.checked)} />
              <span className="slider" />
              <span className="switch-label">{draft.tvaEnabled ? 'Assujetti à la TVA' : 'Auto-entrepreneur (exonéré)'}</span>
            </label>
          </div>
          <Input label="Taux de TVA (%)" type="number" min="0" max="100" value={draft.tvaRate} disabled={locked}
            onChange={(e) => set('tvaRate', +e.target.value)} />
          <Select label="Devise" value={draft.currency} disabled={locked} onChange={(e) => set('currency', e.target.value)}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select label="Échéance par défaut" value={draft.terms} disabled={locked} onChange={(e) => set('terms', +e.target.value)}>
            {TERMS_OPTIONS.map((t) => <option key={t} value={t}>{t === 0 ? 'Comptant' : `${t} jours`}</option>)}
          </Select>
          <Input label="Préfixe factures" value={draft.prefix.facture} readOnly={locked}
            onChange={(e) => set('prefix', { ...draft.prefix, facture: e.target.value.toUpperCase() })} />
          <Input label="Préfixe devis" value={draft.prefix.devis} readOnly={locked}
            onChange={(e) => set('prefix', { ...draft.prefix, devis: e.target.value.toUpperCase() })} />
        </div>
        <Input as="textarea" rows={3} label="Mentions par défaut" value={draft.notes} readOnly={locked}
          onChange={(e) => set('notes', e.target.value)} />
      </Card>

      {locked ? (
        <p className="locked-note">
          <Lock size={13} />
          Paramètres verrouillés en mode démonstration. Dans une instance privée, ils sont entièrement
          configurables via le drapeau <code>DEMO_MODE</code> (<code>src/constants/index.js</code>).
        </p>
      ) : (
        <div className="actions-row">
          <Button icon="save" disabled={!dirty} onClick={() => updateSettings(draft)}>Enregistrer les modifications</Button>
          {dirty && <Button variant="ghost" onClick={() => setDraft(settings)}>Annuler</Button>}
        </div>
      )}

      <Card title="Données">
        <p className="muted">{clients.length} clients · {invoices.length} documents · sauvegarde automatique dans ce navigateur.</p>
        <div className="actions-row">
          <Button variant="secondary" icon="download" onClick={exportAll}>Exporter (JSON)</Button>
          <Button variant="secondary" icon="upload" disabled={locked} title={lockTitle}
            onClick={() => fileRef.current?.click()}>Importer</Button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={onImport} />
        </div>
        {locked && <p className="muted import-hint"><Lock size={12} /> Import désactivé en mode démo pour préserver les paramètres verrouillés.</p>}
        <div className="danger-zone">
          <div>
            <strong>Réinitialiser la démonstration</strong>
            <p className="muted">Remplace toutes les données par le jeu d’exemple — recommandé après vos essais.</p>
          </div>
          <Button variant="danger" icon="refresh" onClick={() => setConfirmReset(true)}>Réinitialiser</Button>
        </div>
      </Card>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Réinitialiser les données ?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Annuler</Button>
            <Button variant="danger" icon="refresh" onClick={() => { resetDemo(); setConfirmReset(false); }}>Oui, réinitialiser</Button>
          </>
        }>
        <p>Toutes les factures, clients, catalogue, modèles et paramètres seront remplacés par les données
          de démonstration. Pensez à exporter une sauvegarde avant si nécessaire.</p>
      </Modal>
    </div>
  );
}