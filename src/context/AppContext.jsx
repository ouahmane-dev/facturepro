import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  STORAGE_KEY, USERS_KEY, ROLES_KEY, AUDIT_KEY, SESSION_KEY, PAYMENT_METHODS, DEMO_MODE, IS_API, DOC_TYPES,
} from '../constants';
import { DEMO_MESSAGES, isBulkBlocked } from '../auth/demoGuard';
import { loadState, saveState } from '../utils/storage';
import { buildSeed, buildCatalog, buildTemplates, buildSuppliers, buildWarehouses, DEFAULT_SETTINGS } from '../data/mock';
import { buildUsers, buildDefaultPermissions, seedAudit } from '../auth/roles';
import { uid, todayISO, addDaysISO, effectiveStatus, formatMoney } from '../utils/format';
import { computeTotals } from '../utils/totals';
import { nextNumber } from '../utils/invoiceNumber';
import { useToast } from './ToastContext';
import { api } from '../services/api';
import { setUnauthorizedHandler } from '../services/http';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

const emptyApiState = () => ({
  clients: [], invoices: [], catalog: [], templates: [], suppliers: [], warehouses: [],
  movements: [], trash: [], users: [], rolePerms: {}, audit: [], settings: DEFAULT_SETTINGS,
});

const initDemoState = () => {
  const s = loadState(STORAGE_KEY);
  const base = s || buildSeed();
  return {
    ...base,
    settings: DEMO_MODE ? DEFAULT_SETTINGS : (base.settings || DEFAULT_SETTINGS),
    catalog: Array.isArray(base.catalog) ? base.catalog : buildCatalog(),
    templates: Array.isArray(base.templates) ? base.templates : buildTemplates(),
    suppliers: Array.isArray(base.suppliers) ? base.suppliers : buildSuppliers(),
    warehouses: Array.isArray(base.warehouses) ? base.warehouses : buildWarehouses(),
    movements: Array.isArray(base.movements) ? base.movements : [],
    trash: Array.isArray(base.trash) ? base.trash : [],
    users: loadState(USERS_KEY) || buildUsers(),
    rolePerms: loadState(ROLES_KEY) || buildDefaultPermissions(),
    audit: loadState(AUDIT_KEY) || seedAudit(),
  };
};

const upsert = (list, rows) => {
  if (!Array.isArray(rows) || !rows.length) return list;
  const map = new Map(list.map((r) => [r.id, r]));
  rows.forEach((r) => map.set(r.id, { ...(map.get(r.id) || {}), ...r }));
  return [...map.values()];
};

function mergePatch(state, patch) {
  if (!patch) return state;
  let next = { ...state };
  if (patch.clients) next.clients = upsert(next.clients, patch.clients);
  if (patch.suppliers) next.suppliers = upsert(next.suppliers, patch.suppliers);
  if (patch.catalog) next.catalog = upsert(next.catalog, patch.catalog);
  if (patch.warehouses) next.warehouses = upsert(next.warehouses, patch.warehouses);
  if (patch.templates) next.templates = upsert(next.templates, patch.templates);
  if (patch.users) next.users = upsert(next.users, patch.users);
  if (patch.documents) next.invoices = upsert(next.invoices, patch.documents);
  if (patch.movements) next.movements = upsert(next.movements, patch.movements);
  if (patch.trash) next.trash = patch.trash;
  if (patch.rolePerms) next.rolePerms = patch.rolePerms;
  if (patch.settings) next.settings = patch.settings;
  if (patch.audit) next.audit = patch.audit;
  if (patch.clearAudit) next.audit = [];
  if (patch.removedIds) next.invoices = next.invoices.filter((i) => !patch.removedIds.includes(i.id));
  if (patch.removedTemplates) next.templates = next.templates.filter((t) => !patch.removedTemplates.includes(t.id));
  if (patch.removedUsers) next.users = next.users.filter((u) => !patch.removedUsers.includes(u.id));
  return next;
}

