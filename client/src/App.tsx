import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { GuestPanelPage } from './pages/GuestPanelPage';
import { AdminPanelPage } from './pages/AdminPanelPage';

function RequireAuth({
  children,
  role,
}: {
  children: ReactNode;
  role?: 'ADMIN' | 'GUEST';
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="container" style={{ padding: 40, color: 'var(--text-muted)' }}>
        Carregando...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/me'} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/presentes" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/me"
          element={
            <RequireAuth>
              <GuestPanelPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth role="ADMIN">
              <AdminPanelPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
