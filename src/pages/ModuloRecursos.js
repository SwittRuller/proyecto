// src/pages/ModuloRecursos.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { FolderOpen, FileText, Video, Link as LinkIcon, ArrowLeft } from "lucide-react";

const guessType = (r) => {
  const t = (r.tipo || "").toLowerCase();
  const mime = (r.mime || r.content_type || "").toLowerCase();
  const url = (r.url || r.enlace || r.link || "").toLowerCase();
  if (t.includes("pdf") || mime.includes("pdf") || url.endsWith(".pdf")) return "pdf";
  if (t.includes("video") || mime.startsWith("video") || /youtube|vimeo/.test(url)) return "video";
  if (t.includes("link") || t.includes("enlace") || mime === "" && url.startsWith("http")) return "link";
  return "file";
};

const TypeIcon = ({ type }) => {
  switch (type) {
    case "pdf": return <FileText size={18} />;
    case "video": return <Video size={18} />;
    case "link": return <LinkIcon size={18} />;
    default: return <FolderOpen size={18} />;
  }
};

export default function ModuloRecursos() {
  const { codigoCurso, moduloId } = useParams();
  const navigate = useNavigate();
  const { getModuleResources } = useFuncion(); // añadiremos este método (sección 3)

  const [loading, setLoading] = useState(true);
  const [recursos, setRecursos] = useState([]);
  const [error, setError] = useState(null);

  // UI filtros
  const [q, setQ] = useState("");
  const [type, setType] = useState(""); // "", "pdf", "video", "link", "file"
  const [sort, setSort] = useState("recent"); // "recent" | "name"

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        // Llama a la API vía contexto
        console.log("Modulo: "  + codigoCurso)
        const data = await getModuleResources(moduloId, {}); // ver sección 3
        
        const list = data?.resources || data?.recursos || data || [];
        if (!mounted) return;
        setRecursos(Array.isArray(list) ? list : []);
      } catch (e) {
        if (!mounted) return;
        setError(e.message || "No se pudieron cargar los recursos.");
        setRecursos([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [moduloId, getModuleResources]);

  const filtered = useMemo(() => {
    const norm = (s="") => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const nq = norm(q);
    let items = recursos.map(r => ({ ...r, _type: guessType(r) }));

    if (q.trim()) {
      items = items.filter(r =>
        norm(r.titulo || r.title || "").includes(nq) ||
        norm(r.descripcion || r.description || "").includes(nq)
      );
    }
    if (type) items = items.filter(r => r._type === type);

    if (sort === "name") {
      items = items.sort((a, b) =>
        (a.titulo || a.title || "").localeCompare(b.titulo || b.title || "", "es", { sensitivity: "base" })
      );
    } else {
      items = items.sort((a, b) =>
        new Date(b.fecha_creacion || b.created_at || 0) - new Date(a.fecha_creacion || a.created_at || 0)
      );
    }
    return items;
  }, [recursos, q, type, sort]);

  const openResource = (r) => {
    const url = r.url || r.enlace || r.link;
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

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
          {filtered.map((r, i) => (
            <article key={r.id || i} className="card">
              <div className={`type ${r._type}`}>
                <TypeIcon type={r._type} />
                <span>{r._type.toUpperCase()}</span>
              </div>

              <h3 title={r.titulo || r.title || "Recurso"}>
                {r.titulo || r.title || "Recurso"}
              </h3>

              {r.descripcion || r.description ? (
                <p className="desc">{r.descripcion || r.description}</p>
              ) : null}

              <div className="meta">
                {r.creado_por_nombre || r.author ? <span>Por {r.creado_por_nombre || r.author}</span> : null}
                {r.fecha_creacion || r.created_at ? (
                  <span>{new Date(r.fecha_creacion || r.created_at).toLocaleDateString()}</span>
                ) : null}
              </div>

              <div className="actions">
                <button onClick={() => openResource(r)}>Abrir</button>
                {r.tamano_bytes ? (
                  <span className="size">{(r.tamano_bytes/1024/1024).toFixed(2)} MB</span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      <style>{`
        .recursos-wrap{ max-width: 1100px; margin: 0 auto; padding: 16px; color:#1f2937; }
        .topbar{ display:flex; align-items:center; gap:12px; margin-bottom:12px; }
        .topbar h1{ margin:0; font-size:1.25rem; color:#0f5fb8; display:flex; gap:8px; align-items:center; }
        .back{ border:1px solid #e5e7eb; background:#fff; padding:8px 10px; border-radius:10px; cursor:pointer; display:flex; align-items:center; gap:6px; }
        .filters{ display:flex; gap:10px; flex-wrap:wrap; background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:12px; margin-bottom:12px; }
        .search{ position:relative; flex:1; min-width:250px; }
        .search input{ width:100%; padding:10px 14px; border:2px solid #e9ecef; border-radius:10px; outline:none; }
        .search .clear{ position:absolute; right:8px; top:50%; transform:translateY(-50%); border:none; background:none; cursor:pointer; color:#6b7280; }
        .filters select{ padding:10px 12px; border:2px solid #e9ecef; border-radius:10px; outline:none; cursor:pointer; }
        .state{ padding:28px; text-align:center; border:1px dashed #e5e7eb; border-radius:12px; background:#fff; }
        .state.muted{ color:#6b7280; }
        .state.error{ color:#b91c1c; }
        .grid{ display:grid; gap:12px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
        .card{ background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:14px; display:flex; flex-direction:column; gap:8px; box-shadow:0 6px 20px rgba(0,0,0,.06); }
        .type{ display:inline-flex; align-items:center; gap:8px; font-size:.75rem; font-weight:700; border:1px dashed #e5e7eb; padding:4px 8px; border-radius:999px; width:max-content; }
        .type.pdf{ color:#b91c1c; background:#fff5f5; border-color:#fecaca; }
        .type.video{ color:#0369a1; background:#eff6ff; border-color:#c7d2fe; }
        .type.link{ color:#065f46; background:#ecfdf5; border-color:#a7f3d0; }
        .type.file{ color:#6b7280; background:#f9fafb; }
        h3{ margin:2px 0 0; font-size:1rem; color:#111827; }
        .desc{ margin:0; color:#6b7280; font-size:.9rem; line-height:1.35; }
        .meta{ display:flex; gap:10px; flex-wrap:wrap; color:#6b7280; font-size:.8rem; }
        .actions{ display:flex; align-items:center; gap:10px; margin-top:4px; }
        .actions button{ background:#0f5fb8; color:#fff; border:none; padding:8px 12px; border-radius:10px; cursor:pointer; font-weight:700; }
        .size{ color:#6b7280; font-size:.8rem; }
      `}</style>
    </div>
  );
}
