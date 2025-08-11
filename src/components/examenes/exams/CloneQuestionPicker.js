import { useEffect, useMemo, useState } from "react";
import { useFuncion } from "../../../context/FuncionContext";

export default function CloneQuestionPicker({ isOpen, onClose, onConfirm }) {
  const { browseStructureQuestions, browseGameItemQuestions, browseStructureMeta } = useFuncion();

  const [fuente, setFuente] = useState("estructura_preguntas"); // estructura_preguntas | juego_item
  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("");
  const [dificultad, setDificultad] = useState(""); // facil|medio|dificil

  // Meta para selects
  const [niveles, setNiveles] = useState([]);      // [{id,nombre}]
  const [modulos, setModulos] = useState([]);      // [{id,nombre,nivel_id}]
  const [levelId, setLevelId] = useState("");      // seleccionado
  const [moduleId, setModuleId] = useState("");    // seleccionado

  // Para juego_item (si lo usas)
  const [gameId, setGameId] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);

  const [selected, setSelected] = useState({}); // { id: true }

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit]);

  // Cargar meta (niveles y módulos) al abrir o si la fuente es estructura
  useEffect(() => {
    if (!isOpen || fuente !== "estructura_preguntas") return;
    (async () => {
      try {
        const meta = await browseStructureMeta();
        setNiveles(meta.niveles || []);
        setModulos(meta.modulos || []);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [isOpen, fuente, browseStructureMeta]);

  // Filtrar módulos por nivel elegido
  const modulosFiltrados = useMemo(
    () => modulos.filter(m => !levelId || String(m.nivel_id) === String(levelId)),
    [modulos, levelId]
  );

  // Si cambia nivel, limpia moduleId y vuelve a página 1
  useEffect(() => {
    setModuleId("");
    setPage(1);
  }, [levelId]);

  // Carga de resultados
  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        setLoading(true);
        setErr(null);

        if (fuente === "estructura_preguntas") {
          const params = {
            page, limit,
            search,
            tipo,
            nivel: dificultad,   // ← este es nivel_dificultad
            ...(levelId ? { levelId } : {}),
            ...(moduleId ? { moduleId } : {})
          };
          const res = await browseStructureQuestions(params);
          const items = res.items || res.data || [];
          setRows(items);
          setTotal(res.total || res.count || items.length || 0);
        } else {
          const params = { page, limit, search, tipo, nivel: dificultad, ...(gameId ? { juegoId: gameId } : {}) };
          const res = await browseGameItemQuestions(params);
          const items = res.items || res.data || [];
          setRows(items);
          setTotal(res.total || res.count || items.length || 0);
        }
      } catch (e) {
        setErr(e?.message || "No se pudo cargar");
        setRows([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    })();
  }, [isOpen, fuente, page, limit, search, tipo, dificultad, levelId, moduleId, gameId, browseStructureQuestions, browseGameItemQuestions]);

  const toggle = (id) => setSelected(prev => ({ ...prev, [id]: !prev[id] }));

  const clearAndClose = () => {
    setSelected({});
    onClose();
  };

  const handleConfirm = () => {
    const ids = Object.keys(selected).filter(k => selected[k]).map(Number);
    if (!ids.length) return onClose();
    onConfirm({ fuente, ids });
    setSelected({});
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 }}>
      <div style={{ background: "#fff", borderRadius: 12, width: "min(1000px,95vw)", maxHeight: "92vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: 12, borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong>Seleccionar preguntas</strong>
          <button onClick={clearAndClose} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ddd", background: "#fff" }}>Cerrar ✕</button>
        </div>

        {/* Filtros */}
        {fuente === "estructura_preguntas" ? (
          <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
            <select value={fuente} onChange={e => { setFuente(e.target.value); setPage(1); }} style={inp}>
              <option value="estructura_preguntas">Preguntas</option>
              <option value="juego_item">Juegos</option>
            </select>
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
            {/* Nivel */}
            <select value={levelId} onChange={e => setLevelId(e.target.value)} style={inp}>
              <option value="">Nivel (todos)</option>
              {niveles.map(n => (
                <option key={n.id} value={n.id}>Nivel {n.orden}</option>
              ))}
            </select>
            {/* Módulo (se filtra por nivel) */}
            <select value={moduleId} onChange={e => { setModuleId(e.target.value); setPage(1); }} style={inp}>
              <option value="">Módulo (todos)</option>
              {modulosFiltrados.map(m => (
                <option key={m.id} value={m.id}>Módulo {m.orden}</option>
              ))}
            </select>
          </div>
        ) : (
          <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: 8 }}>
            <select value={fuente} onChange={e => { setFuente(e.target.value); setPage(1); }} style={inp}>
              <option value="estructura_preguntas">estructura_preguntas</option>
              <option value="juego_item">juego_item</option>
            </select>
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
            <input placeholder="juegoId (opcional)" value={gameId} onChange={e => { setGameId(e.target.value); setPage(1); }} style={inp} />
          </div>
        )}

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
                    <input type="checkbox" checked={!!selected[r.id]} onChange={() => toggle(r.id)} />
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
          <button onClick={handleConfirm} style={btnPrimary}>Importar</button>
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
