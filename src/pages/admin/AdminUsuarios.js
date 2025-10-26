// pages/admin/AdminUsuarios.jsx
"use client"
import React, { useState, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { useFuncion } from "../../context/FuncionContext"
import LoadingSpinner from "../../components/LoadingSpinner"

const AdminUsuarios = () => {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterRole, setFilterRole] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [showRolesModal, setShowRolesModal] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Datos paginados desde backend
  const [usersData, setUsersData] = useState({
    users: [],
    pagination: { page: 1, limit: 5, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
  })

  const [userStats, setUserStats] = useState({
    total_usuarios: 0,
    usuarios_activos: 0,
    usuarios_inactivos: 0,
    roles_distribution: [],
  })

  const ITEMS_PER_PAGE = 5

  // Form nuevo usuario
  const [formData, setFormData] = useState({
    codigo_institucional: "",
    email: "",
    nombres: "",
    apellidos: "",
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // Gestión de roles
  const [userRoles, setUserRoles] = useState([])
  const [availableRoles] = useState(["estudiante", "docente", "administrador"])
  const [rolesLoading, setRolesLoading] = useState(false)

  const { fetchUsers, fetchUserStats, createUser, deleteUser, addUserRole, removeUserRole, toggleUserStatus } =
    useFuncion()

  // === Helpers de color / texto ===
  const getRoleColor = (rol) => {
    const colors = { administrador: "#FF9800", docente: "#4CAF50", estudiante: "#2196F3" }
    return colors[rol] || "#6c757d"
  }
  const getStatusColor = (estado) => (estado ? "#4CAF50" : "#f44336")
  const getStatusText = (estado) => (estado ? "Activo" : "Inactivo")

  // === Cargar usuarios (server-side paginado) ===
  const loadUsers = useCallback(
    async (page = 1, search = "", role = "", status = "") => {
      try {
        setLoading(true)
        setError(null)

        const params = { page, limit: ITEMS_PER_PAGE }
        if (search?.trim()) params.search = search.trim()
        if (role?.trim()) params.role = role.trim()
        if (status?.trim()) params.status = status.trim()

        const data = await fetchUsers(params)

        if (data && data.users) {
          setUsersData({
            users: data.users || [],
            pagination:
              data.pagination || { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
          })
        } else {
          setUsersData({
            users: [],
            pagination: { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
          })
        }
      } catch (err) {
        console.error("❌ Error cargando usuarios:", err)
        setError(err.message)
        setUsersData({
          users: [],
          pagination: { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
        })
      } finally {
        setLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // Cargar estadísticas
  const loadUserStats = useCallback(async () => {
    try {
      const stats = await fetchUserStats()
      setUserStats(stats)
    } catch (err) {
      console.error("Error cargando estadísticas:", err)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Carga inicial
  useEffect(() => {
    loadUserStats()
    loadUsers(1, "", "", "")
  }, [loadUserStats, loadUsers])

  // Reset a página 1 si cambian filtros
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterRole, filterStatus])

  // Cambios de página o filtros => recargar
  useEffect(() => {
    loadUsers(currentPage, searchTerm, filterRole, filterStatus)
  }, [currentPage, loadUsers, searchTerm, filterRole, filterStatus])

  // Si ya estamos en página 1 y cambian filtros, refetch
  useEffect(() => {
    if (currentPage === 1) {
      loadUsers(1, searchTerm, filterRole, filterStatus)
    }
  }, [searchTerm, filterRole, filterStatus, loadUsers, currentPage])

  // === Form nuevo usuario ===
  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: null }))
  }
  const validateForm = () => {
    const errors = {}
    if (!formData.codigo_institucional) errors.codigo_institucional = "Código institucional es requerido"
    if (!formData.email) errors.email = "Email es requerido"
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errors.email = "Email inválido"
    if (!formData.nombres) errors.nombres = "Nombres son requeridos"
    if (!formData.apellidos) errors.apellidos = "Apellidos son requeridos"
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return
    setSubmitting(true)
    try {
      await createUser(formData)
      setShowAddModal(false)
      setFormData({ codigo_institucional: "", email: "", nombres: "", apellidos: "" })
      setFormErrors({})
      await loadUsers(currentPage, searchTerm, filterRole, filterStatus)
      await loadUserStats()
    } catch (err) {
      console.error("Error creando usuario:", err)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  // === Acciones sobre usuarios ===
  const handleDelete = async (userId) => {
    if (!window.confirm("¿Estás seguro de que quieres eliminar este usuario?")) return
    try {
      await deleteUser(userId)
      await loadUsers(currentPage, searchTerm, filterRole, filterStatus)
      await loadUserStats()
    } catch (err) {
      console.error("Error eliminando usuario:", err)
      setError(err.message)
    }
  }
  const handleToggleStatus = async (userId, currentStatus) => {
    try {
      await toggleUserStatus(userId, !currentStatus)
      await loadUsers(currentPage, searchTerm, filterRole, filterStatus)
      await loadUserStats()
    } catch (err) {
      console.error("Error cambiando estado:", err)
      setError(err.message)
    }
  }

  // === Gestión de roles ===
  const handleManageRoles = (user) => {
    setSelectedUser(user)
    setUserRoles([...(user.roles || [])])
    setShowRolesModal(true)
  }
  const handleAddRole = async (role) => {
    if (userRoles.includes(role)) return
    setRolesLoading(true)
    try {
      await addUserRole(selectedUser.id, role)
      setUserRoles((prev) => [...prev, role])
      setUsersData((prevData) => ({
        ...prevData,
        users: prevData.users.map((u) => (u.id === selectedUser.id ? { ...u, roles: [...(u.roles || []), role] } : u)),
      }))
      await loadUserStats()
    } catch (err) {
      console.error("Error agregando rol:", err)
      setError(err.message)
    } finally {
      setRolesLoading(false)
    }
  }
  const handleRemoveRole = async (role) => {
    if (userRoles.length <= 1) {
      alert("El usuario debe tener al menos un rol")
      return
    }
    setRolesLoading(true)
    try {
      await removeUserRole(selectedUser.id, role)
      setUserRoles((prev) => prev.filter((r) => r !== role))
      setUsersData((prevData) => ({
        ...prevData,
        users: prevData.users.map((u) =>
          u.id === selectedUser.id ? { ...u, roles: (u.roles || []).filter((r) => r !== role) } : u,
        ),
      }))
      await loadUserStats()
    } catch (err) {
      console.error("Error removiendo rol:", err)
      setError(err.message)
    } finally {
      setRolesLoading(false)
    }
  }

  // Paginación
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > usersData.pagination.totalPages) return
    if (newPage === currentPage) return
    setCurrentPage(newPage)
  }

  // Stats locales (opcionales — se ocultan en móvil por CSS)
  const getLocalStats = () => {
    const rolesCount = {}
    userStats.roles_distribution?.forEach((role) => {
      rolesCount[role.rol] = Number.parseInt(role.cantidad) || 0
    })
    return [
      { label: "Total Usuarios", value: Number.parseInt(userStats.total_usuarios) || 0, icon: "👥", color: "#2196F3" },
      { label: "Estudiantes", value: rolesCount.estudiante || 0, icon: "🎓", color: "#9C27B0" },
      { label: "Docentes", value: rolesCount.docente || 0, icon: "👨‍🏫", color: "#FF9800" },
      { label: "Administradores", value: rolesCount.administrador || 0, icon: "⚙️", color: "#4CAF50" },
    ]
  }

  const clearFilters = () => {
    setSearchTerm("")
    setFilterRole("")
    setFilterStatus("")
    setCurrentPage(1)
  }

  if (error && !usersData.users.length) {
    return (
      <div className="au-container">
        <style>{styles}</style>
        <div className="au-errorCard">
          <div className="au-errorIcon">⚠️</div>
          <h2 className="au-errorTitle">Error al cargar usuarios</h2>
          <p className="au-errorText">{error}</p>
          <button className="au-btn au-btn-danger" onClick={() => loadUsers(currentPage, searchTerm, filterRole, filterStatus)}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="au-container">
      <style>{styles}</style>

      {/* Header */}
      <div className="au-headerBlock">
        <Link to="/admin" className="au-backLink">← Volver al Dashboard</Link>
        <div className="au-card">
          <div className="au-hero">
            <div className="au-heroEmoji">👥</div>
            <div>
              <h1 className="au-title au-title-green">Gestionar Usuarios</h1>
              <p className="au-subtitle">Administra cuentas de usuarios, permisos y roles del sistema</p>
            </div>
          </div>
          {error && <div className="au-alertError">{error}</div>}
        </div>
      </div>

      {/* Filtros */}
      <div className="au-card au-filtersBar">
        <div className="au-searchWrap">
          <input
            className="au-input"
            type="text"
            placeholder="🔍 Buscar por nombre o email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button className="au-clearBtn" onClick={() => setSearchTerm("")} title="Limpiar búsqueda">✕</button>
          )}
        </div>

        <select className="au-select" value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
          <option value="">Todos los roles</option>
          <option value="estudiante">Estudiantes</option>
          <option value="docente">Docentes</option>
          <option value="administrador">Administradores</option>
        </select>

        <select className="au-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>

        {(searchTerm || filterRole || filterStatus) && (
          <button className="au-btn au-btn-gray" onClick={clearFilters}>Limpiar</button>
        )}

        <button className="au-btn au-btn-success au-btn-plus" onClick={() => setShowAddModal(true)}>
          <span>+</span> Nuevo Usuario
        </button>
      </div>

      {/* Estadísticas (ocultas en móvil por CSS) */}
      <div className="au-statsGrid">
        {getLocalStats().map((s, i) => (
          <div key={i} className="au-statCard" style={{ borderColor: `${s.color}20` }}>
            <div className="au-statIcon">{s.icon}</div>
            <div className="au-statValue" style={{ color: s.color }}>{s.value}</div>
            <div className="au-statLabel">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Indicador filtros */}
      {(searchTerm || filterRole || filterStatus) && (
        <div className="au-filterIndicator">
          <span>🔍</span>
          <span>
            Mostrando {usersData.pagination.total} usuarios
            {searchTerm && ` con "${searchTerm}"`}
            {filterRole && ` (rol: ${filterRole})`}
            {filterStatus && ` (estado: ${filterStatus})`}
          </span>
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <LoadingSpinner message="Cargando usuarios..." />
      ) : (
        <>
          <div className="au-tableCard">
            <div className="au-tableHeader">
              <h3 className="au-tableTitle">Lista de Usuarios ({usersData.pagination.total || 0})</h3>
            </div>

            {/* Tabla (desktop / tablet) */}
            <div className="au-tableWrap">
              <table className="au-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Email</th>
                    <th className="au-th-center">Roles</th>
                    <th className="au-th-center">Estado</th>
                    <th className="au-th-center">Registro</th>
                    <th className="au-th-center">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {usersData.users.map((u) => (
                    <tr key={u.id} className="au-row">
                      <td>
                        <div className="au-userCell">
                          <div
                            className="au-avatar"
                            style={{ background: `linear-gradient(135deg, ${getRoleColor(u.roles?.[0])}, ${getRoleColor(u.roles?.[0])}80)` }}
                          >
                            {u.nombres?.charAt(0) || "?"}
                          </div>
                          <div>
                            <div className="au-userName">{u.nombres} {u.apellidos}</div>
                            {u.codigo_institucional && <div className="au-userCode">{u.codigo_institucional}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="au-td-muted">{u.email}</td>
                      <td className="au-td-center">
                        <div className="au-rolesWrap">
                          {(u.roles || []).map((role, idx) => (
                            <span key={idx} className="au-chip" style={{ background: `${getRoleColor(role)}20`, color: getRoleColor(role) }}>
                              {role}
                            </span>
                          ))}
                          <button className="au-chip au-chip-gear" onClick={() => handleManageRoles(u)} title="Gestionar roles">⚙️</button>
                        </div>
                      </td>
                      <td className="au-td-center">
                        <button
                          className="au-statusBtn"
                          onClick={() => handleToggleStatus(u.id, u.activo)}
                          style={{ background: `${getStatusColor(u.activo)}20`, color: getStatusColor(u.activo) }}
                        >
                          {getStatusText(u.activo)}
                        </button>
                      </td>
                      <td className="au-td-center au-td-muted">{new Date(u.fecha_creacion).toLocaleDateString()}</td>
                      <td className="au-td-center">
                        <div className="au-actions">
                          <button className="au-btn au-btn-outline-danger au-btn-sm" onClick={() => handleDelete(u.id)}>
                            🗑️ Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards (móvil) */}
            <div className="au-cardList">
              {usersData.users.map((u) => (
                <div key={u.id} className="au-userCard">
                  <div className="au-userCardHeader">
                    <div
                      className="au-avatar"
                      style={{ background: `linear-gradient(135deg, ${getRoleColor(u.roles?.[0])}, ${getRoleColor(u.roles?.[0])}80)` }}
                    >
                      {u.nombres?.charAt(0) || "?"}
                    </div>
                    <div className="au-userHeaderText">
                      <div className="au-userName">{u.nombres} {u.apellidos}</div>
                      <div className="au-userSub">
                        {u.email}
                        {u.codigo_institucional && <> · <span className="au-userCode">{u.codigo_institucional}</span></>}
                      </div>
                    </div>
                  </div>

                  <div className="au-userCardBody">
                    <div className="au-userRow">
                      <span className="au-userRowLabel">Roles</span>
                      <div className="au-rolesWrap">
                        {(u.roles || []).map((role, idx) => (
                          <span key={idx} className="au-chip" style={{ background: `${getRoleColor(role)}20`, color: getRoleColor(role) }}>
                            {role}
                          </span>
                        ))}
                        <button className="au-chip au-chip-gear" onClick={() => handleManageRoles(u)} title="Gestionar roles">⚙️</button>
                      </div>
                    </div>

                    <div className="au-userRow">
                      <span className="au-userRowLabel">Estado</span>
                      <button
                        className="au-statusBtn"
                        onClick={() => handleToggleStatus(u.id, u.activo)}
                        style={{ background: `${getStatusColor(u.activo)}20`, color: getStatusColor(u.activo) }}
                      >
                        {getStatusText(u.activo)}
                      </button>
                    </div>

                    <div className="au-userRow">
                      <span className="au-userRowLabel">Registro</span>
                      <span className="au-td-muted">{new Date(u.fecha_creacion).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="au-userCardFooter">
                    <button className="au-btn au-btn-outline-danger au-btn-sm" onClick={() => handleDelete(u.id)}>
                      🗑️ Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Empty */}
            {usersData.users.length === 0 && !loading && (
              <div className="au-emptyCard">
                <div className="au-emptyIcon">🔍</div>
                <h3 className="au-emptyTitle">No se encontraron usuarios</h3>
                <p className="au-emptyText">
                  {searchTerm || filterRole || filterStatus ? "Intenta cambiar los filtros de búsqueda" : "No hay usuarios disponibles"}
                </p>
                {(searchTerm || filterRole || filterStatus) && (
                  <button className="au-btn au-btn-success" onClick={clearFilters}>Limpiar filtros</button>
                )}
              </div>
            )}
          </div>

          {/* Paginación */}
          {usersData.pagination.totalPages > 1 && (
            <div className="au-paginationCard">
              <div className="au-pageMeta">
                Mostrando {usersData.users.length} de {usersData.pagination.total} usuarios
                <br />
                Página {currentPage} de {usersData.pagination.totalPages}
              </div>
              <div className="au-pageControls">
                <button className="au-pageBtn au-pageBtn-icon" disabled={currentPage <= 1} onClick={() => handlePageChange(1)} title="Primera página">⏮️</button>
                <button className="au-pageBtn" disabled={currentPage <= 1} onClick={() => handlePageChange(currentPage - 1)}>← Anterior</button>

                {Array.from({ length: Math.min(5, usersData.pagination.totalPages) }, (_, i) => {
                  const totalPages = usersData.pagination.totalPages
                  let pageNum
                  if (totalPages <= 5) pageNum = i + 1
                  else if (currentPage <= 3) pageNum = i + 1
                  else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i
                  else pageNum = currentPage - 2 + i

                  return (
                    <button
                      key={pageNum}
                      className={`au-pageBtnNum ${pageNum === currentPage ? "au-pageBtnNum-active" : ""}`}
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </button>
                  )
                })}

                <button className="au-pageBtn" disabled={currentPage >= usersData.pagination.totalPages} onClick={() => handlePageChange(currentPage + 1)}>Siguiente →</button>
                <button className="au-pageBtn au-pageBtn-icon" disabled={currentPage >= usersData.pagination.totalPages} onClick={() => handlePageChange(usersData.pagination.totalPages)} title="Última página">⏭️</button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Roles */}
      {showRolesModal && selectedUser && (
        <div className="au-modalOverlay">
          <div className="au-modal">
            <div className="au-modalHeader">
              <h2 className="au-modalTitle"><span className="au-titleEmoji">👤</span>Gestionar Roles - {selectedUser.nombres} {selectedUser.apellidos}</h2>
              <button className="au-modalClose" onClick={() => { setShowRolesModal(false); setSelectedUser(null); setUserRoles([]) }}>×</button>
            </div>

            {/* Roles actuales */}
            <div className="au-formGroup">
              <h3 className="au-sectionTitle"><span>🏷️</span> Roles Actuales</h3>
              <div className="au-currentRoles">
                {userRoles.length > 0 ? (
                  userRoles.map((role, i) => (
                    <div key={i} className="au-chip au-chip-lg" style={{ background: `${getRoleColor(role)}20`, color: getRoleColor(role), borderColor: `${getRoleColor(role)}30` }}>
                      <span className="au-chipText">{role}</span>
                      {userRoles.length > 1 && (
                        <button className="au-chipClose" onClick={() => handleRemoveRole(role)} disabled={rolesLoading} title="Remover rol" style={{ color: getRoleColor(role) }}>
                          ✕
                        </button>
                      )}
                    </div>
                  ))
                ) : <div className="au-muted">No hay roles asignados</div>}
              </div>
            </div>

            {/* Agregar roles */}
            <div className="au-formGroup">
              <h3 className="au-sectionTitle"><span>➕</span> Agregar Roles</h3>
              <div className="au-addRoles">
                {availableRoles.map((role) => {
                  const hasRole = userRoles.includes(role)
                  return (
                    <button
                      key={role}
                      className={`au-roleBtn ${hasRole ? "au-roleBtn-has" : ""}`}
                      onClick={() => handleAddRole(role)}
                      disabled={hasRole || rolesLoading}
                      style={{
                        color: hasRole ? "#9e9e9e" : getRoleColor(role),
                        borderColor: hasRole ? "#e0e0e0" : `${getRoleColor(role)}30`,
                        background: hasRole ? "#e0e0e0" : `${getRoleColor(role)}10`,
                      }}
                    >
                      {hasRole ? `✓ ${role}` : `+ ${role}`}
                    </button>
                  )
                })}
              </div>
            </div>

            {rolesLoading && <div className="au-alertInfo">⏳ Actualizando roles...</div>}

            <div className="au-alertTip">
              <div>
                <strong>💡 Información:</strong>
                <ul className="au-tipList">
                  <li>Un usuario debe tener al menos un rol</li>
                  <li>Los roles determinan los permisos en el sistema</li>
                  <li>Los cambios se aplican inmediatamente</li>
                </ul>
              </div>
            </div>

            <div className="au-modalFooter">
              <button className="au-btn au-btn-outline" onClick={() => { setShowRolesModal(false); setSelectedUser(null); setUserRoles([]) }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nuevo Usuario */}
      {showAddModal && (
        <div className="au-modalOverlay">
          <div className="au-modal">
            <div className="au-modalHeader">
              <h2 className="au-modalTitle">Nuevo Usuario</h2>
              <button className="au-modalClose" onClick={() => { setShowAddModal(false); setFormData({ codigo_institucional: "", email: "", nombres: "", apellidos: "" }); setFormErrors({}) }}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="au-formGroup">
                <label className="au-label">Código Institucional *</label>
                <input
                  className={`au-inputField ${formErrors.codigo_institucional ? "au-inputError" : ""}`}
                  type="text"
                  value={formData.codigo_institucional}
                  onChange={(e) => handleFormChange("codigo_institucional", e.target.value)}
                  placeholder="Ej: 123456789"
                  required
                />
                {formErrors.codigo_institucional && <div className="au-fieldError">{formErrors.codigo_institucional}</div>}
              </div>

              <div className="au-formGroup">
                <label className="au-label">Email *</label>
                <input
                  className={`au-inputField ${formErrors.email ? "au-inputError" : ""}`}
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleFormChange("email", e.target.value)}
                  placeholder="usuario@universidad.edu"
                  required
                />
                {formErrors.email && <div className="au-fieldError">{formErrors.email}</div>}
              </div>

              <div className="au-formGroup">
                <label className="au-label">Nombres *</label>
                <input
                  className={`au-inputField ${formErrors.nombres ? "au-inputError" : ""}`}
                  type="text"
                  value={formData.nombres}
                  onChange={(e) => handleFormChange("nombres", e.target.value)}
                  placeholder="Nombres del usuario"
                  required
                />
                {formErrors.nombres && <div className="au-fieldError">{formErrors.nombres}</div>}
              </div>

              <div className="au-formGroup">
                <label className="au-label">Apellidos *</label>
                <input
                  className={`au-inputField ${formErrors.apellidos ? "au-inputError" : ""}`}
                  type="text"
                  value={formData.apellidos}
                  onChange={(e) => handleFormChange("apellidos", e.target.value)}
                  placeholder="Apellidos del usuario"
                  required
                />
                {formErrors.apellidos && <div className="au-fieldError">{formErrors.apellidos}</div>}
              </div>

              <div className="au-alertInfo">
                <strong>🔐 Información sobre acceso:</strong>
                <p className="au-infoText">Después de crear el usuario, las credenciales de acceso se configurarán por separado.</p>
              </div>

              <div className="au-modalFooter">
                <button type="button" className="au-btn au-btn-outline" onClick={() => { setShowAddModal(false); setFormData({ codigo_institucional: "", email: "", nombres: "", apellidos: "" }); setFormErrors({}) }}>
                  Cancelar
                </button>
                <button type="submit" className={`au-btn au-btn-success ${submitting ? "au-btn-disabled" : ""}`} disabled={submitting}>
                  {submitting ? "Creando..." : "Crear Usuario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

/* ====== Styles (un solo <style>) ====== */
const styles = `
:root{
  --muted:#6c757d;--card:#fff;--bg:#f8f9fa;--border:rgba(0,0,0,.05);
}
*{box-sizing:border-box}
.au-container{padding:40px 20px;max-width:1400px;margin:0 auto;min-height:100vh;background:var(--bg)}
@media (max-width:640px){.au-container{padding:20px 12px}}

.au-card{background:var(--card);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.08);border:1px solid var(--border)}
.au-headerBlock{margin-bottom:24px}
.au-hero{display:flex;align-items:center;gap:16px;padding:24px}
.au-heroEmoji{font-size:2.4rem}
.au-title{font-size:2rem;margin:0 0 6px;font-weight:800}
.au-title-green{color:#2E7D32}
.au-subtitle{margin:0;font-size:1rem;color:var(--muted)}
.au-backLink{text-decoration:none;color:var(--muted);font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px;margin-bottom:12px}
.au-alertError{background:#ffebee;border:1px solid #f44336;color:#d32f2f;padding:10px 14px;border-radius:8px;margin:0 16px 16px}

.au-filtersBar{padding:16px;margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.au-searchWrap{flex:1;min-width:220px;position:relative}
.au-input{width:100%;padding:12px 14px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;transition:border-color .15s}
.au-input:focus{border-color:#4CAF50}
.au-clearBtn{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;font-size:18px;cursor:pointer;color:var(--muted);padding:4px}
.au-select{padding:12px 14px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;min-width:150px;cursor:pointer;background:#fff}
@media (max-width:640px){
  .au-filtersBar{flex-direction:column;align-items:stretch}
  .au-select{width:100%}
}

.au-btn{border:none;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer;transition:transform .12s,box-shadow .12s}
.au-btn:hover{transform:translateY(-1px)}
.au-btn:disabled{opacity:.6;cursor:not-allowed}
.au-btn-success{background:linear-gradient(135deg,#4CAF50,#2E7D32);color:#fff}
.au-btn-gray{background:#6c757d;color:#fff}
.au-btn-danger{background:linear-gradient(135deg,#f44336,#d32f2f);color:#fff}
.au-btn-outline-danger{background:#fff;color:#f44336;border:1px solid #f44336}
.au-btn-outline{background:#fff;color:var(--muted);border:2px solid #e9ecef}
.au-btn-sm{padding:8px 12px;border-radius:8px;font-size:13px}
.au-btn-plus{display:flex;align-items:center;gap:8px}

.au-statsGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:16px 0 16px}
@media (max-width:640px){.au-statsGrid{display:none}} /* << Oculto en móvil */
.au-statCard{background:var(--card);padding:16px;border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,.06);text-align:center;border:2px solid transparent}
.au-statIcon{font-size:1.8rem;margin-bottom:6px}
.au-statValue{font-size:1.3rem;font-weight:700}
.au-statLabel{font-size:.9rem;color:var(--muted)}

.au-filterIndicator{background:#e3f2fd;border:1px solid #2196f3;border-radius:8px;padding:10px 12px;margin:0 0 12px;display:flex;align-items:center;gap:10px;font-size:14px;color:#1976d2}

.au-tableCard{background:var(--card);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.08);overflow:hidden}
.au-tableHeader{padding:16px 20px;border-bottom:1px solid #e9ecef;background:linear-gradient(135deg,#f8f9fa,#e9ecef);display:flex;justify-content:space-between;align-items:center}
.au-tableTitle{margin:0;color:#2c3e50;font-weight:700}
.au-tableWrap{overflow-x:auto}
.au-table{width:100%;border-collapse:collapse}
.au-table thead th{padding:14px;text-align:left;font-weight:600;color:#2c3e50;background:#f8f9fa}
.au-th-center{text-align:center}
.au-row{border-bottom:1px solid #f1f3f4}
.au-row:hover{background:#f8f9fa}
.au-td-center{text-align:center}
.au-td-muted{color:var(--muted)}
.au-userCell{display:flex;align-items:center;gap:12px}
.au-avatar{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:16px}
.au-userName{font-weight:700;color:#2c3e50}
.au-userCode{font-size:12px;color:var(--muted)}
.au-rolesWrap{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.au-chip{padding:2px 8px;border-radius:12px;font-size:11px;font-weight:700;text-transform:capitalize;display:inline-flex;align-items:center}
.au-chip-gear{background:#e3f2fd;color:#1976d2;border:none;cursor:pointer}
.au-statusBtn{border:none;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;cursor:pointer;text-transform:capitalize}
.au-actions{display:flex;gap:8px;justify-content:center}

@media (max-width:640px){
  .au-tableWrap{display:none}       /* Oculta tabla en móvil */
  .au-tableHeader{padding:14px}
}

/* Lista como tarjetas en móvil */
.au-cardList{display:none}
@media (max-width:640px){
  .au-cardList{display:grid;gap:12px;padding:12px}
  .au-userCard{border:1px solid #e9ecef;border-radius:12px;overflow:hidden;background:#fff}
  .au-userCardHeader{display:flex;gap:12px;align-items:center;padding:12px 12px 0 12px}
  .au-userHeaderText{display:flex;flex-direction:column}
  .au-userSub{font-size:12px;color:var(--muted)}
  .au-userCardBody{padding:8px 12px 4px 12px;display:grid;gap:8px}
  .au-userRow{display:flex;justify-content:space-between;align-items:center;gap:10px}
  .au-userRowLabel{font-size:12px;color:#2c3e50;font-weight:600}
  .au-userCardFooter{padding:8px 12px 12px 12px;display:flex;justify-content:flex-end}
}

.au-emptyCard{padding:50px 16px;text-align:center;color:var(--muted)}
.au-emptyIcon{font-size:2.4rem;margin-bottom:12px}
.au-emptyTitle{margin:0 0 6px;color:#2c3e50}
.au-emptyText{margin:0 0 12px}

.au-paginationCard{background:#fff;padding:16px;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08);margin-top:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.au-pageMeta{color:var(--muted);font-size:14px}
.au-pageControls{display:flex;gap:8px;align-items:center}
.au-pageBtn,.au-pageBtnNum,.au-pageBtn-icon{padding:8px 12px;border:1px solid #e9ecef;border-radius:6px;background:#fff;cursor:pointer}
.au-pageBtn[disabled],.au-pageBtn-icon[disabled]{opacity:.5;cursor:not-allowed;background:#f8f9fa}
.au-pageBtnNum-active{background:#4CAF50;color:#fff;font-weight:700}
@media (max-width:640px){
  .au-pageMeta{font-size:12px}
  .au-pageBtn,.au-pageBtnNum,.au-pageBtn-icon{padding:8px 10px}
}

/* Error / Modales / Formularios */
.au-errorCard{background:#fff;padding:32px;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.08);border:2px solid #f44336;max-width:720px;margin:40px auto;text-align:center}
.au-errorIcon{font-size:3rem;margin-bottom:16px}
.au-errorTitle{color:#f44336;margin:0 0 12px}
.au-errorText{color:var(--muted);margin:0 0 18px}

.au-modalOverlay{position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:1100;padding:16px}
.au-modal{background:#fff;border-radius:16px;padding:24px;max-width:520px;width:100%;max-height:90vh;overflow:auto}
.au-modalHeader{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;gap:12px}
.au-modalTitle{margin:0;color:#2c3e50;display:flex;align-items:center;gap:10px}
.au-titleEmoji{font-size:1.3rem}
.au-modalClose{background:none;border:none;font-size:24px;cursor:pointer;color:var(--muted)}
.au-modalFooter{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}

.au-formGroup{margin-bottom:16px}
.au-label{display:block;margin-bottom:8px;font-weight:600;color:#2c3e50}
.au-inputField{width:100%;padding:12px;border:2px solid #e9ecef;border-radius:8px;font-size:16px}
.au-inputField:focus{outline:none;border-color:#4CAF50}
.au-inputError{border-color:#f44336 !important}
.au-fieldError{color:#f44336;font-size:13px;margin-top:4px}
.au-muted{color:var(--muted);font-style:italic}

.au-chip-lg{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:20px;font-size:14px;font-weight:700;border:2px solid transparent}
.au-chipText{text-transform:capitalize}
.au-chipClose{background:none;border:none;cursor:pointer;font-size:12px;width:18px;height:18px;display:flex;align-items:center;justify-content:center}

.au-addRoles{display:flex;flex-wrap:wrap;gap:8px}
.au-roleBtn{padding:10px 16px;border-radius:20px;font-size:14px;font-weight:700;cursor:pointer;border:2px solid}
.au-roleBtn-has{opacity:.7;cursor:not-allowed}

.au-alertInfo{background:#e3f2fd;border:1px solid #2196f3;color:#1976d2;padding:10px 14px;border-radius:8px;margin:12px 0}
.au-alertTip{background:#fff3e0;border:1px solid #ff9800;border-radius:8px;padding:10px;margin:12px 0}
.au-tipList{margin:6px 0 0 0;padding-left:18px}
.au-infoText{margin:6px 0 0 0}
`

export default AdminUsuarios
