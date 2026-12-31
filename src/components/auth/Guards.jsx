import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_META } from '../../auth/roles';
import Icon from '../ui/Icons';
import Forbidden from '../../pages/Forbidden';

export function RequireAuth({ children }) {
  const { currentUser } = useAuth();
  const location = useLocation();
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export function RequirePerm({ perm, children }) {
  const { can } = useAuth();
  if (!can(perm)) return <Forbidden />;
  return children;
}

export function Can({ perm, children, fallback = null }) {
  const { can } = useAuth();
  return can(perm) ? children : fallback;
}

export function RoleBadge({ role, size = 'md' }) {
  const meta = ROLE_META[role] || ROLE_META.staff;
  return (
    <span className={`role-chip role-${size}`} style={{ '--role': meta.color }}>
      <Icon name={meta.icon} size={size === 'sm' ? 12 : 14} />
      {meta.label}
    </span>
  );
}