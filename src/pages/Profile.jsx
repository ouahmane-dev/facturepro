import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { MODULES, ACTIONS, ROLE_META, AUDIT_META } from '../auth/roles';
import { RoleBadge } from '../components/auth/Guards';
import DemoNotice from '../components/auth/DemoNotice';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import { DEMO_MODE, DEMO_PASSWORD } from '../constants';
import { DEMO_LOCK_TITLE } from '../auth/demoGuard';
import { initials, formatDate } from '../utils/format';
import '../styles/profile.css';

const TONE_COLOR = {
  success: 'var(--emerald)', danger: 'var(--red)', warning: 'var(--amber)',
  info: 'var(--blue)', neutral: 'var(--slate)',
};

const strength = (pw) => {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
};
const STRENGTH_LABEL = ['Très faible', 'Faible', 'Correct', 'Bon', 'Excellent'];

const fmtDT = (iso) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const relTime = (iso) => {
  if (!iso) return 'Jamais';
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 31) return `il y a ${d} j`;
  return formatDate(iso.slice(0, 10));
};

const fmtRemaining = (ms) => {
  if (ms <= 0) return 'Expirée';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${mm} min`;
  return `${mm} min`;
};

function useCountUp(target, duration = 800) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVal(target);
      return undefined;
    }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      setVal(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

function Stat({ icon, value, label, hint, suffix = '' }) {
  const n = useCountUp(value);
  return (
    <div className="profile-stat">
      <span className="profile-stat-icon"><Icon name={icon} size={16} /></span>
      <span className="profile-stat-value">{n}{suffix}</span>
      <span className="profile-stat-label">{label}</span>
      <span className="profile-stat-hint">{hint}</span>
    </div>
  );
}

export default function Profile() {
  const { currentUser, session, rolePerms, audit, updateProfile, changePassword, logout } = useAuth();
  const { notify } = useApp();
  const locked = DEMO_MODE;
  const meta = ROLE_META[currentUser.role];

  const [form, setForm] = useState({ name: currentUser.name, title: currentUser.title || '', phone: currentUser.phone || '' });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [permFilter, setPermFilter] = useState('all');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const dirty = !locked && (form.name !== currentUser.name || form.title !== (currentUser.title || '') || form.phone !== (currentUser.phone || ''));
  const score = strength(pw.next);

  const permsByModule = useMemo(() => (
    currentUser.role === 'superadmin'
      ? MODULES.map((m) => ({ ...m, granted: m.actions }))
      : MODULES.map((m) => ({ ...m, granted: rolePerms[currentUser.role]?.[m.id] || [] })).filter((m) => m.granted.length)
  ), [currentUser.role, rolePerms]);

  const filteredModules = permsByModule.filter((m) => (
    permFilter === 'all' ? true
      : permFilter === 'read' ? m.granted.includes('view')
        : m.granted.some((a) => a !== 'view')
  ));

  const permsCount = permsByModule.reduce((s, m) => s + m.granted.length, 0);
  const seniorityDays = Math.max(0, Math.floor((Date.now() - new Date(currentUser.createdAt).getTime()) / 86400000));
  const myAudit = useMemo(() => audit.filter((a) => a.userId === currentUser.id).slice(0, 8), [audit, currentUser.id]);

  const sessionTotal = session ? session.expiresAt - session.loginAt : 0;
  const sessionPct = session ? Math.min(100, Math.max(0, ((now - session.loginAt) / sessionTotal) * 100)) : 0;
  const sessionLeft = session ? session.expiresAt - now : 0;

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`${label} copié dans le presse-papiers.`);
    } catch {
      notify('Copie impossible dans ce navigateur.', { tone: 'danger' });
    }
  };

  const submitPw = () => {
    setPwError('');
    if (pw.next !== pw.confirm) { setPwError('La confirmation ne correspond pas.'); return; }
    const res = changePassword(pw.current, pw.next);
    if (!res.ok) { setPwError(res.error); return; }
    setPw({ current: '', next: '', confirm: '' });
  };

  const lockBadge = locked ? <Badge tone="warning" dot={false}><Icon name="lock" size={12} />Lecture seule</Badge> : null;

  return (
    <div className="profile-page">
      <DemoNotice>
        Profils de démonstration partagés : vos informations et votre mot de passe sont en lecture seule.
        Sessions, accès et activité restent pleinement consultables.
      </DemoNotice>

      <section className="profile-hero-band" style={{ '--role': meta.color }}>
        <div className="profile-hero-aurora a1" />
        <div className="profile-hero-aurora a2" />
        <span className="profile-hero-watermark"><Icon name={meta.icon} size={190} /></span>

        <div className="profile-hero-top">
          <span className="avatar profile-avatar-xl">{initials(currentUser.name)}</span>
          <div className="profile-identity">
            <h2>{currentUser.name}</h2>
            <p>{currentUser.title || '—'}</p>
            <div className="profile-identity-badges">
              <RoleBadge role={currentUser.role} />
              <Badge tone={currentUser.status === 'actif' ? 'success' : 'danger'}>
                {currentUser.status === 'actif' ? 'Compte actif' : 'Compte suspendu'}
              </Badge>
            </div>
          </div>
          <div className="profile-hero-actions">
            <Button variant="secondary" size="sm" icon="copy" onClick={() => copy(currentUser.email, 'Email')}>Copier l’email</Button>
          </div>
        </div>

        <div className="profile-hero-meta">
          <span><Icon name="mail" size={14} />{currentUser.email}</span>
          {currentUser.phone && <span><Icon name="user" size={14} />{currentUser.phone}</span>}
          <span><Icon name="calendar" size={14} />Membre depuis le {formatDate(currentUser.createdAt.slice(0, 10))}</span>
          <span><Icon name="clock" size={14} />Dernière connexion {relTime(currentUser.lastLogin)}</span>
        </div>

        <div className="profile-stats">
          <Stat icon="box" value={permsByModule.length} label="Modules accessibles" hint={`sur ${MODULES.length} modules`} />
          <Stat icon="key" value={permsCount} label="Permissions actives" hint="actions autorisées" />
          <Stat icon="calendar" value={seniorityDays} label="Ancienneté" hint="jours dans l’équipe" suffix=" j" />
          <Stat icon="shield" value={session?.remember ? 30 : 12} label="Durée de session" hint={session?.remember ? 'persistante (jours)' : 'courte (heures)'} suffix={session?.remember ? ' j' : ' h'} />
        </div>
      </section>

      <div className="profile-columns">
        <div className="profile-col-main">
          <Card
            title={`Mes accès (${filteredModules.length}/${permsByModule.length} modules)`}
            action={
              <div className="actions-row">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'read', label: 'Consultation' },
                  { id: 'write', label: 'Gestion' },
                ].map((f) => (
                  <button key={f.id} type="button" className={`chip ${permFilter === f.id ? 'active' : ''}`}
                    onClick={() => setPermFilter(f.id)}>{f.label}</button>
                ))}
              </div>
            }>
            <p className="profile-role-desc">{meta.description}</p>
            <div className="perm-grid">
              {filteredModules.map((m) => (
                <div key={m.id} className="perm-tile">
                  <span className="perm-tile-icon"><Icon name={m.icon} size={17} /></span>
                  <div className="perm-tile-body">
                    <strong>{m.label}</strong>
                    <div className="perm-tile-actions">
                      {m.granted.map((a) => (
                        <span key={a} className={`perm-chip ${a === 'view' ? 'on' : 'act'}`}>{ACTIONS[a]}</span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {filteredModules.length === 0 && (
              <div className="empty"><Icon name="lock" size={26} /><p>Aucun module ne correspond à ce filtre.</p></div>
            )}
          </Card>

          <Card title="Mon activité récente" action={<Badge tone="neutral" dot={false}>{myAudit.length} événement{myAudit.length > 1 ? 's' : ''}</Badge>}>
            {myAudit.length === 0 ? (
              <div className="empty"><Icon name="history" size={26} /><p>Aucune activité enregistrée pour ce compte.</p></div>
            ) : (
              <ul className="profile-timeline">
                {myAudit.map((a) => {
                  const m = AUDIT_META[a.action] || { label: a.action, tone: 'neutral', icon: 'activity' };
                  return (
                    <li key={a.id}>
                      <span className="tl-dot" style={{ '--tone': TONE_COLOR[m.tone] || TONE_COLOR.neutral }}>
                        <Icon name={m.icon} size={13} />
                      </span>
                      <div className="tl-body">
                        <strong>{m.label}</strong>
                        <small>{a.detail}</small>
                      </div>
                      <time className="tl-time mono" title={fmtDT(a.at)}>{relTime(a.at)}</time>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <aside className="profile-col-side">
          <Card title="Informations personnelles" action={lockBadge}>
            <div className="stack-md">
              <Input label="Nom complet" value={form.name} readOnly={locked} title={locked ? DEMO_LOCK_TITLE : undefined}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              <Input label="Fonction" value={form.title} readOnly={locked} title={locked ? DEMO_LOCK_TITLE : undefined}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              <Input label="Téléphone" value={form.phone} readOnly={locked} title={locked ? DEMO_LOCK_TITLE : undefined}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              <Input label="Email (identifiant — non modifiable)" value={currentUser.email} readOnly />
              {!locked && (
                <div className="actions-row">
                  <Button icon="save" disabled={!dirty || !form.name.trim()} onClick={() => updateProfile(form)}>Enregistrer</Button>
                  {dirty && <Button variant="ghost" onClick={() => setForm({ name: currentUser.name, title: currentUser.title || '', phone: currentUser.phone || '' })}>Annuler</Button>}
                </div>
              )}
            </div>
          </Card>

          <Card title="Sécurité" action={lockBadge}>
            {locked ? (
              <div className="stack-md">
                <DemoNotice compact>
                  Comptes partagés entre visiteurs : changer un mot de passe bloquerait les autres sessions.
                </DemoNotice>
                <Input label="Mot de passe de démonstration" value={DEMO_PASSWORD} readOnly />
                <Button variant="secondary" size="sm" icon="copy" onClick={() => copy(DEMO_PASSWORD, 'Mot de passe de démonstration')}>
                  Copier le mot de passe
                </Button>
                <p className="muted profile-note">
                  En instance privée (<code>DEMO_MODE = false</code>), chaque utilisateur modifie son mot de passe librement.
                </p>
              </div>
            ) : (
              <div className="stack-md">
                {pwError && <div className="login-error"><Icon name="alert" size={15} /><span>{pwError}</span></div>}
                <Input label="Mot de passe actuel" type="password" value={pw.current} autoComplete="current-password"
                  onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} />
                <Input label="Nouveau mot de passe" type="password" value={pw.next} autoComplete="new-password"
                  onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} />
                {pw.next && (
                  <div className="pw-meter">
                    <div className="pw-bars">{[0, 1, 2, 3].map((i) => <span key={i} className={i < score ? `on s${score}` : ''} />)}</div>
                    <small>{STRENGTH_LABEL[score]}</small>
                  </div>
                )}
                <Input label="Confirmer le nouveau mot de passe" type="password" value={pw.confirm} autoComplete="new-password"
                  error={pw.confirm && pw.confirm !== pw.next ? 'Ne correspond pas.' : undefined}
                  onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} />
                <Button icon="key" disabled={!pw.current || !pw.next || !pw.confirm} onClick={submitPw}>Modifier le mot de passe</Button>
              </div>
            )}
          </Card>

          <Card title="Session en cours">
            <ul className="meta-list">
              <li><span>Profil</span><strong>{meta.label}</strong></li>
              <li><span>Type</span><strong>{session?.remember ? 'Persistante (30 jours)' : 'Courte (12 heures)'}</strong></li>
              <li><span>Ouverte le</span><strong>{session ? fmtDT(new Date(session.loginAt).toISOString()) : '—'}</strong></li>
              <li><span>Expire le</span><strong>{session ? fmtDT(new Date(session.expiresAt).toISOString()) : '—'}</strong></li>
            </ul>
            {session && (
              <div className="session-live" style={{ '--role': meta.color }}>
                <div className="session-live-head">
                  <span><Icon name="clock" size={13} />Temps restant</span>
                  <strong>{fmtRemaining(sessionLeft)}</strong>
                </div>
                <div className="session-bar" role="progressbar" aria-valuenow={Math.round(sessionPct)} aria-valuemin="0" aria-valuemax="100">
                  <div className="session-fill" style={{ width: `${sessionPct}%` }} />
                </div>
                <small className="muted">{Math.round(sessionPct)} % de la session écoulée · mise à jour automatique</small>
              </div>
            )}
            <Button variant="danger" icon="logout" className="profile-logout" onClick={logout}>Se déconnecter</Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}