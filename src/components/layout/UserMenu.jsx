import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../auth/Guards';
import Icon from '../ui/Icons';
import { initials, formatDate } from '../../utils/format';
import '../../styles/auth.css';

export default function UserMenu() {
  const { currentUser, logout, can, session } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!currentUser) return null;
  const go = (to) => { setOpen(false); navigate(to); };

  return (
    <div className="usermenu" ref={ref}>
      <button type="button" className={`usermenu-trigger ${open ? 'open' : ''}`} onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu" aria-expanded={open} title={currentUser.name}>
        <span className="avatar usermenu-avatar">{initials(currentUser.name)}</span>
        <Icon name="down" size={14} className="usermenu-caret" />
      </button>
      {open && (
        <div className="usermenu-pop" role="menu">
          <div className="usermenu-head">
            <span className="avatar avatar-lg">{initials(currentUser.name)}</span>
            <div>
              <strong>{currentUser.name}</strong>
              <small>{currentUser.email}</small>
              <RoleBadge role={currentUser.role} size="sm" />
            </div>
          </div>
          <div className="usermenu-items">
            <button type="button" role="menuitem" onClick={() => go('/profil')}><Icon name="user" size={16} />Mon profil</button>
            {can('users.view') && <button type="button" role="menuitem" onClick={() => go('/utilisateurs')}><Icon name="clients" size={16} />Utilisateurs</button>}
            {can('roles.view') && <button type="button" role="menuitem" onClick={() => go('/roles')}><Icon name="shield" size={16} />Rôles & permissions</button>}
            {can('audit.view') && <button type="button" role="menuitem" onClick={() => go('/journal')}><Icon name="history" size={16} />Journal d’activité</button>}
          </div>
          {session && (
            <p className="usermenu-session">
              <Icon name="clock" size={12} />
              Session {session.remember ? '30 j' : '12 h'} · expire le {formatDate(new Date(session.expiresAt).toISOString().slice(0, 10))}
            </p>
          )}
          <button type="button" className="usermenu-logout" role="menuitem" onClick={() => { setOpen(false); logout(); navigate('/login'); }}>
            <Icon name="logout" size={16} />Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}