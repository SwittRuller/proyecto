// src/components/MediaPermissionGate.jsx
"use client"
import React from "react"
import { useMediaPermissions } from "../hooks/useMediaPermissions"

export default function MediaPermissionGate({
  children,
  requireAudio = true,
  requireVideo = true,
  title = "Permisos requeridos",
  description = "Para continuar, necesitamos acceso al micrófono y/o a la cámara.",
  allowSkip = false,
  onSkip = () => {},
}) {
  const {
    micState, camState, error, loading, request, allGranted, secure,
    selectedCamId, selectedMicId, // ⬅️ NUEVO
  } = useMediaPermissions({ requireAudio, requireVideo, persistKey: "proctor" })

  if (allGranted) return children

  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 520, border: "1px solid #e5e7eb", borderRadius: 16, padding: 24, background: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,.06)" }}>
        <h2 style={{ marginTop: 0, marginBottom: 8 }}>{title}</h2>
        <p style={{ color: "#6b7280", marginTop: 0 }}>{description}</p>

        {!secure && (
          <div style={{ background: "#FEF2F2", color: "#991B1B", padding: 12, borderRadius: 8, marginBottom: 12 }}>
            Esta página no está en un contexto seguro. Usa HTTPS (o <code>localhost</code>) para poder solicitar permisos.
          </div>
        )}

        <ul style={{ lineHeight: 1.8, marginBottom: 12 }}>
          {requireAudio && <li>Micrófono: <b>{micState}</b></li>}
          {requireVideo && <li>Cámara: <b>{camState}</b></li>}
          {(selectedCamId || selectedMicId) && (
            <li style={{ color: "#6b7280", fontSize: 13 }}>
              Dispositivos fijados: {selectedCamId ? `camId=${selectedCamId}` : ""} {selectedMicId ? `• micId=${selectedMicId}` : ""}
            </li>
          )}
        </ul>

        {error && (
          <div style={{ background: "#FFF7ED", color: "#9A3412", padding: 12, borderRadius: 8, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button
            onClick={request}
            disabled={loading || !secure}
            style={{
              padding: "10px 16px",
              borderRadius: 10,
              border: "1px solid #10b981",
              background: "#10b981",
              color: "white",
              cursor: loading ? "default" : "pointer"
            }}
          >
            {loading ? "Solicitando…" : "Permitir micrófono/cámara"}
          </button>

          {allowSkip && (
            <button
              onClick={onSkip}
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: "white",
                color: "#111827",
                cursor: "pointer"
              }}
            >
              Continuar sin permisos
            </button>
          )}
        </div>

        <details style={{ marginTop: 16 }}>
          <summary>¿Problemas concediendo permisos?</summary>
          <ol style={{ marginTop: 8, color: "#6b7280" }}>
            <li>Haz clic en el candado de la barra de direcciones → “Permisos del sitio”.</li>
            <li>Configura <b>Cámara</b> y <b>Micrófono</b> en “Permitir”.</li>
            <li>Recarga la página.</li>
          </ol>
        </details>
      </div>
    </div>
  )
}
