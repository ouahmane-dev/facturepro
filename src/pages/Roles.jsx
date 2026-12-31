import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MODULES, ACTIONS, ROLE_META, ROLE_ORDER, buildDefaultPermissions } from '../auth/roles';
import { RoleBadge } from '../components/auth/Guards';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import '../styles/auth.css';
import { DEMO_MODE } from '../constants';
import DemoNotice from '../components/auth/DemoNotice';

export default function Roles() {
  const { rolePerms, users, isSuper, can, setRolePerm, applyRolePreset } = useAuth();
  const manage = can('roles.manage') && isSuper && !DEMO_MODE;
  const [active, setActive] = useState('admin');
  const meta = ROLE_META[active];
  const perms = active === 'superadmin' ? null : (rolePerms[active] || {});
  const members = users.filter((u) => u.role === active);
  const granted = active === 'superadmin'
    ? MODULES.reduce((s, m) => s + m.actions.length, 0)
    : Object.values(perms).reduce((s, l) => s + l.length, 0);
  const totalActions = MODULES.reduce((s, m) => s + m.actions.length, 0);

  return (
    <div className="stack-lg">
      {DEMO_MODE ? (
        <DemoNotice>
          Mode démonstration : la matrice de permissions est consultable mais verrouillée —
          aucun rôle ne peut être modifié, les préréglages sont désactivés.
        </DemoNotice>
      ) : !manage && (
        <div className="info-banner"><Icon name="lock" size={16} />
          <span>Consultation seule — seul un <strong>Super Admin</strong> peut modifier la matrice de permissions.</span>
        </div>
      )}

      <div className="roles-layout">
        <aside className="roles-list">
          {ROLE_ORDER.map((r) => {
            const m = ROLE_META[r];
            const count = users.filter((u) => u.role === r).length;
            return (
              <button key={r} type="button" className={`role-card ${active === r ? 'active' : ''}`} style={{ '--role': m.color }}
                onClick={() => setActive(r)}>
                <span className="role-card-icon"><Icon name={m.icon} size={19} /></span>
                <span className="role-card-body">
                  <strong>{m.label}</strong>
                  <small>{m.short}</small>
                </span>
                <span className="role-card-count">{count}</span>
              </button>
            );
          })}
          <div className="role-desc" style={{ '--role': meta.color }}>
            <RoleBadge role={active} />
            <p>{meta.description}</p>
            <p className="muted">{members.length} membre{members.length > 1 ? 's' : ''} · {granted}/{totalActions} permissions</p>
            {members.length > 0 && (
              <ul className="role-members">
                {members.map((u) => <li key={u.id}><Icon name="user" size={13} />{u.name}{u.status !== 'actif' && <Badge tone="danger" dot={false}>suspendu</Badge>}</li>)}
              </ul>
            )}
          </div>
        </aside>

        <Card className="roles-matrix-card"
          title={`Permissions — ${meta.label}`}
          action={manage && active !== 'superadmin' ? (
            <div className="actions-row">
              <Button size="sm" variant="secondary" icon="eye" onClick={() => applyRolePreset(active, 'read')}>Lecture seule</Button>
              <Button size="sm" variant="secondary" icon="check" onClick={() => applyRolePreset(active, 'full')}>Tout accorder</Button>
              <Button size="sm" variant="ghost" icon="refresh" onClick={() => applyRolePreset(active, 'reset')}>Réinitialiser</Button>
            </div>
          ) : <Badge tone={active === 'superadmin' ? 'warning' : 'neutral'} dot={false}><Icon name="lock" size={12} />{active === 'superadmin' ? 'Accès total — verrouillé' : 'Lecture seule'}</Badge>}>
          {active === 'superadmin' ? (
            <div className="roles-super">
              <span className="roles-super-icon"><Icon name="crown" size={30} /></span>
              <h3>Accès intégral, non modifiable</h3>
              <p>Le profil Super Admin dispose de toutes les permissions sur tous les modules, y compris la gestion des rôles, des comptes et les outils système. Ce niveau est garanti par la plateforme et ne peut pas être restreint.</p>
              <div className="roles-super-grid">
                {MODULES.map((m) => (
                  <span key={m.id} className="perm-chip on"><Icon name={m.icon} size={13} />{m.label}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="matrix-wrap">
              <table className="matrix">
                <thead>
                  <tr>
                    <th>Module</th>
                    {[...new Set(MODULES.flatMap((m) => m.actions))].map((a) => <th key={a}>{ACTIONS[a]}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {MODULES.map((m) => (
                    <tr key={m.id}>
                      <td><span className="matrix-mod"><Icon name={m.icon} size={15} />{m.label}</span></td>
                      {[...new Set(MODULES.flatMap((x) => x.actions))].map((a) => {
                        const supported = m.actions.includes(a);
                        const on = supported && (perms[m.id] || []).includes(a);
                        return (
                          <td key={a} className="matrix-cell">
                            {supported ? (
                              <label className={`perm-toggle ${on ? 'on' : ''} ${!manage ? 'disabled' : ''}`} style={{ '--role': meta.color }}>
                                <input type="checkbox" checked={on} disabled={!manage}
                                  onChange={(e) => setRolePerm(active, m.id, a, e.target.checked)}
                                  aria-label={`${m.label} — ${ACTIONS[a]}`} />
                                <span className="perm-box"><Icon name="check" size={12} /></span>
                              </label>
                            ) : <span className="matrix-na">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
      <p className="muted report-note">Les changements sont appliqués immédiatement aux sessions actives des membres du rôle et tracés dans le journal d’activité.</p>
    </div>
  );
}