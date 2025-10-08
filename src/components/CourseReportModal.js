// src/components/CourseReportModal.jsx
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  FileDown,
  Printer,
  FileBarChart2,
  CircleDollarSign,
  Flame,
  QrCode,
  CalendarClock,
  Funnel as FunnelIcon,
  Map as MapIcon,
  AlertTriangle,
  HelpCircle,
  ClipboardList,
  Gift,
  X,
} from "lucide-react";
import { funcionService } from "../services/FuncionService";

export default function CourseReportModal({
  isOpen,
  onClose,
  courseId,
  course,
  // si node viene, el modal reporta ese elemento; si no, reporta el curso
  node,          // { id, tipo, nombre, ... }  | null
  structure = [],// para reportes de subárbol cuando es por “elemento”
}) {
  const scope = node ? "elemento" : "curso";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  // ====== parámetros por tipo de reporte ======
  const [reportType, setReportType] = useState(() => (node ? "subarbol" : "kpisCurso"));

  // comunes
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // curso → KPIs curso
  const [includeStudentList, setIncludeStudentList] = useState(true);
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [passThreshold, setPassThreshold] = useState(70);

  // curso → cuellos de botella
  const [limit, setLimit] = useState(25);

  // curso → blueprint
  const [testId, setTestId] = useState("");

  // curso → examen unificado (horarios/códigos)
  const [examShowCodes, setExamShowCodes] = useState(false);

  // ====== helpers de estructura (para “subárbol” por elemento) ======
  const subtree = useMemo(() => (node ? buildSubtree(structure, node.id) : []), [structure, node?.id]);

  useEffect(() => {
    if (!isOpen) {
      // limpiar estado al cerrar
      setLoading(false);
      setError("");
      setPreview(null);
      setReportType(node ? "subarbol" : "kpisCurso");
      setDateFrom("");
      setDateTo("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  // ====== Acciones ======
  const run = async () => {
    try {
      setError("");
      setPreview(null);
      setLoading(true);

      if (scope === "elemento") {
        // Reporte por nodo de estructura
        if (reportType === "subarbol") {
          const rows = subtreeToRows(subtree);
          const counters = countByTipo(rows);
          setPreview({
            kpis: {
              total_nodos: rows.length,
              niveles: counters.nivel || 0,
              modulos: counters.modulo || 0,
              componentes: counters.componente || 0,
              tareas: counters.tarea || 0,
              actividades: counters.actividad || 0,
            },
            by_child: rows,
          });
          return;
        }
        // futuro: aquí podrías añadir filtros client-side usando getProgressMap(courseId) y filtrar por IDs del subárbol
        throw new Error("Por ahora el reporte por elemento ofrece 'Estructura (subárbol)'.");
      }

      // ====== Reportes a nivel curso ======
      const id = Number(courseId);
      if (!id) throw new Error("Falta courseId.");

      switch (reportType) {
        case "kpisCurso": {
          const rows = await funcionService.getCoursesSummary([id]);
          const row = Array.isArray(rows) ? rows.find((r) => Number(r.curso_id) === id) : null;
          if (!row) throw new Error("No se encontraron métricas para el curso.");

          let studentsList = [];
          if (includeStudentList) {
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
          setPreview({
            kpis,
            students: Array.isArray(studentsList) ? normalizeStudents(studentsList) : [],
            meta: { includeExams, includeCharts, passThreshold },
          });
          break;
        }

        case "coinsCurso": {
          const d = await funcionService.getCoinsByCourse(id);
          const resumen = d?.resumen || {};
          setPreview({
            kpis: {
              total_estudiantes: Number(resumen.total_estudiantes ?? 0),
              saldo_total: Number(resumen.saldo_total ?? 0),
              saldo_promedio: Number(resumen.saldo_promedio ?? 0),
            },
            by_child: Array.isArray(d?.ranking) ? d.ranking : [],
          });
          break;
        }

        case "streaksCurso": {
          const rows = await funcionService.getStreaksByCourse(id);
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "examenCurso": {
          // unificado con “ver códigos”
          if (examShowCodes) {
            const rows = await funcionService.getExamCodes({
              curso_id: id,
              from: dateFrom || "",
              to: dateTo || "",
            });
            setPreview({ by_child: Array.isArray(rows) ? rows : [], meta: { showCodes: true } });
          } else {
            const rows = await funcionService.getExamSchedulesReport({
              curso_id: id,
              from: dateFrom || "",
              to: dateTo || "",
            });
            setPreview({ by_child: Array.isArray(rows) ? rows : [], meta: { showCodes: false } });
          }
          break;
        }

        case "funnelCurso": {
          const rows = await funcionService.getFunnelsCourses({
            curso_id: id,
            from: dateFrom || "",
            to: dateTo || "",
          });
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "progressmapCurso": {
          const rows = await funcionService.getProgressMap(id);
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "bottlenecksCurso": {
          const lim = Number(limit) || 25;
          const rows = await funcionService.getBottlenecks(id, { limit: lim });
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "qbSaludCurso": {
          const rows = await funcionService.getQuestionBankHealth(id);
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "blueprintCurso": {
          const tid = testId ? Number(testId) : undefined;
          const rows = await funcionService.getBlueprintCoverage(id, { test_id: tid });
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        case "wildcardsCurso": {
          const rows = await funcionService.getWildcardsCourse(id);
          setPreview({ by_child: Array.isArray(rows) ? rows : [] });
          break;
        }

        default:
          throw new Error("Selecciona un tipo de reporte.");
      }
    } catch (e) {
      setError(e?.message || "No se pudo generar el reporte.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    try {
      if (!preview) throw new Error("No hay datos para exportar.");
      const { csv, filename } = buildCSVFromPreview(preview, reportType, scope);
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

  const handlePrintPDF = () => {
    try {
      if (!preview) throw new Error("No hay datos para imprimir.");
      const title =
        scope === "curso"
          ? `Reporte del curso ${course?.codigo_curso || ""} — ${course?.nombre || ""}`
          : `Reporte de ${node?.tipo?.toUpperCase()} — ${node?.nombre || node?.id}`;
      const html = buildPrintHtml({
        title,
        scope,
        reportType,
        preview,
        course,
        node,
        dateFrom,
        dateTo,
      });
      printWithIframe(html);
    } catch (e) {
      setError(e?.message || "No se pudo generar el PDF.");
    }
  };

  // ====== UI ======
  const typeOptions = scope === "curso"
    ? [
        { value: "kpisCurso", label: "KPIs del curso", icon: FileBarChart2 },
        { value: "coinsCurso", label: "UTMCoins (curso)", icon: CircleDollarSign },
        { value: "streaksCurso", label: "Rachas (curso)", icon: Flame },
        { value: "examenCurso", label: "Examen (horarios / códigos)", icon: QrCode },
        { value: "funnelCurso", label: "Funnel curso", icon: FunnelIcon },
        { value: "progressmapCurso", label: "Mapa de progreso", icon: MapIcon },
        { value: "bottlenecksCurso", label: "Cuellos de botella", icon: AlertTriangle },
        { value: "qbSaludCurso", label: "Banco de preguntas (salud)", icon: HelpCircle },
        { value: "blueprintCurso", label: "Blueprint tests", icon: ClipboardList },
        { value: "wildcardsCurso", label: "Comodines", icon: Gift },
      ]
    : [
        { value: "subarbol", label: "Estructura (subárbol del elemento)", icon: MapIcon },
      ];

  const SelectedIcon = (typeOptions.find(o => o.value === reportType)?.icon) || FileBarChart2;

  return (
    <div className="cr-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="crTitle">
      <div className="cr-modal">
        <div className="cr-header">
          <div>
            <h3 id="crTitle">
              {scope === "curso" ? "Reporte del curso" : "Reporte por elemento"}
            </h3>
            <div className="cr-subtitle">
              {scope === "curso" ? (
                <>
                  <strong>Curso:</strong>{" "}
                  {course?.codigo_curso ? `[${course.codigo_curso}] ` : ""}
                  {course?.nombre || courseId}
                </>
              ) : (
                <>
                  <strong>Elemento:</strong> [{node?.tipo?.toUpperCase()}] {node?.nombre} • ID: {node?.id}
                </>
              )}
            </div>
          </div>
          <button className="cr-icon-btn" onClick={onClose} aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="cr-body">
          {/* Config */}
          <aside className="cr-left">
            <label className="cr-label">Tipo de reporte</label>
            <div className="cr-select-wrap">
              <SelectedIcon className="w-4 h-4" />
              <select
                className="cr-input"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
              >
                {typeOptions.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>

            {/* Parámetros condicionales */}
            {scope === "curso" && reportType === "kpisCurso" && (
              <>
                <div className="cr-grid2">
                  <div>
                    <label className="cr-label">Desde</label>
                    <input type="date" className="cr-input" value={dateFrom} onChange={(e)=> setDateFrom(e.target.value)} />
                  </div>
                  <div>
                    <label className="cr-label">Hasta</label>
                    <input type="date" className="cr-input" value={dateTo} onChange={(e)=> setDateTo(e.target.value)} />
                  </div>
                </div>
                <div className="cr-checks">
                  <label className="cr-check">
                    <input type="checkbox" checked={includeExams} onChange={()=> setIncludeExams(v=>!v)} /> Incluir estadísticas de examen
                  </label>
                  <label className="cr-check">
                    <input type="checkbox" checked={includeStudentList} onChange={()=> setIncludeStudentList(v=>!v)} /> Listado de estudiantes
                  </label>
                  <label className="cr-check">
                    <input type="checkbox" checked={includeCharts} onChange={()=> setIncludeCharts(v=>!v)} /> Incluir gráficos
                  </label>
                </div>
                <label className="cr-label">Umbral de aprobación</label>
                <input
                  type="number" min="0" max="100"
                  className="cr-input"
                  value={passThreshold}
                  onChange={(e)=> setPassThreshold(e.target.value)}
                />
              </>
            )}

            {scope === "curso" && ["examenCurso","funnelCurso"].includes(reportType) && (
              <>
                <div className="cr-grid2">
                  <div>
                    <label className="cr-label">Desde</label>
                    <input type="date" className="cr-input" value={dateFrom} onChange={(e)=> setDateFrom(e.target.value)} />
                  </div>
                  <div>
                    <label className="cr-label">Hasta</label>
                    <input type="date" className="cr-input" value={dateTo} onChange={(e)=> setDateTo(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            {scope === "curso" && reportType === "examenCurso" && (
              <div className="cr-checks">
                <label className="cr-check">
                  <input type="checkbox" checked={examShowCodes} onChange={()=> setExamShowCodes(v=>!v)} /> Ver códigos
                </label>
              </div>
            )}

            {scope === "curso" && reportType === "bottlenecksCurso" && (
              <>
                <label className="cr-label">Límite</label>
                <input type="number" min="5" max="100" className="cr-input" value={limit} onChange={(e)=> setLimit(e.target.value)} />
              </>
            )}

            {scope === "curso" && reportType === "blueprintCurso" && (
              <>
                <label className="cr-label">Test ID (opcional)</label>
                <input type="number" className="cr-input" value={testId} onChange={(e)=> setTestId(e.target.value)} placeholder="Filtrar un test específico" />
              </>
            )}

            {/* Acciones */}
            <div className="cr-actions">
              <button className="cr-btn primary" onClick={run} disabled={loading}>
                <Eye className="w-4 h-4" /> Vista previa
              </button>
              <button className="cr-btn" onClick={handleExportCSV} disabled={loading || !preview}>
                <FileDown className="w-4 h-4" /> Exportar CSV
              </button>
              <button className="cr-btn" onClick={handlePrintPDF} disabled={loading || !preview}>
                <Printer className="w-4 h-4" /> Imprimir / PDF
              </button>
            </div>

            {error && <div className="cr-error">⚠️ {error}</div>}
          </aside>

          {/* Preview */}
          <section className="cr-right">
            {!preview && !loading && (
              <div className="cr-empty">
                <FileBarChart2 className="cr-big" />
                <h4>Configura y presiona “Vista previa”</h4>
              </div>
            )}
            {loading && (
              <div className="cr-loading">
                <div className="cr-spinner" />
                <div>Generando reporte…</div>
              </div>
            )}

            {!!preview && !loading && (
              <div className="cr-preview">
                {"kpis" in preview && (
                  <div className="cr-kpi-grid">
                    {Object.entries(preview.kpis || {}).map(([k, v]) => (
                      <div key={k} className="cr-kpi">
                        <div className="cr-kpi-val">{formatVal(v)}</div>
                        <div className="cr-kpi-key">{fmtKey(k)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {"by_child" in preview &&
                  Array.isArray(preview.by_child) &&
                  !!preview.by_child.length && (
                    <>
                      <h4 className="cr-sec">Detalle</h4>
                      <table className="cr-table">
                        <thead>
                          <tr>
                            {Object.keys(preview.by_child[0]).map((h) => (
                              <th key={h}>{fmtKey(h)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {preview.by_child.map((row, i) => (
                            <tr key={i}>
                              {Object.keys(preview.by_child[0]).map((h) => (
                                <td key={h}>{formatVal(row[h])}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}

                {"students" in preview &&
                  Array.isArray(preview.students) &&
                  !!preview.students.length && (
                    <>
                      <h4 className="cr-sec">Estudiantes</h4>
                      <table className="cr-table">
                        <thead>
                          <tr>
                            {Object.keys(preview.students[0]).map((h) => (
                              <th key={h}>{fmtKey(h)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {preview.students.map((row, i) => (
                            <tr key={i}>
                              {Object.keys(preview.students[0]).map((h) => (
                                <td key={h}>{formatVal(row[h])}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}

                {!preview.kpis && !preview.by_child && !preview.students && (
                  <>
                    <h4 className="cr-sec">Vista previa (JSON)</h4>
                    <pre className="cr-json">{JSON.stringify(preview, null, 2)}</pre>
                  </>
                )}
              </div>
            )}
          </section>
        </div>

        <style>{styles}</style>
      </div>
    </div>
  );
}

/* ===================== helpers ===================== */

function buildSubtree(structure, rootId) {
  // BFS a partir del rootId
  const idMap = new Map();
  const stack = [];
  (structure || []).forEach((n) => idMap.set(n.id, n));
  const find = (id) => {
    // búsqueda profunda (en el árbol original)
    const walk = (nodes) => {
      for (const n of nodes || []) {
        if (n.id === id) return n;
        const r = walk(n.children || []);
        if (r) return r;
      }
      return null;
    };
    return walk(structure);
  };

  const root = find(rootId);
  if (!root) return [];
  const out = [];
  stack.push(root);
  while (stack.length) {
    const n = stack.shift();
    out.push(n);
    (n.children || []).forEach((c) => stack.push(c));
  }
  return out;
}

function subtreeToRows(nodes) {
  return (nodes || []).map((n) => ({
    id: n.id,
    tipo: n.tipo,
    nombre: n.nombre,
    activo: typeof n.activo === "boolean" ? n.activo : "—",
    orden: n.orden ?? "—",
    hijos: Array.isArray(n.children) ? n.children.length : 0,
    actividades_p: Array.isArray(n.preguntas) ? n.preguntas.length : 0,
    actividades_j: Array.isArray(n.juegos) ? n.juegos.length : 0,
  }));
}

function countByTipo(rows) {
  return rows.reduce((acc, r) => {
    acc[r.tipo] = (acc[r.tipo] || 0) + 1;
    return acc;
  }, {});
}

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
  return (list || []).map((s) => ({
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

function buildCSVFromPreview(preview, reportType, scope) {
  let rows = [];
  let headers = [];
  let filename = `reporte_${scope}_${reportType}.csv`;

  if (Array.isArray(preview.students) && preview.students.length) {
    headers = Object.keys(preview.students[0]);
    rows = preview.students;
    filename = `reporte_${scope}_${reportType}_estudiantes.csv`;
  } else if (Array.isArray(preview.by_child) && preview.by_child.length) {
    headers = Object.keys(preview.by_child[0]);
    rows = preview.by_child;
    filename = `reporte_${scope}_${reportType}_detalle.csv`;
  } else if (preview.kpis) {
    headers = ["kpi", "valor"];
    rows = Object.entries(preview.kpis).map(([k, v]) => ({ kpi: k, valor: v }));
    filename = `reporte_${scope}_${reportType}_kpis.csv`;
  } else {
    headers = ["json"];
    rows = [{ json: JSON.stringify(preview) }];
  }

  const csv =
    [headers.join(","), ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(","))].join("\n");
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

function buildPrintHtml(ctx) {
  const { title, scope, reportType, preview, course, node, dateFrom, dateTo } = ctx;
  const today = new Date().toLocaleString();
  const section = [];

  section.push(`
    <header class="hdr">
      <div class="brand">
        <div class="ttl">Autoaprendizaje</div>
        <div class="sub">Reporte ${escapeHtml(fmtKey(reportType))}</div>
      </div>
      <div class="meta">
        <div><strong>Fecha:</strong> ${escapeHtml(today)}</div>
        ${
          scope === "curso"
            ? `<div><strong>Curso:</strong> ${escapeHtml(
                (course?.codigo_curso ? `[${course.codigo_curso}] ` : "") + (course?.nombre || "")
              )}</div>`
            : `<div><strong>Elemento:</strong> [${escapeHtml(node?.tipo?.toUpperCase() || "")}] ${escapeHtml(
                node?.nombre || String(node?.id || "")
              )}</div>`
        }
        ${dateFrom ? `<div><strong>Desde:</strong> ${escapeHtml(dateFrom)}</div>` : ""}
        ${dateTo ? `<div><strong>Hasta:</strong> ${escapeHtml(dateTo)}</div>` : ""}
      </div>
    </header>
    <hr class="sep" />
  `);

  if (preview.kpis) {
    section.push(`<h3 class="h3">Indicadores</h3>`);
    section.push(renderKpis(preview.kpis));
  }
  if (Array.isArray(preview.by_child) && preview.by_child.length) {
    section.push(`<h3 class="h3 page-avoid">Detalle</h3>`);
    section.push(renderTable(preview.by_child));
  }
  if (Array.isArray(preview.students) && preview.students.length) {
    section.push(`<h3 class="h3 page-before">Estudiantes</h3>`);
    section.push(renderTable(preview.students));
  }
  if (!preview.kpis && !preview.by_child && !preview.students) {
    section.push(`<pre class="json">${escapeHtml(JSON.stringify(preview, null, 2))}</pre>`);
  }

  return `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>${printCss()}</style>
  </head>
  <body>
    ${section.join("\n")}
  </body>
  </html>`;
}
function escapeHtml(x) {
  if (x == null) return "";
  return String(x)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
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
function renderTable(rows) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const headers = Object.keys(rows[0]);
  return `
    <table class="t">
      <thead><tr>${headers.map((h) => `<th>${escapeHtml(fmtKey(h))}</th>`).join("")}</tr></thead>
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr>
            ${headers.map((h) => `<td>${escapeHtml(formatVal(r[h]))}</td>`).join("")}
          </tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
}
function printCss() {
  return `
  @page { size: A4; margin: 14mm; }
  body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; color:#111827; font-size:11pt; }
  .hdr { display:grid; grid-template-columns: 1fr 1fr; gap:8pt; align-items:start; margin-bottom:8pt; }
  .ttl { font-weight:900; font-size:14pt; color:#065f46; }
  .sub { font-weight:700; font-size:11pt; color:#374151; }
  .meta { text-align:right; font-size:10pt; color:#374151; }
  .sep { border:none; height:1px; background:#e5e7eb; margin:6pt 0 12pt; }
  .h3 { font-size:12pt; margin:10pt 0 6pt; color:#111827; page-break-after: avoid; }
  .kpi-grid { display:grid; grid-template-columns: repeat(3, 1fr); gap:8pt; margin-bottom:8pt; }
  .kpi { border:1px solid #e5e7eb; border-radius:8pt; padding:8pt; break-inside: avoid; }
  .kpi-val { font-size:16pt; font-weight:900; }
  .kpi-key { font-size:8.5pt; color:#6b7280; font-weight:700; text-transform:uppercase; letter-spacing:.02em; }
  table.t { width:100%; border-collapse:collapse; margin:8pt 0; font-size:10pt; }
  .t thead { display: table-header-group; }
  .t th,.t td { border:1px solid #e5e7eb; padding:6pt 6pt; vertical-align:top; }
  .t th { background:#f8fafc; text-align:left; color:#374151; font-weight:700; }
  tr { page-break-inside: avoid; }
  .json { background:#0b1020; color:#e5e7eb; border-radius:8pt; padding:8pt; font-size:9pt; }
  .page-before { page-break-before: always; }
  .page-avoid { break-inside: avoid; }
  `;
}
function printWithIframe(html) {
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
    try { const w = iframe.contentWindow; if (w) w.removeEventListener("afterprint", cleanup); } catch {}
    setTimeout(() => { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); }, 100);
  };

  iframe.onload = () => {
    const w = iframe.contentWindow;
    if (!w) return cleanup();
    const doPrint = () => { try { w.focus(); w.print(); } catch {} setTimeout(cleanup, 2000); };
    try { w.addEventListener("afterprint", cleanup); } catch {}
    if ("requestAnimationFrame" in w) { w.requestAnimationFrame(() => setTimeout(doPrint, 50)); }
    else { setTimeout(doPrint, 100); }
  };

  if ("srcdoc" in iframe) iframe.srcdoc = html;
  else {
    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (doc) { doc.open(); doc.write(html); doc.close(); }
    else { iframe.src = "data:text/html;charset=utf-8," + encodeURIComponent(html); }
  }
}

const styles = `
.cr-modal-overlay{ position:fixed; inset:0; background:rgba(0,0,0,.45); display:grid; place-items:center; z-index:1200; padding:16px; }
.cr-modal{
  width:100%; max-width:1100px; background:#fff; border-radius:16px; border:1px solid #e5e7eb; overflow:hidden;
  box-shadow:0 16px 44px rgba(0,0,0,.22);
  /* 👇 nuevo: limita alto y convierte en layout de columna */
  max-height:92vh; display:flex; flex-direction:column;
}
.cr-modal::before{ content:""; display:block; height:4px; background: linear-gradient(90deg,#2E7D32,#1976D2); }
.cr-header{
  padding:16px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; background:linear-gradient(180deg,#fff,#fafafa);
  /* opcional: deja la cabecera fija dentro del modal cuando hay scroll
  position: sticky; top: 0; z-index: 1; */
}
.cr-header h3{ margin:0; font-size:1.15rem; font-weight:900; color:#111827; }
.cr-subtitle{ color:#6b7280; font-size:.92rem; }
.cr-icon-btn{ background:white; border:1.5px solid #e5e7eb; border-radius:10px; padding:8px 10px; cursor:pointer; }
.cr-icon-btn:hover{ background:#f9fafb; }

/* 👇 nuevo: el cuerpo ocupa el resto y gestiona el overflow de columnas */
.cr-body{
  display:grid; grid-template-columns: 340px 1fr; gap:0;
  flex:1 1 auto; min-height:0;  /* importante para que el grid permita scroll interno */
  overflow:hidden;              /* el scroll va en .cr-left y .cr-right */
}
.cr-left{
  padding:16px; border-right:1px solid #eef2f7; background:#fbfbfc;
  height:100%; overflow:auto; -webkit-overflow-scrolling:touch;
}
.cr-right{
  padding:16px;
  height:100%; overflow:auto; -webkit-overflow-scrolling:touch;  /* también horizontal p/ tablas anchas */
}

/* controles */
.cr-label{ font-size:.95rem; font-weight:800; color:#374151; display:block; margin-bottom:6px; }
.cr-input{ width:100%; border:1px solid #e5e7eb; border-radius:10px; padding:10px 12px; background:white; }
.cr-select-wrap{ display:flex; align-items:center; gap:8px; }
.cr-grid2{ display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:8px; }
.cr-checks{ display:grid; gap:6px; margin:8px 0; }
.cr-check{ display:flex; align-items:center; gap:8px; font-size:14px; color:#374151; }
.cr-actions{ display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
.cr-btn{ display:inline-flex; align-items:center; gap:8px; border:1px solid #e5e7eb; border-radius:10px; padding:10px 14px; font-weight:800; cursor:pointer; background:white; }
.cr-btn.primary{ background: linear-gradient(135deg,#1976D2,#1565C0); color:white; border:none; }
.cr-error{ margin-top:10px; background:#fff1f2; color:#b91c1c; border:1px solid #fecdd3; padding:8px 10px; border-radius:8px; }

/* vacíos / loading */
.cr-empty{ text-align:center; padding:60px 16px; color:#6b7280; }
.cr-big{ width:44px; height:44px; margin-bottom:8px; }
.cr-loading{ display:flex; flex-direction:column; align-items:center; justify-content:center; height:200px; gap:10px; color:#374151; }
.cr-spinner{ width:28px; height:28px; border:3px solid #e5e7eb; border-top-color:#1976D2; border-radius:50%; animation: crspin 1s linear infinite; }
@keyframes crspin { to { transform: rotate(360deg); } }

/* preview */
.cr-kpi-grid{ display:grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap:10px; margin-bottom: 12px; }
.cr-kpi{ background:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; padding:12px; }
.cr-kpi-val{ font-size:22px; font-weight:800; color:#111827; }
.cr-kpi-key{ font-size:12px; color:#6b7280; font-weight:700; text-transform:uppercase; letter-spacing:.02em; }
.cr-sec{ margin:6px 0; font-size:14px; color:#111827; }
.cr-table{ width:100%; border-collapse: collapse; font-size:14px; }
.cr-table th, .cr-table td{ border:1px solid #e5e7eb; padding:8px; }
.cr-table th{ background:#f8fafc; text-align:left; color:#374151; font-weight:700; }
.cr-json{ background:#0b1020; color:#e5e7eb; border-radius:12px; padding:12px; overflow:auto; }

/* responsive */
@media (max-width: 980px){
  .cr-body{ grid-template-columns: 1fr; }
  .cr-left{ border-right:none; border-bottom:1px solid #eef2f7; }
}
`;

