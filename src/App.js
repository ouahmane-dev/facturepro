import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RequirePerm } from './components/auth/Guards';
import Layout from './components/layout/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import DocumentList from './pages/DocumentList';
import DocumentDetail from './pages/DocumentDetail';
import DocumentEditor from './pages/DocumentEditor';
import Suppliers from './pages/Suppliers';
import Clients from './pages/Clients';
import Settings from './pages/Settings';
import Payments from './pages/Payments';
import Reminders from './pages/Reminders';
import Catalog from './pages/Catalog';
import Templates from './pages/Templates';
import Reports from './pages/Reports';
import TaxReport from './pages/TaxReport';
import AccountingExport from './pages/AccountingExport';
import Trash from './pages/Trash';
import Backups from './pages/Backups';
import Users from './pages/Users';
import Roles from './pages/Roles';
import Profile from './pages/Profile';
import AuditLog from './pages/AuditLog';
import Forbidden from './pages/Forbidden';
import { DOC_LIST } from './config/docTypes';

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <AuthProvider>
          <HashRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<RequireAuth><Layout /></RequireAuth>}>
                <Route index element={<RequirePerm perm="dashboard.view"><Dashboard /></RequirePerm>} />

                {DOC_LIST.map((cfg) => (
                  <Route key={cfg.id} path={cfg.route}>
                    <Route index element={<RequirePerm perm={`${cfg.perm}.view`}><DocumentList /></RequirePerm>} />
                    <Route path="nouveau" element={<RequirePerm perm={`${cfg.perm}.create`}><DocumentEditor /></RequirePerm>} />
                    <Route path=":id" element={<RequirePerm perm={`${cfg.perm}.view`}><DocumentDetail /></RequirePerm>} />
                    <Route path=":id/modifier" element={<RequirePerm perm={`${cfg.perm}.edit`}><DocumentEditor /></RequirePerm>} />
                  </Route>
                ))}

                <Route path="factures/nouvelle" element={<Navigate to="/factures/nouveau" replace />} />
                <Route path="devis/nouvelle" element={<Navigate to="/devis/nouveau" replace />} />

                <Route path="fournisseurs" element={<RequirePerm perm="suppliers.view"><Suppliers /></RequirePerm>} />
                <Route path="paiements" element={<RequirePerm perm="payments.view"><Payments /></RequirePerm>} />
                <Route path="relances" element={<RequirePerm perm="reminders.view"><Reminders /></RequirePerm>} />
                <Route path="clients" element={<RequirePerm perm="clients.view"><Clients /></RequirePerm>} />
                <Route path="catalogue" element={<RequirePerm perm="catalog.view"><Catalog /></RequirePerm>} />
                <Route path="modeles" element={<RequirePerm perm="templates.view"><Templates /></RequirePerm>} />
                <Route path="rapports" element={<RequirePerm perm="reports.view"><Reports /></RequirePerm>} />
                <Route path="tva" element={<RequirePerm perm="tax.view"><TaxReport /></RequirePerm>} />
                <Route path="export" element={<RequirePerm perm="accounting.view"><AccountingExport /></RequirePerm>} />
                <Route path="corbeille" element={<RequirePerm perm="trash.view"><Trash /></RequirePerm>} />
                <Route path="sauvegardes" element={<RequirePerm perm="backups.view"><Backups /></RequirePerm>} />
                <Route path="parametres" element={<RequirePerm perm="settings.view"><Settings /></RequirePerm>} />
                <Route path="utilisateurs" element={<RequirePerm perm="users.view"><Users /></RequirePerm>} />
                <Route path="roles" element={<RequirePerm perm="roles.view"><Roles /></RequirePerm>} />
                <Route path="journal" element={<RequirePerm perm="audit.view"><AuditLog /></RequirePerm>} />
                <Route path="profil" element={<Profile />} />
                <Route path="403" element={<Forbidden />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </HashRouter>
        </AuthProvider>
      </AppProvider>
    </ToastProvider>
  );
}