// Header.jsx
import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useResolvedPath } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LogoProvincial from '../multimedia/Logo_Provicional.png';
import '../CSS/Header.css';

const API_BASE = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");

// Hook: isMobile con matchMedia
function useIsMobile(breakpoint = 768) {
  const mq = `(max-width: ${breakpoint}px)`;
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(mq).matches : false
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(mq);
    const onChange = (e) => setIsMobile(e.matches);
    try { mql.addEventListener("change", onChange); } catch { mql.addListener(onChange); }
    return () => {
      try { mql.removeEventListener("change", onChange); } catch { mql.removeListener(onChange); }
    };
  }, [mq]);
  return isMobile;
}

// Evita navegar si ya estás en la misma URL
function SafeNavLink({ to, className = '', end = false, onClick, children, ...rest }) {
  const location = useLocation();
  const resolved = useResolvedPath(to);
  const isSame =
    location.pathname === resolved.pathname &&
    location.search === resolved.search &&
    location.hash === resolved.hash;

  const handleClick = (e) => {
    if (isSame) {
      e.preventDefault();
      e.stopPropagation();
    }
    onClick?.(e);
  };

  return (
    <NavLink
      to={to}
      end={end}
      onClick={handleClick}
      className={({ isActive }) => `${className} ${isActive ? 'active' : ''}`.trim()}
      {...rest}
    >
      {children}
    </NavLink>
  );
}

