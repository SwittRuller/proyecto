// src/pages/Examen.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { useAuth } from "../context/AuthContext";
import PreguntaExamTestRenderer from "./tareas/renderers/PreguntaExamTestRenderer";

const fmtDate = (d) => { try { const [y, m, da] = String(d).split("-"); return `${da}/${m}/${y}`; } catch { return d; } };
const fmtTime = (t) => String(t).slice(0, 5);

// ===== Helpers de shape/normalización (idénticos a NivelTest donde aplica)
const ensureJSON = (v, def = {}) => {
  if (v == null) return def;
  if (typeof v === "string") { try { return JSON.parse(v); } catch { return def; } }
  return (typeof v === "object") ? v : def;
};

const sanitizeForSchema = (q, raw) => {
  const t = (q?.tipo || q?.tipo_pregunta || "").toLowerCase();
  if (raw == null) return null;

  if (t === "seleccion_multiple") {
    const arr = Array.isArray(raw) ? raw : [raw];
    const clean = arr.map(v => String(v).trim()).filter(Boolean);
    return clean.length ? clean : null;
  }

  if (t === "verdadero_falso") {
    const s = String(raw).trim(); // esperamos ids string, ej "verdadero"/"falso" o id de opción
    return s || null;
    // si tu backend espera booleanos, adapta aquí (p.ej. return s === "verdadero")
  }

  if (t === "respuesta_corta") {
    const s = String(raw).trim();
    return s || null;
  }

  if (t === "completar") {
    const arr = Array.isArray(raw) ? raw : [raw];
    const clean = arr.map(v => String(v).trim()).filter(Boolean);
    return clean.length ? clean : null;
  }

  if (t === "ordenamiento") {
    const arr = Array.isArray(raw) ? raw : [raw];
    const clean = arr.map(v => String(v).trim()).filter(Boolean);
    return clean.length ? clean : null;
  }

  if (t === "emparejamiento") {
    const arr = Array.isArray(raw) ? raw : [raw];
    const clean = arr.map(v => String(v).trim()).filter(s => !!s && s.includes("|"));
    return clean.length ? clean : null;
  }

  const s = String(raw).trim();
  return s || null;
};

const parseJSON = (v, def = null) => { try { return typeof v === "string" ? JSON.parse(v) : (v ?? def); } catch { return def; } };

