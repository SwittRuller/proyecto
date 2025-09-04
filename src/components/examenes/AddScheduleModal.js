// src/components/AddScheduleModal.jsx
import { useEffect, useMemo } from "react";

export default function AddScheduleModal({
  formData,
  formErrors,
  submitting,
  onChange,
  onSubmit,
  onClose,
  course // puede ser { id, nombre, codigo_curso } o { courses: [...] }
}) {
  // Normaliza listado de cursos: soporta course.courses (array), course (objeto único), o nada
  const courses = useMemo(() => {
    if (Array.isArray(course?.courses)) return course.courses;
    if (Array.isArray(course)) return course;
    return [];
  }, [course]);

  // Log útil (no lo pongas dentro de JSX)
  useEffect(() => {
    if (courses.length) console.log("courses:", courses);
    else if (course) console.log("course:", course);
  }, [courses, course]);

  // Asegura curso_id inicial:
  useEffect(() => {
    if (courses.length > 0) {
      // Si hay lista, preselecciona el primero si no hay curso_id
      const firstId = courses[0]?.id;
      if (firstId && !formData.curso_id) onChange("curso_id", firstId);
    } else if (course?.id && formData.curso_id !== course.id) {
      // Si es curso único
      onChange("curso_id", course.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses.length, course?.id]);

  // Para mostrar datos del curso seleccionado
  const selectedCourse = useMemo(() => {
    if (!formData.curso_id) return null;
    return courses.find((c) => Number(c.id) === Number(formData.curso_id)) || null;
  }, [courses, formData.curso_id]);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 32, maxWidth: 500, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
        <h2 style={{ marginBottom: 24, color: "#2c3e50", display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "1.5rem" }}>📅</span> Nuevo Horario de Examen
        </h2>

        <form onSubmit={onSubmit}>
          {/* 1) Si hay LISTA de cursos -> SELECT */}
          {courses.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Curso *</label>
              <select
                value={formData.curso_id ?? ""}
                onChange={(e) => onChange("curso_id", e.target.value ? parseInt(e.target.value) : null)}
                style={{ width: "100%", padding: 12, border: formErrors.curso_id ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
                required
              >
                {courses.map((c) => {
                  const code = c.codigo ?? c.codigo_curso ?? c.codigoCurso ?? "";
                  return (
                    <option key={c.id} value={c.id}>
                      {c.nombre} {code ? `(${code})` : ""}
                    </option>
                  );
                })}
              </select>
              {formErrors.curso_id && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.curso_id}</div>}

              {/* Info del curso seleccionado */}
              {selectedCourse && (
                <div style={{ marginTop: 8, fontSize: 14, color: "#374151" }}>
                  <div><strong>Seleccionado:</strong> {selectedCourse.nombre}</div>
                  <div style={{ color: "#6b7280" }}>
                    {selectedCourse.codigo ?? selectedCourse.codigo_curso ?? selectedCourse.codigoCurso ?? ""}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2) Si NO hay lista pero sí un curso único -> Solo lectura + hidden */}
          {courses.length === 0 && course?.id && (
            <>
              <input type="hidden" name="curso_id" value={formData.curso_id ?? course.id} />
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Curso</label>
                <div style={{ width: "100%", padding: 12, border: "2px solid #e9ecef", borderRadius: 8, fontSize: 16, background: "#f9fafb", color: "#374151" }}>
                  {course.nombre}{" "}
                  <span style={{ color: "#6b7280" }}>
                    ({course.codigo ?? course.codigo_curso ?? course.codigoCurso ?? ""})
                  </span>
                </div>
              </div>
            </>
          )}

          {/* 3) Si no hay ni lista ni curso -> input manual */}
          {!courses.length && !course?.id && (
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>ID de Curso *</label>
              <input
                type="number"
                value={formData.curso_id ?? ""}
                onChange={(e) => onChange("curso_id", e.target.value ? parseInt(e.target.value) : null)}
                min="1"
                style={{ width: "100%", padding: 12, border: formErrors.curso_id ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
                required
              />
              {formErrors.curso_id && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.curso_id}</div>}
            </div>
          )}

          {/* NUEVO: Tipo de Examen (Virtual/Presencial) */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Modalidad del Examen *</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label style={{ display: "flex", alignItems: "center", padding: 12, border: formData.is_virtual === false ? "2px solid #4CAF50" : "2px solid #e9ecef", borderRadius: 8, cursor: "pointer", transition: "all 0.2s", background: formData.is_virtual === false ? "#f1f8e9" : "white" }}>
                <input
                  type="radio"
                  name="modalidad"
                  checked={formData.is_virtual === false}
                  onChange={() => onChange("is_virtual", false)}
                  style={{ marginRight: 8 }}
                />
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
                  🏫 <span>Presencial</span>
                </span>
              </label>

              <label style={{ display: "flex", alignItems: "center", padding: 12, border: formData.is_virtual === true ? "2px solid #2196F3" : "2px solid #e9ecef", borderRadius: 8, cursor: "pointer", transition: "all 0.2s", background: formData.is_virtual === true ? "#e3f2fd" : "white" }}>
                <input
                  type="radio"
                  name="modalidad"
                  checked={formData.is_virtual === true}
                  onChange={() => onChange("is_virtual", true)}
                  style={{ marginRight: 8 }}
                />
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
                  💻 <span>Virtual</span>
                </span>
              </label>
            </div>
            {formErrors.is_virtual && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.is_virtual}</div>}
          </div>


          {/* Resto del formulario */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Fecha del Examen *</label>
            <input
              type="date"
              value={formData.fecha_examen}
              onChange={(e) => onChange("fecha_examen", e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              style={{ width: "100%", padding: 12, border: formErrors.fecha_examen ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
              required
            />
            {formErrors.fecha_examen && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.fecha_examen}</div>}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
            <div>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Hora de Inicio *</label>
              <input
                type="time"
                value={formData.hora_inicio}
                onChange={(e) => onChange("hora_inicio", e.target.value)}
                style={{ width: "100%", padding: 12, border: formErrors.hora_inicio ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
                required
              />
              {formErrors.hora_inicio && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.hora_inicio}</div>}
            </div>
            <div>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Hora de Fin *</label>
              <input
                type="time"
                value={formData.hora_fin}
                onChange={(e) => onChange("hora_fin", e.target.value)}
                style={{ width: "100%", padding: 12, border: formErrors.hora_fin ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
                required
              />
              {formErrors.hora_fin && <div style={{ color: "#f44336", fontSize: 14, marginTop: 4 }}>{formErrors.hora_fin}</div>}
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Cupos Disponibles *</label>
            <input
              type="number"
              value={formData.cupos_disponibles}
              onChange={(e) => onChange("cupos_disponibles", parseInt(e.target.value))}
              min="1"
              max="100"
              style={{ width: "100%", padding: 12, border: formErrors.cupos_disponibles ? "2px solid #f44336" : "2px solid #e9ecef", borderRadius: 8, fontSize: 16 }}
              placeholder="20"
              required
            />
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
            <button
              type="button"
              onClick={onClose}
              style={{ padding: "12px 24px", border: "2px solid #e9ecef", borderRadius: 8, background: "white", color: "#6c757d", cursor: "pointer", fontSize: 16, fontWeight: 600 }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{ padding: "12px 24px", border: "none", borderRadius: 8, background: submitting ? "#ccc" : "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", cursor: submitting ? "not-allowed" : "pointer", fontSize: 16, fontWeight: 600 }}
            >
              {submitting ? "Creando..." : "Crear Horario"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
