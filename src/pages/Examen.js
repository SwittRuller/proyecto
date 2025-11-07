"use client"

// src/pages/Examen.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useNavigate, useSearchParams, useOutletContext } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { useAuth } from "../context/AuthContext"
import PreguntaExamTestRenderer from "./tareas/renderers/PreguntaExamTestRenderer"

const fmtDate = (d) => {
  try {
    const onlyDate = String(d).slice(0, 10) // <-- evita "T00:00:00Z"
    const [y, m, da] = onlyDate.split("-")
    return `${da}/${m}/${y}`
  } catch {
    return String(d)
  }
}

const getItemHorario = (it) => {
  const v =
    it?.horario_examen_id ??
    it?.horario_id ??
    it?.exam?.horario_examen_id ??
    it?.examen?.horario_examen_id ??
    it?.horario?.id ??
    null;
  return v != null ? Number(v) : null;
};

const toBool = (v) => {
  const s = String(v).toLowerCase()
  return v === true || v === 1 || s === "1" || s === "true" || s === "t"
}
const fmtTime = (t) => String(t).slice(0, 5)
// --- Detecta si la presentación asociada al booking está "completada" ---
const isPresentationCompleted = (b) => {
  const presObj =
    b?.presentacion ||
    b?.presentation ||
    (Array.isArray(b?.presentaciones) && b.presentaciones[0]) ||
    (Array.isArray(b?.attempts) && b.attempts[0]) ||
    null;

  const estadoRaw =
    b?.presentacion_estado ??
    b?.estado_presentacion ??
    presObj?.estado ??
    presObj?.status ??
    "";
  const estado = String(estadoRaw || "").toLowerCase();
  const fechaFin =
    b?.presentacion_fecha_finalizacion ??
    b?.fecha_finalizacion ??
    presObj?.fecha_finalizacion ??
    null;

  return (
    estado === "completado" ||
    estado === "completada" ||
    estado === "finalizado" ||
    estado === "finalizada" ||
    (fechaFin != null && String(fechaFin).length > 0)
  );
};

// --- Normaliza un booking a la forma que usa el UI (mySchedule) ---
const bookingToMySchedule = (b) => {
  const candidates = [
    b.is_virtual,
    b.virtual,
    b.horario_is_virtual,
    b.he_is_virtual,       // <-- extra
    b.isVirtual,           // <-- extra
    b.horario_virtual,
    b?.horario?.is_virtual,
  ];
  const firstDefined = candidates.find((v) => v !== undefined && v !== null);

  return {
    horario_id: b.horario_id ?? b.horario_examen_id,
    fecha_examen: b.fecha_examen,
    hora_inicio: b.hora_inicio,
    hora_fin: b.hora_fin,
    is_virtual: toBool(firstDefined),
    habilitado: [b.habilitado, b.enabled, b.is_enabled].some(toBool),
    presentacion: {
      id: b.presentacion_id ?? null,
      estado: b.presentacion_estado ?? (isPresentationCompleted(b) ? "completado" : null),
      examen_id: b.presentacion_examen_id ?? null,
      porcentaje: b.porcentaje_obtenido ?? null,
      aprobado: b.aprobado ?? null,
      fecha_finalizacion: b.presentacion_fecha_finalizacion ?? null,
      remaining_seconds: b.presentacion_remaining_seconds ?? null,
      completada: !!b.presentacion_completada || isPresentationCompleted(b),
    },
  };
};


// ===== Helpers de shape/normalización (idénticos a NivelTest donde aplica)
const ensureJSON = (v, def = {}) => {
  if (v == null) return def
  if (typeof v === "string") {
    try {
      return JSON.parse(v)
    } catch {
      return def
    }
  }
  return typeof v === "object" ? v : def
}

const sanitizeForSchema = (q, raw) => {
  const t = (q?.tipo || q?.tipo_pregunta || "").toLowerCase()
  if (raw == null) return null

  if (t === "seleccion_multiple") {
    const arr = Array.isArray(raw) ? raw : [raw]
    const clean = arr.map((v) => String(v).trim()).filter(Boolean)
    return clean.length ? clean : null
  }

  if (t === "verdadero_falso") {
    const s = String(raw).trim()
    return s || null
  }

  if (t === "respuesta_corta") {
    const s = String(raw).trim()
    return s || null
  }

  if (t === "completar") {
    const arr = Array.isArray(raw) ? raw : [raw]
    const clean = arr.map((v) => String(v).trim()).filter(Boolean)
    return clean.length ? clean : null
  }

  if (t === "ordenamiento") {
    const arr = Array.isArray(raw) ? raw : [raw]
    const clean = arr.map((v) => String(v).trim()).filter(Boolean)
    return clean.length ? clean : null
  }

  if (t === "emparejamiento") {
    const arr = Array.isArray(raw) ? raw : [raw]
    const clean = arr.map((v) => String(v).trim()).filter((s) => !!s && s.includes("|"))
    return clean.length ? clean : null
  }

  const s = String(raw).trim()
  return s || null
}

/// ===== Clave canónica para dedupe =====
const canonicalKey = (q) => {
  // 1) Si vienen fuente+fuente_id desde el backend (includeOrigin=true), usar eso SIEMPRE
  if (q?.fuente && q?.fuente_id != null) return `${q.fuente}:${q.fuente_id}`

  // 2) Si el id es "sp:123:1" o "jip:45:2", recortar el sufijo ":algo"
  const sid = String(q?.id ?? "")
  const m = sid.match(/^([a-z]+:\d+)(?::\d+)?$/i)
  if (m) return m[1]

  // 3) Fallback: usar el id tal cual (string)
  return sid || ""
}

const dedupeByCanonicalKey = (arr) => {
  const seen = new Set()
  const out = []
  for (const q of arr || []) {
    const key = canonicalKey(q)
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    out.push(q)
  }
  return out
}

