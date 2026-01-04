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
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  if (num <= 1) return +(num * 100).toFixed(2);
  return +num.toFixed(2);
}

function formatHorarioLabel(h) {
  if (!h) return "Horario";

  const codigo = (h.codigo_curso || "").trim();
  const curso = (h.curso_nombre || "").trim();

  // Fecha bonita (es-EC)
  let fecha = "";
  if (h.fecha_examen) {
    const d = new Date(h.fecha_examen);
    if (!Number.isNaN(d.getTime())) {
      fecha = d.toLocaleDateString("es-EC", {
        weekday: "short",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    }
  }

  const hi = (h.hora_inicio || "").slice(0, 5); // "11:25"
  const hf = (h.hora_fin || "").slice(0, 5);    // "22:00"

  const disp = Number(h.cupos_disponibles ?? 0);
  const ocup = Number(h.cupos_ocupados ?? 0);
  const libres = Number.isFinite(disp - ocup) ? (disp - ocup) : null;

  // mínimo (20.00 -> 20)
  const minRaw = h.porcentaje_aprobacion;
  const min = minRaw === null || minRaw === undefined || minRaw === ""
    ? null
    : Number(minRaw);

  // Armar label final
  const parts = [];

  // 1) Curso
  if (codigo && curso) parts.push(`${codigo} — ${curso}`);
  else if (curso) parts.push(curso);
  else if (codigo) parts.push(codigo);

  // 2) Fecha + horas
  if (fecha && hi && hf) parts.push(`${fecha} · ${hi}–${hf}`);
  else if (fecha && hi) parts.push(`${fecha} · ${hi}`);
  else if (fecha) parts.push(fecha);
  else if (hi && hf) parts.push(`${hi}–${hf}`);

  // 3) Cupos
  if (Number.isFinite(disp) && disp > 0 && libres !== null) {
    parts.push(`Cupos ${libres}/${disp}`);
  }

  // 4) Mínimo
  if (Number.isFinite(min)) {
    // muestra sin decimales si es entero
    const minTxt = Number.isInteger(min) ? String(min) : String(min.toFixed(2));
    parts.push(`Mín ${minTxt}%`);
  }

  return parts.filter(Boolean).join(" · ");
}


/** ✅ Intenta extraer el % mínimo de aprobación del curso (varía por curso) */
function getMinAprobacionFromCourse(course) {
  if (!course) return null;

  const candidates = [
    course.porcentaje_minimo_aprobacion,
    course.porcentajeMinimoAprobacion,
    course.porcentaje_aprobacion_minimo,
    course.porcentajeAprobacionMinimo,
    course.minimo_aprobacion,
    course.minimoAprobacion,
    course.nota_minima,
    course.notaMinima,
    course.porcentaje_minimo,
    course.porcentajeMinimo,
    course.porcentaje_aprobacion,
    course.porcentajeAprobacion,
  ];

  for (const v of candidates) {
    const n = normalizeNota(v);
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return null;
}

/** ✅ Intenta sacar un label de horario desde la fila de presentación */
function formatRowHorario(row) {
  if (!row) return "—";
  // Muchos backends traen algo como horario_inicio / horario_fin o schedule_start / schedule_end
  const date =
    row.horario_fecha ||
    row.fecha_horario ||
    row.schedule_date ||
    (row.schedule_start ? String(row.schedule_start).slice(0, 10) : null) ||
    (row.horario_inicio ? String(row.horario_inicio).slice(0, 10) : null) ||
    null;

  const start =
    row.horario_hora_inicio ||
    row.schedule_start_time ||
    (row.schedule_start ? String(row.schedule_start).slice(11, 16) : null) ||
    (row.horario_inicio ? String(row.horario_inicio).slice(11, 16) : null) ||
    null;

  const end =
    row.horario_hora_fin ||
    row.schedule_end_time ||
    (row.schedule_end ? String(row.schedule_end).slice(11, 16) : null) ||
    (row.horario_fin ? String(row.horario_fin).slice(11, 16) : null) ||
    null;

  if (date && start && end) return `${date} · ${start}–${end}`;
  if (date && start) return `${date} · ${start}`;

  // si la fila trae algo ya listo:
  if (row.horario_label) return row.horario_label;
  if (row.horario) return String(row.horario);

  // fallback final
  if (row.horario_id) return `Horario #${row.horario_id}`;
  if (row.schedule_id) return `Horario #${row.schedule_id}`;
  return "—";
}

function AdminProctoringStyles() {
  const css = `
    :root{
      --ap-bg:#ffffff;
      --ap-soft:#f8fafc;
      --ap-soft2:#f1f5f9;
      --ap-border:#e5e7eb;
      --ap-text:#0f172a;
      --ap-muted:#64748b;
      --ap-primary:#2563eb;
      --ap-ring: rgba(37,99,235,.16);
      --ap-radius:16px;
      --ap-radius-sm:12px;
    }

    .ap-page{ padding: 34px 18px; max-width: 1400px; margin: 0 auto; color: var(--ap-text); }
    .ap-topbar{ display:flex; align-items:center; justify-content:space-between; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
    .ap-back{
      text-decoration:none; color: var(--ap-muted); font-size: 13.5px; font-weight: 800;
      display:inline-flex; align-items:center; gap: 8px;
      padding: 8px 10px; border-radius: 999px; border: 1px solid var(--ap-border);
      background: var(--ap-bg);
      transition: box-shadow .12s ease, transform .06s ease, border-color .12s ease;
    }
    .ap-back:hover{ box-shadow: 0 12px 26px rgba(2,6,23,.08); border-color: rgba(37,99,235,.20); }
    .ap-back:active{ transform: translateY(1px); }

    .ap-card{
      background: var(--ap-bg);
      border: 1px solid var(--ap-border);
      border-radius: var(--ap-radius);
      padding: 16px;
      box-shadow: 0 10px 26px rgba(2,6,23,.06);
    }

    .ap-head{ display:flex; align-items:flex-start; justify-content:space-between; gap: 12px; flex-wrap: wrap; }
    .ap-title{ margin: 0; font-size: 20px; font-weight: 950; letter-spacing: -.2px; }
    .ap-sub{ margin: 6px 0 0; color: var(--ap-muted); font-size: 13.5px; line-height: 1.45; }

    .ap-actions{ display:flex; gap: 10px; flex-wrap: wrap; }
    .ap-btn{
      appearance:none;
      border: 1px solid var(--ap-border);
      background: #fff;
      color: var(--ap-text);
      font-weight: 950;
      padding: 10px 12px;
      border-radius: 12px;
      cursor: pointer;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap: 8px;
      transition: box-shadow .12s ease, transform .06s ease, border-color .12s ease;
      white-space: nowrap;
    }
    .ap-btn:hover{ box-shadow: 0 12px 22px rgba(2,6,23,.08); border-color: rgba(37,99,235,.25); }
    .ap-btn:active{ transform: translateY(1px); }
    .ap-btn:disabled{ opacity: .55; cursor: not-allowed; box-shadow: none; }

    .ap-btnPrimary{ background: var(--ap-primary); border-color: var(--ap-primary); color: #fff; }
    .ap-btnPrimary:hover{ border-color: rgba(37,99,235,.95); }
    .ap-btnGhost{ background: var(--ap-soft); }
    .ap-btnOutline{ background:#fff; }

    .ap-filters{ margin-top: 12px; display:grid; gap: 12px; }
    .ap-filterGrid{ display:grid; grid-template-columns: repeat(12, minmax(0,1fr)); gap: 10px; }

    /* Layout pro (12 columnas):
   - Buscar: 6
   - Estado: 3
   - Curso: 3
   - Horario: 6
   - Desde: 3
   - Hasta: 3
*/
.ap-field{ grid-column: span 3; min-width: 0; }
.ap-fieldWide{ grid-column: span 6; min-width: 0; }
.ap-fieldHalf{ grid-column: span 6; min-width: 0; }
.ap-fieldSmall{ grid-column: span 3; min-width: 0; }

@media (max-width: 1100px){
  .ap-fieldWide{ grid-column: span 12; }
  .ap-field{ grid-column: span 6; }
  .ap-fieldHalf{ grid-column: span 12; }
  .ap-fieldSmall{ grid-column: span 6; }
}


    .ap-label{ display:block; font-size: 12px; font-weight: 900; color: var(--ap-muted); margin: 0 0 6px; }
    .ap-input, .ap-select{
      width: 100%;
      border-radius: 12px;
      border: 1px solid var(--ap-border);
      background: #fff;
      outline: none;
      font-size: 14px;
      padding: 11px 12px;
      line-height: 1.4;
      color: var(--ap-text);
      transition: box-shadow .12s ease, border-color .12s ease;
    }
    .ap-input:focus, .ap-select:focus{
      border-color: rgba(37,99,235,.55);
      box-shadow: 0 0 0 4px var(--ap-ring);
    }

    .ap-searchWrap{ position: relative; }
    .ap-searchIcon{
      position:absolute; left: 12px; top: 50%; transform: translateY(-50%);
      color: var(--ap-muted); font-size: 14px; pointer-events:none;
    }
    .ap-searchInput{ padding-left: 34px; }

    .ap-chips{ display:flex; gap: 8px; flex-wrap: wrap; }
    .ap-chip{
      display:inline-flex; align-items:center; gap: 8px;
      padding: 7px 10px; border-radius: 999px;
      background: var(--ap-soft); border: 1px solid var(--ap-border);
      font-size: 12px; font-weight: 900; color: var(--ap-text);
    }
    .ap-chip span{ color: var(--ap-muted); font-weight: 950; }
    .ap-chip button{
      border:0; background:transparent; cursor:pointer; font-weight: 950; color: var(--ap-muted);
    }

    .ap-error{
      margin-top: 12px;
      padding: 10px 12px;
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #991b1b;
      border-radius: 12px;
      font-weight: 800;
      font-size: 13.5px;
    }

    .ap-stats{
      margin-top: 12px;
      display:grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 10px;
    }
    .ap-stat{
      border: 1px solid var(--ap-border);
      border-radius: 14px;
      background: var(--ap-soft);
      padding: 10px 12px;
      min-width: 0;
    }
    .ap-statLabel{ color: var(--ap-muted); font-size: 12px; font-weight: 900; }
    .ap-statValue{ font-size: 18px; font-weight: 950; margin-top: 2px; }

    .ap-tableCard{
      margin-top: 14px;
      background: var(--ap-bg);
      border: 1px solid var(--ap-border);
      border-radius: var(--ap-radius);
      overflow: hidden;
      box-shadow: 0 10px 26px rgba(2,6,23,.06);
    }
    .ap-tableTop{
      padding: 12px 14px;
      border-bottom: 1px solid var(--ap-border);
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .ap-tableTopTitle{ font-weight: 950; }
    .ap-total{ color: var(--ap-muted); font-weight: 900; font-size: 13px; }

    .ap-tableWrap{ overflow-x: auto; }
    .ap-table{ width: 100%; border-collapse: separate; border-spacing: 0; min-width: 980px; }
    .ap-th{
      text-align:left;
      font-size: 12px;
      font-weight: 950;
      color: var(--ap-muted);
      padding: 12px;
      border-bottom: 1px solid var(--ap-border);
      background: var(--ap-soft);
      position: sticky;
      top: 0;
      z-index: 1;
      white-space: nowrap;
    }
    .ap-th.center, .ap-td.center{ text-align:center; }
    .ap-tr{ background:#fff; }
    .ap-tr:nth-child(even){ background: #fcfdff; }
    .ap-tr:hover{ background: #f8fbff; }
    .ap-td{
      padding: 12px;
      border-bottom: 1px solid var(--ap-border);
      font-size: 13.5px;
      vertical-align: top;
    }
    .ap-id{ font-weight: 950; }
    .ap-muted{ color: var(--ap-muted); font-size: 12px; line-height: 1.35; overflow-wrap:anywhere; }
    .ap-pill{
      display:inline-flex; align-items:center; justify-content:center;
      border-radius: 999px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 950;
      border: 1px solid var(--ap-border);
      background: var(--ap-soft);
      text-transform: capitalize;
      white-space: nowrap;
    }
    .ap-pill.pendiente{ background:#fff7ed; border-color:#fed7aa; color:#9a3412; }
    .ap-pill.aprobado{ background:#ecfdf5; border-color:#bbf7d0; color:#166534; }
    .ap-pill.no_aprobado{ background:#fef2f2; border-color:#fecaca; color:#991b1b; }
    .ap-pill.sospechoso{ background:#fffbeb; border-color:#fde68a; color:#92400e; }
    .ap-pill.cancelado{ background:#f1f5f9; border-color:#e2e8f0; color:#334155; }

    .ap-pagination{
      margin-top: 14px;
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .ap-pageinfo{ color: var(--ap-muted); font-weight: 900; font-size: 13px; }
    .ap-pageBtns{ display:flex; gap: 8px; flex-wrap: wrap; }

    @media (max-width: 1100px){
      .ap-field{ grid-column: span 6; }
      .ap-fieldWide{ grid-column: span 12; }
      .ap-fieldSmall{ grid-column: span 6; }
      .ap-stats{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `;
  return <style>{css}</style>;
}

export default function AdminProctoring() {
  const {
    fetchProctorPresentations,
    fetchProctorStats,
    fetchCourses,
    // ✅ Horarios (si existe en tu context)
    fetchExamSchedules,      // (opcional)
    fetchExamTimeslots,      // (opcional)
    fetchHorariosExamenes,   // (opcional)
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [list, setList] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false
  });

  // ------- filtros (draft) -------
  const [dSearch, setDSearch] = useState("");
  const [dStatus, setDStatus] = useState("");
  const [dCourseId, setDCourseId] = useState("");
  const [dScheduleId, setDScheduleId] = useState(""); // ✅ reemplaza examen
  const [dFrom, setDFrom] = useState("");
  const [dTo, setDTo] = useState("");

  // ------- filtros aplicados -------
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    courseId: "",
    scheduleId: "",
    from: "",
    to: "",
  });

  const [page, setPage] = useState(1);
  const [stats, setStats] = useState(null);

  // ► Opciones para selects
  const [optLoading, setOptLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [schedules, setSchedules] = useState([]); // ✅ horarios

  const [reviewOpen, setReviewOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  const safeFetch = useCallback(async (url) => {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error(`Fetch failed ${res.status}`);
    return res.json();
  }, []);

  const loadAllCourses = useCallback(async () => {
    const pageSize = 100;
    let p = 1;
    let out = [];
    while (true) {
      let data;
      if (typeof fetchCourses === "function") {
        data = await fetchCourses({ page: p, limit: pageSize, showAll: true });
      } else {
        data = await safeFetch(`/api/courses?page=${p}&limit=${pageSize}&showAll=true`);
      }
      const arr = Array.isArray(data) ? data : (data?.courses || []);
      out = out.concat(arr);
      const pag = data?.pagination;
      if (pag?.totalPages) {
        if (p >= pag.totalPages) break;
      } else if (arr.length < pageSize) break;
      p++;
    }
    return out.filter(c => c?.activo !== false);
  }, [fetchCourses, safeFetch]);

  /** ✅ Carga horarios (timeslots/schedules) */
  const loadAllSchedules = useCallback(async () => {
    const pageSize = 100;
    let p = 1;
    let out = [];

    while (true) {
      let data;

      // 1) Preferimos funciones del context si existen
      if (typeof fetchExamSchedules === "function") {
        data = await fetchExamSchedules({ page: p, limit: pageSize });
      } else if (typeof fetchExamTimeslots === "function") {
        data = await fetchExamTimeslots({ page: p, limit: pageSize });
      } else if (typeof fetchHorariosExamenes === "function") {
        data = await fetchHorariosExamenes({ page: p, limit: pageSize });
      } else {
        // 2) Fallback endpoint (ajusta si tu API usa otra ruta)
        data = await safeFetch(`/api/exam-schedules?page=${p}&limit=${pageSize}`);
      }

      const arr = Array.isArray(data)
        ? data
        : (data?.schedules || data?.timeslots || data?.horarios || []);

      out = out.concat(arr);

      const pag = data?.pagination;
      if (pag?.totalPages) {
        if (p >= pag.totalPages) break;
      } else if (arr.length < pageSize) break;

      p++;
    }

    return out;
  }, [fetchExamSchedules, fetchExamTimeslots, fetchHorariosExamenes, safeFetch]);

  const loadOptions = useCallback(async () => {
    setOptLoading(true);
    try {
      const [allCourses, allSchedules] = await Promise.all([
        loadAllCourses(),
        loadAllSchedules(),
      ]);
      setCourses(allCourses);
      setSchedules(allSchedules);
    } catch (e) {
      console.error("Error cargando opciones:", e);
    } finally {
      setOptLoading(false);
    }
  }, [loadAllCourses, loadAllSchedules]);

  // Horarios filtrados por curso (si el horario trae curso_id)
  const filteredSchedules = useMemo(() => {
    if (!dCourseId) return schedules;

    return schedules.filter(s => {
      const sid = String(s?.curso_id ?? s?.course_id ?? s?.cursoId ?? "");
      return sid && sid === String(dCourseId);
    });
  }, [schedules, dCourseId]);

  // Si cambias el curso y el horario seleccionado no pertenece, lo borro
  useEffect(() => {
    if (!dScheduleId) return;
    const stillValid = filteredSchedules.some(s => String(s?.id) === String(dScheduleId));
    if (!stillValid) setDScheduleId("");
  }, [dCourseId, filteredSchedules, dScheduleId]);

  useEffect(() => {
  // si no hay curso, bloqueamos todo lo dependiente
  if (!hasCourseSelected) {
    if (dScheduleId) setDScheduleId("");
    if (dFrom) setDFrom("");
    if (dTo) setDTo("");
    return;
  }

  // si hay curso, pero el schedule ya no pertenece, lo limpiamos
  if (dScheduleId) {
    const stillValid = filteredSchedules.some(s => String(s?.id) === String(dScheduleId));
    if (!stillValid) setDScheduleId("");
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [dCourseId]);


  const applyFilters = useCallback(() => {
    setPage(1);
    setFilters({
      search: dSearch.trim(),
      status: dStatus,
      courseId: dCourseId,
      scheduleId: dScheduleId,
      from: dFrom,
      to: dTo,
    });
  }, [dSearch, dStatus, dCourseId, dScheduleId, dFrom, dTo]);

  const clearFilters = useCallback(() => {
    setDSearch("");
    setDStatus("");
    setDCourseId("");
    setDScheduleId("");
    setDFrom("");
    setDTo("");
    setPage(1);
    setFilters({ search: "", status: "", courseId: "", scheduleId: "", from: "", to: "" });
  }, []);

  // ✅ Mapa curso->mínimo (para filtrar aprobados según nota mínima de ese curso)
  const courseMinMap = useMemo(() => {
    const m = new Map();
    for (const c of courses) {
      const min = getMinAprobacionFromCourse(c);
      if (min !== null) m.set(String(c.id), min);
    }
    return m;
  }, [courses]);

  // ------- Carga principal -------
  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await fetchProctorPresentations({
        page,
        limit: 20,
        search: filters.search,
        status: filters.status,
        course_id: filters.courseId,
        date_from: filters.from,
        date_to: filters.to,

        // ✅ Horario: mando varios nombres por compatibilidad (backend puede ignorar los que no use)
        schedule_id: filters.scheduleId,
        horario_id: filters.scheduleId,
        timeslot_id: filters.scheduleId,
      });

      const raw = data?.presentations || [];

      // ✅ FILTRO: solo mostrar los que cumplen mínimo del curso
      const filteredByMin = raw.filter((row) => {
        const nota = normalizeNota(row?.porcentaje_obtenido);

        // Si backend ya calcula aprobado correctamente, eso cuenta como "cumple mínimo"
        if (row?.aprobado === true) return true;

        // Si no hay nota, no cumple
        if (nota === null) return false;

        const cid = String(row?.curso_id ?? "");
        const min = courseMinMap.get(cid);

        // Si no encontramos mínimo del curso (raro), dejamos pasar solo si el estado ya es aprobado
        if (min === undefined || min === null) return false;

        return nota >= min;
      });

      setList(filteredByMin);

      // Ojo: paginación viene del backend (sin filtro de mínimo),
      // pero aceptamos que en la UI haya menos filas por página.
      setPagination(data?.pagination || {
        page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false
      });

      const st = await fetchProctorStats();
      setStats(st);
    } catch (e) {
      console.error(e);
      setError(e?.message || "No se pudo cargar la lista.");
      setList([]);
      setPagination({
        page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false, hasPrev: false
      });
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [page, filters, fetchProctorPresentations, fetchProctorStats, courseMinMap]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadOptions(); }, [loadOptions]);

  const activeChips = useMemo(() => {
    const chips = [];
    if (filters.search) chips.push({ k: "search", l: "Buscar", v: filters.search });
    if (filters.status) chips.push({ k: "status", l: "Estado", v: ESTADOS.find(x => x.v === filters.status)?.l || filters.status });

    if (filters.courseId) {
      const c = courses.find(x => String(x.id) === String(filters.courseId));
      const min = c ? getMinAprobacionFromCourse(c) : null;
      chips.push({
        k: "course",
        l: "Curso",
        v: c ? (c.codigo_curso ? `${c.codigo_curso}` : c.nombre) : `#${filters.courseId}`,
        extra: (min !== null ? `Min: ${min}%` : null),
      });
    }

    if (filters.scheduleId) {
      const s = schedules.find(x => String(x.id) === String(filters.scheduleId));
      chips.push({ k: "schedule", l: "Horario", v: s ? formatHorarioLabel(s) : `#${filters.scheduleId}` });
    }

    if (filters.from) chips.push({ k: "from", l: "Desde", v: filters.from });
    if (filters.to) chips.push({ k: "to", l: "Hasta", v: filters.to });
    return chips;
  }, [filters, courses, schedules]);

  const removeChip = (key) => {
    if (key === "search") { setDSearch(""); setFilters(f => ({ ...f, search: "" })); setPage(1); return; }
    if (key === "status") { setDStatus(""); setFilters(f => ({ ...f, status: "" })); setPage(1); return; }
    if (key === "course") { setDCourseId(""); setDScheduleId(""); setFilters(f => ({ ...f, courseId: "", scheduleId: "" })); setPage(1); return; }
    if (key === "schedule") { setDScheduleId(""); setFilters(f => ({ ...f, scheduleId: "" })); setPage(1); return; }
    if (key === "from") { setDFrom(""); setFilters(f => ({ ...f, from: "" })); setPage(1); return; }
    if (key === "to") { setDTo(""); setFilters(f => ({ ...f, to: "" })); setPage(1); return; }
  };

  const HEADERS = [
    { key: "presentacion", label: "Presentación", center: false },
    { key: "estudiante", label: "Estudiante", center: false },
    { key: "horario", label: "Horario", center: true }, // ✅ antes "Examen"
    { key: "curso", label: "Curso", center: true },
    { key: "inicio", label: "Inicio", center: true },
    { key: "estado", label: "Estado", center: true },
    { key: "nota", label: "Nota", center: true },
    { key: "fotos", label: "Fotos", center: true },
    { key: "acciones", label: "Acciones", center: true },
  ];

  const hasCourseSelected = Boolean(String(dCourseId || "").trim());

  return (
    <div className="ap-page">
      <AdminProctoringStyles />

      <div className="ap-topbar">
        <Link to="/admin" className="ap-back">← Volver al Dashboard</Link>
      </div>

      <div className="ap-card">
        <div className="ap-head">
          <div style={{ minWidth: 0 }}>
            <h1 className="ap-title">👁️ Revisión de Proctoring</h1>
            <p className="ap-sub">
              Filtra presentaciones por curso y horario. Solo se muestran las que cumplen el mínimo de aprobación del curso.
            </p>
          </div>

          <div className="ap-actions">
            <button className="ap-btn ap-btnPrimary" onClick={applyFilters} disabled={loading}>
              ✅ Aplicar
            </button>
            <button className="ap-btn ap-btnGhost" onClick={clearFilters} disabled={loading}>
              🧹 Limpiar
            </button>
          </div>
        </div>

        <div className="ap-filters">
         <div className="ap-filterGrid">
  {/* Buscar (6 cols) */}
  <div className="ap-fieldWide ap-searchWrap">
    <label className="ap-label">Buscar</label>
    <span className="ap-searchIcon">🔎</span>
    <input
      className="ap-input ap-searchInput"
      placeholder="Nombre, correo o ID de presentación…"
      value={dSearch}
      onChange={(e) => setDSearch(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }}
    />
  </div>

  {/* Estado (3 cols) */}
  <div className="ap-field">
    <label className="ap-label">Estado</label>
    <select className="ap-select" value={dStatus} onChange={(e) => setDStatus(e.target.value)}>
      {ESTADOS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  </div>

  {/* Curso (3 cols) */}
  <div className="ap-field">
    <label className="ap-label">Curso</label>
    <select
      className="ap-select"
      value={dCourseId}
      onChange={(e) => setDCourseId(e.target.value)}
      disabled={optLoading}
      title={optLoading ? "Cargando cursos..." : ""}
    >
      <option value="">{optLoading ? "Cargando cursos..." : "Selecciona un curso…"}</option>
      {courses.map(c => {
        const min = getMinAprobacionFromCourse(c);
        return (
          <option key={c.id} value={String(c.id)}>
            {c.codigo_curso ? `${c.codigo_curso} — ${c.nombre}` : c.nombre}
            {min !== null ? ` (Min ${min}%)` : ""}
          </option>
        );
      })}
    </select>
  </div>

  {/* Horario (6 cols) - SOLO con curso */}
  <div className="ap-fieldHalf">
    <label className="ap-label">Horario</label>
    <select
      className="ap-select"
      value={dScheduleId}
      onChange={(e) => setDScheduleId(e.target.value)}
      disabled={!hasCourseSelected || optLoading || filteredSchedules.length === 0}
      title={!hasCourseSelected ? "Selecciona un curso para habilitar horarios" : ""}
    >
      {!hasCourseSelected ? (
        <option value="">Selecciona un curso primero…</option>
      ) : (
        <>
          <option value="">
            {optLoading ? "Cargando horarios..." : "Todos los horarios"}
          </option>
          {filteredSchedules.map(h => (
            <option key={h.id} value={String(h.id)}>
              {formatHorarioLabel(h)}
            </option>
          ))}
        </>
      )}
    </select>
  </div>

  {/* Desde (3 cols) - SOLO con curso */}
  <div className="ap-fieldSmall">
    <label className="ap-label">Desde</label>
    <input
      className="ap-input"
      type="date"
      value={dFrom}
      onChange={e => setDFrom(e.target.value)}
      disabled={!hasCourseSelected}
      title={!hasCourseSelected ? "Selecciona un curso primero…" : ""}
    />
  </div>

  {/* Hasta (3 cols) - SOLO con curso */}
  <div className="ap-fieldSmall">
    <label className="ap-label">Hasta</label>
    <input
      className="ap-input"
      type="date"
      value={dTo}
      onChange={e => setDTo(e.target.value)}
      disabled={!hasCourseSelected}
      title={!hasCourseSelected ? "Selecciona un curso primero…" : ""}
    />
  </div>
</div>


          {activeChips.length > 0 && (
            <div className="ap-chips" aria-label="Filtros activos">
              {activeChips.map(ch => (
                <div className="ap-chip" key={ch.k}>
                  <span>{ch.l}:</span> {ch.v}{ch.extra ? ` · ${ch.extra}` : ""}
                  <button onClick={() => removeChip(ch.k)} title="Quitar filtro">✕</button>
                </div>
              ))}
            </div>
          )}

          {error && <div className="ap-error">{error}</div>}

          {stats && !error && (
            <div className="ap-stats">
              {[
                { k: 'pendientes', l: 'Pendientes' },
                { k: 'aprobados', l: 'Aprobados' },
                { k: 'no_aprobados', l: 'No aprob.' },
                { k: 'sospechosos', l: 'Sospechosos' },
                { k: 'cancelados', l: 'Cancelados' },
              ].map(s => (
                <div className="ap-stat" key={s.k}>
                  <div className="ap-statLabel">{s.l}</div>
                  <div className="ap-statValue">{stats?.[s.k] ?? 0}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="ap-tableCard">
        <div className="ap-tableTop">
          <div className="ap-tableTopTitle">Resultados</div>
          <div className="ap-total">Total (backend): {pagination?.total || 0}</div>
        </div>

        {loading ? (
          <LoadingSpinner message="Cargando presentaciones..." />
        ) : list.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "#64748b", fontWeight: 800 }}>
            No hay resultados (solo se muestran los que cumplen el mínimo del curso).
          </div>
        ) : (
          <div className="ap-tableWrap">
            <table className="ap-table">
              <thead>
                <tr>
                  {HEADERS.map(h => (
                    <th key={h.key} className={`ap-th${h.center ? " center" : ""}`}>{h.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map(row => {
                  const nota = normalizeNota(row?.porcentaje_obtenido);
                  const estado = String(row?.proctor_estado || "pendiente").toLowerCase();

                  return (
                    <tr key={row.id} className="ap-tr">
                      <td className="ap-td">
                        <div className="ap-id">#{row.id}</div>
                        <div className="ap-muted">{row.proctor_motivo || "—"}</div>
                      </td>

                      <td className="ap-td">
                        <div style={{ fontWeight: 950, overflowWrap: "anywhere" }}>
                          {row.nombres} {row.apellidos}
                        </div>
                        <div className="ap-muted">{row.email}</div>
                      </td>

                      {/* ✅ Horario */}
                      <td className="ap-td center">
                        {formatRowHorario(row)}
                      </td>

                      <td className="ap-td center">{row.curso_id || "—"}</td>

                      <td className="ap-td center">
                        {row.fecha_inicio ? new Date(row.fecha_inicio).toLocaleString("es-EC") : "—"}
                      </td>

                      <td className="ap-td center">
                        <span className={`ap-pill ${estado}`}>{row.proctor_estado || "pendiente"}</span>
                      </td>

                      <td className="ap-td center">
                        {nota === null ? "—" : `${nota}%`}
                      </td>

                      <td className="ap-td center">{row.fotos ?? "—"}</td>

                      <td className="ap-td center">
                        <button
                          className="ap-btn ap-btnOutline"
                          onClick={() => { setSelected(row); setReviewOpen(true); }}
                        >
                          📷 Revisar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination?.totalPages > 1 && (
        <div className="ap-pagination">
          <div className="ap-pageinfo">
            Página {pagination.page} de {pagination.totalPages}
          </div>
          <div className="ap-pageBtns">
            <button className="ap-btn" disabled={!pagination.hasPrev} onClick={() => setPage(1)}>⏮</button>
            <button className="ap-btn" disabled={!pagination.hasPrev} onClick={() => setPage(p => Math.max(1, p - 1))}>←</button>
            <button className="ap-btn" disabled={!pagination.hasNext} onClick={() => setPage(p => p + 1)}>→</button>
            <button className="ap-btn" disabled={!pagination.hasNext} onClick={() => setPage(pagination.totalPages)}>⏭</button>
          </div>
        </div>
      )}

      {reviewOpen && selected && (
        <ProctorReviewModal
          presentation={selected || null}
          onClose={() => { setReviewOpen(false); setSelected(null); load(); }}
        />
      )}
    </div>
  );
}
