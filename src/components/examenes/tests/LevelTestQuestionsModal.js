import { useEffect, useState, useCallback } from "react";
import { useFuncion } from "../../../context/FuncionContext";
import ActivityQuestionsModal from "../../ActivityQuestionsModal";
import CloneQuestionPicker from "../exams/CloneQuestionPicker";

export default function LevelTestQuestionsModal({ test, onClose }) {
    const {
        fetchLevelTestQuestions,
        addCustomLevelTestQuestion,
        cloneLevelTestQuestion,
        deleteLevelTestQuestion,
        updateLevelTestQuestion,
    } = useFuncion();

    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [tab, setTab] = useState("list");

    const [isBuilderOpen, setIsBuilderOpen] = useState(false);
    const [selectedQuestion, setSelectedQuestion] = useState(null);

    const [isPickerOpen, setIsPickerOpen] = useState(false);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setErr(null);
            const list = await fetchLevelTestQuestions(test.id);
            setQuestions(list || []);
        } catch (e) {
            setErr(e?.message || "No se pudieron cargar las preguntas");
            setQuestions([]);
        } finally {
            setLoading(false);
        }
    }, [test.id, fetchLevelTestQuestions]);

    useEffect(() => { load(); }, [load]);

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
            await updateLevelTestQuestion(test.id, selectedQuestion.id, payload);
        } else {
            await addCustomLevelTestQuestion(test.id, payload);
        }

        await load();
        setIsBuilderOpen(false);
        setSelectedQuestion(null);
        setTab("list");
    };

    const remove = async (qid) => {
        if (!window.confirm("¿Eliminar esta pregunta del test?")) return;
        await deleteLevelTestQuestion(test.id, qid);
        await load();
    };

    const onEdit = (q) => {
        setSelectedQuestion({ ...q, nombre: q.pregunta });
        setIsBuilderOpen(true);
    };

    const handlePickerConfirm = async ({ fuente, ids }) => {
        try {
            await Promise.all(ids.map((id) => cloneLevelTestQuestion(test.id, { fuente, fuente_id: id })));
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
                    <h3 style={{ margin: 0, color: "#2c3e50" }}>Preguntas de: {test.nombre}</h3>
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
                                        <th style={{ padding: 10, textAlign: "center" }}>Puntos</th>
                                        <th style={{ padding: 10, textAlign: "center" }}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {questions.map((q) => (
                                        <tr key={q.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                                            <td style={{ padding: 10, maxWidth: 520 }}>
                                                <div style={{ fontWeight: 600, color: "#2c3e50" }}>{q.pregunta}</div>
                                                {q.explicacion && <div style={{ color: "#6c757d", fontSize: 12, marginTop: 4 }}>{q.explicacion}</div>}
                                            </td>
                                            <td style={{ padding: 10, textAlign: "center" }}>{q.tipo_pregunta}</td>
                                            <td style={{ padding: 10, textAlign: "center" }}>{q.nivel_dificultad}</td>
                                            <td style={{ padding: 10, textAlign: "center" }}>{q.puntos}</td>
                                            <td style={{ padding: 10, textAlign: "center" }}>
                                                <div style={{ display: "inline-flex", gap: 8 }}>
                                                    <button onClick={() => onEdit(q)} style={{ border: "1px solid #0ea5e9", color: "#0ea5e9", background: "#e0f2fe", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                                                        Editar
                                                    </button>
                                                    <button onClick={() => remove(q.id)} style={{ border: "1px solid #f44336", color: "#f44336", background: "#FFEBEE", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                                                        Eliminar
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {!questions.length && !loading && (
                                        <tr>
                                            <td colSpan={5} style={{ padding: 16, textAlign: "center", color: "#6c757d" }}>No hay preguntas en este test</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {tab === "add" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                        <div style={{ border: "1px solid #eef1f4", borderRadius: 12, padding: 16 }}>
                            <h4 style={{ marginTop: 0 }}>Crear pregunta/s</h4>
                            <p style={{ color: "#6b7280", marginTop: 4 }}>Editor visual para tipo, opciones y respuesta.</p>
                            <button
                                onClick={() => { setSelectedQuestion(null); setIsBuilderOpen(true); }}
                                style={{ background: "linear-gradient(135deg,#10b981,#059669)", color: "#fff", border: "none", padding: "10px 14px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}
                            >
                                Abrir
                            </button>
                        </div>

                        <div style={{ border: "1px solid #eef1f4", borderRadius: 12, padding: 16 }}>
                            <h4 style={{ marginTop: 0 }}>Elegir preguntas existentes</h4>
                            <p style={{ color: "#6b7280", marginTop: 4 }}>Busca en el banco y selecciona varias preguntas.</p>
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

            <ActivityQuestionsModal
                isOpen={isBuilderOpen}
                onClose={() => { setIsBuilderOpen(false); setSelectedQuestion(null); }}
                parentId={null}
                selectedQuestion={selectedQuestion}
                onSubmit={handleBuilderSubmit}
                onSwitchToAI={() => alert("Luego integramos IA aquí 😄")}
            />

            <CloneQuestionPicker
                isOpen={isPickerOpen}
                onClose={() => setIsPickerOpen(false)}
                onConfirm={handlePickerConfirm}
                forceSource="estructura_preguntas"    // solo banco de preguntas
                lockLevelId={test.nivelId || test.estructura_id} // fija el nivel
                noImagesOnly={true}                   // excluye multimedia (opciones.media)
            />
        </div>
    );
}
