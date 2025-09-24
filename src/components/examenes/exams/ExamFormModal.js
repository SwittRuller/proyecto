import { useState, useEffect, useCallback } from "react";
import { useFuncion } from "../../../context/FuncionContext";

const base = {
  curso_id: 0,                // 0 => curso global por defecto
  horario_examen_id: "",
  nombre: "",
  descripcion: "",
  numero_preguntas: 10,
  porcentaje_aprobacion: 70,
  tiempo_limite_minutos: 60,
  activo: true,
};

export default function ExamFormModal({ exam, onClose, onSubmit }) {
  const { fetchCourses, fetchExamSchedulesByCourse, fetchGlobalExamSchedules } = useFuncion();

  const [values, setValues] = useState(base);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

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
      const items = Array.isArray(data) ? data : (data.courses || []);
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

  // Cargar horarios por curso
  const loadSchedules = useCallback(
    async (cursoId) => {
      if (!cursoId && cursoId !== 0) { setSchedules([]); return []; }
      try {
        setSchedulesLoading(true);
        setSchedulesErr(null);
        const data = await fetchExamSchedulesByCourse(Number(cursoId));
        const items = data?.schedules || Array.isArray(data) ? data?.schedules ?? data : [];
        setSchedules(items);

        // si el horario seleccionado ya no aparece en la lista, resetea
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
        curso_id: exam.curso_id ?? 0,                   // null/undefined => 0
        horario_examen_id: exam.horario_examen_id ?? "",
        nombre: exam.nombre ?? "",
        descripcion: exam.descripcion ?? "",
        numero_preguntas: exam.numero_preguntas ?? 10,
        porcentaje_aprobacion: Number(exam.porcentaje_aprobacion ?? 70),
        tiempo_limite_minutos: exam.tiempo_limite_minutos ?? 60,
        activo: !!exam.activo,
      });
    } else {
      setValues(base);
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
    if (!values.curso_id && values.curso_id !== 0) e.curso_id = "Curso es requerido";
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
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        ...values,
        curso_id: Number(values.curso_id),
        horario_examen_id: Number(values.horario_examen_id),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const set = (k, v) => setValues(prev => ({ ...prev, [k]: v }));

  const fmtHorario = (h) =>
    `${h.fecha_examen} ${String(h.hora_inicio).slice(0, 5)}–${String(h.hora_fin).slice(0, 5)}${h.is_virtual ? ' · Virtual' : ''} · Cupos ${h.cupos_ocupados}/${h.cupos_disponibles}`;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, maxWidth: 700, width: "100%" }}>
        <h3 style={{ marginTop: 0, color: "#2c3e50" }}>{exam ? "Editar Examen" : "Nuevo Examen"}</h3>

        <form onSubmit={submit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div>
              <label style={{ fontWeight: 600 }}>Curso *</label>
              <select
                value={values.curso_id}
                onChange={(e) => set("curso_id", Number(e.target.value))}
                disabled={coursesLoading}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.curso_id ? "#f44336" : "#e9ecef"}`, background: "#fff" }}
              >
                <option value="">{coursesLoading ? "Cargando..." : "Selecciona un curso"}</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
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
                disabled={!values.curso_id && values.curso_id !== 0 || schedulesLoading}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: `2px solid ${errors.horario_examen_id ? "#f44336" : "#e9ecef"}`, background: "#fff" }}
              >
                <option value="">
                  {!values.curso_id && values.curso_id !== 0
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
      </div >
    </div >
  );
}