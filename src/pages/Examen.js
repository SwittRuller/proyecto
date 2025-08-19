import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";

const normalize = (s) =>
    (s || "")
        .toString()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim()
        .toLowerCase();

function fmtDate(d) {
    try {
        const [y, m, da] = String(d).split("-");
        return `${da}/${m}/${y}`;
    } catch {
        return d;
    }
}
function fmtTime(t) {
    return String(t).slice(0, 5);
}

function normalizeOpciones(op) {
    // Si llega como string, intenta parsear
    if (typeof op === 'string') {
        try { op = JSON.parse(op); } catch { /* ignore */ }
    }

    if (!op) return [];

    // Ya es array
    if (Array.isArray(op)) return op.map(normalizeOpcionItem);

    // Formatos comunes
    if (Array.isArray(op.opciones)) return op.opciones.map(normalizeOpcionItem);
    if (Array.isArray(op.options)) return op.options.map(normalizeOpcionItem);
    if (Array.isArray(op.items)) return op.items.map(normalizeOpcionItem);

    // Cualquier otro objeto no es lista usable para selección
    return [];
}



function normalizeOpcionItem(item, idx) {
    if (item && typeof item === 'object') {
        const id = Number(item.id ?? idx + 1);
        const texto = item.texto ?? item.label ?? String(item.value ?? '');
        return { id, texto };
    }
    return { id: idx + 1, texto: String(item ?? '') };
}

function toOptionsArray(opciones) {
    // 1) ya es array
    if (Array.isArray(opciones)) {
        // normaliza elementos tipo string a {id, texto}
        return opciones.map((op, idx) => {
            if (op && typeof op === 'object') return op;
            return { id: String.fromCharCode(65 + idx), texto: String(op ?? '').trim() };
        });
    }

    // 2) viene como objeto {A:"...", B:"..."} o { items:[...] }
    if (opciones && typeof opciones === 'object') {
        if (Array.isArray(opciones.items)) {
            return opciones.items.map((op, idx) => {
                if (op && typeof op === 'object') return op;
                return { id: String.fromCharCode(65 + idx), texto: String(op ?? '').trim() };
            });
        }
        return Object.entries(opciones).map(([key, val]) => ({
            id: key,
            texto: typeof val === 'string' ? val : (val?.texto ?? val?.label ?? String(val)),
        }));
    }

    // 3) viene como string: separar por nueva línea o '||' o ','
    if (typeof opciones === 'string') {
        const parts = opciones.includes('||')
            ? opciones.split('||')
            : opciones.includes('\n')
                ? opciones.split('\n')
                : opciones.split(',');
        return parts
            .map((t, idx) => ({ id: String.fromCharCode(65 + idx), texto: t.trim() }))
            .filter(op => op.texto.length > 0);
    }

    // 4) null/undefined u otro
    return [];
}

