"use client"

// src/pages/Examen.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useNavigate, useSearchParams, useOutletContext } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { useAuth } from "../context/AuthContext"
import PreguntaExamTestRenderer from "./tareas/renderers/PreguntaExamTestRenderer"
import { CheckCircle2 } from "lucide-react"
import useExamKiosk from "../hooks/useExamKiosk"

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
const toBool = (v) => {
  const s = String(v).toLowerCase()
  return v === true || v === 1 || s === "1" || s === "true" || s === "t"
}
const fmtTime = (t) => String(t).slice(0, 5)

const getItemHorario = (it) => {
  const v =
    it?.horario_examen_id ??
    it?.horario_id ??
    it?.exam?.horario_examen_id ??
    it?.examen?.horario_examen_id ??
    it?.horario?.id ??
    null
  return v != null ? Number(v) : null
}

// ===== Helpers de shape/normalización
const ensureJSON = (v, def = {}) => {
  if (v == null) return def
  if (typeof v === "string") {
    try { return JSON.parse(v) } catch { return def }
  }
  return typeof v === "object" ? v : def
}

const sanitizeForSchema = (q, raw) => {
  const t = (q?.tipo || q?.tipo_pregunta || "").toLowerCase()
  if (raw == null) return null
  if (t === "seleccion_multiple" || t === "completar" || t === "ordenamiento" || t === "emparejamiento") {
    const arr = Array.isArray(raw) ? raw : [raw]
    const clean = arr.map((v) => String(v).trim()).filter(Boolean)
    return clean.length ? clean : null
  }
  const s = String(raw).trim()
  return s || null
}

// ===== Clave canónica para dedupe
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

// ======= Resultado estilo NivelTest
const normalizeResult = (res = {}) => {
  if (!res) return null
  const s = res.summary || {}

  const porcentaje = Number(
    res.porcentaje_obtenido ?? res.porcentaje ?? s.porcentaje ?? res.scorePct ?? res.score_pct ?? 0
  )
  const puntosGanados = Number(res.puntuacion_obtenida ?? s.puntosGanados ?? res.score ?? 0)
  const puntosTotal = Number(res.puntuacion_maxima ?? s.puntosTotal ?? res.max ?? res.max_score ?? 0)
  const correctas = Number(
    res.respuestas_correctas ?? res.correctas ?? s.correctas
    ?? (Array.isArray(s.detalle) ? s.detalle.filter(d => d.correcto === true).length : 0)
  )
  const incorrectas = Number(
    res.respuestas_incorrectas ?? res.incorrectas ?? s.incorrectas
    ?? (Array.isArray(s.detalle) ? s.detalle.filter(d => d.correcto === false).length : 0)
  )

  return {
    porcentaje: Math.round(porcentaje),
    aprobado: !!(res.aprobado ?? res.passed ?? s.aprobado),
    puntuacion_obtenida: puntosGanados,
    puntuacion_maxima: puntosTotal,
    respuestas_correctas: correctas,
    respuestas_incorrectas: incorrectas,
    tiempo_empleado_segundos: Number(res.tiempo_empleado_segundos ?? res.time_secs ?? 0),
    intento_ordinal: Number(res.intento_ordinal ?? res.attempt ?? 1),
    eligible_coins: !!(res.eligible_coins ?? res.eligibleCoins),
    utmcoins_awarded: Number(res.utmcoins_awarded ?? res.coins ?? 0),
    premio_utm: Number(res.premio_utm ?? res.prize ?? 0),
    detalle: Array.isArray(res.detalle) ? res.detalle
      : Array.isArray(s.detalle) ? s.detalle
        : [],
  }
}

const mergeDetalles = (serverDet = [], localDet = []) => {
  if (!serverDet?.length && localDet?.length) return localDet
  const keyOf = (it) => String(it.preguntaId ?? it.idx ?? "")
  const localMap = new Map(localDet.map(d => [keyOf(d), d]))
  return serverDet.map(sd => {
    const k = keyOf(sd)
    const ld = localMap.get(k)
    return {
      ...(ld || {}),
      ...sd,
      respuesta_texto: sd.respuesta_texto ?? ld?.respuesta_texto ?? null,
      esperado_texto: sd.esperado_texto ?? ld?.esperado_texto ?? null,
      enunciado: sd.enunciado ?? ld?.enunciado ?? "",
    }
  })
}

const readOptionsForView = (q) => {
  const ops = q?.opciones
  const toItem = (o, i) => ({ id: String(o?.id ?? i + 1), texto: o?.texto ?? o?.label ?? String(o?.value ?? "") })
  if (!ops) return []
  if (Array.isArray(ops)) return ops.map(toItem)
  if (Array.isArray(ops?.opciones)) return ops.opciones.map(toItem)
  if (Array.isArray(ops?.items)) return ops.items.map(toItem)
  return []
}
const getEnunciado = (q) => q?.enunciado ?? q?.texto ?? q?.pregunta ?? q?.title ?? q?.titulo ?? "Pregunta"

const reasonMap = {
  attention_required: "Debes mantener el examen en foco y en pantalla completa.",
  visibility_hidden: "Cambiaste de pestaña o la página se ocultó.",
  window_blur: "Saliste de la ventana del examen.",
  fullscreen_exit: "Saliste de pantalla completa.",
  page_hide: "La página se ocultó o se navegó fuera del examen.",
  hotkey_navigation: "Se detectó un atajo de teclado no permitido (navegación o copia).",
  request_fullscreen: "Se solicitó volver a pantalla completa.",
  start: "Debes mantener el foco en el examen y estar en pantalla completa.",
  sync: "Vuelve al modo seguro para continuar.",
  focus: "Vuelve al examen para continuar.",
  visibility_change: "Regresa al examen para continuar.",
  fullscreen_enter: "Se detectó pantalla completa. Continúa el examen.",
}

/* ========================
   Componente principal
   ======================== */
