export default function AddScheduleModal({ formData, formErrors, submitting, onChange, onSubmit, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 32, maxWidth: 500, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        <h2 style={{ marginBottom: 24, color: "#2c3e50", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "1.5rem" }}>📅</span> Nuevo Horario de Examen
        </h2>

        <form onSubmit={onSubmit}>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Fecha del Examen *</label>
            <input type="date" value={formData.fecha_examen}
              onChange={(e) => onChange("fecha_examen", e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              style={{ width: "100%", padding: 12, border: formErrors.fecha_examen ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }} required />
            {formErrors.fecha_examen && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.fecha_examen}</div>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
            <div>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Hora de Inicio *</label>
              <input type="time" value={formData.hora_inicio}
                onChange={(e) => onChange("hora_inicio", e.target.value)}
                style={{ width: "100%", padding: 12, border: formErrors.hora_inicio ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }} required />
              {formErrors.hora_inicio && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.hora_inicio}</div>}
            </div>
            <div>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Hora de Fin *</label>
              <input type="time" value={formData.hora_fin}
                onChange={(e) => onChange("hora_fin", e.target.value)}
                style={{ width: "100%", padding: 12, border: formErrors.hora_fin ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }} required />
              {formErrors.hora_fin && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.hora_fin}</div>}
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Cupos Disponibles *</label>
            <input type="number" value={formData.cupos_disponibles}
              onChange={(e) => onChange("cupos_disponibles", parseInt(e.target.value))}
              min="1" max="100"
              style={{ width: "100%", padding: 12, border: formErrors.cupos_disponibles ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
              placeholder="20" required />
            {formErrors.cupos_disponibles && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.cupos_disponibles}</div>}
          </div>

          <div style={{ background: "#e3f2fd", border: "1px solid #2196f3", borderRadius: 8, padding: 16, marginBottom: 24 }}>
            <div style={{ color: "#1976d2", fontSize: 14, lineHeight: 1.4 }}>
              <strong>💡 Información:</strong>
              <ul style={{ margin: "8px 0 0 0", paddingLeft: 20 }}>
                <li>La fecha debe ser futura</li>
                <li>La hora de fin debe ser posterior a la de inicio</li>
                <li>Los cupos pueden modificarse posteriormente</li>
              </ul>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button type="button" onClick={onClose}
              style={{ padding: "12px 24px", border: "2px solid #e9ecef", borderRadius: 8, background: "white", color: "#6c757d", cursor: "pointer", fontSize: 16, fontWeight: 600 }}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              style={{ padding: "12px 24px", border: "none", borderRadius: 8, background: submitting ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", cursor: submitting ? "not-allowed" : "pointer", fontSize: 16, fontWeight: 600 }}>
              {submitting ? "Creando..." : "Crear Horario"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
