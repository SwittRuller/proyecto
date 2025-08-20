import React from "react";


function formatTime(t) { return new Date(`2000-01-01T${t}`).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); }
function formatDate(d) { return new Date(d).toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); }
const color = (e) => ({ agendado: "#2196F3", confirmado: "#4CAF50", cancelado: "#f44336", completado: "#9C27B0" }[e] || "#6c757d");

// helpers para búsqueda
const normalize = (s = "") => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const matches = (student, q) => {
  if (!q) return true;
  const n = normalize(q);
  return (
    normalize(`${student.nombres || ""} ${student.apellidos || ""}`).includes(n) ||
    normalize(student.email || "").includes(n)
  );
};

export default function StudentsModal({
  exam, students, loading, onClose, onShowAddStudent, onUpdateStatus, onRemove, onToggleEnable
}) {
  const [searchStudent, setSearchStudent] = React.useState("");

  const filtered = React.useMemo(() => {
    return (students || []).filter(s => matches(s, searchStudent));
  }, [students, searchStudent]);

  const clearSearch = () => setSearchStudent("");

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 32, maxWidth: 900, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        {/* Título */}
        <h2 style={{ marginBottom: 16, color: "#2c3e50", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "1.5rem" }}>👥</span>
          Estudiantes Agendados — {formatDate(exam.fecha_examen)}
        </h2>

        {/* Cabecera con info y acciones */}
        <div style={{ background: "#f8f9fa", padding: 16, borderRadius: 12, marginBottom: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatTime(exam.hora_inicio)} - {formatTime(exam.hora_fin)}</div>
            <div style={{ fontSize: 14, color: "#6c757d" }}>Cupos: {exam.cupos_ocupados || 0} / {exam.cupos_disponibles || 0}</div>
          </div>

          {/* Buscador de estudiantes */}
          <div style={{ flex: 1, minWidth: 260, maxWidth: 420, position: "relative", marginLeft: "auto" }}>
            <input
              type="text"
              placeholder="🔎 Buscar por nombre o correo..."
              value={searchStudent}
              onChange={(e) => setSearchStudent(e.target.value)}
              disabled={loading || !students?.length}
              style={{
                width: "94%",
                padding: "10px 14px",
                paddingRight: searchStudent ? 36 : 14,
                border: "2px solid #e9ecef",
                borderRadius: 10,
                fontSize: 14,
                outline: "none",
                background: loading ? "#f3f4f6" : "white"
              }}
              onFocus={(e) => e.target.style.borderColor = "#4CAF50"}
              onBlur={(e) => e.target.style.borderColor = "#e9ecef"}
            />
            {searchStudent && (
              <button
                onClick={clearSearch}
                title="Limpiar búsqueda"
                style={{
                  position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer", color: "#6b7280", fontSize: 16
                }}
              >✕</button>
            )}
            {/* contador */}
            <div style={{ position: "absolute", right: searchStudent ? 30 : 6, top: "50%", transform: "translateY(-50%)", fontSize: 11, color: "#9ca3af" }}>
              {filtered.length}/{students?.length || 0}
            </div>
          </div>

          <button
            onClick={onShowAddStudent}
            disabled={loading || (exam.cupos_ocupados >= exam.cupos_disponibles)}
            style={{
              background: loading || (exam.cupos_ocupados >= exam.cupos_disponibles) ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)",
              color: "#fff", border: "none", padding: "10px 16px", borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer", whiteSpace: "nowrap"
            }}>
            + Agregar Estudiante
          </button>
        </div>

        {/* Tabla / estados */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
            <div style={{ fontSize: "2rem", marginBottom: 16 }}>⏳</div>Cargando estudiantes...
          </div>
        ) : (!students?.length) ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16 }}>👥</div>
            <h3>No hay estudiantes agendados</h3>
            <p>Este horario aún no tiene estudiantes</p>
          </div>
        ) : (!filtered.length) ? (
          <div style={{ textAlign: "center", padding: 40, color: "#6c757d" }}>
            <div style={{ fontSize: "2rem", marginBottom: 8 }}>🔍</div>
            <div>No hay coincidencias para “{searchStudent}”.</div>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f8f9fa" }}>
                  <th style={{ padding: 12, textAlign: "left", fontWeight: 600, color: "#2c3e50" }}>Estudiante</th>
                  {/* <th style={{ padding: 12, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Estado</th> */}
                  <th style={{ padding: 12, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Fecha Agendamiento</th>
                  <th style={{ padding: 12, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Habilitar</th>
                  <th style={{ padding: 12, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #f1f3f4" }}>
                    <td style={{ padding: 12 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#2196F3,#1976D2)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 700, fontSize: 14 }}>
                          {(s.nombres?.[0] || s.email?.[0] || "?").toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: "#2c3e50" }}>{s.nombres} {s.apellidos}</div>
                          <div style={{ fontSize: 12, color: "#6c757d" }}>{s.email}</div>
                        </div>
                      </div>
                    </td>

                    {/* <td style={{ padding: 12, textAlign: "center" }}>
                      <select
                        value={s.estado || "agendado"}
                        onChange={(e) => onUpdateStatus(s.id, e.target.value)}
                        disabled={loading}
                        style={{ background: `${color(s.estado || 'agendado')}20`, color: color(s.estado || 'agendado'), border: "none", padding: "4px 8px", borderRadius: 12, fontSize: 12, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }}>
                        <option value="agendado">Agendado</option>
                        <option value="confirmado">Confirmado</option>
                        <option value="cancelado">Cancelado</option>
                        <option value="completado">Completado</option>
                      </select>
                    </td> */}

                    <td style={{ padding: 12, textAlign: "center", color: "#6c757d", fontSize: 14 }}>
                      {s.fecha_agendamiento ? new Date(s.fecha_agendamiento).toLocaleDateString() : "—"}
                    </td>
                    <td style={{ padding: 12, textAlign: "center" }}>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: loading ? "not-allowed" : "pointer" }}>
                        <input
                          type="checkbox"
                          checked={!!s.habilitado}
                          onChange={(e) => onToggleEnable?.(s.id, e.target.checked)}
                          disabled={loading}
                          style={{ width: 16, height: 16, cursor: loading ? "not-allowed" : "pointer" }}
                          title={s.habilitado ? "Deshabilitar" : "Habilitar"}
                        />
                        {console.log(s)}
                        <span style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: 999,
                          border: "1px solid",
                          borderColor: s.habilitado ? "#10b981" : "#d1d5db",
                          color: s.habilitado ? "#065f46" : "#6b7280",
                          background: s.habilitado ? "#d1fae5" : "#f9fafb"
                        }}>
                          {s.habilitado ? "Habilitado" : "No habilitado"}
                        </span>
                      </label>
                      {s.fecha_habilitacion && (
                        <div style={{ marginTop: 4, fontSize: 11, color: "#9ca3af" }}>
                          {new Date(s.fecha_habilitacion).toLocaleString()}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: 12, textAlign: "center" }}>
                      <button
                        onClick={() => onRemove(s.id)}
                        disabled={loading}
                        style={{ background: "none", border: "1px solid #f44336", color: "#f44336", padding: "4px 8px", borderRadius: 4, cursor: loading ? "not-allowed" : "pointer", fontSize: 11 }}
                        onMouseOver={(e) => { if (!loading) e.target.style.background = "#f4433620"; }}
                        onMouseOut={(e) => { e.target.style.background = "none"; }}
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 24 }}>
          <button onClick={onClose}
            style={{ padding: "12px 24px", border: "2px solid #e9ecef", borderRadius: 8, background: "white", color: "#6c757d", cursor: "pointer", fontSize: 16, fontWeight: 600 }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
