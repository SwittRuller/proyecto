// src/components/StudentReportModal.jsx
"use client";

import { useEffect, useState } from "react";
import { Eye, FileDown, Printer, FileBarChart2, CircleDollarSign, Flame, X } from "lucide-react";
import { funcionService } from "../services/FuncionService";

export default function StudentReportModal({ isOpen, onClose, student }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  // Opciones del reporte del estudiante
  const [includeCoins, setIncludeCoins] = useState(true);
  const [includeStreaks, setIncludeStreaks] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      setLoading(false);
      setError("");
      setPreview(null);
      setIncludeCoins(true);
      setIncludeStreaks(true);
    }
  }, [isOpen]);

  if (!isOpen || !student) return null;

  const run = async () => {
    try {
      setError("");
      setPreview(null);
      setLoading(true);

      const usuarioId = Number(student.id || student.usuario_id);
      if (!usuarioId) throw new Error("Falta el ID del estudiante.");

      // Base: mismo set de datos que usa AdminReportes en la pestaña “Estudiante”
      // - getStudentReport(usuarioId)  → detalle por curso
      // - getCoinsByStudent(usuarioId) → saldo y movimientos (opcional)
      // - getStreaksByStudent(usuarioId) → racha (opcional)
      const data = await funcionService.getStudentReport(usuarioId); // array
      let coins = null;
      let movs = [];
      if (includeCoins) {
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
      if (includeStreaks) {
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
    } catch (e) {
      setError(e?.message || "No se pudo generar el reporte.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    try {
      if (!preview) throw new Error("No hay datos para exportar.");
      const { csv, filename } = buildCSVFromPreviewStudent(preview);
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
      const title = `Reporte del estudiante ${formatName(student)}`;
      const html = buildPrintHtmlStudent({
        title,
        student,
        preview,
      });
      printWithIframe(html);
    } catch (e) {
      setError(e?.message || "No se pudo generar el PDF.");
    }
  };

  return (
    <div className="cr-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="srTitle">
      <div className="cr-modal">
        <div className="cr-header">
          <div>
            <h3 id="srTitle">Reporte del estudiante</h3>
            <div className="cr-subtitle">
              <strong>Estudiante:</strong> {formatName(student)} {student.email ? `• ${student.email}` : ""}
            </div>
          </div>
          <button className="cr-icon-btn" onClick={onClose} aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="cr-body">
          {/* Filtros / Config */}
          <aside className="cr-left">
            <label className="cr-label">Tipo de reporte</label>
            <div className="cr-select-wrap">
              <FileBarChart2 className="w-4 h-4" />
              <select className="cr-input" value="resumen" readOnly>
                <option value="resumen">Resumen del estudiante</option>
              </select>
            </div>

            <div className="cr-checks" style={{ marginTop: 8 }}>
              <label className="cr-check">
                <input
                  type="checkbox"
                  checked={includeCoins}
                  onChange={() => setIncludeCoins((v) => !v)}
                />{" "}
                <CircleDollarSign className="inline w-4 h-4" /> UTMCoins del estudiante
              </label>
              <label className="cr-check">
                <input
                  type="checkbox"
                  checked={includeStreaks}
                  onChange={() => setIncludeStreaks((v) => !v)}
                />{" "}
                <Flame className="inline w-4 h-4" /> Racha del estudiante
              </label>
            </div>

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
                {/* Coins resumen */}
                {preview.coinsStudent && (
                  <>
                    <h4 className="cr-sec">UTMCoins del estudiante</h4>
                    <table className="cr-table">
                      <thead>
                        <tr>
                          {["saldo", "total_obtenidas", "total_gastadas"].map((h) => (
                            <th key={h}>{fmtKey(h)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{formatVal(preview.coinsStudent.saldo)}</td>
                          <td>{formatVal(preview.coinsStudent.total_obtenidas)}</td>
                          <td>{formatVal(preview.coinsStudent.total_gastadas)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </>
                )}

                {/* Coins movimientos */}
                {Array.isArray(preview.coinsMovs) && preview.coinsMovs.length > 0 && (
                  <>
                    <h4 className="cr-sec">Movimientos UTMCoins</h4>
                    <table className="cr-table">
                      <thead>
                        <tr>
                          {Object.keys(preview.coinsMovs[0]).map((h) => (
                            <th key={h}>{fmtKey(h)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.coinsMovs.map((row, i) => (
                          <tr key={i}>
                            {Object.keys(preview.coinsMovs[0]).map((h) => (
                              <td key={h}>{formatVal(row[h])}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}

                {/* Racha */}
                {preview.streakStudent && (
                  <>
                    <h4 className="cr-sec">Racha de estudio</h4>
                    <table className="cr-table">
                      <thead>
                        <tr>
                          <th>Racha actual (días)</th>
                          <th>Mejor racha (días)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>{formatVal(preview.streakStudent.racha_actual_dias)}</td>
                          <td>{formatVal(preview.streakStudent.mejor_racha_dias)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </>
                )}

                {/* Detalle por curso */}
                {Array.isArray(preview.by_child) && preview.by_child.length > 0 && (
                  <>
                    <h4 className="cr-sec">Detalle por curso</h4>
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
              </div>
            )}
          </section>
        </div>

        {/* Reuse estilos del CourseReportModal para coherencia visual */}
        <style>{stylesReuse}</style>
      </div>
    </div>
  );
}

/* ===================== helpers ===================== */
function formatName(stu) {
  const nom = [stu.apellidos, stu.nombres].filter(Boolean).join(" ").trim();
  return nom || stu.nombre || stu.displayName || stu.email || `#${stu.id}`;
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

function buildCSVFromPreviewStudent(preview) {
  let headers = [];
  let rows = [];
  let filename = `reporte_estudiante.csv`;

  if (Array.isArray(preview.by_child) && preview.by_child.length) {
    headers = Object.keys(preview.by_child[0]);
    rows = preview.by_child;
    filename = `reporte_estudiante_detalle_cursos.csv`;
  } else if (Array.isArray(preview.coinsMovs) && preview.coinsMovs.length) {
    headers = Object.keys(preview.coinsMovs[0]);
    rows = preview.coinsMovs;
    filename = `reporte_estudiante_movimientos_utmcoins.csv`;
  } else if (preview.coinsStudent) {
    headers = ["saldo", "total_obtenidas", "total_gastadas"];
    rows = [preview.coinsStudent];
    filename = `reporte_estudiante_utmcoins.csv`;
  } else if (preview.streakStudent) {
    headers = ["racha_actual_dias", "mejor_racha_dias"];
    rows = [preview.streakStudent];
    filename = `reporte_estudiante_racha.csv`;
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

function buildPrintHtmlStudent({ title, student, preview }) {
  const today = new Date().toLocaleString();
  const section = [];

  section.push(`
    <header class="hdr">
      <div class="brand">
        <div class="ttl">Autoaprendizaje</div>
        <div class="sub">Reporte del estudiante</div>
      </div>
      <div class="meta">
        <div><strong>Fecha:</strong> ${escapeHtml(today)}</div>
        <div><strong>Estudiante:</strong> ${escapeHtml(formatName(student))}</div>
        ${student.email ? `<div><strong>Email:</strong> ${escapeHtml(student.email)}</div>` : ""}
      </div>
    </header>
    <hr class="sep" />
  `);

  if (preview.coinsStudent) {
    section.push(`<h3 class="h3">UTMCoins</h3>`);
    section.push(renderTable([preview.coinsStudent]));
  }
  if (Array.isArray(preview.coinsMovs) && preview.coinsMovs.length) {
    section.push(`<h3 class="h3">Movimientos UTMCoins</h3>`);
    section.push(renderTable(preview.coinsMovs));
  }
  if (preview.streakStudent) {
    section.push(`<h3 class="h3 page-avoid">Racha de estudio</h3>`);
    section.push(renderTable([preview.streakStudent]));
  }
  if (Array.isArray(preview.by_child) && preview.by_child.length) {
    section.push(`<h3 class="h3 page-before">Detalle por curso</h3>`);
    section.push(renderTable(preview.by_child));
  }
  if (!preview.coinsStudent && !preview.coinsMovs?.length && !preview.streakStudent && !preview.by_child?.length) {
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
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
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
            ${headers.map((h) => `<td>${escapeHtml(String(r[h] ?? "—"))}</td>`).join("")}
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

// Reutiliza exactamente el mismo CSS base del CourseReportModal (mismas clases cr-*)
const stylesReuse = `
.cr-modal-overlay{ position:fixed; inset:0; background:rgba(0,0,0,.45); display:grid; place-items:center; z-index:1200; padding:16px; }
.cr-modal{
  width:100%; max-width:1100px; background:#fff; border-radius:16px; border:1px solid #e5e7eb; overflow:hidden;
  box-shadow:0 16px 44px rgba(0,0,0,.22);
  max-height:92vh; display:flex; flex-direction:column;
}
.cr-modal::before{ content:""; display:block; height:4px; background: linear-gradient(90deg,#2E7D32,#1976D2); }
.cr-header{
  padding:16px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; background:linear-gradient(180deg,#fff,#fafafa);
}
.cr-header h3{ margin:0; font-size:1.15rem; font-weight:900; color:#111827; }
.cr-subtitle{ color:#6b7280; font-size:.92rem; }
.cr-icon-btn{ background:white; border:1.5px solid #e5e7eb; border-radius:10px; padding:8px 10px; cursor:pointer; }
.cr-icon-btn:hover{ background:#f9fafb; }
.cr-body{
  display:grid; grid-template-columns: 340px 1fr; gap:0;
  flex:1 1 auto; min-height:0;
  overflow:hidden;
}
.cr-left{
  padding:16px; border-right:1px solid #eef2f7; background:#fbfbfc;
  height:100%; overflow:auto; -webkit-overflow-scrolling:touch;
}
.cr-right{
  padding:16px;
  height:100%; overflow:auto; -webkit-overflow-scrolling:touch;
}
.cr-label{ font-size:.95rem; font-weight:800; color:#374151; display:block; margin-bottom:6px; }
.cr-input{ width:100%; border:1px solid #e5e7eb; border-radius:10px; padding:10px 12px; background:white; }
.cr-select-wrap{ display:flex; align-items:center; gap:8px; }
.cr-checks{ display:grid; gap:6px; margin:8px 0; }
.cr-check{ display:flex; align-items:center; gap:8px; font-size:14px; color:#374151; }
.cr-actions{ display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
.cr-btn{ display:inline-flex; align-items:center; gap:8px; border:1px solid #e5e7eb; border-radius:10px; padding:10px 14px; font-weight:800; cursor:pointer; background:white; }
.cr-btn.primary{ background: linear-gradient(135deg,#1976D2,#1565C0); color:white; border:none; }
.cr-error{ margin-top:10px; background:#fff1f2; color:#b91c1c; border:1px solid #fecdd3; padding:8px 10px; border-radius:8px; }
.cr-empty{ text-align:center; padding:60px 16px; color:#6b7280; }
.cr-big{ width:44px; height:44px; margin-bottom:8px; }
.cr-loading{ display:flex; flex-direction:column; align-items:center; justify-content:center; height:200px; gap:10px; color:#374151; }
.cr-spinner{ width:28px; height:28px; border:3px solid #e5e7eb; border-top-color:#1976D2; border-radius:50%; animation: crspin 1s linear infinite; }
@keyframes crspin { to { transform: rotate(360deg); } }
.cr-preview{}
.cr-sec{ margin:18px 0 8px; font-weight:900; color:#111827; }
.cr-table{ width:100%; border-collapse: collapse; }
.cr-table th, .cr-table td{ border:1px solid #e5e7eb; padding:8px; text-align:left; font-size:13px; }
.cr-table th{ background:#f8fafc; }
`;
