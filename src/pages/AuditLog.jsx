import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AUDIT_META } from '../auth/roles';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import DataTable from '../components/ui/DataTable';
import { downloadCSV } from '../utils/csv';
import { initials, todayISO } from '../utils/format';
import '../styles/auth.css';
import { DEMO_MODE } from '../constants';
import { DEMO_LOCK_TITLE } from '../auth/demoGuard';

const fmtDT = (iso) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AuditLog() {
  const { audit, users, isSuper, clearAudit, notify } = useAuth();
  const [userId, setUserId] = useState('all');
  const [action, setAction] = useState('all');
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState(false);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return audit.filter((a) =>
      (userId === 'all' || a.userId === userId) &&
      (action === 'all' || a.action === action) &&
      (!needle || `${a.userName} ${a.detail}`.toLowerCase().includes(needle)));
  }, [audit, userId, action, q]);

  const exportCSV = () => {
    downloadCSV(`journal-activite-${todayISO()}.csv`, [
      ['Date', 'Utilisateur', 'Action', 'Détail'],
      ...rows.map((a) => [a.at, a.userName, AUDIT_META[a.action]?.label || a.action, a.detail]),
    ]);
    notify('Journal exporté en CSV.');
  };

  const columns = [
    { key: 'at', label: 'Date', render: (r) => <span className="mono">{fmtDT(r.at)}</span> },
    { key: 'userName', label: 'Utilisateur', render: (r) => (
      <span className="cell-client"><span className="avatar audit-avatar">{initials(r.userName)}</span><strong>{r.userName}</strong></span>
    ) },
    { key: 'action', label: 'Action', sortValue: (r) => AUDIT_META[r.action]?.label || r.action, render: (r) => {
      const m = AUDIT_META[r.action] || { label: r.action, tone: 'neutral', icon: 'activity' };
      return <Badge tone={m.tone}><Icon name={m.icon} size={12} />{m.label}</Badge>;
    } },
    { key: 'detail', label: 'Détail' },
  ];

  return (
    <div className="stack-lg">
      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Utilisateur, détail…" />
        </div>
        <select className="input select sort-select" value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Utilisateur">
          <option value="all">Tous les utilisateurs</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select className="input select sort-select" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
          <option value="all">Toutes les actions</option>
          {Object.entries(AUDIT_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
        </select>
        <span className="spacer" />
        <Button variant="secondary" icon="download" onClick={exportCSV}>Exporter CSV</Button>
         {isSuper && <Button variant="danger" icon="trash" disabled={!audit.length || DEMO_MODE} title={DEMO_MODE ? DEMO_LOCK_TITLE : undefined} onClick={() => setConfirm(true)}>Purger</Button>}
      </div>

      <Card title={`Journal d’activité (${rows.length} entrées · 250 max)`} bodyClass="no-pad">
        <DataTable rows={rows} columns={columns} initialSort={{ key: 'at', dir: 'desc' }} pageSize={12}
          empty="Aucune entrée ne correspond aux filtres." />
      </Card>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Purger le journal ?"
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Annuler</Button>
          <Button variant="danger" icon="trash" onClick={() => { clearAudit(); setConfirm(false); }}>Purger définitivement</Button></>}>
        <p>Toutes les entrées seront supprimées. Exportez le journal avant si vous souhaitez le conserver.</p>
      </Modal>
    </div>
  );
}