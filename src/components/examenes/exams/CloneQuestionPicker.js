// CloneQuestionPicker.jsx
import { useEffect, useMemo, useState } from "react";
import { useFuncion } from "../../../context/FuncionContext";

export default function CloneQuestionPicker({
  isOpen,
  onClose,
  onConfirm,
  forceSource,   // "estructura_preguntas"
  lockLevelId,   // id del nivel
  noImagesOnly,  // true => SIN multimedia
  excludeIds = [], // ⬅️ NUEVO: IDs de estructura_preguntas ya elegidos (para ocultarlos)
  examId,
}) {
  const { browseStructureQuestions, browseGameItemQuestions, browseStructureMeta } = useFuncion();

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

  const [gameId, setGameId] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);

  const [selected, setSelected] = useState({});
  const [mode, setMode] = useState("individual"); // ⬅️ NUEVO: 'individual' | 'pool'
  const [scopeType, setScopeType] = useState("modulo"); // ⬅️ NUEVO: 'modulo' | 'componente'
  const [cantidad, setCantidad] = useState(10); // ⬅️ NUEVO
  const [includeSubtree, setIncludeSubtree] = useState(true); // ⬅️ NUEVO
  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit]);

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
      } catch (e) { console.error(e); }
    })();
  }, [isOpen, fuente, browseStructureMeta]);

  const modulosFiltrados = useMemo(
    () => modulos.filter(m => !levelId || String(m.nivel_id) === String(levelId)),
    [modulos, levelId]
  );
  const componentesFiltrados = useMemo( // ⬅️ NUEVO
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

  // ---- NUEVO: parse seguro y detector de multimedia exacto
  const ensureObj = (v) => {
    if (!v) return null;
    if (typeof v === "string") {
      try { return JSON.parse(v); } catch { return null; }
    }
    return v && typeof v === "object" ? v : null;
  };

  const hasAnyImage = (q) => {
    // Caso PROPIO: estructura_preguntas.opciones.media { url, type: 'image' }
    const opt = ensureObj(q?.opciones);
    const media = opt?.media;
    if (media && (media.url || media.type || media.src)) return true;

    // Fallbacks por si más adelante cambian el shape
    if (q?.imagen || q?.imagen_url) return true;
    if (opt?.imagen || opt?.imagen_url) return true;
    if (Array.isArray(q?.medios) && q.medios.length > 0) return true;
    if (Array.isArray(q?.assets) && q.assets.some(a => a?.tipo === "imagen")) return true;
    return false;
  };

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        setLoading(true);
        setErr(null);

        const useFuente = forceSource || fuente;

        if (useFuente === "estructura_preguntas") {
          const params = {
            page, limit, search, tipo,
            nivel: dificultad,
            ...(lockLevelId ? { levelId: lockLevelId } : (levelId ? { levelId } : {})),
            ...(moduleId ? { moduleId } : {})
          };

          const res = await browseStructureQuestions(params);
          let items = res.items || res.data || [];

          // 🔒 Solo SIN multimedia si así se pide
          if (noImagesOnly) items = items.filter(q => !hasAnyImage(q));

          // 🔒 Ocultar preguntas ya agregadas al examen (por id de estructura_preguntas)
          if (Array.isArray(excludeIds) && excludeIds.length) {
            const block = new Set(excludeIds.map(Number));
            items = items.filter(q => !block.has(Number(q.id)));
          }

          setRows(items);
          setTotal(res.total || res.count || items.length || 0);
        } else {
          // En “modo test de nivel” no permitimos juegos
          if (lockLevelId || forceSource) {
            setRows([]);
            setTotal(0);
          } else {
            const params = { page, limit, search, tipo, nivel: dificultad, ...(gameId ? { juegoId: gameId } : {}) };
            const res = await browseGameItemQuestions(params);
            const items = res.items || res.data || [];
            setRows(items);
            setTotal(res.total || res.count || items.length || 0);
          }
        }
      } catch (e) {
        setErr(e?.message || "No se pudo cargar");
        setRows([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen, fuente, page, limit, search, tipo, dificultad,
    levelId, moduleId, gameId,
    browseStructureQuestions, browseGameItemQuestions,
    forceSource, lockLevelId, noImagesOnly, excludeIds
  ]);

  const toggle = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }));

  const clearAndClose = () => {
    setSelected({});
    onClose();
  };

  const handleConfirm = () => {
    const useFuente = (forceSource || fuente);
    if (mode === 'pool') {
      // Validaciones mínimas
      const scopeId = scopeType === 'modulo' ? moduleId : componentId;
      if (!scopeId) {
        alert(`Selecciona un ${scopeType} para crear el pool.`);
        return;
      }
      if (!cantidad || Number(cantidad) <= 0) {
        alert("Indica una cantidad válida (> 0).");
        return;
      }
      const criterios = {};
      if (tipo) criterios.tipo = [tipo];
      if (dificultad) criterios.nivel = [dificultad];
      if (noImagesOnly) criterios.sin_multimedia = true;

      onConfirm({
        mode: 'pool',
        fuente: useFuente,                 // 'estructura_preguntas'
        estructura_id: Number(scopeId),    // módulo o componente
        include_subtree: includeSubtree,   // incluye descendencia (tareas/actividades)
        cantidad: Number(cantidad),        // N random
        criterios,                         // filtros opcionales
      });
      setSelected({});
      return;
    }
    // modo individual
    const ids = Object.keys(selected).filter(k => selected[k]).map(Number);
    if (!ids.length) return onClose();
    onConfirm({ fuente: useFuente, ids });
    setSelected({});
  };

  if (!isOpen) return null;

  const renderModeSwitcher = () => (
    <div style={{ padding: 12, borderBottom: "1px solid #f1f1f1", display: "flex", gap: 12, alignItems: "center" }}>
      <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <input type="radio" checked={mode === 'individual'} onChange={() => setMode('individual')} />
        <span>Individual</span>
      </label>
      <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <input type="radio" checked={mode === 'pool'} onChange={() => setMode('pool')} />
        <span>Pool (random)</span>
      </label>
      {mode === 'pool' && (
        <>
          <span style={{ marginLeft: 8, color: "#6b7280" }}>Ámbito:</span>
          <select value={scopeType} onChange={e => { setScopeType(e.target.value); setComponentId(""); }} style={inp}>
            <option value="modulo">Módulo</option>
            <option value="componente">Componente</option>
          </select>
          {/* Nivel */}
          <select
            value={levelId}
            onChange={e => setLevelId(e.target.value)}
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
          {/* Módulo / Componente */}
          {scopeType === 'modulo' ? (
            <select value={moduleId} onChange={e => { setModuleId(e.target.value); setComponentId(""); }} style={inp} title="Módulo">
              <option value="">Módulo (elige uno)</option>
              {modulosFiltrados.map(m => <option key={m.id} value={m.id}>{m.nombre || `Módulo ${m.orden ?? m.id}`}</option>)}
            </select>
          ) : (
            <select value={componentId} onChange={e => setComponentId(e.target.value)} style={inp} title="Componente">
              <option value="">Componente (elige uno)</option>
              {componentesFiltrados.map(c => <option key={c.id} value={c.id}>{c.nombre || `Comp. ${c.orden ?? c.id}`}</option>)}
            </select>
          )}
          {/* Cantidad */}
          <input
            type="number"
            min={1}
            value={cantidad}
            onChange={e => setCantidad(e.target.value)}
            style={{ ...inp, width: 120 }}
            title="Cantidad aleatoria"
            placeholder="Cantidad"
          />
          {/* Include subtree */}
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={includeSubtree} onChange={e => setIncludeSubtree(e.target.checked)} />
            <span>Incluir descendencia</span>
          </label>
        </>
      )}
    </div>
  );

  const renderFiltersEstructura = () => (
    <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
      {/* Fuente: si está forzada, NO mostrar select */}
      {forceSource ? (
        <input value="Preguntas" disabled style={{ ...inp, opacity: 0.7 }} />
      ) : (
        <select value={fuente} onChange={e => { setFuente(e.target.value); setPage(1); }} style={inp}>
          <option value="estructura_preguntas">Preguntas</option>
          <option value="juego_item">Juegos</option>
        </select>
      )}

      <input placeholder="Buscar texto…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={inp} />

      <select value={tipo} onChange={e => { setTipo(e.target.value); setPage(1); }} style={inp}>
        <option value="">Tipo (todos)</option>
        <option value="seleccion_multiple">seleccion_multiple</option>
        <option value="verdadero_falso">verdadero_falso</option>
        <option value="respuesta_corta">respuesta_corta</option>
        <option value="completar">completar</option>
        <option value="ordenamiento">ordenamiento</option>
        <option value="emparejamiento">emparejamiento</option>
      </select>

      <select value={dificultad} onChange={e => { setDificultad(e.target.value); setPage(1); }} style={inp}>
        <option value="">Dificultad (todas)</option>
        <option value="facil">facil</option>
        <option value="medio">medio</option>
        <option value="dificil">dificil</option>
      </select>

      {/* Nivel: si está bloqueado, lo mostramos fijo y deshabilitado */}
      <select
        value={levelId}
        onChange={e => setLevelId(e.target.value)}
        style={inp}
        disabled={!!lockLevelId} // ⬅️ bloquea edición
      >
        {/* Si está bloqueado, fuerza a solo esa opción */}
        {lockLevelId ? (
          <option value={lockLevelId}>Nivel {lockLevelId}</option>
        ) : (
          <>
            <option value="">Nivel (todos)</option>
            {niveles.map(n => (
              <option key={n.id} value={n.id}>
                {n.nombre ? `${n.nombre}` : `Nivel ${n.orden ?? n.id}`}
              </option>
            ))}
          </>
        )}
      </select>

      {/* Módulo (se filtra por nivel). Si hay lock de nivel, igual permitimos elegir módulo de ese nivel */}
      <select value={moduleId} onChange={e => { setModuleId(e.target.value); setPage(1); }} style={inp}>
        <option value="">Módulo (todos)</option>
        {modulosFiltrados.map(m => (
          <option key={m.id} value={m.id}>
            {m.nombre ? `${m.nombre}` : `Módulo ${m.orden ?? m.id}`}
          </option>
        ))}
      </select>
    </div>
  );

  const renderFiltersJuegos = () => (
    <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
      {/* si está lockeado el modo test de nivel, no mostramos juegos */}
      <input value="Juegos (bloqueado)" disabled style={{ ...inp, opacity: 0.7 }} />
      <input placeholder="Buscar texto…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={inp} />
      <select value={tipo} onChange={e => { setTipo(e.target.value); setPage(1); }} style={inp}>
        <option value="">Tipo (todos)</option>
        <option value="seleccion_multiple">seleccion_multiple</option>
        <option value="verdadero_falso">verdadero_falso</option>
        <option value="respuesta_corta">respuesta_corta</option>
        <option value="completar">completar</option>
        <option value="ordenamiento">ordenamiento</option>
        <option value="emparejamiento">emparejamiento</option>
      </select>
      <select value={dificultad} onChange={e => { setDificultad(e.target.value); setPage(1); }} style={inp}>
        <option value="">Dificultad (todas)</option>
        <option value="facil">facil</option>
        <option value="medio">medio</option>
        <option value="dificil">dificil</option>
      </select>
      <input placeholder="juegoId (bloqueado)" value={gameId} disabled style={{ ...inp, opacity: 0.7 }} />
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 }}>
      <div style={{ background: "#fff", borderRadius: 12, width: "min(1000px,95vw)", maxHeight: "92vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong>Seleccionar preguntas</strong>
          <button onClick={clearAndClose} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff" }}>Cerrar ✕</button>
        </div>

        {renderModeSwitcher()}


        {/* Filtros */}
        {(forceSource || fuente === "estructura_preguntas")
          ? renderFiltersEstructura()
          : renderFiltersJuegos()
        }

        <div style={{ padding: 12, borderTop: "1px solid #f6f6f6", borderBottom: "1px solid #f6f6f6", display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ color: "#6b7280" }}>{loading ? "Cargando…" : `Resultados: ${total}`}</span>
          {err && <span style={{ color: "#ef4444" }}>{err}</span>}
          <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} style={btn}>‹</button>
            <div style={{ padding: "6px 10px" }}>Página {page}/{totalPages}</div>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} style={btn}>›</button>
          </div>
        </div>

        <div style={{ overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#fafafa" }}>
                <th style={th}></th>
                <th style={th}>Pregunta</th>
                <th style={th}>Tipo</th>
                <th style={th}>Dificultad</th>
                <th style={th}>Puntos</th>
                <th style={th}>Nivel</th>
                <th style={th}>Módulo</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                  <td style={tdCenter}>
                    <input
                      type="checkbox"
                      checked={!!selected[r.id]}
                      onChange={() => toggle(r.id)}
                      disabled={mode === 'pool'} // en pool no seleccionamos IDs sueltos
                    />
                  </td>
                  <td style={{ ...td, maxWidth: 560 }}>
                    <div style={{ fontWeight: 600, color: "#111827" }}>{r.pregunta}</div>
                    {r.explicacion && <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>{r.explicacion}</div>}
                  </td>
                  <td style={tdCenter}>{r.tipo_pregunta}</td>
                  <td style={tdCenter}>{r.nivel_dificultad}</td>
                  <td style={tdCenter}>{r.puntos}</td>
                  <td style={tdCenter}>{r.nivel_orden || "—"}</td>
                  <td style={tdCenter}>{r.modulo_orden || "—"}</td>
                </tr>
              ))}
              {!rows.length && !loading && (
                <tr><td colSpan={7} style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Sin resultados</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ padding: 12, display: "flex", justifyContent: "flex-end", gap: 8, borderTop: "1px solid #eee" }}>
          <button onClick={clearAndClose} style={btnLight}>Cancelar</button>
          <button onClick={handleConfirm} style={btnPrimary}>
            {mode === 'pool' ? 'Importar pool' : 'Importar'}
          </button>
        </div>
      </div>
    </div>
  );
}

const inp = { padding: 10, borderRadius: 8, border: "2px solid #e5e7eb", fontSize: 14, width: "100%" };
const th = { padding: 10, textAlign: "left", fontWeight: 700, color: "#374151" };
const td = { padding: 10, verticalAlign: "top" };
const tdCenter = { ...td, textAlign: "center" };
const btn = { padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer" };
const btnLight = { padding: "8px 14px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" };
const btnPrimary = { padding: "8px 14px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#2196F3,#1976D2)", color: "#fff", fontWeight: 700, cursor: "pointer" };
