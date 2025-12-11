import { useEffect, useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import ProctorReviewModal from "../../components/examenes/ProctorReviewModal";
import { useFuncion } from "../../context/FuncionContext";
import LoadingSpinner from "../../components/LoadingSpinner";

const ESTADOS = [
  { v: "", l: "Todos" },
  { v: "pendiente", l: "Pendientes" },
  { v: "aprobado", l: "Aprobados" },
  { v: "no_aprobado", l: "No aprobados" },
  { v: "sospechoso", l: "Sospechosos" },
  { v: "cancelado", l: "Cancelados" },
];

// ✔️ Normaliza porcentaje: si viene como 0–1, multiplica por 100; si ya es 0–100, respeta.
function normalizeNota(value) {
  console.log(value)
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  if (num <= 1) return +(num * 100).toFixed(2);
  return +num.toFixed(2);
}

function ResultBadge({ aprobado }) {
  if (aprobado === null || aprobado === undefined) {
    return <span className="sm-state">—</span>;
  }
  return (
    <span className={`sm-state ${aprobado ? "state--success" : "state--danger"}`}>
      {aprobado ? "Aprobado" : "No aprobado"}
    </span>
  );
}

export default function AdminProctoring() {
  const {
    fetchProctorPresentations,
    fetchProctorStats,
    // Estos suelen existir en tu Context. Los uso si están disponibles.
    fetchCourses,
    fetchExams,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [list, setList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [examId, setExamId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [stats, setStats] = useState(null);

  // ► Opciones para selects
  const [optLoading, setOptLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [exams, setExams] = useState([]);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  // ------- Helpers de carga paginada (respeta limit<=100) -------
  const safeFetch = useCallback(async (url) => {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error(`Fetch failed ${res.status}`);
    return res.json();
  }, []);

  const loadAllCourses = useCallback(async () => {
    const pageSize = 100;
    let page = 1;
    let out = [];
    // Preferimos Context; si no, fallback directo
    while (true) {
      let data;
      if (typeof fetchCourses === "function") {
        data = await fetchCourses({ page, limit: pageSize, showAll: true });
      } else {
        data = await safeFetch(`/api/courses?page=${page}&limit=${pageSize}&showAll=true`);
      }
      const arr = Array.isArray(data) ? data : (data?.courses || []);
      out = out.concat(arr);
      const pag = data?.pagination;
      if (pag?.totalPages) {
        if (page >= pag.totalPages) break;
      } else if (arr.length < pageSize) {
        break;
      }
      page++;
    }
    // Filtramos inactivos si existen
    return out.filter(c => c?.activo !== false);
  }, [fetchCourses, safeFetch]);

  const loadAllExams = useCallback(async () => {
    const pageSize = 100;
    let page = 1;
    let out = [];
    while (true) {
      let data;
      if (typeof fetchExams === "function") {
        data = await fetchExams({ page, limit: pageSize });
      } else {
        data = await safeFetch(`/api/exams?page=${page}&limit=${pageSize}`);
      }
      const arr = Array.isArray(data) ? data : (data?.exams || []);
      out = out.concat(arr);
      const pag = data?.pagination;
      if (pag?.totalPages) {
        if (page >= pag.totalPages) break;
      } else if (arr.length < pageSize) {
        break;
      }
      page++;
    }
    return out;
  }, [fetchExams, safeFetch]);

  const loadOptions = useCallback(async () => {
    setOptLoading(true);
    try {
      const [allCourses, allExams] = await Promise.all([loadAllCourses(), loadAllExams()]);
      setCourses(allCourses);
      setExams(allExams);
    } catch (e) {
      console.error("Error cargando opciones:", e);
    } finally {
      setOptLoading(false);
    }
  }, [loadAllCourses, loadAllExams]);

  // Exámenes filtrados por curso (para el select)
  const filteredExams = useMemo(() => {
    if (!courseId) return exams;
    return exams.filter(e => String(e?.curso_id) === String(courseId));
  }, [exams, courseId]);

  // ------- Carga principal de la tabla -------
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchProctorPresentations({
        page, limit: 20,
        search, status,
        exam_id: examId,
        course_id: courseId,
        date_from: from,
        date_to: to
      });
      setList(data?.presentations || []);
      setPagination(data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false });

      const st = await fetchProctorStats();
      setStats(st);
    } catch (e) {
      console.error(e);
      setError(e?.message || "No se pudo cargar la lista.");
      setList([]);
      setPagination({ page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false });
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [page, search, status, examId, courseId, from, to, fetchProctorPresentations, fetchProctorStats]);

  // Reset de página al cambiar filtros
  useEffect(() => { setPage(1); }, [search, status, examId, courseId, from, to]);

  // Cargar lista
  useEffect(() => { load(); }, [load]);

  // Cargar opciones (cursos/exámenes)
  useEffect(() => { loadOptions(); }, [loadOptions]);

  // Si cambias el curso y el examen seleccionado no pertenece, lo borro
  useEffect(() => {
    if (!examId) return;
    const stillValid = filteredExams.some(e => String(e.id) === String(examId));
    if (!stillValid) setExamId("");
  }, [courseId, filteredExams, examId]);

  // arriba del return (cerca de ESTADOS)
  const HEADERS = [
    { key: "presentacion", label: "Presentación", center: false },
    { key: "estudiante", label: "Estudiante", center: false },
    { key: "examen", label: "Examen", center: true },
    { key: "curso", label: "Curso", center: true },
    { key: "inicio", label: "Inicio", center: true },
    { key: "estado", label: "Estado", center: true },
    { key: "nota", label: "Nota", center: true },
    { key: "fotos", label: "Fotos", center: true },
    { key: "acciones", label: "Acciones", center: true },
  ];


  // ------- UI -------
  return (
    <div style={{ padding: "40px 20px", maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <Link to="/admin" style={{ textDecoration: "none", color: "#6c757d", fontSize: 14, fontWeight: 500, display: "inline-flex", alignItems: "center", gap: 8 }}>
          ← Volver al Dashboard
        </Link>
      </div>

      <div style={{ background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: 16, marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>👁️ Revisión de Proctoring</h1>
        <p style={{ margin: "6px 0 0", color: "#6b7280" }}>Filtra presentaciones y revisa sus capturas.</p>

        {/* filtros */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginTop: 12 }}>
          <input className="sm-input" placeholder="Buscar (nombre, correo o ID presentación)"
            value={search} onChange={e => setSearch(e.target.value)} />

          <select className="sm-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {ESTADOS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>

          {/* Curso (select real) */}
          <select
            className="sm-select"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            disabled={optLoading}
            title={optLoading ? "Cargando cursos..." : ""}
          >
            <option value="">Todos los cursos</option>
            {courses.map(c => (
              <option key={c.id} value={String(c.id)}>
                {c.codigo_curso ? `${c.codigo_curso} — ${c.nombre}` : c.nombre}
              </option>
            ))}
          </select>

          {/* Examen (select real, filtrado por curso si aplica) */}
          <select
            className="sm-select"
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            disabled={optLoading || filteredExams.length === 0}
            title={optLoading ? "Cargando exámenes..." : ""}
          >
            <option value="">
              {optLoading ? "Cargando exámenes..." : "Todos los exámenes"}
            </option>
            {filteredExams.map(ex => (
              <option key={ex.id} value={String(ex.id)}>
                {ex.nombre} {ex.curso_id ? `— Curso #${ex.curso_id}` : ""}
              </option>
            ))}
          </select>

          <input className="sm-input" type="date" value={from} onChange={e => setFrom(e.target.value)} />
          <input className="sm-input" type="date" value={to} onChange={e => setTo(e.target.value)} />

          <button className="sm-btn sm-btn--primary" onClick={() => load()} disabled={loading}>Aplicar</button>
          <button
            className="sm-btn sm-btn--ghost"
            onClick={() => {
              setSearch(""); setStatus(""); setExamId(""); setCourseId(""); setFrom(""); setTo("");
              setPage(1); load();
            }}
            disabled={loading}
          >
            Limpiar
          </button>
        </div>

        {error && (
          <div style={{ marginTop: 12, padding: "10px 12px", border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", borderRadius: 8 }}>
            {error}
          </div>
        )}

        {/* stats */}
        {stats && !error && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
            {[
              { k: 'pendientes', l: 'Pendientes' },
              { k: 'aprobados', l: 'Aprobados' },
              { k: 'no_aprobados', l: 'No Aprob.' },
              { k: 'sospechosos', l: 'Sospechosos' },
              { k: 'cancelados', l: 'Cancelados' },
            ].map(s => (
              <div key={s.k} style={{ padding: "8px 12px", border: "1px solid #eee", borderRadius: 10, background: "#fafafa" }}>
                <b>{s.l}:</b> {stats[s.k] ?? 0}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ background: "#fff", border: "1px solid #eee", borderRadius: 16, overflow: "hidden" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #eee", fontWeight: 700 }}>
          Resultados ({pagination?.total || 0})
        </div>
        {loading ? (
          <LoadingSpinner message="Cargando presentaciones..." />
        ) : (list.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "#6b7280" }}>No hay resultados</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="sm-table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  {HEADERS.map(h => (
                    <th
                      key={h.key}
                      className={`sm-th${h.center ? " center" : ""}`}
                    >
                      {h.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {console.log(list)}
                {list.map(row => {
                  const nota = normalizeNota(row?.porcentaje_obtenido);
                  const aprobado = row?.aprobado;
                  return (
                    <tr key={row.id} className="sm-tr">
                      <td className="sm-td">
                        <div style={{ fontWeight: 700 }}>#{row.id}</div>
                        <div className="sm-muted" style={{ fontSize: 12 }}>{row.proctor_motivo || "—"}</div>
                      </td>
                      <td className="sm-td">
                        <div style={{ fontWeight: 600 }}>{row.nombres} {row.apellidos}</div>
                        <div className="sm-muted" style={{ fontSize: 12 }}>{row.email}</div>
                      </td>
                      <td className="sm-td center">{row.examen_id || "—"}</td>
                      <td className="sm-td center">{row.curso_id || "—"}</td>
                      <td className="sm-td center">{row.fecha_inicio ? new Date(row.fecha_inicio).toLocaleString() : "—"}</td>
                      <td className="sm-td center">
                        <span className={`sm-state state--${row.proctor_estado}`}>{row.proctor_estado}</span>
                      </td>
                      <td className="sm-td center">
                        {nota === null ? "—" : `${nota}%`}
                      </td>
                      <td className="sm-td center">{row.fotos}</td>
                      <td className="sm-td center">
                        <button className="sm-btn sm-btn--outline" onClick={() => { setSelected(row); setReviewOpen(true); }}>
                          Revisar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* paginación */}
      {pagination?.totalPages > 1 && (
        <div className="sm-pagination" style={{ marginTop: 16 }}>
          <div className="sm-pageinfo">Página {pagination.page} de {pagination.totalPages}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="sm-pagebtn" disabled={!pagination.hasPrev} onClick={() => setPage(1)}>⏮</button>
            <button className="sm-pagebtn" disabled={!pagination.hasPrev} onClick={() => setPage(p => Math.max(1, p - 1))}>←</button>
            <button className="sm-pagebtn" disabled={!pagination.hasNext} onClick={() => setPage(p => p + 1)}>→</button>
            <button className="sm-pagebtn" disabled={!pagination.hasNext} onClick={() => setPage(pagination.totalPages)}>⏭</button>
          </div>
        </div>
      )}

 {console.log(selected)}
      {reviewOpen && selected && (
        <ProctorReviewModal
          presentation={selected || null}
          onClose={() => { setReviewOpen(false); setSelected(null); load(); }}
        />
      )}
    </div>
  );
}
