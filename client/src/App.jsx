import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, SettingsProvider, useAuth } from './context';
import Layout from './Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Stock from './pages/Stock';
import Billing from './pages/Billing';
import Bills from './pages/Bills';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Admins from './pages/Admins';
import ChangePassword from './pages/ChangePassword';

function PrivateRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

function ModuleRoute({ permission, children, superOnly = false }) {
  const { user } = useAuth();
  if (user?.role === 'superadmin') return children;
  if (superOnly || !(user?.permissions || []).includes(permission)) return <div className="access-denied"><h2>Access not enabled</h2><p>Ask your super admin to grant this module permission.</p></div>;
  return children;
}
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user?.role === 'superadmin' ? '/dashboard' : '/billing'} replace />;
}

function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (user) return <Navigate to="/" replace />;
  return <Login />;
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <Routes>
          <Route path="/login" element={<GuestRoute />} />
          <Route element={<PrivateRoute />}>
            <Route index element={<HomeRedirect />} />
            <Route path="dashboard" element={<ModuleRoute superOnly><Dashboard /></ModuleRoute>} />
            <Route path="products" element={<ModuleRoute superOnly><Products /></ModuleRoute>} />
            <Route path="stock" element={<ModuleRoute permission="stock"><Stock /></ModuleRoute>} />
            <Route path="billing" element={<ModuleRoute permission="billing"><Billing /></ModuleRoute>} />
            <Route path="bills" element={<ModuleRoute permission="sales"><Bills /></ModuleRoute>} />
            <Route path="reports" element={<ModuleRoute permission="sales"><Reports /></ModuleRoute>} />
            <Route path="settings" element={<ModuleRoute superOnly><Settings /></ModuleRoute>} />
            <Route path="admins" element={<ModuleRoute superOnly><Admins /></ModuleRoute>} />
            <Route path="change-password" element={<ModuleRoute permission="password"><ChangePassword /></ModuleRoute>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SettingsProvider>
    </AuthProvider>
  );
}
