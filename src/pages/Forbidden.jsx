import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from '../components/auth/Guards';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icons';
import '../styles/auth.css';

export default function Forbidden() {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  return (
    <div className="forbidden">
      <div className="forbidden-card">
        <span className="forbidden-icon"><Icon name="lock" size={34} /></span>
        <span className="forbidden-code">403</span>
        <h2>Accès restreint</h2>
        <p>Votre profil ne dispose pas des permissions nécessaires pour cette page.
          Contactez un administrateur si vous pensez qu’il s’agit d’une erreur.</p>
        {currentUser && <div className="forbidden-role">Connecté en tant que <strong>{currentUser.name}</strong> <RoleBadge role={currentUser.role} size="sm" /></div>}
        <div className="actions-row forbidden-actions">
          <Button icon="back" onClick={() => navigate('/')}>Tableau de bord</Button>
          <Button variant="secondary" icon="user" onClick={() => navigate('/profil')}>Mon profil</Button>
        </div>
      </div>
    </div>
  );
}