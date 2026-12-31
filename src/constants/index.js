export { DOC_TYPES, DOC_LIST, SALES_TYPES, PURCHASE_TYPES } from '../config/docTypes';
export { DEMO_MODE, IS_API, DATA_MODE, API_URL, APP_LABEL } from '../config/mode';

export const APP_NAME = 'FacturePro';
export const APP_VERSION = '2.0.0';
export const STORAGE_KEY = 'facturepro.stock.v2';
export const VIEWS_KEY = 'facturepro.views.v1';
export const NAV_KEY = 'facturepro.nav.v1';
export const BACKUPS_KEY = 'facturepro.backups.v1';
export const USERS_KEY = 'facturepro.users.v1';
export const ROLES_KEY = 'facturepro.roles.v2';
export const SESSION_KEY = 'facturepro.session.v2';
export const AUDIT_KEY = 'facturepro.audit.v1';

export const DEMO_PASSWORD = 'demo1234';

export const STATUSES = { BROUILLON: 'brouillon', ENVOYEE: 'envoyee', PAYEE: 'payee' };

export const STATUS_META = {
  brouillon: { label: 'Brouillon', tone: 'neutral' },
  envoyee: { label: 'Envoyée', tone: 'info' },
  payee: { label: 'Payée', tone: 'success' },
  retard: { label: 'En retard', tone: 'danger' },
  converti: { label: 'Converti', tone: 'success' },
};

export const DEVIS_STATUS_LABEL = { brouillon: 'Brouillon', envoyee: 'Envoyé', converti: 'Converti' };

export const CURRENCIES = ['MAD', 'EUR', 'USD'];
export const TERMS_OPTIONS = [0, 7, 15, 30, 45, 60, 90, 120];
export const PAYMENT_METHODS = ['Virement bancaire', 'Chèque', 'Espèces', 'Carte bancaire', 'CMI en ligne'];
export const CATALOG_CATEGORIES = ['Informatique', 'Périphériques', 'Impression', 'Consommables', 'Mobilier', 'Réseau'];