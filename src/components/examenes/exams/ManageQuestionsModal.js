// src/components/examenes/ManageQuestionsModal.jsx
import { useEffect, useState, useCallback } from "react";
import { useFuncion } from "../../../context/FuncionContext";
import ActivityQuestionsModal from "../../ActivityQuestionsModal";
import CloneQuestionPicker from "./CloneQuestionPicker";
// ⬇️ Importa el contexto (ajusta la ruta si es distinta)
import { useCourseStructure } from "../../../context/CourseStructureContext";
// ⬇️ Fallback opcional al Service (ajusta la ruta si es distinta)
import CourseStructureService from "../../../services/CourseStructureService";

export default function ManageQuestionsModal({ exam, onClose }) {
  const {
    fetchExamQuestions,
    addCustomExamQuestion,
    cloneExamQuestion,
    deleteExamQuestion,
    updateExamQuestion,
    createExamQuestionPool,
    deleteExamRef,
  } = useFuncion();

  const {
    toAbsoluteUrl
  } = useCourseStructure();



  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [excludeIds, setExcludeIds] = useState([]);
  const [tab, setTab] = useState("list");

  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // ===== Helpers de presentación =====
  const pluralize = (n, s, p = s + "s") => `${n} ${n === 1 ? s : p}`;
  const prettyFuente = (f) => {
    switch (String(f || "").toLowerCase()) {
      case "estructura_preguntas":
        return "estructura";
      case "juego_item":
        return "juego";
      case "banco_preguntas":
        return "banco";
      default:
        return String(f || "");
    }
  };
  const prettyTipoNodo = (t) => {
    switch (String(t || "").toLowerCase()) {
      case "nivel":
        return "Nivel";
      case "modulo":
        return "Módulo";
      case "componente":
        return "Componente";
      case "tarea":
        return "Tarea";
      default:
        return t || "";
    }
  };
  const prettyTipoPregunta = (t) => {
    const k = String(t || "").toLowerCase();
    switch (k) {
      case "opcion_multiple":
      case "multiple_choice":
        return "Opción múltiple";
      case "seleccion_multiple":
      case "multiple_select":
        return "Selección múltiple";
      case "verdadero_falso":
      case "vf":
      case "true_false":
        return "Verdadero/Falso";
      case "respuesta_corta":
      case "short_answer":
        return "Respuesta corta";
      case "emparejamiento":
      case "matching":
        return "Emparejamiento";
      default:
        return t || "—";
    }
  };

  // Normalizador: mezcla custom + refs, usando preview ref_* cuando llega
  const normalizeQuestions = (resp) => {
    if (Array.isArray(resp)) return resp.map((q) => ({ ...q, __kind: "custom" }));

    const out = [];
    const custom = Array.isArray(resp?.custom) ? resp.custom : [];
    const refs = Array.isArray(resp?.refs) ? resp.refs : [];

    const primaryScopeTag = (r) => {
      const t = r?.estructura_tipo ? prettyTipoNodo(r.estructura_tipo) : null;
      const o = r?.orden ?? r?.estructura_orden;
      if (t && Number.isFinite(Number(o))) return `(${t} ${o})`;
      const nm = r?.estructura_nombre;
      return nm ? `(${nm})` : "";
    };

    // Custom/materializadas
    for (const q of custom) out.push({ ...q, __kind: "custom" });

    // Referencias
    for (const r of refs) {
      const isPool = r.modo === "pool";
      const hasPreview = r.modo === "single" && r.ref_pregunta;

      if (hasPreview) {
        // Mostrar como pregunta real pero marcada como referencia
        out.push({
          id: `ref-${r.id}`,
          ref_id: r.id,
          __kind: "ref",
          pregunta: r.ref_pregunta,
          tipo_pregunta: r.ref_tipo_pregunta,
          nivel_dificultad: r.ref_nivel_dificultad ?? "—",
          puntos: Number.isFinite(Number(r.ref_puntos)) ? Number(r.ref_puntos) : "—",
          // importante: dejamos fuente legible para la columna "Origen"
          fuente: `Referenciada`,
          orden: r.orden ?? null,
          __raw: r,
          __preview: {
            opciones: r.ref_opciones,
            respuesta_correcta: r.ref_respuesta_correcta,
            explicacion: r.ref_explicacion,
          },
        });
        continue;
      }

      // Sin preview: comportamiento anterior
      const fuenteBonita = prettyFuente(r.fuente);
      const etiquetaScope = primaryScopeTag(r);
      const cant = Number(r.cantidad || 0);
      const preguntaTxt = isPool
        ? `${etiquetaScope ? `${etiquetaScope} ` : ""}${pluralize(cant, "pregunta")} aleatoria${cant === 1 ? "" : "s"}`
        : `REF ${fuenteBonita}#${r.fuente_id}${etiquetaScope ? ` ${etiquetaScope}` : ""}`;

      out.push({
        id: `ref-${r.id}`,
        ref_id: r.id,
        __kind: "ref",
        pregunta: preguntaTxt,
        tipo_pregunta: isPool ? "pool" : "single",
        nivel_dificultad: "—",
        puntos: isPool ? cant : '—',
        fuente: "Referenciada",
        orden: r.orden ?? null,
        __raw: r,
        cantidad: isPool ? cant : null,
      });
    }

    out.sort(
      (a, b) => (a.orden ?? 1e9) - (b.orden ?? 1e9) || String(a.id).localeCompare(String(b.id))
    );

    return out;
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setErr(null);
      const resp = await fetchExamQuestions(exam.id);
      const normalized = normalizeQuestions(resp);
      setQuestions(normalized);

      // Evitar duplicados en el picker (estructura_preguntas ya usada)
      const exIds = [];
      if (Array.isArray(resp?.custom)) {
        resp.custom.forEach((q) => {
          if (q.fuente === "estructura_preguntas" && q.fuente_id)
            exIds.push(Number(q.fuente_id));
        });
      }
      if (Array.isArray(resp?.refs)) {
        resp.refs.forEach((r) => {
          if (r.modo === "single" && r.fuente === "estructura_preguntas" && r.fuente_id)
            exIds.push(Number(r.fuente_id));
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

  useEffect(() => {
    load();
  }, [load]);

  // Crear o actualizar según haya selección
  const handleBuilderSubmit = async (builderPayload) => {
    const payload = {
      pregunta: builderPayload.pregunta ?? builderPayload.nombre,
      tipo_pregunta: builderPayload.tipo_pregunta,
      opciones: builderPayload.opciones || {},
      respuesta_correcta: builderPayload.respuesta_correcta || {},
      explicacion: builderPayload.explicacion || null,
      nivel_dificultad: builderPayload.nivel_dificultad || "medio",
      puntos: Number(builderPayload.puntos || 1),
      orden: builderPayload.orden ?? null,
    };

    if (selectedQuestion?.id) {
      await updateExamQuestion(exam.id, selectedQuestion.id, payload);
    } else {
      await addCustomExamQuestion(exam.id, payload);
    }

    await load();
    setIsBuilderOpen(false);
    setSelectedQuestion(null);
    setTab("list");
  };

  const remove = async (row) => {
    if (row.__kind === "custom") {
      if (!window.confirm("¿Eliminar esta pregunta del examen?")) return;
      await deleteExamQuestion(exam.id, row.id);
    } else {
      if (!window.confirm("¿Eliminar esta referencia del examen?")) return;
      await deleteExamRef(exam.id, row.ref_id);
    }
    await load();
  };

  // Abrir builder en modo edición (solo custom)
  const onEdit = (q) => {
    if (q.__kind !== "custom") return;
    setSelectedQuestion({ ...q, nombre: q.pregunta });
    setIsBuilderOpen(true);
  };

  const renderOptionPreview = (q) => {
    const opciones = q.__preview?.opciones ?? q.opciones;
    const rcRaw = q.__preview?.respuesta_correcta ?? q.respuesta_correcta;
    const tipo = String(q.tipo_pregunta || "").toLowerCase();

    // Muestra imagen si existe opciones.media.url (y la hace absoluta)
    const mediaUrlRaw =
      opciones?.media?.url ||
      opciones?.media?.URL ||
      opciones?.media?.src ||
      null;
    const mediaSrc = mediaUrlRaw ? toAbsoluteUrl(mediaUrlRaw) : null;
    const mediaBlock = mediaSrc ? (
      <div style={{ marginTop: 6 }}>
        <img
          src={mediaSrc}
          alt={opciones?.media?.alt || "media"}
          style={{ maxWidth: 260, borderRadius: 8, display: "block" }}
        />
      </div>
    ) : null;

    // Normaliza respuesta_correcta a array de posibilidades
    const normalizeRC = (raw) => {
      if (raw == null) return [];
      if (Array.isArray(raw)) return raw;
      if (typeof raw === "object") {
        // variantes comunes
        if (Array.isArray(raw.indices)) return raw.indices;
        if (Array.isArray(raw.ids)) return raw.ids;
        if (Array.isArray(raw.correctas)) return raw.correctas;
        if (Array.isArray(raw.respuestas)) return raw.respuestas;
        const cand = [];
        if ("respuesta" in raw) cand.push(raw.respuesta);
        if ("valor" in raw) cand.push(raw.valor);
        if ("value" in raw) cand.push(raw.value);
        if ("id" in raw) cand.push(raw.id);
        return cand.length ? cand : [raw];
      }
      return [raw];
    };

    const rcVals = normalizeRC(rcRaw);

    // Respuesta corta: mostrar respuesta, y el media si existe
    if (tipo === "respuesta_corta" || tipo === "short_answer") {
      const expected = rcVals?.[0] ?? "";
      return (
        <>
          {mediaBlock}
          {expected ? (
            <div style={{ marginTop: 6, fontSize: 12, color: "#374151" }}>
              <strong>Respuesta esperada:</strong> {String(expected)}
            </div>
          ) : null}
        </>
      );
    }

    // VF sin opciones: genera Verdadero/Falso
    if ((!opciones || (Array.isArray(opciones) && opciones.length === 0)) &&
      (tipo === "verdadero_falso" || tipo === "vf" || tipo === "true_false")) {
      const items = ["Verdadero", "Falso"];
      const truthy = ["v", "verdadero", "true", true, 1, "1"];
      const isTrue = rcVals.some((v) =>
        truthy.includes(typeof v === "string" ? v.toLowerCase() : v)
      );
      return (
        <>
          {mediaBlock}
          <ul style={{ margin: "6px 0 0 16px", fontSize: 12, color: "#374151" }}>
            {items.map((label, idx) => {
              const ok = isTrue ? idx === 0 : idx === 1;
              return (
                <li key={idx} style={{ fontWeight: ok ? 700 : 400, textDecoration: ok ? "underline" : "none" }}>
                  {label} {ok ? "✅" : ""}
                </li>
              );
            })}
          </ul>
        </>
      );
    }

    // Si no hay opciones, nada más que mostrar (media si existía)
    if (!opciones) return mediaBlock;

    // Normaliza opciones a array
    let items = [];
    if (Array.isArray(opciones)) items = opciones;
    else if (Array.isArray(opciones?.opciones)) items = opciones.opciones;
    else if (opciones && typeof opciones === "object") items = Object.values(opciones);

    if (!Array.isArray(items) || items.length === 0) return mediaBlock;

    const isCorrect = (opt, idx) => {
      if (opt && typeof opt === "object" && "correcta" in opt) return !!opt.correcta;
      const id = opt?.id ?? idx;
      const texto = typeof opt === "string" ? opt : (opt?.texto ?? opt?.label ?? String(opt));
      return rcVals.some((v) => v === id || v === idx || v === texto || v === opt?.id);
    };

    return (
      <>
        {mediaBlock}
        <ul style={{ margin: "6px 0 0 16px", fontSize: 12, color: "#374151" }}>
          {items.map((opt, idx) => {
            const label = typeof opt === "string" ? opt : (opt?.texto ?? opt?.label ?? JSON.stringify(opt));
            const ok = isCorrect(opt, idx);
            return (
              <li key={idx} style={{ fontWeight: ok ? 700 : 400, textDecoration: ok ? "underline" : "none" }}>
                {label} {ok ? "✅" : ""}
              </li>
            );
          })}
        </ul>
      </>
    );
  };


  const handlePickerConfirm = async (payload) => {
    try {
      if (payload?.mode === "pool") {
        await createExamQuestionPool(exam.id, payload);
      } else {
        const { fuente, ids } = payload;
        await Promise.all(
          ids.map((id) =>
            cloneExamQuestion(exam.id, {
              fuente,
              fuente_id: id,
              ...(fuente === "banco_preguntas" && payload.bank_id ? { bank_id: payload.bank_id } : {}),
            })
          )
        );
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
                  {console.log(questions)}
                  {questions.map((q) => (
                    <tr key={q.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                      <td style={{ padding: 10, maxWidth: 520 }}>
                        <div style={{ fontWeight: 600, color: "#2c3e50" }}>{q.pregunta}</div>

                        {(q.__preview || q.opciones) && renderOptionPreview(q)}

                        {(q.__preview?.explicacion || q.explicacion) && (
                          <div style={{ color: "#6c757d", fontSize: 12, marginTop: 6 }}>
                            {q.__preview?.explicacion || q.explicacion}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        {q.tipo_pregunta === "pool" ? "Aleatorias" : prettyTipoPregunta(q.tipo_pregunta)}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}> {String(q.tipo_pregunta).toLowerCase() !== "pool"
                        ? (q.nivel_dificultad)
                        : ""}</td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        {String(q.tipo_pregunta).toLowerCase() === "pool"
                          ? (q.cantidad ?? q.__raw?.cantidad ?? "")
                          : ""}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        {q.__kind === "custom"
                          ? (q.fuente || "custom")
                          : (q.fuente || "Referencia")}
                      </td>
                      <td style={{ padding: 10, textAlign: "center" }}>
                        <div style={{ display: "inline-flex", gap: 8 }}>
                          {q.__kind === "custom" ? (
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

      {/* Picker modal */}
      <CloneQuestionPicker
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        onConfirm={handlePickerConfirm}
        excludeIds={excludeIds}
        examId={exam.id}
        cursoId={exam.curso_id}
        cursoTipo={exam.curso_tipo}
      />
    </div>
  );
}
