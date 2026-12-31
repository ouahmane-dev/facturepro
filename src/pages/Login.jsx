import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { ROLE_META, ROLE_ORDER } from '../auth/roles';
import { RoleBadge } from '../components/auth/Guards';
import Icon from '../components/ui/Icons';
import Button from '../components/ui/Button';
import { APP_NAME, DEMO_MODE, IS_API, DEMO_PASSWORD, API_URL } from '../constants';
import { initials } from '../utils/format';
import '../styles/auth.css';

const FLOAT_CARDS = [
  { icon: 'wallet', tone: 'emerald', label: 'CA encaissé · Déc.', value: '73 440 MAD', trend: '+18 %', spark: [4, 7, 5, 9, 8, 12, 11, 15] },
  { icon: 'alert', tone: 'red', label: 'Alertes stock', value: '4 réfs', trend: '1 rupture', spark: [9, 8, 8, 6, 7, 5, 4, 4] },
  { icon: 'refresh', tone: 'blue', label: 'Mouvements · 30 j', value: '128 unités', trend: '+32 %', spark: [3, 5, 4, 8, 6, 9, 12, 14] },
];

function Spark({ points, color }) {
  const max = Math.max(...points);
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" className="login-spark" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Login() {
  const { currentUser, login, users } = useAuth();
  const { settings } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);
  const [caps, setCaps] = useState(false);
  const [online, setOnline] = useState(null);
  const stageRef = useRef(null);

  useEffect(() => {
    if (!IS_API) return undefined;
    let alive = true;
    fetch(`${API_URL}/health`, { credentials: 'omit' })
      .then((r) => alive && setOnline(r.ok))
      .catch(() => alive && setOnline(false));
    return () => { alive = false; };
  }, []);

  if (currentUser) return <Navigate to={location.state?.from || '/'} replace />;

  const fail = (msg) => {
    setError(msg); setLoading(false); setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  const submit = async (e, creds) => {
    e?.preventDefault();
    if (loading) return;
    const c = creds || { email, password };
    if (!c.email.trim() || !c.password) { fail('Renseignez votre email et votre mot de passe.'); return; }
    setError(''); setLoading(true);
    const res = await login(c.email, c.password, remember);
    if (!res.ok) fail(res.error);
    else navigate(location.state?.from || '/', { replace: true });
  };

  const quick = (u) => { setEmail(u.email); setPassword(DEMO_PASSWORD); submit(null, { email: u.email, password: DEMO_PASSWORD }); };

  const onMove = (e) => {
    const el = stageRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };

  const demoUsers = ROLE_ORDER.map((r) => users.find((u) => u.role === r && u.status === 'actif')).filter(Boolean);

  return (
    <div className="login">
      <section className="login-brand" ref={stageRef} onMouseMove={onMove}>
        <div className="login-aurora a1" /><div className="login-aurora a2" /><div className="login-aurora a3" />
        <div className="login-brand-inner">
          <div className="login-logo">
            <span className="brand-mark">FP</span>
            <div><strong>{APP_NAME}</strong><small>Stock · Facturation · Pilotage</small></div>
            <span className={`login-mode-tag ${IS_API ? 'private' : 'public'}`}>
              <Icon name={IS_API ? 'shield' : 'eye'} size={13} />
              {IS_API ? 'Instance privée' : 'Démo publique'}
            </span>
          </div>
          <h1>Votre gestion,<br /><em>une seule plateforme.</em></h1>
          <p className="login-sub">Stocks, ventes, achats, factures, TVA et équipes — chaque profil voit exactement ce dont il a besoin, rien de plus.</p>

          <div className="login-floats">
            {FLOAT_CARDS.map((c, i) => (
              <div key={c.label} className={`login-float f${i + 1} tone-border-${c.tone}`}>
                <div className="login-float-head">
                  <span className={`kpi-icon kpi-icon-${c.tone}`}><Icon name={c.icon} size={16} /></span>
                  <span>{c.label}</span>
                </div>
                <strong>{c.value}</strong>
                <Spark points={c.spark} color={c.tone === 'emerald' ? '#34D399' : c.tone === 'red' ? '#F87171' : '#60A5FA'} />
                <small className={`login-trend t-${c.tone}`}>{c.trend}</small>
              </div>
            ))}
          </div>

          <ul className="login-features">
            <li><Icon name="shield" size={16} />4 profils, permissions granulaires par module</li>
            <li><Icon name="history" size={16} />Journal d’activité et traçabilité complète</li>
            <li>
              <Icon name={IS_API ? 'archive' : 'box'} size={16} />
              {IS_API
                ? 'PostgreSQL · transactions · stock jamais négatif'
                : '100 % local — aucune donnée envoyée sur un serveur'}
            </li>
          </ul>

          <div className="login-brand-foot">
            <span>{settings?.issuer?.name || 'MOUAHMANE'} · Marrakech</span>
            <span>{settings?.issuer?.website || 'mouahmane.com'}</span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className={`login-card ${shake ? 'shake' : ''}`}>
          <div className="login-card-head">
            <h2>Connexion</h2>
            <p>{IS_API ? 'Accédez à votre instance privée sécurisée.' : 'Accédez à votre espace selon votre profil.'}</p>
          </div>

          {IS_API && online === false && (
            <div className="login-error" role="alert">
              <Icon name="alert" size={16} />
              <span>API injoignable sur <code>{API_URL}</code>. Démarrez le serveur (<code>npm run dev</code>).</span>
            </div>
          )}
          {IS_API && online === true && (
            <div className="login-online"><span className="login-online-dot" />Serveur connecté · PostgreSQL</div>
          )}

          {error && <div className="login-error" role="alert"><Icon name="alert" size={16} /><span>{error}</span></div>}

          <form onSubmit={submit} className="login-form" noValidate>
            <label className="field">
              <span className="field-label">Adresse email</span>
              <div className="login-input">
                <Icon name="mail" size={16} />
                <input type="email" value={email} autoComplete="username" placeholder="vous@mouahmane.com"
                  onChange={(e) => setEmail(e.target.value)} />
              </div>
            </label>
            <label className="field">
              <span className="field-label">Mot de passe</span>
              <div className="login-input">
                <Icon name="lock" size={16} />
                <input type={showPw ? 'text' : 'password'} value={password} autoComplete="current-password" placeholder="••••••••"
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCaps(e.getModifierState && e.getModifierState('CapsLock'))} />
                <button type="button" className="icon-btn" onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Masquer' : 'Afficher'}><Icon name={showPw ? 'eyeOff' : 'eye'} size={16} /></button>
              </div>
              {caps && <span className="login-caps"><Icon name="alert" size={12} />Verr. Maj activée</span>}
            </label>
            <div className="login-row">
              <label className="login-remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>Rester connecté 30 jours</span>
              </label>
            </div>
            <Button type="submit" className={`login-submit ${loading ? 'loading' : ''}`} disabled={loading} icon={loading ? undefined : 'logout'}>
              {loading ? <><span className="login-spinner" />Connexion…</> : 'Se connecter'}
            </Button>
          </form>

          {DEMO_MODE && (
            <div className="login-demo">
              <div className="login-demo-head">
                <span className="chips-sep" /><span>Comptes de démonstration</span><span className="chips-sep" />
              </div>
              <div className="login-demo-grid">
                {demoUsers.map((u) => (
                  <button key={u.id} type="button" className="login-demo-card" style={{ '--role': ROLE_META[u.role].color }}
                    onClick={() => quick(u)} disabled={loading}>
                    <span className="avatar">{initials(u.name)}</span>
                    <span className="login-demo-info">
                      <strong>{u.name.split(' ')[0]}</strong>
                      <RoleBadge role={u.role} size="sm" />
                    </span>
                    <Icon name="right" size={14} className="login-demo-go" />
                  </button>
                ))}
              </div>
              <p className="login-demo-note">
                <Icon name="key" size={13} />Mot de passe commun : <code>{DEMO_PASSWORD}</code> · un clic connecte directement.
              </p>
            </div>
          )}

          <p className="login-foot">
            {IS_API
              ? 'Authentification sécurisée — cookie httpOnly, mots de passe bcrypt, permissions vérifiées côté serveur.'
              : 'Authentification locale de démonstration — sessions stockées dans ce navigateur uniquement.'}
          </p>
        </div>
      </section>
    </div>
  );
}