export function AppProvider({ children }) {
  const { toasts, notify, dismissToast } = useToast();
  const [state, setState] = useState(() => (IS_API ? emptyApiState() : initDemoState()));
  const [status, setStatus] = useState(IS_API ? 'idle' : 'ready');
  const [pending, setPending] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const queueRef = useRef(Promise.resolve());
  const announced = useRef(false);

  useEffect(() => {
    if (IS_API) return;
    const { users, rolePerms, audit, ...rest } = state;
    saveState(STORAGE_KEY, rest);
    saveState(USERS_KEY, users);
    saveState(ROLES_KEY, rolePerms);
    saveState(AUDIT_KEY, audit);
    setLastSavedAt(Date.now());
  }, [state]);

  const reload = useCallback(async () => {
    if (!IS_API) return;
    setStatus('loading');
    try {
      const res = await api.bootstrap();
      setState({ ...emptyApiState(), ...res.data });
      setStatus('ready');
      setLastSavedAt(Date.now());
    } catch (e) {
      setStatus(e.status === 401 ? 'unauthenticated' : 'error');
      if (e.status !== 401) notify(e.message, { tone: 'danger' });
    }
  }, [notify]);

  const clear = useCallback(() => {
    if (!IS_API) return;
    setState(emptyApiState());
    setStatus('idle');
  }, []);

  useEffect(() => {
    if (!IS_API) return;
    const session = loadState(SESSION_KEY);
    if (session && session.expiresAt > Date.now()) reload();
    else setStatus('unauthenticated');
  }, [reload]);

  useEffect(() => {
    if (DEMO_MODE && !announced.current) {
      announced.current = true;
      notify('Mode démonstration : données fictives. Actions massives et sensibles verrouillées — le reste est librement manipulable.', { tone: 'info', duration: 9000 });
    }
  }, [notify]);

  const sync = useCallback((remote) => {
    if (!IS_API) return;
    setPending((n) => n + 1);
    queueRef.current = queueRef.current.then(async () => {
      try {
        const res = await remote();
        if (res?.patch) setState((s) => mergePatch(s, res.patch));
        if (res?.patch?.reload) await reload();
      } catch (e) {
        notify(`${e.message} — resynchronisation…`, { tone: 'danger' });
        await reload();
      } finally {
        setPending((n) => Math.max(0, n - 1));
        setLastSavedAt(Date.now());
      }
    });
  }, [notify, reload]);

  const localAudit = useCallback((action, detail, tone = 'info', actor) => {
    if (IS_API) return;
    const who = actor || stateRef.current.currentUserRef;
    setState((s) => ({
      ...s,
      audit: [{
        id: uid(), at: new Date().toISOString(), userId: who?.id || null,
        userName: who?.name || 'Système', action, detail, tone,
      }, ...s.audit].slice(0, 250),
    }));
  }, []);

  const getClient = (id) => state.clients.find((c) => c.id === id);
  const getSupplier = (id) => state.suppliers.find((s) => s.id === id);

  const resolveInvoice = useCallback((inv) => {
    const cfg = DOC_TYPES[inv.type] || DOC_TYPES.facture;
    const partner = cfg.category === 'purchase'
      ? (state.suppliers.find((s) => s.id === inv.supplierId) || { name: 'Fournisseur supprimé', city: '' })
      : (state.clients.find((c) => c.id === inv.clientId) || { name: 'Client supprimé', city: '' });
    return {
      ...inv, rawStatus: inv.status, client: partner, partner,
      status: effectiveStatus(inv),
      totals: computeTotals(inv.lines, inv.tvaEnabled, inv.tvaRate),
    };
  }, [state.clients, state.suppliers]);

  /* ---------- Répertoire ---------- */
  const addParty = (kind, data, label) => {
    const row = { id: uid(), ...data };
    setState((s) => ({ ...s, [kind]: [...s[kind], row] }));
    notify(`${label} « ${row.name} » ajouté.`);
    sync(() => api.createParty(kind, row));
    return row;
  };
  const addClient = (data) => addParty('clients', data, 'Client');
  const addSupplier = (data) => addParty('suppliers', { terms: 30, ...data }, 'Fournisseur');

  const updateParty = (kind, id, patch, label) => {
    setState((s) => ({ ...s, [kind]: s[kind].map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    notify(`${label} mis à jour.`);
    sync(() => api.updateParty(kind, id, patch));
  };
  const updateClient = (id, patch) => updateParty('clients', id, patch, 'Client');
  const updateSupplier = (id, patch) => updateParty('suppliers', id, patch, 'Fournisseur');

  const deleteParty = (kind, id, label) => {
    const row = stateRef.current[kind].find((c) => c.id === id);
    if (!row) return;
    const linkField = kind === 'clients' ? 'clientId' : 'supplierId';
    if (stateRef.current.invoices.some((i) => i[linkField] === id)) {
      notify(`Impossible : ce ${label.toLowerCase()} a des documents liés. Supprimez-les d’abord.`, { tone: 'danger' });
      return;
    }
    const entry = { id, kind: kind === 'clients' ? 'client' : 'supplier', item: row, deletedAt: new Date().toISOString() };
    setState((s) => ({ ...s, [kind]: s[kind].filter((c) => c.id !== id), trash: [entry, ...s.trash] }));
    notify(`${label} « ${row.name} » déplacé vers la corbeille.`, {
      tone: 'info', actionLabel: 'Annuler', onAction: () => restoreTrash([id]),
    });
    sync(() => api.deleteParty(kind, id));
  };
  const deleteClient = (id) => deleteParty('clients', id, 'Client');
  const deleteSupplier = (id) => deleteParty('suppliers', id, 'Fournisseur');

  /* ---------- Corbeille ---------- */
  const restoreTrash = (ids) => {
    setState((s) => {
      const entries = s.trash.filter((t) => ids.includes(t.id));
      if (!entries.length) return s;
      const pick = (k) => entries.filter((e) => e.kind === k).map((e) => e.item);
      return {
        ...s,
        invoices: [...s.invoices, ...pick('invoice')],
        clients: [...s.clients, ...pick('client')],
        suppliers: [...s.suppliers, ...pick('supplier')],
        catalog: [...s.catalog, ...pick('product')],
        trash: s.trash.filter((t) => !ids.includes(t.id)),
      };
    });
    notify('Restauration effectuée.');
    sync(() => api.restoreTrash(ids));
  };

  const purgeTrash = (ids) => {
    if (DEMO_MODE) { notify(DEMO_MESSAGES.purge, { tone: 'info' }); return; }
    setState((s) => ({ ...s, trash: ids ? s.trash.filter((t) => !ids.includes(t.id)) : [] }));
    notify('Suppression définitive effectuée.', { tone: 'info' });
    sync(() => api.purgeTrash(ids));
  };

  /* ---------- Documents ---------- */
  const addInvoice = (data) => {
    const id = uid();
    const number = data.number || nextNumber(stateRef.current.invoices, data.type, stateRef.current.settings, data.date);
    const doc = { id, status: 'brouillon', ...data, number };
    setState((s) => ({ ...s, invoices: [...s.invoices, doc] }));
    notify('Document enregistré.');
    sync(() => api.createDocument({ ...doc, number: undefined }));
    return id;
  };

  const updateInvoice = (id, patch) => {
    setState((s) => ({ ...s, invoices: s.invoices.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
    sync(() => api.updateDocument(id, patch));
  };

  const deleteInvoices = (ids) => {
    if (isBulkBlocked(ids.length)) { notify(DEMO_MESSAGES.bulk, { tone: 'info' }); return; }
    const removed = stateRef.current.invoices.filter((i) => ids.includes(i.id));
    if (!removed.length) return;
    const entries = removed.map((item) => ({ id: item.id, kind: 'invoice', item, deletedAt: new Date().toISOString() }));
    setState((s) => ({ ...s, invoices: s.invoices.filter((i) => !ids.includes(i.id)), trash: [...entries, ...s.trash] }));
    notify(`${removed.length} document${removed.length > 1 ? 's' : ''} déplacé vers la corbeille.`, {
      tone: 'info', actionLabel: 'Annuler', onAction: () => restoreTrash(ids),
    });
    ids.forEach((id) => sync(() => api.deleteDocument(id)));
  };

  const stampFor = (type, status) => {
    const cfg = DOC_TYPES[type] || DOC_TYPES.facture;
    return cfg.statusMeta?.[status]?.stamp || null;
  };

  const changeStatus = (id, status, silent = false) => {
    const doc = stateRef.current.invoices.find((i) => i.id === id);
    if (!doc) return;
    const stamp = stampFor(doc.type, status);
    setState((s) => ({
      ...s,
      invoices: s.invoices.map((i) => {
        if (i.id !== id) return i;
        const patch = { status };
        if (stamp && !i[stamp]) patch[stamp] = todayISO();
        if (doc.type === 'facture') {
          if (status === 'payee') { patch.paidAt = todayISO(); patch.paymentMethod = i.paymentMethod || PAYMENT_METHODS[0]; }
          else { patch.paidAt = null; patch.paymentMethod = null; }
        }
        return { ...i, ...patch };
      }),
    }));
    if (!silent) notify(status === 'payee' ? 'Facture marquée payée.' : 'Statut mis à jour.');
    sync(() => api.documentStatus(id, status));
  };
  // const setStatus = changeStatus;
  const setDocStatus = changeStatus;

  const markPaid = (id, { method, date } = {}) => {
    const inv = stateRef.current.invoices.find((i) => i.id === id);
    setState((s) => ({
      ...s,
      invoices: s.invoices.map((i) => (i.id === id
        ? { ...i, status: 'payee', paidAt: date || todayISO(), paymentMethod: method || PAYMENT_METHODS[0] } : i)),
    }));
    if (inv) {
      const ttc = computeTotals(inv.lines, inv.tvaEnabled, inv.tvaRate).ttc;
      notify(`Paiement de ${formatMoney(ttc, stateRef.current.settings.currency)} enregistré.`);
    }
    sync(() => api.addPayment(id, method, date));
  };

  const cancelPayment = (id) => {
    setState((s) => ({
      ...s,
      invoices: s.invoices.map((i) => (i.id === id ? { ...i, status: 'envoyee', paidAt: null, paymentMethod: null } : i)),
    }));
    notify('Paiement annulé.', { tone: 'info' });
    sync(() => api.removePayment(id));
  };

  const duplicateInvoice = (id, asType) => {
    const src = stateRef.current.invoices.find((i) => i.id === id);
    if (!src) return null;
    const srcCfg = DOC_TYPES[src.type] || DOC_TYPES.facture;
    const type = asType || src.type;
    const tgtCfg = DOC_TYPES[type] || srcCfg;
    const isConversion = type !== src.type;
    const newId = uid();
    const date = todayISO();
    const crossCat = srcCfg.category !== tgtCfg.category;
    const lines = src.lines.map((l) => {
      const p = stateRef.current.catalog.find((x) => x.label === l.label);
      let price = +l.price || 0;
      if (isConversion && crossCat && p) price = tgtCfg.purchasePrices ? p.purchasePrice : p.price;
      return { ...l, id: uid(), price };
    });
    const newDoc = {
      ...src, id: newId, type,
      number: nextNumber(stateRef.current.invoices, type, stateRef.current.settings, date),
      date, dueDate: addDaysISO(date, stateRef.current.settings.terms ?? 30),
      status: tgtCfg.defaultStatus,
      sentAt: null, paidAt: null, paymentMethod: null, remindedAt: null, reminderCount: 0,
      snoozedUntil: null, convertedToId: null, sourceDevisId: null, acceptedAt: null,
      confirmedAt: null, receivedAt: null, preparedAt: null, shippedAt: null,
      deliveredAt: null, validatedAt: null, appliedAt: null,
      sourceDocId: isConversion ? src.id : null, lines,
    };
    if (tgtCfg.category === 'purchase') { newDoc.supplierId = src.supplierId || src.clientId; delete newDoc.clientId; }
    else { newDoc.clientId = src.clientId || src.supplierId; delete newDoc.supplierId; }

    setState((s) => ({
      ...s,
      invoices: [
        ...s.invoices.map((i) => (isConversion && i.id === id
          ? { ...i, convertedToId: newId, ...(srcCfg.statusMeta.converti ? { status: 'converti' } : {}) } : i)),
        newDoc,
      ],
    }));
    notify(isConversion ? `${srcCfg.label} converti en ${tgtCfg.label.toLowerCase()}.` : 'Document dupliqué.');
    sync(() => (isConversion ? api.convertDocument(id, type, newId) : api.duplicateDocument(id, newId)));
    return newId;
  };

  /* ---------- Relances ---------- */
  const markReminded = (id) => {
    setState((s) => ({
      ...s,
      invoices: s.invoices.map((i) => (i.id === id
        ? { ...i, remindedAt: todayISO(), reminderCount: (i.reminderCount || 0) + 1, snoozedUntil: null } : i)),
    }));
    sync(() => api.remind(id));
  };

  const snoozeReminder = (id, days) => {
    setState((s) => ({
      ...s,
      invoices: s.invoices.map((i) => (i.id === id ? { ...i, snoozedUntil: addDaysISO(todayISO(), days) } : i)),
    }));
    notify(`Relance reportée de ${days} jours.`, { tone: 'info' });
    sync(() => api.snooze(id, days));
  };

  const unsnoozeReminder = (id) => {
    setState((s) => ({
      ...s, invoices: s.invoices.map((i) => (i.id === id ? { ...i, snoozedUntil: null } : i)),
    }));
    sync(() => api.snooze(id, 0));
  };

  /* ---------- Catalogue ---------- */
  const addCatalogItem = (data) => {
    const item = { id: uid(), unit: 'pcs', stock: 0, minStock: 0, tvaRate: 20, purchasePrice: 0, ...data };
    setState((s) => ({ ...s, catalog: [...s.catalog, item] }));
    notify(`Article « ${item.label} » ajouté au catalogue.`);
    sync(() => api.createProduct(item));
    return item;
  };

  const updateCatalogItem = (id, patch) => {
    setState((s) => ({ ...s, catalog: s.catalog.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    notify('Article mis à jour.');
    sync(() => api.updateProduct(id, patch));
  };

  const reorderCatalog = (list) => {
    setState((s) => ({ ...s, catalog: list }));
    sync(() => api.reorderProducts(list.map((c) => c.id)));
  };

  const deleteCatalogItem = (id) => {
    const item = stateRef.current.catalog.find((c) => c.id === id);
    if (!item) return;
    setState((s) => ({
      ...s,
      catalog: s.catalog.filter((c) => c.id !== id),
      trash: [{ id, kind: 'product', item, deletedAt: new Date().toISOString() }, ...s.trash],
    }));
    notify(`Article « ${item.label} » supprimé.`, { tone: 'info', actionLabel: 'Annuler', onAction: () => restoreTrash([id]) });
    sync(() => api.deleteProduct(id));
  };

  const addMovement = (data) => {
    const product = stateRef.current.catalog.find((p) => p.id === data.productId);
    if (!product) return { ok: false, error: 'Produit introuvable.' };
    const delta = data.type === 'entree' ? +data.qty : data.type === 'sortie' ? -Math.abs(+data.qty) : +data.qty;
    const next = product.stock + delta;
    if (!stateRef.current.settings?.stock?.allowNegative && next < 0) {
      return { ok: false, error: `Stock insuffisant : ${product.stock} en stock.` };
    }
    const movement = {
      id: uid(), number: `MVT-${data.date.slice(0, 4)}-${String(stateRef.current.movements.length + 1).padStart(4, '0')}`,
      warehouseId: product.warehouseId, ...data, qty: +data.qty, stockAfter: next,
    };
    setState((s) => ({
      ...s,
      movements: [...s.movements, movement],
      catalog: s.catalog.map((p) => (p.id === product.id ? { ...p, stock: next } : p)),
    }));
    notify(`Mouvement enregistré — stock ${product.label.split(' —')[0]} : ${next}.`);
    sync(() => api.createMovement(movement));
    return { ok: true, movement };
  };

  /* ---------- Modèles ---------- */
  const addTemplate = (data) => {
    const tpl = { id: uid(), ...data };
    setState((s) => ({ ...s, templates: [...s.templates, tpl] }));
    notify(`Modèle « ${tpl.name} » enregistré.`);
    sync(() => api.createTemplate(tpl));
    return tpl;
  };

  const updateTemplate = (id, patch) => {
    setState((s) => ({ ...s, templates: s.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
    notify('Modèle mis à jour.');
    sync(() => api.updateTemplate(id, patch));
  };

  const duplicateTemplate = (id) => {
    const src = stateRef.current.templates.find((t) => t.id === id);
    if (!src) return;
    const copy = { ...src, id: uid(), name: `${src.name} (copie)`, lines: src.lines.map((l) => ({ ...l, id: uid() })) };
    setState((s) => ({ ...s, templates: [...s.templates, copy] }));
    notify('Modèle dupliqué.');
    sync(() => api.createTemplate(copy));
  };

  const deleteTemplate = (id) => {
    const tpl = stateRef.current.templates.find((t) => t.id === id);
    if (!tpl) return;
    setState((s) => ({ ...s, templates: s.templates.filter((t) => t.id !== id) }));
    notify(`Modèle « ${tpl.name} » supprimé.`, {
      tone: 'info', actionLabel: 'Annuler',
      onAction: () => {
        setState((s) => ({ ...s, templates: [...s.templates, tpl] }));
        sync(() => api.createTemplate(tpl));
      },
    });
    sync(() => api.deleteTemplate(id));
  };

  /* ---------- Administration ---------- */
  const adminCreateUser = (data) => {
    setState((s) => ({ ...s, users: [...s.users, data.user] }));
    sync(() => api.createUser(data.payload));
  };
  const adminUpdateUser = (id, patch) => {
    setState((s) => ({ ...s, users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
    sync(() => api.updateUser(id, patch));
  };
  const adminDeleteUsers = (ids) => {
    setState((s) => ({ ...s, users: s.users.filter((u) => !ids.includes(u.id)) }));
    ids.forEach((id) => sync(() => api.deleteUser(id)));
  };
  const adminRestoreUsers = (rows) => {
    setState((s) => ({ ...s, users: [...s.users, ...rows] }));
    rows.forEach((u) => sync(() => api.createUser({ ...u, password: 'Equipe!2026' })));
  };
  const adminResetPassword = (id, password) => sync(() => api.resetUserPassword(id, password));
  const adminSetPerm = (role, module, action, enabled) => {
    setState((s) => {
      const next = { ...(s.rolePerms[role] || {}) };
      const set = new Set(next[module] || []);
      if (enabled) set.add(action); else set.delete(action);
      if (set.size) next[module] = [...set]; else delete next[module];
      return { ...s, rolePerms: { ...s.rolePerms, [role]: next } };
    });
    sync(() => api.setRolePerm(role, module, action, enabled));
  };
  const adminPreset = (role, preset, computed) => {
    setState((s) => ({ ...s, rolePerms: { ...s.rolePerms, [role]: computed } }));
    sync(() => api.rolePreset(role, preset));
  };
  const adminClearAudit = () => {
    setState((s) => ({ ...s, audit: [] }));
    sync(() => api.clearAudit());
  };
  const pushAudit = (entry) => setState((s) => ({ ...s, audit: [entry, ...s.audit].slice(0, 250) }));
  const setLocalUsers = (fn) => setState((s) => ({ ...s, users: fn(s.users) }));
  const setLocalPerms = (fn) => setState((s) => ({ ...s, rolePerms: fn(s.rolePerms) }));

  /* ---------- Paramètres & données ---------- */
  const updateSettings = (patch) => {
    if (DEMO_MODE) { notify('Mode démonstration : les paramètres sont verrouillés en lecture seule.', { tone: 'info' }); return; }
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch, issuer: { ...s.settings.issuer, ...(patch.issuer || {}) } } }));
    notify('Paramètres enregistrés.');
    sync(() => api.updateSettings(patch));
  };

  const importData = (data) => {
    if (DEMO_MODE) { notify(DEMO_MESSAGES.import, { tone: 'info' }); return false; }
    if (!data || !Array.isArray(data.clients) || !Array.isArray(data.invoices)) {
      notify('Fichier invalide : structure attendue { clients, invoices, … }.');
      return false;
    }
    notify('Import en cours…', { tone: 'info' });
    sync(() => api.importData(data));
    return true;
  };

  const resetDemo = () => {
    if (IS_API) { notify('Réinitialisation réservée à la démonstration publique.', { tone: 'info' }); return; }
    const seed = buildSeed();
    setState({
      ...seed,
      users: buildUsers(), rolePerms: buildDefaultPermissions(), audit: seedAudit(),
    });
    notify('Données de démonstration restaurées.', { tone: 'info' });
  };

  const value = useMemo(() => ({
    ...state, toasts, notify, dismissToast, lastSavedAt,
    status, pending, syncing: pending > 0, reload, clear,
    getClient, getSupplier, resolveInvoice,
    addClient, updateClient, deleteClient, addSupplier, updateSupplier, deleteSupplier,
    addInvoice, updateInvoice, deleteInvoices, setStatus: changeStatus, setDocStatus, changeStatus,
    markPaid, cancelPayment, duplicateInvoice,
    markReminded, snoozeReminder, unsnoozeReminder,
    addCatalogItem, updateCatalogItem, deleteCatalogItem, reorderCatalog, addMovement,
    addTemplate, updateTemplate, duplicateTemplate, deleteTemplate,
    restoreTrash, purgeTrash, updateSettings, importData, resetDemo,
    adminCreateUser, adminUpdateUser, adminDeleteUsers, adminRestoreUsers, adminResetPassword,
    adminSetPerm, adminPreset, adminClearAudit, pushAudit, setLocalUsers, setLocalPerms, localAudit,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [state, toasts, status, pending, lastSavedAt, resolveInvoice, notify, dismissToast, reload, clear]);

  useEffect(() => {
    setUnauthorizedHandler(() => { clear(); setStatus('unauthenticated'); });
  }, [clear]);

  return (
    <AppContext.Provider value={value}>
      {children}
      {IS_API && (status === 'loading' || pending > 0) && (
        <div className="sync-pill" role="status">
          <span className="sync-spin" />
          {status === 'loading' ? 'Chargement des données…' : `Synchronisation (${pending})`}
        </div>
      )}
      {IS_API && status === 'error' && (
        <div className="sync-pill sync-error" role="alert">
          Serveur injoignable
          <button type="button" onClick={reload}>Réessayer</button>
        </div>
      )}
    </AppContext.Provider>
  );
}