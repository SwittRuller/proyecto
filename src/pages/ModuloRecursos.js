// src/pages/ModuloRecursos.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom"; // <-- agrega useLocation
import { useCourseStructure } from "../context/CourseStructureContext";
import {
  FolderOpen, FileText, Video, Link as LinkIcon, ArrowLeft,
  Eye, Download
} from "lucide-react";

/* ===================== Helpers ===================== */
const FILE_ICONS = {
  pdf: FileText, "application/pdf": FileText,
  video: Video, "video/mp4": Video, "video/avi": Video, "video/mov": Video, "video/wmv": Video,
  link: LinkIcon,
  ppt: FileText, // usaremos el mismo ícono pero con color naranja
};
const fileColor = (t = "") => {
  t = String(t).toLowerCase();
  if (t.includes("pdf")) return "#dc2626";
  if (t.includes("ppt")) return "#ea580c";
  if (t.includes("video") || ["mp4", "avi", "mov", "wmv"].some(x => t.includes(x))) return "#2563eb";
  if (t.includes("link")) return "#065f46";
  return "#6b7280";
};

// === PowerPoint helpers ===
const isPptMime = (mime = "") =>
  /vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.presentationml/i.test(String(mime));

const isPptExt = (s = "") => /\.(pptx?|pptm)(\?|#|$)/i.test(String(s));

const isPowerPoint = (r) => {
  const mime = (r?.mime || r?.content_type || "").toLowerCase();
  const ext = (r?.extension || "").toLowerCase();
  const url = String(r?.url || r?.enlace || r?.link || r?.file_name || r?.nombre_archivo || "");
  return isPptMime(mime) || ext === "ppt" || ext === "pptx" || isPptExt(url);
};

const fmtBytes = (bytes = 0) => {
  if (!bytes) return "—";
  const k = 1024, sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};
const safeDate = (d) => {
  try { const v = d ? new Date(d) : null; return v && !isNaN(v) ? v.toLocaleDateString() : ""; }
  catch { return ""; }
};
const pick = (obj, keys, d = "") => {
  for (const k of keys) { const v = obj?.[k]; if (v !== undefined && v !== null && String(v).length) return v; }
  return d;
};
const unwrapUrl = (u) => {
  if (!u) return "";
  if (typeof u === "string") return u;
  return u.url || u.signedUrl || u.signed_url || u.link || u.href || u.data?.url || "";
};
const guessType = (r) => {
  const t = (r.tipo || r.tipo_contenido || "").toLowerCase();
  const mime = (r.mime || r.content_type || "").toLowerCase();
  const url = (r.url || r.enlace || r.link || "").toLowerCase();
  const ext = (r.extension || "").toLowerCase();

  if (t.includes("pdf") || mime.includes("pdf") || ext === "pdf" || url.endsWith(".pdf")) return "pdf";
  if (isPptMime(mime) || ext === "ppt" || ext === "pptx" || isPptExt(url) || t.includes("ppt")) return "ppt";
  if (t.includes("video") || mime.startsWith("video") ||
    ["mp4", "avi", "mov", "wmv"].some(x => url.endsWith(`.${x}`)) || /youtube|vimeo/.test(url)) return "video";
  if (t.includes("link") || t.includes("enlace") || (!mime && url.startsWith("http"))) return "link";
  return "file";
};
const isPreviewable = (type) => ["pdf", "video"].includes(type);

const TypeIcon = ({ type }) => {
  const Icon = FILE_ICONS[type] || FolderOpen;
  return <Icon size={18} />;
};

/* ===================== Página ===================== */
export default function ModuloRecursos() {
  const { codigoCurso, moduloId } = useParams();
  const navigate = useNavigate();
  const location = useLocation(); // <-- aquí

  const {
    getStructureResources,
    viewModuleResource,
    downloadModuleResource,
  } = useCourseStructure();

  const [loading, setLoading] = useState(true);
  const [recursos, setRecursos] = useState([]);
  const [error, setError] = useState(null);

  // UI filtros
  const [q, setQ] = useState("");
  const [type, setType] = useState("");       // "", "pdf", "video", "link", "file"
  const [sort, setSort] = useState("recent"); // "recent" | "name"

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        // Trae los recursos del módulo (estructura)
        const data = await getStructureResources(moduloId);
        const list = data?.resources || data?.recursos || data?.structureResources || data || [];
        const visibles = Array.isArray(list) ? list.filter(r => r.activo !== false) : [];
        if (!mounted) return;
        setRecursos(visibles);
      } catch (e) {
        if (!mounted) return;
        setError(e?.message || "No se pudieron cargar los recursos.");
        setRecursos([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [moduloId, getStructureResources]);

  const filtered = useMemo(() => {
    const norm = (s = "") => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const nq = norm(q);
    let items = recursos.map(r => ({ ...r, _type: guessType(r) }));

    if (q.trim()) {
      items = items.filter(r =>
        norm(pick(r, ["titulo", "title"], "")).includes(nq) ||
        norm(pick(r, ["descripcion", "description"], "")).includes(nq)
      );
    }
    if (type) items = items.filter(r => r._type === type);

    if (sort === "name") {
      items = items.sort((a, b) =>
        pick(a, ["titulo", "title"], "").localeCompare(pick(b, ["titulo", "title"], ""), "es", { sensitivity: "base" })
      );
    } else {
      const dA = (x) => new Date(pick(x, ["fecha_subida", "fecha_creacion", "created_at"], 0));
      items = items.sort((a, b) => dA(b) - dA(a));
    }
    return items;
  }, [recursos, q, type, sort]);

  /* ===================== Acciones ===================== */
  const getSignedUrl = async (estructuraId, fileKey) => {
    try {
      const resp = await viewModuleResource(estructuraId, fileKey);
      return unwrapUrl(resp);
    } catch {
      return "";
    }
  };

  const openResource = async (r) => {
    const t = r._type || guessType(r);
    const estructuraId = r.estructura_id || moduloId;

    // 🚫 No visualizar PPT/PPTX: solo descargar
    if (t === "ppt" || isPowerPoint(r)) {
      await downloadResource(r);
      return;
    }

    // nombre a mostrar
    const display = pick(r, ["nombre_original", "titulo", "title", "nombre", "file_name", "nombre_archivo"], "recurso");
    const from = location.pathname + location.search;

    // Enlace externo
    const rawUrl = pick(r, ["url", "enlace", "link"], "");

    // Si el link apunta a PPT/PPTX, también forzar descarga
    if (t === "link" && rawUrl && isPptExt(rawUrl)) {
      await downloadResource(r);
      return;
    }

    if (t === "link" && rawUrl) {
      const safeURL = encodeURIComponent(rawUrl);
      const name = encodeURIComponent(display);
      navigate(`/visualizar?nombre=${name}&url=${safeURL}&curso=${codigoCurso}&modulo=${moduloId}&from=${encodeURIComponent(from)}`);
      return;
    }

    // Archivo interno (PDF/Video) con URL firmada
    const fileKey = pick(r, ["nombre_archivo", "file_name", "archivo", "key", "path"], "");
    if (isPreviewable(t) && fileKey) {
      const signed = await getSignedUrl(estructuraId, fileKey);
      if (signed) {
        const safeURL = encodeURIComponent(signed);
        const name = encodeURIComponent(display);
        navigate(`/visualizar?nombre=${name}&url=${safeURL}&curso=${codigoCurso}&modulo=${moduloId}&from=${encodeURIComponent(from)}`);
        return;
      }
    }

    // Fallback: URL pública
    if (rawUrl) {
      const safeURL = encodeURIComponent(rawUrl);
      const name = encodeURIComponent(display);
      navigate(`/visualizar?nombre=${name}&url=${safeURL}&curso=${codigoCurso}&modulo=${moduloId}&from=${encodeURIComponent(from)}`);
      return;
    }

    alert("No se pudo abrir el recurso (no hay URL disponible).");
  };

  const downloadResource = async (r) => {
    const estructuraId = r.estructura_id || moduloId;
    const fileKey = pick(r, ["nombre_archivo", "file_name", "archivo", "key", "path"], "");
    const fileName = pick(r, ["nombre_original", "file_name", "nombre_archivo", "titulo", "title"], "recurso");

    if (!fileKey) {
      // Enlace externo: intenta abrirlo (el navegador decidirá desc.)
      const rawUrl = pick(r, ["url", "enlace", "link"], "");
      if (rawUrl) {
        const a = document.createElement("a");
        a.href = rawUrl; a.target = "_blank"; a.rel = "noopener";
        document.body.appendChild(a); a.click(); a.remove();
        return;
      }
      alert("No se pudo descargar: falta el nombre del archivo.");
      return;
    }

    try {
      await downloadModuleResource(estructuraId, fileKey, fileName);
    } catch {
      // Fallback con URL firmada
      const url = await getSignedUrl(estructuraId, fileKey);
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName || fileKey || "recurso";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        alert("No se pudo descargar el archivo.");
      }
    }
  };

  /* ===================== UI ===================== */
  return (
    <div className="recursos-wrap">
      <div className="topbar">
        <button className="back" onClick={() => navigate(`/curso/${codigoCurso}`)}>
          <ArrowLeft size={18} /> Volver al curso
        </button>
        <h1><FolderOpen size={20} /> Recursos del módulo</h1>
      </div>

      {/* Filtros */}
      <div className="filters">
        <div className="search">
          <input
            type="text"
            placeholder="🔎 Buscar por título o descripción…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && <button className="clear" onClick={() => setQ("")}>✕</button>}
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Todos los tipos</option>
          <option value="pdf">PDF</option>
          <option value="video">Video</option>
          <option value="link">Enlace</option>
          <option value="file">Archivo</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Más recientes</option>
          <option value="name">Por nombre (A→Z)</option>
        </select>
      </div>

      {/* Estados */}
      {loading ? (
        <div className="state muted">Cargando recursos…</div>
      ) : error ? (
        <div className="state error">⚠️ {error}</div>
      ) : filtered.length === 0 ? (
        <div className="state muted">No hay recursos que coincidan con tu búsqueda/filtros.</div>
      ) : (
        <div className="grid">
          {filtered.map((r, i) => {
            const t = r._type || guessType(r);
            const Icon = FILE_ICONS[t] || FolderOpen;
            const color = fileColor(t);
            const title = pick(r, ["titulo", "title", "nombre_original", "nombre_archivo", "file_name"], "Recurso");
            const desc = pick(r, ["descripcion", "description"], "");
            const fecha = pick(r, ["fecha_subida", "fecha_creacion", "created_at"], "");

            return (
              <article key={r.id || i} className="card">
                <div className={`type ${t}`} style={{ borderColor: color, color }}>
                  <Icon size={18} />
                  <span>{t.toUpperCase()}</span>
                </div>

                <div className="head">
                  <div className="icon" style={{ color, borderColor: color }}>
                    <Icon size={20} />
                  </div>
                  <h3 title={title}>{title}</h3>
                </div>

                {desc ? <p className="desc">{desc}</p> : null}

                <div className="meta">
                  {pick(r, ["creado_por_nombre", "author"], "") ? (
                    <span>Por {pick(r, ["creado_por_nombre", "author"], "")}</span>
                  ) : null}
                  {fecha ? <span>{safeDate(fecha)}</span> : null}
                  {pick(r, ["tamano_bytes", "tamaño_archivo", "size"], "") ? (
                    <span>{fmtBytes(Number(pick(r, ["tamano_bytes", "tamaño_archivo", "size"], 0)))}</span>
                  ) : null}
                </div>

                <div className="actions">
                  {t !== "ppt" && (t === "link" || isPreviewable(t)) ? (
                    <button className="btn view" onClick={() => openResource(r)}>
                      <Eye size={16} /> Ver
                    </button>
                  ) : null}

                  <button className="btn" onClick={() => downloadResource(r)}>
                    <Download size={16} /> Descargar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <style>{`
        :root{
          --radius: 14px;
          --border: #e5e7eb;
          --muted:#6b7280;
          --text:#1f2937;
          --brand:#0f5fb8;
          --card-shadow: 0 6px 20px rgba(0,0,0,.06);
        }
        .recursos-wrap{ max-width: 1100px; margin: 0 auto; padding: 16px; color:var(--text); }
        .topbar{ display:flex; align-items:center; gap:12px; margin-bottom:12px; }
        .topbar h1{ margin:0; font-size:1.25rem; color:var(--brand); display:flex; gap:8px; align-items:center; }
        .back{ border:1px solid var(--border); background:#fff; padding:8px 10px; border-radius:10px; cursor:pointer; display:flex; align-items:center; gap:6px; }

        .filters{
          display:flex; gap:10px; flex-wrap:wrap;
          background:linear-gradient(135deg,#eef5ff,#ffffff);
          border:1px solid var(--border); border-radius:12px; padding:12px; margin-bottom:12px;
        }
        .search{ position:relative; flex:1; min-width:260px; }
        .search input{
          width:100%; padding:10px 14px; border:2px solid #e9ecef; border-radius:10px; outline:none;
          background:#fff;
        }
        .search input:focus{ border-color:#c7d2fe; box-shadow: inset 0 0 0 1px #c7d2fe; }
        .search .clear{
          position:absolute; right:8px; top:50%; transform:translateY(-50%);
          border:none; background:none; cursor:pointer; color:var(--muted);
        }
        .filters select{ padding:10px 12px; border:2px solid #e9ecef; border-radius:10px; outline:none; cursor:pointer; background:#fff; }
        .filters select:focus{ border-color:#c7d2fe; }

        .state{
          padding:28px; text-align:center; border:1px dashed var(--border); border-radius:12px; background:#fff;
        }
        .state.muted{ color:var(--muted); }
        .state.error{ color:#b91c1c; }

        .grid{ display:grid; gap:12px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }

        .card{
          background:#fff; border:1px solid var(--border); border-radius:var(--radius);
          padding:14px; display:flex; flex-direction:column; gap:10px; box-shadow: var(--card-shadow);
          transition: transform .15s ease, box-shadow .2s ease, border-color .2s ease;
        }
        .card:hover{ transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0,0,0,.08); border-color:#dbeafe; }

        .type{
          display:inline-flex; align-items:center; gap:8px; font-size:.75rem; font-weight:800;
          border:1px dashed var(--border); padding:4px 8px; border-radius:999px; width:max-content;
          background:#f9fafb;
        }
        .type.pdf{ background:#fff5f5; border-color:#fecaca; }
        .type.video{ background:#eff6ff; border-color:#c7d2fe; }
        .type.link{ background:#ecfdf5; border-color:#a7f3d0; }

        .head{ display:flex; align-items:center; gap:10px; }
        .icon{
          width:36px; height:36px; border-radius:10px; background:#fff; display:flex; align-items:center; justify-content:center;
          border:1px solid var(--border);
        }
        h3{ margin:0; font-size:1rem; color:#111827; line-height:1.2; }

        .desc{ margin:0; color:var(--muted); font-size:.9rem; line-height:1.35; }

        .meta{ display:flex; gap:10px; flex-wrap:wrap; color:var(--muted); font-size:.8rem; }

        .actions{ display:flex; align-items:center; gap:8px; margin-top:2px; }
        .btn{
          background:#fff; color:#111827; border:1px solid var(--border);
          padding:8px 12px; border-radius:10px; cursor:pointer; font-weight:800; display:inline-flex; gap:6px; align-items:center;
          transition: transform .12s ease, box-shadow .2s ease, border-color .2s ease, background .2s ease;
        }
        .btn:hover{ transform:translateY(-1px); box-shadow: var(--card-shadow); border-color:#c7d2fe; }
        .btn.view{ background:#eff6ff; color:#1e3a8a; border-color:#bfdbfe; }
      `}</style>
    </div>
  );
}
