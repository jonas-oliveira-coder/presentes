import { Link, NavLink, useNavigate } from 'react-router-dom';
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
        background: 'rgba(247, 249, 252, 0.94)',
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
          minHeight: 64,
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
            fontSize: '1.35rem',
            letterSpacing: '0.02em',
          }}
        >
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Gift size={17} />
          </span>
          <span>Jonas &amp; Mayra</span>
        </Link>

        <nav
          className="navbar-links"
          style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `nav-link ${isActive ? 'nav-link-active' : ''}`
            }
          >
            Início
          </NavLink>
          <NavLink
            to="/presentes"
            className={({ isActive }) =>
              `nav-link ${isActive ? 'nav-link-active' : ''}`
            }
          >
            Presentes
          </NavLink>

          {!user ? (
            <Link
              to="/login"
              className="btn btn-primary"
              style={{ minHeight: 36, padding: '0 14px', fontSize: '0.88rem' }}
            >
              Entrar
            </Link>
          ) : (
            <>
              {user.role === 'ADMIN' ? (
                <Link
                  to="/admin"
                  className="btn btn-primary"
                  style={{ minHeight: 36, padding: '0 12px', fontSize: '0.86rem' }}
                >
                  <ShieldCheck size={15} />
                  Admin
                </Link>
              ) : (
                <Link
                  to="/me"
                  className="nav-link"
                >
                  <UserIcon size={15} />
                  Minha área
                </Link>
              )}
              <button
                type="button"
                className="nav-link"
                onClick={handleLogout}
                aria-label="Sair da conta"
                style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
              >
                <LogOut size={15} />
                Sair
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
