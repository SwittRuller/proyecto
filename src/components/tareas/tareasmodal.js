// src/components/tareas/tareasModal.js
import React, { useEffect, useRef, useState, forwardRef } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle } from "lucide-react";

/** Clave única para guardar la preferencia del recordatorio */
const REMINDER_KEY = "tareas:ocultar_recordatorio";

/** Estilo primario compartido entre botones "Iniciar actividad" */
const primaryBtnStyle = {
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid #31bf52ff",
  background: "#349f38ff",
  color: "white",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 8
};

/**
 * Botón reutilizable que muestra el recordatorio (si no fue desactivado).
 * Úsalo tanto fuera como dentro del modal.
 *
 * Props:
 * - onStart: () => void
 * - label?: string (default: "Iniciar actividad")
 * - className?: string
 * - style?: React.CSSProperties (se mezcla con primaryBtnStyle)
 */
export const StartActivityButton = forwardRef(function StartActivityButton(
  { onStart, label = "Iniciar actividad", className, style },
  ref
) {
  const [showReminder, setShowReminder] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Evita que el body scrollee mientras el recordatorio está abierto
  useEffect(() => {
    if (!showReminder) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [showReminder]);

  const handleStartClick = () => {
    const skip = localStorage.getItem(REMINDER_KEY) === "1";
    if (skip) {
      onStart?.();
      return;
    }
    setShowReminder(true);
  };

  const confirmReminder = () => {
    if (dontShowAgain) {
      try { localStorage.setItem(REMINDER_KEY, "1"); } catch {}
    }
    setShowReminder(false);
    onStart?.();
  };

  const isBrowser = typeof document !== "undefined";

  return (
    <>
      <button
        type="button"                // ← clave: evita submit en formularios
        ref={ref}
        onClick={handleStartClick}
        className={className}
        style={{ ...primaryBtnStyle, ...(style || {}) }}
      >
        <CheckCircle size={18} /> {label}
      </button>

      {showReminder && isBrowser && createPortal(
        <div
          role="alertdialog"
          aria-modal="true"
          onClick={() => setShowReminder(false)}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,.35)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 3000, padding: 16
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "white", width: "min(560px, 95vw)", borderRadius: 14,
              boxShadow: "0 12px 30px rgba(0,0,0,.2)", padding: 20
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>RECORDATORIO</div>
            <p style={{ margin: "0 0 12px 0", color: "#374151" }}>
              En esta tarea puedes conseguir <b>UTMcoins</b> y tienes <b>3</b> usos de comodines como
              <b> Pista</b> y <b>Reintentar</b>. Si gastas los comodines <b>no podrás ganar las monedas</b>.
            </p>

            <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#000000ff", marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              No mostrar de nuevo
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                onClick={() => setShowReminder(false)}
                style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReminder}
                style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#36a14fff", color: "white", cursor: "pointer" }}
              >
                Iniciar actividad
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
});

/**
 * Modal de tarea (detalles simplificados):
 * - Muestra título y descripción.
 * - Abajo a la derecha: botón "Iniciar actividad" (mismo estilo que el exterior).
 * - El recordatorio se maneja dentro del StartActivityButton.
 */
export default function TareasModal({ open, onClose, tarea, onStart }) {
  const startBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => startBtnRef.current?.focus(), 50);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open || !tarea) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tareas-modal-title"
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,.5)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 2000, padding: 20, backdropFilter: "blur(2px)"
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "white", borderRadius: 16, padding: 24, width: "100%",
          maxWidth: 720, maxHeight: "90vh", overflowY: "auto",
          boxShadow: "0 10px 30px rgba(0,0,0,.15)", animation: "modalIn .18s ease-out",
          display: "flex", flexDirection: "column", gap: 16
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <h3 id="tareas-modal-title" style={{ margin: 0, color: "#000000ff" }}>{tarea.nombre}</h3>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            style={{ background: "transparent", border: 0, cursor: "pointer", padding: 6, borderRadius: 8 }}
            onMouseOver={(e) => (e.currentTarget.style.background = "#f3f4f6")}
            onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Descripción */}
        {tarea.descripcion && (
          <div style={{ background: "#fafafa", border: "1px solid #eee", borderRadius: 12, padding: 16 }}>
            <h4 style={{ margin: "0 0 8px 0", fontSize: "0.98rem", color: "#374151" }}>Descripción</h4>
            <p style={{ color: "#666", margin: 0 }}>{tarea.descripcion}</p>
          </div>
        )}

        {/* Footer con botón iniciar (abajo a la derecha) */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <StartActivityButton
            ref={startBtnRef}
            onStart={onStart}
            label="Iniciar actividad"
          />
        </div>
      </div>

      <style>{`
        @keyframes modalIn { from { transform: translateY(8px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
      `}</style>
    </div>
  );
}