// ======================== Componente principal ========================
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
    finishExam,
  } = useFuncion();

  // --------------------- State principal ---------------------
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [course, setCourse] = useState(null);
  const [mySchedule, setMySchedule] = useState(null);
  const [examId, setExamId] = useState(null);

  const [resumeOffer, setResumeOffer] = useState(null);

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
  const lastSavedRef = useRef(""); // fingerprint para evitar saves redundantes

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
            estado: b.presentacion_estado ?? null,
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
        if (running && running.presentacion_id) {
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

  // --------------------- Calificación local (adaptada a nuevos tipos) ---------------------
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const calificar = () => {
    if (!examen) return null;
    let puntosTotal = 0, puntosGanados = 0, autoGradables = 0;
    const detalle = [];

    (examen.preguntas || []).forEach((p) => {
      const tipo = String(p.tipo_pregunta || p.tipo || "").toLowerCase();
      const puntos = Number(p.puntos ?? 1) || 1;
      const ansRaw = answers[p.id];
      const keyRaw = ensureJSON(p.respuesta_correcta, p.respuesta_correcta ?? null); // puede venir como objeto o JSON
      const hasKey = typeof keyRaw !== "undefined" && keyRaw !== null;

      if (hasKey) { puntosTotal += puntos; autoGradables++; }

      let correcto = null;
      let comentario = "";

      if (tipo === "seleccion_multiple") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const selected = Array.isArray(ansRaw) ? ansRaw.map(String) : [];
          const correctIds = Array.isArray(keyRaw?.correctas) ? keyRaw.correctas.map(String) :
            Array.isArray(keyRaw) ? keyRaw.map(String) :
              (keyRaw?.id ? [String(keyRaw.id)] : []);
          const a = [...selected].sort();
          const b = [...correctIds].sort();
          correcto = JSON.stringify(a) === JSON.stringify(b);
        }
      } else if (tipo === "verdadero_falso") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const expected = String(keyRaw?.respuesta ?? keyRaw).toLowerCase();
          const given = String(ansRaw ?? "").toLowerCase();
          correcto = expected && given ? norm(expected) === norm(given) : false;
        }
      } else if (tipo === "respuesta_corta") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const expected = String(keyRaw?.respuesta ?? keyRaw);
          correcto = norm(ansRaw) === norm(expected);
        }
      } else if (tipo === "completar") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const expected = Array.isArray(keyRaw?.respuestas) ? keyRaw.respuestas : (Array.isArray(keyRaw) ? keyRaw : []);
          const given = Array.isArray(ansRaw) ? ansRaw : [];
          correcto = expected.length === given.length && expected.every((x, i) => norm(x) === norm(given[i]));
        }
      } else if (tipo === "ordenamiento") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const expected = Array.isArray(keyRaw?.orden_correcto) ? keyRaw.orden_correcto.map(String) :
            Array.isArray(keyRaw) ? keyRaw.map(String) : [];
          const given = Array.isArray(ansRaw) ? ansRaw.map(String) : [];
          correcto = expected.length > 0 && JSON.stringify(expected) === JSON.stringify(given);
        }
      } else if (tipo === "emparejamiento") {
        if (!hasKey) { comentario = "Sin clave publicada."; }
        else {
          const expectedPairs = Array.isArray(keyRaw?.pares_correctos) ? keyRaw.pares_correctos : [];
          const expectedSet = new Set(expectedPairs.map(p => `${p.a}|${p.b}`));
          const given = Array.isArray(ansRaw) ? ansRaw : [];
          const givenSet = new Set(given.map(String));
          correcto = expectedSet.size > 0 && expectedSet.size === givenSet.size && [...expectedSet].every(x => givenSet.has(x));
        }
      } else {
        correcto = null;
        comentario = "Calificación automática no disponible.";
      }

      if (correcto === true) puntosGanados += puntos;

      detalle.push({
        preguntaId: p.id,
        puntos: hasKey ? puntos : 0,
        respuesta: ansRaw ?? null,
        correcto,
        explicacion: p.explicacion || comentario,
      });
    });

    const porcentaje = puntosTotal > 0 ? Math.round((puntosGanados / puntosTotal) * 10000) / 100 : null;
    const aprobado = porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null;
    return { puntosGanados, puntosTotal, porcentaje, aprobado, autoGradables, detalle };
  };

  // --------------------- Autosave (mismo shape que NivelTest) ---------------------
  const buildDraftAndPayload = useCallback(() => {
    if (!examen?.preguntas?.length) return { draft: {}, payloadArray: [], index: currentIndex };
    const draft = (examen.preguntas || []).reduce((acc, q) => {
      const v = sanitizeForSchema(q, answers[q.id]);
      acc[String(q.id)] = (v === null ? null : v);
      return acc;
    }, {});
    const payloadArray = Object.entries(draft).map(([preguntaId, v]) =>
      v == null ? { preguntaId: String(preguntaId) } : { preguntaId: String(preguntaId), respuesta: v }
    );
    return { draft, payloadArray, index: currentIndex };
  }, [examen?.preguntas, answers, currentIndex]);

  const flushSave = async (force = false) => {
    try {
      if (!presentacion?.presentacion_id) return;
      const { draft, payloadArray, index } = buildDraftAndPayload();
      const fingerprint = JSON.stringify({ draft, index });
      if (!force && fingerprint === lastSavedRef.current) return;

      // intentamos API con shape array + índice (como NivelTest). Los args extra se ignoran si no aplica.
      await saveExamProgress?.(presentacion.presentacion_id, payloadArray, index);
      lastSavedRef.current = fingerprint;

      // guarda copia local (y compat con formato antiguo)
      localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ draft, index, ts: Date.now() }));
    } catch (e) {
      // fallback local
      try {
        const { draft, index } = buildDraftAndPayload();
        localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ draft, index, ts: Date.now(), pending: true }));
      } catch { }
    }
  };

  const queueSave = () => {
    if (!accesoConcedido || enviado) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushSave(false), 600);
  };

  // Guardar índice actual cada vez que cambie
  useEffect(() => {
    if (!accesoConcedido || enviado) return;
    queueSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex]);

  const setAnswer = (preguntaId, value) => {
    if (enviado) return;
    setAnswers((prev) => {
      const next = { ...prev, [preguntaId]: value };
      queueSave();
      return next;
    });
  };

  // --------------------- Navegación ---------------------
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
        const { payloadArray, index } = buildDraftAndPayload();
        if (typeof finishExam === "function") {
          await finishExam(presentacion.presentacion_id, {
            respuestas: payloadArray, // <-- shape alineado con NivelTest
            index,
            porcentaje_obtenido: r?.porcentaje ?? null,
            aprobado: r?.aprobado ?? null,
            motivo: auto ? "timeout" : "envio"
          });
        } else {
          await saveExamProgress?.(presentacion.presentacion_id, payloadArray, index);
        }
        localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1");
        localStorage.removeItem(`exam_prog:${presentacion.presentacion_id}`);
      }
    } catch {
      if (presentacion?.presentacion_id) {
        localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1");
      }
    }
  };

  // --------------------- Enviar ---------------------
  const doSubmit = async (auto = false) => {
    if (enviado) return;
    const r = calificar(); // cálculo local antes de cerrar
    await flushSave(true);
    await finalizeAttempt(r, auto);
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
      try {
        const { payloadArray, index } = buildDraftAndPayload();
        navigator.sendBeacon?.(
          `/api/exams/presentations/${presentacion.presentacion_id}/save-progress`,
          new Blob([JSON.stringify({ respuestas: payloadArray, index })], { type: "application/json" })
        );
      } catch { }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [presentacion?.presentacion_id, enviado, buildDraftAndPayload]);

  // --------------------- Reanudar ---------------------
  const handleAcceptResume = async () => {
    if (!resumeOffer?.presentacion_id) return;
    try {
      setLoading(true); setError("");

      if (localStorage.getItem(`exam_final:${resumeOffer.presentacion_id}`)) {
        setResumeOffer(null);
        setLoading(false);
        return;
      }

      const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen");
      const examMerged = { ...(data.exam || {}), preguntas: data.questions || [] };
      setExamen(examMerged);

      // restaurar respuestas: soporta progreso del server y el local viejo
      const progress = resumeOffer.progress || {};
      let restoredDraft = progress.draft || {};
      let restoredIndex = Number.isInteger(progress.index) ? progress.index : 0;
      try {
        const local = JSON.parse(localStorage.getItem(`exam_prog:${resumeOffer.presentacion_id}`) || "null");
        if (local && (!progress.ts || (local.ts && local.ts > progress.ts))) {
          if (local.draft) restoredDraft = local.draft;
          if (Number.isInteger(local.index)) restoredIndex = local.index;
        } else if (progress.answers) {
          // compat antiguo: convertir answers plano a draft
          restoredDraft = Object.fromEntries(Object.entries(progress.answers).map(([k,v]) => [String(k), v]));
        }
      } catch {}

      // convertir draft al estado answers (mismo shape)
      setAnswers(restoredDraft);
      setCurrentIndex(restoredIndex);

      setPresentacion(resumeOffer);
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

  // --------------------- Iniciar ---------------------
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
      lastSavedRef.current = ""; // reset fingerprint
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
          lastSavedRef.current = "";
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
    return (examen.preguntas || []).reduce((acc, q) => {
      const v = answers[q.id];
      if (v == null) return acc;
      if (Array.isArray(v)) return acc + (v.length > 0 ? 1 : 0);
      return acc + (String(v).trim() ? 1 : 0);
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
      )}

      {/* Ejecución */}
      {accesoConcedido && examen && (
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

            {/* Pregunta actual (renderer unificado con media) */}
            {!enviado && examen.preguntas?.length > 0 && (
              <div style={{ padding: 18, border: "1px solid #e5e7eb", borderRadius: 12, marginBottom: 12, background: "#fff" }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{examen.preguntas[currentIndex]?.pregunta || examen.preguntas[currentIndex]?.enunciado || "Pregunta"}</div>
                  <div style={{ color: "#6b7280", fontSize: 12 }}>{Number(examen.preguntas[currentIndex]?.puntos ?? 1) || 1} punto(s)</div>
                </div>

                <PreguntaExamTestRenderer
                  question={examen.preguntas[currentIndex]}
                  value={answers[examen.preguntas[currentIndex]?.id]}
                  onChange={(val) => setAnswer(examen.preguntas[currentIndex]?.id, val)}
                />

                <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  {currentIndex < totalQuestions - 1 ? (
                    <button onClick={nextQuestion} disabled={enviado || timeLeft <= 0} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}>
                      Siguiente
                    </button>
                  ) : (
                    <button onClick={() =>
                      askConfirm(
                        "Enviar examen",
                        "Vas a enviar el examen completo. ¿Deseas continuar?",
                        () => { closeConfirm(); doSubmit(false); }
                      )
                    } disabled={enviado || timeLeft <= 0} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff" }}>
                      Enviar examen
                    </button>
                  )}
                </div>
              </div>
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
      )}

      {error && !accesoConcedido && <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>{error}</p>}

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirm.open}
        title={confirm.title}
        message={confirm.message}
        onCancel={closeConfirm}
        onConfirm={confirm.onConfirm}
      />
    </div>
  );
}

/* ----------------------------- Navegador de preguntas ----------------------------- */
function QuestionNavigator({ preguntas, answers, currentIndex, onGo, disabled }) {
  const answered = (id) => {
    const v = answers?.[id];
    if (v == null) return false;
    if (Array.isArray(v)) return v.length > 0;
    return String(v).trim() !== "";
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
      {preguntas.map((p, idx) => {
        const key = `${String(p.id)}|${p.orden ?? idx}`;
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
