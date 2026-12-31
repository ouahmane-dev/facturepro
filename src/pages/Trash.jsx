import { useState } from 'react';
import { useApp } from '../context/AppContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { formatDate } from '../utils/format';
import { DEMO_MODE } from '../constants';
import { DEMO_LOCK_TITLE } from '../auth/demoGuard';
import DemoNotice from '../components/auth/DemoNotice';

const fmtDateTime = (iso) => new Date(iso).toLocaleString('fr-FR', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function Trash() {
  const { trash, restoreTrash, purgeTrash } = useApp();
  const [confirm, setConfirm] = useState(null);

  const label = (entry) => entry.kind === 'invoice'
    ? `${entry.item.number} (${entry.item.type === 'devis' ? 'Devis' : 'Facture'})`
    : entry.item.name;

  return (
    <div className="stack-lg">
      <DemoNotice>
        Mode démonstration : la suppression définitive est désactivée. Les éléments supprimés restent
        dans la corbeille et peuvent être restaurés à tout moment.
      </DemoNotice>
      <div className="toolbar">
        <p className="muted toolbar-note">
          <Icon name="trash" size={15} /> Les éléments supprimés restent ici jusqu’à suppression définitive.
          Restaurez-les à tout moment.
        </p>
        <span className="spacer" />
        <Button variant="danger" icon="trash" disabled={!trash.length || DEMO_MODE} title={DEMO_MODE ? DEMO_LOCK_TITLE : undefined}
          onClick={() => setConfirm({ ids: null, title: 'Vider la corbeille ?', message: `${trash.length} élément${trash.length > 1 ? 's' : ''} seront supprimés définitivement. Cette action est irréversible.` })}>
          Vider la corbeille
        </Button>
      </div>

      <Card bodyClass="no-pad">
        <div className="trash-list">
          {trash.map((entry) => (
            <div key={entry.id} className="trash-row">
              <span className={`trash-icon ${entry.kind}`}>
                <Icon name={entry.kind === 'invoice' ? 'invoice' : 'clients'} size={17} />
              </span>
              <div className="trash-info">
                <strong>{label(entry)}</strong>
                <small className="muted">Supprimé le {fmtDateTime(entry.deletedAt)}</small>
              </div>
              <Badge tone={entry.kind === 'invoice' ? 'info' : 'neutral'} dot={false}>
                {entry.kind === 'invoice' ? 'Document' : 'Client'}
              </Badge>
              <span className="line-tools">
                <Button size="sm" variant="secondary" icon="restore" onClick={() => restoreTrash([entry.id])}>Restaurer</Button>
                <button type="button" className="icon-btn danger" disabled={DEMO_MODE} title={DEMO_MODE ? DEMO_LOCK_TITLE : 'Supprimer définitivement'}
                  onClick={() => setConfirm({ ids: [entry.id], title: 'Suppression définitive ?', message: `« ${label(entry)} » sera supprimé sans possibilité de restauration.` })}>
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </div>
          ))}
        </div>
        {trash.length === 0 && (
          <div className="empty">
            <Icon name="archive" size={30} />
            <p>La corbeille est vide.</p>
            <small className="muted">Les factures et clients supprimés apparaîtront ici.</small>
          </div>
        )}
      </Card>
      {trash.length > 0 && <p className="muted">{trash.length} élément{trash.length > 1 ? 's' : ''} · date de suppression : {formatDate(trash[0].deletedAt.slice(0, 10))} pour le plus récent.</p>}

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title={confirm?.title}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Annuler</Button>
            <Button variant="danger" icon="trash" onClick={() => { purgeTrash(confirm.ids); setConfirm(null); }}>
              Supprimer définitivement
            </Button>
          </>
        }>
        <p>{confirm?.message}</p>
      </Modal>
    </div>
  );
}