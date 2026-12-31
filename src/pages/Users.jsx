import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META, ROLE_ORDER, MODULES } from '../auth/roles';
import { RoleBadge } from '../components/auth/Guards';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Table from '../components/ui/Table';
import usePagination from '../hooks/usePagination';
import { initials, formatDate, uid } from '../utils/format';
import { DEMO_MODE } from '../constants';
import DemoNotice from '../components/auth/DemoNotice';
import '../styles/auth.css';

const blank = { name: '', email: '', title: '', phone: '', role: 'staff', password: '' };

export default function Users() {
  const { users, currentUser, isSuper, can, addUser, updateUser, deleteUsers, resetPassword, notify } = useAuth();
  const manage = can('users.manage') && !DEMO_MODE;
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [selected, setSelected] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [pwModal, setPwModal] = useState(null);
  const [newPw, setNewPw] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = users.filter((u) =>
      (roleFilter === 'all' || u.role === roleFilter) &&
      (statusFilter === 'all' || u.status === statusFilter) &&
      (!needle || `${u.name} ${u.email} ${u.title}`.toLowerCase().includes(needle)));
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => String(a[sort.key] || '').localeCompare(String(b[sort.key] || ''), 'fr') * dir);
  }, [users, q, roleFilter, statusFilter, sort]);

  const { page, setPage, pages, slice } = usePagination(filtered, 8);
  const onSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => setSelected((s) => (slice.every((u) => s.includes(u.id)) ? s.filter((id) => !slice.some((u) => u.id === id)) : [...new Set([...s, ...slice.map((u) => u.id)])]));

  const locked = (u) => u.id === currentUser.id || (u.role === 'superadmin' && !isSuper);
  const lockReason = (u) => u.id === currentUser.id ? 'Votre propre compte' : 'Réservé au Super Admin';

  const openCreate = () => { setForm({ ...blank, password: `Stock-${Math.random().toString(36).slice(2, 8)}` }); setError(''); setModal({ mode: 'create' }); };
  const openEdit = (u) => { setForm({ name: u.name, email: u.email, title: u.title, phone: u.phone, role: u.role, password: '' }); setError(''); setModal({ mode: 'edit', user: u }); };

  const submit = () => {
    const res = modal.mode === 'create' ? addUser(form) : updateUser(modal.user.id, { name: form.name, email: form.email, title: form.title, phone: form.phone, role: form.role });
    if (!res.ok) { setError(res.error); return; }
    setModal(null);
  };

  const toggleStatus = (u) => {
    const res = updateUser(u.id, { status: u.status === 'actif' ? 'suspendu' : 'actif' });
    if (!res.ok) notify(res.error, { tone: 'danger' });
  };

  const bulkStatus = (status) => {
    let done = 0;
    selected.forEach((id) => { const u = users.find((x) => x.id === id); if (u && !locked(u) && updateUser(id, { status }).ok) done++; });
    notify(`${done} compte${done > 1 ? 's' : ''} ${status === 'actif' ? 'activé' : 'suspendu'}${done > 1 ? 's' : ''}.`);
    setSelected([]);
  };

  const genPw = () => setNewPw(`Stock-${Math.random().toString(36).slice(2, 8)}`);
  const copyPw = async () => { try { await navigator.clipboard.writeText(newPw); notify('Mot de passe copié.'); } catch { notify('Copie impossible.', { tone: 'danger' }); } };
  const submitPw = () => { const res = resetPassword(pwModal.id, newPw); if (!res.ok) { notify(res.error, { tone: 'danger' }); return; } setPwModal(null); };

  const roleCounts = Object.fromEntries(ROLE_ORDER.map((r) => [r, users.filter((u) => u.role === r).length]));
  const roleModules = (r) => r === 'superadmin' ? MODULES.length : Object.keys((({ admin: 15, staff: 8, comptable: 10 })[r] && {}) || {}).length;

  const columns = [
    { key: 'sel', label: <input type="checkbox" checked={slice.length > 0 && slice.every((u) => selected.includes(u.id))} onChange={toggleAll} aria-label="Tout sélectionner" /> },
    { key: 'name', label: 'Utilisateur', sortable: true },
    { key: 'role', label: 'Profil', sortable: true },
    { key: 'title', label: 'Fonction' },
    { key: 'status', label: 'Statut', sortable: true },
    { key: 'lastLogin', label: 'Dernière connexion', sortable: true },
    { key: 'actions', label: '', align: 'right' },
  ];

  return (
    <div className="stack-lg">
      <DemoNotice> Instance de démonstration : les comptes sont consultables mais protégés — création, modification, suspension, suppression et réinitialisation de mots de passe sont verrouillés.</DemoNotice>
      <div className="kpi-grid">
        {ROLE_ORDER.map((r) => (
          <div key={r} className="card kpi users-kpi" style={{ '--kpi': ROLE_META[r].color }}>
            <span className="kpi-icon"><Icon name={ROLE_META[r].icon} size={20} /></span>
            <span className="kpi-value">{roleCounts[r]}</span>
            <span className="kpi-label">{ROLE_META[r].label}</span>
            <span className="kpi-hint">{ROLE_META[r].short}</span>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-box"><Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Nom, email, fonction…" />
        </div>
        <select className="input select sort-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Profil">
          <option value="all">Tous les profils</option>
          {ROLE_ORDER.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
        </select>
        <select className="input select sort-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Statut">
          <option value="all">Tous statuts</option><option value="actif">Actifs</option><option value="suspendu">Suspendus</option>
        </select>
        {manage && <Button icon="plus" onClick={openCreate}>Nouvel utilisateur</Button>}
      </div>

      {selected.length > 0 && manage && (
        <div className="bulk-bar">
          <strong>{selected.length} sélectionné{selected.length > 1 ? 's' : ''}</strong>
          <Button size="sm" variant="success" icon="check" onClick={() => bulkStatus('actif')}>Activer</Button>
          <Button size="sm" variant="secondary" icon="lock" onClick={() => bulkStatus('suspendu')}>Suspendre</Button>
          <Button size="sm" variant="danger" icon="trash" onClick={() => setConfirmDelete(selected)}>Supprimer</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Effacer</Button>
        </div>
      )}

      <Card bodyClass="no-pad">
        <Table columns={columns} sort={sort} onSort={onSort}>
          {slice.map((u) => (
            <tr key={u.id} className={selected.includes(u.id) ? 'row-selected' : ''}>
              <td><input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} aria-label={`Sélectionner ${u.name}`} /></td>
              <td>
                <span className="cell-client">
                  <span className="avatar" style={{ background: ROLE_META[u.role].color, color: '#fff' }}>{initials(u.name)}</span>
                  <span><strong>{u.name}{u.id === currentUser.id && <em className="you-tag">vous</em>}</strong><small className="muted block">{u.email}</small></span>
                </span>
              </td>
              <td><RoleBadge role={u.role} /></td>
              <td>{u.title || '—'}<small className="muted block">{u.phone}</small></td>
              <td><Badge tone={u.status === 'actif' ? 'success' : 'danger'}>{u.status === 'actif' ? 'Actif' : 'Suspendu'}</Badge></td>
              <td>{u.lastLogin ? formatDate(u.lastLogin.slice(0, 10)) : 'Jamais'}</td>
              <td className="num">
                {manage && (
                  <>
                    <button type="button" className="icon-btn" title={locked(u) ? lockReason(u) : 'Modifier'} disabled={locked(u)} onClick={() => openEdit(u)}><Icon name="edit" size={15} /></button>
                    <button type="button" className="icon-btn" title={locked(u) ? lockReason(u) : 'Réinitialiser le mot de passe'} disabled={locked(u)} onClick={() => { setNewPw(`Stock-${Math.random().toString(36).slice(2, 8)}`); setPwModal(u); }}><Icon name="key" size={15} /></button>
                    <button type="button" className="icon-btn" title={locked(u) ? lockReason(u) : u.status === 'actif' ? 'Suspendre' : 'Activer'} disabled={locked(u)} onClick={() => toggleStatus(u)}><Icon name={u.status === 'actif' ? 'lock' : 'check'} size={15} /></button>
                    <button type="button" className="icon-btn danger" title={locked(u) ? lockReason(u) : 'Supprimer'} disabled={locked(u)} onClick={() => setConfirmDelete([u.id])}><Icon name="trash" size={15} /></button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {filtered.length === 0 && <div className="empty"><Icon name="clients" size={28} /><p>Aucun utilisateur ne correspond.</p></div>}
      </Card>

      <div className="list-footer">
        <span>{filtered.length} utilisateur{filtered.length > 1 ? 's' : ''} · {users.filter((u) => u.status === 'actif').length} actifs</span>
        {pages > 1 && (
          <div className="pagination">
            <button type="button" className="page-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Précédent"><Icon name="left" size={14} /></button>
            <span>Page {page} / {pages}</span>
            <button type="button" className="page-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Suivant"><Icon name="right" size={14} /></button>
          </div>
        )}
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} width={620}
        title={modal?.mode === 'edit' ? `Modifier ${modal.user.name}` : 'Nouvel utilisateur'}
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Annuler</Button><Button icon="check" onClick={submit}>{modal?.mode === 'edit' ? 'Enregistrer' : 'Créer le compte'}</Button></>}>
        <div className="stack-md">
          {error && <div className="login-error"><Icon name="alert" size={15} /><span>{error}</span></div>}
          <div className="form-grid">
            <Input label="Nom complet *" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <Input label="Email *" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            <Input label="Fonction" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Magasinier, comptable…" />
            <Input label="Téléphone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </div>
          <div className="field">
            <span className="field-label">Profil / rôle *</span>
            <div className="role-picker">
              {ROLE_ORDER.filter((r) => r !== 'superadmin' || isSuper).map((r) => (
                <button key={r} type="button" className={`role-option ${form.role === r ? 'active' : ''}`} style={{ '--role': ROLE_META[r].color }}
                  onClick={() => setForm((f) => ({ ...f, role: r }))}>
                  <Icon name={ROLE_META[r].icon} size={17} />
                  <strong>{ROLE_META[r].label}</strong>
                  <small>{ROLE_META[r].description}</small>
                </button>
              ))}
            </div>
          </div>
          {modal?.mode === 'create' && (
            <Input label="Mot de passe initial * (8 car. min)" value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} hint="Communiquez-le à l’utilisateur ; il pourra le changer dans son profil." />
          )}
        </div>
      </Modal>

      <Modal open={Boolean(pwModal)} onClose={() => setPwModal(null)} title={`Réinitialiser le mot de passe — ${pwModal?.name || ''}`}
        footer={<><Button variant="ghost" onClick={() => setPwModal(null)}>Annuler</Button><Button icon="key" onClick={submitPw}>Réinitialiser</Button></>}>
        <div className="stack-md">
          <Input label="Nouveau mot de passe" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          <div className="actions-row">
            <Button size="sm" variant="secondary" icon="refresh" onClick={genPw}>Générer</Button>
            <Button size="sm" variant="secondary" icon="copy" onClick={copyPw}>Copier</Button>
          </div>
          <p className="muted">L’utilisateur pourra le modifier depuis son profil.</p>
        </div>
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Supprimer ces comptes ?"
        footer={<><Button variant="ghost" onClick={() => setConfirmDelete(null)}>Annuler</Button>
          <Button variant="danger" icon="trash" onClick={() => { deleteUsers(confirmDelete); setConfirmDelete(null); setSelected([]); }}>Supprimer</Button></>}>
        <p>{confirmDelete?.length} compte{confirmDelete?.length > 1 ? 's' : ''} seront supprimés. Une action « Annuler » restera disponible quelques secondes.</p>
      </Modal>
    </div>
  );
}