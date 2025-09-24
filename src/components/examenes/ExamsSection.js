// src/components/examenes/ExamsSection.jsx
import { useState, useEffect, useCallback, useMemo } from "react";
import { useFuncion } from "../../context/FuncionContext";
import ExamFormModal from "./exams/ExamFormModal";
import ExamsTable from "./exams/ExamsTable";
import ManageQuestionsModal from "./exams/ManageQuestionsModal";

const GLOBAL = 0;

export default function ExamsSection() {
  const { fetchExams, createExam, updateExam, deleteExam, fetchCourses } = useFuncion();

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // 👇 NUEVO: filtro por curso ("" = todos, 0 = global, N = curso N)
  const [courseFilter, setCourseFilter] = useState("");

  // 👇 NUEVO: catálogo de cursos para armar el selector y etiquetar
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      setLoadingCourses(true);
      const data = await fetchCourses?.({ page: 1, limit: 200 });
      const arr = Array.isArray(data) ? data : (data?.courses || []);
      setCourses(arr);
    } finally {
      setLoadingCourses(false);
    }
  }, [fetchCourses]);

  const loadExams = useCallback(async (cursoId = courseFilter) => {
    try {
      setLoading(true);
      setErr(null);

      // Si hay filtro, lo mandamos al backend; si no, pedimos todo
      const params = {};
      if (cursoId !== "") params.curso_id = Number(cursoId); // 0 => global

      const data = await fetchExams?.(params);
      const list = Array.isArray(data) ? data : (data?.exams || []);

      // Fallback: si el backend aún no filtra por curso_id, filtramos acá
      const finalList = cursoId === "" ? list : list.filter(ex => Number(ex.curso_id) === Number(cursoId));

      setExams(finalList);
    } catch (e) {
      setErr(e?.message || "No se pudieron cargar los exámenes");
      setExams([]);
    } finally {
      setLoading(false);
    }
  }, [fetchExams, courseFilter]);

  useEffect(() => { loadCourses(); }, [loadCourses]);

  // Carga inicial y cuando cambia el filtro
  useEffect(() => { loadExams(courseFilter); }, [loadExams, courseFilter]);

  const handleCreate = async (payload) => {
    await createExam(payload);
    await loadExams(courseFilter);
  };

  const handleUpdate = async (id, payload) => {
    await updateExam(id, payload);
    setEditingExam(null);
    setShowForm(false);
    await loadExams(courseFilter);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar este examen?")) return;
    await deleteExam(id);
    await loadExams(courseFilter);
  };

  const [showForm, setShowForm] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  const [showQuestions, setShowQuestions] = useState(false);
  const [examForQuestions, setExamForQuestions] = useState(null);

  // Mapa id->etiqueta para la tabla
  const courseLabel = useCallback((id) => {
    if (Number(id) === GLOBAL) return "(Global)";
    const found = courses.find(c => Number(c.id) === Number(id));
    if (!found) return `#${id}`;
    const code = found.codigo_curso ?? found.codigo ?? found.codigoCurso ?? "";
    return `${found.nombre}${code ? ` (${code})` : ""}`;
  }, [courses]);

  // Opciones del selector
  const courseOptions = useMemo(() => {
    const opts = [{ value: "", label: "Todos" }];
    for (const c of courses) {
      opts.push({
        value: String(c.id),
        label: `${c.nombre}${c.codigo_curso ? ` (${c.codigo_curso}) ${c.tipo === "examen_solo" ? "(Sin curso)" : ""}` : ""}`,
      });
    }
    return opts;
  }, [courses]);

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ background: "white", padding: 24, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,.08)", marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, color: "#2c3e50" }}>Exámenes</h2>
            <p style={{ margin: "4px 0 0", color: "#6c757d" }}>Crea exámenes y administra sus preguntas</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {/* 👇 NUEVO: Filtro por curso / global */}
            <select
              value={courseFilter}
              disabled={loadingCourses}
              onChange={(e) => setCourseFilter(e.target.value)}
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb", minWidth: 220 }}
              title="Filtrar por curso"
            >
              {courseOptions.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <button
              onClick={() => setCourseFilter("")}
              style={{ background: "#eef1f4", color: "#374151", border: "1px solid #e5e7eb", padding: "8px 12px", borderRadius: 8, fontWeight: 600, cursor: "pointer" }}
            >
              Limpiar filtro
            </button>

            <button
              onClick={() => { setEditingExam(null); setShowForm(true); }}
              style={{ background: "linear-gradient(135deg,#4CAF50,#2E7D32)", color: "#fff", border: "none", padding: "10px 16px", borderRadius: 10, fontWeight: 600, cursor: "pointer" }}>
              + Nuevo Examen
            </button>
          </div>
        </div>
      </div>

      <ExamsTable
        loading={loading}
        error={err}
        exams={exams}
        courseLabel={courseLabel}   // 👈 para mostrar “(Global)” o nombre del curso
        onEdit={(exam) => { setEditingExam(exam); setShowForm(true); }}
        onDelete={handleDelete}
        onManageQuestions={(exam) => { setExamForQuestions(exam); setShowQuestions(true); }}
      />

      {showForm && (
        <ExamFormModal
          exam={editingExam}
          onClose={() => { setShowForm(false); setEditingExam(null); }}
          onSubmit={(values) => editingExam ? handleUpdate(editingExam.id, values) : handleCreate(values)}
        />
      )}

      {showQuestions && examForQuestions && (
        <ManageQuestionsModal
          exam={examForQuestions}
          onClose={() => { setShowQuestions(false); setExamForQuestions(null); }}
        />
      )}
    </div>
  );
}