const Header = () => {
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isAdminDropdownOpen, setAdminDropdownOpen] = useState(false);
  const isMobile = useIsMobile(768);
  const location = useLocation();

  // saber si estoy en /login
  const isLoginPage = location.pathname === "/login";

  const [courseFlags, setCourseFlags] = useState(null);
  const { user, logout, currentRole, switchRole } = useAuth();

  const dropdownRef = useRef(null);
  const avatarRef = useRef(null);
  const adminDropdownRef = useRef(null);

  const toggleDropdown = () => setDropdownOpen(v => !v);
  const toggleMenu = () => setMenuOpen(v => !v);
  const toggleAdminDropdown = () => setAdminDropdownOpen(v => !v);

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    setMenuOpen(false);
  };

  const handleRoleChange = (roleId, roleName) => {
    if (switchRole) switchRole(roleId, roleName);
    setDropdownOpen(false);
  };

  const handleLinkClick = () => {
    setMenuOpen(false);
    setDropdownOpen(false);
    setAdminDropdownOpen(false);
  };

  const getUserName = () => {
    if (user?.nombres && user?.apellidos) return `${user.apellidos} ${user.nombres}`;
    if (user?.email) return user.email;
    return 'Usuario';
  };

  const getCurrentRoleName = () => {
    if (currentRole) return currentRole;
    if (user?.roles && user.roles.length > 0) return user.roles[0].nombre || user.roles[0];
    return '';
  };

  const isAdmin = () => {
    const roleName = (getCurrentRoleName() || '').toLowerCase();
    return roleName === 'administrador' || roleName === 'admin';
  };

  const getRoleColor = (roleName) => {
    const roleColors = { 'administrador': '#FF9800', 'docente': '#4CAF50', 'estudiante': '#2196F3' };
    return roleColors[(roleName || '').toLowerCase()] || '#6c757d';
  };

  const shouldShowRoleSelector = () => {
    if (!user?.roles || user.roles.length <= 1) return false;
    if (user.roles.length === 1 && (user.roles[0].nombre === 'estudiante' || user.roles[0] === 'estudiante')) return false;
    return true;
  };

  const adminMenuItems = [
    { path: '/admin', icon: '📊', label: 'Dashboard' },
    { path: '/admin/usuarios', icon: '👥', label: 'Gestionar Usuarios' },
    { path: '/admin/cursos', icon: '📚', label: 'Gestionar Cursos' },
    { path: '/admin/docentes', icon: '👨‍🏫', label: 'Gestionar Docentes' },
    { path: '/admin/examenes', icon: '📄', label: 'Exámenes / Tests' },
    { path: '/admin/estudiantes', icon: '🎓', label: 'Gestionar Estudiantes' },
    { path: '/admin/tienda', icon: '🏪', label: 'Gestionar Tienda' },
    { divider: true },
    { path: '/admin/reportes', icon: '📈', label: 'Reportes' },
    { path: '/admin/configuracion', icon: '⚙️', label: 'Configuración' }
  ];

  // Clic fuera de dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          avatarRef.current && !avatarRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (adminDropdownRef.current && !adminDropdownRef.current.contains(event.target)) {
        setAdminDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Bloquear scroll body con menú móvil abierto
  useEffect(() => {
    if (!isMobile) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = isMenuOpen ? 'hidden' : original || '';
    return () => { document.body.style.overflow = original || ''; };
  }, [isMenuOpen, isMobile]);

  const getAvatarSrc = () => {
    const a = user?.avatar;
    if (!a) return null;
    if (typeof a === "object" && a.url) return a.url;
    if (typeof a === "string" && (/^https?:\/\//i.test(a) || a.startsWith("data:") || a.startsWith("/"))) return a;
    const raw = String(a).trim();
    const hasExt = /\.(png|jpg|jpeg|webp|gif)$/i.test(raw);
    const idOrName = encodeURIComponent(hasExt ? raw.replace(/\.(png|jpg|jpeg|webp|gif)$/i, "") : raw);
    const ext = hasExt ? raw.match(/\.(png|jpg|jpeg|webp|gif)$/i)[0] : ".png";
    const cacheBuster = user?.updated_at ? `?t=${encodeURIComponent(user.updated_at)}` : "";
    return `${API_BASE}/uploads/perfiles/${idOrName}${ext}${cacheBuster}`;
  };

  const getInitials = () => {
    const base = getUserName();
    const parts = String(base).trim().split(/\s+/).slice(0, 2);
    return parts.map(p => p[0]?.toUpperCase() || "").join("") || (user?.email?.[0]?.toUpperCase() || "U");
  };

  // Rutas según curso
  const pathParts = location.pathname.split('/').filter(Boolean);
  const inCourse = pathParts[0] === 'curso' && !!pathParts[1];
  const currentCodigoCurso = inCourse ? pathParts[1] : null;
  const homeHref = inCourse ? `/curso/${currentCodigoCurso}` : '/';
  const helpHref = inCourse ? `/curso/${currentCodigoCurso}/ayuda` : '/ayuda';

  // Flags de curso
  useEffect(() => {
    if (!inCourse || !currentCodigoCurso) { setCourseFlags(null); return; }
    const state = location.state;
    if (state && (state.examEligible != null || state.completedCourse != null)) {
      const flags = {
        examEligible: Boolean(state.examEligible),
        completedCourse: Boolean(state.completedCourse),
        minRequired: state.minRequired,
        progress: state.progress,
      };
      setCourseFlags(flags);
      try { sessionStorage.setItem(`courseFlags:${currentCodigoCurso}`, JSON.stringify(flags)); } catch {}
      return;
    }
    try {
      const raw = sessionStorage.getItem(`courseFlags:${currentCodigoCurso}`);
      if (raw) { setCourseFlags(JSON.parse(raw)); return; }
    } catch {}
    setCourseFlags(null);
  }, [inCourse, currentCodigoCurso, location.state]);

  const navAlign = 'left';

  const avatarNode = (() => {
    const src = getAvatarSrc();
    if (src) {
      return (
        <img
          ref={avatarRef}
          src={src}
          alt="Perfil"
          className="avatar"
          onClick={toggleDropdown}
          aria-haspopup="menu"
          aria-expanded={isDropdownOpen}
        />
      );
    }
    return (
      <button
        ref={avatarRef}
        className="avatar avatar-fallback"
        onClick={toggleDropdown}
        aria-haspopup="menu"
        aria-expanded={isDropdownOpen}
        title={getUserName()}
      >
        {getInitials()}
      </button>
    );
  })();

  return (
    <header className="header">
      {/* Overlay móvil debajo del menú */}
      {isMobile && (
        <div
          className={`nav-overlay ${isMenuOpen ? "show" : ""}`}
          onClick={() => setMenuOpen(false)}
          aria-hidden={!isMenuOpen}
        />
      )}

      <nav className="nav">
        <div className="logo">
          <SafeNavLink to="/" onClick={handleLinkClick}>
            <img src={LogoProvincial} alt="Logo Universidad" className="university-logo" />
          </SafeNavLink>
        </div>

        <div
          id="primary-navigation"
          className={`nav-links ${isMobile ? 'mobile' : 'desktop'} ${isMenuOpen ? 'show' : ''} align-${navAlign}`}
        >
          {/* Oculta "Inicio" SOLO en /login */}
          {!isLoginPage && (
            <SafeNavLink to={homeHref} end onClick={handleLinkClick} className="pill-link">
              <span className="pill-label">{inCourse ? 'Autoaprendizaje' : 'Inicio'}</span>
              <span className="pill-underline" />
            </SafeNavLink>
          )}

          {user && (
            <SafeNavLink
              to={inCourse ? `/curso/${currentCodigoCurso}/store` : "/store"}
              onClick={handleLinkClick}
              className="pill-link"
            >
              <span className="pill-label">Tienda</span>
              <span className="pill-underline" />
            </SafeNavLink>
          )}

          <SafeNavLink to={helpHref || "/ayuda"} onClick={handleLinkClick} className="pill-link">
            <span className="pill-label">Preguntas</span>
            <span className="pill-underline" />
          </SafeNavLink>

          {user && (
            <>
              {inCourse && courseFlags?.examEligible && (
                <SafeNavLink
                  to={`/curso/${currentCodigoCurso}/examen`}
                  onClick={handleLinkClick}
                  className="pill-link"
                >
                  <span className="pill-label">Examen</span>
                  <span className="pill-underline" />
                </SafeNavLink>
              )}

              {isAdmin() && (
                <div className="admin-nav-dropdown" ref={adminDropdownRef}>
                  <button
                    className={`admin-nav-button ${isAdminDropdownOpen ? 'active' : ''}`}
                    onClick={toggleAdminDropdown}
                    aria-expanded={isAdminDropdownOpen}
                    aria-controls="admin-dropdown-menu"
                  >
                    <span className="admin-icon">⚙️</span>
                    <span className="admin-text">Administración</span>
                    <span className={`dropdown-arrow ${isAdminDropdownOpen ? 'open' : ''}`}>▼</span>
                  </button>

                  {isAdminDropdownOpen && (
                    <div id="admin-dropdown-menu" className="admin-dropdown" role="menu">
                      <div className="admin-items">
                        {adminMenuItems.map((item, index) => {
                          if (item.divider) return <div key={`div-${index}`} className="admin-dropdown-divider" />;
                          return (
                            <SafeNavLink
                              key={item.path}
                              to={item.path}
                              onClick={() => { handleLinkClick(); setAdminDropdownOpen(false); }}
                              className="admin-dropdown-item"
                              end
                            >
                              <span className="admin-item-icon">{item.icon}</span>
                              <div className="admin-item-content">
                                <span className="admin-item-label">{item.label}</span>
                              </div>
                            </SafeNavLink>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* botón "Iniciar sesión" en menú móvil (si no hay user y no estamos en /login) */}
          {isMobile && !user && !isLoginPage && (
            <SafeNavLink to="/login" className="login-button-mobile" onClick={handleLinkClick}>
              Iniciar sesión
            </SafeNavLink>
          )}
        </div>

        <div className="header-right">
          {isMobile && (
            <button
              className={`hamburger ${isMenuOpen ? 'open' : ''}`}
              onClick={toggleMenu}
              aria-label="Abrir menú"
              aria-expanded={isMenuOpen}
              aria-controls="primary-navigation"
            >
              <span className="line" /><span className="line" /><span className="line" />
            </button>
          )}

          <div className="profile">
            {user ? (
              <>
                {!isMobile && (
                  <div className="user-info">
                    <div className="name">{getUserName()}</div>
                    {shouldShowRoleSelector() && (
                      <div className="current-role" style={{ color: getRoleColor(getCurrentRoleName()) }}>
                        {getCurrentRoleName()}
                      </div>
                    )}
                  </div>
                )}

                {avatarNode}

                {isDropdownOpen && (
                  <div ref={dropdownRef} className="dropdown">
                    <div className="dropdown-header">
                      {getAvatarSrc() ? (
                        <img src={getAvatarSrc()} alt="Perfil" className="dropdown-avatar" />
                      ) : (
                        <div className="dropdown-avatar dropdown-avatar-fallback">{getInitials()}</div>
                      )}
                      <div className="dropdown-info">
                        <div className="dropdown-name">{getUserName()}</div>
                        <div className="dropdown-email">{user?.email}</div>
                        <div className="current-role-display">
                          <span className="role-label">Rol activo:</span>
                          <span
                            className="current-role-badge"
                            style={{ backgroundColor: getRoleColor(getCurrentRoleName()), color: 'white' }}
                          >
                            {getCurrentRoleName()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {shouldShowRoleSelector() && (
                      <div className="role-selector">
                        <div className="role-selector-header">
                          <span className="role-selector-icon">🔄</span>Cambiar rol
                        </div>
                        <div className="role-options">
                          {user.roles.map((role, index) => {
                            const roleName = role.nombre || role;
                            const roleId = role.id || index;
                            const isCurrentRole = roleName.toLowerCase() === getCurrentRoleName().toLowerCase();
                            return (
                              <button
                                key={roleId}
                                className={`role-option ${isCurrentRole ? 'active' : ''}`}
                                onClick={() => handleRoleChange(roleId, roleName)}
                                disabled={isCurrentRole}
                                style={{
                                  borderColor: isCurrentRole ? getRoleColor(roleName) : 'transparent',
                                  backgroundColor: isCurrentRole ? `${getRoleColor(roleName)}15` : 'transparent'
                                }}
                              >
                                <span className="role-indicator" style={{ backgroundColor: getRoleColor(roleName) }}></span>
                                <span className="role-name">{roleName}</span>
                                {isCurrentRole && <span className="role-check">✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="dropdown-divider"></div>

                    <SafeNavLink to="/perfil" className="dropdown-button" onClick={() => setDropdownOpen(false)} end>
                      <span className="dropdown-icon">👤</span>Ver perfil
                    </SafeNavLink>

                    {isAdmin() && (
                      <SafeNavLink to="/admin" className="dropdown-button admin-button" onClick={() => setDropdownOpen(false)} end>
                        <span className="dropdown-icon">📊</span>Dashboard Admin
                      </SafeNavLink>
                    )}

                    <button className="dropdown-button logout-button" onClick={handleLogout}>
                      <span className="dropdown-icon">🚪</span>Cerrar sesión
                    </button>
                  </div>
                )}
              </>
            ) : (
              // botón login en desktop (si no es móvil, no hay user y no estamos en /login)
              (!isMobile && !isLoginPage) && (
                <SafeNavLink to="/login" className="login-button">
                  Iniciar sesión
                </SafeNavLink>
              )
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
