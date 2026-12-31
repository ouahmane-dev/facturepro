import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SESSION_KEY, DEMO_MODE, IS_API, USERS_KEY, ROLES_KEY } from '../constants';
import { DEMO_MESSAGES, demoRefusal, isBulkBlocked } from '../auth/demoGuard';
import { buildDefaultPermissions, hashPassword, MODULES, ROLE_META } from '../auth/roles';
import { loadState, saveState } from '../utils/storage';
import { uid } from '../utils/format';
import { useApp } from './AppContext';
import { api } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const app = useApp();
  const { notify } = app;
  const [session, setSession] = useState(() => {
    const s = loadState(SESSION_KEY);
    return s && s.expiresAt > Date.now() ? s : null;
  });

  useEffect(() => { saveState(SESSION_KEY, session); }, [session]);

  const users = app.users;
  const rolePerms = app.rolePerms;
  const audit = app.audit;

  const currentUser = useMemo(() => {
    if (!session) return null;
    return users.find((u) => u.id === session.userId) || session.user || null;
  }, [session, users]);

  const isSuper = currentUser?.role === 'superadmin';

  useEffect(() => {
    if (session && currentUser && currentUser.status !== 'actif') {
      setSession(null);
      app.clear();
    }
  }, [session, currentUser, app]);

  useEffect(() => {
    if (!session) return undefined;
    const t = setInterval(() => {
      if (session.expiresAt <= Date.now()) {
        setSession(null);
        app.clear();
        notify('Session expirée — reconnectez-vous.', { tone: 'info' });
      }
    }, 30000);
    return () => clearInterval(t);
  }, [session, notify, app]);

  const logAudit = (action, detail, opts = {}) => {
    const actor = opts.actor !== undefined ? opts.actor : currentUser;
    app.pushAudit({
      id: uid(), at: new Date().toISOString(), userId: actor?.id || null,
      userName: actor?.name || 'Système', action, detail, tone: opts.tone || 'info',
    });
  };

  const refuse = (key) => { notify(DEMO_MESSAGES[key], { tone: 'info' }); return demoRefusal(key); };

  /* ---------- Session ---------- */
  const login = async (email, password, remember) => {
    if (IS_API) {
      try {
        const res = await api.login(email.trim(), password, Boolean(remember));
        setSession({
          userId: res.user.id, user: res.user, loginAt: Date.now(),
          expiresAt: res.expiresAt, remember: res.remember,
        });
        await app.reload();
        notify(`Bienvenue, ${res.user.name.split(' ')[0]} 👋`);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    const u = users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || u.passwordHash !== hashPassword(password)) {
      logAudit('login_failed', `Tentative de connexion pour « ${email.trim()} »`, { tone: 'danger', actor: u || null });
      return { ok: false, error: 'Email ou mot de passe incorrect.' };
    }
    if (u.status !== 'actif') {
      logAudit('login_failed', `Compte suspendu : ${u.email}`, { tone: 'danger', actor: u });
      return { ok: false, error: 'Ce compte est suspendu. Contactez un administrateur.' };
    }
    const now = Date.now();
    setSession({
      userId: u.id, user: u, loginAt: now,
      expiresAt: now + (remember ? 30 * 86400000 : 12 * 3600000), remember: Boolean(remember),
    });
    app.setLocalUsers((list) => list.map((x) => (x.id === u.id ? { ...x, lastLogin: new Date().toISOString() } : x)));
    logAudit('login', remember ? 'Connexion (session 30 jours)' : 'Connexion (session 12 h)', { actor: u, tone: 'success' });
    notify(`Bienvenue, ${u.name.split(' ')[0]} 👋`);
    return { ok: true };
  };

  const logout = async () => {
    if (currentUser) logAudit('logout', 'Déconnexion', { tone: 'neutral' });
    if (IS_API) { try { await api.logout(); } catch { /* session déjà close */ } }
    setSession(null);
    app.clear();
    notify('Vous êtes déconnecté.', { tone: 'info' });
  };

  /* ---------- Permissions ---------- */
  const can = (perm) => {
    if (!currentUser || currentUser.status !== 'actif') return false;
    if (isSuper) return true;
    const [mod, act] = perm.split('.');
    const list = rolePerms[currentUser.role]?.[mod];
    return Array.isArray(list) && list.includes(act);
  };
  const canAny = (perms) => perms.some(can);

  const setRolePerm = (roleId, moduleId, action, enabled) => {
    if (DEMO_MODE) { refuse('roles'); return; }
    if (!isSuper || roleId === 'superadmin') return;
    app.adminSetPerm(roleId, moduleId, action, enabled);
    logAudit('permissions_update', `${ROLE_META[roleId].label} · ${moduleId}.${action} ${enabled ? 'accordé' : 'retiré'}`, { tone: 'warning' });
  };

  const applyRolePreset = (roleId, preset) => {
    if (DEMO_MODE) { refuse('roles'); return; }
    if (!isSuper || roleId === 'superadmin') return;
    let next;
    if (preset === 'reset') next = buildDefaultPermissions()[roleId] || {};
    else {
      next = {};
      MODULES.forEach((m) => { next[m.id] = preset === 'full' ? [...m.actions] : ['view']; });
      if (roleId === 'admin') next.roles = ['view'];
    }
    if (IS_API) app.adminPreset(roleId, preset, next);
    else app.setLocalPerms((p) => ({ ...p, [roleId]: next }));
    logAudit('permissions_update', `Rôle ${ROLE_META[roleId].label} : préréglage « ${preset} »`, { tone: 'warning' });
    notify(`Préréglage appliqué au rôle ${ROLE_META[roleId].label}.`);
  };

  /* ---------- Utilisateurs ---------- */
  const guardTarget = (t) => (t?.role === 'superadmin' && !isSuper ? 'Seul un Super Admin peut modifier ce compte.' : null);
  const activeSupers = (list) => list.filter((u) => u.role === 'superadmin' && u.status === 'actif');

  const addUser = (data) => {
    if (DEMO_MODE) return refuse('users');
    if (!can('users.manage')) return { ok: false, error: 'Action non autorisée.' };
    if (!data.name.trim()) return { ok: false, error: 'Nom requis.' };
    if (!/^\S+@\S+\.\S+$/.test(data.email)) return { ok: false, error: 'Email invalide.' };
    if (users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase())) return { ok: false, error: 'Cet email est déjà utilisé.' };
    if ((data.password || '').length < 8) return { ok: false, error: 'Mot de passe : 8 caractères minimum.' };
    if (data.role === 'superadmin' && !isSuper) return { ok: false, error: 'Seul un Super Admin peut créer ce rôle.' };
    const user = {
      id: uid(), name: data.name.trim(), email: data.email.trim().toLowerCase(), role: data.role,
      title: data.title || '', phone: data.phone || '', status: 'actif',
      createdAt: new Date().toISOString(), lastLogin: null,
    };
    if (IS_API) app.adminCreateUser({ user, payload: { ...user, password: data.password } });
    else app.setLocalUsers((l) => [...l, { ...user, passwordHash: hashPassword(data.password) }]);
    logAudit('user_create', `Compte créé : ${user.name} (${ROLE_META[user.role].label})`);
    notify(`Utilisateur « ${user.name} » créé.`);
    return { ok: true, user };
  };

  const updateUser = (id, patch) => {
    if (DEMO_MODE) return refuse('users');
    const target = users.find((u) => u.id === id);
    if (!target) return { ok: false, error: 'Utilisateur introuvable.' };
    const g = guardTarget(target); if (g) return { ok: false, error: g };
    if (patch.role === 'superadmin' && !isSuper) return { ok: false, error: 'Seul un Super Admin peut attribuer ce rôle.' };
    if (patch.role && patch.role !== target.role && id === currentUser.id) return { ok: false, error: 'Vous ne pouvez pas changer votre propre rôle.' };
    if (patch.email && users.some((u) => u.id !== id && u.email.toLowerCase() === patch.email.trim().toLowerCase())) return { ok: false, error: 'Cet email est déjà utilisé.' };
    if (patch.status === 'suspendu' && target.role === 'superadmin' && activeSupers(users).length <= 1) {
      return { ok: false, error: 'Impossible de suspendre le dernier Super Admin actif.' };
    }
    const clean = { ...patch, email: patch.email ? patch.email.trim().toLowerCase() : target.email };
    if (IS_API) app.adminUpdateUser(id, clean);
    else app.setLocalUsers((l) => l.map((u) => (u.id === id ? { ...u, ...clean } : u)));
    logAudit(patch.role && patch.role !== target.role ? 'role_change' : 'user_update',
      patch.role && patch.role !== target.role
        ? `${target.name} : ${ROLE_META[target.role].label} → ${ROLE_META[patch.role].label}`
        : `Compte modifié : ${target.name}`, { tone: 'warning' });
    notify('Utilisateur mis à jour.');
    return { ok: true };
  };

  const deleteUsers = (ids) => {
    if (DEMO_MODE) { refuse('users'); return; }
    if (isBulkBlocked(ids.length)) { notify(DEMO_MESSAGES.bulk, { tone: 'info' }); return; }
    const targets = users.filter((u) => ids.includes(u.id));
    const blocked = targets.find((u) => u.id === currentUser.id) || targets.find((u) => guardTarget(u));
    if (blocked) {
      notify(blocked.id === currentUser.id ? 'Vous ne pouvez pas supprimer votre propre compte.' : guardTarget(blocked), { tone: 'danger' });
      return;
    }
    const removedSupers = targets.filter((u) => u.role === 'superadmin' && u.status === 'actif').length;
    if (removedSupers && activeSupers(users).length <= removedSupers) {
      notify('Impossible de supprimer le dernier Super Admin actif.', { tone: 'danger' });
      return;
    }
    if (IS_API) app.adminDeleteUsers(ids);
    else app.setLocalUsers((l) => l.filter((u) => !ids.includes(u.id)));
    logAudit('user_delete', `${targets.length} compte(s) supprimé(s) : ${targets.map((u) => u.name).join(', ')}`, { tone: 'danger' });
    notify(`${targets.length} utilisateur${targets.length > 1 ? 's' : ''} supprimé${targets.length > 1 ? 's' : ''}.`, {
      tone: 'info', actionLabel: 'Annuler',
      onAction: () => {
        if (IS_API) app.adminRestoreUsers(targets);
        else app.setLocalUsers((l) => [...l, ...targets]);
        logAudit('user_restore', 'Suppression annulée', { tone: 'success' });
      },
    });
  };

  const resetPassword = (id, newPassword) => {
    if (DEMO_MODE) return refuse('password');
    const target = users.find((u) => u.id === id);
    const g = guardTarget(target); if (g) return { ok: false, error: g };
    if ((newPassword || '').length < 8) return { ok: false, error: '8 caractères minimum.' };
    if (IS_API) app.adminResetPassword(id, newPassword);
    else app.setLocalUsers((l) => l.map((u) => (u.id === id ? { ...u, passwordHash: hashPassword(newPassword) } : u)));
    logAudit('password_reset', `Mot de passe réinitialisé pour ${target.name}`, { tone: 'warning' });
    notify(`Mot de passe de ${target.name} réinitialisé.`);
    return { ok: true };
  };

  /* ---------- Profil ---------- */
  const updateProfile = (patch) => {
    if (DEMO_MODE) { refuse('profile'); return; }
    if (IS_API) app.adminUpdateUser(currentUser.id, patch);
    else app.setLocalUsers((l) => l.map((u) => (u.id === currentUser.id ? { ...u, ...patch } : u)));
    setSession((s) => (s ? { ...s, user: { ...s.user, ...patch } } : s));
    logAudit('profile_update', 'Profil mis à jour');
    notify('Profil enregistré.');
  };

  const changePassword = async (current, next) => {
    if (DEMO_MODE) return refuse('password');
    if ((next || '').length < 8) return { ok: false, error: 'Nouveau mot de passe : 8 caractères minimum.' };
    if (IS_API) {
      try { await api.changePassword(current, next); } catch (e) { return { ok: false, error: e.message }; }
    } else {
      const full = app.users.find((u) => u.id === currentUser.id);
      if (full?.passwordHash !== hashPassword(current)) return { ok: false, error: 'Mot de passe actuel incorrect.' };
      app.setLocalUsers((l) => l.map((u) => (u.id === currentUser.id ? { ...u, passwordHash: hashPassword(next) } : u)));
    }
    logAudit('password_change', 'Mot de passe modifié');
    notify('Mot de passe modifié.');
    return { ok: true };
  };

  const clearAudit = () => {
    if (DEMO_MODE) { refuse('audit'); return; }
    if (!isSuper) return;
    if (IS_API) app.adminClearAudit();
    else app.pushAudit({ id: uid(), at: new Date().toISOString(), userId: currentUser.id, userName: currentUser.name, action: 'audit_clear', detail: 'Journal purgé', tone: 'danger' });
    notify('Journal d’activité purgé.', { tone: 'info' });
  };

  const value = {
    users, rolePerms, audit, session, currentUser, isSuper,
    login, logout, can, canAny, logAudit,
    addUser, updateUser, deleteUsers, resetPassword,
    updateProfile, changePassword, setRolePerm, applyRolePreset, clearAudit,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}