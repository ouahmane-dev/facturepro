export const ACTIONS = {
  view: 'Consulter', create: 'Créer', edit: 'Modifier', delete: 'Supprimer',
  manage: 'Gérer', send: 'Envoyer', restore: 'Restaurer', purge: 'Purger',
};

export const MODULES = [
  { id: 'dashboard', label: 'Tableau de bord', icon: 'dashboard', actions: ['view'] },
  { id: 'devis', label: 'Devis', icon: 'invoice', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'proforma', label: 'Proformas', icon: 'invoice', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'invoices', label: 'Factures', icon: 'invoice', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'delivery', label: 'Bons de livraison', icon: 'box', actions: ['view', 'create', 'edit', 'manage'] },
  { id: 'creditnotes', label: 'Avoirs', icon: 'restore', actions: ['view', 'create', 'edit', 'manage'] },
  { id: 'purchases', label: 'Achats (BC / BR)', icon: 'book', actions: ['view', 'create', 'edit', 'manage'] },
  { id: 'payments', label: 'Paiements', icon: 'card', actions: ['view', 'manage'] },
  { id: 'reminders', label: 'Relances', icon: 'bell', actions: ['view', 'send'] },
  { id: 'clients', label: 'Clients', icon: 'clients', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'suppliers', label: 'Fournisseurs', icon: 'box', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'catalog', label: 'Catalogue & stock', icon: 'book', actions: ['view', 'edit'] },
  { id: 'templates', label: 'Modèles', icon: 'layers', actions: ['view', 'edit'] },
  { id: 'reports', label: 'Rapports', icon: 'chart', actions: ['view'] },
  { id: 'tax', label: 'TVA & déclarations', icon: 'percent', actions: ['view'] },
  { id: 'accounting', label: 'Export comptable', icon: 'sheet', actions: ['view'] },
  { id: 'trash', label: 'Corbeille', icon: 'trash', actions: ['view', 'restore', 'purge'] },
  { id: 'backups', label: 'Sauvegardes', icon: 'archive', actions: ['view', 'manage'] },
  { id: 'settings', label: 'Paramètres', icon: 'settings', actions: ['view', 'edit'] },
  { id: 'users', label: 'Utilisateurs', icon: 'user', actions: ['view', 'manage'] },
  { id: 'roles', label: 'Rôles & permissions', icon: 'shield', actions: ['view', 'manage'] },
  { id: 'audit', label: 'Journal d’activité', icon: 'history', actions: ['view'] },
];

export const ROLE_META = {
  superadmin: { id: 'superadmin', label: 'Super Admin', short: 'Développeur', icon: 'crown', color: '#D9A441', locked: true,
    description: 'Accès total à la plateforme : configuration, rôles, utilisateurs, données et outils développeur.' },
  admin: { id: 'admin', label: 'Administrateur', short: 'Direction', icon: 'shield', color: '#0E9F6E',
    description: 'Gestion complète de l’activité et des équipes. Ne peut pas modifier les rôles ni les comptes Super Admin.' },
  staff: { id: 'staff', label: 'Staff', short: 'Magasin / Vente', icon: 'box', color: '#2563EB',
    description: 'Opérations quotidiennes : stock, ventes, clients, factures. Pas d’accès aux finances ni à l’administration.' },
  comptable: { id: 'comptable', label: 'Aide-comptable', short: 'Finance', icon: 'percent', color: '#7C3AED',
    description: 'Suivi financier : paiements, relances, rapports, TVA et exports. Lecture seule sur le commercial.' },
};

export const ROLE_ORDER = ['superadmin', 'admin', 'staff', 'comptable'];

const all = () => Object.fromEntries(MODULES.map((m) => [m.id, [...m.actions]]));

export function buildDefaultPermissions() {
  const admin = all();
  admin.roles = ['view'];
  return {
    admin,
    staff: {
      dashboard: ['view'],
      devis: ['view', 'create', 'edit'],
      proforma: ['view', 'create', 'edit'],
      invoices: ['view', 'create', 'edit'],
      delivery: ['view', 'create', 'edit', 'manage'],
      creditnotes: ['view'],
      purchases: ['view'],
      payments: ['view'],
      reminders: ['view'],
      clients: ['view', 'create', 'edit'],
      suppliers: ['view'],
      catalog: ['view', 'edit'],
      templates: ['view', 'edit'],
      trash: ['view', 'restore'],
    },
    comptable: {
      dashboard: ['view'],
      devis: ['view'],
      proforma: ['view'],
      invoices: ['view'],
      delivery: ['view'],
      creditnotes: ['view', 'create', 'edit', 'manage'],
      purchases: ['view', 'create', 'edit', 'manage'],
      payments: ['view', 'manage'],
      reminders: ['view', 'send'],
      clients: ['view'],
      suppliers: ['view'],
      catalog: ['view'],
      templates: ['view'],
      reports: ['view'],
      tax: ['view'],
      accounting: ['view'],
    },
  };
}

