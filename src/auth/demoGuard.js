import { DEMO_MODE } from '../constants';

export const DEMO_MESSAGES = {
  bulk: 'Mode démo : actions groupées désactivées — traitez un seul élément à la fois.',
  users: 'Mode démo : gestion des comptes en lecture seule.',
  roles: 'Mode démo : la matrice de permissions est verrouillée.',
  password: 'Mode démo : mots de passe verrouillés — comptes partagés entre visiteurs.',
  profile: 'Mode démo : les profils sont en lecture seule.',
  purge: 'Mode démo : suppression définitive désactivée — la corbeille reste restaurable.',
  audit: 'Mode démo : purge du journal désactivée.',
  import: 'Mode démo : import / restauration désactivés.',
};

export const DEMO_LOCK_TITLE = 'Désactivé en mode démonstration';

export const demoRefusal = (key) => ({
  ok: false, demo: true,
  error: DEMO_MESSAGES[key] || 'Action désactivée en mode démonstration.',
});

export const isBulkBlocked = (count) => DEMO_MODE && count > 1;