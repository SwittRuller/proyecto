import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { useAuth } from "../context/AuthContext";

const fmtDate = (d) => { try { const [y, m, da] = String(d).split("-"); return `${da}/${m}/${y}`; } catch { return d; } };
const fmtTime = (t) => String(t).slice(0, 5);

export default function Examen() {
  const { codigoCurso } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qaMode = searchParams.get("qa") === "1" || searchParams.get("qa") === "true";

  const { user } = useAuth();
  const {
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
    resumeRunningExamAttempt,
    saveExamProgress,
    finishExam, // 👈 opcional: si tu backend lo expone, lo usamos para cerrar el intento
  } = useFuncion();

  // --------------------- State principal ---------------------
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [course, setCourse] = useState(null);
  const [mySchedule, setMySchedule] = useState(null);
  const [examId, setExamId] = useState(null);

  // Intento detectado para ofrecer "Continuar"
  const [resumeOffer, setResumeOffer] = useState(null); // {presentacion_id, remaining_seconds, total_seconds?, progress, estado?}

  // Ejecución
  const [codigo, setCodigo] = useState("");
  const [accesoConcedido, setAccesoConcedido] = useState(false);
  const [presentacion, setPresentacion] = useState(null); // { presentacion_id, remaining_seconds, ... }
  const [examen, setExamen] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [resultado, setResultado] = useState(null);

  const [timeLeft, setTimeLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);

  const timerRef = useRef(null);
  const saveTimer = useRef(null);

  // Confirm modal
  const [confirm, setConfirm] = useState({ open: false, title: "", message: "", onConfirm: null });
  const askConfirm = (title, message, onConfirm) => setConfirm({ open: true, title, message, onConfirm });
  const closeConfirm = () => setConfirm((c) => ({ ...c, open: false, onConfirm: null }));


  // --------------------- Cargar curso + mi horario ---------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true); setError("");
        const c = await resolveStudentCourseByCode?.(codigoCurso);
        if (!alive) return;
        if (!c?.id) { setError("Curso no encontrado o no estás inscrito."); setCourse(null); return; }
        setCourse(c);

        const mine = await fetchMyExamBookings?.({ curso_id: Number(c.id), upcoming: true, user_id: user?.id });
        const list = Array.isArray(mine?.bookings) ? mine.bookings : (mine?.items || []);
        const b = list[0] || null;
        if (!alive) return;
        if (!b) { setError("No tienes un horario agendado para este curso."); setMySchedule(null); return; }

        setMySchedule({
          horario_id: b.horario_id ?? b.horario_examen_id ?? b.horario_id,
          fecha_examen: b.fecha_examen,
          hora_inicio: b.hora_inicio,
          hora_fin: b.hora_fin,
          presentacion: {
            id: b.presentacion_id ?? null,
            estado: b.presentacion_estado ?? null,               // 'pendiente' | 'en_progreso' | 'completado' | 'abandonado'
            examen_id: b.presentacion_examen_id ?? null,
            porcentaje: b.porcentaje_obtenido ?? null,
            aprobado: b.aprobado ?? null,
            fecha_finalizacion: b.presentacion_fecha_finalizacion ?? null,
            remaining_seconds: b.presentacion_remaining_seconds ?? null,
            completada: !!b.presentacion_completada
          }
        });
      } catch (e) {
        if (!alive) return;
        setError(e?.message || "No se pudo cargar tu horario."); setMySchedule(null);
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [codigoCurso, resolveStudentCourseByCode, fetchMyExamBookings, user?.id]);

  // --------------------- Elegir examen aleatorio del curso ---------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!course?.id) { setExamId(null); return; }
      try {
        const data = await fetchCourseExams?.(Number(course.id));
        const items = Array.isArray(data?.items) ? data.items : [];
        if (!alive) return;
        const uniqueExamIds = [...new Set(items.map(it => it?.exam?.id).filter(Boolean))];
        if (!uniqueExamIds.length) { setExamId(null); return; }
        const randomExamId = uniqueExamIds[Math.floor(Math.random() * uniqueExamIds.length)];
        setExamId(randomExamId);
      } catch {
        if (!alive) return;
        setExamId(null);
      }
    })();
    return () => { alive = false; };
  }, [course?.id, fetchCourseExams]);

  // --------------------- Intentar reanudar (solo ofrecer) ---------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!course?.id || !mySchedule?.horario_id || !examId) return;
      try {
        setError("");
        const running = await resumeRunningExamAttempt(
          Number(examId),
          { horario_id: Number(mySchedule.horario_id) }
        );
        if (!alive) return;
        console.log(running)
        if (running && running.presentacion_id) {
          // 🔒 Filtros: no ofrecer continuar si ya está finalizado, sin tiempo o marcado localmente como finalizado.
          const isFinishedServer = (String(running.estado || "").toLowerCase() === "completado" || String(running.estado || "").toLowerCase() === "abandonado") || running.finished === true;
          const noTimeLeft = Number(running.remaining_seconds || 0) <= 0;
          const finishedLocal = !!localStorage.getItem(`exam_final:${running.presentacion_id}`);
          if (!isFinishedServer && !noTimeLeft && !finishedLocal) {
            setResumeOffer(running);
          } else {
            setResumeOffer(null);
          }
        }
      } catch (e) {
        // 404 / NO_RUNNING -> flujo normal
        if (!(e?.code === "NO_RUNNING" || e?.status === 404)) {
          setError(e?.message || "No se pudo verificar si tenías un intento en curso.");
        }
      }
    })();
    return () => { alive = false; };
  }, [course?.id, mySchedule?.horario_id, examId, resumeRunningExamAttempt]);

  // --------------------- Timer de cuenta regresiva ---------------------
  useEffect(() => {
    if (!accesoConcedido || enviado) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); handleSubmit(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [accesoConcedido, enviado]);

  const minutosSegundos = useMemo(() => {
    const m = String(Math.floor(timeLeft / 60)).padStart(2, "0");
    const s = String(timeLeft % 60).padStart(2, "0");
    return `${m}:${s}`;
  }, [timeLeft]);

  // --------------------- Calificación local ---------------------
  const calificar = () => {
    if (!examen) return null;
    let puntosTotal = 0, puntosGanados = 0, autoGradables = 0;
    const detalle = [];

    (examen.preguntas || []).forEach((p) => {
      const tipo = normalizeTipo(p.tipo_pregunta);
      const puntos = p.puntos ?? 1;
      const ans = answers[p.id];
      let correcto = null;
      let comentario = "";

      const keyRaw = parseJSON(p.respuesta_correcta, undefined);
      const hasKey = typeof keyRaw !== "undefined" && keyRaw !== null;

      if (hasKey) { puntosTotal += puntos; autoGradables++; }

      switch (tipo) {
        case "seleccion_multiple": {
          if (!hasKey) break;
          const key = keyRaw;
          if (Array.isArray(key)) {
            // múltiple: comparar conjuntos numéricos
            const esperado = new Set(key.map(Number));
            const dado = new Set((Array.isArray(ans) ? ans : []).map(Number));
            correcto = esperado.size === dado.size && [...esperado].every(x => dado.has(x));
          } else {
            // única: comparar id numérico
            correcto = Number(ans) === Number(key);
          }
          break;
        }

        case "verdadero_falso": {
          if (!hasKey) break;
          correcto = typeof ans === "boolean" && ans === keyRaw;
          break;
        }

        case "completar":
        case "respuesta_corta": {
          if (!hasKey) break;
          const norm = (s) => (s || "")
            .toString()
            .normalize("NFD").replace(/\p{Diacritic}/gu, "")
            .trim().toLowerCase();
          const esperados = Array.isArray(keyRaw) ? keyRaw.map(norm) : [norm(keyRaw)];
          correcto = ans ? esperados.includes(norm(ans)) : false;
          break;
        }

        default:
          correcto = null;
          comentario = "Calificación automática no disponible.";
      }

      if (correcto === true) puntosGanados += puntos;

      detalle.push({
        preguntaId: p.id,
        puntos: hasKey ? puntos : 0,
        respuesta: ans ?? null,
        correcto,
        explicacion: p.explicacion || comentario,
      });
    });

    const porcentaje = puntosTotal > 0 ? Math.round((puntosGanados / puntosTotal) * 10000) / 100 : null;
    const aprobado = porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null;
    return { puntosGanados, puntosTotal, porcentaje, aprobado, autoGradables, detalle };
  };

  // --------------------- Autosave ---------------------
  const flushSave = async (payload) => {
    try {
      if (!presentacion?.presentacion_id) return;
      await saveExamProgress?.(presentacion.presentacion_id, payload);
      localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ ...payload, ts: Date.now() }));
    } catch {
      localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ ...payload, ts: Date.now(), pending: true }));
    }
  };

  const queueSave = (payload) => {
    if (!accesoConcedido || enviado) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushSave(payload), 700);
  };

  // Guardar índice actual cada vez que cambie
  useEffect(() => {
    if (!accesoConcedido || enviado) return;
    queueSave({ answers, currentIndex });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  const setAnswer = (preguntaId, value) => {
    if (enviado) return;
    setAnswers((prev) => {
      const next = { ...prev, [preguntaId]: value };
      queueSave({ answers: next, currentIndex });
      return next;
    });
  };

  // --------------------- Navegación de preguntas ---------------------
  const goTo = (idx) => {
    if (!examen || enviado) return;
    const clamped = Math.min(Math.max(0, idx), (examen.preguntas?.length || 1) - 1);
    setCurrentIndex(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const nextQuestion = () => goTo(currentIndex + 1);
  const prevQuestion = () => goTo(currentIndex - 1);

  // --------------------- Finalizar (servidor + cliente) ---------------------
  const finalizeAttempt = async (r, auto = false) => {
    try {
      if (presentacion?.presentacion_id) {
        // 1) servidor
        if (typeof finishExam === "function") {
          await finishExam(presentacion.presentacion_id, {
            answers,
            currentIndex,
            porcentaje_obtenido: r?.porcentaje ?? null,
            aprobado: r?.aprobado ?? null,
            motivo: auto ? "timeout" : "envio"
          });
        } else {
          await saveExamProgress?.(presentacion.presentacion_id, { answers, currentIndex, finished: true });
        }
        // 2) cliente
        localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1");
        localStorage.removeItem(`exam_prog:${presentacion.presentacion_id}`);
      }
    } catch {
      // Aunque falle, marcamos localmente para evitar "Continuar".
      if (presentacion?.presentacion_id) {
        localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1");
      }
    }
  };

  // --------------------- Enviar ---------------------
  const doSubmit = async (auto = false) => {
    if (enviado) return;
    const r = calificar(); // ← calcula primero
    await flushSave({ answers, currentIndex, finished: true });
    await finalizeAttempt(r, auto); // ← pásalo para guardar porcentaje/aprobado
    setResultado(r);
    setEnviado(true);
    clearInterval(timerRef.current);
    if (!auto) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (auto = false) => {
    if (auto) return void doSubmit(true);
    askConfirm(
      "Enviar examen",
      "¿Estás seguro de que deseas enviar ahora tus respuestas? Luego no podrás modificarlas.",
      () => { closeConfirm(); doSubmit(false); }
    );
  };

  // --------------------- Cerrar pestaña -> save rápido ---------------------
  useEffect(() => {
    const onUnload = () => {
      if (!presentacion?.presentacion_id || enviado) return;
      const payload = { answers, currentIndex };
      try {
        navigator.sendBeacon?.(
          `/api/exams/presentations/${presentacion.presentacion_id}/save-progress`,
          new Blob([JSON.stringify(payload)], { type: "application/json" })
        );
      } catch { }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [presentacion?.presentacion_id, answers, currentIndex, enviado]);

  // --------------------- Aceptar “Continuar donde lo dejaste” ---------------------
  const handleAcceptResume = async () => {
    if (!resumeOffer?.presentacion_id) return;
    try {
      setLoading(true); setError("");

      // 🔒 si por algún motivo quedó marcado como finalizado localmente, no continuar
      if (localStorage.getItem(`exam_final:${resumeOffer.presentacion_id}`)) {
        setResumeOffer(null);
        setLoading(false);
        return;
      }

      const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
      console.log(data)
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen");
      const examMerged = { ...(data.exam || {}), preguntas: data.questions || [] };
      setExamen(examMerged);

      const progress = resumeOffer.progress || {};
      let restoredAnswers = progress.answers || {};
      try {
        const local = JSON.parse(localStorage.getItem(`exam_prog:${resumeOffer.presentacion_id}`) || "null");
        if (local && (!progress.ts || (local.ts && local.ts > progress.ts))) {
          restoredAnswers = local.answers || restoredAnswers;
        }
      } catch { }

      setPresentacion(resumeOffer);
      setAnswers(restoredAnswers);
      setCurrentIndex(Number.isInteger(progress.currentIndex) ? progress.currentIndex : 0);
      setEnviado(false); setResultado(null);

      const rem = Math.max(0, Number(resumeOffer.remaining_seconds ?? 0));
      const tot = Number(resumeOffer.total_seconds ?? rem);
      setTimeLeft(rem);
      setTotalSeconds(tot > 0 ? tot : rem);

      setAccesoConcedido(true);
      setResumeOffer(null);
    } catch (e) {
      setError(e?.message || "No se pudo reanudar el examen.");
    } finally {
      setLoading(false);
    }
  };

  const handleDiscardResume = () => {
    if (resumeOffer?.presentacion_id) {
      localStorage.removeItem(`exam_prog:${resumeOffer.presentacion_id}`);
    }
    setResumeOffer(null);
  };

  // --------------------- Iniciar normalmente ---------------------
  const handleAcceso = async (e) => {
    e.preventDefault();
    if (!mySchedule?.horario_id) { setError("No tienes horario válido."); return; }
    if (!qaMode && !codigo?.trim()) { setError("Ingresa el código/contraseña."); return; }
    if (!examId) { setError("No hay exámenes disponibles para este curso."); return; }

    try {
      setLoading(true); setError("");
      const codeToSend = (qaMode && !codigo?.trim()) ? "QA-BYPASS" : String(codigo).trim();
      const started = await startExam(Number(examId), {
        horario_id: Number(mySchedule.horario_id),
        codigo: codeToSend,
        strictTime: false,
        qa: qaMode,
      });

      const pres = started?.presentacion_id
        ? started
        : { presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: qaMode };

      setPresentacion(pres);

      const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen");
      const examMerged = { ...(data.exam || {}), preguntas: data.questions || [] };
      setExamen(examMerged);

      const rem = Math.max(0, Number(started?.remaining_seconds ?? (examMerged.tiempo_limite_minutos || 10) * 60));
      const tot = Number(started?.total_seconds ?? rem);
      setTimeLeft(rem);
      setTotalSeconds(tot > 0 ? tot : rem);

      setAccesoConcedido(true);
      setCurrentIndex(0);
      setAnswers({});
      setEnviado(false); setResultado(null);
    } catch (err) {
      let msg = "No se pudo iniciar el examen.";
      const code = err?.code || err?.response?.data?.code;
      const emsg = err?.message || err?.response?.data?.error || err?.response?.data?.message;

      if (qaMode && (code === "INVALID_CODE" || emsg?.includes("INVALID_CODE") || err?.status === 400)) {
        try {
          setPresentacion({ presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: true });
          const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
          if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen");
          setExamen({ ...(data.exam || {}), preguntas: data.questions || [] });
          const secs = (data.exam?.tiempo_limite_minutos || 10) * 60;
          setTimeLeft(secs); setTotalSeconds(secs);
          setAccesoConcedido(true);
          setCurrentIndex(0);
          setAnswers({}); setEnviado(false); setResultado(null);
          return;
        } catch (inner) {
          msg = inner?.message || "No se pudo cargar el examen en modo QA.";
        }
      } else if (code === "OUT_OF_WINDOW" || emsg?.includes("OUT_OF_WINDOW")) {
        msg = "Fuera del horario del examen. Verifica la fecha y hora.";
      } else if (code === "ALREADY_FINISHED" || emsg?.includes("ALREADY_FINISHED")) {
        msg = "Este examen ya fue completado anteriormente.";
      } else if (code === "NO_SCHEDULE" || emsg?.includes("NO_SCHEDULE")) {
        msg = "No tienes un agendamiento válido para este horario.";
      } else if (code === "EXAM_COURSE_MISMATCH" || emsg?.includes("EXAM_COURSE_MISMATCH")) {
        msg = "El examen no pertenece al curso de este horario.";
      } else if (code === "STUDENT_ONLY" || emsg?.includes("STUDENT_ONLY")) {
        msg = "Solo estudiantes pueden iniciar exámenes.";
      } else if (code === "MISSING_STUDENT_ID" || emsg?.includes("MISSING_STUDENT_ID")) {
        msg = "Error de autenticación de estudiante. Intenta cerrar sesión y volver a entrar.";
      } else if (err?.status === 403 || emsg?.includes("403")) {
        msg = "No tienes permisos para acceder a este examen. Verifica tu agendamiento.";
      } else if (err?.status === 400 || emsg?.includes("400")) {
        msg = "Datos inválidos. Verifica el código y el horario.";
      } else if (emsg) {
        msg = emsg;
      }

      setError(msg);
      setTimeout(() => setError(""), 8000);
    } finally {
      setLoading(false);
    }
  };

  // --------------------- UI ---------------------
  const timePct = totalSeconds > 0 ? Math.max(0, Math.min(100, Math.round((timeLeft / totalSeconds) * 100))) : 0;
  const totalQuestions = examen?.preguntas?.length || 0;
  const answeredCount = useMemo(() => {
    if (!examen) return 0;
    return (examen.preguntas || []).reduce((acc, p) => {
      const v = answers[p.id];
      const has = Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && v !== "");
      return acc + (has ? 1 : 0);
    }, 0);
  }, [examen, answers]);

  if (loading && !accesoConcedido && !resumeOffer) {
    return <div style={{ padding: 32, textAlign: "center" }}>Cargando…</div>;
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 12px" }}>
      {/* Encabezado */}
      <div style={{ padding: "18px 20px", borderRadius: 14, background: "linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.12))", border: "1px solid #e5e7eb", marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>📝 Examen — {codigoCurso}</h1>
        <p style={{ margin: "4px 0 0 0", color: "#6b7280", fontSize: 14 }}>
          {resumeOffer ? "Se encontró un intento de examen en curso." : "Se asignará un examen aleatorio disponible en este curso."}
        </p>
      </div>

      {/* Tarjeta de CONTINUAR si hay intento en curso */}
      {resumeOffer && !accesoConcedido && (
        <div style={{ border: "1px solid #a7f3d0", background: "#ecfdf5", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Tienes un examen en curso</div>
          <div style={{ color: "#065f46" }}>
            Presentación #{resumeOffer.presentacion_id} • Tiempo restante:{" "}
            <strong>{Math.floor((resumeOffer.remaining_seconds || 0) / 60)}:{String((resumeOffer.remaining_seconds || 0) % 60).padStart(2, "0")}</strong>
          </div>
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <button onClick={handleAcceptResume} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#16a34a", color: "white", fontWeight: 700 }}>
              Continuar donde lo dejé
            </button>
            <button onClick={handleDiscardResume} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #ef4444", background: "#fff1f2", color: "#991b1b", fontWeight: 700 }}>
              Descartar e iniciar nuevo
            </button>
          </div>
        </div>
      )}

      {/* Panel de acceso (si no hay acceso) */}
      {!accesoConcedido && !resumeOffer && (
        <form onSubmit={handleAcceso} style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 20, background: "#fff", marginBottom: 16 }}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>Tu horario de examen</div>
            <div style={{ color: "#6b7280", fontSize: 14 }}>Debes tener un horario agendado para iniciar.</div>
          </div>

          <div style={{ padding: "12px 14px", borderRadius: 10, background: "#ecfeff", border: "1px solid #a5f3fc", marginBottom: 14 }}>
            {mySchedule ? (
              <>
                <strong>Fecha y hora:</strong>{" "}
                {fmtDate(mySchedule.fecha_examen)} {fmtTime(mySchedule.hora_inicio)}–{fmtTime(mySchedule.hora_fin)}
                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>
                  Horario ID: {mySchedule.horario_id}
                  {examId && <span> • Examen ID: {examId}</span>}
                </div>
                {mySchedule.presentacion?.estado && (
                  <div style={{ marginTop: 8 }}>
                    {mySchedule.presentacion.completada ? (
                      <span style={{ padding: "4px 8px", borderRadius: 8, background: "#dcfce7", color: "#065f46", fontWeight: 700 }}>
                        ✅ Examen completado y enviado
                        {typeof mySchedule.presentacion.porcentaje === "number" && (
                          <> • {mySchedule.presentacion.porcentaje}% {mySchedule.presentacion.aprobado ? "aprobado" : "reprobado"}</>
                        )}
                      </span>
                    ) : mySchedule.presentacion.estado === "en_progreso" ? (
                      <span style={{ padding: "4px 8px", borderRadius: 8, background: "#dbeafe", color: "#1e40af", fontWeight: 700 }}>
                        ⏳ En progreso
                        {Number.isFinite(mySchedule.presentacion.remaining_seconds) && (
                          <> • quedan {Math.floor(mySchedule.presentacion.remaining_seconds / 60)}:
                            {String(mySchedule.presentacion.remaining_seconds % 60).padStart(2, "0")} min</>
                        )}
                      </span>
                    ) : (
                      <span style={{ padding: "4px 8px", borderRadius: 8, background: "#f3f4f6", color: "#374151", fontWeight: 700 }}>
                        Estado: {mySchedule.presentacion.estado}
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <strong>No tienes un horario de examen agendado para este curso.</strong>
            )}
          </div>

          {qaMode && (
            <div style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 10, background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412" }}>
              ⚠️ Modo QA activo: la contraseña se ignora para iniciar el examen.
            </div>
          )}

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {!mySchedule?.presentacion?.completada ? (
              <>
                <input
                  type="password"
                  placeholder={qaMode ? "Contraseña (omitida en QA)" : "Contraseña / código del examen"}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  required={!qaMode}
                  style={{
                    flex: 1,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid #d1d5db"
                  }}
                />
                <button
                  type="submit"
                  disabled={
                    loading ||
                    !mySchedule?.horario_id ||
                    !examId ||
                    mySchedule?.presentacion?.completada === true
                  }
                  style={{
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: loading ? "#9ca3af" : "#2563eb",
                    color: "white",
                    cursor: loading ? "not-allowed" : "pointer"
                  }}
                >
                  {loading ? "Cargando..." : "Iniciar Examen"}
                </button>
              </>
            ) : (
              <div style={{
                padding: "15px",
                backgroundColor: "#f3f4f6",
                border: "1px solid #d1d5db",
                borderRadius: 10,
                textAlign: "center",
                color: "#6b7280"
              }}>
                Examen ya completado
              </div>
            )}
          </div>

          {error && <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>{error}</p>}
        </form>
      )
      }

      {/* Ejecución */}
      {
        accesoConcedido && examen && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16 }}>
            {/* Columna principal */}
            <div>
              {/* Barra de estado */}
              <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", margin: "0 0 12px 0", padding: "12px 16px", border: "1px solid #e5e7eb", borderRadius: 12, background: "#f8fafc" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong>Tiempo:</strong>
                  <span style={{ fontVariantNumeric: "tabular-nums", padding: "4px 8px", borderRadius: 8, background: timeLeft <= 60 ? "#fee2e2" : "#e0f2fe" }}>
                    {minutosSegundos}
                  </span>
                </div>
                <div style={{ flex: 1, margin: "0 16px" }}>
                  <div style={{ height: 8, width: "100%", background: "#e5e7eb", borderRadius: 999, overflow: "hidden" }}>
                    <div style={{ width: `${timePct}%`, height: "100%", background: "#10b981", transition: "width .5s ease" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#6b7280", marginTop: 6 }}>
                    <span>Progreso del tiempo</span>
                    <span>{answeredCount}/{totalQuestions} respondidas</span>
                  </div>
                </div>
                <div>
                  <button
                    onClick={() =>
                      askConfirm(
                        "Enviar ahora",
                        "¿Estás seguro de enviar ahora? No podrás editar tus respuestas.",
                        () => { closeConfirm(); doSubmit(false); }
                      )
                    }
                    disabled={enviado}
                    style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: enviado ? "#9ca3af" : "#16a34a", color: "white" }}
                  >
                    {enviado ? "Enviado" : "Enviar ahora"}
                  </button>
                </div>
              </div>

              {/* Navegación superior (prev/next) */}
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <button onClick={prevQuestion} disabled={enviado || currentIndex <= 0} style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}>
                  ← Anterior
                </button>
                <div style={{ fontWeight: 700 }}>
                  Pregunta {currentIndex + 1} de {totalQuestions}
                </div>
                <button onClick={nextQuestion} disabled={enviado || currentIndex >= totalQuestions - 1} style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}>
                  Siguiente →
                </button>
              </div>

              {/* Pregunta actual */}
              {!enviado && examen.preguntas?.length > 0 && (
                <PreguntaActual
                  pregunta={examen.preguntas[currentIndex]}
                  valor={answers[examen.preguntas[currentIndex]?.id]}
                  readOnly={enviado || timeLeft <= 0}
                  setAnswer={setAnswer}
                  onNext={nextQuestion}
                  onRequestSubmit={() =>
                    askConfirm(
                      "Enviar examen",
                      "Vas a enviar el examen completo. ¿Deseas continuar?",
                      () => { closeConfirm(); doSubmit(false); }
                    )
                  }
                  isLast={currentIndex >= examen.preguntas.length - 1}
                />
              )}

              {/* Resumen final */}
              {enviado && resultado && (
                <div style={{ padding: 16, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fafafa", marginTop: 12 }}>
                  <h3 style={{ marginTop: 0 }}>Resumen</h3>
                  {resultado.porcentaje !== null && (
                    <p><strong>Puntaje:</strong> {resultado.puntosGanados}/{resultado.puntosTotal} ({resultado.porcentaje}%)</p>
                  )}
                  <p><strong>Estado:</strong> {resultado.aprobado === null ? "En revisión" : resultado.aprobado ? "Aprobado ✅" : "Reprobado ❌"}</p>
                  {presentacion?.presentacion_id && <p style={{ color: "#6b7280" }}>Presentación #{presentacion.presentacion_id}</p>}
                  <button onClick={() => navigate("/")} style={{ marginTop: 8, padding: "8px 12px", borderRadius: 10, border: "none", background: "#111827", color: "white" }}>
                    Volver al inicio
                  </button>
                </div>
              )}
            </div>

            {/* Columna derecha: Navegador de preguntas */}
            <aside style={{ position: "sticky", top: 16, alignSelf: "start", border: "1px solid #e5e7eb", background: "#fff", borderRadius: 12, padding: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Preguntas</div>
              <QuestionNavigator
                preguntas={examen.preguntas || []}
                answers={answers}
                currentIndex={currentIndex}
                onGo={goTo}
                disabled={enviado}
              />
              <div style={{ marginTop: 10, fontSize: 12, color: "#6b7280" }}>
                <div>• Azul: actual</div>
                <div>• Verde: respondida</div>
                <div>• Gris: sin responder</div>
              </div>
            </aside>
          </div>
        )
      }

      {error && !accesoConcedido && <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>{error}</p>}

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirm.open}
        title={confirm.title}
        message={confirm.message}
        onCancel={closeConfirm}
        onConfirm={confirm.onConfirm}
      />
    </div >
  );
}

const parseJSON = (v, def = null) => {
  try { return typeof v === "string" ? JSON.parse(v) : (v ?? def); } catch { return def; }
};

// ¿Es selección múltiple (checkboxes) o única (radio)?
// Regla: si respuesta_correcta es array -> múltiple; si trae flags en opciones (multiple: true) -> múltiple; si no -> única.
const isMultiSelect = (pregunta) => {
  if ((pregunta?.tipo_pregunta || "") !== "seleccion_multiple") return false;
  const key = parseJSON(pregunta?.respuesta_correcta, null);
  if (Array.isArray(key)) return true;
  const op = parseJSON(pregunta?.opciones, {});
  return !!(op && (op.multiple === true || op?.type === "multiple" || op?.allowMultiple === true));
};

// Mapea tipos legacy a los del enum actual por seguridad
const normalizeTipo = (t) => {
  if (t === "opcion_multiple") return "seleccion_multiple";       // radio
  if (t === "multi_seleccion") return "seleccion_multiple";       // checkboxes
  return t;
};

// Normaliza opciones a [{id, texto}]
const getOpciones = (pregunta) => {
  const raw = parseJSON(pregunta?.opciones, {});
  const arr = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.opciones)
      ? raw.opciones
      : Array.isArray(raw?.options)
        ? raw.options
        : Array.isArray(raw?.items)
          ? raw.items
          : [];
  return arr.map((it, idx) => {
    if (it && typeof it === "object") {
      return {
        id: Number(it.id ?? idx + 1),
        texto: String(it.texto ?? it.label ?? it.value ?? `Opción ${idx + 1}`),
      };
    }
    return { id: idx + 1, texto: String(it ?? `Opción ${idx + 1}`) };
  });
};


/* ----------------------------- Pregunta actual ----------------------------- */
function PreguntaActual({ pregunta, valor, readOnly, setAnswer, onNext, onRequestSubmit, isLast }) {
  if (!pregunta) return null;

  const opciones = getOpciones(pregunta);
  const tipo = normalizeTipo(pregunta.tipo_pregunta);
  const multiple = tipo === "seleccion_multiple" && isMultiSelect(pregunta);

  return (
    <div style={{ padding: 18, border: "1px solid #e5e7eb", borderRadius: 12, marginBottom: 12, background: "#fff" }}>
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{pregunta.pregunta}</div>
        <div style={{ color: "#6b7280", fontSize: 12 }}>{pregunta.puntos ?? 1} punto(s)</div>
      </div>

      {/* Selección (radio o checkboxes) */}
      {tipo === "seleccion_multiple" && (
        opciones.length ? (
          <div style={{ display: "grid", gap: 8 }}>
            {opciones.map((op, idx) => {
              const id = Number(op.id ?? idx + 1);
              if (multiple) {
                const checked = Array.isArray(valor) ? valor.includes(id) : false;
                return (
                  <label key={id} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${checked ? "#2563eb" : "#e5e7eb"}`, background: checked ? "#eff6ff" : "#fff" }}>
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={checked}
                      onChange={() => {
                        const current = Array.isArray(valor) ? valor : [];
                        const next = checked ? current.filter(v => v !== id) : [...current, id];
                        setAnswer(pregunta.id, next);
                      }}
                    />
                    <span>{op.texto}</span>
                  </label>
                );
              } else {
                const checked = Number(valor) === id;
                return (
                  <label key={id} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${checked ? "#2563eb" : "#e5e7eb"}`, background: checked ? "#eff6ff" : "#fff" }}>
                    <input
                      type="radio"
                      name={`p_${pregunta.id}`}
                      disabled={readOnly}
                      checked={checked}
                      onChange={() => setAnswer(pregunta.id, id)}
                    />
                    <span>{op.texto}</span>
                  </label>
                );
              }
            })}
          </div>
        ) : <div style={{ color: "#6b7280" }}>Esta pregunta no tiene opciones.</div>
      )}

      {tipo === "verdadero_falso" && (
        <div style={{ display: "grid", gap: 8 }}>
          <label style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${valor === true ? "#2563eb" : "#e5e7eb"}`, background: valor === true ? "#eff6ff" : "#fff" }}>
            <input type="radio" name={`p_${pregunta.id}`} disabled={readOnly} checked={valor === true} onChange={() => setAnswer(pregunta.id, true)} />
            <span>Verdadero</span>
          </label>
          <label style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${valor === false ? "#2563eb" : "#e5e7eb"}`, background: valor === false ? "#eff6ff" : "#fff" }}>
            <input type="radio" name={`p_${pregunta.id}`} disabled={readOnly} checked={valor === false} onChange={() => setAnswer(pregunta.id, false)} />
            <span>Falso</span>
          </label>
        </div>
      )}

      {(tipo === "completar" || tipo === "respuesta_corta") && (
        <div>
          <input
            type="text"
            placeholder="Escribe tu respuesta..."
            value={valor || ""}
            disabled={readOnly}
            onChange={(e) => setAnswer(pregunta.id, e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #d1d5db" }}
          />
        </div>
      )}

      {!["seleccion_multiple", "verdadero_falso", "completar", "respuesta_corta"].includes(tipo) && (
        <div style={{ color: "#6b7280", fontStyle: "italic" }}>
          Tipo de pregunta no soportado: {tipo}
        </div>
      )}

      <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 8 }}>
        {!isLast && (
          <button onClick={onNext} disabled={readOnly} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}>
            Siguiente
          </button>
        )}
        {isLast && (
          <button onClick={onRequestSubmit} disabled={readOnly} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff" }}>
            Enviar examen
          </button>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Navegador de preguntas ----------------------------- */
function QuestionNavigator({ preguntas, answers, currentIndex, onGo, disabled }) {
  const answered = (id) => {
    const v = answers?.[id];
    return Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && v !== "");
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
      {preguntas.map((p, idx) => {
        const key = `${String(p.id)}|${p.orden ?? idx}`; // ← única y estable dentro del render
        const isCurrent = idx === currentIndex;
        const has = answered(p.id);
        const bg = isCurrent ? "#dbeafe" : has ? "#dcfce7" : "#f3f4f6";
        const border = isCurrent ? "#3b82f6" : has ? "#22c55e" : "#e5e7eb";
        const color = isCurrent ? "#1e3a8a" : has ? "#065f46" : "#374151";
        return (
          <button key={key}
            onClick={() => onGo(idx)}
            disabled={disabled}
            title={has ? "Respondida" : "Sin responder"}
            style={{
              height: 36,
              borderRadius: 8,
              border: `1px solid ${border}`,
              background: bg,
              color,
              fontWeight: 700,
              cursor: disabled ? "not-allowed" : "pointer"
            }}
          >
            {idx + 1}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------- Modal de confirmación ----------------------------- */
function ConfirmDialog({ open, title, message, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,.35)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999
    }}>
      <div style={{ width: 380, maxWidth: "92vw", background: "#fff", borderRadius: 12, padding: 16, boxShadow: "0 10px 30px rgba(0,0,0,.2)" }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 8 }}>{title || "Confirmar"}</div>
        <div style={{ color: "#374151", marginBottom: 14 }}>{message || "¿Seguro?"}</div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button onClick={onCancel} style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}>
            Cancelar
          </button>
          <button onClick={onConfirm} style={{ padding: "8px 12px", borderRadius: 10, border: "none", background: "#16a34a", color: "#fff" }}>
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}
