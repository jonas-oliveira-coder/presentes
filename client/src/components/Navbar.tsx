import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Gift,
  Home,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    navigate('/');
  }

  const themeLabel = theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro';

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: 'var(--header-bg)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-subtle)',
        transition: 'background-color var(--duration-normal) var(--ease-out)',
      }}
    >
      <div
        className="container"
        style={{
          position: 'relative',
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
              width: 36,
              height: 36,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Gift size={18} />
          </span>
          <span>Jonas &amp; Mayra</span>
        </Link>

        {/* Desktop navigation */}
        <nav className="navbar-desktop-links" aria-label="Navegação principal">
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

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {!user ? (
            <Link
              to="/login"
              className="btn btn-primary"
              style={{ minHeight: 38, padding: '0 16px', fontSize: '0.88rem' }}
            >
              Entrar
            </Link>
          ) : (
            <>
              {user.role === 'ADMIN' ? (
                <Link
                  to="/admin"
                  className="btn btn-primary"
                  style={{ minHeight: 38, padding: '0 14px', fontSize: '0.88rem' }}
                >
                  <ShieldCheck size={15} />
                  Painel Admin
                </Link>
              ) : (
                <Link to="/me" className="nav-link">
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

        {/* Mobile actions: Theme toggle + Hamburger */}
        <div className="navbar-mobile-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile animated drawer */}
        {menuOpen && (
          <>
            <div
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              style={{
                position: 'fixed',
                inset: 0,
                top: 64,
                background: 'rgba(0, 0, 0, 0.45)',
                zIndex: 35,
              }}
            />
            <nav
              id="mobile-nav-drawer"
              className="mobile-drawer"
              aria-label="Menu móvel"
              style={{ zIndex: 40 }}
            >
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'nav-link-active' : ''}`
                }
                style={{ padding: '12px 14px' }}
              >
                <Home size={16} />
                Início
              </NavLink>
              <NavLink
                to="/presentes"
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'nav-link-active' : ''}`
                }
                style={{ padding: '12px 14px' }}
              >
                <Gift size={16} />
                Lista de Presentes
              </NavLink>

            {!user ? (
              <Link
                to="/login"
                className="btn btn-primary"
                style={{ marginTop: 4 }}
              >
                Entrar / Criar conta
              </Link>
            ) : (
              <>
                {user.role === 'ADMIN' ? (
                  <Link
                    to="/admin"
                    className="btn btn-primary"
                    style={{ marginTop: 4 }}
                  >
                    <ShieldCheck size={16} />
                    Painel Admin
                  </Link>
                ) : (
                  <NavLink
                    to="/me"
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'nav-link-active' : ''}`
                    }
                    style={{ padding: '12px 14px' }}
                  >
                    <UserIcon size={16} />
                    Minha área (Presença &amp; Presentes)
                  </NavLink>
                )}
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleLogout}
                  style={{ marginTop: 4 }}
                >
                  <LogOut size={16} />
                  Sair da conta
                </button>
              </>
            )}
          </nav>
          </>
        )}
      </div>
    </header>
  );
}