// ======================== Componente principal ========================
export default function Examen() {
  const { codigoCurso } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const qaMode = searchParams.get("qa") === "1" || searchParams.get("qa") === "true"

  const outletContext = useOutletContext?.() || {}
  const { setHeaderVisible, setFooterVisible } = outletContext

  const { user } = useAuth()
  const {
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
    resumeRunningExamAttempt,
    saveExamProgress,
    finishExam,
  } = useFuncion()

  const fnsRef = React.useRef({
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
    resumeRunningExamAttempt,
    saveExamProgress,
    finishExam,
  })
  useEffect(() => {
    fnsRef.current = {
      resolveStudentCourseByCode,
      fetchMyExamBookings,
      fetchCourseExams,
      startExam,
      getExamWithQuestions,
      resumeRunningExamAttempt,
      saveExamProgress,
      finishExam,
    }
  }, [
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
    resumeRunningExamAttempt,
    saveExamProgress,
    finishExam,
  ])

  // --------------------- State principal ---------------------
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [course, setCourse] = useState(null)
  const [mySchedule, setMySchedule] = useState(null)
  const [examId, setExamId] = useState(null)
  const [courseExams, setCourseExams] = useState([])

  const [resumeOffer, setResumeOffer] = useState(null)

  const [codigo, setCodigo] = useState("")
  const [accesoConcedido, setAccesoConcedido] = useState(false)
  const [presentacion, setPresentacion] = useState(null) // { presentacion_id, remaining_seconds, ... }
  const [examen, setExamen] = useState(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [enviado, setEnviado] = useState(false)
  const [resultado, setResultado] = useState(null)

  const [timeLeft, setTimeLeft] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(0)

  const timerRef = useRef(null)
  const saveTimer = useRef(null)
  const lastSavedRef = useRef("") // fingerprint para evitar saves redundantes
  const [waitingAfterTimeout, setWaitingAfterTimeout] = useState(false)

  // Confirm modal
  const [confirm, setConfirm] = useState({ open: false, title: "", message: "", onConfirm: null })
  const askConfirm = useCallback((title, message, onConfirm) => {
    setConfirm({ open: true, title, message, onConfirm })
  }, [])
  const closeConfirm = useCallback(() => {
    setConfirm((c) => ({ ...c, open: false, onConfirm: null }))
  }, [])

  const refreshMySchedule = useCallback(async () => {
    if (!course?.id) return
    try {
      // 1) upcoming
      const mineUpcoming = await fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: true, user_id: user?.id })
      let list = Array.isArray(mineUpcoming?.bookings) ? mineUpcoming.bookings : mineUpcoming?.items || []

      // ¿hay una completada? (preferir completada si existe)
      let chosen = list.find(isPresentationCompleted) || list[0] || null

      // 2) fallback: sin upcoming (histórico) si no hay nada o no hay completadas
      if (!chosen) {
        const mineAll = await fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: false, user_id: user?.id })
        const all = Array.isArray(mineAll?.bookings) ? mineAll.bookings : mineAll?.items || []
        chosen = all.find(isPresentationCompleted) || all[0] || null
      }

      if (!chosen) return
      setMySchedule(bookingToMySchedule(chosen))
    } catch { }
  }, [course?.id, user?.id, fetchMyExamBookings])

  const calificar = useCallback(() => {
    if (!examen) return null
    let puntosTotal = 0,
      puntosGanados = 0,
      autoGradables = 0
    const detalle = []
      ; (examen.preguntas || []).forEach((p) => {
        const tipo = String(p.tipo_pregunta || p.tipo || "").toLowerCase()
        const puntos = Number(p.puntos ?? 1) || 1
        const ansRaw = answers[p.id]
        const keyRaw = ensureJSON(p.respuesta_correcta, p.respuesta_correcta ?? null)
        const hasKey = typeof keyRaw !== "undefined" && keyRaw !== null

        if (hasKey) {
          puntosTotal += puntos
          autoGradables++
        }

        let correcto = null
        let comentario = ""

        if (tipo === "seleccion_multiple") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const selected = Array.isArray(ansRaw) ? ansRaw.map(String) : []
            const correctIds = Array.isArray(keyRaw?.correctas)
              ? keyRaw.correctas.map(String)
              : Array.isArray(keyRaw)
                ? keyRaw.map(String)
                : keyRaw?.id
                  ? [String(keyRaw.id)]
                  : []
            const a = [...selected].sort()
            const b = [...correctIds].sort()
            correcto = JSON.stringify(a) === JSON.stringify(b)
          }
        } else if (tipo === "verdadero_falso") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const expected = String(keyRaw?.respuesta ?? keyRaw).toLowerCase()
            const given = String(ansRaw ?? "").toLowerCase()
            correcto = expected && given ? norm(expected) === norm(given) : false
          }
        } else if (tipo === "respuesta_corta") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const expected = String(keyRaw?.respuesta ?? keyRaw)
            correcto = norm(ansRaw) === norm(expected)
          }
        } else if (tipo === "completar") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const expected = Array.isArray(keyRaw?.respuestas) ? keyRaw.respuestas : Array.isArray(keyRaw) ? keyRaw : []
            const given = Array.isArray(ansRaw) ? ansRaw : []
            correcto = expected.length === given.length && expected.every((x, i) => norm(x) === norm(given[i]))
          }
        } else if (tipo === "ordenamiento") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const expected = Array.isArray(keyRaw?.orden_correcto)
              ? keyRaw.orden_correcto.map(String)
              : Array.isArray(keyRaw)
                ? keyRaw.map(String)
                : []
            const given = Array.isArray(ansRaw) ? ansRaw.map(String) : []
            correcto = expected.length > 0 && JSON.stringify(expected) === JSON.stringify(given)
          }
        } else if (tipo === "emparejamiento") {
          if (!hasKey) {
            comentario = "Sin clave publicada."
          } else {
            const expectedPairs = Array.isArray(keyRaw?.pares_correctos) ? keyRaw.pares_correctos : []
            const expectedSet = new Set(expectedPairs.map((p) => `${p.a}|${p.b}`))
            const given = Array.isArray(ansRaw) ? ansRaw : []
            const givenSet = new Set(given.map(String))
            correcto =
              expectedSet.size > 0 && expectedSet.size === givenSet.size && [...expectedSet].every((x) => givenSet.has(x))
          }
        } else {
          correcto = null
          comentario = "Calificación automática no disponible."
        }

        if (correcto === true) puntosGanados += puntos

        detalle.push({
          preguntaId: p.id,
          puntos: hasKey ? puntos : 0,
          respuesta: ansRaw ?? null,
          correcto,
          explicacion: p.explicacion || comentario,
        })
      })

    const porcentaje = puntosTotal > 0 ? Math.round((puntosGanados / puntosTotal) * 10000) / 100 : null
    const aprobado = porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null
    return { puntosGanados, puntosTotal, porcentaje, aprobado, autoGradables, detalle }
  }, [examen, answers])

  // --------------------- Autosave (mismo shape que NivelTest) ---------------------
  const buildDraftAndPayload = useCallback(() => {
    if (!examen?.preguntas?.length) return { draft: {}, index: currentIndex }

    const draft = (examen.preguntas || []).reduce((acc, q) => {
      const v = sanitizeForSchema(q, answers[q.id])
      acc[String(q.id)] = v === null ? null : v
      return acc
    }, {})

    return { draft, index: currentIndex }
  }, [examen?.preguntas, answers, currentIndex])

  // --------------------- Finalizar (servidor + cliente) ---------------------
  const finalizeAttempt = useCallback(
    async (r, auto = false) => {
      try {
        if (presentacion?.presentacion_id) {
          const { draft, index } = buildDraftAndPayload()

          let resp
          try {
            resp = await finishExam(presentacion.presentacion_id, {
              answers: draft,
              currentIndex: index,
              porcentaje_obtenido: r?.porcentaje ?? null,
              aprobado: r?.aprobado ?? null,
              motivo: auto ? "timeout" : "envio",
            })
          } catch (e) {
            console.error("❌ ERROR en finishExam:", e)

            const code = e?.code || e?.response?.data?.code
            const status = e?.status || e?.response?.status

            if (!(status === 409 && code === "NOT_IN_PROGRESS")) {
              throw e
            }
          }

          setPresentacion((prev) => {
            const newState = prev
              ? {
                ...prev,
                estado: resp?.data?.estado || "completado",
                finished: true,
                fecha_finalizacion: resp?.data?.fecha_finalizacion || new Date().toISOString(),
              }
              : prev
            return newState
          })

          setResumeOffer(null)
          setWaitingAfterTimeout(false)

          localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1")
          localStorage.removeItem(`exam_prog:${presentacion.presentacion_id}`)

          await refreshMySchedule()
        }
      } catch (error) {
        console.error("💥 ERROR GENERAL en finalizeAttempt:", error)

        if (presentacion?.presentacion_id) {
          localStorage.setItem(`exam_final:${presentacion.presentacion_id}`, "1")
        }
      }
    },
    [presentacion?.presentacion_id, buildDraftAndPayload, finishExam, refreshMySchedule],
  )

  const flushSave = useCallback(
    async (force = false) => {
      try {
        if (!presentacion?.presentacion_id) return
        const { draft, index } = buildDraftAndPayload()

        const fingerprint = JSON.stringify({ draft, index })
        if (!force && fingerprint === lastSavedRef.current) return

        await saveExamProgress?.(presentacion.presentacion_id, draft, index)
        lastSavedRef.current = fingerprint

        localStorage.setItem(
          `exam_prog:${presentacion.presentacion_id}`,
          JSON.stringify({ draft, index, ts: Date.now() }),
        )
      } catch (e) {
        const code = e?.code || e?.response?.data?.error || e?.response?.data?.code
        const status = e?.status || e?.response?.status
        if (status === 403 && code === "OUT_OF_TIME") {
          setWaitingAfterTimeout(true)
          if (presentacion?.presentacion_id) {
            setError("No se pudo finalizar en el servidor. Intenta nuevamente.")
          }
          return
        }
        try {
          const { draft, index } = buildDraftAndPayload()
          localStorage.setItem(
            `exam_prog:${presentacion.presentacion_id}`,
            JSON.stringify({ draft, index, ts: Date.now(), pending: true }),
          )
        } catch { }
      }
    },
    [presentacion?.presentacion_id, buildDraftAndPayload, saveExamProgress, setWaitingAfterTimeout, setError],
  )

  const doSubmit = useCallback(
    async (auto = false) => {
      if (enviado) {
        return
      }

      const r = calificar()

      if (auto) {
        await finalizeAttempt(r, true)
      } else {
        await flushSave(true)
        await finalizeAttempt(r, false)
      }

      if (saveTimer.current) clearTimeout(saveTimer.current)
      setResultado(r)
      setEnviado(true)
      clearInterval(timerRef.current)

      if (!auto) {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    },
    [enviado, calificar, finalizeAttempt, flushSave],
  )

  const handleSubmit = useCallback(
    (auto = false) => {
      if (auto) return void doSubmit(true)
      askConfirm(
        "Enviar examen",
        "¿Estás seguro de que deseas enviar ahora tus respuestas? Luego no podrás modificarlas.",
        () => {
          closeConfirm()
          doSubmit(false)
        },
      )
    },
    [doSubmit, askConfirm, closeConfirm],
  )

  // --------------------- Cargar curso + mi horario ---------------------
  useEffect(() => {
    let alive = true
    const ctrl = new AbortController()
      ; (async () => {
        try {
          setLoading(true)
          setError("")
          const c = await fnsRef.current.resolveStudentCourseByCode?.(codigoCurso, { signal: ctrl.signal })
          if (!alive) return
          if (!c?.id) {
            setError("Curso no encontrado o no estás inscrito.")
            setCourse(null)
            return
          }
          setCourse(c)

          // 1) upcoming
          const mineUpcoming = await fnsRef.current.fetchMyExamBookings?.({
            curso_id: Number(c.id),
            upcoming: true,
            user_id: user?.id,
            signal: ctrl.signal,
          })
          let list = Array.isArray(mineUpcoming?.bookings) ? mineUpcoming.bookings : mineUpcoming?.items || []
          if (!alive) return

          // preferir completada si está en upcoming (raro, pero seguro)
          let chosen = list.find(isPresentationCompleted) || list[0] || null

          // 2) fallback: sin upcoming si no hay nada o no hay completadas
          if (!chosen) {
            const mineAll = await fnsRef.current.fetchMyExamBookings?.({
              curso_id: Number(c.id),
              upcoming: false,
              user_id: user?.id,
              signal: ctrl.signal,
            })
            const all = Array.isArray(mineAll?.bookings) ? mineAll.bookings : mineAll?.items || []
            chosen = all.find(isPresentationCompleted) || all[0] || null
          }

          if (!chosen) {
            setError("No tienes un horario agendado para este curso.")
            setMySchedule(null)
            return
          }

          console.log("[booking crudo]", chosen);

          setMySchedule(bookingToMySchedule(chosen))
        } catch (e) {
          if (!alive) return
          setError(e?.message || "No se pudo cargar tu horario.")
          setMySchedule(null)
        } finally {
          if (alive) setLoading(false)
        }
      })()
    return () => {
      alive = false
      ctrl.abort()
    }
  }, [codigoCurso, user?.id])

  // --------------------- Elegir examen aleatorio del curso ---------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!course?.id || !mySchedule?.horario_id) {
        setExamId(null);
        return;
      }
      try {
        const data = await fetchCourseExams?.(Number(course.id));
        const items = Array.isArray(data?.items) ? data.items : [];

        const scheduleId = Number(mySchedule.horario_id);
        // Solo exámenes VINCULADOS a mi horario
        const pool = items.filter((it) => getItemHorario(it) === scheduleId);

        if (!pool.length) {
          console.warn("[Examen] No hay examen vinculado al horario", scheduleId, items);
          setExamId(null);
          setError(`No hay un examen asignado a tu horario #${scheduleId}.`);
          return;
        }

        // Elige uno de los que SÍ coinciden con el horario
        const choice = pool[Math.floor(Math.random() * pool.length)];
        const chosenExamId =
          choice?.exam?.id ??
          choice?.examen?.id ??
          choice?.exam_id ??
          null;

        if (!alive) return;
        if (!chosenExamId) {
          setExamId(null);
          setError("No se pudo determinar el ID del examen para tu horario.");
          return;
        }

        setExamId(chosenExamId);
        setError("");
      } catch (err) {
        console.error("[Examen] error obteniendo exámenes:", err);
        if (!alive) return;
        setExamId(null);
        setError("No se pudieron cargar los exámenes del curso.");
      }
    })();
    return () => { alive = false; };
  }, [course?.id, mySchedule?.horario_id, fetchCourseExams]);

  // 2) Elegir examen compatible con mi horario (o que no tenga horario asignado)
  useEffect(() => {
    if (!course?.id) return;
    if (!Array.isArray(courseExams) || courseExams.length === 0) return;
    const hid = Number(mySchedule?.horario_id);
    // Preferir los atados a mi horario; si no hay, permitir los de horario NULL
    let fits = courseExams.filter(ex =>
      ex?.horario_examen_id == null || Number(ex.horario_examen_id) === hid
    );
    if (fits.length === 0) {
      setError(`No hay exámenes vinculados a tu horario (${hid}).`);
      setExamId(null);
      return;
    }
    const chosen = fits[Math.floor(Math.random() * fits.length)];
    setExamId(chosen.id);
  }, [course?.id, mySchedule?.horario_id, courseExams]);

  // --------------------- Intentar reanudar (solo ofrecer) ---------------------
  useEffect(() => {
    let alive = true
      ; (async () => {
        if (!course?.id || !mySchedule?.horario_id || !examId) return
        try {
          setError("")
          const running = await resumeRunningExamAttempt(Number(examId), { horario_id: Number(mySchedule.horario_id) })
          if (!alive) return
          if (running && running.presentacion_id) {
            const isFinishedServer =
              String(running.estado || "").toLowerCase() === "completado" ||
              String(running.estado || "").toLowerCase() === "abandonado" ||
              running.finished === true

            const noTimeLeft = Number(running.remaining_seconds || 0) <= 0
            const finishedLocal = !!localStorage.getItem(`exam_final:${running.presentacion_id}`)

            if (noTimeLeft && !isFinishedServer && !finishedLocal) {
              // Mostrar tarjeta de "enviado y en revisión"
              setWaitingAfterTimeout(true)
              setPresentacion(running)
              setResumeOffer(null)

              // Intento silencioso de cierre en backend (no romper si falla)
              try {
                await finishExam?.(running.presentacion_id, { answers: {}, currentIndex: 0, motivo: "timeout" })
                localStorage.setItem(`exam_final:${running.presentacion_id}`, "1")
              } catch { }

              return // no ofrezcas reanudar ni nada más
            }

            if (!isFinishedServer && !noTimeLeft && !finishedLocal) {
              setResumeOffer(running)
            } else {
              setResumeOffer(null)
            }
          }
        } catch (e) {
          if (!(e?.code === "NO_RUNNING" || e?.status === 404)) {
            setError(e?.message || "No se pudo verificar si tenías un intento en curso.")
          }
        }
      })()
    return () => {
      alive = false
    }
  }, [course?.id, mySchedule?.horario_id, examId, resumeRunningExamAttempt, finishExam])

  // --------------------- Timer de cuenta regresiva ---------------------
  useEffect(() => {
    if (!accesoConcedido || enviado) return
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current)
          handleSubmit(true)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [accesoConcedido, enviado, handleSubmit])

  const minutosSegundos = useMemo(() => {
    const m = String(Math.floor(timeLeft / 60)).padStart(2, "0")
    const s = String(timeLeft % 60).padStart(2, "0")
    return `${m}:${s}`
  }, [timeLeft])

  // --------------------- Calificación local (adaptada a nuevos tipos) ---------------------
  const norm = (s) =>
    String(s ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()

  const queueSave = () => {
    if (!accesoConcedido || enviado || timeLeft <= 0) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => flushSave(false), 600)
  }

  // Guardar índice actual cada vez que cambie
  useEffect(() => {
    if (!accesoConcedido || enviado) return
    queueSave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex])

  const setAnswer = (preguntaId, value) => {
    if (enviado) return
    setAnswers((prev) => {
      const next = { ...prev, [preguntaId]: value }
      queueSave()
      return next
    })
  }

  // --------------------- Navegación ---------------------
  const goTo = (idx) => {
    if (!examen || enviado) return
    const clamped = Math.min(Math.max(0, idx), (examen.preguntas?.length || 1) - 1)
    setCurrentIndex(clamped)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const nextQuestion = () => goTo(currentIndex + 1)
  const prevQuestion = () => goTo(currentIndex - 1)

  // --------------------- Cerrar pestaña -> save rápido ---------------------
  useEffect(() => {
    const onUnload = () => {
      if (!presentacion?.presentacion_id || enviado) return
      try {
        const { draft, index } = buildDraftAndPayload()
        const body = JSON.stringify({ answers: draft, currentIndex: index })
        const url = `/api/exams/presentations/${presentacion.presentacion_id}/save-progress`

        let sent = false
        if (navigator.sendBeacon) {
          sent = navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))
        }
        // Fallback: intenta vía tu función (puede no completar por el cierre, pero mejor que nada)
        if (!sent) {
          try {
            saveExamProgress?.(presentacion.presentacion_id, draft, index)
          } catch { }
        }
      } catch { }
    }
    window.addEventListener("beforeunload", onUnload)
    return () => window.removeEventListener("beforeunload", onUnload)
  }, [presentacion?.presentacion_id, enviado, buildDraftAndPayload, saveExamProgress])

  // --------------------- Reanudar ---------------------
  const handleAcceptResume = async () => {
    if (!resumeOffer?.presentacion_id) return
    try {
      setLoading(true)
      setError("")

      if (localStorage.getItem(`exam_final:${resumeOffer.presentacion_id}`)) {
        setResumeOffer(null)
        setLoading(false)
        return
      }

      const data = await getExamWithQuestions(Number(examId), {
        shuffle: false,
        strictTime: false,
        qa: qaMode,             // <- añadir
      });
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
      const rawQs = data.questions || []
      const uniqQs = dedupeByCanonicalKey(rawQs)
      if (uniqQs.length !== rawQs.length) {
        console.debug(`[Examen] dedupe: ${rawQs.length - uniqQs.length} pregunta(s) duplicada(s) removida(s).`)
      }
      const examMerged = { ...(data.exam || {}), preguntas: uniqQs }
      setExamen(examMerged)

      // restaurar respuestas: soporta progreso del server y el local viejo
      const progress = resumeOffer.progress || {}
      let restoredDraft = progress.draft || {}
      let restoredIndex = Number.isInteger(progress.index) ? progress.index : 0
      try {
        const local = JSON.parse(localStorage.getItem(`exam_prog:${resumeOffer.presentacion_id}`) || "null")
        if (local && (!progress.ts || (local.ts && local.ts > progress.ts))) {
          if (local.draft) restoredDraft = local.draft
          if (Number.isInteger(local.index)) restoredIndex = local.index
        } else if (progress.answers) {
          // compat antiguo: convertir answers plano a draft
          restoredDraft = Object.fromEntries(Object.entries(progress.answers).map(([k, v]) => [String(k), v]))
        }
      } catch { }

      // convertir draft al estado answers (mismo shape) + podar huérfanas
      try {
        const allowedIds = new Set(
          uniqQs.map((q) => String(q?.id ?? q?.pregunta_id ?? q?.source_question_id ?? q?.question_id)),
        )
        const prunedDraft = Object.fromEntries(
          Object.entries(restoredDraft || {}).filter(([k]) => allowedIds.has(String(k))),
        )
        setAnswers(prunedDraft)
      } catch {
        setAnswers(restoredDraft)
      }
      const safeIndex = Math.min(Math.max(0, restoredIndex || 0), Math.max(0, uniqQs.length - 1))
      setCurrentIndex(safeIndex)

      setPresentacion(resumeOffer)
      setEnviado(false)
      setResultado(null)

      const rem = Math.max(0, Number(resumeOffer.remaining_seconds ?? 0))
      const tot = Number(resumeOffer.total_seconds ?? rem)
      setTimeLeft(rem)
      setTotalSeconds(tot > 0 ? tot : rem)

      setAccesoConcedido(true)
      setResumeOffer(null)
    } catch (e) {
      setError(e?.message || "No se pudo reanudar el examen.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!examen?.preguntas) return
    const freq = {}
    for (const q of examen.preguntas) {
      const k = canonicalKey(q)
      freq[k] = (freq[k] || 0) + 1
    }
    const dups = Object.entries(freq).filter(([, n]) => n > 1)
    if (dups.length) console.warn("Aún hay duplicadas por clave:", dups)
  }, [examen?.preguntas])

  const handleDiscardResume = () => {
    if (resumeOffer?.presentacion_id) {
      localStorage.removeItem(`exam_prog:${resumeOffer.presentacion_id}`)
    }
    setResumeOffer(null)
  }

  // --------------------- Iniciar ---------------------
  const handleAcceso = async (e) => {
    e.preventDefault()

    console.log("[v0] handleAcceso iniciado", {
      mySchedule,
      qaMode,
      codigo,
      examId,
      isWithinSchedule,
    })

    if (!mySchedule?.horario_id) {
      setError("No tienes horario válido.")
      return
    }
    if (!qaMode && !codigo?.trim()) {
      setError("Ingresa el código/contraseña.")
      return
    }
    if (!examId) {
      setError("No hay exámenes disponibles para este curso.")
      return
    }

    try {
      setLoading(true)
      setError("")
      const codeToSend = qaMode && !codigo?.trim() ? "QA-BYPASS" : String(codigo).trim()

      if (!qaMode && !isWithinSchedule) {
        console.log("[v0] Fuera de horario detectado")
        setError(
          `Fuera de horario. Tu ventana es ${fmtDate(mySchedule.fecha_examen)} ${fmtTime(mySchedule.hora_inicio)}–${fmtTime(mySchedule.hora_fin)}.`,
        )
        setLoading(false) // Restaurar loading a false
        return
      }

      if (!qaMode && mySchedule?.is_virtual === false && mySchedule?.habilitado !== true) {
        setError("El docente debe habilitarte para dar el examen.");
        setLoading(false);
        return;
      }

      console.log("[v0] Intentando iniciar examen con código:", codeToSend)

      const started = await startExam(Number(examId), {
        horario_id: Number(mySchedule.horario_id),
        codigo: codeToSend,
        strictTime: !qaMode, // ⬅️ true en producción; false solo en QA
        qa: qaMode,
      })

      console.log("[v0] Examen iniciado exitosamente:", started)

      const pres = started?.presentacion_id
        ? started
        : { presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: qaMode }

      setPresentacion(pres)

      const data = await getExamWithQuestions(Number(examId), {
        shuffle: false,
        strictTime: true,
        qa: qaMode,             // <- añadir
      });
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
      const rawQs = data.questions || []
      const uniqQs = dedupeByCanonicalKey(rawQs)
      if (uniqQs.length !== rawQs.length) {
        console.debug(`[Examen] dedupe (resume): ${rawQs.length - uniqQs.length} duplicada(s) removida(s).`)
      }
      const examMerged = { ...(data.exam || {}), preguntas: uniqQs }
      setExamen(examMerged)

      const rem = Math.max(0, Number(started?.remaining_seconds ?? (examMerged.tiempo_limite_minutos || 10) * 60))
      const tot = Number(started?.total_seconds ?? rem)
      setTimeLeft(rem)
      setTotalSeconds(tot > 0 ? tot : rem)

      setAccesoConcedido(true)
      setCurrentIndex(0)
      setAnswers({})
      setEnviado(false)
      setResultado(null)
      lastSavedRef.current = ""
    } catch (err) {
      console.error("[v0] Error en handleAcceso:", err)

      let msg = "No se pudo iniciar el examen."
      const code = err?.code || err?.response?.data?.code
      const emsg = err?.message || err?.response?.data?.error || err?.response?.data?.message

      if (qaMode && (code === "INVALID_CODE" || emsg?.includes("INVALID_CODE") || err?.status === 400)) {
        try {
          setPresentacion({
            presentacion_id: -1,
            estado: "en_progreso",
            fecha_inicio: new Date().toISOString(),
            qa_bypass: true,
          })
          const data = await getExamWithQuestions(Number(examId), {
            shuffle: false,
            strictTime: true,
            qa: qaMode,             // <- añadir
          });
          if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
          setExamen({ ...(data.exam || {}), preguntas: data.questions || [] })
          const secs = (data.exam?.tiempo_limite_minutos || 10) * 60
          setTimeLeft(secs)
          setTotalSeconds(secs)
          setAccesoConcedido(true)
          setCurrentIndex(0)
          setAnswers({})
          setEnviado(false)
          setResultado(null)
          lastSavedRef.current = ""
          setLoading(false) // Restaurar loading
          return
        } catch (inner) {
          msg = inner?.message || "No se pudo cargar el examen en modo QA."
        }
      } else if (
        code === "OUT_OF_TIME" ||
        emsg?.includes("OUT_OF_TIME") ||
        emsg?.toLowerCase?.().includes?.("out_of_time")
      ) {
        // No mostrar error; mostrar tarjeta "enviado/pendiente"
        setWaitingAfterTimeout(true)
        setResumeOffer(null)

        // Si conocemos el id de presentación desde mi horario, intentamos cerrarlo
        try {
          const pid = mySchedule?.presentacion?.id || mySchedule?.presentacion?.presentacion_id
          if (pid) {
            await finishExam?.(pid, { answers: {}, currentIndex: 0, motivo: "timeout" })
            localStorage.setItem(`exam_final:${pid}`, "1")
          }
        } catch { }

        setError("") // no mostrar error
        setLoading(false) // Restaurar loading
        return
      } else if (code === "OUT_OF_WINDOW" || emsg?.includes("OUT_OF_WINDOW")) {
        msg = "Fuera del horario del examen. Verifica la fecha y hora."
      } else if (code === "ALREADY_FINISHED" || emsg?.includes("ALREADY_FINISHED")) {
        msg = "Este examen ya fue completado anteriormente."
      } else if (code === "NO_SCHEDULE" || emsg?.includes("NO_SCHEDULE")) {
        msg = "No tienes un agendamiento válido para este horario."
      } else if (code === "EXAM_COURSE_MISMATCH" || emsg?.includes("EXAM_COURSE_MISMATCH")) {
        msg = "El examen no pertenece al curso de este horario."
      } else if (code === "STUDENT_ONLY" || emsg?.includes("STUDENT_ONLY")) {
        msg = "Solo estudiantes pueden iniciar exámenes."
      } else if (code === "MISSING_STUDENT_ID" || emsg?.includes("MISSING_STUDENT_ID")) {
        msg = "Error de autenticación de estudiante. Intenta cerrar sesión y volver a entrar."
      } else if (err?.status === 403 || emsg?.includes("403")) {
        msg = "No tienes permisos para acceder a este examen. Verifica tu agendamiento."
      } else if (err?.status === 400 || emsg?.includes("400")) {
        msg = "Datos inválidos. Verifica el código y el horario."
      } else if (emsg) {
        msg = emsg
      }

      setError(msg)
      setTimeout(() => setError(""), 8000)
    } finally {
      setLoading(false)
    }
  }

  const isWithinSchedule = useMemo(() => {
    const D = mySchedule?.fecha_examen
    const T1 = mySchedule?.hora_inicio
    const T2 = mySchedule?.hora_fin

    console.log("[v0] isWithinSchedule - datos:", { D, T1, T2 })

    if (!D || !T1 || !T2) {
      console.log("[v0] isWithinSchedule - faltan datos")
      return false
    }

    // Parseadores robustos para varias formas: "YYYY-MM-DD", "YYYY-MM-DDTHH:mm:ssZ", "DD/MM/YYYY", etc.
    const parseYmd = (s) => {
      const iso = String(s).match(/(\d{4})-(\d{2})-(\d{2})/)
      if (iso) return { y: +iso[1], m: +iso[2], d: +iso[3] }
      const dmy = String(s).match(/(\d{2})[/-](\d{2})[/-](\d{4})/)
      if (dmy) return { y: +dmy[3], m: +dmy[2], d: +dmy[1] }
      return null
    }
    const parseHms = (s) => {
      const m = String(s).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/)
      if (!m) return null
      return { h: +m[1], mi: +m[2], s: +(m[3] ?? 0) }
    }
    const makeLocalDate = (dateStr, timeStr) => {
      const d = parseYmd(dateStr)
      const t = parseHms(timeStr)
      if (!d || !t) return null
      return new Date(d.y, d.m - 1, d.d, t.h, t.mi, t.s) // <- hora local, sin problemas de tz
    }

    const start = makeLocalDate(D, T1)
    const end0 = makeLocalDate(D, T2)

    console.log("[v0] isWithinSchedule - fechas parseadas:", { start, end0 })

    if (!start || !end0 || isNaN(start) || isNaN(end0)) {
      console.log("[v0] isWithinSchedule - error parseando fechas")
      return false
    }

    // Si el fin es menor que el inicio, asumimos ventana que cruza medianoche
    const end = end0 <= start ? new Date(end0.getTime() + 24 * 60 * 60 * 1000) : end0

    const now = new Date()

    const result = now >= start && now <= end

    console.log("[v0] isWithinSchedule - resultado:", {
      start: start.toString(),
      end: end.toString(),
      now: now.toString(),
      result,
    })

    return result
  }, [mySchedule?.fecha_examen, mySchedule?.hora_inicio, mySchedule?.hora_fin])

  useEffect(() => {
    const buttonDisabled =
      loading ||
      !mySchedule?.horario_id ||
      !examId ||
      mySchedule?.presentacion?.completada === true ||
      (!qaMode && !isWithinSchedule)

    console.log("[v0] Estado del botón 'Iniciar Examen':", {
      disabled: buttonDisabled,
      loading,
      horario_id: mySchedule?.horario_id,
      examId,
      completada: mySchedule?.presentacion?.completada,
      qaMode,
      isWithinSchedule,
    })
  }, [loading, mySchedule?.horario_id, examId, mySchedule?.presentacion?.completada, qaMode, isWithinSchedule])

  useEffect(() => {
    const shouldHideChrome = accesoConcedido && examen && !waitingAfterTimeout && !enviado

    if (shouldHideChrome) {
      // Ocultar header y footer
      if (setHeaderVisible) setHeaderVisible(false)
      if (setFooterVisible) setFooterVisible(false)
    } else {
      // Mostrar header y footer
      if (setHeaderVisible) setHeaderVisible(true)
      if (setFooterVisible) setFooterVisible(true)
    }

    // Cleanup: restaurar al desmontar
    return () => {
      if (setHeaderVisible) setHeaderVisible(true)
      if (setFooterVisible) setFooterVisible(true)
    }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado, setHeaderVisible, setFooterVisible])

  useEffect(() => {
    const shouldFocus = accesoConcedido && examen && !waitingAfterTimeout && !enviado
    document.body.classList.toggle("exam-focus", !!shouldFocus)
    return () => {
      // Limpieza por si el usuario navega fuera del examen
      document.body.classList.remove("exam-focus")
    }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado])

  // --------------------- UI ---------------------
  const timePct = totalSeconds > 0 ? Math.max(0, Math.min(100, Math.round((timeLeft / totalSeconds) * 100))) : 0
  const totalQuestions = examen?.preguntas?.length || 0
  const answeredCount = useMemo(() => {
    if (!examen) return 0
    return (examen.preguntas || []).reduce((acc, q) => {
      const v = answers[q.id]
      if (v == null) return acc
      if (Array.isArray(v)) return acc + (v.length > 0 ? 1 : 0)
      return acc + (String(v).trim() ? 1 : 0)
    }, 0)
  }, [examen, answers])

  if (loading && !accesoConcedido && !resumeOffer && !waitingAfterTimeout) {
    return <div style={{ padding: 32, textAlign: "center" }}>Cargando…</div>
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 12px" }}>
      {/* Encabezado */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: 14,
          background: "linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.12))",
          border: "1px solid #e5e7eb",
          marginBottom: 16,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 22 }}>📝 Examen — {codigoCurso}</h1>
        <p style={{ margin: "4px 0 0 0", color: "#6b7280", fontSize: 14 }}>
          {waitingAfterTimeout
            ? "Tiempo agotado: tu examen fue enviado y está pendiente de calificación."
            : resumeOffer
              ? "Se encontró un intento de examen en curso."
              : "Se asignará un examen aleatorio disponible en este curso."}
        </p>
      </div>

      {/* Tarjeta de TIEMPO AGOTADO → ENVIADO/PENDIENTE */}
      {waitingAfterTimeout && !accesoConcedido && (
        <div
          style={{
            border: "1px solid #e5e7eb",
            background: "#f9fafb",
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>⏱️ Tiempo agotado</div>
          <div>
            Tu examen fue enviado automáticamente y está <strong>pendiente de calificación</strong>.
          </div>
          {mySchedule?.presentacion?.id && (
            <div style={{ color: "#6b7280", marginTop: 6 }}>Presentación #{mySchedule.presentacion.id}</div>
          )}
        </div>
      )}

      {/* Tarjeta de CONTINUAR si hay intento en curso */}
      {resumeOffer && !accesoConcedido && !waitingAfterTimeout && (
        <div
          style={{
            border: "1px solid #a7f3d0",
            background: "#ecfdf5",
            borderRadius: 12,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Tienes un examen en curso</div>
          <div style={{ color: "#065f46" }}>
            Presentación #{resumeOffer.presentacion_id} • Tiempo restante:{" "}
            <strong>
              {Math.floor((resumeOffer.remaining_seconds || 0) / 60)}:
              {String((resumeOffer.remaining_seconds || 0) % 60).padStart(2, "0")}
            </strong>
          </div>
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <button
              onClick={handleAcceptResume}
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background: "#16a34a",
                color: "white",
                fontWeight: 700,
              }}
            >
              Continuar donde lo dejé
            </button>
            <button
              onClick={handleDiscardResume}
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "1px solid #ef4444",
                background: "#fff1f2",
                color: "#991b1b",
                fontWeight: 700,
              }}
            >
              Descartar e iniciar nuevo
            </button>
          </div>
        </div>
      )}

      {/* Panel de acceso (si no hay acceso) */}
      {!accesoConcedido && !resumeOffer && !waitingAfterTimeout && (
        <form
          onSubmit={handleAcceso}
          style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 20, background: "#fff", marginBottom: 16 }}
        >
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>Tu horario de examen</div>
            <div style={{ color: "#6b7280", fontSize: 14 }}>Debes tener un horario agendado para iniciar.</div>
          </div>

          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              background: "#ecfeff",
              border: "1px solid #a5f3fc",
              marginBottom: 14,
            }}
          >
            {console.log(mySchedule)}
            {mySchedule ? (
              <>
                <strong>Fecha y hora:</strong> {fmtDate(mySchedule.fecha_examen)} {fmtTime(mySchedule.hora_inicio)}–
                {fmtTime(mySchedule.hora_fin)}
                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>
                  Horario ID: {mySchedule.horario_id}
                  {examId && <span> • Examen ID: {examId}</span>}
                </div>
                {mySchedule.presentacion?.estado && (
                  <div style={{ marginTop: 8 }}>
                    {mySchedule.presentacion.completada ? (
                      <span
                        style={{
                          padding: "4px 8px",
                          borderRadius: 8,
                          background: "#dcfce7",
                          color: "#065f46",
                          fontWeight: 700,
                        }}
                      >
                        ✅ Examen completado y enviado
                        {typeof mySchedule.presentacion.porcentaje === "number" && (
                          <>
                            {" "}
                            • {mySchedule.presentacion.porcentaje}%{" "}
                            {mySchedule.presentacion.aprobado ? "aprobado" : "reprobado"}
                          </>
                        )}
                      </span>
                    ) : mySchedule.presentacion.estado === "en_progreso" ? (
                      <span
                        style={{
                          padding: "4px 8px",
                          borderRadius: 8,
                          background: "#dbeafe",
                          color: "#1e40af",
                          fontWeight: 700,
                        }}
                      >
                        ⏳ En progreso
                        {Number.isFinite(mySchedule.presentacion.remaining_seconds) && (
                          <>
                            {" "}
                            • quedan {Math.floor(mySchedule.presentacion.remaining_seconds / 60)}:
                            {String(mySchedule.presentacion.remaining_seconds % 60).padStart(2, "0")} min
                          </>
                        )}
                      </span>
                    ) : (
                      <span
                        style={{
                          padding: "4px 8px",
                          borderRadius: 8,
                          background: "#f3f4f6",
                          color: "#374151",
                          fontWeight: 700,
                        }}
                      >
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
            <div
              style={{
                marginBottom: 12,
                padding: "10px 12px",
                borderRadius: 10,
                background: "#fff7ed",
                border: "1px solid #fdba74",
                color: "#9a3412",
              }}
            >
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
                    border: "1px solid #d1d5db",
                  }}
                />
                <button
                  type="submit"
                  disabled={
                    loading ||
                    !mySchedule?.horario_id ||
                    !examId ||
                    mySchedule?.presentacion?.completada === true ||
                    (!qaMode && !isWithinSchedule) ||
                    (!qaMode && mySchedule?.is_virtual === false && mySchedule?.habilitado !== true)
                  }
                  style={{
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: loading ? "#9ca3af" : "#2563eb",
                    color: "white",
                    cursor:
                      loading ||
                        !mySchedule?.horario_id ||
                        !examId ||
                        mySchedule?.presentacion?.completada === true ||
                        (!qaMode && !isWithinSchedule) ||
                        (!qaMode && mySchedule?.is_virtual === false && mySchedule?.habilitado !== true)
                        ? "not-allowed"
                        : "pointer",
                  }}
                >
                  {loading ? "Cargando..." : "Iniciar Examen"}
                </button>
              </>
            ) : (
              <div
                style={{
                  padding: "15px",
                  backgroundColor: "#f3f4f6",
                  border: "1px solid #d1d5db",
                  borderRadius: 10,
                  textAlign: "center",
                  color: "#6b7280",
                }}
              >
                Examen ya completado
              </div>
            )}
          </div>

          {error && <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>{error}</p>}
        </form>
      )}

      {mySchedule && (
        <div style={{ marginTop: 8 }}>
          {!mySchedule.presentacion.completada && (
            mySchedule.is_virtual ? (
              <span style={{
                padding: "4px 8px",
                borderRadius: 8,
                background: "#eef2ff",
                color: "#3730a3",
                fontWeight: 700
              }}>
                Examen virtual
              </span>
            ) : (
              <span style={{
                padding: "4px 8px",
                borderRadius: 8,
                background: mySchedule.habilitado ? "#dcfce7" : "#fee2e2",
                color: mySchedule.habilitado ? "#065f46" : "#991b1b",
                fontWeight: 700,
              }}>
                {mySchedule.habilitado ? "Habilitado para iniciar" : "Pendiente de habilitación"}
              </span>
            )
          )}
        </div>
      )}
      {/* Ejecución */}
      {accesoConcedido && examen && !waitingAfterTimeout && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16 }}>
          {/* Columna principal */}
          <div>
            {/* Barra de estado */}
            <div
              style={{
                display: "flex",
                gap: 12,
                alignItems: "center",
                justifyContent: "space-between",
                margin: "0 0 12px 0",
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
                <div style={{ height: 8, width: "100%", background: "#e5e7eb", borderRadius: 999, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${timePct}%`,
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
                  <span>Progreso del tiempo</span>
                  <span>
                    {answeredCount}/{totalQuestions} respondidas
                  </span>
                </div>
              </div>
              <div>
                <button
                  onClick={() =>
                    askConfirm(
                      "Enviar ahora",
                      "¿Estás seguro de enviar ahora? No podrás editar tus respuestas.",
                      () => {
                        closeConfirm()
                        doSubmit(false)
                      },
                    )
                  }
                  disabled={enviado}
                  style={{
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: enviado ? "#9ca3af" : "#16a34a",
                    color: "white",
                  }}
                >
                  {enviado ? "Enviado" : "Enviar ahora"}
                </button>
              </div>
            </div>

            {/* Navegación superior (prev/next) */}
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <button
                onClick={prevQuestion}
                disabled={enviado || currentIndex <= 0}
                style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}
              >
                ← Anterior
              </button>
              <div style={{ fontWeight: 700 }}>
                Pregunta {currentIndex + 1} de {totalQuestions}
              </div>
              <button
                onClick={nextQuestion}
                disabled={enviado || currentIndex >= totalQuestions - 1}
                style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}
              >
                Siguiente →
              </button>
            </div>

            {/* Pregunta actual (renderer unificado con media) */}
            {!enviado && examen.preguntas?.length > 0 && (
              <div
                style={{
                  padding: 18,
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  marginBottom: 12,
                  background: "#fff",
                }}
              >
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {examen.preguntas[currentIndex]?.pregunta ||
                      examen.preguntas[currentIndex]?.enunciado ||
                      "Pregunta"}
                  </div>
                  <div style={{ color: "#6b7280", fontSize: 12 }}>
                    {Number(examen.preguntas[currentIndex]?.puntos ?? 1) || 1} punto(s)
                  </div>
                </div>

                <PreguntaExamTestRenderer
                  question={examen.preguntas[currentIndex]}
                  value={answers[examen.preguntas[currentIndex]?.id]}
                  onChange={(val) => setAnswer(examen.preguntas[currentIndex]?.id, val)}
                />

                <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  {currentIndex < totalQuestions - 1 ? (
                    <button
                      onClick={nextQuestion}
                      disabled={enviado || timeLeft <= 0}
                      style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "1px solid #e5e7eb",
                        background: "#fff",
                      }}
                    >
                      Siguiente
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        askConfirm("Enviar examen", "Vas a enviar el examen completo. ¿Deseas continuar?", () => {
                          closeConfirm()
                          doSubmit(false)
                        })
                      }
                      disabled={enviado || timeLeft <= 0}
                      style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "none",
                        background: "#2563eb",
                        color: "#fff",
                      }}
                    >
                      Enviar examen
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Resumen final */}
            {enviado && resultado && (
              <div
                style={{
                  padding: 16,
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  background: "#fafafa",
                  marginTop: 12,
                }}
              >
                <h3 style={{ marginTop: 0 }}>Resumen</h3>
                {resultado.porcentaje !== null && (
                  <p>
                    <strong>Puntaje:</strong> {resultado.puntosGanados}/{resultado.puntosTotal} ({resultado.porcentaje}
                    %)
                  </p>
                )}
                <p>
                  <strong>Estado:</strong>{" "}
                  {resultado.aprobado === null ? "En revisión" : resultado.aprobado ? "Aprobado ✅" : "Reprobado ❌"}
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
                  }}
                >
                  Volver al inicio
                </button>
              </div>
            )}
          </div>

          {/* Columna derecha: Navegador de preguntas */}
          <aside
            style={{
              position: "sticky",
              top: 16,
              alignSelf: "start",
              border: "1px solid #e5e7eb",
              background: "#fff",
              borderRadius: 12,
              padding: 12,
            }}
          >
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

      {/* Confirm dialog */}
      <ConfirmDialog
        open={confirm.open}
        title={confirm.title}
        message={confirm.message}
        onCancel={closeConfirm}
        onConfirm={confirm.onConfirm}
      />
    </div>
  )
}

/* ----------------------------- Navegador de preguntas ----------------------------- */
function QuestionNavigator({ preguntas, answers, currentIndex, onGo, disabled }) {
  const answered = (id) => {
    const v = answers?.[id]
    if (v == null) return false
    if (Array.isArray(v)) return v.length > 0
    return String(v).trim() !== ""
    // Nota: si admites objetos en el futuro, adapta aquí.
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6 }}>
      {preguntas.map((p, idx) => {
        const key = `${String(p.id)}|${p.orden ?? idx}`
        const isCurrent = idx === currentIndex
        const has = answered(p.id)
        const bg = isCurrent ? "#dbeafe" : has ? "#dcfce7" : "#f3f4f6"
        const border = isCurrent ? "#3b82f6" : has ? "#22c55e" : "#e5e7eb"
        const color = isCurrent ? "#1e3a8a" : has ? "#065f46" : "#374151"
        return (
          <button
            key={key}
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
              cursor: disabled ? "not-allowed" : "pointer",
            }}
          >
            {idx + 1}
          </button>
        )
      })}
    </div>
  )
}

/* ----------------------------- Modal de confirmación ----------------------------- */
function ConfirmDialog({ open, title, message, onCancel, onConfirm }) {
  if (!open) return null
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          width: 380,
          maxWidth: "92vw",
          background: "#fff",
          borderRadius: 12,
          padding: 16,
          boxShadow: "0 10px 30px rgba(0,0,0,.2)",
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 8 }}>{title || "Confirmar"}</div>
        <div style={{ color: "#374151", marginBottom: 14 }}>{message || "¿Seguro?"}</div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button
            onClick={onCancel}
            style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            style={{ padding: "8px 12px", borderRadius: 10, border: "none", background: "#16a34a", color: "#fff" }}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  )
}
