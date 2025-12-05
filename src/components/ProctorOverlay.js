// src/components/ProctorOverlay.jsx
import React from "react"

export default function ProctorOverlay({ visible, proctor, onRetry }) {
  if (!visible) return null
  return (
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
          {proctor?.reason ? (
            <>
              {" "}
              <br />
              Motivo: <em>{proctor.reason}</em>
            </>
          ) : null}
        </div>
        <ul style={{ margin: "10px 0", paddingLeft: 18, color: "#4b5563", fontSize: 14 }}>
          <li>Verifica que el navegador no esté bloqueando el acceso.</li>
          <li>Comprueba que tu cámara/micrófono no estén en uso por otra app.</li>
          <li>Cambia el dispositivo de entrada si es necesario.</li>
        </ul>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
          <button
            onClick={onRetry}
            style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700 }}
          >
            Reintentar acceso
          </button>
        </div>
      </div>
    </div>
  )
}