export const hashPassword = (pw) => {
  let h = 5381;
  const s = `facturepro::${pw}`;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16).padStart(8, '0');
};

const iso = (daysAgo) => new Date(Date.now() - daysAgo * 86400000).toISOString();

export function buildUsers() {
  const pw = hashPassword('demo1234');
  return [
    { id: 'u1', name: 'Mustapha OUAHMANE', email: 'mustapha@mouahmane.com', role: 'superadmin', title: 'Développeur · Fondateur', phone: '+212 715 705 220', status: 'actif', passwordHash: pw, createdAt: iso(210), lastLogin: iso(0) },
    { id: 'u2', name: 'Salma ER-RAJI', email: 'admin@mouahmane.com', role: 'admin', title: 'Responsable administrative', phone: '+212 XX XX XX XX', status: 'actif', passwordHash: pw, createdAt: iso(160), lastLogin: iso(1) },
    { id: 'u3', name: 'Youssef ELAMRANI', email: 'staff@mouahmane.com', role: 'staff', title: 'Magasinier · Ventes', phone: '+212 XX XX XX XX', status: 'actif', passwordHash: pw, createdAt: iso(120), lastLogin: iso(2) },
    { id: 'u4', name: 'Nadia BOUTFLIQA', email: 'comptable@mouahmane.com', role: 'comptable', title: 'Aide-comptable', phone: '+212 XX XX XX XX', status: 'actif', passwordHash: pw, createdAt: iso(95), lastLogin: iso(3) },
    { id: 'u5', name: 'Karim Tazi', email: 'karim@mouahmane.com', role: 'staff', title: 'Livreur (saisonnier)', phone: '+212 XX XX XX XX', status: 'suspendu', passwordHash: pw, createdAt: iso(70), lastLogin: iso(28) },
  ];
}

export function seedAudit() {
  return [
    { id: 'a1', at: iso(0), userId: 'u1', userName: 'Mustapha OUAHMANE', action: 'login', detail: 'Connexion (session 30 j)', tone: 'success' },
    { id: 'a2', at: iso(1), userId: 'u2', userName: 'Salma Bennani', action: 'user_update', detail: 'Statut de Karim Tazi → suspendu', tone: 'warning' },
    { id: 'a3', at: iso(2), userId: 'u3', userName: 'Youssef El Amrani', action: 'login', detail: 'Connexion', tone: 'success' },
    { id: 'a4', at: iso(3), userId: 'u4', userName: 'Nadia Chraibi', action: 'login', detail: 'Connexion', tone: 'success' },
    { id: 'a5', at: iso(4), userId: 'u1', userName: 'Mustapha OUAHMANE', action: 'permissions_update', detail: 'Rôle Aide-comptable : accès Rapports accordé', tone: 'info' },
    { id: 'a6', at: iso(6), userId: 'u1', userName: 'Mustapha OUAHMANE', action: 'user_create', detail: 'Compte créé : Nadia Chraibi (Aide-comptable)', tone: 'info' },
  ];
}

export const AUDIT_META = {
  login: { label: 'Connexion', tone: 'success', icon: 'logout' },
  login_failed: { label: 'Échec connexion', tone: 'danger', icon: 'alert' },
  logout: { label: 'Déconnexion', tone: 'neutral', icon: 'logout' },
  user_create: { label: 'Compte créé', tone: 'info', icon: 'user' },
  user_update: { label: 'Compte modifié', tone: 'info', icon: 'edit' },
  user_delete: { label: 'Compte supprimé', tone: 'danger', icon: 'trash' },
  user_restore: { label: 'Compte restauré', tone: 'success', icon: 'restore' },
  role_change: { label: 'Rôle changé', tone: 'warning', icon: 'shield' },
  permissions_update: { label: 'Permissions', tone: 'warning', icon: 'key' },
  password_change: { label: 'Mot de passe', tone: 'info', icon: 'key' },
  password_reset: { label: 'MDP réinitialisé', tone: 'warning', icon: 'key' },
  profile_update: { label: 'Profil modifié', tone: 'info', icon: 'user' },
  audit_clear: { label: 'Journal purgé', tone: 'danger', icon: 'trash' },
};