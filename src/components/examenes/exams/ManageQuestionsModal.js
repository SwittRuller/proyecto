// src/components/examenes/ManageQuestionsModal.jsx
import { useEffect, useState, useCallback } from "react";
import { useFuncion } from "../../../context/FuncionContext";
import ActivityQuestionsModal from "../../ActivityQuestionsModal";
import CloneQuestionPicker from "./CloneQuestionPicker";

export default function ManageQuestionsModal({ exam, onClose }) {
  const {
    fetchExamQuestions,
    addCustomExamQuestion,
    cloneExamQuestion,
    deleteExamQuestion,
    updateExamQuestion,
    createExamQuestionPool,
    // 👇 agrega en tu FuncionContext/Service este método (ver nota más abajo)
    deleteExamRef,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [excludeIds, setExcludeIds] = useState([]);
  const [tab, setTab] = useState("list");

  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState(null);

  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const normalizeQuestions = (resp) => {
    // Compat: si el backend aún devuelve array old-style
    if (Array.isArray(resp)) return resp.map(q => ({ ...q, __kind: 'custom' }));

    const out = [];
    const custom = Array.isArray(resp?.custom) ? resp.custom : [];
    const refs = Array.isArray(resp?.refs) ? resp.refs : [];

    // ===== Helpers =====
    const pluralize = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`;
    const prettyFuente = (f) => {
      switch (String(f || '').toLowerCase()) {
        case 'estructura_preguntas': return 'estructura';
        case 'juego_item': return 'juego';
        case 'banco_preguntas': return 'banco';
        default: return String(f || '');
      }
    };
    const prettyTipo = (t) => {
      switch (String(t || '').toLowerCase()) {
        case 'nivel': return 'Nivel';
        case 'modulo': return 'Módulo';   // con tilde
        case 'componente': return 'Componente';
        case 'tarea': return 'Tarea';
        default: return t || '';
      }
    };

    // Tag prioritario: "(Tipo Orden)" si hay datos; si no, cae a breadcrumb/nombre/curso
    const primaryScopeTag = (r) => {
      const t = r?.estructura_tipo ? prettyTipo(r.estructura_tipo) : null;
      const o = (r?.orden ?? r?.estructura_orden); // acepta cualquiera si cambió el alias
      if (t && Number.isFinite(Number(o))) return `(${t} ${o})`;

      const br = r?.estructura_breadcrumb;
      const nm = r?.estructura_nombre;
      const curso = r?.curso_nombre;
      const fallback = br || nm || curso || '';
      return fallback ? `(${fallback})` : '';
    };

    // ===== custom/materializadas =====
    for (const q of custom) out.push({ ...q, __kind: 'custom' });

    // ===== refs =====
    for (const r of refs) {
      const isPool = r.modo === 'pool';
      const fuenteBonita = prettyFuente(r.fuente);
      const etiquetaScope = primaryScopeTag(r);
      const cant = Number(r.cantidad || 0);

      // Pool: "(Tipo Orden) N preguntas aleatorias"
      // Single: "REF fuente#id (Tipo Orden)" (si hay)
      const preguntaTxt = isPool
        ? `${etiquetaScope ? `${etiquetaScope} ` : ''}${pluralize(cant, 'pregunta')} aleatoria${cant === 1 ? '' : 's'}`
        : `REF ${fuenteBonita}#${r.fuente_id}${etiquetaScope ? ` ${etiquetaScope}` : ''}`;

      out.push({
        id: `ref-${r.id}`,
        ref_id: r.id,
        __kind: 'ref',
        pregunta: preguntaTxt,
        tipo_pregunta: isPool ? 'pool' : 'single',
        nivel_dificultad: '—',
        puntos: isPool ? cant : '—',
        fuente: 'referencia',
        orden: r.ref_orden ?? r.orden ?? null, // usa ref_orden si lo envías así; si no, r.orden
        __raw: r,
      });
    }

    // Ordenar: primero por 'orden' si existe, luego por id
    out.sort((a, b) => (a.orden ?? 1e9) - (b.orden ?? 1e9) || String(a.id).localeCompare(String(b.id)));

    return out;
  };


  const load = useCallback(async () => {
    try {
      setLoading(true);
      setErr(null);
      const resp = await fetchExamQuestions(exam.id);
      // normaliza al array mixto (custom + refs) como antes te pasé
      const normalized = normalizeQuestions(resp);
      console.log(resp)
      setQuestions(normalized);
      // construir set de ids ya usados (estructura_preguntas)
      const exIds = [];
      if (Array.isArray(resp?.custom)) {
        resp.custom.forEach(q => {
          if (q.fuente === 'estructura_preguntas' && q.fuente_id) exIds.push(Number(q.fuente_id));
        });
      }
      if (Array.isArray(resp?.refs)) {
        resp.refs.forEach(r => {
          if (r.modo === 'single' && r.fuente === 'estructura_preguntas' && r.fuente_id) exIds.push(Number(r.fuente_id));
        });
      }
      setExcludeIds([...new Set(exIds)]);
    } catch (e) {
      setErr(e?.message || "No se pudieron cargar las preguntas");
      setQuestions([]);
      setExcludeIds([]);
    } finally {
      setLoading(false);
    }
  }, [exam.id, fetchExamQuestions]);

  useEffect(() => { load(); }, [load]);

  // Crear o actualizar según haya selección
  const handleBuilderSubmit = async (builderPayload) => {
    const payload = {
      pregunta: builderPayload.pregunta ?? builderPayload.nombre, // fallback por si el builder manda 'nombre'
      tipo_pregunta: builderPayload.tipo_pregunta,
      opciones: builderPayload.opciones || {},
      respuesta_correcta: builderPayload.respuesta_correcta || {},
      explicacion: builderPayload.explicacion || null,
      nivel_dificultad: builderPayload.nivel_dificultad || "medio",
      puntos: Number(builderPayload.puntos || 1),
      orden: builderPayload.orden ?? null,
    };

    if (selectedQuestion?.id) {
      // UPDATE
      await updateExamQuestion(exam.id, selectedQuestion.id, payload);
    } else {
      // CREATE
      await addCustomExamQuestion(exam.id, payload);
    }

    await load();
    setIsBuilderOpen(false);
    setSelectedQuestion(null);
    setTab("list");
  };

  const remove = async (row) => {
    if (row.__kind === 'custom') {
      if (!window.confirm("¿Eliminar esta pregunta del examen?")) return;
      await deleteExamQuestion(exam.id, row.id);
    } else {
      if (!window.confirm("¿Eliminar esta referencia del examen?")) return;
      // requiere deleteExamRef en tu service/context
      await deleteExamRef(exam.id, row.ref_id);
    }
    await load();
  };

  // Abrir builder en modo edición (precarga la pregunta)
  const onEdit = (q) => {
    if (q.__kind !== 'custom') return; // no se edita referencias
    setSelectedQuestion({ ...q, nombre: q.pregunta });
    setIsBuilderOpen(true);
  };

  // Clonación por selección múltiple desde el picker
  const handlePickerConfirm = async (payload) => {
    try {
      if (payload?.mode === 'pool') {
        // pásalo tal cual; el service ya normaliza
        await createExamQuestionPool(exam.id, payload);
      } else {
        const { fuente, ids } = payload;
        await Promise.all(ids.map((id) =>
          cloneExamQuestion(exam.id, {
            fuente,
            fuente_id: id,
            // si tu backend lo requiere para banco en clonación individual, deja esta línea:
            ...(fuente === 'banco_preguntas' && payload.bank_id ? { bank_id: payload.bank_id } : {})
          })
        ));
      }
      await load();
      setIsPickerOpen(false);
      setTab("list");
    } catch (e) {
      alert(e?.message || "No se pudieron clonar las preguntas seleccionadas");
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "#fff", borderRadius: 16, padding: 20, width: "min(1100px, 95vw)", maxHeight: "92vh", overflow: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ margin: 0, color: "#2c3e50" }}>Preguntas de: {exam.nombre}</h3>
          <button onClick={onClose} style={{ border: "1px solid #e0e0e0", background: "white", padding: "6px 10px", borderRadius: 8, cursor: "pointer" }}>Cerrar ✕</button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <button onClick={() => setTab("list")} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e0e0e0", background: tab === "list" ? "#E8F5E9" : "white", fontWeight: 700 }}>
            Listado
          </button>
          <button onClick={() => setTab("add")} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e0e0e0", background: tab === "add" ? "#E3F2FD" : "white", fontWeight: 700 }}>
            Agregar
          </button>
        </div>

        {tab === "list" && (
          <div style={{ background: "white", border: "1px solid #eef1f4", borderRadius: 12, overflow: "hidden" }}>
            <div style={{ padding: 12, background: "#f8f9fa", borderBottom: "1px solid #eef1f4" }}>
              {loading ? "Cargando..." : <strong>{questions.length} preguntas</strong>}
              {err && <span style={{ color: "#f44336", marginLeft: 8 }}>{err}</span>}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#fafafa" }}>
                    <th style={{ padding: 10, textAlign: "left" }}>Pregunta</th>
                    <th style={{ padding: 10, textAlign: "center" }}>Tipo</th>
                    <th style={{ padding: 10, textAlign: "center" }}>Dificultad</th>
                    <th style={{ padding: 10, textAlign: "center" }}>Cantidad</th>
                    <th style={{ padding: 10, textAlign: "center" }}>Origen</th>
                    <th style={{ padding: 10, textAlign: "center" }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {questions.map((q) => (
                    <tr key={q.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                      <td style={{ padding: 10, maxWidth: 520 }}>
                        <div style={{ fontWeight: 600, color: "#2c3e50" }}>{q.pregunta}</div>
                        {q.explicacion && (
                          <div style={{ color: "#6c757d", fontSize: 12, marginTop: 4 }}>
                            {q.explicacion}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        {q.tipo_pregunta === "pool" ? "Aleatorias" : q.tipo_pregunta}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>{q.nivel_dificultad}</td>
                      <td style={{ padding: 10, textAlign: "center" }}>{q.puntos}</td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        {q.__kind === 'custom' ? (q.fuente || "custom") : "Referencia"}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        <div style={{ display: "inline-flex", gap: 8 }}>
                          {q.__kind === 'custom' ? (
                            <>
                              <button
                                onClick={() => onEdit(q)}
                                style={{ border: "1px solid #0ea5e9", color: "#0ea5e9", background: "#e0f2fe", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => remove(q)}
                                style={{ border: "1px solid #f44336", color: "#f44336", background: "#FFEBEE", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                              >
                                Eliminar
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                title="Eliminar referencia"
                                onClick={() => remove(q)}
                                style={{ border: "1px solid #f59e0b", color: "#b45309", background: "#FEF3C7", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!questions.length && !loading && (
                    <tr>
                      <td colSpan={6} style={{ padding: 16, textAlign: "center", color: "#6c757d" }}>
                        No hay preguntas en este examen
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "add" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            {/* A) Constructor */}
            <div style={{ border: "1px solid #eef1f4", borderRadius: 12, padding: 16 }}>
              <h4 style={{ marginTop: 0 }}>Crear pregunta/s</h4>
              <p style={{ color: "#6b7280", marginTop: 4 }}>
                Editor visual para tipo, opciones y respuesta.
              </p>
              <button
                onClick={() => { setSelectedQuestion(null); setIsBuilderOpen(true); }}
                style={{ background: "linear-gradient(135deg,#10b981,#059669)", color: "#fff", border: "none", padding: "10px 14px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}
              >
                Abrir
              </button>
            </div>

            {/* B) Clonar desde banco */}
            <div style={{ border: "1px solid #eef1f4", borderRadius: 12, padding: 16 }}>
              <h4 style={{ marginTop: 0 }}>Elegir preguntas existentes</h4>
              <p style={{ color: "#6b7280", marginTop: 4 }}>
                Busca en el banco y selecciona varias preguntas.
              </p>
              <button
                onClick={() => setIsPickerOpen(true)}
                style={{ background: "linear-gradient(135deg,#2196F3,#1976D2)", color: "#fff", border: "none", padding: "10px 14px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}
              >
                Elegir existentes
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Builder modal */}
      <ActivityQuestionsModal
        isOpen={isBuilderOpen}
        onClose={() => { setIsBuilderOpen(false); setSelectedQuestion(null); }}
        parentId={null}
        selectedQuestion={selectedQuestion}
        onSubmit={handleBuilderSubmit}
        onSwitchToAI={() => alert("Luego integramos IA aquí 😄")}
      />
      {console.log(exam)}
      {/* Picker modal */}
      <CloneQuestionPicker
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onConfirm={handlePickerConfirm}
        excludeIds={excludeIds}   // ⬅️ NUEVO: oculta duplicadas
        examId={exam.id}
        cursoId={exam.curso_id}
        cursoTipo={exam.curso_tipo}
      />
    </div>
  );
}