export default function Examen() {
  const { codigoCurso } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const qaMode = searchParams.get("qa") === "1" || searchParams.get("qa") === "true"

  const { setHeaderVisible, setFooterVisible } = useOutletContext() || {}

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
    uploadProctorSnapshot,
  } = useFuncion()

  // Refrescar refs de funciones
  const fnsRef = useRef({
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
    resumeRunningExamAttempt,
    saveExamProgress,
    finishExam,
    uploadProctorSnapshot,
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
      uploadProctorSnapshot,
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
    uploadProctorSnapshot,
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
  const [showOnlyWrong, setShowOnlyWrong] = useState(true)

  const timerRef = useRef(null)
  const saveTimer = useRef(null)
  const lastSavedRef = useRef("")
  const [waitingAfterTimeout, setWaitingAfterTimeout] = useState(false)
  const isUnloadingRef = useRef(false)

  /* ---------- Flags calculadas temprano ---------- */
  const isVirtualExam = useMemo(() => toBool(mySchedule?.is_virtual), [mySchedule?.is_virtual])
  const needsTeacherEnable = useMemo(() => !qaMode && !isVirtualExam, [qaMode, isVirtualExam])
  const requireProctor = useMemo(() => isVirtualExam && !qaMode, [isVirtualExam, qaMode])

  /* ============ PROCTORING (Cámara + Mic) ============ */
  const PROCTOR_GRACE_MS = 2500
  const [proctor, setProctor] = useState({ ready: false, cam: false, mic: false, blocked: false, reason: "" })
  const proctorRef = useRef(proctor)
  useEffect(() => { proctorRef.current = proctor }, [proctor])

  const streamRef = useRef(null)
  const videoTrackRef = useRef(null)
  const audioTrackRef = useRef(null)
  const proctorVideoRef = useRef(null)

  const [micLevel, setMicLevel] = useState(0)
  const micLevelRef = useRef(0)
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const dataArrayRef = useRef(null)
  const rafIdRef = useRef(null)

  const startMicMeter = useCallback((aTrack) => {
    try { if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current) } catch { }
    rafIdRef.current = null
    try { if (audioCtxRef.current) { audioCtxRef.current.close()?.catch?.(() => { }) } } catch { }
    audioCtxRef.current = null; analyserRef.current = null; dataArrayRef.current = null
    setMicLevel(0); micLevelRef.current = 0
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
        const rms = Math.sqrt(sum / dataArrayRef.current.length)
        const lvl = Math.min(1, rms * 3)
        const pct = Math.round(lvl * 100)
        if (pct !== micLevelRef.current) { micLevelRef.current = pct; setMicLevel(pct) }
        rafIdRef.current = requestAnimationFrame(loop)
      }
      loop()
    } catch { }
  }, [])

  const stopMicMeter = useCallback(() => {
    try { if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current) } catch { }
    rafIdRef.current = null
    try { if (audioCtxRef.current) audioCtxRef.current.close() } catch { }
    audioCtxRef.current = null; analyserRef.current = null; dataArrayRef.current = null
    setMicLevel(0); micLevelRef.current = 0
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
    } catch { }
    deviceListenerKindRef.current = null
    deviceChangeHandlerRef.current = null
  }

  const stopProctoring = useCallback(() => {
    detachDeviceListener()
    try { if (proctorPollRef.current) clearInterval(proctorPollRef.current) } catch { }
    try {
      const s = streamRef.current
      if (s) s.getTracks().forEach(t => { try { t.stop() } catch { } })
    } catch { }
    streamRef.current = null
    videoTrackRef.current = null
    audioTrackRef.current = null
    stopMicMeter()
    if (proctorVideoRef.current) {
      try { proctorVideoRef.current.srcObject = null } catch { }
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
    } catch { }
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
        proctorVideoRef.current.play?.().catch(() => { })
      }
    } catch { }
    const vTrack = combined.getVideoTracks()[0] || null
    const aTrack = combined.getAudioTracks()[0] || null
    videoTrackRef.current = vTrack
    audioTrackRef.current = aTrack
    updateProctorFromTracks(vTrack, aTrack)
    startMicMeter(aTrack)
  }, [updateProctorFromTracks, startMicMeter])

  async function ensureVideoPref(prefId) {
    if (!prefId || !navigator?.mediaDevices?.enumerateDevices) return null
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const list = devs.filter(d => d.kind === "videoinput")
      return list.find(d => d.deviceId === prefId) || null
    } catch { return null }
  }
  async function findVideoByGroupId(groupId) {
    if (!groupId || !navigator?.mediaDevices?.enumerateDevices) return null
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const list = devs.filter(d => d.kind === "videoinput" && d.groupId === groupId)
      return list[0] || null
    } catch { return null }
  }
  const openVideo = async () => {
    const pref = deviceOpts.camId || localStorage.getItem("proctor.camId") || null
    let prefDev = await ensureVideoPref(pref)
    if (prefDev) {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: { exact: prefDev.deviceId },
            width: { ideal: 640 },
            height: { ideal: 480 },
            aspectRatio: { ideal: 4 / 3 },
            facingMode: "user"
          }
        })
      } catch {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: {
              deviceId: prefDev.deviceId,
              width: { ideal: 640 },
              height: { ideal: 480 },
              aspectRatio: { ideal: 4 / 3 },
              facingMode: "user"
            }
          })
        } catch {
          try {
            const byGroup = await findVideoByGroupId(prefDev.groupId)
            if (byGroup) {
              return await navigator.mediaDevices.getUserMedia({
                video: {
                  deviceId: { exact: byGroup.deviceId },
                  width: { ideal: 640 },
                  height: { ideal: 480 },
                  aspectRatio: { ideal: 4 / 3 },
                  facingMode: "user"
                }
              })
            }
          } catch { }
        }
      }
    }
    const tries = [
      { video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, aspectRatio: { ideal: 4 / 3 } } },
      { video: { facingMode: "user" } },
      { video: true },
    ]
    for (const c of tries) { try { return await navigator.mediaDevices.getUserMedia(c) } catch { } }
    return null
  }

  async function ensureAudioPref(prefId) {
    if (!prefId || !navigator?.mediaDevices?.enumerateDevices) return null
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const list = devs.filter(d => d.kind === "audioinput")
      return list.find(d => d.deviceId === prefId) || null
    } catch { return null }
  }
  const openAudio = async () => {
    const pref = deviceOpts.micId || localStorage.getItem("proctor.micId") || null
    const opts = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    const prefDev = await ensureAudioPref(pref)
    if (prefDev) {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: prefDev.deviceId }, ...opts } })
      } catch {
        try { return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: prefDev.deviceId, ...opts } }) } catch { }
      }
    }
    const tries = [{ audio: opts }, { audio: { echoCancellation: true } }, { audio: true }]
    for (const c of tries) { try { return await navigator.mediaDevices.getUserMedia(c) } catch { } }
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
    let both = null
    try {
      const vc = deviceOpts.camId ? { deviceId: { exact: deviceOpts.camId } } : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }
      const ac = deviceOpts.micId ? { deviceId: { exact: deviceOpts.micId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        : { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      both = await navigator.mediaDevices.getUserMedia({ video: vc, audio: ac })
    } catch { }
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
    await refreshDeviceList()
    mergeStreamsToPreview(vStream, aStream)
    const vTrack = (vStream ? vStream.getVideoTracks()[0] : null) || (streamRef.current?.getVideoTracks?.()[0] ?? null)
    const aTrack = (aStream ? aStream.getAudioTracks()[0] : null) || (streamRef.current?.getAudioTracks?.[0] ?? null)

    const recheck = () => updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current)
    if (vTrack) { vTrack.onended = () => updateProctorFromTracks(null, audioTrackRef.current, "Cámara finalizó"); vTrack.onmute = recheck; vTrack.onunmute = recheck }
    if (aTrack) { aTrack.onended = () => updateProctorFromTracks(videoTrackRef.current, null, "Micrófono finalizó"); aTrack.onmute = recheck; aTrack.onunmute = recheck }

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

  // ================= KIOSK =================
  const [kioskWarn, setKioskWarn] = useState(false)
  const [autoClosedByPolicy, setAutoClosedByPolicy] = useState(false)

  const kioskStorageKey = useMemo(() => (
    presentacion?.presentacion_id
      ? `exam:kiosk:${presentacion.presentacion_id}`
      : `exam:kiosk:curso:${codigoCurso}`
  ), [presentacion?.presentacion_id, codigoCurso])

  const doSubmitRef = useRef(null)

  const kiosk = useExamKiosk({
    maxViolations: 6,
    storageKey: kioskStorageKey,
    repeatStrikeMs: 4500,
    onViolation: () => { setKioskWarn(true) },
    onTooManyViolations: async () => {
      setAutoClosedByPolicy(true)
      await doSubmitRef.current?.(true)
    },
    onAttentionRequired: () => { setKioskWarn(true) },
    countPageHide: false,
    preventDefaultOnHotkeys: true,
  })

  const kioskFriendly =
    reasonMap[kiosk.reason] ||
    "Se detectó una salida del modo seguro. Vuelve a pantalla completa y mantén el foco en el examen para continuar."

  const prevBlockedRef = useRef(kiosk.blocked)
  useEffect(() => {
    if (prevBlockedRef.current === true && kiosk.blocked === false) {
      setKioskWarn(false)
    }
    prevBlockedRef.current = kiosk.blocked
  }, [kiosk.blocked])

  // Confirm modal
  const [confirm, setConfirm] = useState({ open: false, title: "", message: "", onConfirm: null })
  const askConfirm = useCallback((title, message, onConfirm) => { setConfirm({ open: true, title, message, onConfirm }) }, [])
  const closeConfirm = useCallback(() => { setConfirm((c) => ({ ...c, open: false, onConfirm: null })) }, [])

  const isPresentationCompleted = (b) => {
    const presObj =
      b?.presentacion ||
      b?.presentation ||
      (Array.isArray(b?.presentaciones) && b.presentaciones[0]) ||
      (Array.isArray(b?.attempts) && b.attempts[0]) ||
      null
    const estadoRaw = b?.presentacion_estado ?? b?.estado_presentacion ?? presObj?.estado ?? presObj?.status ?? ""
    const estado = String(estadoRaw || "").toLowerCase()
    const fechaFin = b?.presentacion_fecha_finalizacion ?? b?.fecha_finalizacion ?? presObj?.fecha_finalizacion ?? null
    return (
      estado === "completado" ||
      estado === "completada" ||
      estado === "finalizado" ||
      estado === "finalizada" ||
      (fechaFin != null && String(fechaFin).length > 0)
    )
  }

  const bookingToMySchedule = (b) => {
    const candidates = [b.is_virtual, b.virtual, b.horario_is_virtual, b.he_is_virtual, b.isVirtual, b.horario_virtual, b?.horario?.is_virtual]
    const firstDefined = candidates.find((v) => v !== undefined && v !== null)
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
    }
  }

  // ====== Calificar local + DETALLE ======
  const calificar = useCallback(() => {
    if (!examen) return null
    let puntosTotal = 0, puntosGanados = 0, autoGradables = 0, correctas = 0
    const detalle = []

    ; (examen.preguntas || []).forEach((p, idx) => {
      const tipo = String(p.tipo_pregunta || p.tipo || "").toLowerCase()
      const puntos = Number(p.puntos ?? 1) || 1
      const ansRaw = answers[p.id]
      const keyRaw = ensureJSON(p.respuesta_correcta, p.respuesta_correcta ?? null)
      const hasKey = typeof keyRaw !== "undefined" && keyRaw !== null
      const enunciado = getEnunciado(p)

      if (hasKey) { puntosTotal += puntos; autoGradables++ }

      const ops = readOptionsForView(p)
      const opsMap = new Map(ops.map(o => [String(o.id), o.texto]))

      const formatSeleccion = (ids) => (ids || []).map(id => opsMap.get(String(id)) || String(id)).join(", ")
      const formatOrden = (ids) => (ids || []).map((id, i) => `${i + 1}. ${opsMap.get(String(id)) || String(id)}`).join("  ·  ")
      const colA = (p?.opciones?.columna_a || []).map((o, i) => ({ id: String(o?.id ?? `A${i + 1}`), texto: o?.texto ?? String(o?.value ?? "") }))
      const colB = (p?.opciones?.columna_b || []).map((o, i) => ({ id: String(o?.id ?? `B${i + 1}`), texto: o?.texto ?? String(o?.value ?? "") }))
      const mapA = new Map(colA.map(o => [o.id, o.texto]))
      const mapB = new Map(colB.map(o => [o.id, o.texto]))
      const formatPairs = (pairs) => (pairs || []).map(str => {
        const [a, b] = String(str).split("|")
        return `${mapA.get(a) || a} → ${mapB.get(b) || b}`
      }).join("  ·  ")

      let correcto = null
      let expectedNorm = null
      let expectedText = ""
      let givenText = ""

      if (tipo === "seleccion_multiple") {
        const selected = Array.isArray(ansRaw) ? ansRaw.map(String) : (typeof ansRaw === "string" && ansRaw ? [String(ansRaw)] : [])
        const correctIds = Array.isArray(keyRaw?.correctas)
          ? keyRaw.correctas.map(String)
          : Array.isArray(keyRaw) ? keyRaw.map(String) : keyRaw?.id ? [String(keyRaw.id)] : []
        if (hasKey) correcto = JSON.stringify([...selected].sort()) === JSON.stringify([...correctIds].sort())
        expectedNorm = correctIds
        expectedText = formatSeleccion(correctIds)
        givenText = formatSeleccion(selected)
      } else if (tipo === "verdadero_falso") {
        const expected = String(keyRaw?.respuesta ?? keyRaw)
        const given = String(ansRaw ?? "")
        if (hasKey) correcto = expected && given ? expected.trim().toLowerCase() === given.trim().toLowerCase() : false
        expectedNorm = expected
        expectedText = expected || ""
        givenText = given || ""
      } else if (tipo === "respuesta_corta") {
        const expected = String(keyRaw?.respuesta ?? keyRaw)
        const given = String(ansRaw ?? "")
        if (hasKey) correcto = given.trim().toLowerCase() === expected.trim().toLowerCase()
        expectedNorm = expected
        expectedText = expected || ""
        givenText = given || ""
      } else if (tipo === "completar") {
        const expected = Array.isArray(keyRaw?.respuestas) ? keyRaw.respuestas : Array.isArray(keyRaw) ? keyRaw : []
        const given = Array.isArray(ansRaw) ? ansRaw : []
        if (hasKey) correcto = expected.length === given.length && expected.every((x, i) => x.trim().toLowerCase() === (given[i] || "").trim().toLowerCase())
        expectedNorm = expected
        expectedText = expected.join(" / ")
        givenText = given.join(" / ")
      } else if (tipo === "ordenamiento") {
        const expected = Array.isArray(keyRaw?.orden_correcto)
          ? keyRaw.orden_correcto.map(String)
          : Array.isArray(keyRaw) ? keyRaw.map(String) : []
        const given = Array.isArray(ansRaw) ? ansRaw.map(String) : []
        if (hasKey) correcto = expected.length > 0 && JSON.stringify(expected) === JSON.stringify(given)
        expectedNorm = expected
        expectedText = formatOrden(expected)
        givenText = formatOrden(given)
      } else if (tipo === "emparejamiento") {
        const expectedPairs = Array.isArray(keyRaw?.pares_correctos) ? keyRaw.pares_correctos : []
        const expectedSet = new Set(expectedPairs.map((pp) => `${pp.a}|${pp.b}`))
        const given = Array.isArray(ansRaw) ? ansRaw : []
        const givenSet = new Set(given.map(String))
        if (hasKey) correcto = expectedSet.size > 0 && expectedSet.size === givenSet.size && [...expectedSet].every((x) => givenSet.has(x))
        expectedNorm = [...expectedSet]
        expectedText = formatPairs([...expectedSet])
        givenText = formatPairs(given)
      } else {
        correcto = null
      }

      if (correcto === true) { puntosGanados += puntos; correctas += 1 }
      detalle.push({
        idx,
        preguntaId: p.id,
        enunciado,
        tipo,
        puntos: hasKey ? puntos : 0,
        respuesta: ansRaw ?? null,
        respuesta_texto: givenText,
        esperado: expectedNorm,
        esperado_texto: expectedText,
        correcto
      })
    })

    const porcentaje = puntosTotal > 0 ? Math.round((puntosGanados / puntosTotal) * 100) : null
    const aprobado = porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null
    const incorrectas = autoGradables > 0 ? Math.max(0, autoGradables - correctas) : 0

    return {
      puntosGanados,
      puntosTotal,
      porcentaje,
      aprobado,
      autoGradables,
      correctas,
      incorrectas,
      tiempo_empleado_segundos: (totalSeconds || 0) - (timeLeft || 0),
      detalle
    }
  }, [examen, answers, totalSeconds, timeLeft])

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

  const blockedByProctor = requireProctor && proctor.blocked
  const blockedByKiosk = kiosk.blocked

  // --------------------- Finalizar ---------------------
  const finalizeAttempt = useCallback(
    async (respaldoLocal, auto = false) => {
      try {
        if (!presentacion?.presentacion_id) return normalizeResult(respaldoLocal)
        const { draft, index } = buildDraftAndPayload()
        let serverResp = null
        try {
          serverResp = await fnsRef.current.finishExam(presentacion.presentacion_id, {
            answers: draft,
            currentIndex: index,
            motivo: auto ? "timeout" : "envio",
          })
        } catch (e) {
          const code = e?.code || e?.response?.data?.code
          const status = e?.status || e?.response?.status
          if (!(status === 409 && code === "NOT_IN_PROGRESS")) throw e
        }
        const payload = serverResp?.data || serverResp || null
        if (payload) return normalizeResult(payload)
        return normalizeResult(respaldoLocal)
      } catch {
        return normalizeResult(respaldoLocal)
      }
    },
    [presentacion?.presentacion_id, buildDraftAndPayload],
  )

  const flushSave = useCallback(
    async (force = false) => {
      try {
        if (!presentacion?.presentacion_id) return
        const { draft, index } = buildDraftAndPayload()
        const fingerprint = JSON.stringify({ draft, index })
        if (!force && fingerprint === lastSavedRef.current) return
        await fnsRef.current.saveExamProgress?.(presentacion.presentacion_id, draft, index)
        lastSavedRef.current = fingerprint
        localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ draft, index, ts: Date.now() }))
      } catch (e) {
        const code = e?.code || e?.response?.data?.error || e?.response?.data?.code
        const status = e?.status || e?.response?.status
        if (status === 403 && code === "OUT_OF_TIME") {
          setWaitingAfterTimeout(true)
          if (presentacion?.presentacion_id) setError("No se pudo finalizar en el servidor. Intenta nuevamente.")
          return
        }
        try {
          const { draft, index } = buildDraftAndPayload()
          localStorage.setItem(`exam_prog:${presentacion.presentacion_id}`, JSON.stringify({ draft, index, ts: Date.now(), pending: true }))
        } catch { }
      }
    },
    [presentacion?.presentacion_id, buildDraftAndPayload],
  )

  /* ====== PROCTORING SNAPSHOTS ====== */
  const SNAPSHOT_INTERVAL_MS = 60 * 1000
  const FIRST_SNAPSHOT_DELAY_MS = 8000
  const snapshotTimerRef = useRef(null)

  const captureSnapshotBlob = useCallback(async () => {
    try {
      const v = proctorVideoRef.current
      const vt = videoTrackRef.current
      if (!v || !vt || vt.readyState !== "live") return null
      const w = v.videoWidth || 640
      const h = v.videoHeight || 480
      const canvas = document.createElement("canvas")
      canvas.width = w; canvas.height = h
      const ctx = canvas.getContext("2d")
      ctx.drawImage(v, 0, 0, w, h)
      const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.7))
      return blob || null
    } catch { return null }
  }, [])

  const sendSnapshot = useCallback(async () => {
    try {
      if (!requireProctor) return false
      if (proctorRef.current.blocked) return false
      const blob = await captureSnapshotBlob()
      if (!blob) return false
      await fnsRef.current.uploadProctorSnapshot?.({
        blob,
        presentacionId: presentacion?.presentacion_id || null,
        examId,
        courseId: course?.id || null,
      })
      return true
    } catch { return false }
  }, [captureSnapshotBlob, requireProctor, presentacion?.presentacion_id, examId, course?.id])

  // --------------------- Submit (manual/auto) ---------------------
  const doSubmit = useCallback(
    async (auto = false) => {
      if (enviado) return
      const rLocal = calificar() || {}
      if (requireProctor) { try { await sendSnapshot() } catch { } }
      if (!auto) await flushSave(true)
      const serverSummary = await finalizeAttempt(rLocal, auto)

      try { if (saveTimer.current) clearTimeout(saveTimer.current) } catch { }
      try { clearInterval(timerRef.current) } catch { }
      try { clearInterval(snapshotTimerRef.current) } catch { }
      stopProctoring()

      const merged = {
        ...serverSummary,
        porcentaje: serverSummary?.porcentaje ?? rLocal.porcentaje,
        aprobado: serverSummary?.aprobado ?? rLocal.aprobado,
        puntuacion_obtenida:
          Number.isFinite(serverSummary?.puntuacion_obtenida)
            ? serverSummary.puntuacion_obtenida
            : (Number.isFinite(rLocal.puntosGanados) ? rLocal.puntosGanados : 0),
        puntuacion_maxima:
          Number.isFinite(serverSummary?.puntuacion_maxima)
            ? serverSummary.puntuacion_maxima
            : (Number.isFinite(rLocal.puntosTotal) ? rLocal.puntosTotal : 0),
        respuestas_correctas:
          Number.isFinite(serverSummary?.respuestas_correctas)
            ? serverSummary.respuestas_correctas
            : (Number.isFinite(rLocal.correctas) ? rLocal.correctas : 0),
        respuestas_incorrectas:
          Number.isFinite(serverSummary?.respuestas_incorrectas)
            ? serverSummary.respuestas_incorrectas
            : (Number.isFinite(rLocal.incorrectas) ? rLocal.incorrectas : 0),
        tiempo_empleado_segundos: serverSummary?.tiempo_empleado_segundos ?? rLocal.tiempo_empleado_segundos ?? 0,
        detalle: mergeDetalles(serverSummary?.detalle || [], rLocal.detalle || []),
      }

      if (Array.isArray(merged.detalle) && merged.detalle.length) {
        const ptsTot = merged.detalle.reduce((acc, d) => acc + (Number(d.puntos) || 0), 0)
        const ptsOk = merged.detalle.reduce((acc, d) => acc + ((d.correcto === true ? Number(d.puntos) || 0 : 0)), 0)
        const corr = merged.detalle.filter(d => d.correcto === true).length
        const incorr = merged.detalle.filter(d => d.correcto === false).length
        if (!merged.puntuacion_maxima && ptsTot) merged.puntuacion_maxima = ptsTot
        if (!merged.puntuacion_obtenida && ptsOk) merged.puntuacion_obtenida = ptsOk
        if (!merged.respuestas_correctas && corr) merged.respuestas_correctas = corr
        if (!merged.respuestas_incorrectas && incorr) merged.respuestas_incorrectas = incorr
        if ((merged.porcentaje == null || Number.isNaN(merged.porcentaje)) && ptsTot > 0) {
          merged.porcentaje = Math.round((ptsOk / ptsTot) * 100)
        }
      }

      setResultado(merged)
      await kiosk.stop(true)
      setEnviado(true)
      window.scrollTo({ top: 0, behavior: "smooth" })
    },
    [enviado, calificar, finalizeAttempt, flushSave, requireProctor, sendSnapshot, stopProctoring, kiosk],
  )

  useEffect(() => { doSubmitRef.current = doSubmit }, [doSubmit])

  const handleSubmit = useCallback(
    (auto = false) => {
      if (auto) return void doSubmit(true)
      askConfirm(
        "Enviar examen",
        "¿Estás seguro de que deseas enviar ahora tus respuestas? Luego no podrás modificarlas.",
        () => { closeConfirm(); doSubmit(false) },
      )
    },
    [doSubmit, askConfirm, closeConfirm],
  )

  useEffect(() => {
    const inExam = accesoConcedido && examen && !enviado && !resultado
    if (!inExam) { kiosk.stop().catch(() => { }) }
  }, [accesoConcedido, examen, enviado, resultado, kiosk])

  // --------------------- Cargar curso + horario ---------------------
  useEffect(() => {
    let alive = true
    const ctrl = new AbortController()
    ; (async () => {
      try {
        setLoading(true); setError("")
        const c = await fnsRef.current.resolveStudentCourseByCode?.(codigoCurso, { signal: ctrl.signal })
        if (!alive) return
        if (!c?.id) { setError("Curso no encontrado o no estás inscrito."); setCourse(null); return }
        setCourse(c)
        const mineUpcoming = await fnsRef.current.fetchMyExamBookings?.({
          curso_id: Number(c.id), upcoming: true, user_id: user?.id, signal: ctrl.signal,
        })
        let list = Array.isArray(mineUpcoming?.bookings) ? mineUpcoming.bookings : mineUpcoming?.items || []
        let chosen = list.find(isPresentationCompleted) || list[0] || null
        if (!chosen) {
          const mineAll = await fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(c.id), upcoming: false, user_id: user?.id, signal: ctrl.signal })
          const all = Array.isArray(mineAll?.bookings) ? mineAll.bookings : mineAll?.items || []
          chosen = all.find(isPresentationCompleted) || all[0] || null
        }
        if (!chosen) { setError("No tienes un horario agendado para este curso."); setMySchedule(null); return }
        setMySchedule(bookingToMySchedule(chosen))
      } catch (e) {
        if (!alive) return
        setError(e?.message || "No se pudo cargar tu horario.")
        setMySchedule(null)
      } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false; ctrl.abort() }
  }, [codigoCurso, user?.id])

  // --------------------- Elegir examen (por horario) ---------------------
  useEffect(() => {
    let alive = true
    ; (async () => {
      if (!course?.id || !mySchedule?.horario_id) { setExamId(null); return }
      try {
        const data = await fetchCourseExams?.(Number(course.id))
        const items = Array.isArray(data?.items) ? data.items : []
        const scheduleId = Number(mySchedule.horario_id)
        const pool = items.filter((it) => getItemHorario(it) === scheduleId)
        if (!pool.length) { setExamId(null); setError(`No hay un examen asignado a tu horario #${scheduleId}.`); return }
        const choice = pool[Math.floor(Math.random() * pool.length)]
        const chosenExamId = choice?.exam?.id ?? choice?.examen?.id ?? choice?.exam_id ?? null
        if (!alive) return
        if (!chosenExamId) { setExamId(null); setError("No se pudo determinar el ID del examen para tu horario."); return }
        setExamId(chosenExamId); setError("")
      } catch {
        if (!alive) return
        setExamId(null); setError("No se pudieron cargar los exámenes del curso.")
      }
    })()
    return () => { alive = false }
  }, [course?.id, mySchedule?.horario_id, fetchCourseExams])

  // --------------------- Intentar reanudar ---------------------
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
            setWaitingAfterTimeout(true)
            setPresentacion(running); setResumeOffer(null)
            try {
              await finishExam?.(running.presentacion_id, { answers: {}, currentIndex: 0, motivo: "timeout" })
              localStorage.setItem(`exam_final:${running.presentacion_id}`, "1")
            } catch { }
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

  // --------------------- Timer (pausa si bloqueado) ---------------------
  useEffect(() => {
    if (!accesoConcedido || enviado || resultado) return
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if ((requireProctor && proctorRef.current.blocked) || kiosk.blocked) return t
        if (t <= 1) { clearInterval(timerRef.current); handleSubmit(true); return 0 }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [accesoConcedido, enviado, resultado, handleSubmit, requireProctor, kiosk.blocked])

  // Snapshots periódicos durante el examen
  useEffect(() => {
    if (!(accesoConcedido && examen && requireProctor) || enviado || resultado) {
      if (snapshotTimerRef.current) { clearInterval(snapshotTimerRef.current); snapshotTimerRef.current = null }
      return
    }
    let cancelled = false
    const start = async () => {
      await new Promise((r) => setTimeout(r, FIRST_SNAPSHOT_DELAY_MS))
      if (cancelled) return
      await sendSnapshot()
      snapshotTimerRef.current = setInterval(() => { sendSnapshot() }, SNAPSHOT_INTERVAL_MS)
    }
    start()
    return () => { cancelled = true; if (snapshotTimerRef.current) { clearInterval(snapshotTimerRef.current); snapshotTimerRef.current = null } }
  }, [accesoConcedido, examen, requireProctor, enviado, resultado, sendSnapshot])

  // --------------------- Guardado diferido ---------------------
  const queueSave = () => {
    if (!accesoConcedido || enviado || resultado || timeLeft <= 0) return
    if (requireProctor && proctorRef.current.blocked) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => flushSave(false), 600)
  }
  useEffect(() => {
    if (!accesoConcedido || enviado || resultado) return
    queueSave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex])

  const setAnswer = (preguntaId, value) => {
    if (enviado || resultado) return
    if (requireProctor && proctorRef.current.blocked) return
    setAnswers((prev) => { const next = { ...prev, [preguntaId]: value }; queueSave(); return next })
  }

  // --------------------- Navegación ---------------------
  const goTo = (idx) => {
    if (!examen || enviado || resultado) return
    if (requireProctor && proctorRef.current.blocked) return
    const clamped = Math.min(Math.max(0, idx), (examen.preguntas?.length || 1) - 1)
    setCurrentIndex(clamped)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // --------------------- Cerrar pestaña -> save rápido ---------------------
  useEffect(() => {
    const onUnload = () => {
      if (!presentacion?.presentacion_id || enviado || resultado) return
      isUnloadingRef.current = true
      try { kiosk.stop(false) } catch { }
      try {
        const { draft, index } = buildDraftAndPayload()
        const body = JSON.stringify({ answers: draft, currentIndex: index })
        const url = `/api/exams/presentations/${presentacion.presentacion_id}/save-progress`
        let sent = false
        if (navigator.sendBeacon) { sent = navigator.sendBeacon(url, new Blob([body], { type: "application/json" })) }
        if (!sent) { try { fnsRef.current.saveExamProgress?.(presentacion.presentacion_id, draft, index) } catch { } }
      } catch { }
    }
    window.addEventListener("beforeunload", onUnload)
    return () => window.removeEventListener("beforeunload", onUnload)
  }, [presentacion?.presentacion_id, enviado, resultado, buildDraftAndPayload, kiosk])

  // --------------------- Reanudar ---------------------
  const handleAcceptResume = async () => {
    if (!resumeOffer?.presentacion_id) return
    try {
      setLoading(true); setError("")
      if (localStorage.getItem(`exam_final:${resumeOffer.presentacion_id}`)) { setResumeOffer(null); setLoading(false); return }

      const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false, qa: qaMode })
      if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
      const rawQs = data.questions || []
      const uniqQs = dedupeByCanonicalKey(rawQs)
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
      } catch { }
      try {
        const allowedIds = new Set(uniqQs.map((q) => String(q?.id ?? q?.pregunta_id ?? q?.source_question_id ?? q?.question_id)))
        const prunedDraft = Object.fromEntries(Object.entries(restoredDraft || {}).filter(([k]) => allowedIds.has(String(k))))
        setAnswers(prunedDraft)
      } catch { setAnswers(restoredDraft) }
      const safeIndex = Math.min(Math.max(0, restoredIndex || 0), Math.max(0, uniqQs.length - 1))
      setCurrentIndex(safeIndex)

      setPresentacion(resumeOffer)
      setEnviado(false)
      setResultado(null)

      const rem = Math.max(0, Number(resumeOffer.remaining_seconds ?? 0))
      const tot = Number(resumeOffer.total_seconds ?? rem)
      setTimeLeft(rem)
      setTotalSeconds(tot > 0 ? tot : rem)

      try { await kiosk.requestFullscreen() } catch { }
      try { await kiosk.start() } catch { }
      setAccesoConcedido(true)
      setResumeOffer(null)

      if (requireProctor) {
        stopProctoring()
        const ok = await startProctoring()
        if (!ok) setError(proctorRef.current?.reason || "Debes habilitar cámara y micrófono para continuar el examen virtual.")
      }
    } catch (e) {
      setError(e?.message || "No se pudo reanudar el examen.")
    } finally { setLoading(false) }
  }

  const handleDiscardResume = () => {
    if (resumeOffer?.presentacion_id) { localStorage.removeItem(`exam_prog:${resumeOffer.presentacion_id}`) }
    setResumeOffer(null)
  }

  // --------------------- Ventana válida ---------------------
  const isWithinSchedule = useMemo(() => {
    const D = mySchedule?.fecha_examen
    const T1 = mySchedule?.hora_inicio
    const T2 = mySchedule?.hora_fin
    if (!D || !T1 || !T2) return false
    const parseYmd = (s) => {
      const iso = String(s).match(/(\d{4})-(\d{2})-(\d{2})/); if (iso) return { y: +iso[1], m: +iso[2], d: +iso[3] }
      const dmy = String(s).match(/(\d{2})[/-](\d{2})[/-](\d{4})/); if (dmy) return { y: +dmy[3], m: +dmy[2], d: +dmy[1] }; return null
    }
    const parseHms = (s) => { const m = String(s).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/); if (!m) return null; return { h: +m[1], mi: +m[2], s: +(m[3] ?? 0) } }
    const makeLocalDate = (dateStr, timeStr) => { const d = parseYmd(dateStr); const t = parseHms(timeStr); if (!d || !t) return null; return new Date(d.y, d.m - 1, d.d, t.h, t.mi, t.s) }
    const start = makeLocalDate(D, T1)
    const end0 = makeLocalDate(D, T2)
    if (!start || !end0 || isNaN(start) || isNaN(end0)) return false
    const end = end0 <= start ? new Date(end0.getTime() + 24 * 60 * 60 * 1000) : end0
    const now = new Date()
    return now >= start && now <= end
  }, [mySchedule?.fecha_examen, mySchedule?.hora_inicio, mySchedule?.hora_fin])

  const startDisabled = useMemo(() => (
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

  // Chrome (header/footer)
  useEffect(() => {
    const shouldHideChrome = accesoConcedido && examen && !waitingAfterTimeout && !enviado && !resultado
    if (shouldHideChrome) { setHeaderVisible?.(false); setFooterVisible?.(false) }
    else { setHeaderVisible?.(true); setFooterVisible?.(true) }
    return () => { setHeaderVisible?.(true); setFooterVisible?.(true) }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado, resultado, setHeaderVisible, setFooterVisible])

  useEffect(() => {
    const shouldFocus = accesoConcedido && examen && !waitingAfterTimeout && !enviado && !resultado
    document.body.classList.toggle("exam-focus", !!shouldFocus)

    const prevent = (e) => { try { e.preventDefault(); e.stopPropagation(); } catch { } }
    if (shouldFocus) {
      document.addEventListener("contextmenu", prevent, true)
      document.addEventListener("copy", prevent, true)
      document.addEventListener("cut", prevent, true)
      document.addEventListener("paste", prevent, true)
      document.addEventListener("dragstart", prevent, true)
      document.addEventListener("selectstart", prevent, true)
    }
    return () => {
      document.body.classList.remove("exam-focus")
      document.removeEventListener("contextmenu", prevent, true)
      document.removeEventListener("copy", prevent, true)
      document.removeEventListener("cut", prevent, true)
      document.removeEventListener("paste", prevent, true)
      document.removeEventListener("dragstart", prevent, true)
      document.removeEventListener("selectstart", prevent, true)
    }
  }, [accesoConcedido, examen, waitingAfterTimeout, enviado, resultado])

  useEffect(() => {
    if (!(accesoConcedido && examen) || !requireProctor || enviado || resultado) { stopProctoring(); return }
    ; (async () => { if (!streamRef.current) { await startProctoring() } })()
    return () => { stopProctoring() }
  }, [accesoConcedido, examen, requireProctor, enviado, resultado, startProctoring, stopProctoring])

  // --------------------- UI helpers ---------------------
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

  const minutosSegundos = useMemo(() => {
    const m = String(Math.floor(timeLeft / 60)).padStart(2, "0")
    const s = String(timeLeft % 60).padStart(2, "0")
    return `${m}:${s}`
  }, [timeLeft])

  const proctorPill = (requireProctor && accesoConcedido && examen && !enviado && !resultado) ? (
    <span className={`ex-pill ${proctor.blocked ? "ex-pill-bad" : "ex-pill-ok"}`} title={proctor.reason || (proctor.blocked ? "Cámara/Mic desactivados" : "Cámara y mic activos")}>
      {proctor.blocked ? "Proctoring: BLOQUEADO" : "Proctoring: OK"}
    </span>
  ) : null

  const interactionBlocked = (
    (requireProctor && proctor.blocked) ||
    kiosk.blocked
  ) && accesoConcedido && examen && !waitingAfterTimeout && !enviado && !resultado

  const showLoading = loading && !accesoConcedido && !resumeOffer && !waitingAfterTimeout
  const warnReason = kiosk.lastViolationReason || kiosk.reason

  const css = `
    :root{
      --ex-bg:#f6f7fb;
      --ex-card:#ffffff;
      --ex-border:#e5e7eb;
      --ex-text:#111827;
      --ex-muted:#6b7280;
      --ex-primary:#2563eb;
      --ex-success:#16a34a;
      --ex-danger:#dc2626;
      --ex-warn:#f59e0b;
      --ex-shadow: 0 10px 30px rgba(0,0,0,.08);
      --ex-radius: 16px;
      --ex-radius-sm: 12px;
    }

    .ex-page{
      min-height: calc(100vh - 80px);
      background: var(--ex-bg);
      color: var(--ex-text);
    }
    .ex-shell{
      max-width: 1120px;
      margin: 0 auto;
      padding: 18px 12px 40px;
    }

    .ex-top{
      display:flex;
      align-items:flex-start;
      justify-content:space-between;
      gap: 12px;
      padding: 16px;
      border-radius: var(--ex-radius);
      border: 1px solid var(--ex-border);
      background: linear-gradient(135deg, rgba(37,99,235,.10), rgba(16,185,129,.10));
      box-shadow: 0 6px 18px rgba(0,0,0,.05);
      margin-bottom: 14px;
    }
    .ex-title{
      margin:0;
      font-size: clamp(18px, 2.4vw, 22px);
      display:flex;
      align-items:center;
      gap:10px;
      font-weight: 900;
      letter-spacing: -.2px;
    }
    .ex-sub{
      margin: 6px 0 0;
      color: var(--ex-muted);
      font-size: 14px;
      line-height: 1.4;
    }

    .ex-pill{
      margin-left: 6px;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      padding: 6px 10px;
      border-radius: 999px;
      font-weight: 900;
      font-size: 12px;
      border: 1px solid var(--ex-border);
      background: #fff;
      white-space: nowrap;
    }
    .ex-pill-ok{ background:#dcfce7; border-color:#a7f3d0; color:#065f46; }
    .ex-pill-bad{ background:#fee2e2; border-color:#fecaca; color:#991b1b; }

    .ex-card{
      background: var(--ex-card);
      border: 1px solid var(--ex-border);
      border-radius: var(--ex-radius);
      box-shadow: 0 8px 22px rgba(0,0,0,.05);
      padding: 16px;
    }
    .ex-card + .ex-card{ margin-top: 12px; }

    .ex-row{ display:flex; gap: 10px; align-items:center; flex-wrap: wrap; }
    .ex-row-between{ display:flex; gap: 10px; align-items:center; justify-content:space-between; flex-wrap: wrap; }
    .ex-muted{ color: var(--ex-muted); }
    .ex-strong{ font-weight: 900; }

    .ex-input{
      width: 100%;
      min-width: 180px;
      padding: 12px 12px;
      border-radius: 12px;
      border: 1px solid var(--ex-border);
      background: #fff;
      outline: none;
      font-size: 14px;
    }
    .ex-input:focus{ border-color: rgba(37,99,235,.6); box-shadow: 0 0 0 4px rgba(37,99,235,.12); }

    .ex-btn{
      appearance: none;
      border: 1px solid var(--ex-border);
      background: #fff;
      color: var(--ex-text);
      font-weight: 900;
      padding: 10px 14px;
      border-radius: 12px;
      cursor: pointer;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap: 8px;
      transition: transform .06s ease, box-shadow .12s ease, background .12s ease, border-color .12s ease;
      user-select: none;
    }
    .ex-btn:hover{ box-shadow: 0 8px 18px rgba(0,0,0,.08); }
    .ex-btn:active{ transform: translateY(1px); }
    .ex-btn:disabled{ opacity: .55; cursor: not-allowed; box-shadow: none; }
    .ex-btn-primary{ background: var(--ex-primary); border-color: rgba(37,99,235,.35); color: #fff; }
    .ex-btn-success{ background: var(--ex-success); border-color: rgba(22,163,74,.35); color: #fff; }
    .ex-btn-danger{ background: #fff1f2; border-color: #fecaca; color: #991b1b; }
    .ex-btn-ghost{ background: #fff; }

    .ex-banner{
      padding: 12px 14px;
      border-radius: 14px;
      border: 1px solid var(--ex-border);
      background: #fff;
    }
    .ex-banner-info{ background: #ecfeff; border-color: #a5f3fc; }
    .ex-banner-warn{ background: #fff7ed; border-color: #fdba74; color: #9a3412; }
    .ex-banner-ok{ background: #ecfdf5; border-color: #a7f3d0; color: #065f46; }
    .ex-banner-bad{ background: #fff1f2; border-color: #fecaca; color: #991b1b; }

    /* Layout examen */
    .ex-layout{
      display:grid;
      grid-template-columns: 1fr 320px;
      gap: 14px;
      position: relative;
      align-items:start;
    }
    .ex-main{ min-width: 0; }
    .ex-aside{
      position: sticky;
      top: 12px;
      align-self:start;
      height: fit-content;
    }

    /* Status bar */
    .ex-status{
      border-radius: 14px;
      border: 1px solid var(--ex-border);
      background: rgba(255,255,255,.9);
      backdrop-filter: blur(6px);
      padding: 12px;
      box-shadow: 0 10px 25px rgba(0,0,0,.06);
    }
    .ex-timebox{
      display:flex;
      align-items:center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .ex-timer{
      font-variant-numeric: tabular-nums;
      font-weight: 900;
      padding: 6px 10px;
      border-radius: 12px;
      border: 1px solid var(--ex-border);
      background: #eef2ff;
    }
    .ex-timer.ex-urgent{ background: #fee2e2; border-color: #fecaca; }
    .ex-progress{
      height: 10px;
      width: 100%;
      background: #e5e7eb;
      border-radius: 999px;
      overflow: hidden;
      border: 1px solid rgba(0,0,0,.03);
    }
    .ex-progress > div{
      height: 100%;
      background: #10b981;
      transition: width .5s ease;
    }
    .ex-meta{
      display:flex;
      justify-content:space-between;
      gap: 10px;
      margin-top: 6px;
      font-size: 12px;
      color: var(--ex-muted);
    }

    .ex-navline{
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap: 10px;
      margin: 10px 0;
      flex-wrap: wrap;
    }
    .ex-qpos{
      font-weight: 900;
      letter-spacing: -.2px;
    }

    .ex-questionCard{
      border-radius: 16px;
      border: 1px solid var(--ex-border);
      background: #fff;
      box-shadow: 0 10px 25px rgba(0,0,0,.05);
      padding: 14px;
    }

    /* Navegación preguntas */
    .ex-navgrid{
      display:grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 8px;
    }
    .ex-qbtn{
      height: 38px;
      border-radius: 12px;
      border: 1px solid var(--ex-border);
      background: #fff;
      font-weight: 900;
      cursor: pointer;
      transition: transform .06s ease, box-shadow .12s ease, background .12s ease;
    }
    .ex-qbtn:hover{ box-shadow: 0 8px 18px rgba(0,0,0,.08); }
    .ex-qbtn:active{ transform: translateY(1px); }
    .ex-qbtn:disabled{ opacity: .6; cursor:not-allowed; box-shadow:none; }
    .ex-qbtn.is-current{ background: #eef2ff; color:#3730a3; border-color: #c7d2fe; }
    .ex-qbtn.is-done{ background: #ecfdf5; color:#065f46; border-color: #a7f3d0; }

    /* Proctor */
    .ex-proctorVideo{
      width: 100%;
      border-radius: 12px;
      background: #000;
      border: 1px solid var(--ex-border);
      aspect-ratio: 4/3;
      object-fit: cover;
    }
    .ex-micbar{
      margin-top: 10px;
      height: 10px;
      background: #e5e7eb;
      border-radius: 999px;
      overflow:hidden;
      border: 1px solid rgba(0,0,0,.03);
    }
    .ex-micbar > div{
      height: 100%;
      background: #2563eb;
      transition: width .2s ease;
    }
    .ex-micmeta{
      margin-top: 6px;
      font-size: 12px;
      color: var(--ex-muted);
      display:flex;
      justify-content:space-between;
      gap: 10px;
    }

    /* Overlays / modals */
    .ex-overlay{
      position:absolute;
      inset:0;
      background: rgba(0,0,0,.52);
      backdrop-filter: blur(2px);
      z-index: 20;
      display:flex;
      align-items:center;
      justify-content:center;
      padding: 12px;
    }
    .ex-modal{
      width: min(560px, 96vw);
      background:#fff;
      border-radius: 16px;
      border: 1px solid var(--ex-border);
      box-shadow: 0 18px 50px rgba(0,0,0,.35);
      padding: 14px;
    }
    .ex-modalTitle{
      font-weight: 950;
      font-size: 18px;
      margin: 0 0 6px;
      letter-spacing: -.2px;
    }
    .ex-modalBody{
      color: #374151;
      line-height: 1.5;
      font-size: 14px;
    }
    .ex-modalList{
      margin: 10px 0 0;
      padding-left: 18px;
      color: #4b5563;
      font-size: 13px;
      line-height: 1.45;
    }

    .ex-fixedOverlay{
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,.40);
      display:flex;
      align-items:center;
      justify-content:center;
      z-index: 50;
      padding: 12px;
    }
    .ex-fixedModal{
      width: min(520px, 95vw);
      border-radius: 16px;
      border: 1px solid var(--ex-border);
      background: #fff;
      padding: 14px;
      box-shadow: 0 18px 50px rgba(0,0,0,.35);
    }

    /* Resultado */
    .ex-resultWrap{ max-width: 980px; margin: 0 auto; padding: 18px 12px 60px; }
    .ex-resultCard{
      background:#fff;
      border:1px solid var(--ex-border);
      border-radius: 18px;
      padding: 22px;
      max-width: 620px;
      margin: 26px auto 14px;
      box-shadow: var(--ex-shadow);
      text-align:center;
    }
    .ex-score{
      font-size: 52px;
      font-weight: 1000;
      letter-spacing: -1px;
      margin: 12px 0 4px;
    }
    .ex-scoreBadge{
      display:inline-block;
      padding: 8px 12px;
      border-radius: 14px;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      color:#3730a3;
      font-size: 22px;
      font-weight: 950;
    }
    .ex-kpis{
      display:grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 10px;
      margin-top: 12px;
      text-align:left;
    }
    .ex-kpi{
      border:1px solid var(--ex-border);
      border-radius: 14px;
      padding: 10px;
      background: #fff;
    }
    .ex-kpi b{ display:block; font-size: 18px; }
    .ex-kpi span{ color: var(--ex-muted); font-size: 12px; }

    .ex-review{
      max-width: 980px;
      margin: 0 auto;
      background:#fff;
      border:1px solid var(--ex-border);
      border-radius: 16px;
      padding: 14px;
      box-shadow: 0 10px 25px rgba(0,0,0,.04);
    }
    .ex-reviewTop{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }
    .ex-qitem{
      border: 1px solid var(--ex-border);
      border-radius: 14px;
      padding: 12px;
      margin: 8px 0;
      background: #fcfcfc;
    }
    .ex-qitem.bad{
      border-color:#fecaca;
      background:#fff7f7;
    }
    .ex-qhead{
      display:flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items:center;
      font-weight: 950;
      margin-bottom: 6px;
      line-height: 1.35;
    }
    .ex-tag{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid var(--ex-border);
      font-size: 12px;
      font-weight: 900;
      background: #fff;
      color: #374151;
    }
    .ex-tag.ok{ background:#ecfdf5; border-color:#a7f3d0; color:#065f46; }
    .ex-tag.bad{ background:#fff1f2; border-color:#fecaca; color:#991b1b; }
    .ex-tag.neu{ background:#f3f4f6; border-color:#e5e7eb; color:#374151; }

    /* Mobile */
    @media (max-width: 980px){
      .ex-layout{ grid-template-columns: 1fr; }
      .ex-aside{ position: static; }
      .ex-navgrid{ grid-template-columns: repeat(8, minmax(42px, 1fr)); }
    }
    @media (max-width: 560px){
      .ex-shell{ padding: 14px 10px 34px; }
      .ex-top{ padding: 14px; }
      .ex-kpis{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .ex-navgrid{
        grid-template-columns: none;
        display:flex;
        overflow:auto;
        gap: 8px;
        padding-bottom: 4px;
        scrollbar-width: thin;
      }
      .ex-qbtn{ min-width: 44px; }
      .ex-timebox{ gap: 8px; }
    }

    /* Accesibilidad / focus ring */
    .ex-btn:focus, .ex-qbtn:focus, .ex-input:focus{
      outline: none;
    }
    .ex-btn:focus-visible, .ex-qbtn:focus-visible, .ex-input:focus-visible{
      box-shadow: 0 0 0 4px rgba(37,99,235,.18);
      border-color: rgba(37,99,235,.55);
    }
  `

  // ===================== RENDER =====================
  if (resultado) {
    const detalle = Array.isArray(resultado.detalle) ? resultado.detalle : []
    const visibleItems = detalle.filter(it => showOnlyWrong ? it.correcto !== true : true)

    return (
      <div className="ex-page">
        <style>{css}</style>

        <div className="ex-resultWrap">
          <div className="ex-resultCard">
            <CheckCircle2 size={42} />
            <h2 style={{ margin: "10px 0 0", fontWeight: 950, letterSpacing: "-.2px" }}>Resultado</h2>
            <p className="ex-muted" style={{ margin: "6px 0 0", lineHeight: 1.45 }}>
              {autoClosedByPolicy
                ? `El examen se finalizó automáticamente por superar el límite de salidas del modo seguro (${kiosk.maxViolations}).`
                : "Tu resultado final"}
            </p>

            <div className="ex-score">
              <span className="ex-scoreBadge">{resultado.porcentaje ?? 0}%</span>
            </div>

            <div className="ex-kpis">
              <div className="ex-kpi"><b>{resultado.puntuacion_obtenida ?? 0}</b><span>Puntos logrados</span></div>
              <div className="ex-kpi"><b>{resultado.puntuacion_maxima ?? 0}</b><span>Puntos máx.</span></div>
              <div className="ex-kpi"><b>{resultado.respuestas_correctas ?? 0}</b><span>Correctas</span></div>
              <div className="ex-kpi"><b>{resultado.respuestas_incorrectas ?? 0}</b><span>Incorrectas</span></div>
              <div className="ex-kpi">
                <b style={{ color: resultado.aprobado ? "#065f46" : "#991b1b" }}>
                  {resultado.aprobado ? "Aprobado" : "No aprobado"}
                </b>
                <span>Estado</span>
              </div>
            </div>

            <button className="ex-btn ex-btn-primary" onClick={() => navigate(`/curso/${codigoCurso}`)} style={{ marginTop: 14 }}>
              Volver al curso
            </button>
          </div>

          <div className="ex-review">
            <div className="ex-reviewTop">
              <h3 style={{ margin: 0, fontWeight: 950, letterSpacing: "-.2px" }}>Revisión de preguntas</h3>
              <label className="ex-row" style={{ fontSize: 13, color: "#374151" }}>
                <input type="checkbox" checked={showOnlyWrong} onChange={e => setShowOnlyWrong(e.target.checked)} />
                <span className="ex-tag neu">Mostrar solo incorrectas</span>
              </label>
            </div>

            {visibleItems.length === 0 ? (
              <div className="ex-qitem" style={{ textAlign: "center", color: "#065f46", background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                ¡Excelente! {showOnlyWrong ? "No hay preguntas incorrectas." : "Todas revisadas."}
              </div>
            ) : visibleItems.map((it, i) => (
              <div key={i} className={`ex-qitem ${it.correcto === true ? "" : "bad"}`}>
                <div className="ex-qhead">
                  <span>{i + 1}. {it.enunciado}</span>
                  <span className="ex-tag neu">{String(it.tipo || "").replaceAll("_", " ")}</span>
                  {Number.isFinite(it.puntos) ? <span className="ex-tag neu">{it.puntos} pt</span> : null}
                  {it.correcto === true ? <span className="ex-tag ok">Correcta</span> :
                    it.correcto === false ? <span className="ex-tag bad">Incorrecta</span> :
                      <span className="ex-tag neu">No auto-calificable</span>
                  }
                </div>

                <div style={{ display: "grid", gap: 6, fontSize: 14, color: "#111827" }}>
                  <div><b>Tu respuesta:</b> {it.respuesta_texto || <em className="ex-muted">(vacío)</em>}</div>
                  {it.esperado_texto ? <div><b>Respuesta correcta:</b> {it.esperado_texto}</div> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // 2) Flujo normal
  const kioskFriendlyText = reasonMap[kiosk.reason] || "Vuelve al modo seguro para continuar."
  const timerUrgent = timeLeft <= 60

  return (
    <div className="ex-page">
      <style>{css}</style>

      <div className="ex-shell">
        {showLoading ? (
          <div className="ex-card" style={{ textAlign: "center", padding: 26 }}>
            <div className="ex-strong">Cargando…</div>
            <div className="ex-muted" style={{ marginTop: 6 }}>Preparando tu examen</div>
          </div>
        ) : (
          <>
            {/* Encabezado */}
            <div className="ex-top">
              <div style={{ minWidth: 0 }}>
                <h1 className="ex-title">
                  📝 Examen — {codigoCurso}
                  {proctorPill}
                </h1>
                <p className="ex-sub">
                  {waitingAfterTimeout
                    ? "Tiempo agotado: tu examen fue enviado y está pendiente de calificación."
                    : resumeOffer
                      ? "Se encontró un intento de examen en curso."
                      : "Se asignará un examen aleatorio disponible en este curso."}
                </p>
              </div>

              <div className="ex-row" style={{ justifyContent: "flex-end" }}>
                {mySchedule?.is_virtual ? (
                  <span className="ex-pill" style={{ background: "#eef2ff", borderColor: "#c7d2fe", color: "#3730a3" }}>Examen virtual</span>
                ) : (
                  mySchedule?.presentacion?.completada ? null : (
                    <span className="ex-pill" style={{
                      background: mySchedule?.habilitado ? "#dcfce7" : "#fee2e2",
                      borderColor: mySchedule?.habilitado ? "#a7f3d0" : "#fecaca",
                      color: mySchedule?.habilitado ? "#065f46" : "#991b1b"
                    }}>
                      {mySchedule?.habilitado ? "Habilitado" : "Pendiente"}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Tiempo agotado */}
            {waitingAfterTimeout && !accesoConcedido && (
              <div className="ex-card ex-banner ex-banner-warn">
                <div className="ex-strong" style={{ fontSize: 18 }}>⏱️ Tiempo agotado</div>
                <div style={{ marginTop: 4 }}>
                  Tu examen fue enviado automáticamente y está <b>pendiente de calificación</b>.
                </div>
                {mySchedule?.presentacion?.id && (
                  <div className="ex-muted" style={{ marginTop: 8 }}>
                    Presentación #{mySchedule.presentacion.id}
                  </div>
                )}
              </div>
            )}

            {/* Continuar intento */}
            {resumeOffer && !accesoConcedido && !waitingAfterTimeout && (
              <div className="ex-card ex-banner ex-banner-ok">
                <div className="ex-strong" style={{ fontSize: 16 }}>Tienes un examen en curso</div>
                <div style={{ marginTop: 6 }}>
                  Presentación <b>#{resumeOffer.presentacion_id}</b> · Tiempo restante{" "}
                  <b style={{ fontVariantNumeric: "tabular-nums" }}>
                    {Math.floor((resumeOffer.remaining_seconds || 0) / 60)}:{String((resumeOffer.remaining_seconds || 0) % 60).padStart(2, "0")}
                  </b>
                </div>
                <div className="ex-row" style={{ marginTop: 12 }}>
                  <button className="ex-btn ex-btn-success" onClick={handleAcceptResume}>
                    Continuar donde lo dejé
                  </button>
                  <button className="ex-btn ex-btn-danger" onClick={handleDiscardResume}>
                    Descartar e iniciar nuevo
                  </button>
                </div>
              </div>
            )}

            {/* Acceso */}
            {!accesoConcedido && !resumeOffer && !waitingAfterTimeout && (
              <form
                className="ex-card"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!mySchedule?.horario_id) { setError("No tienes horario válido."); return }
                  if (!qaMode && !String(codigo || "").trim()) { setError("Ingresa el código/contraseña."); return }
                  if (!examId) { setError("No hay exámenes disponibles para este curso."); return }

                  try {
                    setLoading(true); setError("")
                    const codeToSend = qaMode && !String(codigo || "").trim() ? "QA-BYPASS" : String(codigo).trim()

                    const within = (() => {
                      const D = mySchedule?.fecha_examen
                      const T1 = mySchedule?.hora_inicio
                      const T2 = mySchedule?.hora_fin
                      if (!D || !T1 || !T2) return false
                      const parseYmd = (s) => {
                        const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/)
                        return m ? { y: +m[1], m: +m[2], d: +m[3] } : null
                      }
                      const parseHms = (s) => {
                        const m = String(s).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/)
                        return m ? { h: +m[1], mi: +m[2], s: +(m[3] ?? 0) } : null
                      }
                      const d = parseYmd(D); const t1 = parseHms(T1); const t2 = parseHms(T2)
                      if (!d || !t1 || !t2) return false
                      const start = new Date(d.y, d.m - 1, d.d, t1.h, t1.mi, t1.s)
                      const end0 = new Date(d.y, d.m - 1, d.d, t2.h, t2.mi, t2.s)
                      const end = end0 <= start ? new Date(end0.getTime() + 86400000) : end0
                      const now = new Date()
                      return now >= start && now <= end
                    })()

                    if (!qaMode && !within) {
                      setError(`Fuera de horario. Tu ventana es ${fmtDate(mySchedule.fecha_examen)} ${fmtTime(mySchedule.hora_inicio)}–${fmtTime(mySchedule.hora_fin)}.`)
                      setLoading(false); return
                    }
                    if (needsTeacherEnable && mySchedule?.habilitado !== true) {
                      setError("El docente debe habilitarte para dar el examen presencial."); setLoading(false); return
                    }

                    if (requireProctor) {
                      stopProctoring()
                      const ok = await startProctoring()
                      if (!ok) { setLoading(false); setError(proctorRef.current?.reason || "Debes habilitar cámara y micrófono para iniciar el examen virtual."); return }
                      if (proctorRef.current.blocked) {
                        setError(proctorRef.current.reason || "Activa cámara y micrófono para continuar.")
                        setTimeout(() => setError(""), 6000)
                      }
                    }

                    const started = await startExam(Number(examId), {
                      horario_id: Number(mySchedule.horario_id), codigo: codeToSend, strictTime: !qaMode, qa: qaMode,
                    })
                    const pres = started?.presentacion_id
                      ? started
                      : { presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: qaMode }
                    setPresentacion(pres)

                    const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: true, qa: qaMode })
                    if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
                    const rawQs = data.questions || []
                    const uniqQs = dedupeByCanonicalKey(rawQs)
                    const examMerged = { ...(data.exam || {}), preguntas: uniqQs }
                    setExamen(examMerged)

                    const rem = Math.max(0, Number(started?.remaining_seconds ?? (examMerged.tiempo_limite_minutos || 10) * 60))
                    const tot = Number(started?.total_seconds ?? rem)
                    setTimeLeft(rem); setTotalSeconds(tot > 0 ? tot : rem)

                    try { await kiosk.requestFullscreen() } catch { }
                    try { await kiosk.start() } catch { }
                    setAccesoConcedido(true)
                    setCurrentIndex(0); setAnswers({}); setEnviado(false); setResultado(null)
                    lastSavedRef.current = ""
                  } catch (err) {
                    let msg = "No se pudo iniciar el examen."
                    const code = err?.code || err?.response?.data?.code
                    const emsg = err?.message || err?.response?.data?.error || err?.response?.data?.message

                    if (qaMode && (code === "INVALID_CODE" || emsg?.includes("INVALID_CODE") || err?.status === 400)) {
                      try {
                        setPresentacion({ presentacion_id: -1, estado: "en_progreso", fecha_inicio: new Date().toISOString(), qa_bypass: true })
                        const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: true, qa: qaMode })
                        if (!data?.exam || !data?.questions) throw new Error("No se pudieron cargar las preguntas del examen")
                        setExamen({ ...(data.exam || {}), preguntas: data.questions || [] })
                        const secs = (data.exam?.tiempo_limite_minutos || 10) * 60
                        setTimeLeft(secs); setTotalSeconds(secs)
                        setAccesoConcedido(true); try { await kiosk.start() } catch { }
                        setCurrentIndex(0); setAnswers({}); setEnviado(false); setResultado(null)
                        lastSavedRef.current = ""; setLoading(false); return
                      } catch (inner) { msg = inner?.message || "No se pudo cargar el examen en modo QA." }
                    } else if (code === "OUT_OF_TIME" || emsg?.toLowerCase?.()?.includes?.("out_of_time")) {
                      setWaitingAfterTimeout(true); setResumeOffer(null)
                      try {
                        const pid = mySchedule?.presentacion?.id || mySchedule?.presentacion?.presentacion_id
                        if (pid) { await finishExam?.(pid, { answers: {}, currentIndex: 0, motivo: "timeout" }); localStorage.setItem(`exam_final:${pid}`, "1") }
                      } catch { }
                      setError(""); setLoading(false); return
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
                    setError(msg); setTimeout(() => setError(""), 8000)
                  } finally { setLoading(false) }
                }}
              >
                <div className="ex-row-between" style={{ marginBottom: 10 }}>
                  <div>
                    <div className="ex-strong" style={{ fontSize: 18 }}>Tu horario de examen</div>
                    <div className="ex-muted" style={{ fontSize: 13, marginTop: 4 }}>
                      Debes tener un horario agendado para iniciar.
                    </div>
                  </div>
                  {qaMode && (
                    <div className="ex-banner ex-banner-warn" style={{ padding: "8px 10px", borderRadius: 14 }}>
                      ⚠️ Modo QA: se ignora la contraseña
                    </div>
                  )}
                </div>

                <div className="ex-banner ex-banner-info" style={{ marginBottom: 12 }}>
                  {mySchedule ? (
                    <>
                      <div>
                        <b>Fecha y hora:</b> {fmtDate(mySchedule.fecha_examen)} {fmtTime(mySchedule.hora_inicio)}–{fmtTime(mySchedule.hora_fin)}
                      </div>
                      <div className="ex-muted" style={{ fontSize: 12, marginTop: 6 }}>
                        Horario ID: {mySchedule.horario_id}{examId && <span> • Examen ID: {examId}</span>}
                      </div>
                      {mySchedule.presentacion?.estado && (
                        <div style={{ marginTop: 10 }}>
                          {mySchedule.presentacion.completada ? (
                            <span className="ex-tag ok">
                              ✅ Examen completado
                              {typeof mySchedule.presentacion.porcentaje === "number" && (
                                <> • {mySchedule.presentacion.porcentaje}% {mySchedule.presentacion.aprobado ? "aprobado" : "reprobado"}</>
                              )}
                            </span>
                          ) : mySchedule.presentacion.estado === "en_progreso" ? (
                            <span className="ex-tag" style={{ background: "#dbeafe", borderColor: "#bfdbfe", color: "#1e40af" }}>
                              ⏳ En progreso
                              {Number.isFinite(mySchedule.presentacion.remaining_seconds) && (
                                <> • quedan {Math.floor(mySchedule.presentacion.remaining_seconds / 60)}:{String(mySchedule.presentacion.remaining_seconds % 60).padStart(2, "0")} min</>
                              )}
                            </span>
                          ) : (
                            <span className="ex-tag neu">
                              Estado: {mySchedule.presentacion.estado}
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <b>No tienes un horario de examen agendado para este curso.</b>
                  )}
                </div>

                <div className="ex-row" style={{ alignItems: "stretch" }}>
                  {!mySchedule?.presentacion?.completada ? (
                    <>
                      <input
                        type="password"
                        className="ex-input"
                        placeholder={qaMode ? "Contraseña (omitida en QA)" : "Contraseña / código del examen"}
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                        required={!qaMode}
                      />
                      <button
                        type="submit"
                        className="ex-btn ex-btn-primary"
                        disabled={startDisabled}
                        style={{ minWidth: 160 }}
                      >
                        {loading ? "Cargando..." : "Iniciar Examen"}
                      </button>
                    </>
                  ) : (
                    <div className="ex-banner" style={{ flex: 1, textAlign: "center" }}>
                      <div className="ex-muted">Examen ya completado</div>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="ex-banner ex-banner-bad" style={{ marginTop: 12 }}>
                    <b>Error:</b> {error}
                  </div>
                )}
              </form>
            )}

            {/* Ejecución */}
            {accesoConcedido && examen && !waitingAfterTimeout && (
              <div className="ex-layout">
                {/* Overlay bloqueo por proctor/kiosk */}
                {interactionBlocked && !isUnloadingRef.current && (
                  <div className="ex-overlay">
                    <div className="ex-modal" role="dialog" aria-modal="true">
                      <div className="ex-modalTitle" style={{ color: blockedByProctor ? "#991b1b" : "#111827" }}>
                        {blockedByProctor ? "🛑 Cámara o micrófono desactivados" : "⚠️ Modo seguro requerido"}
                      </div>
                      <div className="ex-modalBody">
                        {blockedByProctor ? (
                          <>
                            Para continuar el examen virtual, debes mantener <b>cámara y micrófono activos</b>.
                            {proctor.reason ? <> <br />Motivo: <em>{proctor.reason}</em></> : null}
                          </>
                        ) : (
                          kioskFriendlyText
                        )}
                      </div>

                      {/* Selector de dispositivos si bloqueo viene del proctor */}
                      {requireProctor && proctor.blocked && (
                        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
                          <label style={{ fontSize: 13 }}>
                            Cámara
                            <select
                              value={deviceOpts.camId || ""}
                              onChange={(e) => setSelectedDevice("cam", e.target.value || null)}
                              className="ex-input"
                              style={{ marginTop: 6, padding: "10px 12px" }}
                            >
                              <option value="">Automática (predeterminada)</option>
                              {(deviceOpts.cams || []).map(d => (
                                <option key={d.deviceId} value={d.deviceId}>{d.label || "Cámara"}</option>
                              ))}
                            </select>
                          </label>

                          <label style={{ fontSize: 13 }}>
                            Micrófono
                            <select
                              value={deviceOpts.micId || ""}
                              onChange={(e) => setSelectedDevice("mic", e.target.value || null)}
                              className="ex-input"
                              style={{ marginTop: 6, padding: "10px 12px" }}
                            >
                              <option value="">Automático (predeterminado)</option>
                              {(deviceOpts.mics || []).map(d => (
                                <option key={d.deviceId} value={d.deviceId}>{d.label || "Micrófono"}</option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}

                      <ul className="ex-modalList">
                        {blockedByProctor ? (
                          <>
                            <li>Activa permisos de cámara y micrófono en tu navegador.</li>
                            <li>Verifica que no estén siendo usados por otra app (Zoom/Meet/Discord).</li>
                            <li>Selecciona los dispositivos correctos y pulsa “Reintentar dispositivos”.</li>
                          </>
                        ) : (
                          <>
                            <li>Mantén el examen en pantalla completa.</li>
                            <li>No cambies de pestaña/ventana ni minimices.</li>
                            <li>No uses atajos de teclado de navegación/copia.</li>
                            <li>Pulsa “Volver a pantalla completa” para continuar.</li>
                          </>
                        )}
                      </ul>

                      <div className="ex-row-between" style={{ marginTop: 12 }}>
                        <div className="ex-muted" style={{ fontSize: 12 }}>
                          {blockedByKiosk ? (
                            <>Incumplimientos: <b>{kiosk.getCount()}</b> / {kiosk.maxViolations}
                              {kiosk.maxViolations - kiosk.getCount() > 0 ? ` • Te quedan ${kiosk.maxViolations - kiosk.getCount()}` : ""}
                            </>
                          ) : (
                            <>Proctoring requiere cámara y micrófono activos.</>
                          )}
                        </div>

                        <div className="ex-row" style={{ justifyContent: "flex-end" }}>
                          {blockedByKiosk && (
                            <button
                              className="ex-btn ex-btn-primary"
                              onClick={async () => {
                                try {
                                  await kiosk.requestFullscreen()
                                  kiosk.grantGrace(1500)
                                  setKioskWarn(false)
                                } catch { }
                              }}
                            >
                              Volver a pantalla completa
                            </button>
                          )}
                          {blockedByProctor && (
                            <button className="ex-btn ex-btn-primary" onClick={retryProctoring}>
                              Reintentar dispositivos
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Columna principal */}
                <div className="ex-main" aria-hidden={interactionBlocked} style={{ filter: interactionBlocked ? "grayscale(0.2)" : "none" }}>
                  {/* Barra de estado */}
                  <div className="ex-status">
                    <div className="ex-row-between">
                      <div className="ex-timebox">
                        <span className="ex-strong">Tiempo</span>
                        <span className={`ex-timer ${timerUrgent ? "ex-urgent" : ""}`}>{minutosSegundos}</span>
                        <span className="ex-muted" style={{ fontSize: 12 }}>
                          {answeredCount}/{totalQuestions} respondidas
                        </span>
                      </div>

                      <button
                        className="ex-btn ex-btn-success"
                        onClick={() => askConfirm("Enviar ahora", "¿Estás seguro de enviar ahora? No podrás editar tus respuestas.", () => { closeConfirm(); doSubmit(false) })}
                        disabled={enviado || interactionBlocked}
                      >
                        {enviado ? "Enviado" : "Enviar ahora"}
                      </button>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <div className="ex-progress">
                        <div style={{ width: `${timePct}%` }} />
                      </div>
                      <div className="ex-meta">
                        <span>Progreso del tiempo</span>
                        <span className="ex-muted">Modo seguro {kiosk.blocked ? "• bloqueado" : "• activo"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Navegación superior */}
                  <div className="ex-navline">
                    <button
                      className="ex-btn ex-btn-ghost"
                      onClick={() => goTo(currentIndex - 1)}
                      disabled={enviado || currentIndex <= 0 || interactionBlocked}
                    >
                      ← Anterior
                    </button>

                    <div className="ex-qpos">
                      Pregunta {currentIndex + 1} de {totalQuestions}
                    </div>

                    <button
                      className="ex-btn ex-btn-ghost"
                      onClick={() => goTo(currentIndex + 1)}
                      disabled={enviado || currentIndex >= totalQuestions - 1 || interactionBlocked}
                    >
                      Siguiente →
                    </button>
                  </div>

                  {/* Pregunta actual */}
                  {examen?.preguntas?.[currentIndex] && (
                    <div className="ex-questionCard">
                      <PreguntaExamTestRenderer
                        key={examen.preguntas[currentIndex].id}
                        question={examen.preguntas[currentIndex]}
                        value={answers[examen.preguntas[currentIndex].id]}
                        onChange={(val) => setAnswer(examen.preguntas[currentIndex].id, val)}
                      />
                    </div>
                  )}
                </div>

                {/* Columna lateral */}
                <aside className="ex-aside">
                  <div className="ex-card" style={{ padding: 12 }}>
                    <div className="ex-strong" style={{ marginBottom: 10 }}>Navegación</div>
                    <div className="ex-navgrid">
                      {examen?.preguntas?.map((q, i) => {
                        const v = answers[q.id]
                        const done = Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim())
                        const cls = [
                          "ex-qbtn",
                          i === currentIndex ? "is-current" : "",
                          done ? "is-done" : "",
                        ].filter(Boolean).join(" ")
                        return (
                          <button
                            key={q.id}
                            className={cls}
                            onClick={() => goTo(i)}
                            disabled={interactionBlocked}
                            title={`Ir a pregunta ${i + 1}`}
                          >
                            {i + 1}
                          </button>
                        )
                      })}
                    </div>

                    <div className="ex-muted" style={{ fontSize: 12, marginTop: 10 }}>
                      Tip: puedes tocar un número para saltar rápidamente.
                    </div>
                  </div>

                  {/* Proctor preview */}
                  {requireProctor && (
                    <div className="ex-card" style={{ marginTop: 12, padding: 12 }}>
                      <div className="ex-row-between">
                        <div className="ex-strong">Vigilancia</div>
                        <span className={`ex-tag ${proctor.blocked ? "bad" : "ok"}`}>
                          {proctor.blocked ? "Bloqueado" : "OK"}
                        </span>
                      </div>

                      <div style={{ marginTop: 10 }}>
                        <video ref={proctorVideoRef} className="ex-proctorVideo" muted playsInline />
                        <div className="ex-micbar" aria-label="Nivel de micrófono">
                          <div style={{ width: `${Math.max(0, Math.min(100, micLevel || 0))}%` }} />
                        </div>
                        <div className="ex-micmeta">
                          <span>Mic: <b>{micLevel}%</b></span>
                          <span>{proctor.cam ? "Cam ✅" : "Cam ❌"} · {proctor.mic ? "Mic ✅" : "Mic ❌"}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </aside>
              </div>
            )}

            {/* Aviso suave (kioskWarn) */}
            {kioskWarn && !interactionBlocked && (
              <div className="ex-fixedOverlay">
                <div className="ex-fixedModal" role="dialog" aria-modal="true">
                  <div className="ex-modalTitle">Atención</div>
                  <div className="ex-modalBody" style={{ marginBottom: 12 }}>
                    {warnReason === "hotkey_navigation"
                      ? "Se detectó un atajo de teclado no permitido. Evita combinaciones Ctrl/Alt/Win durante el examen."
                      : warnReason === "fullscreen_exit"
                        ? "Saliste de pantalla completa. Mantén el examen en modo seguro para continuar."
                        : "Detectamos que saliste del enfoque del examen. Evita cambiar de pestaña/ventana o minimizar."
                    }
                  </div>
                  <div className="ex-row-between">
                    <div className="ex-muted" style={{ fontSize: 12 }}>
                      Incumplimientos: <b>{kiosk.getCount()}</b> / {kiosk.maxViolations}
                    </div>
                    <button
                      className="ex-btn ex-btn-primary"
                      onClick={() => { setKioskWarn(false); try { kiosk.forgive(Math.max(0, kiosk.getCount() - 1)) } catch { } }}
                    >
                      Entendido
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Confirm modal */}
            {confirm.open && (
              <div className="ex-fixedOverlay">
                <div className="ex-fixedModal" role="dialog" aria-modal="true">
                  <div className="ex-modalTitle">{confirm.title}</div>
                  <div className="ex-modalBody" style={{ marginBottom: 12 }}>{confirm.message}</div>
                  <div className="ex-row" style={{ justifyContent: "flex-end" }}>
                    <button onClick={() => setConfirm((c) => ({ ...c, open: false }))} className="ex-btn ex-btn-ghost">
                      Cancelar
                    </button>
                    <button onClick={() => confirm.onConfirm?.()} className="ex-btn ex-btn-success">
                      Confirmar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
