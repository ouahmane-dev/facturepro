import { useLocation, useNavigate } from 'react-router-dom';
import Button from '../ui/Button';
import Icon from '../ui/Icons';
import UserMenu from './UserMenu';
import { Can } from '../auth/Guards';
import { DOC_TYPES } from '../../constants';
import '../../styles/command.css';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const staticTitles = [
  [/^\/$/, 'Tableau de bord'],
  [/^\/paiements/, 'Paiements'],
  [/^\/relances/, 'Relances'],
  [/^\/clients/, 'Clients'],
  [/^\/fournisseurs/, 'Fournisseurs'],
  [/^\/catalogue/, 'Catalogue & stock'],
  [/^\/modeles/, 'Modèles'],
  [/^\/rapports/, 'Rapports'],
  [/^\/tva/, 'TVA & déclarations'],
  [/^\/export/, 'Export comptable'],
  [/^\/corbeille/, 'Corbeille'],
  [/^\/sauvegardes/, 'Sauvegardes'],
  [/^\/parametres/, 'Paramètres'],
  [/^\/utilisateurs/, 'Utilisateurs'],
  [/^\/roles/, 'Rôles & permissions'],
  [/^\/journal/, 'Journal d’activité'],
  [/^\/profil/, 'Mon profil'],
];

export default function Header({ onMenu, onSearch }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const seg = pathname.split('/').filter(Boolean)[0];
  const docCfg = Object.values(DOC_TYPES).find((d) => d.route === seg);
  const title = docCfg
    ? (pathname.endsWith('/nouveau') ? docCfg.createLabel
      : pathname.endsWith('/modifier') ? `Modifier — ${docCfg.label}`
      : seg && pathname.split('/').filter(Boolean).length > 1 ? docCfg.label
      : `${docCfg.label}s`)
    : (staticTitles.find(([re]) => re.test(pathname)) || [null, 'FacturePro'])[1];
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <header className="header">
      <button type="button" className="icon-btn hamburger" onClick={onMenu} aria-label="Ouvrir le menu"><Icon name="menu" /></button>
      <div className="header-title"><h1>{title}</h1><small>{today}</small></div>
      <div className="header-actions">
        <button type="button" className="header-search" onClick={onSearch} aria-label="Recherche rapide">
          <Icon name="search" size={15} /><kbd>{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        {docCfg ? (
          <Can perm={`${docCfg.perm}.create`}>
            <Button icon="plus" onClick={() => navigate(`/${docCfg.route}/nouveau`)}>{docCfg.createLabel}</Button>
          </Can>
        ) : (
          <Can perm="invoices.create">
            <Button icon="plus" onClick={() => navigate('/factures/nouveau')}>Nouvelle facture</Button>
          </Can>
        )}
        <UserMenu />
      </div>
    </header>
  );
}