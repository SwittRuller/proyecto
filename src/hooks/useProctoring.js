// src/hooks/useProctoring.js
import { useCallback, useEffect, useRef, useState } from "react"

export function useProctoring() {
  const [proctor, setProctor] = useState({
    ready: false,
    cam: false,
    mic: false,
    blocked: false,
    reason: "",
  })

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const videoTrackRef = useRef(null)
  const audioTrackRef = useRef(null)

  const deviceListenerKindRef = useRef(null)
  const deviceChangeHandlerRef = useRef(null)

  const isSecureOk = useCallback(() => {
    try {
      const host = typeof window !== "undefined" ? window.location.hostname : ""
      const isLocalhost = /(^|\.)localhost$|^127\.0\.0\.1$|^::1$/.test(host)
      return (typeof window !== "undefined" && window.isSecureContext) || isLocalhost
    } catch {
      return false
    }
  }, [])

  const detachDeviceListener = useCallback(() => {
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
  }, [])

  const stopProctoring = useCallback(() => {
    detachDeviceListener()
    try {
      const s = streamRef.current
      if (s) {
        s.getTracks().forEach((t) => {
          try {
            t.stop()
          } catch {}
        })
      }
    } catch {}
    streamRef.current = null
    videoTrackRef.current = null
    audioTrackRef.current = null
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null
      } catch {}
    }
    setProctor((p) => ({ ...p, ready: false, cam: false, mic: false, blocked: true, reason: p.reason }))
  }, [detachDeviceListener])

  const updateProctorFromTracks = useCallback((vTrack, aTrack, why = "") => {
    const camOk = !!vTrack && vTrack.readyState === "live" && vTrack.enabled !== false
    const micOk = !!aTrack && aTrack.readyState === "live" && aTrack.enabled !== false
    const blocked = !(camOk && micOk)
    setProctor((prev) => ({
      ...prev,
      ready: true,
      cam: camOk,
      mic: micOk,
      blocked,
      reason: blocked ? (why || prev.reason || "No se detectan ambos dispositivos") : "",
    }))
  }, [])

  const mergeStreamsToPreview = useCallback(
    (vs, as) => {
      const tracks = []
      if (vs) tracks.push(...vs.getVideoTracks())
      if (as) tracks.push(...as.getAudioTracks())
      const combined = new MediaStream(tracks)
      streamRef.current = combined
      try {
        if (videoRef.current) {
          videoRef.current.srcObject = combined
          videoRef.current.muted = true
          videoRef.current.playsInline = true
          videoRef.current.play?.().catch(() => {})
        }
      } catch {}
      videoTrackRef.current = combined.getVideoTracks()[0] || null
      audioTrackRef.current = combined.getAudioTracks()[0] || null
      updateProctorFromTracks(videoTrackRef.current, audioTrackRef.current)
    },
    [updateProctorFromTracks],
  )

  const tryGetUserMedia = async (constraints) => {
    return navigator.mediaDevices.getUserMedia(constraints)
  }

  const startProctoring = useCallback(async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: "Tu navegador no soporta cámara/mic." })
      return false
    }
    if (!isSecureOk()) {
      setProctor({
        ready: false,
        cam: false,
        mic: false,
        blocked: true,
        reason: "Debes usar HTTPS o localhost para habilitar cámara y micrófono.",
      })
      return false
    }

    // Probar existencia de dispositivos (opcionalmente informativo)
    try {
      const devs = await navigator.mediaDevices.enumerateDevices()
      const hasCam = devs.some((d) => d.kind === "videoinput")
      const hasMic = devs.some((d) => d.kind === "audioinput")
      if (!hasCam || !hasMic) {
        setProctor((prev) => ({
          ...prev,
          ready: true,
          cam: hasCam,
          mic: hasMic,
          blocked: true,
          reason: !hasCam && !hasMic
            ? "No se detectan cámara ni micrófono."
            : !hasCam
            ? "No se detecta cámara."
            : "No se detecta micrófono.",
        }))
        // seguimos intentando abrir por si el SO los expone tras permisos
      }
    } catch {}

    let vStream = null,
      aStream = null
    const baseVideo = { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }
    const baseAudio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }

    // Intento 1: ambos
    try {
      const both = await tryGetUserMedia({ video: baseVideo, audio: baseAudio })
      vStream = new MediaStream(both.getVideoTracks())
      aStream = new MediaStream(both.getAudioTracks())
    } catch (err) {
      // Intento 2: sólo video
      try {
        vStream = await tryGetUserMedia({ video: baseVideo })
      } catch {
        vStream = null
      }
      // Intento 3: sólo audio
      try {
        aStream = await tryGetUserMedia({ audio: baseAudio })
      } catch {
        aStream = null
      }
      if (!vStream && !aStream) {
        const why =
          err?.name === "NotAllowedError"
            ? "Permiso denegado. Otorga acceso a cámara y micrófono en el navegador."
            : err?.name === "NotFoundError"
            ? "No se encontraron dispositivos de cámara/micrófono."
            : err?.name === "NotReadableError"
            ? "Otro programa está usando tu cámara/micrófono."
            : err?.message || "No se pudo iniciar cámara/micrófono."
        setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: why })
        return false
      }
    }

    mergeStreamsToPreview(vStream, aStream)

    // Eventos de vida
    const vTrack = videoTrackRef.current
    const aTrack = audioTrackRef.current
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

    // Device change
    const onDeviceChange = async () => {
      try {
        const devs = await navigator.mediaDevices.enumerateDevices()
        const hasCam = devs.some((d) => d.kind === "videoinput")
        const hasMic = devs.some((d) => d.kind === "audioinput")
        if (!hasCam || !hasMic) {
          updateProctorFromTracks(hasCam ? videoTrackRef.current : null, hasMic ? audioTrackRef.current : null, "Dispositivo desconectado")
          return
        }
        const needsVideo = !videoTrackRef.current || videoTrackRef.current.readyState !== "live"
        const needsAudio = !audioTrackRef.current || audioTrackRef.current.readyState !== "live"
        if (needsVideo || needsAudio) {
          let newV = null,
            newA = null
          try {
            if (needsVideo) newV = await tryGetUserMedia({ video: true })
          } catch {}
          try {
            if (needsAudio) newA = await tryGetUserMedia({ audio: true })
          } catch {}
          const vs = newV || new MediaStream([videoTrackRef.current].filter(Boolean))
          const as = newA || new MediaStream([audioTrackRef.current].filter(Boolean))
          mergeStreamsToPreview(vs, as)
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

    return true
  }, [isSecureOk, mergeStreamsToPreview, updateProctorFromTracks])

  const retryProctoring = useCallback(async () => {
    stopProctoring()
    setProctor({ ready: false, cam: false, mic: false, blocked: true, reason: "Reintentando…" })
    const ok = await startProctoring()
    if (!ok) setProctor((prev) => ({ ...prev, blocked: true }))
  }, [startProctoring, stopProctoring])

  // Limpieza
  useEffect(() => {
    return () => {
      stopProctoring()
    }
  }, [stopProctoring])

  return { proctor, videoRef, startProctoring, stopProctoring, retryProctoring }
}