const Examen = () => {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { getExamWithQuestions, startExam, fetchStudentExams } = useFuncion();

    // Query params
    const cursoId = Number(params.get("cursoId") || 0); // <- opcional, si llega, filtramos por curso
    // Si pasas examenId en la URL, lo tomamos como selección inicial (opcional)
    const examenIdFromUrl = Number(params.get("examenId") || 0);

    // Estado principal
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [error, setError] = useState("");

    // Opciones de exámenes disponibles para el alumno (según cursoId si viene)
    const [examOptions, setExamOptions] = useState([]); // [{id, nombre, curso_id}]
    const [selectedExamId, setSelectedExamId] = useState(examenIdFromUrl || "");
    // Horarios permitidos para el examen seleccionado
    const [allowedSlots, setAllowedSlots] = useState([]);
    const [horarioId, setHorarioId] = useState("");

    // Acceso
    const [codigo, setCodigo] = useState("");
    const [accesoConcedido, setAccesoConcedido] = useState(false);
    const [presentacion, setPresentacion] = useState(null);

    // Examen en ejecución
    const [examen, setExamen] = useState(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState({});
    const [locked, setLocked] = useState(new Set());
    const [enviado, setEnviado] = useState(false);
    const [resultado, setResultado] = useState(null);

    // Tiempo
    const [timeLeft, setTimeLeft] = useState(0);
    const timerRef = useRef(null);

    // 1) Traer TODOS los exámenes visibles del estudiante (incluye finalizados),
    //    luego filtrar por curso si cursoId viene.
    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                setFetching(true);
                setError("");

                const data = await fetchStudentExams({
                    status: "all",
                    page: 1,
                    limit: 200,
                    includeFinished: true,
                });

                // items: [{ exam, horario, presentacion, ventana }]
                const items = Array.isArray(data?.items) ? data.items : [];

                // Filtra por curso si corresponde
                const itemsFiltered = cursoId
                    ? items.filter((it) => Number(it.exam?.curso_id) === Number(cursoId))
                    : items;

                // Opciones únicas de examen
                const examMap = new Map();
                for (const it of itemsFiltered) {
                    const e = it.exam;
                    if (e?.id && !examMap.has(e.id)) {
                        examMap.set(e.id, { id: e.id, nombre: e.nombre, curso_id: e.curso_id });
                    }
                }
                const exams = Array.from(examMap.values());

                if (!alive) return;

                setExamOptions(exams);

                // Autoselección:
                if (examenIdFromUrl && examMap.has(examenIdFromUrl)) {
                    setSelectedExamId(examenIdFromUrl);
                } else if (!selectedExamId && exams.length === 1) {
                    setSelectedExamId(exams[0].id);
                }

                // Guarda los horarios por examen en memoria derivada cuando se elija (abajo)
                // Por ahora solo limpia:
                setAllowedSlots([]);
                setHorarioId("");
            } catch (e) {
                if (!alive) return;
                setError(e?.message || "No se pudieron cargar tus exámenes.");
            } finally {
                if (alive) setFetching(false);
            }
        })();
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cursoId, fetchStudentExams]);

    // 2) Cuando cambia el examen seleccionado, recalcular slots permitidos para ese examen
    useEffect(() => {
        let alive = true;
        (async () => {
            if (!selectedExamId) {
                setAllowedSlots([]);
                setHorarioId("");
                return;
            }
            try {
                // Re-usa la misma lista para no pedir dos veces al server: simple solución → vuelve a pedir.
                const data = await fetchStudentExams({
                    status: "all",
                    page: 1,
                    limit: 200,
                    includeFinished: true,
                });

                const items = Array.isArray(data?.items) ? data.items : [];
                const matches = items.filter((it) => Number(it.exam?.id) === Number(selectedExamId));

                const slots = matches
                    .map((it) => ({
                        horario_id: it.horario?.horario_id,
                        fecha_examen: it.horario?.fecha_examen,
                        hora_inicio: it.horario?.hora_inicio,
                        hora_fin: it.horario?.hora_fin,
                        ventana: it.ventana, // 'ongoing' | 'upcoming' | 'past'
                    }))
                    .filter((s) => s.horario_id);

                if (!alive) return;

                setAllowedSlots(slots);
                setHorarioId(slots.length === 1 ? slots[0].horario_id : "");
            } catch (e) {
                if (!alive) return;
                setAllowedSlots([]);
                setHorarioId("");
            }
        })();
        return () => {
            alive = false;
        };
    }, [selectedExamId, fetchStudentExams]);

    // Temporizador con auto-envío
    useEffect(() => {
        if (!accesoConcedido || enviado) return;
        timerRef.current = setInterval(() => {
            setTimeLeft((t) => {
                if (t <= 1) {
                    clearInterval(timerRef.current);
                    handleSubmit(true);
                    return 0;
                }
                return t - 1;
            });
        }, 1000);
        return () => clearInterval(timerRef.current);
    }, [accesoConcedido, enviado]);

    const minutosSegundos = useMemo(() => {
        const m = Math.floor(timeLeft / 60).toString().padStart(2, "0");
        const s = (timeLeft % 60).toString().padStart(2, "0");
        return `${m}:${s}`;
    }, [timeLeft]);

    const setAnswer = (preguntaId, value) => {
        if (locked.has(preguntaId)) return;
        setAnswers((prev) => ({ ...prev, [preguntaId]: value }));
    };

    const nextQuestion = () => {
        const p = examen.preguntas[currentIndex];
        if (!p) return;
        setLocked((prev) => new Set(prev).add(p.id));

        if (currentIndex < examen.preguntas.length - 1) {
            setCurrentIndex((i) => i + 1);
            window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
            handleSubmit(false);
        }
    };

    const calificar = () => {
        let puntosTotal = 0;
        let puntosGanados = 0;
        let autoGradables = 0;

        const detalle = [];
        (examen.preguntas || []).forEach((p) => {
            const puntos = p.puntos ?? 1;
            const ans = answers[p.id];
            let correcto = null;
            let comentario = "";

            const hasKey =
                typeof p.respuesta_correcta !== "undefined" &&
                p.respuesta_correcta !== null;

            if (hasKey) {
                puntosTotal += puntos;
                autoGradables++;
            }

            switch (p.tipo_pregunta) {
                case "opcion_multiple":
                    if (hasKey) correcto = ans && ans === p.respuesta_correcta;
                    break;
                case "multi_seleccion":
                case "seleccion_multiple":
                    if (hasKey) {
                        const esperado = new Set(
                            Array.isArray(p.respuesta_correcta)
                                ? p.respuesta_correcta
                                : p.respuesta_correcta?.correctas || []
                        );
                        const dado = new Set(ans || []);
                        const sameSize = esperado.size === dado.size;
                        const allIn = [...esperado].every((x) => dado.has(x));
                        correcto = sameSize && allIn;
                    }
                    break;
                case "verdadero_falso":
                    if (hasKey)
                        correcto = typeof ans === "boolean" && ans === p.respuesta_correcta;
                    break;
                case "completar":
                case "respuesta_corta":
                    if (hasKey) {
                        const esperados = Array.isArray(p.respuesta_correcta)
                            ? p.respuesta_correcta.map(normalize)
                            : [];
                        correcto = ans ? esperados.includes(normalize(ans)) : false;
                    }
                    break;
                case "emparejamiento":
                case "ordenamiento":
                    correcto = null;
                    comentario = "Calificación automática no disponible para este tipo.";
                    break;
                case "ensayo":
                    correcto = null;
                    comentario = "Revisión manual pendiente.";
                    break;
                default:
                    correcto = null;
                    comentario = "Tipo no automatizado.";
            }

            if (correcto === true) puntosGanados += puntos;

            detalle.push({
                preguntaId: p.id,
                tipo: p.tipo_pregunta,
                puntos: hasKey ? puntos : 0,
                respuesta: ans ?? null,
                correcto,
                explicacion: p.explicacion || comentario,
            });
        });

        const porcentaje =
            puntosTotal > 0
                ? Math.round((puntosGanados / puntosTotal) * 10000) / 100
                : null;
        const aprobado =
            porcentaje !== null
                ? porcentaje >= (examen.porcentaje_aprobacion || 70)
                : null;

        return { puntosGanados, puntosTotal, porcentaje, aprobado, autoGradables, detalle };
    };

    const handleSubmit = (auto = false) => {
        if (enviado) return;

        const allLocked = new Set(locked);
        for (const p of examen.preguntas) allLocked.add(p.id);
        setLocked(allLocked);

        const r = calificar();
        setResultado(r);
        setEnviado(true);
        clearInterval(timerRef.current);

        // TODO: enviar intento al backend (/submit) cuando tengas el endpoint

        if (!auto) window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // Iniciar (valida CÓDIGO + HORARIO + EXAMEN)
    const handleAcceso = async (e) => {
        e.preventDefault();
        if (!selectedExamId || !horarioId || !codigo) {
            setError("Aqui rendiras tu examen en la hora seleccionada y con el código correcto.");
            setTimeout(() => setError(""), 2000);
            return;
        }
        try {
            setLoading(true);
            setError("");

            // 1) iniciar presentacion
            const started = await startExam(Number(selectedExamId), {
                horario_examen_id: Number(horarioId),
                codigo: String(codigo).trim(),
                strictTime: true,
            });
            setPresentacion(started);

            // 2) traer examen con preguntas (ocultas para alumno)
            const data = await getExamWithQuestions(Number(selectedExamId), {
                shuffle: false,
                strictTime: true,
            });

            const examMerged = {
                ...(data.exam || {}),
                preguntas: data.questions || [],
            };
            setExamen(examMerged);

            const limitMin = Number(examMerged.tiempo_limite_minutos || 10);
            setTimeLeft(limitMin * 60);

            setAccesoConcedido(true);
            setCurrentIndex(0);
            setAnswers({});
            setLocked(new Set());
            setEnviado(false);
            setResultado(null);
        } catch (err) {
            setError(err?.message || "No se pudo iniciar el examen.");
            setTimeout(() => setError(""), 2200);
        } finally {
            setLoading(false);
        }
    };

    // UI ------------------------------------------------------------------------------------

    if (fetching && !accesoConcedido) {
        return (
            <div style={{ padding: 24, textAlign: "center" }}>
                <h2>Cargando tus exámenes…</h2>
            </div>
        );
    }

    return (
        <div style={{ maxWidth: 880, margin: "0 auto", padding: "32px 16px" }}>
            {/* Formulario de selección de EXAMEN y acceso por CÓDIGO */}
            {!accesoConcedido ? (
                <form
                    onSubmit={handleAcceso}
                    style={{
                        border: "1px solid #ddd",
                        borderRadius: 12,
                        padding: 24,
                        background: "#fafafa",
                    }}
                >
                    <h1 style={{ marginTop: 0, marginBottom: 8 }}>📝 Iniciar Examen</h1>
                    <p style={{ marginTop: 0, color: "#555" }}>
                        {cursoId
                            ? "Aqui rendiras tu examen en la hora seleccionada y con el código correcto."
                            : "Aqui rendiras tu examen en la hora seleccionada y con el código correcto."}
                    </p>

                    {/* Selección de EXAMEN */}
                    <div style={{ marginBottom: 12 }}>
                        <label style={{ display: "block", marginBottom: 6 }}>Examen</label>
                        {examOptions.length === 0 ? (
                            <div style={{ padding: 12, border: "1px solid #eee", borderRadius: 8 }}>
                                <strong>No tienes exámenes publicados{cursoId ? " en este curso" : ""}.</strong>
                            </div>
                        ) : examOptions.length === 1 ? (
                            <div
                                style={{
                                    padding: "12px 14px",
                                    borderRadius: 8,
                                    background: "#eef2ff",
                                    border: "1px solid #c7d2fe",
                                }}
                                title={`Examen ID ${examOptions[0].id}`} // <— visible al pasar el mouse
                            >
                                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                    <input type="radio" checked readOnly />
                                    <span style={{ fontWeight: 600 }}>{examOptions[0].nombre}</span>
                                </div>
                            </div>
                        ) : (

                            <select
                                value={selectedExamId}
                                onChange={(e) => {
                                    setSelectedExamId(e.target.value);
                                    setHorarioId("");
                                }}
                                required
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: 8,
                                    border: "1px solid #ccc",
                                    outline: "none",
                                }}
                            >
                                <option value="" disabled>
                                    Elige un examen…
                                </option>
                                {examOptions.map((ex) => (
                                    <option key={ex.id} value={ex.id} title={`Examen ID ${ex.id}`}>
                                        {ex.nombre}
                                    </option>
                                ))}

                            </select>
                        )}
                    </div>

                    {/* Lista de horarios del estudiante para el examen elegido */}
                    <div style={{ marginBottom: 12 }}>
                        <label style={{ display: "block", marginBottom: 6 }}>Horario</label>
                        {allowedSlots.length === 0 ? (
                            <div style={{ padding: 12, border: "1px solid #eee", borderRadius: 8 }}>
                                <strong>No tienes horarios publicados para este examen.</strong>
                            </div>
                        ) : allowedSlots.length === 1 ? (
                            <div
                                style={{
                                    padding: "12px 14px",
                                    borderRadius: 8,
                                    background: "#ecfeff",
                                    border: "1px solid #a5f3fc",
                                }}
                            >
                                <strong>Tu horario:</strong>{" "}
                                {fmtDate(allowedSlots[0].fecha_examen)}{" "}
                                {fmtTime(allowedSlots[0].hora_inicio)}–{fmtTime(allowedSlots[0].hora_fin)}
                                <small style={{ marginLeft: 8, color: "#6b7280" }} title={`Horario ID ${allowedSlots[0].horario_id}`}>
                                    {/* ID oculto al usuario, disponible en tooltip */}
                                </small>

                                <span
                                    style={{
                                        marginLeft: 8,
                                        padding: "2px 8px",
                                        borderRadius: 999,
                                        border: "1px solid #e5e7eb",
                                        background:
                                            allowedSlots[0].ventana === "ongoing"
                                                ? "#ecfdf5"
                                                : allowedSlots[0].ventana === "upcoming"
                                                    ? "#eff6ff"
                                                    : "#f5f3ff",
                                        fontSize: 12,
                                    }}
                                >
                                    {allowedSlots[0].ventana === "ongoing"
                                        ? "En curso"
                                        : allowedSlots[0].ventana === "upcoming"
                                            ? "Próximo"
                                            : "Pasado"}
                                </span>

                            </div>
                        ) : (
                            <select
                                value={horarioId}
                                onChange={(e) => setHorarioId(e.target.value)}
                                required
                                style={{
                                    width: "100%",
                                    padding: "10px 12px",
                                    borderRadius: 8,
                                    border: "1px solid #ccc",
                                    outline: "none",
                                }}
                            >
                                <option value="" disabled>
                                    Elige un horario…
                                </option>
                                {allowedSlots.map((h) => (
                                    <option key={h.horario_id} value={h.horario_id} title={`Horario ID ${h.horario_id}`}>
                                        {fmtDate(h.fecha_examen)} {fmtTime(h.hora_inicio)}–{fmtTime(h.hora_fin)} —{" "}
                                        {h.ventana === "ongoing" ? "En curso" : h.ventana === "upcoming" ? "Próximo" : "Pasado"}
                                    </option>
                                ))}

                            </select>
                        )}
                    </div>

                    {/* Contraseña / código */}
                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        <input
                            type="password"
                            placeholder="Contraseña / código del examen"
                            value={codigo}
                            onChange={(e) => setCodigo(e.target.value)}
                            style={{
                                flex: 1,
                                padding: "10px 12px",
                                borderRadius: 8,
                                border: "1px solid #ccc",
                                outline: "none",
                            }}
                            required
                        />
                        <button
                            type="submit"
                            disabled={
                                loading ||
                                !codigo ||
                                !selectedExamId ||
                                (allowedSlots.length > 1 && !horarioId) ||
                                (allowedSlots.length === 1 && !horarioId && !allowedSlots[0].horario_id)
                            }
                            style={{
                                padding: "10px 16px",
                                borderRadius: 8,
                                border: "none",
                                background: loading ? "#9ca3af" : "#2563eb",
                                color: "white",
                                cursor: loading ? "not-allowed" : "pointer",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {loading ? "Validando…" : "Ingresar"}
                        </button>
                    </div>

                    {error && (
                        <p style={{ marginTop: 12, color: "crimson" }}>
                            {error}
                        </p>
                    )}
                </form>
            ) : !examen ? (
                <div style={{ padding: 24, textAlign: "center" }}>
                    <h2>Cargando examen…</h2>
                </div>
            ) : !examen.activo ? (
                <div style={{ padding: 24, textAlign: "center" }}>
                    <h2>Examen no disponible</h2>
                </div>
            ) : (
                <>
                    <header style={{ marginBottom: 16 }}>
                        <h1 style={{ margin: 0 }}>📝 {examen.nombre}</h1>
                        <p style={{ margin: "8px 0", color: "#555" }}>
                            {examen.descripcion}
                        </p>
                    </header>

                    {/* Barra superior con tiempo y progreso */}
                    <div
                        style={{
                            display: "flex",
                            gap: 12,
                            alignItems: "center",
                            justifyContent: "space-between",
                            margin: "16px 0",
                            padding: "12px 16px",
                            border: "1px solid #e5e7eb",
                            borderRadius: 10,
                            background: "#f8fafc",
                        }}
                    >
                        <div>
                            <strong>Tiempo:</strong>{" "}
                            <span
                                style={{
                                    fontVariantNumeric: "tabular-nums",
                                    padding: "4px 8px",
                                    borderRadius: 6,
                                    background: timeLeft <= 60 ? "#fee2e2" : "#e5f3ff",
                                }}
                            >
                                {minutosSegundos}
                            </span>
                        </div>
                        <div>
                            <strong>Pregunta:</strong>{" "}
                            {Math.min(currentIndex + 1, examen.preguntas.length)}/{examen.preguntas.length}{" "}
                            {typeof examen.porcentaje_aprobacion !== "undefined" && (
                                <>
                                    | <strong>Aprobación:</strong> {examen.porcentaje_aprobacion}%
                                </>
                            )}
                        </div>
                        <div>
                            <button
                                onClick={() => handleSubmit(false)}
                                disabled={enviado}
                                style={{
                                    padding: "10px 16px",
                                    borderRadius: 8,
                                    border: "none",
                                    background: enviado ? "#9ca3af" : "#16a34a",
                                    color: "white",
                                    cursor: enviado ? "not-allowed" : "pointer",
                                }}
                            >
                                {enviado ? "Enviado" : "Enviar ahora"}
                            </button>
                        </div>
                    </div>

                    {/* Resultado global (tras envío) */}
                    {resultado && (
                        <div
                            style={{
                                margin: "16px 0",
                                padding: "12px 16px",
                                borderRadius: 10,
                                border: "1px solid #e5e7eb",
                                background:
                                    resultado.aprobado === null
                                        ? "#fff7ed"
                                        : resultado.aprobado
                                            ? "#ecfdf5"
                                            : "#fef2f2",
                            }}
                        >
                            <strong>
                                {resultado.aprobado === null
                                    ? "🕒 En revisión"
                                    : resultado.aprobado
                                        ? "✅ ¡Aprobado!"
                                        : "❌ Reprobado"}
                            </strong>{" "}
                            {resultado.porcentaje !== null ? (
                                <>
                                    — Puntaje: {resultado.puntosGanados}/{resultado.puntosTotal} (
                                    {resultado.porcentaje}%)
                                </>
                            ) : (
                                <> — Este intento se calificará manualmente o en el servidor.</>
                            )}
                        </div>
                    )}

                    {/* Pregunta actual */}
                    {!enviado && examen.preguntas.length > 0 && (
                        <PreguntaActual
                            pregunta={examen.preguntas[currentIndex]}
                            valor={answers[examen.preguntas[currentIndex]?.id]}
                            locked={locked}
                            setAnswer={setAnswer}
                            nextQuestion={nextQuestion}
                            isLast={currentIndex >= examen.preguntas.length - 1}
                        />
                    )}

                    {/* Resumen final */}
                    {enviado && resultado && (
                        <div
                            style={{
                                padding: 16,
                                border: "1px solid #e5e7eb",
                                borderRadius: 10,
                                background: "#fafafa",
                            }}
                        >
                            <h3 style={{ marginTop: 0 }}>Resumen</h3>
                            {resultado.porcentaje !== null && (
                                <p>
                                    <strong>Puntaje:</strong> {resultado.puntosGanados}/
                                    {resultado.puntosTotal} ({resultado.porcentaje}%)
                                </p>
                            )}
                            <p>
                                <strong>Estado:</strong>{" "}
                                {resultado.aprobado === null
                                    ? "En revisión"
                                    : resultado.aprobado
                                        ? "Aprobado ✅"
                                        : "Reprobado ❌"}
                            </p>
                            {presentacion?.presentacion_id && (
                                <p style={{ color: "#6b7280" }}>
                                    Presentación #{presentacion.presentacion_id}
                                </p>
                            )}
                            <button
                                onClick={() => navigate("/")}
                                style={{
                                    marginTop: 8,
                                    padding: "8px 12px",
                                    borderRadius: 8,
                                    border: "none",
                                    background: "#111827",
                                    color: "white",
                                    cursor: "pointer",
                                }}
                            >
                                Volver al inicio
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

function PreguntaActual({ pregunta, valor, locked, setAnswer, nextQuestion, isLast }) {
    if (!pregunta) return null;
    const tipo = pregunta.tipo_pregunta;

    // 👇 normaliza de {opciones:[...]} (o string) a array de {id, texto}
    const opcionesNorm = normalizeOpciones(pregunta.opciones);

    return (
        <div style={{ padding: 16, border: "1px solid #e5e7eb", borderRadius: 10, marginBottom: 12 }}>
            <div style={{ marginBottom: 8 }}>
                <strong>{pregunta.pregunta}</strong>{" "}
                <span style={{ color: "#6b7280" }}>({pregunta.puntos ?? 1} pt)</span>
            </div>

            {/* Opción única */}
            {tipo === "opcion_multiple" && (
                opcionesNorm.length > 0 ? (
                    <div style={{ display: "grid", gap: 6 }}>
                        {opcionesNorm.map((op, idx) => {
                            const id = Number(op.id ?? idx + 1);
                            const label = op.texto ?? op.label ?? String(op);
                            return (
                                <label key={id} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                                    <input
                                        type="radio"
                                        name={`p_${pregunta.id}`}
                                        disabled={locked.has(pregunta.id)}
                                        checked={Number(valor) === id}
                                        onChange={() => setAnswer(pregunta.id, id)}
                                    />
                                    <span>{label}</span>
                                </label>
                            );
                        })}
                    </div>
                ) : (
                    <div style={{ color: "#6b7280" }}>Esta pregunta no tiene opciones.</div>
                )
            )}

            {/* Selección múltiple */}
            {(tipo === "multi_seleccion" || tipo === "seleccion_multiple") && (
                opcionesNorm.length > 0 ? (
                    <div style={{ display: "grid", gap: 6 }}>
                        {opcionesNorm.map((op, idx) => {
                            const id = Number(op.id ?? idx + 1);
                            const label = op.texto ?? op.label ?? String(op);
                            const set = new Set((Array.isArray(valor) ? valor : []).map(Number));
                            const checked = set.has(id);
                            return (
                                <label key={id} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                                    <input
                                        type="checkbox"
                                        disabled={locked.has(pregunta.id)}
                                        checked={checked}
                                        onChange={(e) => {
                                            const next = new Set((Array.isArray(valor) ? valor : []).map(Number));
                                            if (e.target.checked) next.add(id);
                                            else next.delete(id);
                                            setAnswer(pregunta.id, [...next]);
                                        }}
                                    />
                                    <span>{label}</span>
                                </label>
                            );
                        })}
                    </div>
                ) : (
                    <div style={{ color: "#6b7280" }}>Esta pregunta no tiene opciones.</div>
                )
            )}

            {tipo === "verdadero_falso" && (
                <div style={{ display: "flex", gap: 12 }}>
                    <label style={{ display: "flex", gap: 6, cursor: "pointer" }}>
                        <input
                            type="radio"
                            name={`p_${pregunta.id}`}
                            disabled={locked.has(pregunta.id)}
                            checked={valor === true}
                            onChange={() => setAnswer(pregunta.id, true)}
                        />
                        Verdadero
                    </label>
                    <label style={{ display: "flex", gap: 6, cursor: "pointer" }}>
                        <input
                            type="radio"
                            name={`p_${pregunta.id}`}
                            disabled={locked.has(pregunta.id)}
                            checked={valor === false}
                            onChange={() => setAnswer(pregunta.id, false)}
                        />
                        Falso
                    </label>
                </div>
            )}

            {(tipo === "completar" || tipo === "respuesta_corta") && (
                <input
                    type="text"
                    disabled={locked.has(pregunta.id)}
                    placeholder="Escribe tu respuesta…"
                    value={valor || ""}
                    onChange={(e) => setAnswer(pregunta.id, e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #d1d5db", outline: "none" }}
                />
            )}

            {(tipo === "emparejamiento" || tipo === "ordenamiento") && (
                <div style={{ color: "#6b7280" }}>Tipo de pregunta no soportado en esta vista (próximamente).</div>
            )}

            <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
                <button
                    onClick={nextQuestion}
                    style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer" }}
                >
                    {isLast ? "Enviar examen" : "Siguiente"}
                </button>
            </div>
        </div>
    );
}



export default Examen;
