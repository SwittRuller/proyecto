// src/components/examenes/ScheduleManager.jsx
import { useState, useEffect, useCallback, useMemo } from "react";
import { useFuncion } from "../../context/FuncionContext";
import LoadingSpinner from "../LoadingSpinner";

import ExamFilters from "./ExamFilters";
import ExamStats from "./ExamStats";
import ExamList from "./ExamList";
import Pagination from "./Pagination";
import AddScheduleModal from "./AddScheduleModal";
import StudentsModal from "./StudentsModal";
import AddStudentModal from "./AddStudentModal";

export default function ScheduleManager() {
  const ITEMS_PER_PAGE = 10;

  const [searchTerm, setSearchTerm] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  // ===== NUEVOS FILTROS =====
  const [courseFilter, setCourseFilter] = useState("");
  const [examFrom, setExamFrom] = useState("");   // YYYY-MM-DD
  const [examTo, setExamTo] = useState("");

  const [currentPage, setCurrentPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [, setError] = useState(null);

  const [examsData, setExamsData] = useState({
    exams: [],
    pagination: { page: 1, limit: ITEMS_PER_PAGE, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
  });

  const [examStats, setExamStats] = useState({
    total_horarios: 0, horarios_activos: 0, cupos_totales: 0, cupos_ocupados: 0, estudiantes_agendados: 0,
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({ fecha_examen: "", hora_inicio: "", hora_fin: "", cupos_disponibles: 20 });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [showStudentsModal, setShowStudentsModal] = useState(false);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);

  const [selectedExam, setSelectedExam] = useState(null);
  const [examStudents, setExamStudents] = useState([]);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentsLoading, setStudentsLoading] = useState(false);

  const [courses, setCourses] = useState([]);

  const {
    fetchExamSchedules, fetchExamStats, createExamSchedule, updateExamSchedule, deleteExamSchedule,
    fetchExamStudents, fetchAvailableStudents, addStudentToExam, removeStudentFromExam, updateStudentExamStatus, setStudentExamEnabled, fetchCourses
  } = useFuncion();


  useEffect(() => {
    const loadCourses = async () => {
      const parametros = { page: 1, limit: 20, search: '' }; // ✅ con ":"
      const data = await fetchCourses(parametros); // le pasas parámetros
      setCourses(data);
    };
    loadCourses();
  }, [fetchCourses]);


  // Opciones de CURSO para el select del filtro
  const courseOptions = useMemo(() => {
    const map = new Map();
    (examsData.exams || []).forEach(ex => {
      const value = ex.curso_id != null ? String(ex.curso_id) : String(ex.codigo_curso || "");
      const label = ex.curso_nombre
        ? `${ex.curso_nombre}${ex.codigo_curso ? ` (${ex.codigo_curso})` : ""}`
        : (ex.codigo_curso || "Curso sin nombre");
      if (value && !map.has(value)) map.set(value, { value, label });
    });
    return Array.from(map.values());
  }, [examsData.exams]);

  // Carga con filtros (incluye curso y creación)
  const loadExams = useCallback(async (
    page = 1, search = "", dateFilter = "", status = "", course = "", fFrom = "", fTo = ""
  ) => {
    try {
      setLoading(true); setError(null);
      const params = { page, limit: ITEMS_PER_PAGE };
      if (search?.trim()) params.search = search.trim();
      if (dateFilter?.trim()) params.fecha = dateFilter.trim();       // fecha exacta (opcional)
      if (status?.trim()) params.status = status.trim();

      if (course?.trim()) {
        const asNum = Number(course);
        if (!Number.isNaN(asNum) && String(asNum) === course) params.curso_id = asNum;
        else params.codigo_curso = course;
      }

      if (fFrom?.trim()) params.fecha_desde = fFrom.trim();           // Rango de EXAMEN
      if (fTo?.trim()) params.fecha_hasta = fTo.trim();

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

  const handleToggleEnable = async (studentId, nextEnabled) => {
    setStudentsLoading(true);
    try {
      await setStudentExamEnabled(selectedExam.id, studentId, nextEnabled);
      // refrescamos la lista del modal
      setExamStudents(await fetchExamStudents(selectedExam.id) || []);
      // refrescamos stats/lista si quieres:
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setStudentsLoading(false);
    }
  };

  useEffect(() => { loadExamStats(); loadExams(1, "", "", "", "", "", ""); }, [loadExamStats, loadExams]);

  // Resetea a página 1 cuando cambia cualquier filtro
  useEffect(() => { setCurrentPage(1); }, [
    searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo
  ]);

  // Vuelve a cargar cuando cambian filtros o página
  useEffect(() => {
    loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
  }, [currentPage, loadExams, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo]);

  const handleFormChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) setFormErrors(prev => ({ ...prev, [field]: null }));
  };

  const validateForm = () => {
    const errors = {};
    const today = new Date().toISOString().split("T")[0];
    if (!formData.fecha_examen) errors.fecha_examen = "Fecha de examen es requerida";
    else if (formData.fecha_examen < today) errors.fecha_examen = "La fecha debe ser futura";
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
      console.log(formData)
      await createExamSchedule(formData);
      setShowAddModal(false);
      setFormData({ fecha_examen: "", hora_inicio: "", hora_fin: "", cupos_disponibles: 20 });
      setFormErrors({});
      await loadExams(currentPage, searchTerm, filterDate, filterStatus, courseFilter, examFrom, examTo);
      await loadExamStats();
    } catch (err) { setError(err.message); } finally { setSubmitting(false); }
  };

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

  // Estudiantes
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

  const clearFilters = () => {
    setSearchTerm(""); setFilterDate(""); setFilterStatus("");
    setCourseFilter(""); setExamFrom(""); setExamTo("");
    setCurrentPage(1);
  };

  return (
    <>
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0, color: "#111827", fontSize: "1.25rem" }}>Horarios de examen</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>Administra fechas, cupos y estudiantes agendados.</p>
      </div>

      <ExamFilters
        searchTerm={searchTerm} setSearchTerm={setSearchTerm}
        filterDate={filterDate} setFilterDate={setFilterDate}
        filterStatus={filterStatus} setFilterStatus={setFilterStatus}
        courseFilter={courseFilter} setCourseFilter={setCourseFilter}
        examFrom={examFrom} setExamFrom={setExamFrom}
        examTo={examTo} setExamTo={setExamTo}
        courseOptions={courseOptions}
        onClear={clearFilters}
        onAdd={() => setShowAddModal(true)}
      />

      <ExamStats stats={examStats} />

      {loading ? (
        <LoadingSpinner message="Cargando horarios de examen..." />
      ) : (
        <>
          <ExamList
            exams={examsData.exams}
            onViewStudents={handleViewStudents}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDelete}
          />

          {examsData.pagination.totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={examsData.pagination.totalPages}
              total={examsData.pagination.total}
              pageCount={examsData.exams.length}
              onChange={setCurrentPage}
            />
          )}
        </>
      )}

      {showAddModal && (
        <AddScheduleModal
          formData={formData}
          formErrors={formErrors}
          submitting={submitting}
          onChange={handleFormChange}
          onSubmit={handleSubmit}
          onClose={() => { setShowAddModal(false); setFormData({ fecha_examen: "", hora_inicio: "", hora_fin: "", cupos_disponibles: 20 }); setFormErrors({}); }}
          course={courses.courses}
        />
      )}

      {showStudentsModal && selectedExam && (
        <StudentsModal
          exam={selectedExam}
          students={examStudents}
          loading={studentsLoading}
          onClose={() => { setShowStudentsModal(false); setSelectedExam(null); setExamStudents([]); }}
          onShowAddStudent={handleShowAddStudent}
          onUpdateStatus={handleUpdateStudentStatus}
          onRemove={handleRemoveStudent}
          onToggleEnable={handleToggleEnable}   // << nuevo
        />
      )}

      {showAddStudentModal && selectedExam && (
        <AddStudentModal
          exam={selectedExam}
          availableStudents={availableStudents}
          selectedStudentId={selectedStudentId}
          setSelectedStudentId={setSelectedStudentId}
          loading={studentsLoading}
          onClose={() => { setShowAddStudentModal(false); setSelectedStudentId(""); setAvailableStudents([]); }}
          onAdd={handleAddStudent}
        />
      )}
    </>
  );
}
