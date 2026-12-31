import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import useLocalStorage from '../hooks/useLocalStorage';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { BACKUPS_KEY } from '../constants';
import { downloadJSON, readJSONFile } from '../utils/storage';
import { uid, todayISO } from '../utils/format';
import { DEMO_MODE } from '../constants';
import { DEMO_LOCK_TITLE } from '../auth/demoGuard';
import DemoNotice from '../components/auth/DemoNotice';

const MAX_SNAPSHOTS = 12;
const fmtDateTime = (ts) => new Date(ts).toLocaleString('fr-FR', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function Backups() {
  const { clients, invoices, settings, catalog, templates, suppliers, warehouses, movements, trash, importData, notify } = useApp();
  const [backups, setBackups] = useLocalStorage(BACKUPS_KEY, []);
  const [label, setLabel] = useState('');
  const [confirm, setConfirm] = useState(null);
  const fileRef = useRef(null);

    const currentData = () => ({ clients, invoices, settings, catalog, templates, suppliers, warehouses, movements, trash });

  const createSnapshot = (name, silent = false) => {
    const snap = {
      id: uid(),
      label: name || `Snapshot du ${fmtDateTime(Date.now())}`,
      createdAt: Date.now(),
      data: currentData(),
    };
    const overflow = backups.length >= MAX_SNAPSHOTS;
    setBackups((prev) => [snap, ...prev].slice(0, MAX_SNAPSHOTS));
    if (overflow) notify(`Limite de ${MAX_SNAPSHOTS} snapshots : le plus ancien a été retiré.`, { tone: 'info' });
    if (!silent) notify(`Snapshot « ${snap.label} » créé.`);
    return snap;
  };

  const restore = (snap) => {
    createSnapshot(`Sécurité avant restauration — ${fmtDateTime(Date.now())}`, true);
    importData(snap.data);
    setConfirm(null);
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await readJSONFile(file);
      createSnapshot(`Sécurité avant import — ${fmtDateTime(Date.now())}`, true);
      importData(data);
    } catch {
      notify('Fichier JSON illisible.', { tone: 'danger' });
    }
  };

  return (
    <div className="stack-lg">
      <DemoNotice>
        Mode démonstration : snapshots et exports libres (données locales à votre navigateur).
        L’import et la restauration — qui remplaceraient massivement les données — sont verrouillés.
        Utilisez « Réinitialiser la démonstration » dans Paramètres pour repartir du jeu d’exemple.
      </DemoNotice>
      <Card title="Créer un snapshot">
        <p className="muted">Un snapshot fige l’intégralité de vos données (factures, clients, catalogue, modèles,
          paramètres, corbeille). Il reste stocké dans ce navigateur.</p>
        <div className="actions-row backup-create">
          <Input className="backup-label-input" label="Nom du snapshot (optionnel)" value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={`Snapshot du ${todayISO()}`}
            onKeyDown={(e) => { if (e.key === 'Enter') { createSnapshot(label.trim()); setLabel(''); } }} />
          <Button icon="archive" onClick={() => { createSnapshot(label.trim()); setLabel(''); }}>Créer le snapshot</Button>
        </div>
        <div className="actions-row">
          <Button variant="secondary" icon="download" onClick={() => {
            downloadJSON(`facturepro-export-${todayISO()}.json`, currentData());
            notify('Sauvegarde JSON téléchargée.');
          }}>Exporter en fichier JSON</Button>
          <Button variant="secondary" icon="upload" disabled={DEMO_MODE}  title={DEMO_MODE ? DEMO_LOCK_TITLE : undefined} onClick={() => fileRef.current?.click()}>Importer un fichier JSON</Button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={onImport} />
        </div>
      </Card>

      <Card title={`Snapshots (${backups.length}/${MAX_SNAPSHOTS})`} bodyClass="no-pad">
        <div className="backup-list">
          {backups.map((snap) => (
            <div key={snap.id} className="backup-row">
              <span className="backup-icon"><Icon name="archive" size={17} /></span>
              <div className="backup-info">
                <strong>{snap.label}</strong>
                <small className="muted">
                  {fmtDateTime(snap.createdAt)} · {snap.data.invoices?.length ?? 0} documents · {snap.data.clients?.length ?? 0} clients · {snap.data.catalog?.length ?? 0} prestations
                </small>
              </div>
              <span className="line-tools">
                <Button size="sm" variant="secondary" icon="restore" disabled={DEMO_MODE} title={DEMO_MODE ? DEMO_LOCK_TITLE : undefined} onClick={() => setConfirm(snap)}>Restaurer</Button>
                <button type="button" className="icon-btn" title="Télécharger ce snapshot"
                  onClick={() => downloadJSON(`facturepro-snapshot-${snap.id.slice(0, 8)}.json`, snap.data)}>
                  <Icon name="download" size={15} />
                </button>
                <button type="button" className="icon-btn danger" title="Supprimer ce snapshot"
                  onClick={() => {
                    setBackups((prev) => prev.filter((b) => b.id !== snap.id));
                    notify('Snapshot supprimé.', {
                      tone: 'info', actionLabel: 'Annuler',
                      onAction: () => setBackups((prev) => [snap, ...prev].slice(0, MAX_SNAPSHOTS)),
                    });
                  }}>
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </div>
          ))}
        </div>
        {backups.length === 0 && (
          <div className="empty">
            <Icon name="archive" size={30} />
            <p>Aucun snapshot pour l’instant.</p>
            <small className="muted">Créez-en un avant toute opération importante — un snapshot de sécurité est aussi
              créé automatiquement avant chaque restauration ou import.</small>
          </div>
        )}
      </Card>

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title="Restaurer ce snapshot ?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Annuler</Button>
            <Button icon="restore" onClick={() => restore(confirm)}>Restaurer</Button>
          </>
        }>
        <p>Les données actuelles seront remplacées par celles du snapshot
          <strong> « {confirm?.label} »</strong> ({confirm && fmtDateTime(confirm.createdAt)}).</p>
        <p className="muted">Un snapshot de sécurité de l’état actuel sera créé automatiquement avant la restauration.</p>
      </Modal>
    </div>
  );
        
}