function formatTime(t){return new Date(`2000-01-01T${t}`).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});}
function formatDate(d){return new Date(d).toLocaleDateString('es-ES',{weekday:'long',year:'numeric',month:'long',day:'numeric'});}

export default function AddStudentModal({
  exam, availableStudents, selectedStudentId, setSelectedStudentId, loading, onClose, onAdd
}) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1001, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 32, maxWidth: 500, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        <h2 style={{ marginBottom: 24, color: "#2c3e50", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "1.5rem" }}>➕</span> Agregar Estudiante al Examen
        </h2>

        <div style={{ background: "#f8f9fa", padding: 16, borderRadius: 12, marginBottom: 24 }}>
          <div style={{ fontWeight: 600, color: "#2c3e50", marginBottom: 4 }}>{formatDate(exam.fecha_examen)}</div>
          <div style={{ fontSize: 14, color: "#6c757d" }}>{formatTime(exam.hora_inicio)} - {formatTime(exam.hora_fin)}</div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
            <div style={{ fontSize: "2rem", marginBottom: 16 }}>⏳</div>Cargando estudiantes disponibles...
          </div>
        ) : (
          <>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Seleccionar Estudiante *</label>
              <select value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}
                style={{ width: "100%", padding: 12, border: "2px solid #e9ecef", borderRadius: 8, fontSize: 16, boxSizing: "border-box", cursor: "pointer" }} required>
                <option value="">-- Seleccionar estudiante --</option>
                {availableStudents.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombres} {s.apellidos} - {s.email}</option>
                ))}
              </select>
            </div>

            {availableStudents.length === 0 && (
              <div style={{ background: "#fff3e0", border: "1px solid #ff9800", borderRadius: 8, padding: 12, marginBottom: 20, color: "#e65100", fontSize: 14 }}>
                <strong>⚠️ No hay estudiantes disponibles</strong>
                <p style={{ margin: "4px 0 0 0" }}>Todos los estudiantes elegibles ya están agendados o no cumplen requisitos.</p>
              </div>
            )}

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button onClick={onClose}
                style={{ padding: "12px 24px", border: "2px solid #e9ecef", borderRadius: 8, background: "white", color: "#6c757d", cursor: "pointer", fontSize: 16, fontWeight: 600 }}>
                Cancelar
              </button>
              <button onClick={onAdd} disabled={!selectedStudentId || loading}
                style={{ padding: "12px 24px", border: "none", borderRadius: 8, background: !selectedStudentId || loading ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", cursor: !selectedStudentId || loading ? "not-allowed" : "pointer", fontSize: 16, fontWeight: 600 }}>
                {loading ? "Agregando..." : "Agregar Estudiante"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
