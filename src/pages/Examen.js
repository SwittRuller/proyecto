"use client"

// src/pages/Examen.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useNavigate, useSearchParams, useOutletContext } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { useAuth } from "../context/AuthContext"
import PreguntaExamTestRenderer from "./tareas/renderers/PreguntaExamTestRenderer"

/* ==========================
   Utilidades varias
   ========================== */
const fmtDate = (d) => {
  try {
    const onlyDate = String(d).slice(0, 10)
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
    b.he_is_virtual,
    b.isVirtual,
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
  if (q?.fuente && q?.fuente_id != null) return `${q.fuente}:${q.fuente_id}`
  const sid = String(q?.id ?? "")
  const m = sid.match(/^([a-z]+:\d+)(?::\d+)?$/i)
  if (m) return m[1]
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

/* ========================
   Componente principal
   ======================== */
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

  const [resumeOffer, setResumeOffer] = useState(null)

  const [codigo, setCodigo] = useState("")
  const [accesoConcedido, setAccesoConcedido] = useState(false)
  const [presentacion, setPresentacion] = useState(null)
  const [examen, setExamen] = useState(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [enviado, setEnviado] = useState(false)
  const [resultado, setResultado] = useState(null)

  const [timeLeft, setTimeLeft] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(0)

  const timerRef = useRef(null)
  const saveTimer = useRef(null)
  const lastSavedRef = useRef("")
  const [waitingAfterTimeout, setWaitingAfterTimeout] = useState(false)

  /* ============ PROCTORING (Cámara + Mic) — robusto con vista previa y medidor ============ */
  const PROCTOR_GRACE_MS = 2500
  const [proctor, setProctor] = useState({
    ready: false,
    cam: false,
    mic: false,
    blocked: false,
    reason: "",
  })
  const proctorRef = useRef(proctor)
  useEffect(() => { proctorRef.current = proctor }, [proctor])

  const streamRef = useRef(null)
  const videoTrackRef = useRef(null)
  const audioTrackRef = useRef(null)
  const proctorVideoRef = useRef(null)

  // 🔊 Medidor de micrófono
  const [micLevel, setMicLevel] = useState(0) // 0..100
  const micLevelRef = useRef(0)
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const dataArrayRef = useRef(null)
  const rafIdRef = useRef(null)

  const startMicMeter = useCallback((aTrack) => {
    // Limpia anterior
    try {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
      if (audioCtxRef.current) { audioCtxRef.current.close()?.catch?.(() => {}) }
    } catch {}
    audioCtxRef.current = null
    analyserRef.current = null
    dataArrayRef.current = null
    setMicLevel(0)
    micLevelRef.current = 0

    if (!aTrack) return
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx()
      audioCtxRef.current = ctx
      const src = ctx.createMediaStreamSource(new MediaStream([aTrack]))
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      analyserRef.current = analyser
      src.connect(analyser)
      const buf = new Uint8Array(analyser.fftSize)
      dataArrayRef.current = buf

      const loop = () => {
        if (!analyserRef.current || !dataArrayRef.current) return
        analyserRef.current.getByteTimeDomainData(dataArrayRef.current)
        let sum = 0
        for (let i = 0; i < dataArrayRef.current.length; i++) {
          const v = (dataArrayRef.current[i] - 128) / 128
          sum += v * v
        }
        const rms = Math.sqrt(sum / dataArrayRef.current.length) // 0..~0.5
        const lvl = Math.min(1, rms * 3) // amplifica un poco
        const pct = Math.round(lvl * 100)
        if (pct !== micLevelRef.current) {
          micLevelRef.current = pct
          setMicLevel(pct)
        }
        rafIdRef.current = requestAnimationFrame(loop)
      }
      loop()
    } catch {
      // Ignora fallos del medidor: el proctoring sigue funcionando
    }
  }, [])

  const stopMicMeter = useCallback(() => {
    try {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current)
    } catch {}
    rafIdRef.current = null
    try {
      if (audioCtxRef.current) audioCtxRef.current.close()
    } catch {}
    audioCtxRef.current = null
    analyserRef.current = null
    dataArrayRef.current = null
    setMicLevel(0)
    micLevelRef.current = 0
  }, [])

  const deviceListenerKindRef = useRef(null)
  const deviceChangeHandlerRef = useRef(null)
  const proctorPollRef = useRef(null)
  const lastOkRef = useRef({ cam: 0, mic: 0 })

  const [deviceOpts, setDeviceOpts] = useState({
    cams: [],
    mics: [],
    camId: localStorage.getItem("proctor.camId") || null,
    micId: localStorage.getItem("proctor.micId") || null,
  })

  const isSecureOk = () => {
    try {
      const host = typeof window !== "undefined" ? window.location.hostname : ""
      const isLocalhost = /(^|\.)localhost$|^127\.0\.0\.1$|^::1$/.test(host)
      const https = typeof window !== "undefined" && (window.isSecureContext || window.location.protocol === "https:")
      return https || isLocalhost
    } catch { return false }
  }

  const detachDeviceListener = () => {
    try {
      if (!navigator.mediaDevices) return
      if (deviceListenerKindRef.current === "addEventListener") {
        navigator.mediaDevices.removeEventListener?.("devicechange", deviceChangeHandlerRef.current)
      } else if (deviceListenerKindRef.current === "ondevicechange") {
        if (navigator.mediaDevices.ondevicechange === deviceChangeHandlerRef.current) {
          navigator.mediaDevices.ondevicechange = null
        }
      }
    } catch {}
    deviceListenerKindRef.current = null
    deviceChangeHandlerRef.current = null
  }

  const stopProctoring = useCallback(() => {
    detachDeviceListener()
    try { if (proctorPollRef.current) clearInterval(proctorPollRef.current) } catch {}
    try {
      const s = streamRef.current
      if (s) s.getTracks().forEach(t => { try { t.stop() } catch {} })
    } catch {}
    streamRef.current = null
    videoTrackRef.current = null
    audioTrackRef.current = null
    stopMicMeter()
    if (proctorVideoRef.current) {
      try { proctorVideoRef.current.srcObject = null } catch {}
    }
  }, [stopMicMeter])

  const refreshDeviceList = useCallback(async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const cams = devs.filter(d => d.kind === "videoinput")
      const mics = devs.filter(d => d.kind === "audioinput")

      let camId = localStorage.getItem("proctor.camId") || null
      if (camId && !cams.some(d => d.deviceId === camId)) camId = null

      let micId = localStorage.getItem("proctor.micId") || null
      if (micId && !mics.some(d => d.deviceId === micId)) micId = null

      setDeviceOpts({ cams, mics, camId, micId })
    } catch {}
  }, [])

  const updateProctorFromTracks = useCallback((vTrack, aTrack, why = "") => {
    const now = Date.now()

    const camLive = !!vTrack && vTrack.readyState === "live" && vTrack.enabled !== false
    const micLive = !!aTrack && aTrack.readyState === "live" && aTrack.enabled !== false

    if (camLive) lastOkRef.current.cam = now
    if (micLive) lastOkRef.current.mic = now

    const camOk = camLive || (now - lastOkRef.current.cam < PROCTOR_GRACE_MS)
    const micOk = micLive || (now - lastOkRef.current.mic < PROCTOR_GRACE_MS)

    const blocked = !(camOk && micOk)
    const reason = blocked
      ? (why || (!camOk && !micOk ? "No hay cámara ni micrófono activos"
        : !camOk ? "Cámara no disponible/activa"
          : "Micrófono no disponible/activo"))
      : ""

    setProctor(prev => ({ ...prev, ready: true, cam: camOk, mic: micOk, blocked, reason }))
  }, [])

  const mergeStreamsToPreview = useCallback((vs, as) => {
    const tracks = []
    if (vs) tracks.push(...vs.getVideoTracks())
    if (as) tracks.push(...as.getAudioTracks())

    const combined = new MediaStream(tracks)
    streamRef.current = combined

    try {
      if (proctorVideoRef.current) {
        proctorVideoRef.current.srcObject = combined
        proctorVideoRef.current.muted = true
        proctorVideoRef.current.playsInline = true
        proctorVideoRef.current.onloadeddata = () => {
          updateProctorFromTracks(combined.getVideoTracks()[0] || null, combined.getAudioTracks()[0] || null)
        }
        proctorVideoRef.current.play?.().catch(() => {})
      }
    } catch {}

    const vTrack = combined.getVideoTracks()[0] || null
    const aTrack = combined.getAudioTracks()[0] || null
    videoTrackRef.current = vTrack
    audioTrackRef.current = aTrack
    updateProctorFromTracks(vTrack, aTrack)
    // 🔊 arranca medidor
    startMicMeter(aTrack)
  }, [updateProctorFromTracks, startMicMeter])

  const openVideo = async () => {
    const pref = deviceOpts.camId
    const tries = [
      pref ? { video: { deviceId: { exact: pref } } } : null,
      { video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } },
      { video: { facingMode: "user" } },
      { video: true },
    ].filter(Boolean)
    for (const c of tries) {
      try { return await navigator.mediaDevices.getUserMedia(c) } catch {}
    }
    return null
  }

  const openAudio = async () => {
    const pref = deviceOpts.micId
    const tries = [
      pref ? { audio: { deviceId: { exact: pref }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } } : null,
      { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
      { audio: { echoCancellation: true } },
      { audio: true },
    ].filter(Boolean)
    for (const c of tries) {
      try { return await navigator.mediaDevices.getUserMedia(c) } catch {}
    }
    return null
  }

  const startProctoring = useCallback(async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: "Tu navegador no soporta cámara/mic." })
      return false
    }
    if (!isSecureOk()) {
      setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: "Debes usar HTTPS o localhost para habilitar cámara y micrófono." })
      return false
    }

    // 1) Intento conjunto respetando selección
    let both = null
    try {
      const vc = deviceOpts.camId ? { deviceId: { exact: deviceOpts.camId } } : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }
      const ac = deviceOpts.micId ? { deviceId: { exact: deviceOpts.micId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        : { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      both = await navigator.mediaDevices.getUserMedia({ video: vc, audio: ac })
    } catch { /* seguimos con individuales */ }

    let vStream = null, aStream = null
    if (both) {
      vStream = new MediaStream(both.getVideoTracks())
      aStream = new MediaStream(both.getAudioTracks())
    } else {
      vStream = await openVideo()
      aStream = await openAudio()
    }

    if (!vStream && !aStream) {
      setProctor({ ready: true, cam: false, mic: false, blocked: true, reason: "No se pudo iniciar cámara y micrófono (verifica permisos/dispositivos)." })
      return false
    }

    // Mostrar labels (requiere permiso previo)
    await refreshDeviceList()

    // 2) Combinar para preview
    mergeStreamsToPreview(vStream, aStream)

    const vTrack = (vStream ? vStream.getVideoTracks()[0] : null) || (streamRef.current?.getVideoTracks?.()[0] ?? null)
    const aTrack = (aStream ? aStream.getAudioTracks()[0] : null) || (streamRef.current?.getAudioTracks?.()[0] ?? null)

    const recheck = () => updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current)
    if (vTrack) {
      vTrack.onended = () => updateProctorFromTracks(null, audioTrackRef.current, "Cámara finalizó")
      vTrack.onmute = recheck
      vTrack.onunmute = recheck
    }
    if (aTrack) {
      aTrack.onended = () => updateProctorFromTracks(videoTrackRef.current, null, "Micrófono finalizó")
      aTrack.onmute = recheck
      aTrack.onunmute = recheck
    }

    // 3) devicechange: reabrir si cambias hardware
    const onDeviceChange = async () => {
      try {
        await refreshDeviceList()
        const devs = await navigator.mediaDevices.enumerateDevices()
        const hasCam = devs.some(d => d.kind === "videoinput")
        const hasMic = devs.some(d => d.kind === "audioinput")

        if (!hasCam || !hasMic) {
          updateProctorFromTracks(hasCam ? videoTrackRef.current : null, hasMic ? audioTrackRef.current : null, "Dispositivo desconectado")
          return
        }
        const needV = !videoTrackRef.current || videoTrackRef.current.readyState !== "live"
        const needA = !audioTrackRef.current || audioTrackRef.current.readyState !== "live"
        if (needV || needA) {
          const newV = needV ? await openVideo() : null
          const newA = needA ? await openAudio() : null
          mergeStreamsToPreview(
            newV || new MediaStream([videoTrackRef.current].filter(Boolean)),
            newA || new MediaStream([audioTrackRef.current].filter(Boolean))
          )
        } else {
          updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current)
        }
      } catch {
        updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current, "Cambio de dispositivo")
      }
    }
    deviceChangeHandlerRef.current = onDeviceChange
    if (navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener("devicechange", onDeviceChange)
      deviceListenerKindRef.current = "addEventListener"
    } else {
      navigator.mediaDevices.ondevicechange = onDeviceChange
      deviceListenerKindRef.current = "ondevicechange"
    }

    // 4) Poll suave
    if (proctorPollRef.current) clearInterval(proctorPollRef.current)
    proctorPollRef.current = setInterval(() => {
      updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current)
    }, 1500)

    return true
  }, [deviceOpts.camId, deviceOpts.micId, mergeStreamsToPreview, refreshDeviceList, updateProctorFromTracks])

  const retryProctoring = useCallback(async () => {
    stopProctoring()
    setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: "Reintentando…" })
    const ok = await startProctoring()
    if (!ok) setProctor(prev => ({ ...prev, blocked: true }))
  }, [startProctoring, stopProctoring])

  const setSelectedDevice = (kind, id) => {
    setDeviceOpts(prev => {
      const next = { ...prev, [kind === "cam" ? "camId" : "micId"]: id || null }
      localStorage.setItem(kind === "cam" ? "proctor.camId" : "proctor.micId", id || "")
      return next
    })
  }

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
      const mineUpcoming = await fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: true, user_id: user?.id })
      let list = Array.isArray(mineUpcoming?.bookings) ? mineUpcoming.bookings : mineUpcoming?.items || []
      let chosen = list.find(isPresentationCompleted) || list[0] || null

      if (!chosen) {
        const mineAll = await fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: false, user_id: user?.id })
        const all = Array.isArray(mineAll?.bookings) ? mineAll.bookings : mineAll?.items || []
        chosen = all.find(isPresentationCompleted) || all[0] || null
      }

      if (!chosen) return
      setMySchedule(bookingToMySchedule(chosen))
    } catch {}
  }, [course?.id, user?.id, fetchMyExamBookings])

  const norm = (s) =>
    String(s ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()

  const calificar = useCallback(() => {
    if (!examen) return null
    let puntosTotal = 0,
      puntosGanados = 0,
      autoGradables = 0
    const detalle = []
    ;(examen.preguntas || []).forEach((p) => {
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

  // --------------------- Autosave ---------------------
  const buildDraftAndPayload = useCallback(() => {
    if (!examen?.preguntas?.length) return { draft: {}, index: currentIndex }
    const draft = (examen.preguntas || []).reduce((acc, q) => {
      const v = sanitizeForSchema(q, answers[q.id])
      acc[String(q.id)] = v === null ? null : v
      return acc
    }, {})
    return { draft, index: currentIndex }
  }, [examen?.preguntas, answers, currentIndex])

  // --------------------- Finalizar ---------------------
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
            if (!(status === 409 && code === "NOT_IN_PROGRESS")) throw e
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
        } catch {}
      }
    },
    [presentacion?.presentacion_id, buildDraftAndPayload, saveExamProgress, setWaitingAfterTimeout, setError],
  )

  const doSubmit = useCallback(
    async (auto = false) => {
      if (enviado) return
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
      if (!auto) window.scrollTo({ top: 0, behavior: "smooth" })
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
    ;(async () => {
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

        const mineUpcoming = await fnsRef.current.fetchMyExamBookings?.({
          curso_id: Number(c.id),
          upcoming: true,
          user_id: user?.id,
          signal: ctrl.signal,
        })
        let list = Array.isArray(mineUpcoming?.bookings) ? mineUpcoming.bookings : mineUpcoming?.items || []
        if (!alive) return

        let chosen = list.find(isPresentationCompleted) || list[0] || null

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

  // --- Virtual vs Presencial & habilitado ---
  const isVirtualExam = React.useMemo(() => toBool(mySchedule?.is_virtual), [mySchedule?.is_virtual])
  const needsTeacherEnable = React.useMemo(
    () => !qaMode && !isVirtualExam,
    [qaMode, isVirtualExam]
  )
  const requireProctor = React.useMemo(() => isVirtualExam && !qaMode, [isVirtualExam, qaMode])

  // --------------------- Elegir examen (por horario) ---------------------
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
        const pool = items.filter((it) => getItemHorario(it) === scheduleId);

        if (!pool.length) {
          console.warn("[Examen] No hay examen vinculado al horario", scheduleId, items);
          setExamId(null);
          setError(`No hay un examen asignado a tu horario #${scheduleId}.`);
          return;
        }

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
  }, [course?.id, mySchedule?.horario_id, fetchCourseExams])

  // --------------------- Intentar reanudar ---------------------
  useEffect(() => {
    let alive = true
    ;(async () => {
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
            setWaitingAfterTimeout(true)
            setPresentacion(running)
            setResumeOffer(null)
            try {
              await finishExam?.(running.presentacion_id, { answers: {}, currentIndex: 0, motivo: "timeout" })
              localStorage.setItem(`exam_final:${running.presentacion_id}`, "1")
            } catch {}
            return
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
    return () => { alive = false }
  }, [course?.id, mySchedule?.horario_id, examId, resumeRunningExamAttempt, finishExam])

  // --------------------- Timer (pausa si proctor.blocked) ---------------------
  useEffect(() => {
    if (!accesoConcedido || enviado) return
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (requireProctor && proctorRef.current.blocked) return t
        if (t <= 1) {
          clearInterval(timerRef.current)
          handleSubmit(true)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [accesoConcedido, enviado, handleSubmit, requireProctor])

  const minutosSegundos = useMemo(() => {
    const m = String(Math.floor(timeLeft / 60)).padStart(2, "0")
    const s = String(timeLeft % 60).padStart(2, "0")
    return `${m}:${s}`
  }, [timeLeft])

  // --------------------- Guardado diferido ---------------------
  const queueSave = () => {
    if (!accesoConcedido || enviado || timeLeft <= 0) return
    if (requireProctor && proctorRef.current.blocked) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => flushSave(false), 600)
  }

  useEffect(() => {
    if (!accesoConcedido || enviado) return
    queueSave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex])

  const setAnswer = (preguntaId, value) => {
    if (enviado) return
    if (requireProctor && proctorRef.current.blocked) return
    setAnswers((prev) => {
      const next = { ...prev, [preguntaId]: value }
      queueSave()
      return next
    })
  }

  // --------------------- Navegación ---------------------
  const goTo = (idx) => {
    if (!examen || enviado) return
    if (requireProctor && proctorRef.current.blocked) return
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
        if (!sent) {
          try {
            saveExamProgress?.(presentacion.presentacion_id, draft, index)
          } catch {}
        }
      } catch {}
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
        qa: qaMode,
      })
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
      const rawQs = data.questions || []
      const uniqQs = dedupeByCanonicalKey(rawQs)
      if (uniqQs.length !== rawQs.length) {
        console.debug(`[Examen] dedupe: ${rawQs.length - uniqQs.length} pregunta(s) duplicada(s) removida(s).`)
      }
      const examMerged = { ...(data.exam || {}), preguntas: uniqQs }
      setExamen(examMerged)

      const progress = resumeOffer.progress || {}
      let restoredDraft = progress.draft || {}
      let restoredIndex = Number.isInteger(progress.index) ? progress.index : 0
      try {
        const local = JSON.parse(localStorage.getItem(`exam_prog:${resumeOffer.presentacion_id}`) || "null")
        if (local && (!progress.ts || (local.ts && local.ts > progress.ts))) {
          if (local.draft) restoredDraft = local.draft
          if (Number.isInteger(local.index)) restoredIndex = local.index
        } else if (progress.answers) {
          restoredDraft = Object.fromEntries(Object.entries(progress.answers).map(([k, v]) => [String(k), v]))
        }
      } catch {}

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

      if (requireProctor) {
        stopProctoring()
        const ok = await startProctoring()
        if (!ok) {
          setError(proctorRef.current?.reason || "Debes habilitar cámara y micrófono para continuar el examen virtual.")
        }
      }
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
        setError(
          `Fuera de horario. Tu ventana es ${fmtDate(mySchedule.fecha_examen)} ${fmtTime(mySchedule.hora_inicio)}–${fmtTime(mySchedule.hora_fin)}.`,
        )
        setLoading(false)
        return
      }

      if (needsTeacherEnable && mySchedule?.habilitado !== true) {
        setError("El docente debe habilitarte para dar el examen presencial.")
        setLoading(false)
        return
      }

      // Proctoring: validar cámara/mic si aplica
      if (requireProctor) {
        stopProctoring()
        const ok = await startProctoring()
        if (!ok) {
          setLoading(false)
          setError(proctorRef.current?.reason || "Debes habilitar cámara y micrófono para iniciar el examen virtual.")
          return
        }
        if (proctorRef.current.blocked) {
          setError(proctorRef.current.reason || "Activa cámara y micrófono para continuar.")
          setTimeout(() => setError(""), 6000)
        }
      }

      const started = await startExam(Number(examId), {
        horario_id: Number(mySchedule.horario_id),
        codigo: codeToSend,
        strictTime: !qaMode,
        qa: qaMode,
      })

      const pres = started?.presentacion_id
        ? started
        : { presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: qaMode }

      setPresentacion(pres)

      const data = await getExamWithQuestions(Number(examId), {
        shuffle: false,
        strictTime: true,
        qa: qaMode,
      })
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
            qa: qaMode,
          })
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
          setLoading(false)
          return
        } catch (inner) {
          msg = inner?.message || "No se pudo cargar el examen en modo QA."
        }
      } else if (
        code === "OUT_OF_TIME" ||
        emsg?.includes("OUT_OF_TIME") ||
        emsg?.toLowerCase?.().includes?.("out_of_time")
      ) {
        setWaitingAfterTimeout(true)
        setResumeOffer(null)
        try {
          const pid = mySchedule?.presentacion?.id || mySchedule?.presentacion?.presentacion_id
          if (pid) {
            await finishExam?.(pid, { answers: {}, currentIndex: 0, motivo: "timeout" })
            localStorage.setItem(`exam_final:${pid}`, "1")
          }
        } catch {}
        setError("")
        setLoading(false)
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
    if (!D || !T1 || !T2) return false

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
      return new Date(d.y, d.m - 1, d.d, t.h, t.mi, t.s)
    }

    const start = makeLocalDate(D, T1)
    const end0 = makeLocalDate(D, T2)
    if (!start || !end0 || isNaN(start) || isNaN(end0)) return false

    const end = end0 <= start ? new Date(end0.getTime() + 24 * 60 * 60 * 1000) : end0
    const now = new Date()
    return now >= start && now <= end
  }, [mySchedule?.fecha_examen, mySchedule?.hora_inicio, mySchedule?.hora_fin])

  const startDisabled = React.useMemo(() => (
    loading ||
    !mySchedule?.horario_id ||
    !examId ||
    mySchedule?.presentacion?.completada === true ||
    (!qaMode && !isWithinSchedule) ||
    (needsTeacherEnable && mySchedule?.habilitado !== true)
  ), [
    loading,
    mySchedule?.horario_id,
    examId,
    mySchedule?.presentacion?.completada,
    qaMode,
    isWithinSchedule,
    needsTeacherEnable,
    mySchedule?.habilitado,
  ])

  useEffect(() => {
    const buttonDisabled = startDisabled
    console.log("[v0] Estado del botón 'Iniciar Examen':", {
      disabled: buttonDisabled,
      loading,
      horario_id: mySchedule?.horario_id,
      examId,
      completada: mySchedule?.presentacion?.completada,
      qaMode,
      isWithinSchedule,
      isVirtualExam,
      needsTeacherEnable,
      habilitado: mySchedule?.habilitado,
    })
  }, [
    startDisabled, loading, mySchedule?.horario_id, examId,
    mySchedule?.presentacion?.completada, qaMode, isWithinSchedule,
    isVirtualExam, needsTeacherEnable, mySchedule?.habilitado
  ])

  useEffect(() => {
    const shouldHideChrome = accesoConcedido && examen && !waitingAfterTimeout && !enviado
    if (shouldHideChrome) {
      if (setHeaderVisible) setHeaderVisible(false)
      if (setFooterVisible) setFooterVisible(false)
    } else {
      if (setHeaderVisible) setHeaderVisible(true)
      if (setFooterVisible) setFooterVisible(true)
    }
    return () => {
      if (setHeaderVisible) setHeaderVisible(true)
      if (setFooterVisible) setFooterVisible(true)
    }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado, setHeaderVisible, setFooterVisible])

  useEffect(() => {
    const shouldFocus = accesoConcedido && examen && !waitingAfterTimeout && !enviado
    document.body.classList.toggle("exam-focus", !!shouldFocus)
    return () => {
      document.body.classList.remove("exam-focus")
    }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado])

  // Arrancar / detener proctoring cuando entra/sale del examen
  useEffect(() => {
    if (!(accesoConcedido && examen) || !requireProctor) {
      stopProctoring()
      return
    }
    ;(async () => {
      if (!streamRef.current) {
        await startProctoring()
      }
    })()
    return () => { stopProctoring() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accesoConcedido, examen, requireProctor])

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

  const proctorPill = (requireProctor && accesoConcedido && examen) ? (
    <span
      style={{
        marginLeft: 8,
        padding: "4px 8px",
        borderRadius: 999,
        fontWeight: 700,
        background: proctor.blocked ? "#fee2e2" : "#dcfce7",
        color: proctor.blocked ? "#991b1b" : "#065f46",
        border: `1px solid ${proctor.blocked ? "#fecaca" : "#a7f3d0"}`
      }}
      title={proctor.reason || (proctor.blocked ? "Cámara/Mic desactivados" : "Cámara y mic activos")}
    >
      {proctor.blocked ? "Proctoring: BLOQUEADO" : "Proctoring: OK"}
    </span>
  ) : null

  const interactionBlocked = requireProctor && proctor.blocked && accesoConcedido && examen && !waitingAfterTimeout

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 12px", position: "relative" }}>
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
        <h1 style={{ margin: 0, fontSize: 22, display: "flex", alignItems: "center", gap: 8 }}>
          📝 Examen — {codigoCurso}
          {proctorPill}
        </h1>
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
                  disabled={startDisabled}
                  style={{
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: startDisabled ? "#9ca3af" : "#2563eb",
                    color: "white",
                    cursor: startDisabled ? "not-allowed" : "pointer",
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
          {!(mySchedule.presentacion?.completada) && (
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
        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16, position: "relative" }}>
          {/* Overlay de bloqueo por proctoring */}
          {interactionBlocked && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,.5)",
                backdropFilter: "blur(1px)",
                zIndex: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 12,
              }}
            >
              <div
                style={{
                  width: 520,
                  maxWidth: "95vw",
                  background: "#fff",
                  border: "1px solid #fecaca",
                  borderRadius: 14,
                  padding: 16,
                  boxShadow: "0 10px 30px rgba(0,0,0,.35)",
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 6, color: "#991b1b" }}>
                  🛑 Cámara o micrófono desactivados
                </div>
                <div style={{ color: "#374151", lineHeight: 1.5 }}>
                  Para continuar el examen virtual, debes mantener <strong>cámara y micrófono activos</strong>.
                  {proctor.reason ? <> <br />Motivo: <em>{proctor.reason}</em></> : null}
                </div>

                {/* Selectores de dispositivos */}
                <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                  <label style={{ fontSize: 13 }}>
                    Cámara:&nbsp;
                    <select
                      value={deviceOpts.camId || ""}
                      onChange={(e) => setSelectedDevice("cam", e.target.value || null)}
                      style={{ padding: "6px 8px", borderRadius: 8, border: "1px solid #e5e7eb", width: "100%" }}
                    >
                      <option value="">Automática (predeterminada)</option>
                      {(deviceOpts.cams || []).map(d => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || "Cámara"}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: 13 }}>
                    Micrófono:&nbsp;
                    <select
                      value={deviceOpts.micId || ""}
                      onChange={(e) => setSelectedDevice("mic", e.target.value || null)}
                      style={{ padding: "6px 8px", borderRadius: 8, border: "1px solid #e5e7eb", width: "100%" }}
                    >
                      <option value="">Automático (predeterminado)</option>
                      {(deviceOpts.mics || []).map(d => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || "Micrófono"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <ul style={{ margin: "10px 0", paddingLeft: 18, color: "#4b5563", fontSize: 14 }}>
                  <li>Verifica que el navegador no esté bloqueando el acceso.</li>
                  <li>Comprueba que tu cámara/micrófono no estén en uso por otra app.</li>
                  <li>Elige el dispositivo correcto arriba y vuelve a intentar.</li>
                </ul>

                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
                  <button
                    onClick={retryProctoring}
                    style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700 }}
                  >
                    Reintentar con estos dispositivos
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* Columna principal */}
          <div aria-hidden={interactionBlocked} style={{ filter: interactionBlocked ? "grayscale(0.2)" : "none" }}>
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
                  disabled={enviado || interactionBlocked}
                  style={{
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: (enviado || interactionBlocked) ? "#9ca3af" : "#16a34a",
                    color: "white",
                  }}
                >
                  {enviado ? "Enviado" : "Enviar ahora"}
                </button>
              </div>
            </div>

            {/* Navegación superior */}
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <button
                onClick={prevQuestion}
                disabled={enviado || currentIndex <= 0 || interactionBlocked}
                style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}
              >
                ← Anterior
              </button>
              <div style={{ fontWeight: 700 }}>
                Pregunta {currentIndex + 1} de {totalQuestions}
              </div>
              <button
                onClick={nextQuestion}
                disabled={enviado || currentIndex >= totalQuestions - 1 || interactionBlocked}
                style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff" }}
              >
                Siguiente →
              </button>
            </div>

            {/* Pregunta actual */}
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
                  disabled={interactionBlocked}
                />

                <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  {currentIndex < totalQuestions - 1 ? (
                    <button
                      onClick={nextQuestion}
                      disabled={enviado || timeLeft <= 0 || interactionBlocked}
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
                      disabled={enviado || timeLeft <= 0 || interactionBlocked}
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

          {/* Columna derecha */}
          <aside
            style={{
              position: "sticky",
              top: 16,
              alignSelf: "start",
              border: "1px solid #e5e7eb",
              background: "#fff",
              borderRadius: 12,
              padding: 12,
              zIndex: 0
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Preguntas</div>
            <QuestionNavigator
              preguntas={examen.preguntas || []}
              answers={answers}
              currentIndex={currentIndex}
              onGo={goTo}
              disabled={enviado || interactionBlocked}
            />
            <div style={{ marginTop: 10, fontSize: 12, color: "#6b7280" }}>
              <div>• Azul: actual</div>
              <div>• Verde: respondida</div>
              <div>• Gris: sin responder</div>
            </div>

            {/* Mini preview cámara */}
            {requireProctor && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 14 }}>Cámara (vista local)</div>
                <video
                  ref={proctorVideoRef}
                  style={{
                    width: "100%",
                    aspectRatio: "4/3",
                    background: "#111827",
                    borderRadius: 10,
                    border: "1px solid #e5e7eb",
                    objectFit: "cover",
                  }}
                  aria-label="Vista previa de cámara (no se transmite)"
                />
                {/* Medidor de micrófono */}
                <div style={{ fontWeight: 700, marginTop: 12, marginBottom: 6, fontSize: 14 }}>Micrófono (nivel)</div>
                <div style={{ height: 10, width: "100%", background: "#e5e7eb", borderRadius: 999, overflow: "hidden" }}>
                  <div style={{
                    height: "100%",
                    width: `${micLevel}%`,
                    background: "#22c55e",
                    transition: "width .1s linear"
                  }} />
                </div>
                <div style={{ fontSize: 11, color: "#6b7280", marginTop: 4 }}>
                  {micLevel}% • Solo validación local. No se transmite al servidor.
                </div>
              </div>
            )}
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
