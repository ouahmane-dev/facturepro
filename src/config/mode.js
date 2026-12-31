const raw = (process.env.REACT_APP_DATA_MODE || 'demo').trim().toLowerCase();

export const DATA_MODE = raw === 'api' ? 'api' : 'demo';
export const IS_API = DATA_MODE === 'api';
export const DEMO_MODE = !IS_API;
export const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:4000').replace(/\/$/, '');
export const APP_LABEL = IS_API ? 'Instance privée' : 'Démonstration publique';