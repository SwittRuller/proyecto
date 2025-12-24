// src/components/examenes/ScheduleManager.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { useAuth } from "../../context/AuthContext";
import LoadingSpinner from "../LoadingSpinner";
// 👇 mantener este import, se usa para gestionar preguntas
import ManageQuestionsModal from "./exams/ManageQuestionsModal";

/* ========= CSS ÚNICO, MOBILE-FIRST, STATS OCULTAS EN CELULAR ========= */
const CSS = `
:root{
  --sm-border:#e5e7eb;
  --sm-muted:#6b7280;
  --sm-text:#111827;
  --sm-bg:#ffffff;
  --sm-soft:#f8f9fa;
  --sm-brand:#4CAF50;
  --sm-brand-dark:#2E7D32;
  --sm-blue:#2196F3;
  --sm-violet:#9C27B0;
  --sm-orange:#FF9800;
  --sm-red:#f44336;
  --sm-success:#16a34a;
  --sm-shadow-sm:0 4px 20px rgba(0,0,0,.10);
  --sm-shadow-md:0 8px 32px rgba(0,0,0,.10);
}

/* Layout base */
.sm { display:grid; gap:16px; }
.sm-card {
  background:var(--sm-bg);
  border:1px solid var(--sm-border);
  border-radius:16px;
  padding:16px;
}
.sm-card.soft { box-shadow:var(--sm-shadow-sm); }
.sm-header h2 { margin:0; color:var(--sm-text); font-size:1.25rem; }
.sm-header p { margin-top:6px; color:var(--sm-muted); }

/* Filtros */
.sm-filters { position:relative; padding:16px; border-radius:16px; box-shadow:var(--sm-shadow-sm); background:#fff; }
.sm-filters-row { display:flex; gap:12px; align-items:center; flex-wrap:wrap; }
.sm-search { flex:1; min-width:280px; position:relative; }
.sm-input, .sm-select, .sm-textarea {
  width:90%; padding:12px 16px; border:2px solid #e9ecef; border-radius:12px; font-size:14px; outline:none; background:#fff;
}
.sm-input::placeholder{ color:#9ca3af; }
.sm-input:focus { border-color: var(--sm-brand); }
.sm-input.small, .sm-select.small { padding:10px 12px; border-radius:10px; }
.sm-select { cursor:pointer; }
.sm-clear-search {
  position:absolute; right:8px; top:50%; transform:translateY(-50%); background:none; border:none; cursor:pointer; color:#6b7280; font-size:18px;
}

/* Botones */
.sm-btn, .sm-btn-primary, .sm-btn-ghost, .sm-btn-danger, .sm-btn-outline {
  display:inline-flex; align-items:center; gap:8px; cursor:pointer; border-radius:10px; font-weight:700; white-space:nowrap;
}
.sm-btn { background:#fff; border:1px solid var(--sm-border); color:var(--sm-text); padding:10px 14px; }
.sm-btn:hover { box-shadow:var(--sm-shadow-sm); }
.sm-btn-primary {
  background:linear-gradient(135deg, var(--sm-brand), var(--sm-brand-dark)); color:#fff; border:none; padding:10px 18px;
}
.sm-btn-danger {
  background:#FFEBEE; color:var(--sm-red); border:1px solid var(--sm-red); padding:6px 10px; font-size:12px; border-radius:8px;
}
.sm-btn-outline {
  background:#fff; color:#111827; border:1px solid var(--sm-border); padding:6px 10px; font-size:12px; border-radius:8px;
}
.sm-btn-ghost {
  background:#fff; color:#6c757d; border:2px solid #e9ecef; padding:12px 24px; font-size:16px;
}
.sm-btn:disabled, .sm-btn-primary:disabled, .sm-btn-danger:disabled, .sm-btn-outline:disabled, .sm-btn-ghost:disabled { opacity:.6; cursor:not-allowed; }

/* Chips */
.sm-chips { margin-top:12px; display:flex; gap:8px; flex-wrap:wrap; }
.sm-chip {
  display:inline-flex; align-items:center; gap:8px; padding:6px 10px; border-radius:999px; background:#f3f4f6; color:#374151; border:1px solid var(--sm-border);
  font-size:12px; font-weight:600;
}
.sm-chip-x { background:none; border:none; cursor:pointer; color:#6b7280; font-size:14px; line-height:1; }

/* Panel filtros desplegable */
.sm-filter-panel {
  position:absolute; z-index:50; top:calc(100% - 8px); left:16px; right:16px;
  background:#fff; border:1px solid var(--sm-border); border-radius:12px; box-shadow:0 12px 32px rgba(0,0,0,.12); padding:16px; margin-top:8px;
}
.sm-grid-auto { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px; }
.sm-col { display:flex; flex-direction:column; }
.sm-label-sm { font-size:12px; color:var(--sm-muted); margin-bottom:6px; }
.sm-label-sm.bold { color:#374151; font-weight:700; }
.sm-label-lg { display:block; margin-bottom:8px; font-weight:600; }

/* Encabezado tabla */
.sm-table-wrap { overflow-x:auto; }
.sm-table { width:100%; border-collapse:collapse; }
.sm-table thead tr { background:#f8f9fa; }
.sm-th { padding:16px; text-align:left; font-weight:600; color:#2c3e50; }
.sm-th.center, .sm-td.center { text-align:center; }
.sm-tr { border-bottom:1px solid #f1f3f4; }
.sm-tr:hover { background:#f8f9fa; transition:background .2s; }
.sm-td { padding:16px; color:#1f2937; }

/* Avatares y badges */
.sm-avatar {
  width:40px; height:40px; border-radius:50%; background:linear-gradient(135deg, #2196F3, #1976D2);
  color:#fff; font-weight:700; font-size:16px; display:flex; align-items:center; justify-content:center;
}
.sm-code { margin-left:8px; font-size:12px; padding:2px 8px; border-radius:999px; background:#eef2ff; color:#4338ca; border:1px solid #c7d2fe; }

/* Estado pill */
.sm-state { background:#f3f4f6; color:#374151; border-radius:20px; padding:4px 12px; font-size:12px; font-weight:700; border:none; text-transform:capitalize; }
.sm-state.on { background:#4CAF5020; color:#4CAF50; }
.sm-state.off { background:#f4433620; color:#f44336; }

/* Barra progreso */
.sm-bar { width:60px; height:6px; background:#e9ecef; border-radius:3px; overflow:hidden; }
.sm-bar > i { display:block; height:100%; background:#4CAF50; width:var(--w,0%); transition:width .3s; }
.sm-bar.full > i { background:#f44336; }

/* Stats (ocultas en móvil) */
.sm-stats-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px,1fr)); gap:16px; margin-bottom:24px; }
.sm-stat {
  background:#fff; padding:20px; border-radius:12px; box-shadow:var(--sm-shadow-sm); text-align:center; border:2px solid rgba(0,0,0,.06);
}
.sm-stat .icon { font-size:2rem; margin-bottom:8px; }
.sm-stat .value { font-size:1.5rem; font-weight:700; }
.sm-stat .label { font-size:.9rem; color:#6c757d; }
@media (max-width: 767px){
  .sm-stats-grid { display:none; } /* 👈 oculto en celular */
  .sm-filters-row .sm-btn, .sm-filters-row .sm-btn-primary { width:100%; justify-content:center; }
}

/* Título caja tabla y barra lote */
.sm-table-head {
  padding:24px; border-bottom:1px solid #e9ecef; background:linear-gradient(135deg, #f8f9fa, #e9ecef);
  display:flex; justify-content:space-between; align-items:center; gap:12px;
}
.sm-pill-blue { font-size:12px; background:#eef2ff; border:1px solid #c7d2fe; color:#4338ca; padding:4px 8px; border-radius:999px; font-weight:700; }

/* Paginación */
.sm-pagination {
  background:#fff; padding:20px; border-radius:12px; box-shadow:var(--sm-shadow-sm); margin-top:24px;
  display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;
}
.sm-pageinfo { color:#6c757d; font-size:14px; }
.sm-pagebtn {
  padding:8px 16px; border:1px solid #e9ecef; border-radius:6px; cursor:pointer; background:#fff; color:#333;
}
.sm-pagebtn[disabled]{ cursor:not-allowed; opacity:.5; background:#f8f9fa; }
.sm-pagebtn.active { background:var(--sm-brand); color:#fff; font-weight:600; }

/* Modales */
.sm-overlay { position:fixed; inset:0; background:rgba(0,0,0,.5); display:flex; align-items:center; justify-content:center; z-index:1000; padding:20px; }
.sm-modal { background:#fff; border-radius:16px; padding:24px; width:100%; max-height:90vh; overflow-y:auto; }
.sm-modal.w500{ max-width:500px; }
.sm-modal.w900{ max-width:900px; }
.sm-modal.w980{ max-width:980px; }
.sm-modal-title { margin-bottom:16px; color:#2c3e50; display:flex; align-items:center; gap:12px; }

/* Grids utilitarias */
.sm-grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
.sm-grid-3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; }
@media (max-width: 640px){
  .sm-grid-2, .sm-grid-3 { grid-template-columns:1fr; }
}

/* Helpers */
.sm-row { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
.sm-row.right { justify-content:flex-end; }
.sm-space { flex:1; }
.sm-muted { color:var(--sm-muted); }
.sm-strong { font-weight:700; }
.sm-center { text-align:center; }
.sm-note {
  background:#e3f2fd; border:1px solid var(--sm-blue); border-radius:8px; padding:16px; margin-bottom:24px; color:#1976d2; font-size:14px; line-height:1.4;
}
.sm-warning {
  background:#fff3e0; border:1px solid #ff9800; border-radius:8px; padding:12px; margin-bottom:20px; color:#e65100; font-size:14px;
}

/* Acciones pequeñas */
.sm-mini-actions { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; }
.sm-btn-chip {
  border-radius:20px; padding:6px 12px; font-size:12px; font-weight:700; cursor:pointer; border:1px solid transparent;
}
.sm-btn-chip.blue { background:#E3F2FD; color:#1976d2; border-color:#bbdefb; }
.sm-btn-chip.green { background:#f0fdf4; color:#166534; border-color:#bbf7d0; }

/* Radio cards */
.sm-radio { display:flex; align-items:center; padding:12px; border:2px solid #e9ecef; border-radius:8px; cursor:pointer; transition:all .2s; background:#fff; }
.sm-radio.active { border-color:#4CAF50; background:#f1f8e9; }
.sm-radio.blue.active { border-color:#2196F3; background:#e3f2fd; }

/* Inputs con error */
.is-error { border-color: var(--sm-red) !important; }
.sm-error { color: var(--sm-red); font-size:14px; margin-top:4px; }

/* StudentsSearch */
.sm-searchbox { flex:1; min-width:260px; max-width:420px; position:relative; }
.sm-count {
  position:absolute; right:6px; top:50%; transform:translateY(-50%); font-size:11px; color:#9ca3af;
}
.sm-count.with-clear { right:30px; }

/* Hide on mobile utility */
@media (max-width:480px){
  .sm-header .sm-row .sm-btn, .sm-header .sm-row .sm-btn-primary { width:100%; justify-content:center; }
}


/* === Desktop shell & max width === */
.sm-shell{ max-width: 1360px; margin: 0 auto; padding: 20px; }
@media (min-width: 1024px){
  .sm-header .sm-card{ padding: 20px 24px; }
  .sm-filters{ padding: 18px 20px; }
  .sm-table-head{ padding: 18px 24px; }
}

/* === Tabla: cabecera pegajosa para PC === */
@media (min-width: 1024px){
  .sm-table-wrap{ overflow:auto; max-height: calc(100vh - 320px); }
  .sm-table thead th{
    position: sticky; top: 0; z-index: 2;
    background: #f8f9fa; /* igual que tu thead */
    box-shadow: 0 1px 0 #e9ecef;
  }
}

/* === Columnas más respirables en desktop === */
@media (min-width: 1024px){
  .sm-th, .sm-td{ padding: 14px 18px; }
  .sm-td .sm-row{ gap: 14px; }
}

@media (min-width: 1200px){
  .sm-filters{ position: sticky; top: 12px; }
}

/* === Botonera de lote compacta en tablas === */
.sm-bulkbar{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; }

`;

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
    curso_id: "",
    is_virtual: false,
    fecha_examen: "",
    hora_inicio: "",
    hora_fin: "",
    cupos_disponibles: 20,
    porcentaje_aprobacion: 70, // ✅ NUEVO: % mínimo por defecto
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showEditPctModal, setShowEditPctModal] = useState(false);
  const [scheduleForPct, setScheduleForPct] = useState(null);
  const [pctValue, setPctValue] = useState("");
  const [pctError, setPctError] = useState("");
  const [pctSubmitting, setPctSubmitting] = useState(false);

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
    tiempo_limite_minutos: 60,
    activo: true,
  });
  const [examFormErrors, setExamFormErrors] = useState({});
  const [examSubmitting, setExamSubmitting] = useState(false);
  const [editingExamId, setEditingExamId] = useState(null);

  // 👇 NUEVO: panel colapsable “Crear/Editar examen”
  const [examPanelOpen, setExamPanelOpen] = useState(false);

  // helper para persistir apertura por horario
  const persistExamPanelOpen = (scheduleId, isOpen) => {
    try { localStorage.setItem(`sm:examPanelOpen:${scheduleId}`, isOpen ? "1" : "0"); } catch { }
  };
  const readExamPanelOpen = (scheduleId) => {
    try { return localStorage.getItem(`sm:examPanelOpen:${scheduleId}`) === "1"; } catch { return false; }
  };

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

  useEffect(() => { setSelectedSchedules(new Set()); }, [currentPage, examsData.exams]);

  const toggleAllSchedules = () => {
    setSelectedSchedules((prev) => {
      const next = new Set(prev);
      if (schedulesAllSelected) scheduleIdsOnPage.forEach((id) => next.delete(id));
      else scheduleIdsOnPage.forEach((id) => next.add(id));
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
    const msg = `¿Eliminar ${schedulesSelectedCount} horario${schedulesSelectedCount > 1 ? "s" : ""} seleccionado${schedulesSelectedCount > 1 ? "s" : ""}? Esta acción no se puede deshacer.`;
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
    } finally { setScheduleBulkBusy(false); }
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
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleBulkDeleteModalExams = async () => {
    if (modalSelectedCount === 0) return;
    const msg = `¿Eliminar ${modalSelectedCount} examen${modalSelectedCount > 1 ? "es" : ""} seleccionado${modalSelectedCount > 1 ? "s" : ""}? Esta acción no se puede deshacer.`;
    if (!window.confirm(msg)) return;
    try {
      setModalBulkBusy(true);
      const ids = Array.from(selectedExamsInModal);
      await Promise.allSettled(ids.map((id) => deleteExam(id)));
      clearModalSelection();
      if (scheduleForExams) await loadExamsInThisSchedule(scheduleForExams.id);
    } catch (e) {
      alert(e?.message || "No se pudieron eliminar los exámenes seleccionados.");
    } finally { setModalBulkBusy(false); }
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

    // ✅ NUEVO: porcentaje de aprobación
    const pct = Number(formData.porcentaje_aprobacion);
    if (Number.isNaN(pct)) {
      errors.porcentaje_aprobacion = "Porcentaje es requerido";
    } else if (pct < 0 || pct > 100) {
      errors.porcentaje_aprobacion = "El porcentaje debe estar entre 0 y 100";
    }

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
        curso_id: Number(formData.curso_id),
        porcentaje_aprobacion: Number(formData.porcentaje_aprobacion), // ✅
      };
      await createExamSchedule(payload);
      setShowAddModal(false);
      setFormData({
        curso_id: "",
        is_virtual: false,
        fecha_examen: "",
        hora_inicio: "",
        hora_fin: "",
        cupos_disponibles: 20,
        porcentaje_aprobacion: 70,
      });
      setFormErrors({});
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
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

  const openEditPct = (exam) => {
    setScheduleForPct(exam);
    setPctValue(
      exam.porcentaje_aprobacion !== null &&
        exam.porcentaje_aprobacion !== undefined
        ? exam.porcentaje_aprobacion
        : 70
    );
    setPctError("");
    setShowEditPctModal(true);
  };

  const handleSavePct = async (e) => {
    e.preventDefault();
    const v = Number(pctValue);
    if (Number.isNaN(v) || v < 0 || v > 100) {
      setPctError("El porcentaje debe estar entre 0 y 100.");
      return;
    }
    setPctSubmitting(true);
    try {
      await updateExamSchedule(scheduleForPct.id, {
        porcentaje_aprobacion: v,
      });
      setShowEditPctModal(false);
      setScheduleForPct(null);
      setPctError("");
      await loadExams(
        currentPage,
        searchTerm,
        filterDate,
        filterStatus,
        courseFilter,
        examFrom,
        examTo
      );
    } catch (err) {
      setPctError(err.message || "No se pudo guardar el porcentaje.");
    } finally {
      setPctSubmitting(false);
    }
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
    const data = await fetchExams?.({ horario_examen_id: scheduleId });
    const list = Array.isArray(data) ? data : (data?.exams || []);
    const filtered = list.filter(ex => Number(ex.horario_examen_id) === Number(scheduleId));
    setExamsInSchedule(filtered);
    setSelectedExamsInModal(new Set());
  }, [fetchExams]);

  const openManageExams = async (schedule) => {
    setScheduleForExams(schedule);
    await loadExamsInThisSchedule(schedule.id);
    setShowManageExams(true);
    setEditingExamId(null);
    setExamForm({ nombre: "", descripcion: "", numero_preguntas: 10, tiempo_limite_minutos: 60, activo: true });
    setExamFormErrors({});
    // 👇 respetar preferencia previa del usuario (por horario)
    setExamPanelOpen(readExamPanelOpen(schedule.id));
  };

  const validateExamForm = () => {
    const e = {};
    if (!examForm.nombre?.trim()) e.nombre = "Nombre es requerido";
    if (examForm.numero_preguntas < 1) e.numero_preguntas = "Debe ser ≥ 1";
    if (examForm.tiempo_limite_minutos < 1) e.tiempo_limite_minutos = "Debe ser ≥ 1";
    setExamFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const submitExam = async (ev) => {
    ev.preventDefault();
    if (!scheduleForExams) return;
    if (!validateExamForm()) {
      // 👇 mostrar formulario si hay errores
      setExamPanelOpen(true);
      if (scheduleForExams?.id) persistExamPanelOpen(scheduleForExams.id, true);
      return;
    }
    setExamSubmitting(true);
    try {
      const payload = { ...examForm, curso_id: Number(scheduleForExams.curso_id), horario_examen_id: Number(scheduleForExams.id) };
      if (editingExamId) await updateExam(editingExamId, payload);
      else await createExam(payload);
      await loadExamsInThisSchedule(scheduleForExams.id);
      setEditingExamId(null);
      setExamForm({ nombre: "", descripcion: "", numero_preguntas: 10, tiempo_limite_minutos: 60, activo: true });
      setExamFormErrors({});
      // 👇 tras crear, mantenemos cerrada la caja por defecto
      setExamPanelOpen(false);
      persistExamPanelOpen(scheduleForExams.id, false);
    } catch (e) {
      alert(e?.message || "No se pudo guardar el examen.");
    } finally { setExamSubmitting(false); }
  };

  const editExam = (ex) => {
    setEditingExamId(ex.id);
    setExamForm({
      nombre: ex.nombre || "",
      descripcion: ex.descripcion || "",
      numero_preguntas: ex.numero_preguntas ?? 10,
      tiempo_limite_minutos: ex.tiempo_limite_minutos ?? 60,
      activo: !!ex.activo,
    });
    setExamFormErrors({});
    // 👇 forzar abierto al editar y persistir preferencia del horario
    setExamPanelOpen(true);
    if (scheduleForExams?.id) persistExamPanelOpen(scheduleForExams.id, true);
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
      <style>{CSS}</style>
      <div className="sm-shell">
        {/* Header */}
        <div className="sm sm-header">
          <div className="sm-card">
            <h2>Horarios de examen</h2>
            <p>Administra fechas, cupos, estudiantes agendados y exámenes del horario.</p>
          </div>

          {/* Filtros */}
          <div className="sm-filters">
            <div className="sm-filters-row">
              {/* búsqueda */}
              <div className="sm-search">
                <input
                  type="text"
                  placeholder="🔍 Buscar horarios..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="sm-input"
                />
                {searchTerm && (
                  <button className="sm-clear-search" onClick={() => setSearchTerm("")} title="Limpiar búsqueda">✕</button>
                )}
              </div>

              <button onClick={() => setFiltersOpen(v => !v)} className="sm-btn" title="Mostrar filtros">
                ⚙️ Filtros
                {activeCount > 0 && <span className="sm-pill-blue" style={{ marginLeft: 4 }}>{activeCount}</span>}
              </button>

              {anyFilterOn && (
                <button onClick={clearFilters} className="sm-btn-primary" style={{ background: "#6c757d", backgroundImage: "none" }}>
                  Limpiar
                </button>
              )}

              <div className="sm-space" />
              <button onClick={() => setShowAddModal(true)} className="sm-btn-primary">
                <span style={{ fontSize: 18 }}>＋</span> Nuevo Horario
              </button>
            </div>

            {/* chips de filtros activos */}
            {(statusLabel || courseLabel || filterDate || examFrom || examTo || searchTerm) && (
              <div className="sm-chips">
                {searchTerm && (
                  <span className="sm-chip">Buscar: “{searchTerm}”
                    <button className="sm-chip-x" onClick={() => setSearchTerm("")} title="Quitar">✕</button>
                  </span>
                )}
                {statusLabel && (
                  <span className="sm-chip">Estado: {statusLabel}
                    <button className="sm-chip-x" onClick={() => setFilterStatus("")} title="Quitar">✕</button>
                  </span>
                )}
                {courseLabel && (
                  <span className="sm-chip">Curso: {courseLabel}
                    <button className="sm-chip-x" onClick={() => setCourseFilter("")} title="Quitar">✕</button>
                  </span>
                )}
                {filterDate && (
                  <span className="sm-chip">Fecha: {filterDate}
                    <button className="sm-chip-x" onClick={() => setFilterDate("")} title="Quitar">✕</button>
                  </span>
                )}
                {(examFrom || examTo) && (
                  <span className="sm-chip">
                    Rango: {examFrom || "…"} — {examTo || "…"}
                    <button className="sm-chip-x" onClick={() => { setExamFrom(""); setExamTo(""); }} title="Quitar">✕</button>
                  </span>
                )}
              </div>
            )}

            {/* panel de filtros */}
            {filtersOpen && (
              <div className="sm-filter-panel">
                <div className="sm-grid-auto">
                  <div className="sm-col">
                    <label className="sm-label-sm">Estado</label>
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="sm-select small">
                      <option value="">Todos</option>
                      <option value="activo">Activos</option>
                      <option value="inactivo">Inactivos</option>
                    </select>
                  </div>

                  <div className="sm-col">
                    <label className="sm-label-sm">Curso</label>
                    <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="sm-select small">
                      <option value="">Todos los cursos</option>
                      {courseOptions.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm-col">
                    <label className="sm-label-sm">Fecha exacta</label>
                    <input type="date" value={filterDate} onChange={(e) => { setFilterDate(e.target.value); if (e.target.value) { setExamFrom(""); setExamTo(""); } }} className="sm-input small" />
                  </div>

                  <div className="sm-col">
                    <label className="sm-label-sm">Examen desde</label>
                    <input type="date" value={examFrom} onChange={(e) => { setExamFrom(e.target.value); if (e.target.value) setFilterDate(""); }} className="sm-input small" />
                  </div>
                  <div className="sm-col">
                    <label className="sm-label-sm">Examen hasta</label>
                    <input type="date" value={examTo} onChange={(e) => { setExamTo(e.target.value); if (e.target.value) setFilterDate(""); }} className="sm-input small" />
                  </div>
                </div>

                <div className="sm-row right" style={{ marginTop: 12 }}>
                  {anyFilterOn && (
                    <button onClick={clearFilters} className="sm-btn">Limpiar todo</button>
                  )}
                  <button onClick={() => setFiltersOpen(false)} className="sm-btn" style={{ background: "#111827", color: "#fff", border: "none" }}>
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Stats (ocultas en móvil) */}
          <div className="sm-stats-grid">
            {[
              { label: "Total Horarios", value: examStats.total_horarios || 0, icon: "📅", color: "var(--sm-blue)" },
              { label: "Horarios Activos", value: examStats.horarios_activos || 0, icon: "✅", color: "var(--sm-brand)" },
              { label: "Cupos Totales", value: examStats.cupos_totales || 0, icon: "🎯", color: "var(--sm-orange)" },
              { label: "Estudiantes Agendados", value: examStats.estudiantes_agendados || 0, icon: "👥", color: "var(--sm-violet)" },
            ].map((stat, i) => (
              <div key={i} className="sm-stat" style={{ borderColor: `${stat.color}20` }}>
                <div className="icon">{stat.icon}</div>
                <div className="value" style={{ color: stat.color }}>{stat.value}</div>
                <div className="label">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Lista / Tabla de horarios */}
          {loading ? (
            <LoadingSpinner message="Cargando horarios de examen..." />
          ) : examsData.exams.length === 0 ? (
            <div className="sm-card soft" style={{ padding: 40, textAlign: "center", color: "#6c757d", boxShadow: "var(--sm-shadow-md)" }}>
              <div style={{ fontSize: "3rem", marginBottom: 16 }}>📅</div>
              <h3 style={{ margin: 0 }}>No se encontraron horarios de examen</h3>
              <p style={{ marginTop: 8 }}>No hay horarios disponibles</p>
            </div>
          ) : (
            <>
              <div className="sm-card" style={{ padding: 0, overflow: "hidden", boxShadow: "var(--sm-shadow-md)" }}>
                <div className="sm-table-head">
                  <h3 style={{ margin: 0, color: "#2c3e50", fontWeight: 700 }}>
                    Horarios de Examen ({examsData.exams.length})
                  </h3>

                  {/* Barra de acciones en lote */}
                  {schedulesSelectedCount > 0 && (
                    <div className="sm-row">
                      <span className="sm-pill-blue">
                        {schedulesSelectedCount} seleccionado{schedulesSelectedCount > 1 ? "s" : ""}
                      </span>
                      <button onClick={handleBulkDeleteSchedules} disabled={scheduleBulkBusy} className="sm-btn-danger">
                        {scheduleBulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
                      </button>
                      <button onClick={clearScheduleSelection} disabled={scheduleBulkBusy} className="sm-btn-outline">
                        Limpiar
                      </button>
                    </div>
                  )}
                </div>

                <div className="sm-table-wrap">
                  <table className="sm-table">
                    <thead>
                      <tr>
                        <th className="sm-th center" style={{ width: 44 }}>
                          <input
                            ref={scheduleMasterRef}
                            type="checkbox"
                            checked={schedulesAllSelected}
                            onChange={toggleAllSchedules}
                            title={schedulesAllSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                            disabled={scheduleBulkBusy}
                          />
                        </th>
                        <th className="sm-th">Fecha y Hora</th>
                        <th className="sm-th center">Cupos</th>
                        <th className="sm-th center">Estudiantes</th>
                        <th className="sm-th center">% Aprob.</th>
                        <th className="sm-th center">Estado</th>
                        <th className="sm-th center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {examsData.exams.map((exam) => {
                        const isChecked = selectedSchedules.has(exam.id);
                        const ratio = ((exam.cupos_ocupados || 0) / (exam.cupos_disponibles || 1)) * 100;
                        return (
                          <tr key={exam.id} className="sm-tr">
                            <td className="sm-td center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleOneSchedule(exam.id)}
                                disabled={scheduleBulkBusy}
                                title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                              />
                            </td>

                            <td className="sm-td">
                              <div className="sm-row">
                                <div className="sm-avatar">📅</div>
                                <div>
                                  <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatDate(exam.fecha_examen)}</div>
                                  <div className="sm-muted" style={{ fontSize: 14 }}>
                                    {formatTime(exam.hora_inicio)} - {formatTime(exam.hora_fin)}
                                  </div>
                                  <div style={{ fontSize: 13, color: "#6c757d", marginTop: 4 }}>
                                    Curso: <span style={{ fontWeight: 600, color: "#1f2937" }}>{exam.curso_nombre || "—"}</span>
                                    {exam.codigo_curso ? <span className="sm-code">{exam.codigo_curso}</span> : null}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="sm-td center">
                              <div className="sm-col" style={{ alignItems: "center", gap: 4 }}>
                                <div style={{ fontWeight: 600, color: "#2c3e50" }}>
                                  {exam.cupos_ocupados || 0} / {exam.cupos_disponibles || 0}
                                </div>
                                <div className={`sm-bar ${ratio >= 100 ? "full" : ""}`} style={{ ["--w"]: `${ratio}%` }}>
                                  <i></i>
                                </div>
                              </div>
                            </td>

                            <td className="sm-td center">
                              <div className="sm-mini-actions">
                                <button
                                  onClick={() => handleViewStudents(exam)}
                                  className="sm-btn-chip blue"
                                >
                                  👥 Ver ({exam.cupos_ocupados || 0})
                                </button>
                                <button
                                  onClick={() => openManageExams(exam)}
                                  className="sm-btn-chip green"
                                >
                                  🧪 Exámenes
                                </button>
                              </div>
                            </td>

                            {/* ✅ NUEVO: porcentaje de aprobación */}
                            <td className="sm-td center">
                              <div
                                className="sm-col"
                                style={{ alignItems: "center", gap: 4 }}
                              >
                                <div style={{ fontWeight: 600, color: "#2c3e50" }}>
                                  {exam.porcentaje_aprobacion != null
                                    ? `${exam.porcentaje_aprobacion}%`
                                    : "—"}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openEditPct(exam)}
                                  className="sm-btn-outline"
                                  style={{
                                    fontSize: 11,
                                    padding: "4px 8px",
                                    borderRadius: 999,
                                  }}
                                >
                                  Editar
                                </button>
                              </div>
                            </td>

                            <td className="sm-td center">
                              <button
                                onClick={() => handleToggleStatus(exam.id, exam.activo)}
                                className={`sm-state ${exam.activo ? "on" : "off"}`}
                                title="Cambiar estado"
                              >
                                {exam.activo ? "Activo" : "Inactivo"}
                              </button>
                            </td>

                            <td className="sm-td center">
                              <button
                                onClick={() => handleDelete(exam.id)}
                                className="sm-btn-outline"
                                onMouseOver={(e) => { e.currentTarget.style.background = "#f4433620"; }}
                                onMouseOut={(e) => { e.currentTarget.style.background = "#fff"; }}
                                style={{ borderColor: "var(--sm-red)", color: "var(--sm-red)" }}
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
                <div className="sm-pagination">
                  <div className="sm-pageinfo">
                    Mostrando {examsData.exams.length} de {examsData.pagination.total} horarios
                    <br />Página {currentPage} de {examsData.pagination.totalPages}
                  </div>
                  <div className="sm-row">
                    <button disabled={currentPage <= 1} onClick={() => setCurrentPage(1)} className="sm-pagebtn" title="Primera página">⏮️</button>
                    <button disabled={currentPage <= 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} className="sm-pagebtn">← Anterior</button>
                    {Array.from({ length: Math.min(5, examsData.pagination.totalPages) }, (_, i) => {
                      let p; const tp = examsData.pagination.totalPages;
                      if (tp <= 5) p = i + 1;
                      else if (currentPage <= 3) p = i + 1;
                      else if (currentPage >= tp - 2) p = tp - 4 + i;
                      else p = currentPage - 2 + i;
                      return (
                        <button key={p} onClick={() => setCurrentPage(p)}
                          className={`sm-pagebtn ${p === currentPage ? "active" : ""}`}>
                          {p}
                        </button>
                      );
                    })}
                    <button disabled={currentPage >= examsData.pagination.totalPages} onClick={() => setCurrentPage(p => Math.min(examsData.pagination.totalPages, p + 1))} className="sm-pagebtn">Siguiente →</button>
                    <button disabled={currentPage >= examsData.pagination.totalPages} onClick={() => setCurrentPage(examsData.pagination.totalPages)} className="sm-pagebtn" title="Última página">⏭️</button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Modal: crear horario */}
          {showAddModal && (
            <div className="sm-overlay">
              <div className="sm-modal w500">
                <h2 className="sm-modal-title"><span style={{ fontSize: "1.5rem" }}>📅</span> Nuevo Horario de Examen</h2>
                <form onSubmit={handleSubmit}>
                  <div style={{ marginBottom: 20 }}>
                    <label className="sm-label-lg">Curso *</label>
                    <select
                      value={formData.curso_id ?? ""}
                      onChange={(e) => handleFormChange("curso_id", e.target.value)}
                      className={`sm-select ${formErrors.curso_id ? "is-error" : ""}`}
                      required
                    >
                      <option value="">-- Selecciona un curso --</option>
                      {courseOptions.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                    {formErrors.curso_id && <div className="sm-error">{formErrors.curso_id}</div>}
                  </div>

                  <div style={{ marginBottom: 20 }}>
                    <label className="sm-label-lg">Modalidad *</label>
                    <div className="sm-grid-2">
                      <label className={`sm-radio ${formData.is_virtual === false ? "active" : ""}`}>
                        <input type="radio" name="modalidad" checked={formData.is_virtual === false} onChange={() => handleFormChange("is_virtual", false)} style={{ marginRight: 8 }} />
                        <span className="sm-row"><span>🏫</span> <span>Presencial</span></span>
                      </label>
                      <label className={`sm-radio blue ${formData.is_virtual === true ? "active" : ""}`}>
                        <input type="radio" name="modalidad" checked={formData.is_virtual === true} onChange={() => handleFormChange("is_virtual", true)} style={{ marginRight: 8 }} />
                        <span className="sm-row"><span>💻</span> <span>Virtual</span></span>
                      </label>
                    </div>
                    {formErrors.is_virtual && <div className="sm-error">{formErrors.is_virtual}</div>}
                  </div>

                  <div style={{ marginBottom: 20 }}>
                    <label className="sm-label-lg">Fecha del Examen *</label>
                    <input type="date" value={formData.fecha_examen} onChange={(e) => handleFormChange("fecha_examen", e.target.value)} min={new Date().toISOString().split("T")[0]} className={`sm-input ${formErrors.fecha_examen ? "is-error" : ""}`} required />
                    {formErrors.fecha_examen && <div className="sm-error">{formErrors.fecha_examen}</div>}
                  </div>

                  <div className="sm-grid-2" style={{ marginBottom: 20 }}>
                    <div>
                      <label className="sm-label-lg">Hora de Inicio *</label>
                      <input type="time" value={formData.hora_inicio} onChange={(e) => handleFormChange("hora_inicio", e.target.value)} className={`sm-input ${formErrors.hora_inicio ? "is-error" : ""}`} required />
                      {formErrors.hora_inicio && <div className="sm-error">{formErrors.hora_inicio}</div>}
                    </div>
                    <div>
                      <label className="sm-label-lg">Hora de Fin *</label>
                      <input type="time" value={formData.hora_fin} onChange={(e) => handleFormChange("hora_fin", e.target.value)} className={`sm-input ${formErrors.hora_fin ? "is-error" : ""}`} required />
                      {formErrors.hora_fin && <div className="sm-error">{formErrors.hora_fin}</div>}
                    </div>
                  </div>

                  {/* Cupos */}
                  <div style={{ marginBottom: 20 }}>
                    <label className="sm-label-lg">Cupos Disponibles *</label>
                    <input
                      type="number"
                      value={formData.cupos_disponibles}
                      onChange={(e) =>
                        handleFormChange("cupos_disponibles", parseInt(e.target.value || "0", 10))
                      }
                      min="1"
                      max="100"
                      className={`sm-input ${formErrors.cupos_disponibles ? "is-error" : ""}`}
                      placeholder="20"
                      required
                    />
                    {formErrors.cupos_disponibles && (
                      <div className="sm-error">{formErrors.cupos_disponibles}</div>
                    )}
                  </div>

                  {/* ✅ NUEVO: porcentaje mínimo de aprobación */}
                  <div style={{ marginBottom: 20 }}>
                    <label className="sm-label-lg">% mínimo de aprobación *</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formData.porcentaje_aprobacion}
                      onChange={(e) =>
                        handleFormChange(
                          "porcentaje_aprobacion",
                          e.target.value === "" ? "" : Number(e.target.value)
                        )
                      }
                      className={`sm-input ${formErrors.porcentaje_aprobacion ? "is-error" : ""
                        }`}
                      placeholder="Ej: 70"
                      required
                    />
                    {formErrors.porcentaje_aprobacion && (
                      <div className="sm-error">{formErrors.porcentaje_aprobacion}</div>
                    )}
                  </div>

                  <div className="sm-note">
                    <strong>💡 Info:</strong>
                    <ul style={{ margin: "8px 0 0 0", paddingLeft: 20 }}>
                      <li>La fecha debe ser futura</li>
                      <li>La hora de fin debe ser posterior a la de inicio</li>
                      <li>Los cupos se pueden ajustar luego</li>
                      <li>Selecciona el curso al que pertenece este horario</li>
                    </ul>
                  </div>

                  <div className="sm-row right">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddModal(false);
                        setFormData({ curso_id: "", is_virtual: false, fecha_examen: "", hora_inicio: "", hora_fin: "", cupos_disponibles: 20 });
                        setFormErrors({});
                      }}
                      className="sm-btn-ghost"
                    >
                      Cancelar
                    </button>
                    <button type="submit" disabled={submitting} className="sm-btn-primary">
                      {submitting ? "Creando..." : "Crear Horario"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Estudiantes */}
          {showStudentsModal && selectedExam && (
            <div className="sm-overlay">
              <div className="sm-modal w900">
                <h2 className="sm-modal-title"><span style={{ fontSize: "1.5rem" }}>👥</span> Estudiantes — {formatDate(selectedExam.fecha_examen)}</h2>

                <div className="sm-card" style={{ background: "#f8f9fa" }}>
                  <div className="sm-row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatTime(selectedExam.hora_inicio)} - {formatTime(selectedExam.hora_fin)}</div>
                      <div className="sm-muted" style={{ fontSize: 14 }}>Cupos: {selectedExam.cupos_ocupados || 0} / {selectedExam.cupos_disponibles || 0}</div>
                    </div>

                    {/* buscador */}
                    <StudentsSearch
                      loading={studentsLoading}
                      students={examStudents}
                      onShowAdd={handleShowAddStudent}
                      disabledAdd={(selectedExam.cupos_ocupados >= selectedExam.cupos_disponibles)}
                    />
                  </div>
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

                <div className="sm-row right" style={{ marginTop: 24 }}>
                  <button onClick={() => { setShowStudentsModal(false); setSelectedExam(null); setExamStudents([]); }} className="sm-btn-ghost">
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal: Agregar estudiante */}
          {showAddStudentModal && selectedExam && (
            <div className="sm-overlay" style={{ zIndex: 1001 }}>
              <div className="sm-modal w500">
                <h2 className="sm-modal-title"><span style={{ fontSize: "1.5rem" }}>➕</span> Agregar Estudiante al Examen</h2>

                <div className="sm-card" style={{ background: "#f8f9fa", marginBottom: 24 }}>
                  <div style={{ fontWeight: 600, color: "#2c3e50", marginBottom: 4 }}>{formatDateLong(selectedExam.fecha_examen)}</div>
                  <div className="sm-muted" style={{ fontSize: 14 }}>{formatTimeShort(selectedExam.hora_inicio)} - {formatTimeShort(selectedExam.hora_fin)}</div>
                </div>

                {studentsLoading ? (
                  <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
                    <div style={{ fontSize: "2rem", marginBottom: 16 }}>⏳</div>Cargando estudiantes disponibles...
                  </div>
                ) : (
                  <>
                    <div style={{ marginBottom: 20 }}>
                      <label className="sm-label-lg">Seleccionar Estudiante *</label>
                      <select
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                        className="sm-select"
                        required
                      >
                        <option value="">-- Seleccionar estudiante --</option>
                        {availableStudents.map((s) => (
                          <option key={s.id} value={s.id}>{s.nombres} {s.apellidos} - {s.email}</option>
                        ))}
                      </select>
                    </div>

                    {availableStudents.length === 0 && (
                      <div className="sm-warning">
                        <strong>⚠️ No hay estudiantes disponibles</strong>
                        <p style={{ margin: "4px 0 0 0" }}>Todos los estudiantes elegibles ya están agendados o no cumplen requisitos.</p>
                      </div>
                    )}

                    <div className="sm-row right">
                      <button onClick={() => { setShowAddStudentModal(false); setSelectedStudentId(""); setAvailableStudents([]); }} className="sm-btn-ghost">
                        Cancelar
                      </button>
                      <button onClick={handleAddStudent} disabled={!selectedStudentId || studentsLoading} className="sm-btn-primary">
                        {studentsLoading ? "Agregando..." : "Agregar Estudiante"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ✅ Modal: editar % aprobación del horario */}
          {showEditPctModal && scheduleForPct && (
            <div className="sm-overlay">
              <div className="sm-modal w500">
                <h2 className="sm-modal-title">
                  <span style={{ fontSize: "1.4rem" }}>🎯</span>
                  <span>Porcentaje de aprobación del horario</span>
                </h2>

                <p className="sm-muted" style={{ marginBottom: 16 }}>
                  Define el porcentaje mínimo de aprobación para los exámenes
                  asociados a este horario.
                </p>

                <form onSubmit={handleSavePct}>
                  <div style={{ marginBottom: 16 }}>
                    <label className="sm-label-lg">% mínimo de aprobación *</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={pctValue}
                      onChange={(e) => {
                        setPctValue(e.target.value);
                        setPctError("");
                      }}
                      className={`sm-input ${pctError ? "is-error" : ""}`}
                    />
                    {pctError && <div className="sm-error">{pctError}</div>}
                  </div>

                  <div className="sm-note">
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      <li>0% = cualquiera aprueba.</li>
                      <li>100% = solo puntaje perfecto aprueba.</li>
                      <li>Un valor típico es 70% u 80%.</li>
                    </ul>
                  </div>

                  <div className="sm-row right" style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className="sm-btn-ghost"
                      onClick={() => {
                        setShowEditPctModal(false);
                        setScheduleForPct(null);
                        setPctError("");
                      }}
                      disabled={pctSubmitting}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="sm-btn-primary"
                      disabled={pctSubmitting}
                    >
                      {pctSubmitting ? "Guardando..." : "Guardar"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}


          {/* Modal: Gestionar exámenes dentro del horario */}
          {showManageExams && scheduleForExams && (
            <div className="sm-overlay">
              <div className="sm-modal w980">
                <style>{`
        .acc { border:1px solid var(--sm-border); border-radius:12px; background:#fff; overflow:hidden; }
        .acc-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 14px; background:#f8f9fa; }
        .acc-title { display:flex; align-items:center; gap:10px; font-weight:800; color:#2c3e50; }
        .acc-actions { display:flex; align-items:center; gap:8px; }
        .acc-body { border-top:1px solid var(--sm-border); padding:14px; background:#f9fafb; }
        .preset-row { display:flex; gap:8px; flex-wrap:wrap; margin-top:6px; }
        .preset { border:1px solid #bbdefb; background:#e3f2fd; color:#1976d2; border-radius:999px; padding:6px 10px; font-weight:700; cursor:pointer; }
        .caret { transform: rotate(0deg); transition: transform .18s ease; }
        .caret.open { transform: rotate(180deg); }
        .tag-edit { background:#f3e5f5; color:#6a1b9a; border:1px solid #ce93d8; font-size:12px; border-radius:999px; padding:4px 10px; font-weight:800; }
      `}</style>

                <h2 className="sm-modal-title">
                  <span style={{ fontSize: "1.4rem" }}>🧪</span>
                  Exámenes del Horario — {formatDateLong(scheduleForExams.fecha_examen)} ({formatTime(scheduleForExams.hora_inicio)}–{formatTime(scheduleForExams.hora_fin)})
                </h2>

                {/* Acordeón: Crear/Editar examen */}
                <div className="acc" style={{ marginBottom: 16 }}>
                  <div className="acc-head">
                    <div className="acc-title">
                      {editingExamId ? "Editar examen" : "Crear examen"}
                      {editingExamId && <span className="tag-edit">Editando</span>}
                    </div>
                    <div className="acc-actions">
                      {!editingExamId && (
                        <button
                          className="sm-btn"
                          onClick={() => {
                            const next = !examPanelOpen;
                            setExamPanelOpen(next);
                            if (scheduleForExams?.id) persistExamPanelOpen(scheduleForExams.id, next);
                          }}
                          title={examPanelOpen ? "Ocultar formulario" : "Mostrar formulario"}
                        >
                          {examPanelOpen ? "Ocultar" : "Nuevo examen"}
                          <span className={`caret ${examPanelOpen ? "open" : ""}`} style={{ marginLeft: 6 }}>▾</span>
                        </button>
                      )}
                      {editingExamId && (
                        <button
                          className="sm-btn-outline"
                          onClick={() => {
                            setEditingExamId(null);
                            setExamForm({ nombre: "", descripcion: "", numero_preguntas: 10, tiempo_limite_minutos: 60, activo: true });
                            setExamFormErrors({});
                            setExamPanelOpen(false);
                            if (scheduleForExams?.id) persistExamPanelOpen(scheduleForExams.id, false);
                          }}
                          title="Cancelar edición"
                        >
                          Cancelar edición
                        </button>
                      )}
                    </div>
                  </div>

                  {(examPanelOpen || editingExamId) && (
                    <div className="acc-body">
                      {/* Plantillas rápidas */}
                      <div className="sm-row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div className="sm-muted" style={{ fontSize: 13 }}>Plantillas rápidas:</div>
                        <div className="preset-row">
                          <button className="preset" type="button" onClick={() => setExamForm(v => ({ ...v, numero_preguntas: 10, tiempo_limite_minutos: 45 }))}>
                            10 preg · 45min
                          </button>
                          <button className="preset" type="button" onClick={() => setExamForm(v => ({ ...v, numero_preguntas: 20, tiempo_limite_minutos: 60 }))}>
                            20 preg · 60min
                          </button>
                          <button className="preset" type="button" onClick={() => setExamForm(v => ({ ...v, numero_preguntas: 30, tiempo_limite_minutos: 90 }))}>
                            30 preg · 90min
                          </button>
                        </div>
                      </div>

                      {/* Form de examen */}
                      <form onSubmit={submitExam} className="sm-card" style={{ background: "#f9fafb", borderColor: "var(--sm-border)", boxShadow: "none" }}>
                        <div className="sm-grid-2">
                          <div>
                            <label className="sm-label-sm bold">Nombre *</label>
                            <input
                              type="text"
                              value={examForm.nombre}
                              onChange={(e) => setExamForm(v => ({ ...v, nombre: e.target.value }))}
                              className={`sm-input small ${examFormErrors.nombre ? "is-error" : ""}`}
                              placeholder="Nombre del examen"
                            />
                            {examFormErrors.nombre && <div className="sm-error">{examFormErrors.nombre}</div>}
                          </div>
                          <div>
                            <label className="sm-label-sm bold">Tiempo (min) *</label>
                            <input
                              type="number" min="1"
                              value={examForm.tiempo_limite_minutos}
                              onChange={(e) => setExamForm(v => ({ ...v, tiempo_limite_minutos: Number(e.target.value) }))}
                              className={`sm-input small ${examFormErrors.tiempo_limite_minutos ? "is-error" : ""}`}
                            />
                            {examFormErrors.tiempo_limite_minutos && <div className="sm-error">{examFormErrors.tiempo_limite_minutos}</div>}
                          </div>
                        </div>

                        <div className="sm-grid-2" style={{ marginTop: 8 }}>
                          <div>
                            <label className="sm-label-sm bold"># Preguntas *</label>
                            <input
                              type="number" min="1"
                              value={examForm.numero_preguntas}
                              onChange={(e) => setExamForm(v => ({ ...v, numero_preguntas: Number(e.target.value) }))}
                              className={`sm-input small ${examFormErrors.numero_preguntas ? "is-error" : ""}`}
                            />
                            {examFormErrors.numero_preguntas && <div className="sm-error">{examFormErrors.numero_preguntas}</div>}
                          </div>
                          <div className="sm-row" style={{ alignItems: "flex-end" }}>
                            <label className="sm-row" style={{ gap: 8 }}>
                              <input
                                type="checkbox"
                                checked={examForm.activo}
                                onChange={(e) => setExamForm(v => ({ ...v, activo: e.target.checked }))}
                              />
                              <span style={{ fontSize: 13, color: "#374151" }}>Activo</span>
                            </label>
                          </div>
                        </div>

                        <div style={{ marginTop: 8 }}>
                          <label className="sm-label-sm bold">Descripción</label>
                          <textarea
                            value={examForm.descripcion}
                            onChange={(e) => setExamForm(v => ({ ...v, descripcion: e.target.value }))}
                            rows={2}
                            className="sm-textarea"
                            placeholder="Opcional"
                          />
                        </div>

                        <div className="sm-row right" style={{ marginTop: 12 }}>
                          {editingExamId && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExamId(null);
                                setExamForm({ nombre: "", descripcion: "", numero_preguntas: 10, tiempo_limite_minutos: 60, activo: true });
                                setExamFormErrors({});
                                setExamPanelOpen(false);
                                if (scheduleForExams?.id) persistExamPanelOpen(scheduleForExams.id, false);
                              }}
                              className="sm-btn-ghost"
                            >
                              Cancelar edición
                            </button>
                          )}
                          <button type="submit" disabled={examSubmitting} className="sm-btn-primary">
                            {editingExamId ? (examSubmitting ? "Guardando..." : "Guardar") : (examSubmitting ? "Creando..." : "Crear examen")}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>

                {/* Tabla de exámenes del horario */}
                <div className="sm-card" style={{ overflow: "hidden" }}>
                  <div style={{ padding: 12, background: "#f8f9fc", borderBottom: "1px solid var(--sm-border)", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span>Listado de exámenes ({examsInSchedule.length})</span>
                    {modalSelectedCount > 0 && (
                      <div className="sm-row">
                        <span className="sm-pill-blue">
                          {modalSelectedCount} seleccionado{modalSelectedCount > 1 ? "s" : ""}
                        </span>
                        <button onClick={handleBulkDeleteModalExams} disabled={modalBulkBusy} className="sm-btn-danger">
                          {modalBulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
                        </button>
                        <button onClick={clearModalSelection} disabled={modalBulkBusy} className="sm-btn-outline">
                          Limpiar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="sm-table-wrap">
                    <table className="sm-table">
                      <thead>
                        <tr>
                          <th className="sm-th center" style={{ width: 44 }}>
                            <input
                              ref={modalMasterRef}
                              type="checkbox"
                              checked={modalAllSelected}
                              onChange={toggleAllModalExams}
                              title={modalAllSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                              disabled={modalBulkBusy}
                            />
                          </th>
                          <th className="sm-th">Examen</th>
                          <th className="sm-th center"># Preg.</th>
                          <th className="sm-th center">Tiempo</th>
                          <th className="sm-th center">Estado</th>
                          <th className="sm-th center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {examsInSchedule.length === 0 ? (
                          <tr><td colSpan={6} className="sm-td center sm-muted" style={{ padding: 24 }}>No hay exámenes en este horario.</td></tr>
                        ) : examsInSchedule.map((ex) => {
                          const isChecked = selectedExamsInModal.has(ex.id);
                          return (
                            <tr key={ex.id} className="sm-tr">
                              <td className="sm-td center">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleOneModalExam(ex.id)}
                                  disabled={modalBulkBusy}
                                  title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                                />
                              </td>
                              <td className="sm-td">
                                <div style={{ fontWeight: 700, color: "#1f2937" }}>{ex.nombre}</div>
                                <div className="sm-muted" style={{ fontSize: 12, marginTop: 2 }}>{ex.descripcion || ""}</div>
                              </td>
                              <td className="sm-td center">{ex.numero_preguntas}</td>
                              <td className="sm-td center">{ex.tiempo_limite_minutos} min</td>
                              <td className="sm-td center">
                                <span className={`sm-state ${ex.activo ? "on" : "off"}`}>{ex.activo ? "Activo" : "Inactivo"}</span>
                              </td>
                              <td className="sm-td center">
                                <div className="sm-mini-actions">
                                  <button onClick={() => { setExamForQuestions(ex); setShowQuestions(true); }}
                                    className="sm-btn-outline"
                                    style={{ borderColor: "var(--sm-blue)", color: "var(--sm-blue)", background: "#E3F2FD" }}>
                                    Preguntas
                                  </button>
                                  <button onClick={() => editExam(ex)}
                                    className="sm-btn-outline"
                                    style={{ borderColor: "var(--sm-violet)", color: "var(--sm-violet)", background: "#F3E5F5" }}>
                                    Editar
                                  </button>
                                  <button onClick={() => removeExam(ex.id)}
                                    className="sm-btn-outline"
                                    style={{ borderColor: "var(--sm-red)", color: "var(--sm-red)", background: "#FFEBEE" }}>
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

                  <div className="sm-row right" style={{ margin: 16 }}>
                    <button onClick={() => { setShowManageExams(false); setScheduleForExams(null); setExamsInSchedule([]); setSelectedExamsInModal(new Set()); }} className="sm-btn-ghost">
                      Cerrar
                    </button>
                  </div>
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
        </div>
      </div>
    </>
  );
}

/* ===== Sub-secciones internas ===== */
function StudentsSearch({ loading, students, onShowAdd, disabledAdd }) {
  const [q, setQ] = useState("");
  const [count, setCount] = useState(students?.length || 0);

  useEffect(() => {
    const normalize = (s = "") => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const len = (students || []).filter(s => {
      if (!q) return true;
      const n = normalize(`${s.nombres || ""} ${s.apellidos || ""}`);
      return n.includes(normalize(q)) || normalize(s.email || "").includes(normalize(q));
    }).length;
    setCount(len);
  }, [students, q]);

  return (
    <>
      <div className="sm-searchbox">
        <input
          type="text"
          placeholder="🔎 Buscar por nombre o correo..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={loading || !students?.length}
          className="sm-input small"
          style={{ width: "94%" }}
        />
        {q && (
          <button onClick={() => setQ("")} title="Limpiar búsqueda" className="sm-clear-search">
            ✕
          </button>
        )}
        <div className={`sm-count ${q ? "with-clear" : ""}`}>
          {count}/{students?.length || 0}
        </div>
      </div>
      <button
        onClick={onShowAdd}
        disabled={loading || disabledAdd}
        className="sm-btn-primary"
        style={{ whiteSpace: "nowrap" }}
      >
        + Agregar Estudiante
      </button>
    </>
  );
}

function StudentsTable({ students, loading, onRemove, onToggleEnable }) {
  return (
    <div className="sm-table-wrap">
      <table className="sm-table">
        <thead>
          <tr>
            <th className="sm-th">Estudiante</th>
            <th className="sm-th center">Fecha Agendamiento</th>
            <th className="sm-th center">Habilitar</th>
            <th className="sm-th center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s, i) => (
            <tr key={i} className="sm-tr">
              <td className="sm-td">
                <div className="sm-row">
                  <div className="sm-avatar">{(s.nombres?.[0] || s.email?.[0] || "?").toUpperCase()}</div>
                  <div>
                    <div style={{ fontWeight: 600, color: "#2c3e50" }}>{s.nombres} {s.apellidos}</div>
                    <div className="sm-muted" style={{ fontSize: 12 }}>{s.email}</div>
                  </div>
                </div>
              </td>
              <td className="sm-td center sm-muted" style={{ fontSize: 14 }}>
                {s.fecha_agendamiento ? new Date(s.fecha_agendamiento).toLocaleDateString() : "—"}
              </td>
              <td className="sm-td center">
                <label className="sm-row" style={{ cursor: loading ? "not-allowed" : "pointer" }}>
                  <input
                    type="checkbox"
                    checked={!!s.habilitado}
                    onChange={(e) => onToggleEnable?.(s.id, e.target.checked)}
                    disabled={loading}
                    style={{ width: 16, height: 16 }}
                    title={s.habilitado ? "Deshabilitar" : "Habilitar"}
                  />
                  <span style={{
                    fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
                    border: "1px solid", borderColor: s.habilitado ? "#10b981" : "#d1d5db",
                    color: s.habilitado ? "#065f46" : "#6b7280", background: s.habilitado ? "#d1fae5" : "#f9fafb"
                  }}>
                    {s.habilitado ? "Habilitado" : "No habilitado"}
                  </span>
                </label>
                {s.fecha_habilitacion && (
                  <div style={{ marginTop: 4, fontSize: 11, color: "#9ca3af" }}>
                    {new Date(s.fecha_habilitacion).toLocaleString()}
                  </div>
                )}
              </td>
              <td className="sm-td center">
                <button
                  onClick={() => onRemove(s.id)}
                  disabled={loading}
                  className="sm-btn-outline"
                  style={{ borderColor: "var(--sm-red)", color: "var(--sm-red)", padding: "4px 8px", borderRadius: 4, fontSize: 11 }}
                  onMouseOver={(e) => { if (!loading) e.currentTarget.style.background = "#f4433620"; }}
                  onMouseOut={(e) => { e.currentTarget.style.background = "#fff"; }}
                >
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
