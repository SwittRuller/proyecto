// pages/admin/AdminDocentes.jsx
import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useFuncion } from "../../context/FuncionContext";
import LoadingSpinner from "../../components/LoadingSpinner";

const AdminDocentes = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("todos");
  const [filterAssignmentType, setFilterAssignmentType] = useState("todos");
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCoursesModal, setShowCoursesModal] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Datos
  const [allTeachers, setAllTeachers] = useState([]);
  const [allCourses, setAllCourses] = useState([]);
  const [teacherStats, setTeacherStats] = useState({
    total: 0,
    active: 0,
    titular: 0,
    asistente: 0,
    colaborador: 0,
    totalCourses: 0,
  });

  const ITEMS_PER_PAGE = 20;

  // Form Asignación
  const [assignFormData, setAssignFormData] = useState({
    curso_id: "",
    usuario_id: "",
    tipo_asignacion: "titular",
    activo: true,
  });
  const [assignFormErrors, setAssignFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Editar asignación
  const [editFormData, setEditFormData] = useState({
    tipo_asignacion: "titular",
    activo: true,
  });

  // Cursos del docente
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [fromCoursesModal, setFromCoursesModal] = useState(false);

  const {
    fetchTeachers,
    fetchCourses,
    assignTeacherToCourse,
    updateTeacherAssignment,
    removeTeacherFromCourse,
    getTeacherCourses,
  } = useFuncion();

  // ===== utilidades visuales =====
  const getAssignmentTypeColor = (tipo) => {
    const colors = { titular: "#4CAF50", asistente: "#2196F3", colaborador: "#FF9800" };
    return colors[tipo] || "#6c757d";
  };
  const getAssignmentTypeText = (tipo) => {
    const texts = { titular: "Titular", asistente: "Asistente", colaborador: "Colaborador" };
    return texts[tipo] || tipo;
  };

  // ===== helpers de datos =====
  const updateSelectedTeacher = async () => {
    if (!selectedTeacher) return;
    try {
      const updated = await fetchTeachers({ page: 1, limit: 1000 });
      const teachersArray = Array.isArray(updated) ? updated : updated.teachers || [];
      const t = teachersArray.find((x) => x.id === selectedTeacher.id);
      if (t) setSelectedTeacher(t);
      // refrescar listado y stats
      setAllTeachers(teachersArray);
      const activeCount = teachersArray.filter((tt) => tt.activo).length;
      const titularCount = teachersArray.filter(
        (tt) => tt.asignaciones && tt.asignaciones.some((a) => a.tipo_asignacion === "titular" && a.activo)
      ).length;
      const asistenteCount = teachersArray.filter(
        (tt) => tt.asignaciones && tt.asignaciones.some((a) => a.tipo_asignacion === "asistente" && a.activo)
      ).length;
      const colaboradorCount = teachersArray.filter(
        (tt) => tt.asignaciones && tt.asignaciones.some((a) => a.tipo_asignacion === "colaborador" && a.activo)
      ).length;
      const totalCourses = teachersArray.reduce(
        (sum, tt) => sum + (tt.asignaciones ? tt.asignaciones.filter((a) => a.activo).length : 0),
        0
      );
      setTeacherStats({
        total: teachersArray.length,
        active: activeCount,
        titular: titularCount,
        asistente: asistenteCount,
        colaborador: colaboradorCount,
        totalCourses,
      });
    } catch (err) {
      console.error("Error refrescando docente seleccionado:", err);
    }
  };

  const getAvailableCoursesForTeacher = useCallback(
    (teacherId) => {
      if (!teacherId) return allCourses;
      const t = allTeachers.find((x) => x.id === parseInt(teacherId));
      if (!t || !t.asignaciones) return allCourses;
      const assignedIds = t.asignaciones.map((a) => a.curso_id);
      return allCourses.filter((c) => !assignedIds.includes(c.id));
    },
    [allCourses, allTeachers]
  );

  const loadAllTeachers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchTeachers({ page: 1, limit: 1000 });
      const teachersArray = Array.isArray(data) ? data : data.teachers || [];
      setAllTeachers(teachersArray);

      const activeCount = teachersArray.filter((t) => t.activo).length;
      const titularCount = teachersArray.filter(
        (t) => t.asignaciones && t.asignaciones.some((a) => a.tipo_asignacion === "titular" && a.activo)
      ).length;
      const asistenteCount = teachersArray.filter(
        (t) => t.asignaciones && t.asignaciones.some((a) => a.tipo_asignacion === "asistente" && a.activo)
      ).length;
      const colaboradorCount = teachersArray.filter(
        (t) => t.asignaciones && t.asignaciones.some((a) => a.tipo_asignacion === "colaborador" && a.activo)
      ).length;
      const totalCourses = teachersArray.reduce(
        (sum, t) => sum + (t.asignaciones ? t.asignaciones.filter((a) => a.activo).length : 0),
        0
      );

      setTeacherStats({
        total: teachersArray.length,
        active: activeCount,
        titular: titularCount,
        asistente: asistenteCount,
        colaborador: colaboradorCount,
        totalCourses,
      });
    } catch (err) {
      console.error("Error cargando docentes:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fetchTeachers]);

  const loadAvailableCourses = useCallback(async () => {
    try {
      const coursesData = await fetchCourses({ page: 1, limit: 1000 });
      const coursesArray = Array.isArray(coursesData) ? coursesData : coursesData.courses || [];
      setAllCourses(coursesArray.filter((c) => c.activo));
    } catch (err) {
      console.error("Error cargando cursos:", err);
    }
  }, [fetchCourses]);

  const getFilteredTeachers = useCallback(() => {
    let filtered = [...allTeachers];
    if (searchTerm.trim()) {
      const s = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((t) => {
        return (
          (t.nombres && t.nombres.toLowerCase().includes(s)) ||
          (t.apellidos && t.apellidos.toLowerCase().includes(s)) ||
          (t.email && t.email.toLowerCase().includes(s)) ||
          (t.cedula && t.cedula.includes(searchTerm)) ||
          (t.codigo_institucional && t.codigo_institucional.includes(searchTerm)) ||
          (t.asignaciones && t.asignaciones.some((a) => a.curso_nombre && a.curso_nombre.toLowerCase().includes(s)))
        );
      });
    }
    if (filterStatus !== "todos") {
      filtered = filtered.filter((t) => (filterStatus === "activo" ? t.activo : !t.activo));
    }
    if (filterAssignmentType !== "todos") {
      filtered = filtered.filter(
        (t) => t.asignaciones && t.asignaciones.some((a) => a.tipo_asignacion === filterAssignmentType && a.activo)
      );
    }
    return filtered;
  }, [allTeachers, searchTerm, filterStatus, filterAssignmentType]);

  const getPaginatedTeachers = useCallback(() => {
    const filtered = getFilteredTeachers();
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    const validPage = Math.min(Math.max(1, currentPage), Math.max(1, totalPages));
    if (validPage !== currentPage) setCurrentPage(validPage);

    const start = (validPage - 1) * ITEMS_PER_PAGE;
    const end = start + ITEMS_PER_PAGE;
    return {
      teachers: filtered.slice(start, end),
      pagination: {
        page: validPage,
        limit: ITEMS_PER_PAGE,
        total: filtered.length,
        totalPages,
        hasNext: validPage < totalPages,
        hasPrev: validPage > 1,
      },
    };
  }, [getFilteredTeachers, currentPage]);

  useEffect(() => {
    loadAllTeachers();
    loadAvailableCourses();
  }, [loadAllTeachers, loadAvailableCourses]);

  useEffect(() => {
    if (currentPage !== 1) setCurrentPage(1);
  }, [searchTerm, filterStatus, filterAssignmentType, currentPage]);

  const { teachers: displayTeachers, pagination } = getPaginatedTeachers();

  // ===== Formularios =====
  const handleAssignFormChange = (field, value) => {
    setAssignFormData((p) => ({ ...p, [field]: value }));
    if (assignFormErrors[field]) setAssignFormErrors((pe) => ({ ...pe, [field]: null }));
  };
  const validateAssignForm = () => {
    const e = {};
    if (!assignFormData.curso_id) e.curso_id = "Debe seleccionar un curso";
    if (!assignFormData.usuario_id) e.usuario_id = "Debe seleccionar un docente";
    setAssignFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAssignSubmit = async (ev) => {
    ev.preventDefault();
    if (!validateAssignForm()) return;
    setSubmitting(true);
    try {
      await assignTeacherToCourse(assignFormData.curso_id, assignFormData);

      // 🔄 Refrescar al instante
      await loadAllTeachers();
      if (selectedTeacher) {
        await updateSelectedTeacher();
      }

      setShowAssignModal(false);
      resetAssignForm();

      if (fromCoursesModal && selectedTeacher) {
        setShowCoursesModal(true);
        setFromCoursesModal(false);
      }
    } catch (err) {
      console.error("Error asignando docente:", err);
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetAssignForm = () => {
    setAssignFormData({ curso_id: "", usuario_id: "", tipo_asignacion: "titular", activo: true });
    setAssignFormErrors({});
  };

  const handleEditAssignment = (teacher, assignment) => {
    setSelectedTeacher({ ...teacher, selectedAssignment: assignment });
    setEditFormData({ tipo_asignacion: assignment.tipo_asignacion, activo: assignment.activo });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await updateTeacherAssignment(selectedTeacher.selectedAssignment.id, editFormData);

      // 🔄 Refrescar al instante
      await loadAllTeachers();
      if (selectedTeacher) {
        await updateSelectedTeacher();
      }

      setShowEditModal(false);
      if (!showCoursesModal) setSelectedTeacher(null);
    } catch (err) {
      console.error("Error actualizando asignación:", err);
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId) => {
    if (!window.confirm("¿Estás seguro de que quieres remover esta asignación?")) return;
    try {
      await removeTeacherFromCourse(assignmentId);

      // 🔄 Refrescar al instante
      await loadAllTeachers();
      if (selectedTeacher) {
        await updateSelectedTeacher();
      }
    } catch (err) {
      console.error("Error removiendo asignación:", err);
      setError(err.message);
    }
  };

  const handleViewCourses = async (teacher) => {
    setCoursesLoading(true);
    try {
      // ✅ Asegurar datos frescos del docente antes de abrir el modal
      const data = await fetchTeachers({ page: 1, limit: 1000 });
      const arr = Array.isArray(data) ? data : data.teachers || [];
      const fresh = arr.find((t) => t.id === teacher.id) || teacher;
      setSelectedTeacher(fresh);

      // Si tu backend añade info extra, ya queda preparada
      await getTeacherCourses(fresh.id);

      setShowCoursesModal(true);
    } catch (err) {
      console.error("Error cargando cursos del docente:", err);
      setError(err.message);
    } finally {
      setCoursesLoading(false);
    }
  };

  // ===== UI helpers =====
  const handlePageChange = (newPage) => setCurrentPage(newPage);
  const clearFilters = () => {
    setSearchTerm("");
    setFilterStatus("todos");
    setFilterAssignmentType("todos");
  };

  if (error && !allTeachers.length) {
    return (
      <div className="ad-container">
        <style>{styles}</style>
        <div className="ad-errorCard">
          <div className="ad-errorIcon">⚠️</div>
          <h2 className="ad-errorTitle">Error al cargar docentes</h2>
          <p className="ad-errorText">{error}</p>
          <button className="ad-btn ad-btn-danger" onClick={() => loadAllTeachers()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ad-container">
      <style>{styles}</style>

      {/* Header */}
      <div className="ad-headerBlock">
        <Link to="/admin" className="ad-backLink">
          ← Volver al Dashboard
        </Link>

        <div className="ad-card">
          <div className="ad-hero">
            <div className="ad-heroEmoji">👨‍🏫</div>
            <div>
              <h1 className="ad-title ad-title-blue">Gestionar Docentes</h1>
              <p className="ad-subtitle">Administra docentes y sus asignaciones a cursos</p>
            </div>
          </div>
          {error && <div className="ad-alertError">{error}</div>}
        </div>
      </div>

      {/* Filtros */}
      <div className="ad-card ad-filtersBar">
        <div className="ad-searchWrap">
          <input
            className="ad-input"
            type="text"
            placeholder="🔍 Buscar por nombre, email, código o curso..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button className="ad-clearBtn" onClick={() => setSearchTerm("")} title="Limpiar búsqueda">
              ✕
            </button>
          )}
        </div>

        <select className="ad-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="todos">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>

        <select
          className="ad-select"
          value={filterAssignmentType}
          onChange={(e) => setFilterAssignmentType(e.target.value)}
        >
          <option value="todos">Todos los tipos</option>
          <option value="titular">Titulares</option>
          <option value="asistente">Asistentes</option>
          <option value="colaborador">Colaboradores</option>
        </select>

        {(searchTerm || filterStatus !== "todos" || filterAssignmentType !== "todos") && (
          <button className="ad-btn ad-btn-gray" onClick={clearFilters}>
            Limpiar
          </button>
        )}

        <button
          className="ad-btn ad-btn-primary ad-btn-plus"
          onClick={() => {
            setFromCoursesModal(false);
            setShowAssignModal(true);
          }}
        >
          <span>+</span> Asignar Docente
        </button>
      </div>

      {/* Estadísticas (ocultas en móvil) */}
      <div className="ad-statsGrid">
        {[
          { label: "Total Docentes", value: teacherStats.total, icon: "👨‍🏫", color: "#2196F3" },
          { label: "Activos", value: teacherStats.active, icon: "✅", color: "#4CAF50" },
          { label: "Titulares", value: teacherStats.titular, icon: "👑", color: "#FF9800" },
          { label: "Asistentes", value: teacherStats.asistente, icon: "🤝", color: "#9C27B0" },
          { label: "Colaboradores", value: teacherStats.colaborador, icon: "🔗", color: "#607D8B" },
          { label: "Total Asignaciones", value: teacherStats.totalCourses, icon: "📚", color: "#795548" },
        ].map((s, i) => (
          <div key={i} className="ad-statCard" style={{ borderColor: `${s.color}20` }}>
            <div className="ad-statIcon">{s.icon}</div>
            <div className="ad-statValue" style={{ color: s.color }}>
              {s.value}
            </div>
            <div className="ad-statLabel">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Indicador filtros */}
      {(searchTerm || filterStatus !== "todos" || filterAssignmentType !== "todos") && (
        <div className="ad-filterIndicator">
          <span>🔍</span>
          <span>
            Mostrando {pagination.total} de {allTeachers.length} docentes
            {searchTerm && ` con "${searchTerm}"`}
            {filterStatus !== "todos" && ` (${filterStatus}s)`}
            {filterAssignmentType !== "todos" && ` (${filterAssignmentType}s)`}
          </span>
        </div>
      )}

      {/* Lista de docentes (cards responsive) */}
      {loading && allTeachers.length === 0 ? (
        <LoadingSpinner message="Cargando Docentes..." />
      ) : (
        <>
          <div className="ad-cardGrid">
            {displayTeachers.map((teacher) => {
              const activeAssignments = (teacher.asignaciones || []).filter((a) => a.activo);
              return (
                <div key={teacher.id} className="ad-teacherCard">
                  <div className="ad-teacherHeader">
                    <div className="ad-teacherHeaderTop">
                      <div className="ad-emoji">👨‍🏫</div>
                      <span className={`ad-badge ${teacher.activo ? "ad-badge-active" : "ad-badge-inactive"}`}>
                        {teacher.activo ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    <h3 className="ad-teacherName">
                      {teacher.nombres} {teacher.apellidos}
                    </h3>
                    <p className="ad-teacherEmail">{teacher.email}</p>
                  </div>

                  <div className="ad-teacherBody">
                    <div className="ad-row">
                      <span className="ad-rowLabel">Código</span>
                      <span className="ad-muted">{teacher.codigo_institucional || "—"}</span>
                    </div>

                    <div className="ad-row">
                      <span className="ad-rowLabel">Cursos asignados</span>
                      <span className="ad-muted">{activeAssignments.length}</span>
                    </div>

                    {activeAssignments.length > 0 && (
                      <div className="ad-assignmentBox">
                        <div className="ad-assignmentTitle">Asignaciones actuales</div>
                        {activeAssignments.slice(0, 3).map((a) => (
                          <div key={a.id} className="ad-assignmentItem">
                            <span className="ad-assignmentCourse">{a.curso_nombre}</span>
                            <span
                              className="ad-chip"
                              style={{ background: `${getAssignmentTypeColor(a.tipo_asignacion)}`, color: "#fff" }}
                            >
                              {getAssignmentTypeText(a.tipo_asignacion)}
                            </span>
                          </div>
                        ))}
                        {activeAssignments.length > 3 && (
                          <div className="ad-moreMuted">+{activeAssignments.length - 3} más</div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="ad-teacherFooter">
                    <button className="ad-btn ad-btn-success" onClick={() => handleViewCourses(teacher)}>
                      📚 Ver Cursos
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Paginación */}
          {pagination.totalPages > 1 && (
            <div className="ad-pagination">
              <button
                className="ad-pageBtn"
                disabled={!pagination.hasPrev}
                onClick={() => handlePageChange(currentPage - 1)}
              >
                ← Anterior
              </button>

              <span className="ad-pageMeta">
                Página {pagination.page} de {pagination.totalPages}
              </span>

              <button
                className="ad-pageBtn"
                disabled={!pagination.hasNext}
                onClick={() => handlePageChange(currentPage + 1)}
              >
                Siguiente →
              </button>
            </div>
          )}
        </>
      )}

      {displayTeachers.length === 0 && !loading && (
        <div className="ad-emptyCard">
          <div className="ad-emptyIcon">🔍</div>
          <h3 className="ad-emptyTitle">No se encontraron docentes</h3>
          <p className="ad-emptyText">
            {searchTerm || filterStatus !== "todos" || filterAssignmentType !== "todos"
              ? "Intenta cambiar los filtros de búsqueda"
              : "No hay docentes disponibles"}
          </p>
          {(searchTerm || filterStatus !== "todos" || filterAssignmentType !== "todos") && (
            <button className="ad-btn ad-btn-primary" onClick={clearFilters}>
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {/* Modal Asignar Docente */}
      {showAssignModal && (
        <div className="ad-modalOverlay">
          <div className="ad-modal">
            <div className="ad-modalHeader">
              <h2 className="ad-modalTitle">Asignar Docente a Curso</h2>
              <button
                className="ad-modalClose"
                onClick={() => {
                  setShowAssignModal(false);
                  resetAssignForm();
                  if (fromCoursesModal && selectedTeacher) {
                    setShowCoursesModal(true);
                    setFromCoursesModal(false);
                  }
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAssignSubmit}>
              <div className="ad-formGroup">
                <label className="ad-label">Docente *</label>
                <select
                  className={`ad-inputField ${assignFormErrors.usuario_id ? "ad-inputError" : ""}`}
                  value={assignFormData.usuario_id}
                  onChange={(e) => handleAssignFormChange("usuario_id", e.target.value)}
                  disabled={fromCoursesModal}
                  required
                  style={{
                    background: fromCoursesModal ? "#f8f9fa" : "#fff",
                    color: fromCoursesModal ? "#6c757d" : "inherit",
                    cursor: fromCoursesModal ? "not-allowed" : "pointer",
                  }}
                >
                  <option value="">Seleccionar docente...</option>
                  {allTeachers
                    .filter((t) => t.activo)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombres} {t.apellidos} - {t.email}
                      </option>
                    ))}
                </select>
                {assignFormErrors.usuario_id && <div className="ad-fieldError">{assignFormErrors.usuario_id}</div>}
                {fromCoursesModal && <div className="ad-infoTiny">🔒 Docente pre-seleccionado desde Cursos</div>}
              </div>

              <div className="ad-formGroup">
                <label className="ad-label">Curso *</label>
                <select
                  className={`ad-inputField ${assignFormErrors.curso_id ? "ad-inputError" : ""}`}
                  value={assignFormData.curso_id}
                  onChange={(e) => handleAssignFormChange("curso_id", e.target.value)}
                  required
                  disabled={!assignFormData.usuario_id}
                >
                  <option value="">
                    {!assignFormData.usuario_id ? "Primero seleccione un docente..." : "Seleccionar curso disponible..."}
                  </option>
                  {assignFormData.usuario_id &&
                    getAvailableCoursesForTeacher(assignFormData.usuario_id).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.codigo_curso} - {c.nombre}
                      </option>
                    ))}
                </select>
                {assignFormErrors.curso_id && <div className="ad-fieldError">{assignFormErrors.curso_id}</div>}

                {assignFormData.usuario_id && getAvailableCoursesForTeacher(assignFormData.usuario_id).length === 0 && (
                  <div className="ad-warnTiny">⚠️ Este docente ya está asignado a todos los cursos disponibles</div>
                )}
                {assignFormData.usuario_id && getAvailableCoursesForTeacher(assignFormData.usuario_id).length > 0 && (
                  <div className="ad-okTiny">
                    ✅ {getAvailableCoursesForTeacher(assignFormData.usuario_id).length} cursos disponibles para asignar
                  </div>
                )}
              </div>

              <div className="ad-formGroup">
                <label className="ad-label">Tipo de Asignación</label>
                <select
                  className="ad-inputField"
                  value={assignFormData.tipo_asignacion}
                  onChange={(e) => handleAssignFormChange("tipo_asignacion", e.target.value)}
                >
                  <option value="titular">Titular</option>
                  <option value="asistente">Asistente</option>
                  <option value="colaborador">Colaborador</option>
                </select>
              </div>

              <div className="ad-formGroup">
                <label className="ad-checkLabel">
                  <input
                    type="checkbox"
                    checked={assignFormData.activo}
                    onChange={(e) => handleAssignFormChange("activo", e.target.checked)}
                  />
                  <span>Asignación activa</span>
                </label>
              </div>

              <div className="ad-modalFooter">
                <button
                  type="button"
                  className="ad-btn ad-btn-outline"
                  onClick={() => {
                    setShowAssignModal(false);
                    resetAssignForm();
                    if (fromCoursesModal && selectedTeacher) {
                      setShowCoursesModal(true);
                      setFromCoursesModal(false);
                    }
                  }}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`ad-btn ad-btn-primary ${submitting ? "ad-btn-disabled" : ""}`}
                  disabled={
                    submitting ||
                    (assignFormData.usuario_id && getAvailableCoursesForTeacher(assignFormData.usuario_id).length === 0)
                  }
                >
                  {submitting ? "Asignando..." : "Asignar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar Asignación */}
      {showEditModal && selectedTeacher && (
        <div className="ad-modalOverlay">
          <div className="ad-modal">
            <div className="ad-modalHeader">
              <h2 className="ad-modalTitle">Editar Asignación</h2>
              <button
                className="ad-modalClose"
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedTeacher(null);
                }}
              >
                ×
              </button>
            </div>

            <div className="ad-infoBox">
              <div className="ad-strong">
                Docente: {selectedTeacher.nombres} {selectedTeacher.apellidos}
              </div>
              <div className="ad-muted">Curso: {selectedTeacher.selectedAssignment?.curso_nombre}</div>
            </div>

            <form onSubmit={handleEditSubmit}>
              <div className="ad-formGroup">
                <label className="ad-label">Tipo de Asignación</label>
                <select
                  className="ad-inputField"
                  value={editFormData.tipo_asignacion}
                  onChange={(e) => setEditFormData((p) => ({ ...p, tipo_asignacion: e.target.value }))}
                >
                  <option value="titular">Titular</option>
                  <option value="asistente">Asistente</option>
                  <option value="colaborador">Colaborador</option>
                </select>
              </div>

              <div className="ad-formGroup">
                <label className="ad-checkLabel">
                  <input
                    type="checkbox"
                    checked={editFormData.activo}
                    onChange={(e) => setEditFormData((p) => ({ ...p, activo: e.target.checked }))}
                  />
                  <span>Asignación activa</span>
                </label>
              </div>

              <div className="ad-modalFooter">
                <button
                  type="button"
                  className="ad-btn ad-btn-outline"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedTeacher(null);
                  }}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button type="submit" className="ad-btn ad-btn-success" disabled={submitting}>
                  {submitting ? "Actualizando..." : "Actualizar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cursos del Docente */}
      {showCoursesModal && selectedTeacher && (
        <div className="ad-modalOverlay">
          <div className="ad-modal ad-modalWide">
            <div className="ad-modalHeader ad-modalHeader--sticky">
              <h2 className="ad-modalTitle">
                <span className="ad-titleEmoji">📚</span>
                Cursos de {selectedTeacher.nombres} {selectedTeacher.apellidos}
              </h2>

              <button
                className="ad-btn ad-btn-success ad-btn-sm"
                onClick={() => {
                  setAssignFormData({
                    curso_id: "",
                    usuario_id: selectedTeacher.id,
                    tipo_asignacion: "titular",
                    activo: true,
                  });
                  setFromCoursesModal(true);
                  setShowAssignModal(true);
                  setShowCoursesModal(false);
                }}
              >
                + Asignar Curso
              </button>
            </div>

            {coursesLoading ? (
              <LoadingSpinner message="Cargando cursos..." />
            ) : (
              <>
                {selectedTeacher.asignaciones && selectedTeacher.asignaciones.length > 0 ? (
                  <div className="ad-courseList">
                    {selectedTeacher.asignaciones.map((a) => (
                      <div key={a.id} className={`ad-courseItem ${a.activo ? "" : "ad-courseItem-inactive"}`}>
                        {/* banda lateral por tipo */}
                        <div className="ad-courseAccent" style={{ background: getAssignmentTypeColor(a.tipo_asignacion) }} />
                        <div className="ad-courseContent">
                          <div className="ad-courseHead">
                            <div className="ad-courseTitleWrap">
                              <span className="ad-courseCode">{a.curso_codigo}</span>
                              <h3 className="ad-courseTitle" title={a.curso_nombre}>
                                {a.curso_nombre}
                              </h3>
                            </div>
                            <div className="ad-badges">
                              <span
                                className="ad-chip"
                                style={{ background: getAssignmentTypeColor(a.tipo_asignacion), color: "#fff" }}
                              >
                                {getAssignmentTypeText(a.tipo_asignacion)}
                              </span>
                              <span className={`ad-badge ${a.activo ? "ad-badge-active" : "ad-badge-inactive"}`}>
                                {a.activo ? "Activo" : "Inactivo"}
                              </span>
                            </div>
                          </div>

                          {/* meta en grid */}
                          <div className="ad-courseMetaGrid">
                            <div className="ad-metaItem">
                              <span className="ad-metaLabel">Asignado</span>
                              <span className="ad-metaValue">{new Date(a.fecha_asignacion).toLocaleDateString()}</span>
                            </div>
                            {/* Si tu backend expone más campos, puedes mostrarlos aquí
                            <div className="ad-metaItem">
                              <span className="ad-metaLabel">Sección</span>
                              <span className="ad-metaValue">{a.seccion || "—"}</span>
                            </div>
                            */}
                          </div>

                          <div className="ad-courseActions">
                            <button
                              className="ad-btn ad-btn-primary ad-btn-sm"
                              onClick={() => handleEditAssignment(selectedTeacher, a)}
                            >
                              ✏️ Editar
                            </button>
                            <button className="ad-btn ad-btn-danger ad-btn-sm" onClick={() => handleRemoveAssignment(a.id)}>
                              🗑️ Remover
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="ad-emptyInner">
                    <div className="ad-emptyIcon">📚</div>
                    <h3 className="ad-emptyTitle">No tiene cursos asignados</h3>
                    <p className="ad-emptyText">Este docente aún no tiene cursos asignados</p>
                    <button
                      className="ad-btn ad-btn-success"
                      onClick={() => {
                        setAssignFormData({
                          curso_id: "",
                          usuario_id: selectedTeacher.id,
                          tipo_asignacion: "titular",
                          activo: true,
                        });
                        setFromCoursesModal(true);
                        setShowAssignModal(true);
                        setShowCoursesModal(false);
                      }}
                    >
                      + Asignar Primer Curso
                    </button>
                  </div>
                )}
              </>
            )}

            <div className="ad-modalFooter">
              <button
                className="ad-btn ad-btn-outline"
                onClick={() => {
                  setShowCoursesModal(false);
                  setSelectedTeacher(null);
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ====== Styles (un solo <style>) ====== */
const styles = `
:root{--muted:#6c757d;--card:#fff;--bg:#f8f9fa;--border:rgba(0,0,0,.05)}
*{box-sizing:border-box}
.ad-container{padding:40px 20px;max-width:1400px;margin:0 auto;min-height:100vh;background:var(--bg)}
@media (max-width:640px){.ad-container{padding:20px 12px}}

.ad-card{background:var(--card);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.08);border:1px solid var(--border)}
.ad-headerBlock{margin-bottom:24px}
.ad-hero{display:flex;align-items:center;gap:16px;padding:24px}
.ad-heroEmoji{font-size:2.4rem}
.ad-title{font-size:2rem;margin:0 0 6px;font-weight:800}
.ad-title-blue{color:#2196F3}
.ad-subtitle{margin:0;font-size:1rem;color:var(--muted)}
.ad-backLink{text-decoration:none;color:var(--muted);font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px;margin-bottom:12px}
.ad-alertError{background:#ffebee;border:1px solid #f44336;color:#d32f2f;padding:10px 14px;border-radius:8px;margin:0 16px 16px}

/* Filtros */
.ad-filtersBar{padding:16px;margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.ad-searchWrap{flex:1;min-width:220px;position:relative}
.ad-input{width:100%;padding:12px 14px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;transition:border-color .15s;background:#fff}
.ad-input:focus{border-color:#2196F3}
.ad-clearBtn{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;font-size:18px;cursor:pointer;color:var(--muted);padding:4px}
.ad-select{padding:12px 14px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;min-width:150px;cursor:pointer;background:#fff}
@media (max-width:640px){.ad-filtersBar{flex-direction:column;align-items:stretch}.ad-select{width:100%}}

.ad-btn{border:none;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer;transition:transform .12s,box-shadow .12s}
.ad-btn:hover{transform:translateY(-1px)}
.ad-btn:disabled{opacity:.6;cursor:not-allowed}
.ad-btn-success{background:linear-gradient(135deg,#4CAF50,#2E7D32);color:#fff}
.ad-btn-primary{background:linear-gradient(135deg,#2196F3,#1976D2);color:#fff}
.ad-btn-gray{background:#6c757d;color:#fff}
.ad-btn-danger{background:linear-gradient(135deg,#f44336,#d32f2f);color:#fff}
.ad-btn-outline{background:#fff;color:var(--muted);border:2px solid #e9ecef}
.ad-btn-sm{padding:8px 12px;border-radius:8px;font-size:13px}
.ad-btn-plus{display:flex;align-items:center;gap:8px}

/* Stats (ocultas en móvil) */
.ad-statsGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:16px 0}
@media (max-width:640px){.ad-statsGrid{display:none}}
.ad-statCard{background:#fff;padding:16px;border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,.06);text-align:center;border:2px solid transparent}
.ad-statIcon{font-size:1.8rem;margin-bottom:6px}
.ad-statValue{font-size:1.3rem;font-weight:700}
.ad-statLabel{font-size:.9rem;color:var(--muted)}

.ad-filterIndicator{background:#e3f2fd;border:1px solid #2196f3;border-radius:8px;padding:10px 12px;margin:0 0 12px;display:flex;align-items:center;gap:10px;font-size:14px;color:#1976d2}

/* Listado (grid de cards) */
.ad-cardGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px}
@media (max-width:640px){.ad-cardGrid{grid-template-columns:1fr}}
.ad-teacherCard{border:1px solid #e9ecef;border-radius:16px;overflow:hidden;background:#fff;transition:transform .15s,box-shadow .15s;box-shadow:0 8px 24px rgba(0,0,0,.08)}
.ad-teacherCard:hover{transform:translateY(-6px);box-shadow:0 16px 40px rgba(0,0,0,.12)}
.ad-teacherHeader{background:linear-gradient(135deg,#2196F3,#1976D2);color:#fff;padding:16px}
.ad-teacherHeaderTop{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px}
.ad-emoji{font-size:2rem}
.ad-badge{padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;color:#fff}
.ad-badge-active{background:#4CAF50}
.ad-badge-inactive{background:#f44336}
.ad-teacherName{margin:0;font-size:1.2rem;font-weight:700}
.ad-teacherEmail{margin:2px 0 0;opacity:.95;font-size:.9rem}

.ad-teacherBody{padding:14px;display:grid;gap:10px}
.ad-row{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ad-rowLabel{font-size:.95rem;color:#2c3e50;font-weight:600}
.ad-muted{color:var(--muted)}
.ad-assignmentBox{background:#f8f9fa;padding:10px;border-radius:8px}
.ad-assignmentTitle{font-weight:700;color:#2c3e50;margin-bottom:6px}
.ad-assignmentItem{display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #e9ecef}
.ad-assignmentItem:last-child{border-bottom:none}
.ad-assignmentCourse{font-size:.95rem;color:#2c3e50}
.ad-chip{padding:2px 8px;border-radius:12px;font-size:11px;font-weight:700}

.ad-moreMuted{font-size:.8rem;color:var(--muted);margin-top:6px}
.ad-teacherFooter{padding:12px;display:flex;justify-content:flex-end}

/* Paginación */
.ad-pagination{padding:16px;margin-top:16px;display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap}
.ad-pageBtn{padding:8px 16px;border:1px solid #e9ecef;border-radius:6px;background:#fff;cursor:pointer}
.ad-pageBtn:disabled{opacity:.5;cursor:not-allowed;background:#f8f9fa}
.ad-pageMeta{color:var(--muted);font-size:14px}

/* Empty */
.ad-emptyCard{background:#fff;padding:50px 16px;border-radius:16px;text-align:center;color:var(--muted);box-shadow:0 4px 20px rgba(0,0,0,.08);margin-top:8px}
.ad-emptyInner{text-align:center;padding:24px;color:var(--muted)}
.ad-emptyIcon{font-size:2.4rem;margin-bottom:12px}
.ad-emptyTitle{margin:0 0 6px;color:#2c3e50}
.ad-emptyText{margin:0 0 12px}

/* Error */
.ad-errorCard{background:#fff;padding:32px;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.08);border:2px solid #f44336;max-width:720px;margin:40px auto;text-align:center}
.ad-errorIcon{font-size:3rem;margin-bottom:16px}
.ad-errorTitle{color:#f44336;margin:0 0 12px}
.ad-errorText{color:var(--muted);margin:0 0 18px}

/* Modales */
.ad-modalOverlay{position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:1100;padding:16px}
.ad-modal{background:#fff;border-radius:16px;padding:24px;max-width:520px;width:100%;max-height:90vh;overflow:auto}
.ad-modalWide{max-width:900px}
.ad-modalHeader{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;gap:12px}
.ad-modalHeader--sticky{position:sticky;top:0;background:#fff;z-index:2;padding-top:8px;padding-bottom:8px;border-bottom:1px solid #eee}
.ad-modalTitle{margin:0;color:#2c3e50;display:flex;align-items:center;gap:10px}
.ad-titleEmoji{font-size:1.2rem}
.ad-modalClose{background:none;border:none;font-size:24px;cursor:pointer;color:var(--muted)}
.ad-modalFooter{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}

/* Formularios */
.ad-formGroup{margin-bottom:16px}
.ad-label{display:block;margin-bottom:8px;font-weight:600;color:#2c3e50}
.ad-inputField{width:100%;padding:12px;border:2px solid #e9ecef;border-radius:8px;font-size:16px;background:#fff}
.ad-inputField:focus{outline:none;border-color:#2196F3}
.ad-inputError{border-color:#f44336 !important}
.ad-fieldError{color:#f44336;font-size:13px;margin-top:4px}
.ad-checkLabel{display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:#2c3e50}
.ad-infoTiny{color:#2196F3;font-size:12px;margin-top:6px}
.ad-warnTiny{color:#ff9800;font-size:13px;margin-top:6px}
.ad-okTiny{color:#4CAF50;font-size:12px;margin-top:6px}
.ad-infoBox{margin-bottom:16px;padding:14px;background:#f8f9fa;border-radius:8px}
.ad-strong{font-weight:700;color:#2c3e50}

/* ===== Cursos (diseño mejorado y responsive) ===== */
.ad-courseList{display:grid;gap:12px;max-height:60vh;overflow:auto;padding-right:2px}
.ad-courseItem{display:grid;grid-template-columns:6px 1fr;border:1px solid #e9ecef;border-radius:12px;background:#fff;box-shadow:0 4px 12px rgba(0,0,0,.05);overflow:hidden;transition:transform .12s,box-shadow .12s}
.ad-courseItem:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.08)}
.ad-courseItem-inactive{opacity:.85;background:#fafafa}
.ad-courseAccent{width:6px}
.ad-courseContent{padding:14px}

.ad-courseHead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.ad-courseTitleWrap{min-width:200px;max-width:100%}
.ad-courseCode{display:inline-block;font-size:.75rem;font-weight:800;letter-spacing:.04em;background:#eef6ff;color:#1976D2;border:1px solid #d5e8ff;padding:2px 8px;border-radius:999px;margin-bottom:6px}
.ad-courseTitle{margin:0;font-size:1.05rem;line-height:1.35;color:#2c3e50;word-break:break-word}

.ad-badges{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ad-badge{padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;color:#fff}
.ad-badge-active{background:#4CAF50}
.ad-badge-inactive{background:#f44336}

/* Meta en grid */
.ad-courseMetaGrid{display:grid;grid-template-columns:repeat(3,minmax(120px,1fr));gap:10px;margin:12px 0 6px}
@media (max-width:640px){.ad-courseMetaGrid{grid-template-columns:repeat(2,minmax(120px,1fr))}}
.ad-metaItem{background:#f8f9fb;border:1px solid #eef1f4;border-radius:10px;padding:10px}
.ad-metaLabel{display:block;font-size:.72rem;color:#718096;margin-bottom:4px}
.ad-metaValue{font-weight:700;color:#2c3e50;font-size:.95rem}

/* Acciones */
.ad-courseActions{display:flex;gap:8px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap}
`;

export default AdminDocentes;
