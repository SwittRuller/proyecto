// src/components/tareas/tareasModal.js
import React, { useEffect, useRef } from "react";
import { X, Package, Check } from "lucide-react";

/**
 * Modal para TAREA:
 * - Muestra actividades (pregunta/juego) con estado de completado por actividad.
 *
 * Props:
 * - open: boolean
 * - onClose: () => void
 * - tarea: { id, nombre, descripcion }
 * - actividades: Array<{ id, nombre, descripcion, tipo, _label?: string, _completed?: boolean }>
 * - onStart: () => void
 */
export default function TareasModal({ open, onClose, tarea, actividades = [], onStart }) {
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
        zIndex: 1000, padding: 20, backdropFilter: "blur(2px)"
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "white", borderRadius: 16, padding: 24, width: "100%",
          maxWidth: 720, maxHeight: "90vh", overflowY: "auto",
          boxShadow: "0 10px 30px rgba(0,0,0,.15)", animation: "modalIn .18s ease-out"
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <h3 id="tareas-modal-title" style={{ margin: 0, color: "#2c3e50" }}>{tarea.nombre}</h3>
          <button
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
        {tarea.descripcion && <p style={{ color: "#666", marginTop: 8 }}>{tarea.descripcion}</p>}

        {/* Lista de actividades */}
        <div style={{ background: "#fafafa", border: "1px solid #eee", borderRadius: 12, padding: 16, marginTop: 12 }}>
          <h4 style={{ margin: "0 0 12px 0", fontSize: "0.98rem", color: "#374151" }}>Actividades incluidas</h4>

          {actividades.length > 0 ? (
            <ul className="activities-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {actividades.map((act, i) => {
                const label =
                  act._label ??
                  (act.tipo === "juego" ? "Juego" :
                    act.tipo === "pregunta" ? "Pregunta" :
                      "Pregunta");

                const completed = !!act._completed;

                return (
                  <li
                    key={act.id}
                    className="activity-card"
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: 14,
                      background: "#fff",
                      border: "1px solid #eee",
                      borderRadius: 10,
                      boxShadow: "0 1px 4px rgba(0,0,0,.04)",
                      minHeight: 90
                    }}
                  >
                    {/* Izquierda: índice + label + descripción */}
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                      <div
                        style={{
                          width: 32, height: 32, borderRadius: 9999, background: "#efefef",
                          display: "grid", placeItems: "center", fontWeight: 700
                        }}
                      >
                        {i + 1}
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, color: "#1f2937" }}>{label}</div>
                        {act.descripcion && (
                          <div style={{ color: "#6b7280", fontSize: ".92rem", lineHeight: 1.3 }}>{act.descripcion}</div>
                        )}
                      </div>
                    </div>

                    {/* (Opcional) estado de completado — descomentarlo si lo necesitas
            <div
              title={completed ? "Completada" : "Pendiente"}
              aria-label={completed ? "Completada" : "Pendiente"}
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <div
                style={{
                  width: 20, height: 20, borderRadius: 9999,
                  border: `2px solid ${completed ? "#4CAF50" : "#cbd5e1"}`,
                  background: completed ? "#4CAF50" : "transparent",
                  display: "grid", placeItems: "center"
                }}
              >
                {completed && <Check size={12} color="#fff" />}
              </div>
              <span style={{ fontSize: 12, color: completed ? "#16a34a" : "#64748b", fontWeight: 600 }}>
                {completed ? "Completada" : "Pendiente"}
              </span>
            </div> */}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#6b7280" }}>
              <Package className="w-5 h-5" />
              <span>Esta tarea aún no tiene actividades.</span>
            </div>
          )}
        </div>


        {/* Acciones */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 16 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "10px 18px", border: "2px solid #e9ecef", borderRadius: 10,
              background: "white", color: "#6c757d", cursor: "pointer", fontSize: 15, fontWeight: 600
            }}
          >
            Cancelar
          </button>

          <button
            ref={startBtnRef}
            type="button"
            onClick={onStart}
            disabled={actividades.length === 0}
            title={actividades.length === 0 ? "Aún no hay actividades" : "Comenzar la tarea"}
            style={{
              padding: "10px 18px", border: "none", borderRadius: 10,
              background: actividades.length === 0 ? "#a5b4fc" : "linear-gradient(135deg, #2563eb, #1e40af)",
              color: "white", cursor: actividades.length === 0 ? "not-allowed" : "pointer",
              fontSize: 15, fontWeight: 700
            }}
          >
            ¿Empezamos?
          </button>
        </div>
      </div>

      <style>{`
  @keyframes modalIn { from { transform: translateY(8px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }

  /* Grid: 2 columnas por defecto, 1 columna en pantallas pequeñas */
  .activities-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  /* En móviles (<= 640px), cae a una sola columna */
  @media (max-width: 640px) {
    .activities-grid {
      grid-template-columns: 1fr;
    }
  }

  /* Opcional: efecto hover sutil en tarjetas */
  .activity-card:hover {
    box-shadow: 0 6px 18px rgba(0,0,0,.08);
    transform: translateY(-1px);
    transition: box-shadow .18s ease, transform .18s ease;
  }
`}</style>

    </div>
  );
}
