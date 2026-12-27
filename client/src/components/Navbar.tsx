import { Link, useNavigate } from 'react-router-dom';
import { Gift, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        background: 'rgba(247, 249, 252, 0.92)',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div
        className="container navbar-inner"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 68,
          gap: 12,
        }}
      >
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '1.2rem',
          }}
        >
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Gift size={18} />
          </span>
          <span>Jonas & Mayra</span>
        </Link>

        <nav style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-secondary">
            Início
          </Link>
          <Link to="/presentes" className="btn btn-secondary">
            Presentes
          </Link>
          {!user ? (
            <>
              <Link to="/login" className="btn btn-secondary">
                Entrar
              </Link>
              <Link to="/register" className="btn btn-primary">
                Criar conta
              </Link>
            </>
          ) : (
            <>
              {user.role === 'ADMIN' ? (
                <Link to="/admin" className="btn btn-primary">
                  <ShieldCheck size={17} />
                  Painel Admin
                </Link>
              ) : (
                <Link to="/me" className="btn btn-secondary">
                  <UserIcon size={17} />
                  Meus Presentes
                </Link>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLogout}
                aria-label="Sair da conta"
              >
                <LogOut size={17} />
                Sair
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
