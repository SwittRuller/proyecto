import React from "react";

function formatTime(t) {
  if (!t) return "";
  return new Date(`2000-01-01T${t}`).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
function formatDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("es-ES", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function ExamList({ exams = [], onViewStudents, onToggleStatus, onDelete }) {
  if (!exams.length) {
    return (
      <div
        style={{
          background: "white",
          borderRadius: 16,
          padding: 40,
          textAlign: "center",
          color: "#6c757d",
          boxShadow: "0 8px 32px rgba(0,0,0,.1)",
        }}
      >
        <div style={{ fontSize: "3rem", marginBottom: 16 }}>📅</div>
        <h3 style={{ margin: 0 }}>No se encontraron horarios de examen</h3>
        <p style={{ marginTop: 8 }}>No hay horarios disponibles</p>
      </div>
    );
  }

  return (
    <div
      style={{
        background: "white",
        borderRadius: 16,
        boxShadow: "0 8px 32px rgba(0,0,0,.1)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: 24,
          borderBottom: "1px solid #e9ecef",
          background: "linear-gradient(135deg, #f8f9fa, #e9ecef)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <h3 style={{ margin: 0, color: "#2c3e50", fontWeight: 700 }}>
          Horarios de Examen ({exams.length})
        </h3>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#f8f9fa" }}>
              <th style={{ padding: 16, textAlign: "left", fontWeight: 600, color: "#2c3e50" }}>Fecha y Hora</th>
              <th style={{ padding: 16, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Cupos</th>
              <th style={{ padding: 16, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Estudiantes</th>
              <th style={{ padding: 16, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Estado</th>
              <th style={{ padding: 16, textAlign: "center", fontWeight: 600, color: "#2c3e50" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {exams.map((exam) => (
              <tr
                key={exam.id}
                style={{ borderBottom: "1px solid #f1f3f4", transition: "all .2s" }}
                onMouseOver={(e) => (e.currentTarget.style.background = "#f8f9fa")}
                onMouseOut={(e) => (e.currentTarget.style.background = "white")}
              >
                <td style={{ padding: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: "50%",
                        background: "linear-gradient(135deg, #2196F3, #1976D2)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "white",
                        fontWeight: 700,
                        fontSize: 16,
                      }}
                    >
                      📅
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: "#2c3e50" }}>{formatDate(exam.fecha_examen)}</div>
                      <div style={{ fontSize: 14, color: "#6c757d" }}>
                        {formatTime(exam.hora_inicio)} - {formatTime(exam.hora_fin)}
                      </div>

                      {/* Curso debajo de fecha y hora */}
                      <div style={{ fontSize: 13, color: "#6c757d", marginTop: 4 }}>
                        Curso:{" "}
                        <span style={{ fontWeight: 600, color: "#1f2937" }}>
                          {exam.curso_nombre || "—"}
                        </span>
                        {exam.codigo_curso ? (
                          <span
                            style={{
                              marginLeft: 8,
                              fontSize: 12,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: "#eef2ff",
                              color: "#4338ca",
                              border: "1px solid #c7d2fe",
                              verticalAlign: "middle",
                            }}
                            title="Código del curso"
                          >
                            {exam.codigo_curso}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </td>

                <td style={{ padding: 16, textAlign: "center" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <div style={{ fontWeight: 600, color: "#2c3e50" }}>
                      {exam.cupos_ocupados || 0} / {exam.cupos_disponibles || 0}
                    </div>
                    <div style={{ width: 60, height: 6, background: "#e9ecef", borderRadius: 3, overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${((exam.cupos_ocupados || 0) / (exam.cupos_disponibles || 1)) * 100}%`,
                          height: "100%",
                          background:
                            (exam.cupos_ocupados || 0) >= (exam.cupos_disponibles || 0) ? "#f44336" : "#4CAF50",
                          transition: "all .3s",
                        }}
                      />
                    </div>
                  </div>
                </td>

                <td style={{ padding: 16, textAlign: "center" }}>
                  <button
                    onClick={() => onViewStudents(exam)}
                    style={{
                      background: "#e3f2fd",
                      color: "#1976d2",
                      border: "none",
                      padding: "6px 12px",
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      margin: "0 auto",
                    }}
                  >
                    👥 Ver ({exam.cupos_ocupados || 0})
                  </button>
                </td>

                <td style={{ padding: 16, textAlign: "center" }}>
                  <button
                    onClick={() => onToggleStatus(exam.id, exam.activo)}
                    style={{
                      background: exam.activo ? "#4CAF5020" : "#f4433620",
                      color: exam.activo ? "#4CAF50" : "#f44336",
                      border: "none",
                      padding: "4px 12px",
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                      textTransform: "capitalize",
                    }}
                  >
                    {exam.activo ? "Activo" : "Inactivo"}
                  </button>
                </td>

                <td style={{ padding: 16, textAlign: "center" }}>
                  <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                    <button
                      onClick={() => onDelete(exam.id)}
                      style={{
                        background: "none",
                        border: "1px solid #f44336",
                        color: "#f44336",
                        padding: "6px 12px",
                        borderRadius: 6,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                      onMouseOver={(e) => {
                        e.target.style.background = "#f4433620";
                      }}
                      onMouseOut={(e) => {
                        e.target.style.background = "none";
                      }}
                    >
                      🗑️ Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
