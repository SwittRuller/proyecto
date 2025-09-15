// CloneQuestionPicker.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useFuncion } from "../../../context/FuncionContext";
import { useCourseStructure } from "../../../context/CourseStructureContext";

export default function CloneQuestionPicker({
  isOpen,
  onClose,
  onConfirm,
  forceSource,        // "estructura_preguntas"
  lockLevelId,        // id del nivel
  noImagesOnly,       // 👈 ya no se usa para filtrar; se ignora a petición
  excludeIds = [],    // IDs de estructura_preguntas ya elegidos (para ocultarlos)
  examId,
}) {
  const { browseStructureQuestions, browseGameItemQuestions, browseStructureMeta } = useFuncion();
  const { toAbsoluteUrl } = useCourseStructure();

  const [fuente, setFuente] = useState(forceSource || "estructura_preguntas");
  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("");
  const [dificultad, setDificultad] = useState("");

  const [niveles, setNiveles] = useState([]);
  const [modulos, setModulos] = useState([]);
  const [componentes, setComponentes] = useState([]);
  const [levelId, setLevelId] = useState(lockLevelId ? String(lockLevelId) : "");
  const [moduleId, setModuleId] = useState("");
  const [componentId, setComponentId] = useState("");

  const [gameId] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);

  const [selected, setSelected] = useState(new Set());
  const [mode, setMode] = useState("individual"); // 'individual' | 'pool'
  const [scopeType, setScopeType] = useState("modulo"); // 'modulo' | 'componente'
  const [cantidad, setCantidad] = useState(10);
  const [includeSubtree, setIncludeSubtree] = useState(true);

  const [previewId, setPreviewId] = useState(null);

  // Ordenamiento cliente
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("asc");
  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit]);

  // Mantener debounce de búsqueda (opcional)
  const searchDraftRef = useRef("");
  const [searchDraft, setSearchDraft] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => setSearch(searchDraft.trim()), 350);
    return () => clearTimeout(t);
  }, [searchDraft, isOpen]);

  useEffect(() => {
    if (isOpen && forceSource && fuente !== forceSource) {
      setFuente(forceSource);
      setPage(1);
    }
  }, [isOpen, forceSource, fuente]);

  useEffect(() => {
    if (isOpen && lockLevelId) {
      setLevelId(String(lockLevelId));
      setComponentId("");
      setPage(1);
    }
  }, [isOpen, lockLevelId]);

  useEffect(() => {
    if (!isOpen || (fuente !== "estructura_preguntas")) return;
    (async () => {
      try {
        const meta = await browseStructureMeta();
        setNiveles(meta.niveles || []);
        setModulos(meta.modulos || []);
        setComponentes(meta.componentes || []);
      } catch { /* noop */ }
    })();
  }, [isOpen, fuente, browseStructureMeta]);

  const modulosFiltrados = useMemo(
    () => modulos.filter(m => !levelId || String(m.nivel_id) === String(levelId)),
    [modulos, levelId]
  );
  const componentesFiltrados = useMemo(
    () => componentes.filter(c => {
      if (levelId && String(c.nivel_id) !== String(levelId)) return false;
      if (moduleId && String(c.parent_id || c.modulo_id) !== String(moduleId)) return false;
      return true;
    }),
    [componentes, levelId, moduleId]
  );

  useEffect(() => {
    setModuleId("");
    setComponentId("");
    setPage(1);
  }, [levelId]);

  // Helpers
  const ensureObj = (v) => {
    if (!v) return null;
    if (typeof v === "string") { try { return JSON.parse(v); } catch { return null; } }
    return (typeof v === "object") ? v : null;
  };

  const exclSet = useMemo(() => new Set((excludeIds || []).map(Number)), [excludeIds]);

  // Carga de resultados
  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        setLoading(true); setErr(null);

        const useFuente = forceSource || fuente;
        if (useFuente === "estructura_preguntas") {
          const params = {
            page, limit, search, tipo,
            nivel: dificultad,
            ...(lockLevelId ? { levelId: lockLevelId } : (levelId ? { levelId } : {})),
            ...(moduleId ? { moduleId } : {}),
          };

          const res = await browseStructureQuestions(params);
          let items = res.items || res.data || [];

          // No filtramos multimedia: mostramos como venga la pregunta
          if (exclSet.size) items = items.filter(q => !exclSet.has(Number(q.id)));

          setRows(items);
          setTotal(res.total || res.count || items.length || 0);
        } else {
          // En “modo test de nivel” no permitimos juegos
          if (lockLevelId || forceSource) {
            setRows([]); setTotal(0);
          } else {
            const params = { page, limit, search, tipo, nivel: dificultad, /* juegoId: gameId */ };
            const res = await browseGameItemQuestions(params);
            const items = res.items || res.data || [];
            setRows(items);
            setTotal(res.total || res.count || items.length || 0);
          }
        }
      } catch (e) {
        setErr(e?.message || "No se pudo cargar");
        setRows([]); setTotal(0);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen, fuente, page, limit, search, tipo, dificultad,
    levelId, moduleId,
    browseStructureQuestions, browseGameItemQuestions,
    forceSource, lockLevelId, excludeIds
  ]);

  // Ordenamiento cliente
  const sortedRows = useMemo(() => {
    const c = [...rows];
    const dir = (sortDir === "asc") ? 1 : -1;
    c.sort((a, b) => {
      const pick = (r) => {
        switch (sortBy) {
          case "tipo": return r.tipo_pregunta || "";
          case "dificultad": return r.nivel_dificultad || "";
          case "puntos": return Number(r.puntos ?? 0);
          case "nivel": return r.nivel_orden ?? 0;
          case "modulo": return r.modulo_orden ?? 0;
          default: return Number(r.id ?? 0);
        }
      };
      const va = pick(a), vb = pick(b);
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
    return c;
  }, [rows, sortBy, sortDir]);

  const toggleSort = (key) => {
    if (sortBy === key) setSortDir(d => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(key); setSortDir("asc"); }
  };

  // Selección
  const lastClickedIndex = useRef(null);
  const toggleOne = (id, rowIndex, shiftKey) => {
    if (mode === "pool") return; // en pool no seleccionamos IDs sueltos
    const nid = Number(id);
    const next = new Set(selected);
    if (shiftKey && lastClickedIndex.current != null) {
      const start = Math.min(lastClickedIndex.current, rowIndex);
      const end = Math.max(lastClickedIndex.current, rowIndex);
      for (let i = start; i <= end; i++) next.add(Number(sortedRows[i].id));
    } else {
      if (next.has(nid)) next.delete(nid); else next.add(nid);
      lastClickedIndex.current = rowIndex;
    }
    setSelected(next);
  };
  const clearSelection = () => setSelected(new Set());

  // Preview helpers
  const parseOptionsForPreview = (q) => {
    const op = ensureObj(q?.opciones) || {};
    const arr = Array.isArray(op?.opciones) ? op.opciones
      : Array.isArray(op?.items) ? op.items
        : Array.isArray(q?.opciones) ? q.opciones
          : [];
    return arr.slice(0, 4).map((o, i) => ({
      texto: o?.texto ?? o?.label ?? String(o?.value ?? `Opción ${i + 1}`),
      media: o?.media || null
    }));
  };
  const getQuestionMedia = (q) => {
    const op = ensureObj(q?.opciones) || {};
    return q?.media || op?.media || null; // { type: 'image'|'audio', url, alt?, caption? }
  };

  // Confirmar — aquí se dispara el “clonado” hacia el padre
  const handleConfirm = () => {
    const useFuente = (forceSource || fuente);
    if (mode === "pool") {
      const scopeId = scopeType === "modulo" ? moduleId : componentId;
      if (!scopeId) { alert(`Selecciona un ${scopeType} para crear el pool.`); return; }
      if (!cantidad || Number(cantidad) <= 0) { alert("Indica una cantidad válida (> 0)."); return; }

      const criterios = {};
      if (tipo) criterios.tipo = [tipo];
      if (dificultad) criterios.nivel = [dificultad];
      // 👉 ya NO enviamos sin_multimedia

      onConfirm({
        mode: "pool",
        fuente: useFuente,
        estructura_id: Number(scopeId),
        scope: scopeType,            // 'modulo' | 'componente'
        include_subtree: includeSubtree,
        cantidad: Number(cantidad),
        criterios,
        examId,
      });
      clearSelection();
      return;
    }

    // Individual
    const ids = [...selected];
    if (!ids.length) return onClose();
    onConfirm({ mode: "individual", fuente: useFuente, ids, examId });
    clearSelection();
  };

  const clearAndClose = () => { clearSelection(); onClose(); };

  if (!isOpen) return null;

  return (
    <div style={overlay}>
      <div style={modal}>
        {/* Header */}
        <div style={header}>
          <strong>Seleccionar preguntas</strong>
          <button onClick={clearAndClose} style={btnClose}>Cerrar ✕</button>
        </div>

        {/* Mode + fuente */}
        <div style={segmentedWrap}>
          <div style={segmented}>
            <button onClick={() => setMode("individual")} style={{ ...segItem, ...(mode === "individual" ? segItemActive : {}) }}>
              Individual
            </button>
            <button onClick={() => setMode("pool")} style={{ ...segItem, ...(mode === "pool" ? segItemActive : {}) }}>
              Pool (random)
            </button>
          </div>

          {!forceSource ? (
            <select value={fuente} onChange={(e) => { setFuente(e.target.value); setPage(1); }} style={inp} title="Fuente">
              <option value="estructura_preguntas">Preguntas</option>
              <option value="juego_item" disabled={!!lockLevelId}>Juegos</option>
            </select>
          ) : (
            <input value="Preguntas" disabled style={{ ...inp, opacity: .7, maxWidth: 220 }} />
          )}
        </div>

        {/* Filtros */}
        <div style={filters}>
          <input
            placeholder="Buscar…"
            value={searchDraft}
            onChange={(e) => { setSearchDraft(e.target.value); setPage(1); }}
            style={{ ...inp, minWidth: 220 }}
          />
          <select value={tipo} onChange={(e) => { setTipo(e.target.value); setPage(1); }} style={inp}>
            <option value="">Tipo (todos)</option>
            <option value="seleccion_multiple">seleccion_multiple</option>
            <option value="verdadero_falso">verdadero_falso</option>
            <option value="respuesta_corta">respuesta_corta</option>
            <option value="completar">completar</option>
            <option value="ordenamiento">ordenamiento</option>
            <option value="emparejamiento">emparejamiento</option>
          </select>
          <select value={dificultad} onChange={(e) => { setDificultad(e.target.value); setPage(1); }} style={inp}>
            <option value="">Dificultad (todas)</option>
            <option value="facil">facil</option>
            <option value="medio">medio</option>
            <option value="dificil">dificil</option>
          </select>

          <select
            value={levelId}
            onChange={(e) => setLevelId(e.target.value)}
            style={inp}
            disabled={!!lockLevelId}
            title="Nivel"
          >
            {lockLevelId ? (
              <option value={lockLevelId}>Nivel {lockLevelId}</option>
            ) : (
              <>
                <option value="">Nivel (todos)</option>
                {niveles.map(n => <option key={n.id} value={n.id}>{n.nombre || `Nivel ${n.orden ?? n.id}`}</option>)}
              </>
            )}
          </select>

          <select value={moduleId} onChange={(e) => { setModuleId(e.target.value); setPage(1); }} style={inp} title="Módulo">
            <option value="">Módulo (todos)</option>
            {modulosFiltrados.map(m => <option key={m.id} value={m.id}>{m.nombre || `Módulo ${m.orden ?? m.id}`}</option>)}
          </select>
        </div>

        {/* Zona extra para Pool */}
        {mode === "pool" && (
          <div style={poolBar}>
            <span style={{ color: "#6b7280" }}>Ámbito:</span>
            <select value={scopeType} onChange={e => { setScopeType(e.target.value); setComponentId(""); }} style={inpSm}>
              <option value="modulo">Módulo</option>
              <option value="componente">Componente</option>
            </select>

            {scopeType === "modulo" ? (
              <select value={moduleId} onChange={e => { setModuleId(e.target.value); setComponentId(""); }} style={inpLg} title="Módulo">
                <option value="">Módulo (elige uno)</option>
                {modulosFiltrados.map(m => <option key={m.id} value={m.id}>{m.nombre || `Módulo ${m.orden ?? m.id}`}</option>)}
              </select>
            ) : (
              <select value={componentId} onChange={e => setComponentId(e.target.value)} style={inpLg} title="Componente">
                <option value="">Componente (elige uno)</option>
                {componentesFiltrados.map(c => <option key={c.id} value={c.id}>{c.nombre || `Comp. ${c.orden ?? c.id}`}</option>)}
              </select>
            )}

            <input
              type="number"
              min={1}
              value={cantidad}
              onChange={e => setCantidad(e.target.value)}
              style={inpSm}
              title="Cantidad aleatoria"
              placeholder="Cantidad"
            />

            <label>
              <input type="checkbox" checked={includeSubtree} onChange={e => setIncludeSubtree(e.target.checked)} />
              <span>Incluir descendencia</span>
            </label>
          </div>
        )}

        {/* Toolbar listado */}
        <div style={toolbar}>
          <span style={{ color: "#6b7280" }}>
            {loading ? "Cargando…" : `Resultados: ${total}`}
            {err ? <span style={{ color: "#ef4444" }}> • {err}</span> : null}
          </span>

          <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button disabled={page <= 1 || loading} onClick={() => setPage(p => Math.max(1, p - 1))} style={btnNav}>‹</button>
            <div style={{ padding: "6px 10px" }}>Página {page}/{totalPages}</div>
            <button disabled={page >= totalPages || loading} onClick={() => setPage(p => p + 1)} style={btnNav}>›</button>
          </div>
        </div>

        {/* Tabla */}
        <div style={{ overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#fafafa" }}>
                <Th width={46} />
                <Th onClick={() => toggleSort("id")}>Pregunta {sortIcon(sortBy, sortDir, "id")}</Th>
                <Th onClick={() => toggleSort("tipo")} width={160}>Tipo {sortIcon(sortBy, sortDir, "tipo")}</Th>
                <Th onClick={() => toggleSort("dificultad")} width={130}>Dificultad {sortIcon(sortBy, sortDir, "dificultad")}</Th>
                <Th onClick={() => toggleSort("puntos")} width={90}>Puntos {sortIcon(sortBy, sortDir, "puntos")}</Th>
                <Th onClick={() => toggleSort("nivel")} width={90}>Nivel {sortIcon(sortBy, sortDir, "nivel")}</Th>
                <Th onClick={() => toggleSort("modulo")} width={100}>Módulo {sortIcon(sortBy, sortDir, "modulo")}</Th>
                <Th width={120}>Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                [...Array(5)].map((_, i) => (
                  <tr key={`sk_${i}`}><td colSpan={8} style={skeletonRow}> </td></tr>
                ))
              )}
              {!loading && !sortedRows.length && (
                <tr><td colSpan={8} style={emptyCell}>Sin resultados</td></tr>
              )}
              {!loading && sortedRows.map((r, idx) => {
                const id = Number(r.id);
                const checked = selected.has(id);
                const disabled = (mode === "pool");
                const optsPrev = parseOptionsForPreview(r);
                const isPreview = previewId === id;

                return (
                  <>
                    <tr key={id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                      <td style={tdCenter}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => toggleOne(id, idx, e?.shiftKey)}
                          disabled={disabled}
                        />
                      </td>
                      <td style={{ ...td, maxWidth: 560 }}>
                        <div style={{ fontWeight: 600, color: "#111827" }}>{r.pregunta}</div>
                        {r.explicacion && <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>{r.explicacion}</div>}
                      </td>
                      <td style={tdCenter}>{r.tipo_pregunta}</td>
                      <td style={tdCenter}>{r.nivel_dificultad || "—"}</td>
                      <td style={tdCenter}>{r.puntos}</td>
                      <td style={tdCenter}>{r.nivel_orden || "—"}</td>
                      <td style={tdCenter}>{r.modulo_orden || "—"}</td>
                      <td style={tdCenter}>
                        <button onClick={() => setPreviewId(p => p === id ? null : id)} style={btnGhost}>
                          {isPreview ? "Ocultar" : "Vista previa"}
                        </button>
                      </td>
                    </tr>
                    {isPreview && (
                      <tr>
                        <td />
                        <td colSpan={7} style={{ padding: 12, background: "#fbfdff", borderBottom: "1px solid #eef2f7" }}>
                          <PreviewBlock q={r} optsPrev={optsPrev} toAbsoluteUrl={toAbsoluteUrl} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={footer}>
          {mode === "individual" && selected.size > 0 && (
            <div style={selectedBar}>
              <span><b>{selected.size}</b> seleccionada(s)</span>
              <button onClick={clearSelection}>Limpiar</button>
            </div>
          )}
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button onClick={clearAndClose} style={btnLight}>Cancelar</button>
            <button onClick={handleConfirm} style={btnPrimary}>
              {mode === "pool" ? "Importar pool" : "Importar"}
            </button>
          </div>
        </div>
      </div>
    </div >
  );
}

/* ========================= Subcomponentes ========================= */
function PreviewBlock({ q, optsPrev, toAbsoluteUrl }) {
  const op = (typeof q.opciones === "string" ? safeJSON(q.opciones) || {} : (q.opciones || {}));
  const media = q?.media || op?.media || null;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.2fr .8fr", gap: 12, alignItems: "start" }}>
      <div>
        <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>Enunciado</div>
        <div style={{ padding: 10, border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
          {q.pregunta}
        </div>

        {!!optsPrev?.length && (
          <>
            <div style={{ fontSize: 13, color: "#6b7280", margin: "10px 0 6px" }}>Opciones (muestra)</div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {optsPrev.map((o, i) => (
                <li key={i} style={{ color: "#374151" }}>
                  <span>{o.texto}</span>
                  {o.media ? (
                    <div style={{ marginTop: 6 }}>
                      <RenderMedia media={o.media} toAbsoluteUrl={toAbsoluteUrl} compact />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div>
        <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>Multimedia del enunciado</div>
        <div style={{ padding: 10, border: "1px dashed #e5e7eb", borderRadius: 8, background: "#fff" }}>
          {!media ? <span style={{ color: "#9ca3af" }}>— sin multimedia —</span> : (
            <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} />
          )}
        </div>
      </div>
    </div>
  );
}

function RenderMedia({ media, toAbsoluteUrl, compact }) {
  if (!media?.type || !media?.url) return null;
  const src = toAbsoluteUrl(media.url);
  if (!src) return null;

  if (media.type === "audio") {
    return (
      <figure style={{ margin: compact ? "4px 0" : "6px 0 12px" }}>
        <audio controls src={src} style={{ width: "100%" }} />
        {media.caption ? <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{media.caption}</figcaption> : null}
      </figure>
    );
  }
  // default image
  return (
    <figure style={{ margin: compact ? "4px 0" : "6px 0 12px" }}>
      <img
        src={src}
        alt={media.alt || "Imagen"}
        style={{ maxWidth: compact ? 220 : "100%", borderRadius: 8, border: "1px solid #e5e7eb" }}
      />
      {media.caption ? <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{media.caption}</figcaption> : null}
    </figure>
  );
}

/* ========================= Helpers UI ========================= */
function Th({ children, onClick, width }) {
  return (
    <th
      style={{ padding: 10, textAlign: "left", fontWeight: 700, color: "#374151", cursor: onClick ? "pointer" : "default", width }}
      onClick={onClick}
    >
      {children}
    </th>
  );
}

function sortIcon(activeBy, dir, me) {
  if (activeBy !== me) return null;
  return <span style={{ marginLeft: 6, opacity: .6 }}>{dir === "asc" ? "▲" : "▼"}</span>;
}

const safeJSON = (v) => { try { return JSON.parse(v); } catch { return null; } };

/* ========================= Estilos ========================= */
const overlay = { position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 };
const modal = { background: "#fff", borderRadius: 14, width: "min(1050px,95vw)", maxHeight: "92vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 18px 60px rgba(0,0,0,.2)" };
const header = { padding: 12, borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" };
const btnClose = { padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer" };

const segmentedWrap = { display: "flex", gap: 12, alignItems: "center", padding: "12px 12px 0 12px" };
const segmented = { display: "inline-flex", background: "#f3f4f6", padding: 4, borderRadius: 999, border: "1px solid #e5e7eb" };
const segItem = { padding: "8px 12px", borderRadius: 999, border: "none", background: "transparent", cursor: "pointer", fontWeight: 700, color: "#374151" };
const segItemActive = { background: "#fff", boxShadow: "0 1px 0 rgba(0,0,0,.04)", border: "1px solid #e5e7eb" };

const filters = { padding: 12, display: "grid", gridTemplateColumns: "1fr 200px 200px 180px 220px", gap: 8, alignItems: "center" };
const poolBar = { padding: "4px 12px 12px", display: "flex", gap: 8, alignItems: "center", borderTop: "1px dashed #f3f4f6" };
const toolbar = { padding: 12, borderTop: "1px solid #f6f6f6", borderBottom: "1px solid #f6f6f6", display: "flex", gap: 8, alignItems: "center" };

const inp = { padding: 10, borderRadius: 10, border: "2px solid #e5e7eb", fontSize: 14, width: "100%", background: "#fff" };
const inpSm = { ...inp, width: 120 };
const inpLg = { ...inp, minWidth: 260 };

const td = { padding: 10, verticalAlign: "top" };
const tdCenter = { ...td, textAlign: "center" };
const btnNav = { padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer" };
const btnLight = { padding: "8px 14px", borderRadius: 10, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" };
const btnPrimary = { padding: "8px 14px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#2196F3,#1976D2)", color: "#fff", fontWeight: 700, cursor: "pointer" };
const btnGhost = { padding: "6px 10px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer" };

const footer = { padding: 12, display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid #eee" };
const selectedBar = { padding: "8px 12px", background: "#eef2ff", color: "#1e3a8a", borderRadius: 8, border: "1px solid #dbeafe", display: "flex", alignItems: "center", gap: 10 };

const skeletonRow = { padding: 12, height: 42, background: "linear-gradient(90deg,#fafafa,#f2f2f2,#fafafa)", backgroundSize: "200% 100%", animation: "shimmer 1.2s infinite" };
const emptyCell = { padding: 16, textAlign: "center", color: "#6b7280" };
