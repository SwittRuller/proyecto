// CloneQuestionPicker.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useFuncion } from "../../../context/FuncionContext";
import { useCourseStructure } from "../../../context/CourseStructureContext";

export default function CloneQuestionPicker({
  isOpen,
  onClose,
  onConfirm,
  forceSource,        // compat
  lockLevelId,        // id del nivel
  noImagesOnly,       // ignorado
  excludeIds = [],
  examId,
  cursoId,
  cursoTipo
}) {
  const {
    browseStructureQuestions,
    browseStructureMeta,
    // 🆕 bancos:
    getCourseBanks,
    getBankQuestions,
  } = useFuncion();
  const { toAbsoluteUrl } = useCourseStructure();

  // fuente dinámica según modo (estructura vs banco)
  const [fuenteActual, setFuenteActual] = useState("estructura_preguntas");

  // ===== Estado de filtros comunes =====
  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("");
  const [dificultad, setDificultad] = useState("");

  // Meta estructura
  const [niveles, setNiveles] = useState([]);
  const [modulos, setModulos] = useState([]);
  const [componentes, setComponentes] = useState([]);

  // 🆕 Bancos (para examen_solo)
  const [banks, setBanks] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState("");

  // Selección de navegación (estructura)
  const [levelId, setLevelId] = useState(lockLevelId ? String(lockLevelId) : "");
  const [moduleId, setModuleId] = useState("");
  const [componentId, setComponentId] = useState("");

  // Paginación y listado
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);

  // Selección y modo
  const [selected, setSelected] = useState(new Set());
  const [mode, setMode] = useState("individual"); // 'individual' | 'pool'
  const [cantidad, setCantidad] = useState(10);

  // Preview
  const [previewId, setPreviewId] = useState(null);

  // Orden
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("asc");
  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit]);

  // Debounce búsqueda
  const [searchDraft, setSearchDraft] = useState("");
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => setSearch(searchDraft.trim()), 350);
    return () => clearTimeout(t);
  }, [searchDraft, isOpen]);

  // Bloqueo de nivel
  useEffect(() => {
    if (isOpen && lockLevelId) {
      setLevelId(String(lockLevelId));
      setModuleId("");
      setComponentId("");
      setPage(1);
    }
  }, [isOpen, lockLevelId]);

  // Cargar meta (niveles, módulos, componentes)
  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        const meta = await browseStructureMeta(cursoId);
        setNiveles(meta.niveles || []);
        setModulos(meta.modulos || []);
        setComponentes(meta.componentes || []);
      } catch { /* noop */ }
    })();
  }, [isOpen, browseStructureMeta, cursoId]);

  // examen_solo si la meta viene sin niveles
  const isExamSolo = cursoTipo === "examen_solo";

  // 🆕 ajustar fuente según tipo de curso
  useEffect(() => {
    setFuenteActual(isExamSolo ? "banco_preguntas" : "estructura_preguntas");
  }, [isExamSolo]);

  // 🆕 Cargar bancos cuando se abra (si hay curso)
  useEffect(() => {
    if (!isOpen || !cursoId) return;
    (async () => {
      try {
        const list = await getCourseBanks(cursoId);
        setBanks(Array.isArray(list) ? list : []);
        if (!selectedBankId && Array.isArray(list) && list.length) {
          setSelectedBankId(String(list[0].id));
        }
      } catch { /* noop */ }
    })();
  }, [isOpen, cursoId, getCourseBanks]);

  // ===== Getters tolerantes para IDs =====
  const getNivelId = (o) => o == null ? "" : String(o.nivel_id ?? o.nivelId ?? o.level_id ?? o.levelId ?? "");
  const getModuloId = (o) => o == null ? "" : String(o.modulo_id ?? o.moduloId ?? o.parent_id ?? o.parentId ?? "");

  // ===== Derivados por selección =====
  const modulosFiltrados = useMemo(
    () => modulos.filter(m => !levelId || getNivelId(m) === String(levelId)),
    [modulos, levelId]
  );

  const componentesFiltrados = useMemo(
    () => componentes.filter(c => {
      const nivOk = !levelId || getNivelId(c) === String(levelId);
      const modOk = !moduleId || getModuloId(c) === String(moduleId);
      return nivOk && modOk;
    }),
    [componentes, levelId, moduleId]
  );

  // ===== UX específicas por modo =====
  useEffect(() => {
    if (mode === "pool") { setSearchDraft(""); setSearch(""); }
  }, [mode]);

  // Reset al cambiar nivel
  useEffect(() => {
    setModuleId("");
    setComponentId("");
    setPage(1);
  }, [levelId]);

  // Reset al cambiar módulo
  useEffect(() => {
    setComponentId("");
    setPage(1);
  }, [moduleId]);

  // Autoseleccionar componente si hay exactamente uno
  useEffect(() => {
    if (!!moduleId && componentesFiltrados.length === 1) {
      setComponentId(String(componentesFiltrados[0].id));
    }
  }, [moduleId, componentesFiltrados]);

  // ===== Helpers =====
  const ensureObj = (v) => {
    if (!v) return null;
    if (typeof v === "string") { try { return JSON.parse(v); } catch { return null; } }
    return (typeof v === "object") ? v : null;
  };
  const exclSet = useMemo(() => new Set((excludeIds || []).map(Number)), [excludeIds]);

  // ===== Carga de resultados =====
  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        setLoading(true); setErr(null);

        if (isExamSolo) {
          // --- por Banco ---
          if (!selectedBankId) {
            setRows([]); setTotal(0);
            return;
          }
          const res = await getBankQuestions(
            cursoId,
            Number(selectedBankId),
            { page, limit, search, tipo, nivel: dificultad }
          );
          let items = res?.items || res?.questions || res?.preguntas || res?.data || [];
          if (exclSet.size) items = items.filter(q => !exclSet.has(Number(q.id)));
          setRows(items);
          setTotal(Number(res?.total || res?.count || items.length || 0));
        } else {
          // --- por Estructura ---
          const params = {
            page, limit, search, tipo,
            nivel: dificultad,
            ...(lockLevelId ? { levelId: lockLevelId } : (levelId ? { levelId } : {})),
            ...(moduleId ? { moduleId } : {}),
            ...(componentId ? { componentId } : {}),
            ...(cursoId !== undefined ? { cursoId } : {}),
          };
          const res = await browseStructureQuestions(params);
          let items = res.items || res.data || [];
          if (exclSet.size) items = items.filter(q => !exclSet.has(Number(q.id)));
          setRows(items);
          setTotal(res.total || res.count || items.length || 0);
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
    isOpen, page, limit, search, tipo, dificultad,
    levelId, moduleId, componentId,
    browseStructureQuestions, lockLevelId, excludeIds,
    // 🆕 bancos:
    isExamSolo, selectedBankId, getBankQuestions, cursoId
  ]);

  // si estamos en examen_solo y sort apunta a 'nivel' o 'modulo', reset a 'id'
  useEffect(() => {
    if (isExamSolo && (sortBy === 'nivel' || sortBy === 'modulo')) {
      setSortBy('id'); setSortDir('asc');
    }
  }, [isExamSolo, sortBy]);

  // ===== Ordenamiento cliente =====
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

  // ===== Selección (solo en individual) =====
  const lastClickedIndex = useRef(null);
  const toggleOne = (id, rowIndex, shiftKey) => {
    if (mode === "pool") return;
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

  // ===== Preview helpers =====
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

  // ===== Confirmar =====
  const handleConfirm = () => {
    if (mode === "pool") {
      if (isExamSolo) {
        if (!selectedBankId) { alert("Selecciona un banco para crear el pool."); return; }
        if (!cantidad || Number(cantidad) <= 0) { alert("Indica una cantidad válida (> 0)."); return; }
        const criterios = {};
        if (tipo) criterios.tipo = [tipo];
        if (dificultad) criterios.nivel = [dificultad];

        onConfirm({
          mode: "pool",
          fuente: "banco_preguntas",
          bank_id: Number(selectedBankId),
          scope: "banco",
          include_subtree: false,
          cantidad: Number(cantidad),
          criterios,
          examId,
          cursoId,
        });
        clearSelection();
        return;
      }

      // Estructura (como lo tenías)
      if (!moduleId) { alert("Selecciona un módulo para crear el pool (puedes refinar por componente después)."); return; }
      if (!cantidad || Number(cantidad) <= 0) { alert("Indica una cantidad válida (> 0)."); return; }

      const criterios = {};
      if (tipo) criterios.tipo = [tipo];
      if (dificultad) criterios.nivel = [dificultad];

      const scopeType = componentId ? "componente" : "modulo";
      const scopeId = componentId || moduleId;

      onConfirm({
        mode: "pool",
        fuente: "estructura_preguntas",
        estructura_id: Number(scopeId),
        scope: scopeType,         // 'modulo' | 'componente'
        include_subtree: true,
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

    if (isExamSolo) {
      onConfirm({ mode: "individual", fuente: "banco_preguntas", ids, bank_id: selectedBankId ? Number(selectedBankId) : undefined, examId, cursoId });
    } else {
      onConfirm({ mode: "individual", fuente: "estructura_preguntas", ids, examId });
    }
    clearSelection();
  };

  // ===== UI =====
  if (!isOpen) return null;

  // En Pool quitamos Buscar y selects de estructura de la fila de filtros
  const filtersCols = isExamSolo
    ? (mode === "pool" ? "200px 200px" : "1fr 200px 200px 260px") // + Banco en individual
    : (mode === "pool" ? "200px 200px 180px" : "1fr 200px 200px 180px 220px 220px");

  const contextLabel = (() => {
    if (isExamSolo) {
      if (selectedBankId) return "Mostrando: banco seleccionado";
      return "Selecciona un banco";
    }
    if (componentId) return "Mostrando: componente seleccionado (y su descendencia)";
    if (moduleId) return "Mostrando: todas las preguntas del módulo";
    if (levelId) return "Mostrando: todas las preguntas del nivel";
    return "Mostrando: todas las preguntas";
  })();

  return (
    <div style={overlay}>
      <div style={modal}>
        {/* Header */}
        <div style={header}>
          <strong>Seleccionar preguntas</strong>
          <button onClick={() => { clearSelection(); onClose(); }} style={btnClose}>Cerrar ✕</button>
        </div>

        {/* Segmentos de modo */}
        <div style={segmentedWrap}>
          <div style={segmented}>
            <button onClick={() => setMode("individual")} style={{ ...segItem, ...(mode === "individual" ? segItemActive : {}) }}>
              Individual
            </button>
            <button onClick={() => setMode("pool")} style={{ ...segItem, ...(mode === "pool" ? segItemActive : {}) }}>
              Pregunta aleatoria
            </button>
          </div>
        </div>

        {/* Filtros superiores */}
        <div style={{ ...filters, gridTemplateColumns: filtersCols }}>
          {mode !== "pool" && (
            <input
              placeholder="Buscar…"
              value={searchDraft}
              onChange={(e) => { setSearchDraft(e.target.value); setPage(1); }}
              style={{ ...inp, minWidth: 220 }}
            />
          )}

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

          {/* Estructura: Nivel en fila de filtros */}
          {!isExamSolo && (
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
          )}

          {/* 🆕 examen_solo: Banco en INDIVIDUAL dentro de la fila de filtros */}
          {isExamSolo && mode !== "pool" && (
            <select
              value={selectedBankId}
              onChange={(e) => { setSelectedBankId(e.target.value); setPage(1); }}
              style={inp}
              title="Banco de preguntas"
            >
              {banks.length === 0
                ? <option value="" disabled>— Sin bancos —</option>
                : banks.map(b => <option key={b.id} value={b.id}>{b.nombre} ({b.preguntas_count ?? 0})</option>)
              }
            </select>
          )}

          {/* En INDIVIDUAL (estructura) mostramos Módulo/Componente en la fila */}
          {!isExamSolo && mode !== "pool" && (
            <>
              <select
                value={moduleId}
                onChange={(e) => { setModuleId(e.target.value); setPage(1); }}
                style={inp}
                title="Módulo"
              >
                <option value="">Módulo (todos)</option>
                {modulosFiltrados.length === 0
                  ? <option value="" disabled>— No hay módulos para el nivel —</option>
                  : modulosFiltrados.map(m =>
                    <option key={m.id} value={m.id}>{m.nombre || `Módulo ${m.orden ?? m.id}`}</option>
                  )
                }
              </select>

              <select
                value={componentId}
                onChange={(e) => { setComponentId(e.target.value); setPage(1); }}
                style={inp}
                title="Componente"
                disabled={!moduleId && componentesFiltrados.length > 0}
              >
                <option value="">{moduleId ? "Todos los componentes" : "Componente (elige módulo)"}</option>
                {componentesFiltrados.length === 0
                  ? (moduleId
                    ? <option value="" disabled>— Este módulo no tiene componentes —</option>
                    : null)
                  : componentesFiltrados.map(c =>
                    <option key={c.id} value={c.id}>{c.nombre || `Comp. ${c.orden ?? c.id}`}</option>
                  )
                }
              </select>
            </>
          )}
        </div>

        {/* Barra de navegación específica de POOL */}
        {mode === "pool" && (
          <div style={poolBar}>
            <span style={{ color: "#6b7280" }}>Ámbito:</span>

            {isExamSolo ? (
              <>
                {/* 🆕 Ámbito por Banco */}
                <select
                  value={selectedBankId}
                  onChange={e => setSelectedBankId(e.target.value)}
                  style={inpLg}
                  title="Banco"
                >
                  <option value="">{banks.length ? "Elige un banco" : "— Sin bancos —"}</option>
                  {banks.map(b =>
                    <option key={b.id} value={b.id}>{b.nombre} ({b.preguntas_count ?? 0})</option>
                  )}
                </select>
              </>
            ) : (
              <>
                {/* Estructura (nivel->módulo->componente) */}
                <select
                  value={moduleId}
                  onChange={e => { setModuleId(e.target.value); }}
                  style={inpLg}
                  title="Módulo"
                >
                  <option value="">Módulo (elige uno)</option>
                  {modulosFiltrados.length === 0
                    ? <option value="" disabled>— No hay módulos para el nivel —</option>
                    : modulosFiltrados.map(m =>
                      <option key={m.id} value={m.id}>{m.nombre || `Módulo ${m.orden ?? m.id}`}</option>
                    )
                  }
                </select>

                {!!moduleId && (
                  <select
                    value={componentId}
                    onChange={e => setComponentId(e.target.value)}
                    style={inpLg}
                    title="Refinar por componente (opcional)"
                  >
                    <option value="">Todos los componentes</option>
                    {componentesFiltrados.length === 0
                      ? <option value="" disabled>— Este módulo no tiene componentes —</option>
                      : componentesFiltrados.map(c =>
                        <option key={c.id} value={c.id}>{c.nombre || `Comp. ${c.orden ?? c.id}`}</option>
                      )
                    }
                  </select>
                )}
              </>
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

            <span style={{ fontSize: 13, color: "#6b7280" }}>
              {isExamSolo ? "Fuente: Banco" : "Incluye descendencia: Sí"}
            </span>
          </div>
        )}

        {/* Toolbar listado */}
        <div style={toolbar}>
          <span style={{ color: "#6b7280" }}>
            {loading ? "Cargando…" : `Resultados: ${total}`} • {contextLabel}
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
                {!isExamSolo && <Th onClick={() => toggleSort("nivel")} width={90}>Nivel  {sortIcon(sortBy, sortDir, "nivel")}</Th>}
                {!isExamSolo && <Th onClick={() => toggleSort("modulo")} width={100}>Módulo {sortIcon(sortBy, sortDir, "modulo")}</Th>}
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
                <tr><td colSpan={8} style={emptyCell}>
                  {isExamSolo && !selectedBankId ? "Selecciona un banco" : "Sin resultados"}
                </td></tr>
              )}
              {!loading && sortedRows.flatMap((r, idx) => {
                const id = Number(r.id);
                const checked = selected.has(id);
                const disabled = (mode === "pool");
                const optsPrev = parseOptionsForPreview(r);
                const isPreview = previewId === id;

                const baseCols = [
                  <td key="c0" style={tdCenter}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleOne(id, idx, e?.shiftKey)}
                      disabled={disabled}
                    />
                  </td>,
                  <td key="c1" style={{ ...td, maxWidth: 560 }}>
                    <div style={{ fontWeight: 600, color: "#111827" }}>{r.pregunta}</div>
                    {r.explicacion && <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>{r.explicacion}</div>}
                  </td>,
                  <td key="c2" style={tdCenter}>{r.tipo_pregunta}</td>,
                  <td key="c3" style={tdCenter}>{r.nivel_dificultad || "—"}</td>,
                  <td key="c4" style={tdCenter}>{r.puntos}</td>,
                ];

                if (!isExamSolo) {
                  baseCols.push(
                    <td key="c5" style={tdCenter}>{r.nivel_orden || "—"}</td>,
                    <td key="c6" style={tdCenter}>{r.modulo_orden || "—"}</td>,
                  );
                }

                baseCols.push(
                  <td key="c7" style={tdCenter}>
                    <button onClick={() => setPreviewId(p => p === id ? null : id)} style={btnGhost}>
                      {isPreview ? "Ocultar" : "Vista previa"}
                    </button>
                  </td>
                );

                const rowMain = <tr key={`row-${id}`} style={{ borderBottom: "1px solid #f1f3f4" }}>{baseCols}</tr>;
                const rowsOut = [rowMain];

                const COL_COUNT = isExamSolo ? 6 : 8;
                if (isPreview) {
                  rowsOut.push(
                    <tr key={`preview-${id}`}>
                      <td />
                      <td colSpan={COL_COUNT - 1} style={{ padding: 12, background: "#fbfdff", borderBottom: "1px solid #eef2f7" }}>
                        <PreviewBlock q={r} toAbsoluteUrl={toAbsoluteUrl} optsPrev={optsPrev} />
                      </td>
                    </tr>
                  );
                }
                return rowsOut;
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
            <button onClick={() => { clearSelection(); onClose(); }} style={btnLight}>Cancelar</button>
            <button onClick={handleConfirm} style={btnPrimary}>
              {mode === "pool" ? "Importar pool" : "Importar"}
            </button>
          </div>
        </div>
      </div>
    </div>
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

const filters = { padding: 12, display: "grid", gap: 8, alignItems: "center" };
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
