// src/pages/admin/AdminReportes.jsx
"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  FileDown,
  FileBarChart2,
  Filter,
  Users,
  GraduationCap,
  BookOpen,
  UserCog,
  X,
  Printer,
  CalendarClock,
  CircleDollarSign,
  Flame,
  Funnel,
} from "lucide-react";

// ⚠️ Usa el casing real del archivo (en tu repo está como funcionService.js)
import { funcionService } from "../../services/FuncionService";

const Tabs = [
  { key: "curso", label: "Curso", icon: BookOpen },
  { key: "cursos", label: "Varios cursos", icon: FileBarChart2 },
  { key: "estudiante", label: "Estudiante", icon: GraduationCap },
  { key: "docente", label: "Docente", icon: UserCog },
  { key: "examenes", label: "Exámenes", icon: CalendarClock },
  { key: "sistema", label: "Sistema", icon: Users },
];

const initialParams = {
  curso: {
    courseId: "",
    dateFrom: "",
    dateTo: "",
    includeExams: true,
    includeStudentList: true,
    includeCharts: true,
    includeCoins: true,     // 👈 NUEVO
    includeStreaks: true,   // 👈 NUEVO
    includeFunnel: true,    // 👈 NUEVO
    passThreshold: 70,
  },
  cursos: {
    courseIds: [],
    includeCharts: true,
    dateFrom: "",
    dateTo: "",
    aggregate: "seleccionados", // seleccionados | todos
  },
  estudiante: {
    studentId: "",
    courseId: "",
    dateFrom: "",
    dateTo: "",
    includeExams: true,
    includeActivity: true,
    includeCoins: true,     // 👈 NUEVO
    includeStreaks: true,   // 👈 NUEVO
    attemptMode: "best", // best | last | first
  },
  docente: {
    teacherId: "",
    dateFrom: "",
    dateTo: "",
    includeStudentStats: true,
  },
  examenes: {
    courseId: "",     // opcional
    dateFrom: "",
    dateTo: "",
    showCodes: false, // 👈 check “Mostrar códigos”
  },
  sistema: {
    dateFrom: "",
    dateTo: "",
    includeRoleBreakdown: true,
  },
};

