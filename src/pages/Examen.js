// src/pages/Examen.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";

/* ------------------------- Helpers / Normalizadores ------------------------- */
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

function normalizeOpcionItem(item, idx) {
  if (item && typeof item === "object") {
    const id = Number(item.id ?? idx + 1);
    const texto = item.texto ?? item.label ?? String(item.value ?? "");
    return { id, texto };
  }
  return { id: idx + 1, texto: String(item ?? "") };
}

function normalizeOpciones(op) {
  if (typeof op === "string") {
    try {
      op = JSON.parse(op);
    } catch {
      /* ignore */
    }
  }
  if (!op) return [];
  if (Array.isArray(op)) return op.map(normalizeOpcionItem);
  if (Array.isArray(op.opciones)) return op.opciones.map(normalizeOpcionItem);
  if (Array.isArray(op.options)) return op.options.map(normalizeOpcionItem);
  if (Array.isArray(op.items)) return op.items.map(normalizeOpcionItem);
  return [];
}

/* --------------------------------- Componente -------------------------------- */
const Examen = () => {
  const { codigoCurso } = useParams(); // ← viene de /curso/:codigoCurso/examen
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { getExamWithQuestions, startExam, fetchStudentExams } = useFuncion();

  // Query params
  const cursoId = Number(params.get("cursoId") || 0); // opcional: filtra por curso numérico si llega
  const examenIdFromUrl = Number(params.get("examenId") || 0);
  const allowBypass = params.get("ba") === "1"; // ← Modo bypass

  // Estado principal
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  // Opciones de exámenes
  const [examOptions, setExamOptions] = useState([]); // [{id, nombre, curso_id}]
  const [selectedExamId, setSelectedExamId] = useState(examenIdFromUrl || "");
  // Horarios del examen seleccionado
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
  const [totalSeconds, setTotalSeconds] = useState(0);
  const timerRef = useRef(null);

  /* ----------------------- Cargar exámenes del estudiante ---------------------- */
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

        const items = Array.isArray(data?.items) ? data.items : [];

        const itemsFiltered = cursoId
          ? items.filter((it) => Number(it.exam?.curso_id) === Number(cursoId))
          : items;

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
        if (examenIdFromUrl && examMap.has(examenIdFromUrl)) {
          setSelectedExamId(examenIdFromUrl);
        } else if (!selectedExamId && exams.length === 1) {
          setSelectedExamId(exams[0].id);
        }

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

  /* ------------------ Recalcular horarios al cambiar el examen ----------------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!selectedExamId) {
        setAllowedSlots([]);
        setHorarioId("");
        return;
      }
      try {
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
      } catch {
        if (!alive) return;
        setAllowedSlots([]);
        setHorarioId("");
      }
    })();
    return () => {
      alive = false;
    };
  }, [selectedExamId, fetchStudentExams]);

  /* ------------------------- Temporizador con auto-envío ----------------------- */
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

  /* --------------------------------- Acciones --------------------------------- */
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
        typeof p.respuesta_correcta !== "undefined" && p.respuesta_correcta !== null;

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
          if (hasKey) correcto = typeof ans === "boolean" && ans === p.respuesta_correcta;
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
      porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null;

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

  // Iniciar (valida acceso). En modo bypass se relajan todos los requisitos.
  const handleAcceso = async (e) => {
    e.preventDefault();

    if (!selectedExamId) {
      setError("Selecciona un examen.");
      setTimeout(() => setError(""), 2000);
      return;
    }

    if (!allowBypass) {
      if (!horarioId) {
        setError("Selecciona un horario válido.");
        setTimeout(() => setError(""), 2000);
        return;
      }
      if (!codigo) {
        setError("Ingresa el código del examen.");
        setTimeout(() => setError(""), 2000);
        return;
      }
    }

    try {
      setLoading(true);
      setError("");

      let started = null;

      if (!allowBypass) {
        // flujo normal
        started = await startExam(Number(selectedExamId), {
          horario_examen_id: Number(horarioId),
          codigo: String(codigo).trim(),
          strictTime: true,
        });
      } else {
        // flujo bypass: intenta registrar presentación (si el backend lo permite), sin restricciones
        try {
          started = await startExam(Number(selectedExamId), {
            horario_examen_id: horarioId ? Number(horarioId) : undefined,
            codigo: String(codigo || "BYPASS").trim(),
            strictTime: false, // sin restricciones de ventana
          });
        } catch {
          // si falla, seguimos sin presentación "oficial" (modo demo)
          started = { presentacion_id: "bypass-local", modo: "bypass" };
        }
      }

      setPresentacion(started);

      // Traer examen + preguntas
      const data = await getExamWithQuestions(Number(selectedExamId), {
        shuffle: false,
        strictTime: !allowBypass, // en bypass no aplicamos restricción temporal del servidor
      });

      const examMerged = {
        ...(data.exam || {}),
        preguntas: data.questions || [],
      };
      setExamen(examMerged);

      const limitMin = Number(examMerged.tiempo_limite_minutos || 10);
      const secs = limitMin * 60;
      setTimeLeft(secs);
      setTotalSeconds(secs);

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

  /* ----------------------------------- UI ------------------------------------ */

  const timePct =
    totalSeconds > 0 ? Math.max(0, Math.min(100, Math.round((timeLeft / totalSeconds) * 100))) : 0;

  const questionPct =
    examen?.preguntas?.length
      ? Math.round(((currentIndex + 1) / examen.preguntas.length) * 100)
      : 0;

  if (fetching && !accesoConcedido) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <div style={{ fontSize: 18, color: "#374151" }}>Cargando tus exámenes…</div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 16px" }}>
      {/* Encabezado bonito */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: 14,
          background:
            "linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.12))",
          border: "1px solid #e5e7eb",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 13, color: "#4b5563" }}>
            {codigoCurso ? "Curso" : "Examen"}
          </div>
          <h1 style={{ margin: 0, fontSize: 22 }}>
            📝 {examen?.nombre || "Examen"}{" "}
            {codigoCurso && (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: 14,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "#111827",
                  color: "#fff",
                }}
              >
                {codigoCurso}
              </span>
            )}
          </h1>
        </div>

        {allowBypass && (
          <div
            title="Modo bypass activo"
            style={{
              fontSize: 13,
              padding: "6px 10px",
              borderRadius: 999,
              background: "#fef3c7",
              border: "1px solid #f59e0b",
              color: "#7c2d12",
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            Modo bypass: sin código/horario
          </div>
        )}
      </div>

      {/* Barra top de tiempo si ya inició */}
      {accesoConcedido && (
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              height: 8,
              width: "100%",
              background: "#e5e7eb",
              borderRadius: 999,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${timePct}%`,
                height: "100%",
                background: timePct <= 10 ? "#ef4444" : "#3b82f6",
                transition: "width .8s ease",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              color: "#6b7280",
              marginTop: 6,
            }}
          >
            <span>Tiempo restante</span>
            <span>{minutosSegundos}</span>
          </div>
        </div>
      )}

      {/* Panel de acceso */}
      {!accesoConcedido ? (
        <form
          onSubmit={handleAcceso}
          style={{
            border: "1px solid #e5e7eb",
            borderRadius: 14,
            padding: 20,
            background: "#fff",
            boxShadow: "0 4px 24px rgba(0,0,0,0.04)",
          }}
        >
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 18, color: "#111827" }}>
              Iniciar examen
            </div>
            <div style={{ color: "#6b7280", fontSize: 14 }}>
              {cursoId
                ? "Selecciona tu examen y horario, luego ingresa el código."
                : "Selecciona un examen disponible para ti."}
            </div>
          </div>

          {/* Selección de examen */}
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", marginBottom: 6, fontWeight: 600 }}>
              Examen
            </label>
            {examOptions.length <= 1 ? (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "#eef2ff",
                  border: "1px solid #c7d2fe",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
                title={
                  examOptions[0] ? `Examen ID ${examOptions[0].id}` : "Sin exámenes"
                }
              >
                {examOptions[0] ? (
                  <>
                    <input type="radio" checked readOnly />
                    <span style={{ fontWeight: 600 }}>{examOptions[0].nombre}</span>
                  </>
                ) : (
                  <strong>No tienes exámenes publicados{cursoId ? " en este curso" : ""}.</strong>
                )}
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
                  borderRadius: 10,
                  border: "1px solid #d1d5db",
                  outline: "none",
                  background: "#fff",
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

          {/* Horarios */}
          {!allowBypass && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", marginBottom: 6, fontWeight: 600 }}>
                Horario
              </label>
              {allowedSlots.length <= 1 ? (
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: "#ecfeff",
                    border: "1px solid #a5f3fc",
                  }}
                >
                  {allowedSlots[0] ? (
                    <>
                      <strong>Tu horario:</strong>{" "}
                      {fmtDate(allowedSlots[0].fecha_examen)}{" "}
                      {fmtTime(allowedSlots[0].hora_inicio)}–{fmtTime(allowedSlots[0].hora_fin)}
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
                    </>
                  ) : (
                    <strong>No tienes horarios publicados para este examen.</strong>
                  )}
                </div>
              ) : (
                <select
                  value={horarioId}
                  onChange={(e) => setHorarioId(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid #d1d5db",
                    outline: "none",
                    background: "#fff",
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
          )}

          {/* Código / contraseña */}
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input
              type="password"
              placeholder={allowBypass ? "Código (opcional por bypass)" : "Contraseña / código del examen"}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              style={{
                flex: 1,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #d1d5db",
                outline: "none",
                background: "#fff",
              }}
              required={!allowBypass}
            />
            <button
              type="submit"
              disabled={
                loading ||
                !selectedExamId ||
                (!allowBypass &&
                  ((allowedSlots.length > 1 && !horarioId) ||
                    (allowedSlots.length === 1 && !horarioId && !allowedSlots[0]?.horario_id)))
              }
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background: loading ? "#9ca3af" : "#2563eb",
                color: "white",
                cursor: loading ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
                boxShadow: "0 2px 10px rgba(37,99,235,0.25)",
              }}
            >
              {loading ? "Validando…" : allowBypass ? "Entrar (Bypass)" : "Ingresar"}
            </button>
          </div>

          {error && (
            <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>
              {error}
            </p>
          )}
        </form>
      ) : !examen ? (
        <div style={{ padding: 24, textAlign: "center" }}>
          <h2>Cargando examen…</h2>
        </div>
      ) : !examen.activo && !allowBypass ? (
        <div style={{ padding: 24, textAlign: "center" }}>
          <h2>Examen no disponible</h2>
        </div>
      ) : (
        <>
          {/* Barra de estado */}
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              justifyContent: "space-between",
              margin: "16px 0",
              padding: "12px 16px",
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              background: "#f8fafc",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong>Tiempo:</strong>
              <span
                style={{
                  fontVariantNumeric: "tabular-nums",
                  padding: "4px 8px",
                  borderRadius: 8,
                  background: timeLeft <= 60 ? "#fee2e2" : "#e0f2fe",
                }}
              >
                {minutosSegundos}
              </span>
            </div>
            <div style={{ flex: 1, margin: "0 16px" }}>
              <div
                style={{
                  height: 8,
                  width: "100%",
                  background: "#e5e7eb",
                  borderRadius: 999,
                  overflow: "hidden",
                }}
                aria-label="Progreso de preguntas"
              >
                <div
                  style={{
                    width: `${questionPct}%`,
                    height: "100%",
                    background: "#10b981",
                    transition: "width .5s ease",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  color: "#6b7280",
                  marginTop: 6,
                }}
              >
                <span>
                  Pregunta {Math.min(currentIndex + 1, examen.preguntas.length)} de{" "}
                  {examen.preguntas.length}
                </span>
                {typeof examen.porcentaje_aprobacion !== "undefined" && (
                  <span>Aprobación: {examen.porcentaje_aprobacion}%</span>
                )}
              </div>
            </div>
            <div>
              <button
                onClick={() => handleSubmit(false)}
                disabled={enviado}
                style={{
                  padding: "10px 16px",
                  borderRadius: 10,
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

          {/* Resultado global */}
          {resultado && (
            <div
              style={{
                margin: "16px 0",
                padding: "12px 16px",
                borderRadius: 12,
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
                borderRadius: 12,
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
                <p style={{ color: "#6b7280" }}>Presentación #{presentacion.presentacion_id}</p>
              )}
              <button
                onClick={() => navigate("/")}
                style={{
                  marginTop: 8,
                  padding: "8px 12px",
                  borderRadius: 10,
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

/* ----------------------------- Pregunta actual ----------------------------- */
function PreguntaActual({ pregunta, valor, locked, setAnswer, nextQuestion, isLast }) {
  if (!pregunta) return null;
  const tipo = pregunta.tipo_pregunta;
  const opcionesNorm = normalizeOpciones(pregunta.opciones);

  return (
    <div
      style={{
        padding: 18,
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        marginBottom: 12,
        background: "#fff",
        boxShadow: "0 2px 16px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{pregunta.pregunta}</div>
        <div style={{ color: "#6b7280", fontSize: 12 }}>
          {pregunta.puntos ?? 1} punto{(pregunta.puntos ?? 1) === 1 ? "" : "s"}
        </div>
      </div>

      {/* Opción única */}
      {tipo === "opcion_multiple" && (
        opcionesNorm.length > 0 ? (
          <div style={{ display: "grid", gap: 8 }}>
            {opcionesNorm.map((op, idx) => {
              const id = Number(op.id ?? idx + 1);
              const label = op.texto ?? op.label ?? String(op);
              const checked = Number(valor) === id;
              return (
                <label
                  key={id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    cursor: "pointer",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: `1px solid ${checked ? "#2563eb" : "#e5e7eb"}`,
                    background: checked ? "#eff6ff" : "#fff",
                  }}
                >
                  <input
                    type="radio"
                    name={`p_${pregunta.id}`}
                    disabled={locked.has(pregunta.id)}
                    checked={checked}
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
          <div style={{ display: "grid", gap: 8 }}>
            {opcionesNorm.map((op, idx) => {
              const id = Number(op.id ?? idx + 1);
              const label = op.texto ?? op.label ?? String(op);
              const set = new Set((Array.isArray(valor) ? valor : []).map(Number));
              const checked = set.has(id);
              return (
                <label
                  key={id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    cursor: "pointer",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: `1px solid ${checked ? "#10b981" : "#e5e7eb"}`,
                    background: checked ? "#ecfdf5" : "#fff",
                  }}
                >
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

      {/* Verdadero/Falso */}
      {tipo === "verdadero_falso" && (
        <div style={{ display: "flex", gap: 12 }}>
          <label style={{ display: "flex", gap: 8, cursor: "pointer", padding: "8px 10px", borderRadius: 10, border: "1px solid #e5e7eb" }}>
            <input
              type="radio"
              name={`p_${pregunta.id}`}
              disabled={locked.has(pregunta.id)}
              checked={valor === true}
              onChange={() => setAnswer(pregunta.id, true)}
            />
            Verdadero
          </label>
          <label style={{ display: "flex", gap: 8, cursor: "pointer", padding: "8px 10px", borderRadius: 10, border: "1px solid #e5e7eb" }}>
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

      {/* Respuesta corta / completar */}
      {(tipo === "completar" || tipo === "respuesta_corta") && (
        <input
          type="text"
          disabled={locked.has(pregunta.id)}
          placeholder="Escribe tu respuesta…"
          value={valor || ""}
          onChange={(e) => setAnswer(pregunta.id, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") nextQuestion();
          }}
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid #d1d5db",
            outline: "none",
          }}
        />
      )}

      {(tipo === "emparejamiento" || tipo === "ordenamiento") && (
        <div style={{ color: "#6b7280" }}>
          Tipo de pregunta no soportado en esta vista (próximamente).
        </div>
      )}

      <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
        <button
          onClick={nextQuestion}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            border: "none",
            background: "#2563eb",
            color: "white",
            cursor: "pointer",
            boxShadow: "0 2px 10px rgba(37,99,235,0.25)",
          }}
        >
          {isLast ? "Enviar examen" : "Siguiente"}
        </button>
      </div>
    </div>
  );
}

export default Examen;
