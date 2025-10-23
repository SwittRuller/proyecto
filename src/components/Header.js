// Header.jsx
import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useResolvedPath } from 'react-router-dom'; // 👈 usa NavLink + useResolvedPath
import { useAuth } from '../context/AuthContext';
import LogoProvincial from '../multimedia/Logo_Provicional.png'
import '../CSS/Header.css';


const API_BASE =
  (process.env.REACT_APP_API_URL)
    .replace(/\/+$/, "");


// 👇 Evita navegar si ya estás en la misma URL
function SafeNavLink({ to, className = '', end = false, onClick, children, ...rest }) {
  const location = useLocation();
  const resolved = useResolvedPath(to);

  const isSame =
    location.pathname === resolved.pathname &&
    location.search === resolved.search &&
    location.hash === resolved.hash;

  const handleClick = (e) => {
    // Si ya estamos en la misma URL, cancelamos la navegación
    if (isSame) {
      e.preventDefault();
      e.stopPropagation();
    }
    onClick?.(e);
  };

  // Usa NavLink para la clase "active" automática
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
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const location = useLocation();

  // Flags traídos desde CourseList (location.state o sessionStorage)
  const [courseFlags, setCourseFlags] = useState(null);


  const { user, logout, currentRole, switchRole } = useAuth();

  const dropdownRef = useRef(null);
  const avatarRef = useRef(null);
  const adminDropdownRef = useRef(null);

  const toggleDropdown = () => setDropdownOpen(!isDropdownOpen);
  const toggleMenu = () => setMenuOpen(!isMenuOpen);
  const toggleAdminDropdown = () => setAdminDropdownOpen(!isAdminDropdownOpen);

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    setMenuOpen(false);
  };

  const handleRoleChange = (roleId, roleName) => {
    if (switchRole) {
      const success = switchRole(roleId, roleName);
      if (success) console.log(`Rol cambiado a: ${roleName}`);
    }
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
    const roleName = getCurrentRoleName().toLowerCase();
    return roleName === 'administrador' || roleName === 'admin';
  };

  const getRoleColor = (roleName) => {
    const roleColors = { 'administrador': '#FF9800', 'docente': '#4CAF50', 'estudiante': '#2196F3' };
    return roleColors[roleName.toLowerCase()] || '#6c757d';
  };

  const shouldShowRoleSelector = () => {
    if (!user?.roles || user.roles.length <= 1) return false;
    if (user.roles.length === 1 && (user.roles[0].nombre === 'estudiante' || user.roles[0] === 'estudiante')) {
      return false;
    }
    return true;
  };

  const adminMenuItems = [
    { path: '/admin', icon: '📊', label: 'Dashboard' },
    { path: '/admin/usuarios', icon: '👥', label: 'Gestionar Usuarios' },
    { path: '/admin/cursos', icon: '📚', label: 'Gestionar Cursos' },
    { path: '/admin/docentes', icon: '👨‍🏫', label: 'Gestionar Docentes' },
    { path: '/admin/examenes', icon: '📄', label: 'Gestionar Examenes/Tests' },
    { path: '/admin/estudiantes', icon: '🎓', label: 'Gestionar Estudiantes' },
    { path: '/admin/tienda', icon: '🏪', label: 'Gestionar Tienda' },
    { divider: true },
    { path: '/admin/reportes', icon: '📈', label: 'Reportes' },
    { path: '/admin/configuracion', icon: '⚙️', label: 'Configuración' }
  ];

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

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) setMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getAvatarSrc = () => {
    const a = user?.avatar;

    // Si no hay avatar, retornar null
    if (!a) return null;

    // Si avatar es un objeto con url, usarla directamente
    if (typeof a === "object" && a.url) {
      return a.url;
    }

    // Fallback: Si viene como string con URL completa
    if (typeof a === "string" && (/^https?:\/\//i.test(a) || a.startsWith("data:") || a.startsWith("/"))) {
      return a;
    }

    // Fallback: construir URL desde id/nombre
    const raw = String(a).trim();
    const hasExt = /\.(png|jpg|jpeg|webp|gif)$/i.test(raw);
    const idOrName = encodeURIComponent(hasExt ? raw.replace(/\.(png|jpg|jpeg|webp|gif)$/i, "") : raw);
    const ext = hasExt ? raw.match(/\.(png|jpg|jpeg|webp|gif)$/i)[0] : ".png";

    const cacheBuster = user?.updated_at ? `?t=${encodeURIComponent(user.updated_at)}` : "";

    return `${API_BASE}/uploads/perfiles/${idOrName}${ext}${cacheBuster}`;
  };

  // Detectar si estamos dentro de /curso/:codigoCurso/...
  const pathParts = location.pathname.split('/').filter(Boolean);
  const inCourse = pathParts[0] === 'curso' && !!pathParts[1];
  const currentCodigoCurso = inCourse ? pathParts[1] : null;
  const homeHref = inCourse ? `/curso/${currentCodigoCurso}` : '/';
  const helpHref = inCourse ? `/curso/${currentCodigoCurso}/ayuda` : '/ayuda';

  useEffect(() => {
    // Si no estamos en /curso/:codigoCurso limpiamos
    if (!inCourse || !currentCodigoCurso) {
      setCourseFlags(null);
      return;
    }

    // 1) Intentar con location.state (si la navegación vino desde CourseList)
    const state = location.state;
    if (state && (state.examEligible != null || state.completedCourse != null)) {
      const flags = {
        examEligible: Boolean(state.examEligible),
        completedCourse: Boolean(state.completedCourse),
        minRequired: state.minRequired,
        progress: state.progress,
      };
      setCourseFlags(flags);
      // Persistimos para recargas y subrutas
      try {
        sessionStorage.setItem(`courseFlags:${currentCodigoCurso}`, JSON.stringify(flags));
      } catch { }
      return;
    }

    // 2) Fallback: sessionStorage (por recarga o navegación interna)
    try {
      const raw = sessionStorage.getItem(`courseFlags:${currentCodigoCurso}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setCourseFlags(parsed);
        return;
      }
    } catch { }

    setCourseFlags(null);
  }, [inCourse, currentCodigoCurso, location.state]);

  const navAlign = 'left';

  return (
    <header className="header">
      <nav className="nav">
        <div className="logo">
          {/* 👇 Usa SafeNavLink también en el logo */}
          <SafeNavLink to="/" onClick={handleLinkClick}>
            <img src={LogoProvincial} alt="Logo Universidad" className="university-logo" />
          </SafeNavLink>
        </div>

        <div className={`nav-links ${isMobile ? 'mobile' : 'desktop'} ${isMenuOpen ? 'show' : ''} align-${navAlign}`}>
          {/* Autoaprendizaje / Inicio (exact match) */}
          <SafeNavLink
            to={homeHref}
            end
            onClick={handleLinkClick}
            className="pill-link"
          >
            <span className="pill-label">{inCourse ? 'Autoaprendizaje' : 'Inicio'}</span>
            <span className="pill-underline" />
          </SafeNavLink>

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

          {user && (
            <>
              {/* {inCourse && (
                <SafeNavLink
                  to={`/curso/${currentCodigoCurso}/agendar-examen`}
                  onClick={handleLinkClick}
                  className="pill-link"
                >
                  <span className="pill-label">Agendar Examen</span>
                  <span className="pill-underline" />
                </SafeNavLink>
              )} */}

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

              {/* Preguntas (parcial: también activo en subrutas) */}
              <SafeNavLink
                to={helpHref}
                onClick={handleLinkClick}
                className="pill-link"
              >
                <span className="pill-label">Preguntas</span>
                <span className="pill-underline" />
              </SafeNavLink>

              {isAdmin() && (
                <div className="admin-nav-dropdown" ref={adminDropdownRef}>
                  <button
                    className={`admin-nav-button ${isAdminDropdownOpen ? 'active' : ''}`}
                    onClick={toggleAdminDropdown}
                  >
                    <span className="admin-icon">⚙️</span>
                    <span className="admin-text">Administración</span>
                    <span className={`dropdown-arrow ${isAdminDropdownOpen ? 'open' : ''}`}>▼</span>
                  </button>

                  {isAdminDropdownOpen && (
                    <div className="admin-dropdown">
                      <div className="admin-dropdown-header">
                        <span className="admin-header-icon">🛠️</span>
                        <div className="admin-header-text">
                          <span className="admin-header-title">Panel de Administración</span>
                          <span className="admin-header-subtitle">Gestiona tu plataforma</span>
                        </div>
                      </div>

                      {adminMenuItems.map((item, index) => {
                        if (item.divider) return <div key={index} className="admin-dropdown-divider"></div>;
                        return (
                          <SafeNavLink
                            key={item.path}
                            to={item.path}
                            onClick={handleLinkClick}
                            className="admin-dropdown-item"
                            end
                          >
                            <span className="admin-item-icon">{item.icon}</span>
                            <div className="admin-item-content">
                              <span className="admin-item-label">{item.label}</span>
                            </div>
                            {/* El punto activo lo pintas vía CSS con .active si quieres */}
                          </SafeNavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {isMobile && !user && (
            <SafeNavLink to="/login" className="login-button-mobile" onClick={handleLinkClick}>
              Iniciar sesión
            </SafeNavLink>
          )}
        </div>

        <div className="header-right">
          {isMobile && (
            <div className={`hamburger ${isMenuOpen ? 'open' : ''}`} onClick={toggleMenu}>
              <div className="line"></div><div className="line"></div><div className="line"></div>
            </div>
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

                <img
                  ref={avatarRef}
                  src={getAvatarSrc()}
                  alt="Perfil"
                  className="avatar"
                  onClick={toggleDropdown}
                />

                {isDropdownOpen && (
                  <div ref={dropdownRef} className="dropdown">
                    <div className="dropdown-header">
                      <img src={getAvatarSrc()} alt="Perfil" className="dropdown-avatar" />
                      <div className="dropdown-info">
                        <div className="dropdown-name">{getUserName()}</div>
                        <div className="dropdown-email">{user?.email}</div>
                        <div className="current-role-display">
                          <span className="role-label">Rol activo:</span>
                          <span className="current-role-badge" style={{ backgroundColor: getRoleColor(getCurrentRoleName()), color: 'white' }}>
                            {getCurrentRoleName()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {shouldShowRoleSelector() && (
                      <div className="role-selector">
                        <div className="role-selector-header"><span className="role-selector-icon">🔄</span>Cambiar rol</div>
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

                    <SafeNavLink
                      to="/perfil"
                      className="dropdown-button"
                      onClick={() => setDropdownOpen(false)}
                      end
                    >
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
              !isMobile && <SafeNavLink to="/login" className="login-button">Iniciar sesión</SafeNavLink>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Header;