export default function AdminReportes() {
  const [tab, setTab] = useState("curso");

  // catálogos
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);

  const [selectedStudentLabel, setSelectedStudentLabel] = useState("");
  const [studentCourses, setStudentCourses] = useState([]);
  const [selectedTeacherLabel, setSelectedTeacherLabel] = useState("");

  // parámetros
  const [params, setParams] = useState(initialParams);

  // ejecución
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  // cargar catálogos básicos
  useEffect(() => {
    const load = async () => {
      try {
        const cs = await funcionService
          .fetchCourses({ page: 1, limit: 200, search: "" })
          .catch(() => []);
        const normCourses = Array.isArray(cs?.items)
          ? cs.items
          : Array.isArray(cs)
          ? cs
          : cs?.courses || [];
        setCourses(
          (normCourses || []).map((c) => ({
            id: c.id ?? c.curso_id ?? c.courseId,
            codigo_curso: c.codigo_curso ?? c.codigo ?? c.code ?? "",
            nombre: c.nombre ?? c.curso_nombre ?? c.title ?? "",
          }))
        );

        const st = await funcionService
          .fetchStudents({ page: 1, limit: 100, includeEnrollments: false })
          .catch(() => ({ items: [] }));
        const normStudents = Array.isArray(st?.items)
          ? st.items
          : Array.isArray(st)
          ? st
          : [];
        setStudents(
          (normStudents || []).map((s) => ({
            id: s.id ?? s.user_id ?? s.estudiante_id,
            nombre:
              s.nombre ||
              (((s.apellidos ?? "") + " " + (s.nombres ?? "")).trim() ||
                s.displayName ||
                "Estudiante"),
            email: s.email || s.correo || "",
          }))
        );

        const tt = await funcionService
          .fetchTeachers({ page: 1, limit: 100, includeAssignments: false })
          .catch(() => ({ items: [] }));
        const normTeachers = Array.isArray(tt?.items)
          ? tt.items
          : Array.isArray(tt)
          ? tt
          : [];
        setTeachers(
          (normTeachers || []).map((t) => ({
            id: t.id ?? t.user_id ?? t.docente_id,
            nombre:
              t.nombre ||
              (((t.apellidos ?? "") + " " + (t.nombres ?? "")).trim() ||
                t.displayName ||
                "Docente"),
            email: t.email || t.correo || "",
          }))
        );
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, []);

  // helpers
  const setP = (scope, key, val) =>
    setParams((p) => ({ ...p, [scope]: { ...(p[scope] || {}), [key]: val } }));
  const toggleP = (scope, key) =>
    setParams((p) => ({
      ...p,
      [scope]: { ...(p[scope] || {}), [key]: !p[scope][key] },
    }));

  const onAddCourseToMulti = (id) => {
    setParams((p) => {
      const cur = new Set(p.cursos.courseIds);
      cur.add(String(id));
      return { ...p, cursos: { ...p.cursos, courseIds: Array.from(cur) } };
    });
  };
  const onRemoveCourseFromMulti = (id) => {
    setParams((p) => {
      const cur = new Set(p.cursos.courseIds);
      cur.delete(String(id));
      return { ...p, cursos: { ...p.cursos, courseIds: Array.from(cur) } };
    });
  };

  // ==== PREVIEW ====
  const handlePreview = async () => {
    setError("");
    setPreview(null);
    setLoading(true);
    try {
      // ---------- CURSO ----------
      if (tab === "curso") {
        const id = Number(params.curso.courseId);
        if (!id) throw new Error("Selecciona un curso.");

        const rows = await funcionService.getCoursesSummary([id]);
        const row = Array.isArray(rows)
          ? rows.find((r) => Number(r.curso_id) === id)
          : null;
        if (!row) throw new Error("No se encontraron métricas para el curso.");

        let studentsList = [];
        if (params.curso.includeStudentList) {
          studentsList = await funcionService.getCourseStudentsReport(id);
        }

        const kpis = {
          inscritos_total: row.inscritos_total ?? 0,
          curso_aprobados: row.curso_aprobados ?? 0,
          curso_reprobados: row.curso_reprobados ?? 0,
          progreso_promedio_pct: row.progreso_promedio_pct ?? 0,
          exam_registrados: row.exam_registrados ?? 0,
          exam_completados: row.exam_completados ?? 0,
          exam_aprobados: row.exam_aprobados ?? 0,
          exam_promedio_pct: row.exam_promedio_pct ?? 0,
        };

        // NUEVO: Coins, Rachas, Funnel
        let coinsSummary = null;
        let coinsRanking = [];
        if (params.curso.includeCoins) {
          const data = await funcionService.getCoinsByCourse(id).catch(() => null);
          if (data) {
            const resumen = data?.resumen || {};
            coinsSummary = {
              total_estudiantes: Number(resumen.total_estudiantes ?? 0),
              saldo_total: Number(resumen.saldo_total ?? 0),
              saldo_promedio: Number(resumen.saldo_promedio ?? 0),
            };
            coinsRanking = Array.isArray(data?.ranking) ? data.ranking : [];
          }
        }

        let streaks = [];
        if (params.curso.includeStreaks) {
          const r = await funcionService.getStreaksByCourse(id).catch(() => []);
          streaks = Array.isArray(r) ? r : [];
        }

        let funnel = [];
        if (params.curso.includeFunnel) {
          const fr = await funcionService.getFunnelsCourses({
            curso_id: id,
          }).catch(() => []);
          funnel = Array.isArray(fr) ? fr : [];
        }

        setPreview({
          kpis,
          students: Array.isArray(studentsList)
            ? normalizeStudents(studentsList)
            : [],
          coinsSummary,
          coinsRanking,
          streaks,
          funnel,
        });
      }

      // ---------- VARIOS CURSOS ----------
      if (tab === "cursos") {
        const ids =
          params.cursos.aggregate === "todos"
            ? []
            : (params.cursos.courseIds || []).map((x) => Number(x)).filter(Boolean);
        const rows = await funcionService.getCoursesSummary(
          ids.length ? ids : undefined
        );
        setPreview({ by_child: Array.isArray(rows) ? rows : [] });
      }

      // ---------- ESTUDIANTE ----------
      if (tab === "estudiante") {
        const usuarioId = Number(params.estudiante.studentId);
        if (!usuarioId) throw new Error("Selecciona un estudiante.");

        const data = await funcionService.getStudentReport(usuarioId);
        // Coins y racha (opcional)
        let coins = null;
        let movs = [];
        if (params.estudiante.includeCoins) {
          const d = await funcionService.getCoinsByStudent(usuarioId).catch(() => null);
          if (d) {
            coins = {
              saldo: Number(d?.saldo ?? 0),
              total_obtenidas: Number(d?.total_obtenidas ?? 0),
              total_gastadas: Number(d?.total_gastadas ?? 0),
            };
            movs = Array.isArray(d?.movimientos) ? d.movimientos : [];
          }
        }

        let streak = null;
        if (params.estudiante.includeStreaks) {
          const r = await funcionService.getStreaksByStudent(usuarioId).catch(() => null);
          if (r) {
            streak = {
              racha_actual_dias: Number(r.racha_actual_dias ?? 0),
              mejor_racha_dias: Number(r.mejor_racha_dias ?? 0),
            };
          }
        }

        setPreview({
          by_child: Array.isArray(data) ? data : [],
          coinsStudent: coins,
          coinsMovs: movs,
          streakStudent: streak,
        });
      }

      // ---------- DOCENTE ----------
      if (tab === "docente") {
        const usuarioId = Number(params.docente.teacherId);
        if (!usuarioId) throw new Error("Selecciona un docente.");
        const data = await funcionService.getTeacherReport(usuarioId);
        setPreview({ by_child: Array.isArray(data) ? data : [] });
      }

      // ---------- EXÁMENES (unificado) ----------
      if (tab === "examenes") {
        const { courseId, dateFrom, dateTo, showCodes } = params.examenes;
        const q = {
          curso_id: courseId || "",
          from: dateFrom || "",
          to: dateTo || "",
        };
        const rows = showCodes
          ? await funcionService.getExamCodes(q)
          : await funcionService.getExamSchedulesReport(q);
        setPreview({ by_child: Array.isArray(rows) ? rows : [] });
      }

      // ---------- SISTEMA ----------
      if (tab === "sistema") {
        const ov = await funcionService.getOverview();
        const resumen = {
          cursos_activos: Number(ov?.cursos?.cursos_activos ?? 0),
          cursos_totales: Number(ov?.cursos?.cursos_totales ?? 0),
          exam_registrados: Number(ov?.examenes?.exam_registrados ?? 0),
          exam_completados: Number(ov?.examenes?.exam_completados ?? 0),
          exam_aprobados: Number(ov?.examenes?.exam_aprobados ?? 0),
        };
        const por_rol = (ov?.roles || []).map((r) => ({
          rol: r.rol,
          cantidad: Number(r.usuarios || r.cantidad || 0),
        }));
        setPreview({ resumen, por_rol });
      }
    } catch (e) {
      setError(e?.message || "No se pudo generar la vista previa.");
    } finally {
      setLoading(false);
    }
  };

  // ==== Exportación CSV local ====
  const handleExportCSV = () => {
    try {
      if (!preview) {
        setError("No hay datos para exportar.");
        return;
      }
      const { csv, filename } = buildCSVFromPreview(preview, tab);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e?.message || "No se pudo exportar CSV.");
    }
  };

  const CourseSelect = ({ value, onChange }) => (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Seleccione un curso…</option>
      {courses.map((c) => (
        <option key={c.id} value={c.id}>
          {c.codigo_curso ? `[${c.codigo_curso}] ` : ""}
          {c.nombre}
        </option>
      ))}
    </select>
  );

  function handlePrintPDF() {
    try {
      if (!preview) throw new Error("No hay datos para imprimir.");
      const html = buildPrintHtml({
        title: "Reporte - " + (fmtKey(tab) || "Reporte"),
        tab,
        preview,
        params,
        selectedStudentLabel,
        selectedTeacherLabel,
      });
      printWithIframe(html);
    } catch (e) {
      setError(e?.message || "No se pudo generar el PDF.");
    }
  }

  // ------- impresión (igual que tenías + secciones extra) -------
  function printWithIframe(html) {
    try {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "1px";
      iframe.style.height = "1px";
      iframe.style.border = "0";
      iframe.style.opacity = "0";
      document.body.appendChild(iframe);

      const cleanup = () => {
        try {
          const w = iframe.contentWindow;
          if (w) w.removeEventListener("afterprint", cleanup);
        } catch {}
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 100);
      };

      iframe.onload = () => {
        const w = iframe.contentWindow;
        if (!w) return cleanup();
        const doPrint = () => {
          try {
            w.focus();
            w.print();
          } catch {}
          setTimeout(cleanup, 3000);
        };
        try {
          w.addEventListener("afterprint", cleanup);
        } catch {}
        if ("requestAnimationFrame" in w) {
          w.requestAnimationFrame(() => setTimeout(doPrint, 50));
        } else {
          setTimeout(doPrint, 100);
        }
      };

      if ("srcdoc" in iframe) {
        iframe.srcdoc = html;
      } else {
        const doc = iframe.contentWindow?.document || iframe.contentDocument;
        if (doc) {
          doc.open();
          doc.write(html);
          doc.close();
        } else {
          iframe.src = "data:text/html;charset=utf-8," + encodeURIComponent(html);
        }
      }
    } catch (err) {
      setError("No se pudo preparar la impresión.");
    }
  }

  function buildPrintHtml(ctx) {
    const { title, tab, preview, params, selectedStudentLabel, selectedTeacherLabel } = ctx;
    const today = new Date().toLocaleString();

    const section = [];
    section.push(`
      <header class="header">
        <div class="brand">
          <div class="brand-title">Autoaprendizaje</div>
          <div class="brand-sub">Reporte ${escapeHtml(fmtKey(tab))}</div>
        </div>
        <div class="meta">
          <div><strong>Fecha:</strong> ${escapeHtml(today)}</div>
          ${selectedStudentLabel ? `<div><strong>Estudiante:</strong> ${escapeHtml(selectedStudentLabel)}</div>` : ""}
          ${selectedTeacherLabel ? `<div><strong>Docente:</strong> ${escapeHtml(selectedTeacherLabel)}</div>` : ""}
          ${printFiltersSummary(tab, params)}
        </div>
      </header>
      <hr class="sep" />
    `);

    if (preview.kpis) {
      section.push(`<h3 class="h3">Indicadores</h3>`);
      section.push(renderKpis(preview.kpis));
    }
    if (preview.resumen) {
      section.push(`<h3 class="h3">Resumen</h3>`);
      section.push(renderKpis(preview.resumen));
    }
    if (Array.isArray(preview.por_rol) && preview.por_rol.length) {
      section.push(`<h3 class="h3">Usuarios por rol</h3>`);
      section.push(renderTable(preview.por_rol, "rol"));
    }

    // NUEVO: Coins/Streaks/Funnel
    if (preview.coinsSummary) {
      section.push(`<h3 class="h3">UTMCoins (Curso)</h3>`);
      section.push(renderKpis(preview.coinsSummary));
    }
    if (Array.isArray(preview.coinsRanking) && preview.coinsRanking.length) {
      section.push(`<h3 class="h3">Ranking UTMCoins</h3>`);
      section.push(renderTable(preview.coinsRanking));
    }
    if (preview.coinsStudent) {
      section.push(`<h3 class="h3">UTMCoins (Estudiante)</h3>`);
      section.push(renderKpis(preview.coinsStudent));
    }
    if (Array.isArray(preview.coinsMovs) && preview.coinsMovs.length) {
      section.push(`<h3 class="h3">Movimientos UTMCoins</h3>`);
      section.push(renderTable(preview.coinsMovs));
    }
    if (Array.isArray(preview.streaks) && preview.streaks.length) {
      section.push(`<h3 class="h3">Rachas (Curso)</h3>`);
      section.push(renderTable(preview.streaks));
    }
    if (preview.streakStudent) {
      section.push(`<h3 class="h3">Racha (Estudiante)</h3>`);
      section.push(renderKpis(preview.streakStudent));
    }
    if (Array.isArray(preview.funnel) && preview.funnel.length) {
      section.push(`<h3 class="h3">Funnel del curso</h3>`);
      section.push(renderTable(preview.funnel));
    }

    if (Array.isArray(preview.by_child) && preview.by_child.length) {
      section.push(`<h3 class="h3 page-break-avoid">Detalle</h3>`);
      section.push(renderTable(preview.by_child));
    }
    if (Array.isArray(preview.students) && preview.students.length) {
      section.push(`<h3 class="h3 page-break-before">Estudiantes</h3>`);
      section.push(renderTable(preview.students));
    }
    if (
      !preview.kpis &&
      !preview.resumen &&
      !preview.by_child &&
      !preview.students &&
      !preview.por_rol &&
      !preview.coinsSummary &&
      !preview.coinsRanking &&
      !preview.coinsStudent &&
      !preview.coinsMovs &&
      !preview.streaks &&
      !preview.streakStudent &&
      !preview.funnel
    ) {
      section.push(`<pre class="json">${escapeHtml(JSON.stringify(preview, null, 2))}</pre>`);
    }

    const css = printCss();
    return `
    <!doctype html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)}</title>
      <style>${css}</style>
    </head>
    <body>
      ${section.join("\n")}
    </body>
    </html>`;
  }

  function printFiltersSummary(tab, params) {
    try {
      const p = params?.[tab] || {};
      const bits = [];
      if (p.dateFrom) bits.push(`Desde: ${p.dateFrom}`);
      if (p.dateTo) bits.push(`Hasta: ${p.dateTo}`);

      if (tab === "curso" && p.courseId) bits.push(`Curso ID: ${p.courseId}`);
      if (tab === "cursos" && Array.isArray(p.courseIds) && p.courseIds.length)
        bits.push(`Cursos: ${p.courseIds.join(", ")}`);
      if (tab === "estudiante") {
        if (p.studentId) bits.push(`Estudiante ID: ${p.studentId}`);
        if (p.courseId) bits.push(`Curso ID: ${p.courseId}`);
        if (p.attemptMode) bits.push(`Intento: ${p.attemptMode}`);
      }
      if (tab === "docente" && p.teacherId) bits.push(`Docente ID: ${p.teacherId}`);
      if (tab === "examenes") {
        if (p.courseId) bits.push(`Curso ID: ${p.courseId}`);
        bits.push(`Mostrar códigos: ${p.showCodes ? "Sí" : "No"}`);
      }
      return bits.length ? `<div><strong>Filtros:</strong> ${escapeHtml(bits.join(" — "))}</div>` : "";
    } catch {
      return "";
    }
  }

  function renderKpis(obj) {
    const entries = Object.entries(obj || {});
    if (!entries.length) return "";
    return `
      <div class="kpi-grid">
        ${entries
          .map(
            ([k, v]) => `
          <div class="kpi">
            <div class="kpi-val">${escapeHtml(formatVal(v))}</div>
            <div class="kpi-key">${escapeHtml(fmtKey(k))}</div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderTable(rows, preferFirstKey) {
    if (!Array.isArray(rows) || !rows.length) return "";
    const headers = Object.keys(rows[0]);
    if (preferFirstKey && headers.includes(preferFirstKey)) {
      headers.splice(headers.indexOf(preferFirstKey), 1);
      headers.unshift(preferFirstKey);
    }
    return `
      <table class="t">
        <thead>
          <tr>${headers.map((h) => `<th>${escapeHtml(fmtKey(h))}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>${headers.map((h) => `<td>${escapeHtml(formatVal(r[h]))}</td>`).join("")}</tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  function escapeHtml(x) {
    if (x == null) return "";
    return String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function printCss() {
    return `
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji";
      color: #111827; font-size: 11pt; line-height: 1.35; }
    .header { display: grid; grid-template-columns: 1fr 1fr; gap: 8pt; align-items: start; margin-bottom: 8pt; }
    .brand-title { font-weight: 800; font-size: 14pt; color:#065f46; }
    .brand-sub { font-weight: 700; font-size: 11pt; color:#374151; }
    .meta { text-align: right; font-size: 10pt; color:#374151; }
    .sep { border: none; height: 1px; background: #e5e7eb; margin: 6pt 0 12pt; }
    .h3 { font-size: 12pt; margin: 10pt 0 6pt; color:#111827; page-break-after: avoid; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8pt; margin-bottom: 8pt; }
    .kpi { border: 1px solid #e5e7eb; border-radius: 8pt; padding: 8pt; break-inside: avoid; }
    .kpi-val { font-size: 16pt; font-weight: 900; }
    .kpi-key { font-size: 8.5pt; color:#6b7280; font-weight: 700; text-transform: uppercase; letter-spacing: .02em; }
    table.t { width: 100%; border-collapse: collapse; margin: 8pt 0; font-size: 10pt; }
    .t thead { display: table-header-group; }
    .t th, .t td { border: 1px solid #e5e7eb; padding: 6pt 6pt; vertical-align: top; }
    .t th { background: #f8fafc; text-align:left; color:#374151; font-weight:700; }
    tr { page-break-inside: avoid; }
    .json { background: #0b1020; color:#e5e7eb; border-radius: 8pt; padding: 8pt; font-size: 9pt; }
    .page-break-before { page-break-before: always; }
    .page-break-avoid { break-inside: avoid; }
    `;
  }

  // Buscador genérico
  function AsyncSearchSelect({ placeholder = "Buscar...", onSearch, onSelect, selectedLabel }) {
    const [q, setQ] = useState("");
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);

    useEffect(() => {
      if (!q || q.trim().length < 2) { setResults([]); return; }
      let alive = true;
      setLoading(true);
      const t = setTimeout(async () => {
        try {
          const rows = await onSearch(q.trim());
          if (alive) { setResults(rows || []); setOpen(true); }
        } finally { if (alive) setLoading(false); }
      }, 300);
      return () => { alive = false; clearTimeout(t); };
    }, [q, onSearch]);

    return (
      <div className="searchbox">
        <input
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          onFocus={() => setOpen(results.length > 0)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {selectedLabel && !q && <div className="hint">Seleccionado: {selectedLabel}</div>}
        {loading && <div className="hint">Buscando…</div>}
        {open && results.length > 0 && (
          <ul className="dropdown">
            {results.map((r) => (
              <li key={r.id} onMouseDown={() => { onSelect(r); setQ(""); setOpen(false); }}>
                <div className="row1">{r.label}</div>
                {r.email ? <div className="row2">{r.email}</div> : null}
              </li>
            ))}
          </ul>
        )}
        {!loading && q && results.length === 0 && <div className="hint">Sin resultados</div>}
        <style>{`
          .searchbox { position: relative; }
          .dropdown {
            position: absolute; z-index: 20; left: 0; right: 0; top: 40px;
            background: #fff; border:1px solid #e5e7eb; border-radius:10px; padding:6px 0;
            max-height: 280px; overflow:auto; box-shadow: 0 8px 30px rgba(0,0,0,.08);
          }
          .dropdown li { padding: 8px 10px; cursor: pointer; }
          .dropdown li:hover { background: #f3f4f6; }
          .row1 { font-weight: 700; color:#111827; }
          .row2 { font-size: 12px; color:#6b7280; }
          .hint { margin-top: 6px; font-size: 12px; color:#6b7280; }
        `}</style>
      </div>
    );
  }

  const MultiCoursePicker = () => (
    <>
      <div className="picker-row">
        <select className="input" onChange={(e) => e.target.value && onAddCourseToMulti(e.target.value)}>
          <option value="">Añadir curso…</option>
          {courses
            .filter((c) => !params.cursos.courseIds.includes(String(c.id)))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.codigo_curso ? `[${c.codigo_curso}] ` : ""}
                {c.nombre}
              </option>
            ))}
        </select>
      </div>
      {!!params.cursos.courseIds.length && (
        <div className="chips">
          {params.cursos.courseIds.map((id) => {
            const c = courses.find((x) => String(x.id) === String(id));
            const label = c
              ? c.codigo_curso
                ? `[${c.codigo_curso}] ${c.nombre}`
                : c.nombre
              : `Curso ${id}`;
            return (
              <span key={id} className="chip">
                {label}
                <button className="chip-x" onClick={() => onRemoveCourseFromMulti(id)}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <div className="reportes-page">
      <header className="rp-header">
        <div className="rp-titles">
          <h1>Reportes</h1>
          <p className="muted">Genera reportes por curso, varios cursos, estudiante, docente, exámenes o a nivel de sistema.</p>
        </div>
      </header>

      <div className="rp-card">
        {/* Tabs */}
        <div className="rp-tabs">
          {Tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`rp-tab ${tab === key ? "active" : ""}`}
              onClick={() => { setTab(key); setPreview(null); setError(""); }}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="rp-body">
          {/* Panel de filtros */}
          <aside className="rp-filters">
            <div className="rp-filters-title">
              <Filter className="w-4 h-4" /> Filtros
            </div>

            {tab === "curso" && (
              <div className="rp-form">
                <label className="label">Curso</label>
                <CourseSelect value={params.curso.courseId} onChange={(v) => setP("curso", "courseId", v)} />

                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.curso.dateFrom}
                      onChange={(e) => setP("curso", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.curso.dateTo}
                      onChange={(e) => setP("curso", "dateTo", e.target.value)} />
                  </div>
                </div>

                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeExams}
                      onChange={() => toggleP("curso", "includeExams")} /> Incluir estadísticas de examen
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeStudentList}
                      onChange={() => toggleP("curso", "includeStudentList")} /> Listado de estudiantes
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeCharts}
                      onChange={() => toggleP("curso", "includeCharts")} /> Incluir gráficos
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeCoins}
                      onChange={() => toggleP("curso", "includeCoins")} /> <CircleDollarSign className="inline w-4 h-4" /> UTMCoins (curso)
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeStreaks}
                      onChange={() => toggleP("curso", "includeStreaks")} /> <Flame className="inline w-4 h-4" /> Rachas (curso)
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.curso.includeFunnel}
                      onChange={() => toggleP("curso", "includeFunnel")} /> <Funnel className="inline w-4 h-4" /> Funnel del curso
                  </label>
                </div>

                <label className="label">Umbral de aprobación (exámenes)</label>
                <input type="number" min="0" max="100" className="input"
                  value={params.curso.passThreshold}
                  onChange={(e) => setP("curso", "passThreshold", e.target.value)} />
              </div>
            )}

            {tab === "cursos" && (
              <div className="rp-form">
                <label className="label">Agregar cursos</label>
                <MultiCoursePicker />
                <label className="label">Ámbito</label>
                <select className="input" value={params.cursos.aggregate}
                  onChange={(e) => setP("cursos", "aggregate", e.target.value)}>
                  <option value="seleccionados">Solo seleccionados</option>
                  <option value="todos">Todos los cursos del sistema</option>
                </select>

                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.cursos.dateFrom}
                      onChange={(e) => setP("cursos", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.cursos.dateTo}
                      onChange={(e) => setP("cursos", "dateTo", e.target.value)} />
                  </div>
                </div>

                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.cursos.includeCharts}
                      onChange={() => toggleP("cursos", "includeCharts")} /> Incluir gráficos
                  </label>
                </div>
              </div>
            )}

            {tab === "estudiante" && (
              <div className="rp-form">
                <label className="label">Estudiante</label>
                <AsyncSearchSelect
                  placeholder="Buscar estudiante por nombre o correo…"
                  onSearch={(text) => funcionService.searchStudents(text)}
                  onSelect={async (stu) => {
                    setP("estudiante", "studentId", stu.id);
                    setP("estudiante", "courseId", "");
                    const cs = await funcionService.getStudentEnrolledCourses(stu.id).catch(() => []);
                    setStudentCourses(cs);
                    setSelectedStudentLabel(stu.label + (stu.email ? ` — ${stu.email}` : ""));
                  }}
                  selectedLabel={selectedStudentLabel}
                />

                {params.estudiante.studentId && (
                  <>
                    <label className="label">Curso (opcional)</label>
                    <select className="input" value={params.estudiante.courseId}
                      onChange={(e) => setP("estudiante", "courseId", e.target.value)}>
                      <option value="">Todos los cursos del estudiante</option>
                      {studentCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo_curso ? `[${c.codigo_curso}] ` : ""}
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.estudiante.dateFrom}
                      onChange={(e) => setP("estudiante", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.estudiante.dateTo}
                      onChange={(e) => setP("estudiante", "dateTo", e.target.value)} />
                  </div>
                </div>

                <div className="grid-2">
                  <div>
                    <label className="label">Intento</label>
                    <select className="input" value={params.estudiante.attemptMode}
                      onChange={(e) => setP("estudiante", "attemptMode", e.target.value)}>
                      <option value="best">Mejor</option>
                      <option value="last">Último</option>
                      <option value="first">Primero</option>
                    </select>
                  </div>
                  <div />
                </div>

                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.estudiante.includeExams}
                      onChange={() => toggleP("estudiante", "includeExams")} /> Incluir resultados de exámenes
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.estudiante.includeActivity}
                      onChange={() => toggleP("estudiante", "includeActivity")} /> Incluir bitácora de actividad
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.estudiante.includeCoins}
                      onChange={() => toggleP("estudiante", "includeCoins")} /> <CircleDollarSign className="inline w-4 h-4" /> UTMCoins (estudiante)
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={params.estudiante.includeStreaks}
                      onChange={() => toggleP("estudiante", "includeStreaks")} /> <Flame className="inline w-4 h-4" /> Racha (estudiante)
                  </label>
                </div>
              </div>
            )}

            {tab === "docente" && (
              <div className="rp-form">
                <label className="label">Docente</label>
                <AsyncSearchSelect
                  placeholder="Buscar docente por nombre o correo…"
                  onSearch={(text) => funcionService.searchTeachers(text)}
                  onSelect={(t) => {
                    setP("docente", "teacherId", t.id);
                    setSelectedTeacherLabel(t.label + (t.email ? ` — ${t.email}` : ""));
                  }}
                  selectedLabel={selectedTeacherLabel}
                />

                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.docente.dateFrom}
                      onChange={(e) => setP("docente", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.docente.dateTo}
                      onChange={(e) => setP("docente", "dateTo", e.target.value)} />
                  </div>
                </div>

                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.docente.includeStudentStats}
                      onChange={() => toggleP("docente", "includeStudentStats")} /> Incluir estadísticas por estudiante
                  </label>
                </div>
              </div>
            )}

            {tab === "examenes" && (
              <div className="rp-form">
                <label className="label">Curso (opcional)</label>
                <CourseSelect
                  value={params.examenes.courseId}
                  onChange={(v) => setP("examenes", "courseId", v)}
                />
                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.examenes.dateFrom}
                      onChange={(e) => setP("examenes", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.examenes.dateTo}
                      onChange={(e) => setP("examenes", "dateTo", e.target.value)} />
                  </div>
                </div>
                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.examenes.showCodes}
                      onChange={() => toggleP("examenes", "showCodes")} /> Mostrar códigos
                  </label>
                </div>
              </div>
            )}

            {tab === "sistema" && (
              <div className="rp-form">
                <div className="grid-2">
                  <div>
                    <label className="label">Desde</label>
                    <input type="date" className="input" value={params.sistema.dateFrom}
                      onChange={(e) => setP("sistema", "dateFrom", e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Hasta</label>
                    <input type="date" className="input" value={params.sistema.dateTo}
                      onChange={(e) => setP("sistema", "dateTo", e.target.value)} />
                  </div>
                </div>
                <div className="checks">
                  <label className="check">
                    <input type="checkbox" checked={params.sistema.includeRoleBreakdown}
                      onChange={() => toggleP("sistema", "includeRoleBreakdown")} /> Desglose por rol
                  </label>
                </div>
              </div>
            )}

            <div className="rp-actions">
              <button className="btn preview" onClick={handlePreview} disabled={loading}>
                <Eye className="w-4 h-4" /> Vista previa
              </button>
              <button className="btn export" onClick={handleExportCSV} disabled={loading || !preview}>
                <FileDown className="w-4 h-4" /> Exportar CSV
              </button>
              <button className="btn print" onClick={handlePrintPDF} disabled={loading || !preview}>
                <Printer className="w-4 h-4" /> Imprimir / PDF
              </button>
            </div>

            {error && <div className="error-box">⚠️ {error}</div>}
          </aside>

          {/* Panel de vista previa */}
          <section className="rp-preview">
            {!preview && !loading && (
              <div className="empty-preview">
                <FileBarChart2 className="big-icon" />
                <h3>Genera una vista previa</h3>
                <p className="muted">Configura los filtros y presiona “Vista previa”.</p>
              </div>
            )}

            {loading && (
              <div className="loading">
                <div className="spinner" />
                <div>Generando reporte…</div>
              </div>
            )}

            {!!preview && !loading && (
              <div className="preview-content">
                {"kpis" in preview && (
                  <div className="kpi-grid">
                    {Object.entries(preview.kpis || {}).map(([k, v]) => (
                      <div key={k} className="kpi-card">
                        <div className="kpi-value">{formatVal(v)}</div>
                        <div className="kpi-label">{fmtKey(k)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {"resumen" in preview && (
                  <div className="kpi-grid">
                    {Object.entries(preview.resumen || {}).map(([k, v]) => (
                      <div key={k} className="kpi-card">
                        <div className="kpi-value">{formatVal(v)}</div>
                        <div className="kpi-label">{fmtKey(k)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {"por_rol" in preview &&
                  Array.isArray(preview.por_rol) &&
                  preview.por_rol.length > 0 && (
                    <>
                      <h4 className="section-title">Usuarios por rol</h4>
                      <table className="table">
                        <thead>
                          <tr><th>Rol</th><th>Cantidad</th></tr>
                        </thead>
                        <tbody>
                          {preview.por_rol.map((r, i) => (
                            <tr key={i}><td>{r.rol}</td><td>{r.cantidad}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}

                {/* NUEVO: Coins/Streaks/Funnel */}
                {preview.coinsSummary && (
                  <>
                    <h4 className="section-title"><CircleDollarSign className="inline w-4 h-4" /> UTMCoins (Curso)</h4>
                    <div className="kpi-grid">
                      {Object.entries(preview.coinsSummary || {}).map(([k, v]) => (
                        <div key={k} className="kpi-card">
                          <div className="kpi-value">{formatVal(v)}</div>
                          <div className="kpi-label">{fmtKey(k)}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {Array.isArray(preview.coinsRanking) && preview.coinsRanking.length > 0 && (
                  <>
                    <h4 className="section-title">Ranking UTMCoins</h4>
                    <table className="table">
                      <thead>
                        <tr>{Object.keys(preview.coinsRanking[0]).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {preview.coinsRanking.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(preview.coinsRanking[0]).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {preview.coinsStudent && (
                  <>
                    <h4 className="section-title"><CircleDollarSign className="inline w-4 h-4" /> UTMCoins (Estudiante)</h4>
                    <div className="kpi-grid">
                      {Object.entries(preview.coinsStudent || {}).map(([k, v]) => (
                        <div key={k} className="kpi-card">
                          <div className="kpi-value">{formatVal(v)}</div>
                          <div className="kpi-label">{fmtKey(k)}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {Array.isArray(preview.coinsMovs) && preview.coinsMovs.length > 0 && (
                  <>
                    <h4 className="section-title">Movimientos UTMCoins</h4>
                    <table className="table">
                      <thead>
                        <tr>{Object.keys(preview.coinsMovs[0]).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {preview.coinsMovs.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(preview.coinsMovs[0]).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {Array.isArray(preview.streaks) && preview.streaks.length > 0 && (
                  <>
                    <h4 className="section-title"><Flame className="inline w-4 h-4" /> Rachas (Curso)</h4>
                    <table className="table">
                      <thead>
                        <tr>{Object.keys(preview.streaks[0]).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {preview.streaks.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(preview.streaks[0]).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {preview.streakStudent && (
                  <>
                    <h4 className="section-title"><Flame className="inline w-4 h-4" /> Racha (Estudiante)</h4>
                    <div className="kpi-grid">
                      {Object.entries(preview.streakStudent || {}).map(([k, v]) => (
                        <div key={k} className="kpi-card">
                          <div className="kpi-value">{formatVal(v)}</div>
                          <div className="kpi-label">{fmtKey(k)}</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {Array.isArray(preview.funnel) && preview.funnel.length > 0 && (
                  <>
                    <h4 className="section-title"><Funnel className="inline w-4 h-4" /> Funnel del curso</h4>
                    <table className="table">
                      <thead>
                        <tr>{Object.keys(preview.funnel[0]).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {preview.funnel.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(preview.funnel[0]).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {"by_child" in preview &&
                  Array.isArray(preview.by_child) &&
                  preview.by_child.length > 0 && (
                    <>
                      <h4 className="section-title">Detalle</h4>
                      <table className="table">
                        <thead>
                          <tr>{Object.keys(preview.by_child[0]).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                        </thead>
                        <tbody>
                          {preview.by_child.map((row, idx) => (
                            <tr key={idx}>
                              {Object.keys(preview.by_child[0]).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}

                {"students" in preview && Array.isArray(preview.students) && preview.students.length > 0 && (
                  <>
                    <h4 className="section-title">Estudiantes</h4>
                    <table className="table">
                      <thead>
                        <tr>{Object.keys(preview.students[0] || { estudiante: "", email: "" }).map((h) => <th key={h}>{fmtKey(h)}</th>)}</tr>
                      </thead>
                      <tbody>
                        {preview.students.map((row, idx) => (
                          <tr key={idx}>
                            {Object.keys(preview.students[0] || {}).map((h) => <td key={h}>{formatVal(row[h])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {!preview.kpis &&
                  !preview.by_child &&
                  !preview.students &&
                  !preview.resumen &&
                  !preview.por_rol &&
                  !preview.coinsSummary &&
                  !preview.coinsRanking &&
                  !preview.coinsStudent &&
                  !preview.coinsMovs &&
                  !preview.streaks &&
                  !preview.streakStudent &&
                  !preview.funnel && (
                    <>
                      <h4 className="section-title">Vista previa (JSON)</h4>
                      <pre className="json-box">{JSON.stringify(preview, null, 2)}</pre>
                    </>
                  )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* estilos mínimos inline */}
      <style>{`
        .reportes-page { padding: 20px; max-width: 1400px; margin: 0 auto; }
        .rp-header { margin-bottom: 16px; }
        .rp-titles h1 { margin: 0; font-size: 1.8rem; color: #2E7D32; }
        .muted { color: #6b7280; }
        .rp-card { background: #fff; border-radius: 16px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); overflow: hidden; }
        .rp-tabs { display: flex; gap: 4px; padding: 8px; background: #f8fafc; border-bottom: 1px solid #eef2f7; }
        .rp-tab { display:flex; align-items:center; gap:8px; padding:8px 12px; border-radius: 10px; border:1px solid transparent; background: transparent; cursor:pointer; font-weight:600; color:#374151; }
        .rp-tab.active { background:#ecfdf5; border-color:#bbf7d0; color:#065f46; }
        .rp-body { display:grid; grid-template-columns: 340px 1fr; min-height: 520px; }
        .rp-filters { padding: 16px; border-right:1px solid #eef2f7; background:#fbfbfc; }
        .rp-filters-title { display:flex; align-items:center; gap:8px; font-weight:700; color:#111827; margin-bottom: 8px; }
        .rp-form { display: grid; gap: 10px; }
        .label { font-size: 13px; font-weight: 700; color: #374151; }
        .input { width: 100%; border:1px solid #e5e7eb; border-radius:8px; padding:8px; background:#fff; }
        .grid-2 { display:grid; grid-template-columns: 1fr 1fr; gap:10px; }
        .checks { display:grid; gap:6px; margin-top:4px; }
        .check { display:flex; align-items:center; gap:8px; font-size: 14px; color:#374151; }
        .rp-actions { display:flex; gap:8px; margin-top: 12px; }
        .btn { display:inline-flex; align-items:center; gap:8px; border:none; border-radius:10px; padding:10px 14px; font-weight:700; cursor:pointer; }
        .btn.preview { background: linear-gradient(135deg,#1976D2,#1565C0); color: white; }
        .btn.export { background: linear-gradient(135deg,#2E7D32,#1B5E20); color: white; }
        .btn.print { background: linear-gradient(135deg,#6B7280,#374151); color: white; }
        .error-box { margin-top:12px; background:#fff1f2; color:#b91c1c; border:1px solid #fecdd3; padding:8px 10px; border-radius:8px; }
        .rp-preview { padding: 16px; }
        .empty-preview { text-align:center; padding: 60px 16px; color:#6b7280; }
        .big-icon { width: 44px; height: 44px; margin-bottom: 8px; }
        .loading { display:flex; flex-direction:column; align-items:center; justify-content:center; height: 200px; gap:10px; color:#374151; }
        .spinner { width: 28px; height: 28px; border: 3px solid #e5e7eb; border-top-color:#1976D2; border-radius:50%; animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .kpi-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap:10px; margin-bottom: 12px; }
        .kpi-card { background:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; padding:12px; }
        .kpi-value { font-size: 22px; font-weight: 800; color:#111827; }
        .kpi-label { font-size: 12px; color:#6b7280; font-weight: 700; text-transform: uppercase; letter-spacing:.02em; }
        .section-title { margin: 6px 0; font-size: 14px; color:#111827; }
        .table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .table th, .table td { border:1px solid #e5e7eb; padding:8px; }
        .table th { background:#f8fafc; text-align:left; color:#374151; font-weight:700; }
        .json-box { background:#0b1020; color:#e5e7eb; border-radius:12px; padding:12px; overflow:auto; }
        .chips { display:flex; flex-wrap:wrap; gap:6px; }
        .chip { background:#eef2ff; color:#3730a3; border:1px solid #c7d2fe; border-radius:999px; padding:4px 10px; display:inline-flex; align-items:center; gap:8px; }
        .chip-x { background:transparent; border:none; cursor:pointer; color:#6b7280; display:flex; }
        @media (max-width: 980px) {
          .rp-body { grid-template-columns: 1fr; }
          .rp-filters { border-right:none; border-bottom:1px solid #eef2f7; }
        }
      `}</style>
    </div>
  );
}

// ==== utilidades / csv ====
function fmtKey(k) {
  return String(k).replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}
function formatVal(v) {
  if (v == null) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? v : Number(v).toFixed(2);
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.length ? `${v.length} ítems` : "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}
function normalizeStudents(list) {
  return list.map((s) => ({
    usuario_id: s.usuario_id ?? s.user_id ?? s.id,
    estudiante: [s.apellidos, s.nombres].filter(Boolean).join(" ") || s.nombre || "—",
    email: s.email || "—",
    estado_curso: s.estado_curso ?? "—",
    progreso_pct: s.progreso_pct ?? 0,
    examen_estado: s.examen_estado ?? "—",
    examen_pct: s.examen_pct ?? null,
    examen_aprobado: typeof s.examen_aprobado === "boolean" ? s.examen_aprobado : null,
  }));
}

function buildCSVFromPreview(preview, tab) {
  let rows = [];
  let headers = [];
  let filename = `reporte_${tab}.csv`;

  if (Array.isArray(preview.coinsRanking) && preview.coinsRanking.length) {
    headers = Object.keys(preview.coinsRanking[0]);
    rows = preview.coinsRanking;
    filename = `reporte_${tab}_coins_ranking.csv`;
  } else if (Array.isArray(preview.coinsMovs) && preview.coinsMovs.length) {
    headers = Object.keys(preview.coinsMovs[0]);
    rows = preview.coinsMovs;
    filename = `reporte_${tab}_coins_movimientos.csv`;
  } else if (Array.isArray(preview.streaks) && preview.streaks.length) {
    headers = Object.keys(preview.streaks[0]);
    rows = preview.streaks;
    filename = `reporte_${tab}_rachas.csv`;
  } else if (Array.isArray(preview.funnel) && preview.funnel.length) {
    headers = Object.keys(preview.funnel[0]);
    rows = preview.funnel;
    filename = `reporte_${tab}_funnel.csv`;
  } else if (Array.isArray(preview.students) && preview.students.length) {
    headers = Object.keys(preview.students[0]);
    rows = preview.students;
    filename = `reporte_${tab}_estudiantes.csv`;
  } else if (Array.isArray(preview.by_child) && preview.by_child.length) {
    headers = Object.keys(preview.by_child[0]);
    rows = preview.by_child;
    filename = `reporte_${tab}_detalle.csv`;
  } else if (preview.kpis) {
    headers = ["kpi", "valor"];
    rows = Object.entries(preview.kpis).map(([k, v]) => ({ kpi: k, valor: v }));
    filename = `reporte_${tab}_kpis.csv`;
  } else if (preview.resumen) {
    headers = ["metric", "valor"];
    rows = Object.entries(preview.resumen).map(([k, v]) => ({ metric: k, valor: v }));
    filename = `reporte_${tab}_resumen.csv`;
  } else {
    headers = ["json"];
    rows = [{ json: JSON.stringify(preview) }];
  }

  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(","))].join("\n");
  return { csv, filename };
}
function csvEscape(val) {
  if (val == null) return "";
  let s = String(val);
  if (s.includes('"') || s.includes(",") || s.includes("\n")) {
    s = '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
