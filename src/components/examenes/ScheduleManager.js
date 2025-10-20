// src/components/examenes/ScheduleManager.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { useAuth } from "../../context/AuthContext";
import LoadingSpinner from "../LoadingSpinner";
// 👇 mantener este import, se usa para gestionar preguntas
import ManageQuestionsModal from "./exams/ManageQuestionsModal";

export default function ScheduleManager() {
  const ITEMS_PER_PAGE = 10;
  const { user } = useAuth();

  // --------------------------
  // Estado: filtros y UI base
  // --------------------------
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [courseFilter, setCourseFilter] = useState(""); // "" | id
  const [examFrom, setExamFrom] = useState("");
  const [examTo, setExamTo] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [, setError] = useState(null);

  // --------------------------
  // Estado: datos horarios
  // --------------------------
  const [examsData, setExamsData] = useState({
    exams: [],
    pagination: { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
  });
  const [examStats, setExamStats] = useState({
    total_horarios: 0, horarios_activos: 0, cupos_totales: 0, cupos_ocupados: 0, estudiantes_agendados: 0,
  });

  // --------------------------
  // Estado: crear horario
  // --------------------------
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    curso_id: "", // ← ahora vacío, se debe seleccionar uno real
    is_virtual: false,
    fecha_examen: "",
    hora_inicio: "",
    hora_fin: "",
    cupos_disponibles: 20
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // --------------------------
  // Estado: estudiantes
  // --------------------------
  const [showStudentsModal, setShowStudentsModal] = useState(false);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [examStudents, setExamStudents] = useState([]);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentsLoading, setStudentsLoading] = useState(false);

  // --------------------------
  // Estado: cursos
  // --------------------------
  const [courses, setCourses] = useState([]);

  // --------------------------
  // Estado: gestionar exámenes por horario
  // --------------------------
  const [showManageExams, setShowManageExams] = useState(false);
  const [scheduleForExams, setScheduleForExams] = useState(null);
  const [examsInSchedule, setExamsInSchedule] = useState([]);
  const [examForm, setExamForm] = useState({
    nombre: "",
    descripcion: "",
    numero_preguntas: 10,
    porcentaje_aprobacion: 70,
    tiempo_limite_minutos: 60,
    activo: true,
  });
  const [examFormErrors, setExamFormErrors] = useState({});
  const [examSubmitting, setExamSubmitting] = useState(false);
  const [editingExamId, setEditingExamId] = useState(null);

  // --------------------------
  // Estado: preguntas del examen
  // --------------------------
  const [showQuestions, setShowQuestions] = useState(false);
  const [examForQuestions, setExamForQuestions] = useState(null);

  // --------------------------
  // SELECCIÓN MÚLTIPLE — horarios
  // --------------------------
  const [selectedSchedules, setSelectedSchedules] = useState(new Set()); // Set<id>
  const scheduleMasterRef = useRef(null);
  const [scheduleBulkBusy, setScheduleBulkBusy] = useState(false);

  const scheduleIdsOnPage = useMemo(
    () => (Array.isArray(examsData.exams) ? examsData.exams.map((e) => e.id) : []),
    [examsData.exams]
  );
  const schedulesAllSelected = scheduleIdsOnPage.length > 0 && scheduleIdsOnPage.every((id) => selectedSchedules.has(id));
  const schedulesSomeSelected = scheduleIdsOnPage.some((id) => selectedSchedules.has(id));
  const schedulesSelectedCount = selectedSchedules.size;

  useEffect(() => {
    if (scheduleMasterRef.current) {
      scheduleMasterRef.current.indeterminate = !schedulesAllSelected && schedulesSomeSelected;
    }
  }, [schedulesAllSelected, schedulesSomeSelected]);

  // Limpia selección al cambiar de página/datos
  useEffect(() => {
    setSelectedSchedules(new Set());
  }, [currentPage, examsData.exams]);

  const toggleAllSchedules = () => {
    setSelectedSchedules((prev) => {
      const next = new Set(prev);
      if (schedulesAllSelected) {
        scheduleIdsOnPage.forEach((id) => next.delete(id));
      } else {
        scheduleIdsOnPage.forEach((id) => next.add(id));
      }
      return next;
    });
  };
  const toggleOneSchedule = (id) => {
    setSelectedSchedules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const clearScheduleSelection = () => setSelectedSchedules(new Set());

  const handleBulkDeleteSchedules = async () => {
    if (schedulesSelectedCount === 0) return;
    const msg =
      `¿Eliminar ${schedulesSelectedCount} horario${schedulesSelectedCount > 1 ? "s" : ""} seleccionado${schedulesSelectedCount > 1 ? "s" : ""}? ` +
      `Esta acción no se puede deshacer.`;
    if (!window.confirm(msg)) return;
    try {
      setScheduleBulkBusy(true);
      const ids = Array.from(selectedSchedules);
      await Promise.allSettled(ids.map((id) => deleteExamSchedule(id)));
      clearScheduleSelection();
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (e) {
      alert(e?.message || "No se pudieron eliminar los horarios seleccionados.");
    } finally {
      setScheduleBulkBusy(false);
    }
  };

  // --------------------------
  // SELECCIÓN MÚLTIPLE — exámenes del horario (modal)
  // --------------------------
  const [selectedExamsInModal, setSelectedExamsInModal] = useState(new Set()); // Set<id>
  const modalMasterRef = useRef(null);
  const [modalBulkBusy, setModalBulkBusy] = useState(false);

  const modalExamIds = useMemo(
    () => (Array.isArray(examsInSchedule) ? examsInSchedule.map((e) => e.id) : []),
    [examsInSchedule]
  );
  const modalAllSelected = modalExamIds.length > 0 && modalExamIds.every((id) => selectedExamsInModal.has(id));
  const modalSomeSelected = modalExamIds.some((id) => selectedExamsInModal.has(id));
  const modalSelectedCount = selectedExamsInModal.size;

  useEffect(() => {
    if (modalMasterRef.current) {
      modalMasterRef.current.indeterminate = !modalAllSelected && modalSomeSelected;
    }
  }, [modalAllSelected, modalSomeSelected]);

  const clearModalSelection = () => setSelectedExamsInModal(new Set());

  const toggleAllModalExams = () => {
    setSelectedExamsInModal((prev) => {
      const next = new Set(prev);
      if (modalAllSelected) modalExamIds.forEach((id) => next.delete(id));
      else modalExamIds.forEach((id) => next.add(id));
      return next;
    });
  };
  const toggleOneModalExam = (id) => {
    setSelectedExamsInModal((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDeleteModalExams = async () => {
    if (modalSelectedCount === 0) return;
    const msg =
      `¿Eliminar ${modalSelectedCount} examen${modalSelectedCount > 1 ? "es" : ""} seleccionado${modalSelectedCount > 1 ? "s" : ""}? ` +
      `Esta acción no se puede deshacer.`;
    if (!window.confirm(msg)) return;
    try {
      setModalBulkBusy(true);
      const ids = Array.from(selectedExamsInModal);
      await Promise.allSettled(ids.map((id) => deleteExam(id)));
      clearModalSelection();
      if (scheduleForExams) await loadExamsInThisSchedule(scheduleForExams.id);
    } catch (e) {
      alert(e?.message || "No se pudieron eliminar los exámenes seleccionados.");
    } finally {
      setModalBulkBusy(false);
    }
  };

  // --------------------------
  // API
  // --------------------------
  const {
    // horarios
    fetchExamSchedules, fetchExamStats, createExamSchedule, updateExamSchedule, deleteExamSchedule,
    // estudiantes en horario
    fetchExamStudents, fetchAvailableStudents, addStudentToExam, removeStudentFromExam, updateStudentExamStatus, setStudentExamEnabled,
    // cursos
    fetchCourses,
    // exámenes (definición)
    fetchExams, createExam, updateExam, deleteExam,
  } = useFuncion();

  // --------------------------
  // Helpers de formato
  // --------------------------
  const formatTime = (t) => !t ? "" : new Date(`2000-01-01T${t}`).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const formatDate = (d) => !d ? "" : new Date(d).toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const formatTimeShort = (t) => new Date(`2000-01-01T${t}`).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const formatDateLong = (d) => new Date(d).toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  // --------------------------
  // Cargar cursos
  // --------------------------
  useEffect(() => {
    (async () => {
      const parametros = { page: 1, limit: 100, search: "" };
      const data = await fetchCourses(parametros);
      const arr = Array.isArray(data) ? data : (data?.courses || []);
      setCourses(arr);
      // Ya no se setea un curso "Global"; el usuario debe elegir uno
    })();
  }, [fetchCourses]);

  const courseOptions = useMemo(
    () => (courses || []).map((c) => ({
      value: String(c.id),
      label: `${c.nombre}${c.codigo_curso ? ` (${c.codigo_curso})` : ""}`,
    })),
    [courses]
  );

  // --------------------------
  // Cargar horarios (con filtros)
  // --------------------------
  const loadExams = useCallback(async (
    page = 1, search = "", dateFilter = "", status = "", course = "", fFrom = "", fTo = ""
  ) => {
    try {
      setLoading(true); setError(null);
      const params = { page, limit: ITEMS_PER_PAGE };
      if (search?.trim()) params.search = search.trim();
      if (dateFilter?.trim()) params.fecha = dateFilter.trim();
      if (status?.trim()) params.status = status.trim();
      if (fFrom?.trim()) params.fecha_desde = fFrom.trim();
      if (fTo?.trim()) params.fecha_hasta = fTo.trim();

      if (course?.trim) {
        const asNum = Number(course);
        if (!Number.isNaN(asNum) && String(asNum) === course) params.curso_id = asNum;
        else if (course) params.codigo_curso = course;
      }

      const data = await fetchExamSchedules(params);
      setExamsData({
        exams: data?.schedules || [],
        pagination: data?.pagination || { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false }
      });
    } catch (err) {
      console.error("❌ Error cargando horarios:", err);
      setError(err.message);
      setExamsData({ exams: [], pagination: { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false } });
    } finally { setLoading(false); }
  }, [fetchExamSchedules]);

  const loadExamStats = useCallback(async () => {
    try { setExamStats(await fetchExamStats()); } catch (e) { console.error(e); }
  }, [fetchExamStats]);

  useEffect(() => { loadExamStats(); loadExams(1, "", "", "", "", "", ""); }, [loadExamStats, loadExams]);
  useEffect(() => { setCurrentPage(1); }, [searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo]);
  useEffect(() => { loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo); },
    [currentPage, loadExams, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo]);

  // --------------------------
  // Crear horario
  // --------------------------
  const handleFormChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: null }));
  };
  const validateForm = () => {
    const errors = {};
    const today = new Date().toISOString().split("T")[0];
    if (!formData.curso_id) errors.curso_id = "Curso es requerido";
    if (!formData.fecha_examen) errors.fecha_examen = "Fecha de examen es requerida";
    else if (formData.fecha_examen < today) errors.fecha_examen = "La fecha debe ser futura";
    if (formData.is_virtual === undefined || formData.is_virtual === null) errors.is_virtual = "Modalidad es requerida";
    if (!formData.hora_inicio) errors.hora_inicio = "Hora de inicio es requerida";
    if (!formData.hora_fin) errors.hora_fin = "Hora de fin es requerida";
    else if (formData.hora_inicio && formData.hora_fin <= formData.hora_inicio) errors.hora_fin = "La hora de fin debe ser posterior";
    if (!formData.cupos_disponibles || formData.cupos_disponibles < 1) errors.cupos_disponibles = "Mínimo 1 cupo";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        curso_id: Number(formData.curso_id)
      };
      await createExamSchedule(payload);
      setShowAddModal(false);
      setFormData({
        curso_id: "",
        is_virtual: false,
        fecha_examen: "",
        hora_inicio: "",
        hora_fin: "",
        cupos_disponibles: 20
      });
      setFormErrors({});
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); } finally { setSubmitting(false); }
  };

  // --------------------------
  // Acciones sobre horario
  // --------------------------
  const handleDelete = async (examId) => {
    if (!window.confirm("¿Eliminar este horario?")) return;
    try {
      await deleteExamSchedule(examId);
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); }
  };
  const handleToggleStatus = async (examId, currentStatus) => {
    try {
      await updateExamSchedule(examId, { activo: !currentStatus });
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); }
  };

  // --------------------------
  // Estudiantes por horario
  // --------------------------
  const handleViewStudents = async (exam) => {
    setSelectedExam(exam); setStudentsLoading(true);
    try {
      setExamStudents(await fetchExamStudents(exam.id) || []);
      setShowStudentsModal(true);
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };
  const handleShowAddStudent = async () => {
    setStudentsLoading(true);
    try {
      setAvailableStudents(await fetchAvailableStudents(selectedExam.id) || []);
      setShowAddStudentModal(true);
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };
  const handleAddStudent = async () => {
    if (!selectedStudentId) return;
    setStudentsLoading(true);
    try {
      await addStudentToExam(selectedExam.id, selectedStudentId);
      setExamStudents(await fetchExamStudents(selectedExam.id) || []);
      setShowAddStudentModal(false);
      setSelectedStudentId("");
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };
  const handleRemoveStudent = async (studentId) => {
    if (!window.confirm("¿Remover este estudiante?")) return;
    setStudentsLoading(true);
    try {
      await removeStudentFromExam(selectedExam.id, studentId);
      setExamStudents(await fetchExamStudents(selectedExam.id) || []);
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };
  const handleUpdateStudentStatus = async (studentId, newStatus) => {
    setStudentsLoading(true);
    try {
      await updateStudentExamStatus(selectedExam.id, studentId, newStatus);
      setExamStudents(await fetchExamStudents(selectedExam.id) || []);
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };
  const handleToggleEnable = async (studentId, nextEnabled) => {
    setStudentsLoading(true);
    try {
      await setStudentExamEnabled(selectedExam.id, studentId, nextEnabled, user?.id);
      setExamStudents(await fetchExamStudents(selectedExam.id) || []);
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); } finally { setStudentsLoading(false); }
  };

  // --------------------------
  // Exámenes dentro de un horario
  // --------------------------
  const loadExamsInThisSchedule = useCallback(async (scheduleId) => {
    // intenta pedir por horario; si backend no filtra, hacemos filtro local
    const data = await fetchExams?.({ horario_examen_id: scheduleId });
    const list = Array.isArray(data) ? data : (data?.exams || []);
    const filtered = list.filter(ex => Number(ex.horario_examen_id) === Number(scheduleId));
    setExamsInSchedule(filtered);
    setSelectedExamsInModal(new Set()); // limpia selección al refrescar
  }, [fetchExams]);

  const openManageExams = async (schedule) => {
    setScheduleForExams(schedule);
    await loadExamsInThisSchedule(schedule.id);
    setShowManageExams(true);
    // preparar form vacío
    setEditingExamId(null);
    setExamForm({
      nombre: "",
      descripcion: "",
      numero_preguntas: 10,
      porcentaje_aprobacion: 70,
      tiempo_limite_minutos: 60,
      activo: true,
    });
    setExamFormErrors({});
  };

  const validateExamForm = () => {
    const e = {};
    if (!examForm.nombre?.trim()) e.nombre = "Nombre es requerido";
    if (examForm.numero_preguntas < 1) e.numero_preguntas = "Debe ser ≥ 1";
    const p = Number(examForm.porcentaje_aprobacion);
    if (isNaN(p) || p <= 0 || p > 100) e.porcentaje_aprobacion = "Debe estar entre 1 y 100";
    if (examForm.tiempo_limite_minutos < 1) e.tiempo_limite_minutos = "Debe ser ≥ 1";
    setExamFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const submitExam = async (ev) => {
    ev.preventDefault();
    if (!scheduleForExams) return;
    if (!validateExamForm()) return;
    setExamSubmitting(true);
    try {
      const payload = {
        ...examForm,
        curso_id: Number(scheduleForExams.curso_id),
        horario_examen_id: Number(scheduleForExams.id),
      };
      if (editingExamId) {
        await updateExam(editingExamId, payload);
      } else {
        await createExam(payload);
      }
      await loadExamsInThisSchedule(scheduleForExams.id);
      // reset form
      setEditingExamId(null);
      setExamForm({
        nombre: "",
        descripcion: "",
        numero_preguntas: 10,
        porcentaje_aprobacion: 70,
        tiempo_limite_minutos: 60,
        activo: true,
      });
      setExamFormErrors({});
    } catch (e) {
      alert(e?.message || "No se pudo guardar el examen.");
    } finally {
      setExamSubmitting(false);
    }
  };

  const editExam = (ex) => {
    setEditingExamId(ex.id);
    setExamForm({
      nombre: ex.nombre || "",
      descripcion: ex.descripcion || "",
      numero_preguntas: ex.numero_preguntas ?? 10,
      porcentaje_aprobacion: Number(ex.porcentaje_aprobacion ?? 70),
      tiempo_limite_minutos: ex.tiempo_limite_minutos ?? 60,
      activo: !!ex.activo,
    });
    setExamFormErrors({});
  };

  const removeExam = async (id) => {
    if (!window.confirm("¿Eliminar este examen?")) return;
    await deleteExam(id);
    await loadExamsInThisSchedule(scheduleForExams.id);
  };

  const clearFilters = () => {
    setSearchTerm(""); setFilterDate(""); setFilterStatus("");
    setCourseFilter(""); setExamFrom(""); setExamTo("");
    setCurrentPage(1);
  };

  // --------------------------
  // Derivados de UI
  // --------------------------
  const activeCount = [searchTerm, filterStatus, courseFilter, filterDate, examFrom, examTo].filter(Boolean).length;
  const anyFilterOn = activeCount > 0;
  const statusLabel = filterStatus === "activo" ? "Activos" : filterStatus === "inactivo" ? "Inactivos" : "";
  const courseLabel = useMemo(() => {
    if (!courseFilter) return "";
    const found = courseOptions.find(o => String(o.value) === String(courseFilter));
    return found ? found.label : courseFilter;
  }, [courseFilter, courseOptions]);

  // ===========================
  // Render
  // ===========================
  return (
    <>
      {/* Header */}
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0, color: "#111827", fontSize: "1.25rem" }}>Horarios de examen</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>Administra fechas, cupos, estudiantes agendados y exámenes del horario.</p>
      </div>

      {/* Filtros */}
      <div style={{ background: "white", padding: 16, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,.1)", marginBottom: 24, position: "relative" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          {/* búsqueda */}
          <div style={{ flex: 1, minWidth: 280, position: "relative" }}>
            <input
              type="text"
              placeholder="🔍 Buscar horarios..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: "90%", padding: "12px 16px", paddingRight: searchTerm ? 40 : 16, border: "2px solid #e9ecef", borderRadius: 12, fontSize: 16, outline: "none", transition: "all .3s" }}
              onFocus={(e) => (e.target.style.borderColor = "#4CAF50")}
              onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#6b7280", fontSize: 18 }}
                title="Limpiar búsqueda"
              >✕</button>
            )}
          </div>

          <button
            onClick={() => setFiltersOpen(v => !v)}
            style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "white", border: "1px solid #e5e7eb", padding: "10px 14px", borderRadius: 10, cursor: "pointer", fontWeight: 600, color: "#111827" }}
            title="Mostrar filtros"
          >
            ⚙️ Filtros
            {activeCount > 0 && (
              <span style={{ marginLeft: 4, minWidth: 20, height: 20, borderRadius: 999, background: "#111827", color: "white", fontSize: 12, lineHeight: "20px", textAlign: "center", padding: "0 6px" }}>
                {activeCount}
              </span>
            )}
          </button>

          {anyFilterOn && (
            <button
              onClick={clearFilters}
              style={{ background: "#6c757d", color: "white", border: "none", padding: "10px 16px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Limpiar
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            style={{ marginLeft: "auto", background: "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", border: "none", padding: "10px 18px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <span style={{ fontSize: 18 }}>＋</span> Nuevo Horario
          </button>
        </div>

        {/* chips de filtros activos */}
        {(statusLabel || courseLabel || filterDate || examFrom || examTo || searchTerm) && (
          <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {searchTerm && (
              <span style={pillStyle()}>Buscar: “{searchTerm}”
                <button style={iconBtn()} onClick={() => setSearchTerm("")} title="Quitar">✕</button>
              </span>
            )}
            {statusLabel && (
              <span style={pillStyle()}>Estado: {statusLabel}
                <button style={iconBtn()} onClick={() => setFilterStatus("")} title="Quitar">✕</button>
              </span>
            )}
            {courseLabel && (
              <span style={pillStyle()}>Curso: {courseLabel}
                <button style={iconBtn()} onClick={() => setCourseFilter("")} title="Quitar">✕</button>
              </span>
            )}
            {filterDate && (
              <span style={pillStyle()}>Fecha: {filterDate}
                <button style={iconBtn()} onClick={() => setFilterDate("")} title="Quitar">✕</button>
              </span>
            )}
            {(examFrom || examTo) && (
              <span style={pillStyle()}>
                Rango: {examFrom || "…"} — {examTo || "…"}
                <button style={iconBtn()} onClick={() => { setExamFrom(""); setExamTo(""); }} title="Quitar">✕</button>
              </span>
            )}
          </div>
        )}

        {/* panel de filtros */}
        {filtersOpen && (
          <div style={{ position: "absolute", zIndex: 50, top: "calc(100% - 8px)", left: 16, right: 16, background: "white", border: "1px solid #e5e7eb", borderRadius: 12, boxShadow: "0 12px 32px rgba(0,0,0,.12)", padding: 16, marginTop: 8 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              {/* estado */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelSm()}>Estado</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={selectBase()}
                >
                  <option value="">Todos</option>
                  <option value="activo">Activos</option>
                  <option value="inactivo">Inactivos</option>
                </select>
              </div>

              {/* curso */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelSm()}>Curso</label>
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  style={selectBase()}
                >
                  <option value="">Todos los cursos</option>
                  {courseOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              {/* fecha exacta */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelSm()}>Fecha exacta</label>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => { setFilterDate(e.target.value); if (e.target.value) { setExamFrom(""); setExamTo(""); } }}
                  style={inputBase()}
                />
              </div>

              {/* rango fechas */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelSm()}>Examen desde</label>
                <input
                  type="date"
                  value={examFrom}
                  onChange={(e) => { setExamFrom(e.target.value); if (e.target.value) setFilterDate(""); }}
                  style={inputBase()}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <label style={labelSm()}>Examen hasta</label>
                <input
                  type="date"
                  value={examTo}
                  onChange={(e) => { setExamTo(e.target.value); if (e.target.value) setFilterDate(""); }}
                  style={inputBase()}
                />
              </div>
            </div>

            <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end", gap: 8 }}>
              {anyFilterOn && (
                <button onClick={clearFilters} style={{ background: "white", border: "1px solid #e5e7eb", padding: "8px 12px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                  Limpiar todo
                </button>
              )}
              <button onClick={() => setFiltersOpen(false)} style={{ background: "#111827", color: "white", border: "none", padding: "8px 14px", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Total Horarios", value: examStats.total_horarios || 0, icon: "📅", color: "#2196F3" },
          { label: "Horarios Activos", value: examStats.horarios_activos || 0, icon: "✅", color: "#4CAF50" },
          { label: "Cupos Totales", value: examStats.cupos_totales || 0, icon: "🎯", color: "#FF9800" },
          { label: "Estudiantes Agendados", value: examStats.estudiantes_agendados || 0, icon: "👥", color: "#9C27B0" },
        ].map((stat, i) => (
          <div key={i} style={{ background: "white", padding: 20, borderRadius: 12, boxShadow: "0 4px 15px rgba(0,0,0,.1)", textAlign: "center", border: `2px solid ${stat.color}20` }}>
            <div style={{ fontSize: "2rem", marginBottom: 8 }}>{stat.icon}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: ".9rem", color: "#6c757d" }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Lista / Tabla de horarios */}
      {loading ? (
        <LoadingSpinner message="Cargando horarios de examen..." />
      ) : examsData.exams.length === 0 ? (
        <div style={{ background: "white", borderRadius: 16, padding: 40, textAlign: "center", color: "#6c757d", boxShadow: "0 8px 32px rgba(0,0,0,.1)" }}>
          <div style={{ fontSize: "3rem", marginBottom: 16 }}>📅</div>
          <h3 style={{ margin: 0 }}>No se encontraron horarios de examen</h3>
          <p style={{ marginTop: 8 }}>No hay horarios disponibles</p>
        </div>
      ) : (
        <>
          <div style={{ background: "white", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,.1)", overflow: "hidden" }}>
            <div style={{ padding: 24, borderBottom: "1px solid #e9ecef", background: "linear-gradient(135deg, #f8f9fa, #e9ecef)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <h3 style={{ margin: 0, color: "#2c3e50", fontWeight: 700 }}>Horarios de Examen ({examsData.exams.length})</h3>

              {/* Barra de acciones en lote */}
              {schedulesSelectedCount > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, background: "#eef2ff", border: "1px solid #c7d2fe", color: "#4338ca", padding: "4px 8px", borderRadius: 999, fontWeight: 700 }}>
                    {schedulesSelectedCount} seleccionado{schedulesSelectedCount > 1 ? "s" : ""}
                  </span>
                  <button
                    onClick={handleBulkDeleteSchedules}
                    disabled={scheduleBulkBusy}
                    style={{ border: "1px solid #f44336", color: "#f44336", background: "#FFEBEE", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 800, cursor: scheduleBulkBusy ? "not-allowed" : "pointer", opacity: scheduleBulkBusy ? 0.7 : 1 }}
                  >
                    {scheduleBulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
                  </button>
                  <button
                    onClick={clearScheduleSelection}
                    disabled={scheduleBulkBusy}
                    style={{ border: "1px solid #e5e7eb", color: "#111827", background: "#fff", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: scheduleBulkBusy ? "not-allowed" : "pointer", opacity: scheduleBulkBusy ? 0.7 : 1 }}
                  >
                    Limpiar
                  </button>
                </div>
              )}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f8f9fa" }}>
                    <th style={{ padding: 12, textAlign: "center", width: 44 }}>
                      <input
                        ref={scheduleMasterRef}
                        type="checkbox"
                        checked={schedulesAllSelected}
                        onChange={toggleAllSchedules}
                        title={schedulesAllSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                        disabled={scheduleBulkBusy}
                      />
                    </th>
                    <th style={th()}>Fecha y Hora</th>
                    <th style={thCenter()}>Cupos</th>
                    <th style={thCenter()}>Estudiantes</th>
                    <th style={thCenter()}>Estado</th>
                    <th style={thCenter()}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {examsData.exams.map((exam) => {
                    const isChecked = selectedSchedules.has(exam.id);
                    return (
                      <tr key={exam.id} style={{ borderBottom: "1px solid #f1f3f4", transition: "all .2s" }}
                        onMouseOver={(e) => (e.currentTarget.style.background = "#f8f9fa")}
                        onMouseOut={(e) => (e.currentTarget.style.background = "white")}>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleOneSchedule(exam.id)}
                            disabled={scheduleBulkBusy}
                            title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                          />
                        </td>

                        <td style={{ padding: 16 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg, #2196F3, #1976D2)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: 16 }}>
                              📅
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatDate(exam.fecha_examen)}</div>
                              <div style={{ fontSize: 14, color: "#6c757d" }}>
                                {formatTime(exam.hora_inicio)} - {formatTime(exam.hora_fin)}
                              </div>
                              <div style={{ fontSize: 13, color: "#6c757d", marginTop: 4 }}>
                                Curso:{" "}
                                <span style={{ fontWeight: 600, color: "#1f2937" }}>
                                  {exam.curso_nombre || "—"}
                                </span>
                                {exam.codigo_curso ? (
                                  <span style={{ marginLeft: 8, fontSize: 12, padding: "2px 8px", borderRadius: 999, background: "#eef2ff", color: "#4338ca", border: "1px solid #c7d2fe", verticalAlign: "middle" }}>
                                    {exam.codigo_curso}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: 16, textAlign: "center" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            <div style={{ fontWeight: 600, color: "#2c3e50" }}>
                              {exam.cupos_ocupados || 0} / {exam.cupos_disponibles || 0}
                            </div>
                            <div style={{ width: 60, height: 6, background: "#e9ecef", borderRadius: 3, overflow: "hidden" }}>
                              <div
                                style={{
                                  width: `${((exam.cupos_ocupados || 0) / (exam.cupos_disponibles || 1)) * 100}%`,
                                  height: "100%",
                                  background: (exam.cupos_ocupados || 0) >= (exam.cupos_disponibles || 0) ? "#f44336" : "#4CAF50",
                                  transition: "all .3s",
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: 16, textAlign: "center" }}>
                          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                            <button
                              onClick={() => handleViewStudents(exam)}
                              style={{ background: "#e3f2fd", color: "#1976d2", border: "none", padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                            >👥 Ver ({exam.cupos_ocupados || 0})</button>
                            <button
                              onClick={() => openManageExams(exam)}
                              style={{ background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0", padding: "6px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                            >🧪 Exámenes</button>
                          </div>
                        </td>
                        <td style={{ padding: 16, textAlign: "center" }}>
                          <button
                            onClick={() => handleToggleStatus(exam.id, exam.activo)}
                            style={{ background: exam.activo ? "#4CAF5020" : "#f4433620", color: exam.activo ? "#4CAF50" : "#f44336", border: "none", padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer", textTransform: "capitalize" }}
                          >
                            {exam.activo ? "Activo" : "Inactivo"}
                          </button>
                        </td>
                        <td style={{ padding: 16, textAlign: "center" }}>
                          <button
                            onClick={() => handleDelete(exam.id)}
                            style={{ background: "none", border: "1px solid #f44336", color: "#f44336", padding: "6px 12px", borderRadius: 6, cursor: "pointer", fontSize: 12 }}
                            onMouseOver={(e) => { e.target.style.background = "#f4433620"; }}
                            onMouseOut={(e) => { e.target.style.background = "none"; }}
                          >
                            🗑️ Eliminar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Paginación */}
          {examsData.pagination.totalPages > 1 && (
            <div style={{ background: "white", padding: 20, borderRadius: 12, boxShadow: "0 4px 20px rgba(0,0,0,.1)", marginTop: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ color: "#6c757d", fontSize: 14 }}>
                Mostrando {examsData.exams.length} de {examsData.pagination.total} horarios
                <br />Página {currentPage} de {examsData.pagination.totalPages}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button disabled={currentPage <= 1} onClick={() => setCurrentPage(1)} style={pgBtn(currentPage <= 1)} title="Primera página">⏮️</button>
                <button disabled={currentPage <= 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} style={pgBtn(currentPage <= 1)}>← Anterior</button>
                {Array.from({ length: Math.min(5, examsData.pagination.totalPages) }, (_, i) => {
                  let p; const tp = examsData.pagination.totalPages;
                  if (tp <= 5) p = i + 1;
                  else if (currentPage <= 3) p = i + 1;
                  else if (currentPage >= tp - 2) p = tp - 4 + i;
                  else p = currentPage - 2 + i;
                  return (
                    <button key={p} onClick={() => setCurrentPage(p)} style={{ padding: "8px 12px", border: "1px solid #e9ecef", borderRadius: 6, cursor: "pointer", background: p === currentPage ? "#4CAF50" : "white", color: p === currentPage ? "white" : "#333", fontWeight: p === currentPage ? 600 : "normal" }}>
                      {p}
                    </button>
                  );
                })}
                <button disabled={currentPage >= examsData.pagination.totalPages} onClick={() => setCurrentPage(p => Math.min(examsData.pagination.totalPages, p + 1))} style={pgBtn(currentPage >= examsData.pagination.totalPages)}>Siguiente →</button>
                <button disabled={currentPage >= examsData.pagination.totalPages} onClick={() => setCurrentPage(examsData.pagination.totalPages)} style={pgBtn(currentPage >= examsData.pagination.totalPages)} title="Última página">⏭️</button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal: crear horario */}
      {showAddModal && (
        <div style={modalOverlay()}>
          <div style={modalCard(500)}>
            <h2 style={modalTitle()}><span style={{ fontSize: "1.5rem" }}>📅</span> Nuevo Horario de Examen</h2>
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: 20 }}>
                <label style={labelLg()}>Curso *</label>
                <select
                  value={formData.curso_id ?? ""}
                  onChange={(e) => handleFormChange("curso_id", e.target.value)} // guardamos como string; convertimos al enviar
                  style={{ width: "100%", padding: 12, border: formErrors.curso_id ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
                  required
                >
                  <option value="">-- Selecciona un curso --</option>
                  {courseOptions.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                {formErrors.curso_id && <div style={errText()}>{formErrors.curso_id}</div>}
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={labelLg()}>Modalidad *</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <label style={radioWrap(formData.is_virtual === false)}>
                    <input type="radio" name="modalidad" checked={formData.is_virtual === false} onChange={() => handleFormChange("is_virtual", false)} style={{ marginRight: 8 }} />
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>🏫 <span>Presencial</span></span>
                  </label>
                  <label style={radioWrap(formData.is_virtual === true, true)}>
                    <input type="radio" name="modalidad" checked={formData.is_virtual === true} onChange={() => handleFormChange("is_virtual", true)} style={{ marginRight: 8 }} />
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>💻 <span>Virtual</span></span>
                  </label>
                </div>
                {formErrors.is_virtual && <div style={errText()}>{formErrors.is_virtual}</div>}
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={labelLg()}>Fecha del Examen *</label>
                <input type="date" value={formData.fecha_examen} onChange={(e) => handleFormChange("fecha_examen", e.target.value)} min={new Date().toISOString().split("T")[0]} style={inputFull(formErrors.fecha_examen)} required />
                {formErrors.fecha_examen && <div style={errText()}>{formErrors.fecha_examen}</div>}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelLg()}>Hora de Inicio *</label>
                  <input type="time" value={formData.hora_inicio} onChange={(e) => handleFormChange("hora_inicio", e.target.value)} style={inputFull(formErrors.hora_inicio)} required />
                  {formErrors.hora_inicio && <div style={errText()}>{formErrors.hora_inicio}</div>}
                </div>
                <div>
                  <label style={labelLg()}>Hora de Fin *</label>
                  <input type="time" value={formData.hora_fin} onChange={(e) => handleFormChange("hora_fin", e.target.value)} style={inputFull(formErrors.hora_fin)} required />
                  {formErrors.hora_fin && <div style={errText()}>{formErrors.hora_fin}</div>}
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={labelLg()}>Cupos Disponibles *</label>
                <input type="number" value={formData.cupos_disponibles} onChange={(e) => handleFormChange("cupos_disponibles", parseInt(e.target.value || "0", 10))} min="1" max="100" style={inputFull(formErrors.cupos_disponibles)} placeholder="20" required />
                {formErrors.cupos_disponibles && <div style={errText()}>{formErrors.cupos_disponibles}</div>}
              </div>

              <div style={{ background: "#e3f2fd", border: "1px solid #2196f3", borderRadius: 8, padding: 16, marginBottom: 24 }}>
                <div style={{ color: "#1976d2", fontSize: 14, lineHeight: 1.4 }}>
                  <strong>💡 Info:</strong>
                  <ul style={{ margin: "8px 0 0 0", paddingLeft: 20 }}>
                    <li>La fecha debe ser futura</li>
                    <li>La hora de fin debe ser posterior a la de inicio</li>
                    <li>Los cupos se pueden ajustar luego</li>
                    <li>Selecciona el curso al que pertenece este horario</li>
                  </ul>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setFormData({
                      curso_id: "",
                      is_virtual: false,
                      fecha_examen: "",
                      hora_inicio: "",
                      hora_fin: "",
                      cupos_disponibles: 20
                    });
                    setFormErrors({});
                  }}
                  style={btnGhost()}
                >
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} style={btnPrimary(submitting)}>
                  {submitting ? "Creando..." : "Crear Horario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Estudiantes */}
      {showStudentsModal && selectedExam && (
        <div style={modalOverlay()}>
          <div style={modalCard(900)}>
            <h2 style={modalTitle()}><span style={{ fontSize: "1.5rem" }}>👥</span> Estudiantes — {formatDate(selectedExam.fecha_examen)}</h2>

            <div style={{ background: "#f8f9fa", padding: 16, borderRadius: 12, marginBottom: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatTime(selectedExam.hora_inicio)} - {formatTime(selectedExam.hora_fin)}</div>
                <div style={{ fontSize: 14, color: "#6c757d" }}>Cupos: {selectedExam.cupos_ocupados || 0} / {selectedExam.cupos_disponibles || 0}</div>
              </div>

              {/* buscador */}
              <StudentsSearch
                loading={studentsLoading}
                students={examStudents}
                onShowAdd={handleShowAddStudent}
                disabledAdd={(selectedExam.cupos_ocupados >= selectedExam.cupos_disponibles)}
              />

            </div>

            {/* tabla */}
            {studentsLoading ? (
              <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
                <div style={{ fontSize: "2rem", marginBottom: 16 }}>⏳</div>Cargando estudiantes...
              </div>
            ) : examStudents.length === 0 ? (
              <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
                <div style={{ fontSize: "3rem", marginBottom: 16 }}>👥</div>
                <h3>No hay estudiantes agendados</h3>
                <p>Este horario aún no tiene estudiantes</p>
              </div>
            ) : (
              <StudentsTable
                students={examStudents}
                loading={studentsLoading}
                onRemove={handleRemoveStudent}
                onToggleEnable={handleToggleEnable}
              />
            )}

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 24 }}>
              <button onClick={() => { setShowStudentsModal(false); setSelectedExam(null); setExamStudents([]); }} style={btnGhost()}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Agregar estudiante */}
      {showAddStudentModal && selectedExam && (
        <div style={modalOverlay(1001)}>
          <div style={modalCard(500)}>
            <h2 style={modalTitle()}><span style={{ fontSize: "1.5rem" }}>➕</span> Agregar Estudiante al Examen</h2>

            <div style={{ background: "#f8f9fa", padding: 16, borderRadius: 12, marginBottom: 24 }}>
              <div style={{ fontWeight: 600, color: "#2c3e50", marginBottom: 4 }}>{formatDateLong(selectedExam.fecha_examen)}</div>
              <div style={{ fontSize: 14, color: "#6c757d" }}>{formatTimeShort(selectedExam.hora_inicio)} - {formatTimeShort(selectedExam.hora_fin)}</div>
            </div>

            {studentsLoading ? (
              <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
                <div style={{ fontSize: "2rem", marginBottom: 16 }}>⏳</div>Cargando estudiantes disponibles...
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 20 }}>
                  <label style={labelLg()}>Seleccionar Estudiante *</label>
                  <select value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}
                    style={{ width: "100%", padding: 12, border: "2px solid #e9ecef", borderRadius: 8, fontSize: 16, boxSizing: "border-box", cursor: "pointer" }} required>
                    <option value="">-- Seleccionar estudiante --</option>
                    {availableStudents.map((s) => (
                      <option key={s.id} value={s.id}>{s.nombres} {s.apellidos} - {s.email}</option>
                    ))}
                  </select>
                </div>

                {availableStudents.length === 0 && (
                  <div style={{ background: "#fff3e0", border: "1px solid #ff9800", borderRadius: 8, padding: 12, marginBottom: 20, color: "#e65100", fontSize: 14 }}>
                    <strong>⚠️ No hay estudiantes disponibles</strong>
                    <p style={{ margin: "4px 0 0 0" }}>Todos los estudiantes elegibles ya están agendados o no cumplen requisitos.</p>
                  </div>
                )}

                <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                  <button onClick={() => { setShowAddStudentModal(false); setSelectedStudentId(""); setAvailableStudents([]); }} style={btnGhost()}>
                    Cancelar
                  </button>
                  <button onClick={handleAddStudent} disabled={!selectedStudentId || studentsLoading} style={btnPrimary(!selectedStudentId || studentsLoading)}>
                    {studentsLoading ? "Agregando..." : "Agregar Estudiante"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal: Gestionar exámenes dentro del horario */}
      {showManageExams && scheduleForExams && (
        <div style={modalOverlay()}>
          <div style={modalCard(980)}>
            <h2 style={modalTitle()}>
              <span style={{ fontSize: "1.4rem" }}>🧪</span> Exámenes del Horario — {formatDateLong(scheduleForExams.fecha_examen)} ({formatTime(scheduleForExams.hora_inicio)}–{formatTime(scheduleForExams.hora_fin)})
            </h2>

            {/* Form de examen */}
            <form onSubmit={submitExam} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={labelSmBold()}>Nombre *</label>
                  <input type="text" value={examForm.nombre} onChange={(e) => setExamForm(v => ({ ...v, nombre: e.target.value }))} style={inputBase(!!examFormErrors.nombre)} placeholder="Nombre del examen" />
                  {examFormErrors.nombre && <div style={errText()}>{examFormErrors.nombre}</div>}
                </div>
                <div>
                  <label style={labelSmBold()}>Tiempo (min) *</label>
                  <input type="number" min="1" value={examForm.tiempo_limite_minutos} onChange={(e) => setExamForm(v => ({ ...v, tiempo_limite_minutos: Number(e.target.value) }))} style={inputBase(!!examFormErrors.tiempo_limite_minutos)} />
                  {examFormErrors.tiempo_limite_minutos && <div style={errText()}>{examFormErrors.tiempo_limite_minutos}</div>}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 8 }}>
                <div>
                  <label style={labelSmBold()}># Preguntas *</label>
                  <input type="number" min="1" value={examForm.numero_preguntas} onChange={(e) => setExamForm(v => ({ ...v, numero_preguntas: Number(e.target.value) }))} style={inputBase(!!examFormErrors.numero_preguntas)} />
                  {examFormErrors.numero_preguntas && <div style={errText()}>{examFormErrors.numero_preguntas}</div>}
                </div>
                <div>
                  <label style={labelSmBold()}>Aprobación % *</label>
                  <input type="number" min="1" max="100" value={examForm.porcentaje_aprobacion} onChange={(e) => setExamForm(v => ({ ...v, porcentaje_aprobacion: Number(e.target.value) }))} style={inputBase(!!examFormErrors.porcentaje_aprobacion)} />
                  {examFormErrors.porcentaje_aprobacion && <div style={errText()}>{examFormErrors.porcentaje_aprobacion}</div>}
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <input type="checkbox" checked={examForm.activo} onChange={(e) => setExamForm(v => ({ ...v, activo: e.target.checked }))} />
                    <span style={{ fontSize: 13, color: "#374151" }}>Activo</span>
                  </label>
                </div>
              </div>

              <div style={{ marginTop: 8 }}>
                <label style={labelSmBold()}>Descripción</label>
                <textarea value={examForm.descripcion} onChange={(e) => setExamForm(v => ({ ...v, descripcion: e.target.value }))} rows={2} style={{ width: "100%", padding: 10, borderRadius: 8, border: "2px solid #e9ecef", resize: "vertical" }} placeholder="Opcional" />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                {editingExamId && (
                  <button type="button" onClick={() => { setEditingExamId(null); setExamForm({ nombre: "", descripcion: "", numero_preguntas: 10, porcentaje_aprobacion: 70, tiempo_limite_minutos: 60, activo: true }); setExamFormErrors({}); }} style={btnGhost()}>
                    Cancelar edición
                  </button>
                )}
                <button type="submit" disabled={examSubmitting} style={btnPrimary(examSubmitting)}>
                  {editingExamId ? (examSubmitting ? "Guardando..." : "Guardar") : (examSubmitting ? "Creando..." : "Crear examen")}
                </button>
              </div>
            </form>

            {/* Tabla de exámenes del horario */}
            <div style={{ background: "white", borderRadius: 12, border: "1px solid #e5e7eb", overflow: "hidden" }}>
              <div style={{ padding: 12, background: "#f8fafc", borderBottom: "1px solid #e5e7eb", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span>Listado de exámenes ({examsInSchedule.length})</span>

                {modalSelectedCount > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 12, background: "#eef2ff", border: "1px solid #c7d2fe", color: "#4338ca", padding: "4px 8px", borderRadius: 999, fontWeight: 700 }}>
                      {modalSelectedCount} seleccionado{modalSelectedCount > 1 ? "s" : ""}
                    </span>
                    <button
                      onClick={handleBulkDeleteModalExams}
                      disabled={modalBulkBusy}
                      style={{ border: "1px solid #f44336", color: "#f44336", background: "#FFEBEE", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 800, cursor: modalBulkBusy ? "not-allowed" : "pointer", opacity: modalBulkBusy ? 0.7 : 1 }}
                    >
                      {modalBulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
                    </button>
                    <button
                      onClick={clearModalSelection}
                      disabled={modalBulkBusy}
                      style={{ border: "1px solid #e5e7eb", color: "#111827", background: "#fff", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: modalBulkBusy ? "not-allowed" : "pointer", opacity: modalBulkBusy ? 0.7 : 1 }}
                    >
                      Limpiar
                    </button>
                  </div>
                )}
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ background: "#f8f9fa" }}>
                      <th style={{ padding: 12, textAlign: "center", width: 44 }}>
                        <input
                          ref={modalMasterRef}
                          type="checkbox"
                          checked={modalAllSelected}
                          onChange={toggleAllModalExams}
                          title={modalAllSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                          disabled={modalBulkBusy}
                        />
                      </th>
                      <th style={th()}>Examen</th>
                      <th style={thCenter()}># Preg.</th>
                      <th style={thCenter()}>Aprobación</th>
                      <th style={thCenter()}>Tiempo</th>
                      <th style={thCenter()}>Estado</th>
                      <th style={thCenter()}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examsInSchedule.length === 0 ? (
                      <tr><td colSpan={7} style={{ padding: 24, textAlign: "center", color: "#6b7280" }}>No hay exámenes en este horario.</td></tr>
                    ) : examsInSchedule.map((ex) => {
                      const isChecked = selectedExamsInModal.has(ex.id);
                      return (
                        <tr key={ex.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                          <td style={{ padding: 12, textAlign: "center" }}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleOneModalExam(ex.id)}
                              disabled={modalBulkBusy}
                              title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                            />
                          </td>
                          <td style={{ padding: 12 }}>
                            <div style={{ fontWeight: 700, color: "#1f2937" }}>{ex.nombre}</div>
                            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{ex.descripcion || ""}</div>
                          </td>
                          <td style={{ padding: 12, textAlign: "center" }}>{ex.numero_preguntas}</td>
                          <td style={{ padding: 12, textAlign: "center" }}>{Number(ex.porcentaje_aprobacion)}%</td>
                          <td style={{ padding: 12, textAlign: "center" }}>{ex.tiempo_limite_minutos} min</td>
                          <td style={{ padding: 12, textAlign: "center" }}>
                            <span style={{ background: ex.activo ? "#4CAF5020" : "#f4433620", color: ex.activo ? "#4CAF50" : "#f44336", borderRadius: 20, padding: "4px 10px", fontSize: 12, fontWeight: 700 }}>
                              {ex.activo ? "Activo" : "Inactivo"}
                            </span>
                          </td>
                          <td style={{ padding: 12, textAlign: "center" }}>
                            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                              <button onClick={() => { setExamForQuestions(ex); setShowQuestions(true); }}
                                style={{ border: "1px solid #2196F3", color: "#2196F3", background: "#E3F2FD", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                                Preguntas
                              </button>
                              <button onClick={() => editExam(ex)}
                                style={{ border: "1px solid #9C27B0", color: "#9C27B0", background: "#F3E5F5", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                                Editar
                              </button>
                              <button onClick={() => removeExam(ex.id)}
                                style={{ border: "1px solid #f44336", color: "#f44336", background: "#FFEBEE", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                                Eliminar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 16 }}>
              <button onClick={() => { setShowManageExams(false); setScheduleForExams(null); setExamsInSchedule([]); setSelectedExamsInModal(new Set()); }} style={btnGhost()}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: preguntas del examen (importado) */}
      {showQuestions && examForQuestions && (
        <ManageQuestionsModal
          exam={examForQuestions}
          onClose={() => { setShowQuestions(false); setExamForQuestions(null); }}
        />
      )}
    </>
  );
}

/* ===== Estilos utilitarios (no crean componentes) ===== */
const pillStyle = () => ({
  display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 10px",
  borderRadius: 999, background: "#f3f4f6", color: "#374151", border: "1px solid #e5e7eb",
  fontSize: 12, fontWeight: 600
});
const iconBtn = () => ({ background: "none", border: "none", cursor: "pointer", color: "#6b7280", fontSize: 14, lineHeight: 1 });
const th = () => ({ padding: 16, textAlign: "left", fontWeight: 600, color: "#2c3e50" });
const thCenter = () => ({ padding: 16, textAlign: "center", fontWeight: 600, color: "#2c3e50" });
const pgBtn = (disabled) => ({ padding: "8px 16px", border: "1px solid #e9ecef", borderRadius: 6, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? .5 : 1, background: disabled ? "#f8f9fa" : "white" });
const labelSm = () => ({ fontSize: 12, color: "#6b7280", marginBottom: 6 });
const labelSmBold = () => ({ fontSize: 12, color: "#374151", fontWeight: 700, marginBottom: 6 });
const labelLg = () => ({ display: "block", marginBottom: 8, fontWeight: 600 });
const selectBase = () => ({ padding: "10px 12px", border: "2px solid #e9ecef", borderRadius: 10, fontSize: 14, outline: "none", cursor: "pointer", background: "white" });
const inputBase = (error) => ({ padding: "10px 12px", border: `2px solid ${error ? "#f44336" : "#e9ecef"}`, borderRadius: 10, fontSize: 14, outline: "none", cursor: "pointer" });
const inputFull = (error) => ({ width: "100%", padding: 12, border: `2px solid ${error ? "#f44336" : "#e9ecef"}`, borderRadius: 8, fontSize: 16 });
const errText = () => ({ color: "#f44336", fontSize: 14, marginTop: 4 });
const radioWrap = (active, blue) => ({ display: "flex", alignItems: "center", padding: 12, border: active ? `2px solid ${blue ? "#2196F3" : "#4CAF50"}` : "2px solid #e9ecef", borderRadius: 8, cursor: "pointer", transition: "all 0.2s", background: active ? (blue ? "#e3f2fd" : "#f1f8e9") : "white" });
const btnGhost = () => ({ padding: "12px 24px", border: "2px solid #e9ecef", borderRadius: 8, background: "white", color: "#6c757d", cursor: "pointer", fontSize: 16, fontWeight: 600 });
const btnPrimary = (disabled) => ({ padding: "12px 24px", border: "none", borderRadius: 8, background: disabled ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", cursor: disabled ? "not-allowed" : "pointer", fontSize: 16, fontWeight: 600 });
const modalOverlay = (z = 1000) => ({ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: z, padding: 20 });
const modalCard = (maxWidth) => ({ background: "white", borderRadius: 16, padding: 24, maxWidth, width: "100%", maxHeight: "90vh", overflowY: "auto" });
const modalTitle = () => ({ marginBottom: 16, color: "#2c3e50", display: "flex", alignItems: "center", gap: 12 });

/* ===== Sub-secciones internas no-componentes (solo JSX helpers) ===== */
function StudentsSearch({ loading, students, onShowAdd, disabledAdd }) {
  const [q, setQ] = useState("");
  const [count, setCount] = useState(students?.length || 0);

  useEffect(() => {
    const len = (students || []).filter(s => {
      if (!q) return true;
      const n = normalizeStr(`${s.nombres || ""} ${s.apellidos || ""}`);
      return n.includes(normalizeStr(q)) || normalizeStr(s.email || "").includes(normalizeStr(q));
    }).length;
    setCount(len);
  }, [students, q]);

  return (
    <>
      <div style={{ flex: 1, minWidth: 260, maxWidth: 420, position: "relative", marginLeft: "auto" }}>
        <input
          type="text"
          placeholder="🔎 Buscar por nombre o correo..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={loading || !students?.length}
          style={{ width: "94%", padding: "10px 14px", paddingRight: q ? 36 : 14, border: "2px solid #e9ecef", borderRadius: 10, fontSize: 14, outline: "none", background: loading ? "#f3f4f6" : "white" }}
        />
        {q && (
          <button onClick={() => setQ("")} title="Limpiar búsqueda" style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#6b7280", fontSize: 16 }}>
            ✕
          </button>
        )}
        <div style={{ position: "absolute", right: q ? 30 : 6, top: "50%", transform: "translateY(-50%)", fontSize: 11, color: "#9ca3af" }}>
          {count}/{students?.length || 0}
        </div>
      </div>
      <button
        onClick={onShowAdd}
        disabled={loading || disabledAdd}
        style={{ background: loading || disabledAdd ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "#fff", border: "none", padding: "10px 16px", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: loading || disabledAdd ? "not-allowed" : "pointer", whiteSpace: "nowrap" }}
      >
        + Agregar Estudiante
      </button>
    </>
  );
}

function StudentsTable({ students, loading, onRemove, onToggleEnable }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#f8f9fa" }}>
            <th style={th()}>Estudiante</th>
            <th style={thCenter()}>Fecha Agendamiento</th>
            <th style={thCenter()}>Habilitar</th>
            <th style={thCenter()}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #f1f3f4" }}>
              <td style={{ padding: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#2196F3,#1976D2)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: 14 }}>
                    {(s.nombres?.[0] || s.email?.[0] || "?").toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, color: "#2c3e50" }}>{s.nombres} {s.apellidos}</div>
                    <div style={{ fontSize: 12, color: "#6c757d" }}>{s.email}</div>
                  </div>
                </div>
              </td>
              <td style={{ padding: 12, textAlign: "center", color: "#6c757d", fontSize: 14 }}>
                {s.fecha_agendamiento ? new Date(s.fecha_agendamiento).toLocaleDateString() : "—"}
              </td>
              <td style={{ padding: 12, textAlign: "center" }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: loading ? "not-allowed" : "pointer" }}>
                  <input type="checkbox" checked={!!s.habilitado} onChange={(e) => onToggleEnable?.(s.id, e.target.checked)} disabled={loading} style={{ width: 16, height: 16 }} title={s.habilitado ? "Deshabilitar" : "Habilitar"} />
                  <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 999, border: "1px solid", borderColor: s.habilitado ? "#10b981" : "#d1d5db", color: s.habilitado ? "#065f46" : "#6b7280", background: s.habilitado ? "#d1fae5" : "#f9fafb" }}>
                    {s.habilitado ? "Habilitado" : "No habilitado"}
                  </span>
                </label>
                {s.fecha_habilitacion && (
                  <div style={{ marginTop: 4, fontSize: 11, color: "#9ca3af" }}>
                    {new Date(s.fecha_habilitacion).toLocaleString()}
                  </div>
                )}
              </td>
              <td style={{ padding: 12, textAlign: "center" }}>
                <button onClick={() => onRemove(s.id)} disabled={loading} style={{ background: "none", border: "1px solid #f44336", color: "#f44336", padding: "4px 8px", borderRadius: 4, cursor: loading ? "not-allowed" : "pointer", fontSize: 11 }}
                  onMouseOver={(e) => { if (!loading) e.target.style.background = "#f4433620"; }}
                  onMouseOut={(e) => { e.target.style.background = "none"; }}>
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ===== utils ===== */
const normalizeStr = (s = "") => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
