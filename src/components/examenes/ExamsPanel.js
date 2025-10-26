// src/components/examenes/ExamsPanel.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useFuncion } from "../../context/FuncionContext";
import LoadingSpinner from "../LoadingSpinner";
// 👇 Mantener desde import
import ManageQuestionsModal from "./exams/ManageQuestionsModal";

const GLOBAL = 0;

/* ===========================
   Form modal de Examen (inline)
   =========================== */
const baseExamValues = {
  curso_id: "",                   // 0 => global; "" => seleccionar
  horario_examen_id: "",
  nombre: "",
  descripcion: "",
  numero_preguntas: 10,
  porcentaje_aprobacion: 70,
  tiempo_limite_minutos: 60,
  activo: true,
};

function ExamFormModal({ exam, onClose, onSubmit }) {
  const { fetchCourses, fetchExamSchedulesByCourse } = useFuncion();

  const [values, setValues] = useState(baseExamValues);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [coursesErr, setCoursesErr] = useState(null);

  const [schedules, setSchedules] = useState([]);
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [schedulesErr, setSchedulesErr] = useState(null);

  const loadCourses = useCallback(async () => {
    try {
      setCoursesLoading(true);
      setCoursesErr(null);
      const data = await fetchCourses({ page: 1, limit: 100 });
      const items = Array.isArray(data) ? data : (data?.courses || []);
      setCourses(items);
      return items;
    } catch (e) {
      setCoursesErr(e?.message || "Error cargando cursos");
      setCourses([]);
      return [];
    } finally {
      setCoursesLoading(false);
    }
  }, [fetchCourses]);

  const loadSchedules = useCallback(
    async (cursoId) => {
      if (!cursoId) { setSchedules([]); return []; }
      try {
        setSchedulesLoading(true);
        setSchedulesErr(null);
        const data = await fetchExamSchedulesByCourse(Number(cursoId));
        const items = Array.isArray(data) ? data : (data?.schedules || []);
        setSchedules(items);

        if (values.horario_examen_id && !items.some(h => String(h.id) === String(values.horario_examen_id))) {
          setValues(v => ({ ...v, horario_examen_id: "" }));
        }
        return items;
      } catch (e) {
        setSchedulesErr(e?.message || "Error cargando horarios");
        setSchedules([]);
        return [];
      } finally {
        setSchedulesLoading(false);
      }
    },
    [fetchExamSchedulesByCourse, values.horario_examen_id]
  );

  // Inicializa valores del form
  useEffect(() => {
    if (exam) {
      setValues({
        curso_id: exam.curso_id != null ? String(exam.curso_id) : "",
        horario_examen_id: exam.horario_examen_id ?? "",
        nombre: exam.nombre ?? "",
        descripcion: exam.descripcion ?? "",
        numero_preguntas: exam.numero_preguntas ?? 10,
        porcentaje_aprobacion: Number(exam.porcentaje_aprobacion ?? 70),
        tiempo_limite_minutos: exam.tiempo_limite_minutos ?? 60,
        activo: !!exam.activo,
      });
    } else {
      setValues(baseExamValues);
    }
  }, [exam]);

  // Carga cursos y asegura el curso actual (si vino set)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const items = await loadCourses();
      if (!mounted) return;

      if (exam?.curso_id && !items.some(c => String(c.id) === String(exam.curso_id))) {
        setCourses(prev => [...prev, { id: exam.curso_id, nombre: exam.curso_nombre || `Curso #${exam.curso_id} (actual)` }]);
      }
    })();
    return () => { mounted = false; };
  }, [exam?.curso_id, exam?.curso_nombre, loadCourses]);

  // Cuando cambia curso_id, recargar horarios
  useEffect(() => {
    loadSchedules(values.curso_id);
  }, [values.curso_id, loadSchedules]);

  const validate = () => {
    const e = {};
    if (!values.curso_id) e.curso_id = "Curso es requerido";
    if (!values.horario_examen_id) e.horario_examen_id = "Horario es requerido";
    if (!values.nombre?.trim()) e.nombre = "Nombre es requerido";
    if (values.numero_preguntas < 1) e.numero_preguntas = "Debe ser ≥ 1";
    if (values.tiempo_limite_minutos < 1) e.tiempo_limite_minutos = "Debe ser ≥ 1";
    const p = Number(values.porcentaje_aprobacion);
    if (isNaN(p) || p <= 0 || p > 100) e.porcentaje_aprobacion = "Debe estar entre 1 y 100";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (submittingRef.current) return;
    if (!validate()) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit({
        ...values,
        curso_id: Number(values.curso_id),
        horario_examen_id: Number(values.horario_examen_id),
      });
      onClose?.();
    } catch (e) {
      alert(e?.message || "No se pudo crear/guardar el examen.");
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const set = (k, v) => setValues(prev => ({ ...prev, [k]: v }));

  const fmtHorario = (h) => {
    const tz = "America/Guayaquil";
    const locale = "es-EC";

    const fmtDate = (d) => {
      const date = new Date(d);
      if (isNaN(date)) return String(d);
      const raw = new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: tz,
      }).format(date);
      const clean = raw.replace(",", "").replace(/\sde\s/g, " ").replaceAll(".", "");
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    };

    const fmtClock = (t) => {
      if (t == null || t === "") return "";
      if (t instanceof Date || (typeof t === "string" && t.includes("T"))) {
        const d = t instanceof Date ? t : new Date(t);
        if (!isNaN(d)) {
          return new Intl.DateTimeFormat(locale, {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZone: tz,
          }).format(d);
        }
      }
      const m = String(t).match(/^(\d{1,2}):(\d{2})/);
      if (m) return `${m[1].padStart(2, "0")}:${m[2]}`;
      return String(t).slice(0, 5);
    };

    const dateStr = fmtDate(h?.fecha_examen);
    const start = fmtClock(h?.hora_inicio);
    const end = fmtClock(h?.hora_fin);
    const rango = start && end ? `${start}–${end}` : start || end || "";
    const modalidad = h?.is_virtual === true ? " · Virtual" : h?.is_virtual === false ? " · Presencial" : "";
    const cupos =
      h?.cupos_ocupados != null && h?.cupos_disponibles != null
        ? ` · Cupos ${h.cupos_ocupados}/${h.cupos_disponibles}`
        : "";
    return `${dateStr}${rango ? " · " + rango : ""}${modalidad}${cupos}`;
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, maxWidth: 700, width: "100%" }}>
        <h3 style={{ marginTop: 0, color: "#2c3e50" }}>{exam ? "Editar Examen" : "Nuevo Examen"}</h3>

        <form onSubmit={submit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <label style={{ fontWeight: 600 }}>Curso *</label>
              <select
                value={values.curso_id || ""}
                onChange={(e) => set("curso_id", e.target.value)}
                disabled={coursesLoading}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.curso_id ? "#f44336" : "#e9ecef"}`, background: "#fff" }}
              >
                <option value="">{coursesLoading ? "Cargando..." : "Selecciona un curso"}</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nombre ?? `Curso #${c.id}`}{c.tipo === "examen_solo" ? " (Sin curso)" : ""}
                  </option>
                ))}
              </select>
              {coursesErr && <div style={{ color: "#f59e0b", fontSize: 12, marginTop: 4 }}>⚠ {coursesErr}</div>}
              {errors.curso_id && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.curso_id}</div>}
            </div>

            <div>
              <label style={{ fontWeight: 600 }}>Horario *</label>
              <select
                value={values.horario_examen_id}
                onChange={(e) => set("horario_examen_id", e.target.value)}
                disabled={!values.curso_id || schedulesLoading}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.horario_examen_id ? "#f44336" : "#e9ecef"}`, background: "#fff" }}
              >
                <option value="">
                  {!values.curso_id
                    ? "Selecciona un curso primero"
                    : schedulesLoading
                      ? "Cargando..."
                      : "Selecciona un horario"}
                </option>
                {schedules.map(h => (
                  <option key={h.id} value={h.id}>{fmtHorario(h)}</option>
                ))}
              </select>
              {schedulesErr && <div style={{ color: "#f59e0b", fontSize: 12, marginTop: 4 }}>⚠ {schedulesErr}</div>}
              {errors.horario_examen_id && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.horario_examen_id}</div>}
            </div>
          </div>

          <div>
            <label style={{ fontWeight: 600 }}>Nombre *</label>
            <input
              type="text"
              value={values.nombre}
              onChange={(e) => set("nombre", e.target.value)}
              placeholder="Nombre del examen"
              style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.nombre ? "#f44336" : "#e9ecef"}` }}
            />
            {errors.nombre && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.nombre}</div>}
          </div>

          <div style={{ marginTop: 12 }}>
            <label style={{ fontWeight: 600 }}>Descripción</label>
            <textarea
              value={values.descripcion}
              onChange={(e) => set("descripcion", e.target.value)}
              rows={3}
              style={{ width: "100%", padding: 10, borderRadius: 8, border: "2px solid #e9ecef", resize: "vertical" }}
              placeholder="Opcional"
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 12 }}>
            <div>
              <label style={{ fontWeight: 600 }}># Preguntas *</label>
              <input
                type="number"
                min="1"
                value={values.numero_preguntas}
                onChange={(e) => set("numero_preguntas", Number(e.target.value))}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.numero_preguntas ? "#f44336" : "#e9ecef"}` }}
              />
              {errors.numero_preguntas && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.numero_preguntas}</div>}
            </div>

            <div>
              <label style={{ fontWeight: 600 }}>Aprobación % *</label>
              <input
                type="number"
                min="1"
                max="100"
                value={values.porcentaje_aprobacion}
                onChange={(e) => set("porcentaje_aprobacion", Number(e.target.value))}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.porcentaje_aprobacion ? "#f44336" : "#e9ecef"}` }}
              />
              {errors.porcentaje_aprobacion && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.porcentaje_aprobacion}</div>}
            </div>

            <div>
              <label style={{ fontWeight: 600 }}>Tiempo (min) *</label>
              <input
                type="number"
                min="1"
                value={values.tiempo_limite_minutos}
                onChange={(e) => set("tiempo_limite_minutos", Number(e.target.value))}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.tiempo_limite_minutos ? "#f44336" : "#e9ecef"}` }}
              />
              {errors.tiempo_limite_minutos && <div style={{ color: "#f44336", fontSize: 12 }}>{errors.tiempo_limite_minutos}</div>}
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label style={{ fontWeight: 600 }}>Activo</label>
            <div>
              <input
                id="activo"
                type="checkbox"
                checked={values.activo}
                onChange={(e) => set("activo", e.target.checked)}
              />
              <label htmlFor="activo" style={{ marginLeft: 8, color: "#6c757d" }}>
                Examen habilitado
              </label>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 20 }}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{ padding: "10px 18px", border: "2px solid #e9ecef", borderRadius: 8, background: "#fff", color: "#6c757d", fontWeight: 600 }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{ padding: "10px 18px", border: "none", borderRadius: 8, background: submitting ? "#ccc" : "linear-gradient(135deg,#4CAF50,#2E7D32)", color: "#fff", fontWeight: 700, cursor: submitting ? "not-allowed" : "pointer" }}
            >
              {exam ? "Guardar" : "Crear"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ===========================
   Tabla de Exámenes (inline)
   =========================== */
function ExamsTable({
  loading,
  error,
  exams,
  onEdit,
  onDelete,
  onManageQuestions,
  courseLabel, // opcional: (curso_id, exam) => string
  onBulkDelete, // opcional
}) {
  const [selected, setSelected] = useState(new Set()); // Set<id>
  const [bulkBusy, setBulkBusy] = useState(false);

  const idsOnPage = useMemo(() => (Array.isArray(exams) ? exams.map((e) => e.id) : []), [exams]);
  const allSelected = idsOnPage.length > 0 && idsOnPage.every((id) => selected.has(id));
  const someSelected = idsOnPage.some((id) => selected.has(id));
  const selectedCount = selected.size;

  const masterRef = useRef(null);
  useEffect(() => {
    if (masterRef.current) masterRef.current.indeterminate = !allSelected && someSelected;
  }, [allSelected, someSelected]);

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        idsOnPage.forEach((id) => next.delete(id));
      } else {
        idsOnPage.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  const handleBulkDelete = async () => {
    if (selectedCount === 0) return;
    const ids = Array.from(selected);
    const msg =
      `¿Eliminar ${selectedCount} examen${selectedCount > 1 ? "es" : ""} seleccionado${selectedCount > 1 ? "s" : ""}? ` +
      `Esta acción no se puede deshacer.`;
    if (!window.confirm(msg)) return;

    try {
      setBulkBusy(true);
      if (typeof onBulkDelete === "function") {
        await onBulkDelete(ids);
      } else if (typeof onDelete === "function") {
        await Promise.allSettled(ids.map((id) => onDelete(id)));
      } else {
        alert("No hay manejador de eliminación disponible.");
        return;
      }
      clearSelection();
    } catch (e) {
      console.error(e);
      alert(e?.message || "No se pudieron eliminar los exámenes seleccionados.");
    } finally {
      setBulkBusy(false);
    }
  };

  const isGlobal = (ex) =>
    Number(ex?.curso_id) === 0 || ex?.curso_id === null || ex?.curso_id === undefined;

  const getCourseLabel = (ex) => {
    if (typeof courseLabel === "function") {
      const l = courseLabel(ex.curso_id, ex);
      if (l) return l;
    }
    if (isGlobal(ex)) return "(Global)";
    return ex.curso_nombre || (ex.curso_id != null ? `Curso #${ex.curso_id}` : "—");
  };

  if (loading) return <LoadingSpinner message="⏳ Cargando exámenes..." />;

  if (error) {
    return (
      <div style={{ background: "#ffebee", padding: 24, borderRadius: 12, border: "1px solid #f44336", color: "#b71c1c" }}>
        {error}
      </div>
    );
  }
  if (!exams?.length) {
    return (
      <div style={{ background: "white", padding: 40, borderRadius: 16, textAlign: "center", color: "#6c757d", boxShadow: "0 4px 18px rgba(0,0,0,.08)" }}>
        <div style={{ fontSize: "3rem", marginBottom: 12 }}>🧪</div>
        <div>No hay exámenes creados</div>
      </div>
    );
  }

  return (
    <div style={{ background: "white", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,.08)", overflow: "hidden" }}>
      <div style={{ padding: 16, borderBottom: "1px solid #eef1f4", background: "linear-gradient(135deg,#f8f9fa,#eef1f4)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <strong>Listado de Exámenes</strong>

        {selectedCount > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, background: "#eef2ff", border: "1px solid #c7d2fe", color: "#4338ca", padding: "4px 8px", borderRadius: 999, fontWeight: 700 }}>
              {selectedCount} seleccionado{selectedCount > 1 ? "s" : ""}
            </span>
            <button
              onClick={handleBulkDelete}
              disabled={bulkBusy}
              style={{
                border: "1px solid #f44336",
                color: "#f44336",
                background: "#FFEBEE",
                padding: "6px 10px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 800,
                cursor: bulkBusy ? "not-allowed" : "pointer",
                opacity: bulkBusy ? 0.7 : 1,
              }}
            >
              {bulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
            </button>
            <button
              onClick={clearSelection}
              disabled={bulkBusy}
              style={{
                border: "1px solid #e5e7eb",
                color: "#111827",
                background: "#fff",
                padding: "6px 10px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: bulkBusy ? "not-allowed" : "pointer",
                opacity: bulkBusy ? 0.7 : 1,
              }}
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
                  ref={masterRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  title={allSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                />
              </th>
              <th style={{ padding: 12, textAlign: "left" }}>Examen</th>
              <th style={{ padding: 12, textAlign: "center" }}># Preg.</th>
              <th style={{ padding: 12, textAlign: "center" }}>Aprobación</th>
              <th style={{ padding: 12, textAlign: "center" }}>Tiempo</th>
              <th style={{ padding: 12, textAlign: "center" }}>Estado</th>
              <th style={{ padding: 12, textAlign: "center" }}>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {exams.map((ex) => {
              const isChecked = selected.has(ex.id);
              return (
                <tr key={ex.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                  <td style={{ padding: 12, textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleOne(ex.id)}
                      title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                    />
                  </td>

                  <td style={{ padding: 12 }}>
                    <div style={{ fontWeight: 700, color: "#1f2937" }}>{ex.nombre}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                      {ex.descripcion || ""}
                    </div>

                    {/* Curso debajo */}
                    <div style={{ fontSize: 13, color: "#6c757d", marginTop: 6 }}>
                      Curso:{" "}
                      <span style={{ fontWeight: 600, color: "#1f2937" }}>
                        {getCourseLabel(ex)}
                      </span>

                      {/* Pill a la derecha: GLOBAL o código del curso */}
                      {isGlobal(ex) ? (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#f0fdf4",
                            color: "#166534",
                            border: "1px solid #bbf7d0",
                            verticalAlign: "middle",
                          }}
                          title="Examen global (sin curso)"
                        >
                          GLOBAL
                        </span>
                      ) : ex.codigo_curso ? (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#eef2ff",
                            color: "#4338ca",
                            border: "1px solid #c7d2fe",
                            verticalAlign: "middle",
                          }}
                          title="Código del curso"
                        >
                          {ex.codigo_curso}
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td style={{ padding: 12, textAlign: "center" }}>{ex.numero_preguntas}</td>
                  <td style={{ padding: 12, textAlign: "center" }}>{Number(ex.porcentaje_aprobacion)}%</td>
                  <td style={{ padding: 12, textAlign: "center" }}>{ex.tiempo_limite_minutos} min</td>

                  <td style={{ padding: 12, textAlign: "center" }}>
                    <span
                      style={{
                        background: ex.activo ? "#4CAF5020" : "#f4433620",
                        color: ex.activo ? "#4CAF50" : "#f44336",
                        borderRadius: 20,
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {ex.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>

                  <td style={{ padding: 12, textAlign: "center" }}>
                    <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                      <button
                        onClick={() => onManageQuestions(ex)}
                        style={{
                          border: "1px solid #2196F3",
                          color: "#2196F3",
                          background: "#E3F2FD",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Preguntas
                      </button>
                      <button
                        onClick={() => onEdit(ex)}
                        style={{
                          border: "1px solid #9C27B0",
                          color: "#9C27B0",
                          background: "#F3E5F5",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => onDelete(ex.id)}
                        style={{
                          border: "1px solid #f44336",
                          color: "#f44336",
                          background: "#FFEBEE",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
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
  );
}

/* ===========================
   Sección de Exámenes (inline)
   =========================== */
function ExamsSection() {
  const { fetchExams, createExam, updateExam, deleteExam, fetchCourses } = useFuncion();

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // Filtro por curso
  const [courseFilter, setCourseFilter] = useState("");

  // Catálogo de cursos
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

      const params = {};
      if (cursoId !== "") params.curso_id = Number(cursoId); // 0 => global

      const data = await fetchExams?.(params);
      const list = Array.isArray(data) ? data : (data?.exams || []);

      // Fallback si backend no filtra por curso_id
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
        courseLabel={courseLabel}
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

/* ===========================
   Panel principal (export default)
   =========================== */
export default function ExamsPanel() {
  return (
    <>
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0, color: "#111827", fontSize: "1.25rem" }}>Exámenes (definición)</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>Crea/edita exámenes, asigna curso, nombre, requisitos, etc.</p>
      </div>
      <ExamsSection />
    </>
  );
}
