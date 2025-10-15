"use client"

import { useState, useEffect, useCallback } from "react"
import { useFuncion } from "../context/FuncionContext"
import LoadingSpinner from "../components/LoadingSpinner"
import { useAuth } from "../context/AuthContext"
import { useNavigate, Link } from "react-router-dom"

// === Elegibilidad/Completado para examen desde el listado ===
const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0))

const computeEligibility = (course, getCourseProgress) => {
  const isExamOnly = String(course?.tipo || "").toLowerCase() === "examen_solo"
  const m = Number(course?.minExamPercentage)
  const min = Number.isFinite(m) ? Math.max(0, Math.min(100, m)) : 100

  const progress = clamp(getCourseProgress?.(course.id) ?? course.finalGrade ?? course.progress ?? 0)

  const completed =
    isExamOnly ||
    course?.enrollmentStatus === "completado" ||
    (course?.finalGrade != null ? Number(course.finalGrade) >= min : progress >= min)

  return { isExamOnly, min, progress, completed }
}

const fmtTime = (t) => {
  if (!t) return ""
  try {
    return new Date(`2000-01-01T${String(t).slice(0, 5)}`).toLocaleTimeString("es-EC", {
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return String(t).slice(0, 5)
  }
}
const fmtDate = (d) => {
  if (!d) return ""
  try {
    return new Date(d).toLocaleDateString("es-EC", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
  } catch {
    return String(d)
  }
}

/** Bloque compacto que resuelve estado de examen por curso (estudiante) */
function ExamQuickAction({ course, examApi }) {
  const { fetchMyExamBookings, getCourseProgress, progressLoading } = examApi
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loadingBook, setLoadingBook] = useState(true)
  const [book, setBook] = useState(null)
  const [err, setErr] = useState("")

  const isExamOnly = String(course?.tipo || "").toLowerCase() === "examen_solo"
  const minRaw = Number(course?.minExamPercentage)
  const min = Number.isFinite(minRaw) ? minRaw : 100

  const localProgress = Number(getCourseProgress?.(course.id) || 0)

  const completed =
    isExamOnly ||
    course?.enrollmentStatus === "completado" ||
    (course?.finalGrade != null ? Number(course.finalGrade) >= min : localProgress >= min)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoadingBook(true)
        setErr("")
        const mine = await fetchMyExamBookings?.({
          curso_id: Number(course.id),
          upcoming: true,
          user_id: user?.id,
        })
        const items = Array.isArray(mine?.bookings) ? mine.bookings : mine?.items || []
        if (!alive) return
        setBook(items?.[0] || null)
      } catch (e) {
        if (!alive) return
        setErr(e?.message || "No se pudo verificar tu agendamiento.")
      } finally {
        if (alive) setLoadingBook(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [course?.id, user?.id, fetchMyExamBookings])

  const loadingAll = progressLoading || loadingBook

  if (loadingAll) {
    return (
      <div style={{ marginTop: 10, border: "1px dashed #e5e7eb", borderRadius: 12, padding: 10, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
            <span role="img" aria-label="exam">
              📝
            </span>
            <span>Examen</span>
          </div>
          <div
            style={{
              width: 140,
              height: 12,
              borderRadius: 6,
              background: "linear-gradient(90deg,#f3f4f6 25%,#f9fafb 50%,#f3f4f6 75%)",
              backgroundSize: "400% 100%",
              animation: "exam-skel 1.2s infinite",
            }}
          />
        </div>
        <style>{`@keyframes exam-skel{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
      </div>
    )
  }

  if (!book && !completed) return null

  return (
    <div style={{ marginTop: 10, border: "1px dashed #e5e7eb", borderRadius: 12, padding: 10, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
          <span role="img" aria-label="exam">
            📝
          </span>
          <span>Examen</span>
          {isExamOnly && (
            <span
              style={{
                marginLeft: 6,
                padding: "2px 8px",
                borderRadius: 999,
                background: "#eef2ff",
                color: "#3730a3",
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              Examen único
            </span>
          )}
        </div>

        {err ? (
          <span style={{ color: "#b91c1c", fontWeight: 600 }}>Error: {err}</span>
        ) : book ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="pill-ok">Agendado</span>
            <button
              className="enroll-btn student-btn"
              onClick={(e) => {
                e.stopPropagation()
                navigate(`/curso/${course.code}/examen`)
              }}
            >
              Ir al examen
            </button>
          </div>
        ) : (
          <button
            className="enroll-btn student-btn"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/curso/${course.code}/examen`)
            }}
            title="Agendar examen"
          >
            Agendar examen
          </button>
        )}
      </div>

      {book && (
        <div style={{ marginTop: 6, textAlign: "right", fontSize: 12, color: "#9ca3af", lineHeight: 1.2 }}>
          <span>
            📅 {fmtDate(book.fecha_examen)} · ⏰ {fmtTime(book.hora_inicio)}–{fmtTime(book.hora_fin)}
          </span>
          {book?.is_virtual != null && <span> · {book.is_virtual ? "Virtual" : "Presencial"}</span>}
        </div>
      )}
    </div>
  )
}

// === Helpers para progreso circular ===
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v)
  return Number.isFinite(n) ? n : d
}
const getProgressColor = (pRaw) => {
  const p = toNumber(pRaw, 0)
  return p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6"
}
const Ring = ({ size = 76, stroke = 8, value = 0, track = "#e9ecef", color }) => {
  const val = toNumber(value, 0)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="ring" role="img" aria-label={`Progreso ${val}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - val / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset .45s ease" }}
      />
    </svg>
  )
}

const CourseList = () => {
  const {
    fetchCourses,
    fetchStudentCourses,
    fetchTeacherCourses,
    fetchMyExamBookings,
    getCourseProgress,
    progressLoading,
  } = useFuncion()

  const { currentRole } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [allCourses, setAllCourses] = useState([])
  const coursesPerPage = 20

  const isAdmin = currentRole === "administrador"
  const isTeacher = currentRole === "docente"
  const isStudent = currentRole === "estudiante"

  const getCourses = useCallback(
    async (page = 1) => {
      try {
        setLoading(true)
        setError(null)

        let data = []

        if (isAdmin) {
          const res = await fetchCourses({ page, limit: coursesPerPage, showAll: false })
          data = res.courses
        } else if (isTeacher) {
          data = await fetchTeacherCourses({ page, limit: coursesPerPage })
        } else if (isStudent) {
          data = await fetchStudentCourses({ page, limit: coursesPerPage })
        } else {
          data = await fetchStudentCourses({ page, limit: coursesPerPage })
        }

        const transformedCourses = data.map((course) => {
          const courseData = course.curso || course
          const baseData = {
            id: courseData.id,
            title: courseData.nombre,
            description: courseData.descripcion,
            code: courseData.codigo_curso,
            minExamPercentage: Number.parseFloat(
              courseData.porcentaje_minimo_examen ?? courseData.porcentaje_minimo_aprobacion ?? 100,
            ),
            active: courseData.activo,
            createdById: courseData.creado_por_id,
            createdByName: courseData.creado_por_nombre,
            createdAt: courseData.fecha_creacion,
            updatedAt: courseData.fecha_actualizacion,
            category: "Curso",
            image: `https://i.postimg.cc/FKxNvvRd/cursos-online-gratuitos-seguridad-inform-tica.jpg`,
            featured: courseData.id % 5 === 0,
            tipo: courseData.tipo,
            totalStudents: Number(courseData.total_estudiantes ?? 0),
            totalTeachers: Number(courseData.total_docentes ?? 0),
          }

          if (isAdmin) {
            return baseData
          } else if (isTeacher) {
            return {
              ...baseData,
              assignmentType: course.tipo_asignacion || "titular",
              assignmentDate: course.fecha_asignacion,
              isActive: course.activo !== undefined ? course.activo : true,
              averageGrade: null,
            }
          } else if (isStudent) {
            return {
              ...baseData,
              enrollmentStatus: course.estado || "inscrito",
              finalGrade: course.nota_final ? Number.parseFloat(course.nota_final) : null,
              enrollmentDate: course.fecha_inscripcion ? new Date(course.fecha_inscripcion) : null,
              statusDate: course.fecha_estado ? new Date(course.fecha_estado) : null,
              progress: course.nota_final
                ? Math.min(100, Number.parseFloat(course.nota_final))
                : (course.progreso ?? Math.floor(Math.random() * 100)),
            }
          }
          return baseData
        })

        setAllCourses(transformedCourses)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    },
    [isAdmin, isTeacher, isStudent, coursesPerPage, fetchCourses, fetchTeacherCourses, fetchStudentCourses],
  )

  useEffect(() => {
    getCourses(currentPage)
  }, [currentRole, currentPage, getCourses])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearchTerm(searchTerm), 300)
    return () => clearTimeout(t)
  }, [searchTerm])

  useEffect(() => {
    if (debouncedSearchTerm !== searchTerm) setCurrentPage(1)
  }, [debouncedSearchTerm, searchTerm])

  const filteredCourses = allCourses.filter((course) => {
    if (!debouncedSearchTerm.trim()) return true
    const s = debouncedSearchTerm.toLowerCase().trim()
    return (
      course.title.toLowerCase().includes(s) ||
      course.code.toLowerCase().includes(s) ||
      (course.description && course.description.toLowerCase().includes(s))
    )
  })

  const startIndex = (currentPage - 1) * coursesPerPage
  const endIndex = startIndex + coursesPerPage
  const paginatedCourses = filteredCourses.slice(startIndex, endIndex)
  const totalPages = Math.ceil(filteredCourses.length / coursesPerPage)

  const handleRetry = () => getCourses(currentPage)

  const getNoResultsMessage = () => {
    if (currentRole === "estudiante")
      return "No tienes cursos asignados en este momento. Contacta al administrador para más información."
    if (currentRole === "docente") return "No tienes cursos asignados como docente."
    if (currentRole === "administrador") return "No hay cursos disponibles en este momento."
    return "No se encontraron cursos."
  }

  if (loading) return <LoadingSpinner message="Cargando cursos..." />

  if (error) {
    return (
      <div className="courses-container">
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <h3>Error al cargar los cursos</h3>
          <p>{error}</p>
          <button onClick={handleRetry} className="retry-btn">
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <style>{`
        .courses-container {
          padding: clamp(16px, 2vw, 28px);
          max-width: 96%;
          margin: 0 auto;
          color: #1f2937;
        }

        .header-combo {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
          margin-bottom: 24px;
          padding-bottom: 20px;
          border-bottom: 2px solid #e5e7eb;
        }

        .hc-left {
          flex: 1;
          min-width: 0;
        }

        .page-title {
          font-size: clamp(24px, 3vw, 32px);
          font-weight: 700;
          color: #0f5fb8;
          margin: 0 0 8px 0;
          letter-spacing: 0.2px;
        }

        .page-subtitle {
          font-size: clamp(14px, 1.5vw, 16px);
          color: #6b7280;
          margin: 0;
          line-height: 1.5;
        }

        .hc-right {
          flex-shrink: 0;
        }

        .search-wrapper {
          position: relative;
          min-width: 300px;
        }

        .search-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 18px;
          pointer-events: none;
          z-index: 1;
        }

        .search-input {
          width: 100%;
          padding: 12px 16px 12px 44px;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          font-size: 15px;
          transition: all 0.2s ease;
          background: #fff;
        }

        .search-input:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .stats-bar {
          display: flex;
          gap: 24px;
          padding: 20px 24px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 16px;
          margin-bottom: 24px;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.1);
        }

        .stat-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .stat-number {
          font-size: clamp(24px, 3vw, 32px);
          font-weight: 800;
          color: white;
          line-height: 1;
        }

        .stat-label {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.95);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          font-weight: 600;
        }

        .courses-list {
          display: flex;
          flex-direction: column;
          gap: 20px;
          margin-bottom: 24px;
        }

        .course-card {
          display: flex;
          gap: 20px;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 20px;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }

        .course-card:hover {
          box-shadow: 0 12px 38px rgba(0, 0, 0, 0.08);
          transform: translateY(-2px);
          border-color: #cbd5e1;
        }

        .course-card.clickable {
          cursor: pointer;
        }

        .course-card.clickable:active {
          transform: translateY(0);
        }

        .course-card.featured {
          border-color: #fbbf24;
          box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.15);
        }

        .course-card.inactive {
          opacity: 0.65;
          background: #f9fafb;
        }

        .featured-badge,
        .inactive-badge {
          position: absolute;
          top: 16px;
          right: 16px;
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
          z-index: 2;
          letter-spacing: 0.3px;
        }

        .featured-badge {
          background: #fef3c7;
          color: #92400e;
          border: 1px solid #fbbf24;
        }

        .inactive-badge {
          background: #fee2e2;
          color: #991b1b;
          border: 1px solid #fca5a5;
        }

        .cr-media {
          flex-shrink: 0;
          width: 220px;
        }

        .course-image {
          position: relative;
          width: 100%;
          height: 160px;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .course-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.3s ease;
        }

        .course-card:hover .course-image img {
          transform: scale(1.05);
        }

        .course-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(to bottom, transparent 50%, rgba(0, 0, 0, 0.3));
        }

        .cr-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
        }

        .course-meta {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .course-title {
          font-size: clamp(18px, 2vw, 22px);
          font-weight: 700;
          color: #1f2937;
          margin: 0;
          line-height: 1.3;
        }

        .course-code {
          font-size: 13px;
          color: #6b7280;
          font-weight: 600;
          background: #f3f4f6;
          padding: 4px 10px;
          border-radius: 6px;
          border: 1px solid #e5e7eb;
        }

        .course-description {
          color: #4b5563;
          line-height: 1.6;
          margin: 0;
          font-size: 14px;
        }

        .course-details {
          display: flex;
          gap: 24px;
          flex-wrap: wrap;
        }

        .detail-item {
          display: flex;
          gap: 6px;
          align-items: center;
        }

        .detail-label {
          font-size: 13px;
          color: #6b7280;
        }

        .detail-value {
          font-size: 13px;
          font-weight: 700;
          color: #1f2937;
        }

        .status-blue { color: #3b82f6; }
        .status-green { color: #10b981; }
        .status-success { color: #059669; }
        .status-red { color: #ef4444; }
        .status-orange { color: #f59e0b; }
        .status-gray { color: #6b7280; }

        .course-stats {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
        }

        .stat {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: #4b5563;
          font-weight: 500;
        }

        .stat .icon {
          font-size: 16px;
        }

        .student-info {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .enrollment-details {
          display: flex;
          gap: 24px;
          flex-wrap: wrap;
        }

        .enroll-status-inline {
          margin-top: 6px;
        }

        .status-badge {
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 700;
          display: inline-block;
        }

        .status-badge.blue { background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd; }
        .status-badge.green { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
        .status-badge.success { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
        .status-badge.red { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
        .status-badge.orange { background: #fed7aa; color: #92400e; border: 1px solid #fdba74; }
        .status-badge.gray { background: #f3f4f6; color: #4b5563; border: 1px solid #d1d5db; }

        .student-progress {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .progress-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .progress-label {
          font-size: 13px;
          color: #6b7280;
          font-weight: 600;
        }

        .progress-percentage {
          font-size: 13px;
          font-weight: 700;
          color: #1f2937;
        }

        .progress-bar {
          height: 10px;
          background: #e5e7eb;
          border-radius: 999px;
          overflow: hidden;
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
        }

        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #3b82f6, #8b5cf6);
          border-radius: 999px;
          transition: width 0.4s ease;
        }

        .final-grade {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .grade-label {
          font-size: 13px;
          color: #6b7280;
          font-weight: 600;
        }

        .grade-value {
          font-size: 20px;
          font-weight: 800;
        }

        .grade-value.passed { color: #10b981; }
        .grade-value.failed { color: #ef4444; }

        .cr-aside {
          flex-shrink: 0;
          width: 200px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          align-items: center;
        }

        .course-status {
          width: 100%;
        }

        .status-indicator {
          display: block;
          padding: 10px 16px;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          width: 100%;
          text-align: center;
        }

        .status-indicator.active {
          background: #d1fae5;
          color: #065f46;
          border: 1px solid #6ee7b7;
        }

        .status-indicator.inactive {
          background: #fee2e2;
          color: #991b1b;
          border: 1px solid #fca5a5;
        }

        .course-actions {
          display: flex;
          flex-direction: column;
          gap: 8px;
          width: 100%;
        }

        .enroll-btn {
          padding: 12px 20px;
          border: none;
          border-radius: 10px;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
          width: 100%;
          text-align: center;
        }

        .enroll-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .admin-btn {
          background: #3b82f6;
          color: white;
        }

        .admin-btn:hover:not(:disabled) {
          background: #2563eb;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
        }

        .teacher-btn {
          background: #8b5cf6;
          color: white;
        }

        .teacher-btn:hover:not(:disabled) {
          background: #7c3aed;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
        }

        .student-btn {
          background: #10b981;
          color: white;
        }

        .student-btn:hover:not(:disabled) {
          background: #059669;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .circle-progress {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
        }

        .circle-wrap {
          position: relative;
          width: 90px;
          height: 90px;
        }

        .ring {
          transform: rotate(-90deg);
        }

        .circle-center {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          font-size: 18px;
          font-weight: 800;
        }

        .circle-caption {
          font-size: 12px;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-weight: 700;
        }

        .pill-ok {
          padding: 6px 12px;
          border-radius: 999px;
          background: #d1fae5;
          color: #065f46;
          font-size: 12px;
          font-weight: 700;
          border: 1px solid #6ee7b7;
        }

        .pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          background: white;
          border-radius: 14px;
          border: 1px solid #e5e7eb;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        }

        .pagination-btn {
          padding: 12px 24px;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          background: white;
          color: #1f2937;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 14px;
        }

        .pagination-btn:hover:not(:disabled) {
          background: #f9fafb;
          border-color: #3b82f6;
          transform: translateY(-1px);
        }

        .pagination-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .pagination-info {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }

        .pagination-info > span {
          font-weight: 700;
          color: #1f2937;
        }

        .total-courses {
          font-size: 13px;
          color: #6b7280;
          font-weight: 600;
        }

        .no-results {
          text-align: center;
          padding: 60px 24px;
          background: white;
          border-radius: 16px;
          border: 1px dashed #e5e7eb;
        }

        .no-results-icon {
          font-size: 64px;
          margin-bottom: 16px;
        }

        .no-results h3 {
          font-size: 24px;
          color: #1f2937;
          margin: 0 0 8px 0;
          font-weight: 700;
        }

        .no-results p {
          color: #6b7280;
          margin: 0 0 24px 0;
          font-size: 15px;
        }

        .no-results-action {
          padding: 12px 24px;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 10px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 14px;
        }

        .no-results-action:hover {
          background: #2563eb;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
        }

        .error-container {
          text-align: center;
          padding: 60px 24px;
          background: white;
          border-radius: 16px;
          border: 1px solid #fee2e2;
        }

        .error-icon {
          font-size: 64px;
          margin-bottom: 16px;
        }

        .error-container h3 {
          font-size: 24px;
          color: #ef4444;
          margin: 0 0 8px 0;
          font-weight: 700;
        }

        .error-container p {
          color: #6b7280;
          margin: 0 0 24px 0;
          font-size: 15px;
        }

        .retry-btn {
          padding: 12px 24px;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 10px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 14px;
        }

        .retry-btn:hover {
          background: #2563eb;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
        }

        /* Media queries para responsividad en tablets y móviles */
        @media (max-width: 1024px) {
          .header-combo {
            flex-direction: column;
            gap: 16px;
          }

          .hc-right {
            width: 100%;
          }

          .search-wrapper {
            min-width: 100%;
          }

          .stats-bar {
            flex-wrap: wrap;
            gap: 16px;
          }

          .course-card {
            flex-direction: column;
            gap: 16px;
          }

          .cr-media {
            width: 100%;
          }

          .course-image {
            height: 200px;
          }

          .cr-aside {
            width: 100%;
            flex-direction: row;
            justify-content: space-between;
            align-items: flex-start;
          }

          .circle-progress {
            flex-direction: row;
            gap: 12px;
          }

          .course-actions {
            flex-direction: row;
            flex: 1;
            justify-content: flex-end;
          }

          .enroll-btn {
            width: auto;
            min-width: 140px;
          }
        }

        @media (max-width: 768px) {
          .courses-container {
            padding: 16px;
          }

          .page-title {
            font-size: 24px;
          }

          .page-subtitle {
            font-size: 14px;
          }

          .stats-bar {
            flex-direction: column;
            gap: 12px;
            padding: 16px;
          }

          .stat-item {
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
          }

          .course-card {
            padding: 16px;
          }

          .course-title {
            font-size: 18px;
          }

          .course-details,
          .course-stats,
          .enrollment-details {
            flex-direction: column;
            gap: 10px;
          }

          .cr-aside {
            flex-direction: column;
            align-items: stretch;
          }

          .circle-progress {
            flex-direction: row;
            justify-content: center;
          }

          .course-actions {
            flex-direction: column;
          }

          .enroll-btn {
            width: 100%;
          }

          .pagination {
            flex-direction: column;
            gap: 16px;
          }

          .pagination-btn {
            width: 100%;
          }
        }

        @media (max-width: 480px) {
          .courses-container {
            padding: 12px;
          }

          .header-combo {
            padding-bottom: 16px;
          }

          .page-title {
            font-size: 20px;
          }

          .search-input {
            font-size: 14px;
            padding: 10px 12px 10px 40px;
          }

          .course-card {
            padding: 12px;
            gap: 12px;
          }

          .course-image {
            height: 160px;
          }

          .course-title {
            font-size: 16px;
          }

          .course-description {
            font-size: 13px;
          }

          .featured-badge,
          .inactive-badge {
            top: 12px;
            right: 12px;
            padding: 4px 8px;
            font-size: 11px;
          }

          .stat-number {
            font-size: 24px;
          }

          .stat-label {
            font-size: 12px;
          }

          .no-results,
          .error-container {
            padding: 40px 16px;
          }

          .no-results-icon,
          .error-icon {
            font-size: 48px;
          }

          .no-results h3,
          .error-container h3 {
            font-size: 20px;
          }
        }
      `}</style>

      <div className="courses-container">
        {/* === CABECERA COMBINADA === */}
        <div className="header-combo">
          <div className="hc-left">
            <h1 className="page-title">
              {currentRole === "administrador"
                ? "Gestión de Cursos"
                : currentRole === "docente"
                  ? "Mis Cursos"
                  : "Mis Cursos"}
            </h1>
            <p className="page-subtitle">
              {currentRole === "administrador"
                ? "Administra todos los cursos de la plataforma"
                : currentRole === "docente"
                  ? "Gestiona tus cursos asignados"
                  : "Accede a tus cursos y revisa tu progreso"}
            </p>
          </div>

          <div className="hc-right">
            <div className="search-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Buscar por nombre o código..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  if (e.target.value.trim()) setCurrentPage(1)
                }}
                className="search-input"
              />
            </div>
          </div>
        </div>

        {/* Estadísticas */}
        {(currentRole === "administrador" || currentRole === "docente") && allCourses.length > 0 && (
          <div className="stats-bar">
            {currentRole === "administrador" && (
              <>
                <div className="stat-item">
                  <span className="stat-number">{filteredCourses.length}</span>
                  <span className="stat-label">Cursos {searchTerm ? "encontrados" : ""}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number">
                    {allCourses.reduce((sum, c) => sum + (c.totalStudents || 0), 0).toLocaleString()}
                  </span>
                  <span className="stat-label">Estudiantes</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number">{allCourses.reduce((sum, c) => sum + (c.totalTeachers || 0), 0)}</span>
                  <span className="stat-label">Docentes</span>
                </div>
              </>
            )}
            {currentRole === "docente" && (
              <>
                <div className="stat-item">
                  <span className="stat-number">{filteredCourses.length}</span>
                  <span className="stat-label">Mis Cursos {searchTerm ? "encontrados" : ""}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number">{allCourses.reduce((sum, c) => sum + (c.myStudents || 0), 0)}</span>
                  <span className="stat-label">Estudiantes</span>
                </div>
                <div className="stat-item">
                  <span className="stat-number">{allCourses.filter((c) => c.averageGrade >= 80).length}</span>
                  <span className="stat-label">Exitosos</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* === LISTA DE CURSOS === */}
        <div className="courses-list">
          {paginatedCourses.length === 0 ? (
            <div className="no-results">
              <div className="no-results-icon">📚</div>
              <h3>{searchTerm ? "No se encontraron cursos" : "No hay cursos disponibles"}</h3>
              <p>{searchTerm ? `No se encontraron cursos que coincidan con "${searchTerm}"` : getNoResultsMessage()}</p>
              {searchTerm && (
                <button
                  className="no-results-action"
                  onClick={() => {
                    setSearchTerm("")
                    setCurrentPage(1)
                  }}
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            paginatedCourses.map((course) => {
              const isStudentView = currentRole === "estudiante"
              const studentStatus = isStudentView
                ? {
                    inscrito: { text: "Inscrito", color: "blue" },
                    activo: { text: "Activo", color: "green" },
                    completado: { text: "Completado", color: "success" },
                    retirado: { text: "Retirado", color: "red" },
                    suspendido: { text: "Suspendido", color: "orange" },
                  }[course.enrollmentStatus] || { text: "Desconocido", color: "gray" }
                : null

              return (
                <div
                  key={course.id}
                  className={`course-card ${course.featured ? "featured" : ""} ${!course.active ? "inactive" : ""} ${studentStatus ? "enrolled" : ""} ${isStudent ? "clickable" : ""}`}
                  role={isStudent ? "button" : undefined}
                  tabIndex={isStudent ? 0 : undefined}
                  onClick={
                    isStudent
                      ? () => {
                          const flags = computeEligibility(course, getCourseProgress)
                          try {
                            sessionStorage.setItem(
                              `courseFlags:${course.code}`,
                              JSON.stringify({
                                examEligible: !!flags.completed,
                                completedCourse: !!flags.completed,
                                minRequired: flags.min,
                                progress: flags.progress,
                              }),
                            )
                          } catch {}
                          navigate(`/curso/${course.code}`, {
                            state: {
                              examEligible: !!flags.completed,
                              completedCourse: !!flags.completed,
                              minRequired: flags.min,
                              progress: flags.progress,
                            },
                          })
                        }
                      : undefined
                  }
                  onKeyDown={
                    isStudent
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            const flags = computeEligibility(course, getCourseProgress)
                            try {
                              sessionStorage.setItem(
                                `courseFlags:${course.code}`,
                                JSON.stringify({
                                  examEligible: !!flags.completed,
                                  completedCourse: !!flags.completed,
                                  minRequired: flags.min,
                                  progress: flags.progress,
                                }),
                              )
                            } catch {}
                            navigate(`/curso/${course.code}`, {
                              state: {
                                examEligible: !!flags.completed,
                                completedCourse: !!flags.completed,
                                minRequired: flags.min,
                                progress: flags.progress,
                              },
                            })
                          }
                        }
                      : undefined
                  }
                >
                  {course.featured && <div className="featured-badge">Destacado</div>}
                  {!course.active && <div className="inactive-badge">Inactivo</div>}

                  {/* Media/Imagen */}
                  <div className="cr-media">
                    <div className="course-image">
                      <img src={course.image || "/placeholder.svg"} alt={course.title} />
                      <div className="course-overlay" />
                    </div>
                  </div>

                  {/* Contenido principal */}
                  <div className="course-content cr-main">
                    <div className="course-meta">
                      <h3 className="course-title">
                        {course.title} <span className="course-code">{course.code}</span>{" "}
                      </h3>
                    </div>

                    <p className="course-description">{course.description}</p>

                    {/* ADMIN */}
                    {currentRole === "administrador" && (
                      <>
                        <div className="course-details">
                          <div className="detail-item">
                            <span className="detail-label">Porcentaje mínimo:</span>
                            <span className="detail-value">{course.minExamPercentage}%</span>
                          </div>
                          <div className="detail-item">
                            <span className="detail-label">Creado por:</span>
                            <span className="detail-value">{course.createdByName}</span>
                          </div>
                        </div>

                        <div className="course-stats">
                          <div className="stat">
                            <span className="icon">👥</span>
                            <span>{course.totalStudents} estudiantes</span>
                          </div>
                          <div className="stat">
                            <span className="icon">👨‍🏫</span>
                            <span>{course.totalTeachers} docentes</span>
                          </div>
                        </div>
                      </>
                    )}

                    {/* DOCENTE */}
                    {currentRole === "docente" && (
                      <>
                        <div className="course-details">
                          <div className="detail-item">
                            <span className="detail-label">Tipo de asignación:</span>
                            <span className="detail-value">
                              {course.assignmentType === "titular" ? "Titular" : "Asistente"}
                            </span>
                          </div>
                          <div className="detail-item">
                            <span className="detail-label">Porcentaje mínimo:</span>
                            <span className="detail-value">{course.minExamPercentage}%</span>
                          </div>
                        </div>

                        <div className="course-stats">
                          <div className="stat">
                            <span className="icon">👥</span>
                            <span>{course.myStudents} estudiantes</span>
                          </div>
                          <div className="stat">
                            <span className="icon">📊</span>
                            <span>{course.averageGrade ?? "—"}% promedio</span>
                          </div>
                          <div className="stat">
                            <span className="icon">🎓</span>
                            <span>{course.assignmentType}</span>
                          </div>
                        </div>
                      </>
                    )}

                    {/* ESTUDIANTE */}
                    {currentRole === "estudiante" && (
                      <>
                        <div className="student-info">
                          <div className="enrollment-details">
                            <div className="detail-item">
                              <span className="detail-label">Fecha de inscripción:</span>
                              <span className="detail-value">
                                {course.enrollmentDate ? course.enrollmentDate.toLocaleDateString() : "No disponible"}
                              </span>
                            </div>
                          </div>

                          {course.enrollmentStatus === "activo" && (
                            <div className="student-progress">
                              <div className="progress-header">
                                <span className="progress-label">Progreso del curso</span>
                                <span className="progress-percentage">{course.progress}%</span>
                              </div>
                              <div className="progress-bar">
                                <div className="progress-fill" style={{ width: `${course.progress}%` }} />
                              </div>
                            </div>
                          )}

                          {(course.finalGrade ?? null) !== null && (
                            <div className="final-grade">
                              <span className="grade-label">Nota final:</span>
                              <span
                                className={`grade-value ${course.finalGrade >= course.minExamPercentage ? "passed" : "failed"}`}
                              >
                                {course.finalGrade}%
                              </span>
                            </div>
                          )}
                        </div>
                        {studentStatus && (
                          <div className="detail-item enroll-status-inline">
                            <span className={`status-badge ${studentStatus.color}`}>{studentStatus.text}</span>
                          </div>
                        )}

                        {/* Examen */}
                        <ExamQuickAction
                          course={course}
                          examApi={{ fetchMyExamBookings, getCourseProgress, progressLoading }}
                        />
                      </>
                    )}
                  </div>

                  {/* Aside / Acciones (derecha) */}
                  <aside className="cr-aside">
                    {/* ADMIN */}
                    {currentRole === "administrador" && (
                      <>
                        <div className="course-status">
                          <span className={`status-indicator ${course.active ? "active" : "inactive"}`}>
                            {course.active ? "ACTIVO" : "INACTIVO"}
                          </span>
                        </div>
                        <div className="course-actions">
                          <button className="enroll-btn admin-btn" onClick={() => navigate(`/curso/${course.code}`)}>
                            Visualizar
                          </button>
                          <Link to="/admin">
                            <button className="enroll-btn admin-btn">Configurar</button>
                          </Link>
                        </div>
                      </>
                    )}

                    {/* DOCENTE */}
                    {currentRole === "docente" && (
                      <>
                        <div className="course-status">
                          <span className={`status-indicator ${course.active ? "active" : "inactive"}`}>
                            {course.active ? "Activo" : "Inactivo"}
                          </span>
                        </div>
                        <button className="enroll-btn teacher-btn" disabled={!course.active}>
                          {course.active ? "Enseñar" : "No Disponible"}
                        </button>
                      </>
                    )}

                    {/* ESTUDIANTE */}
                    {currentRole === "estudiante" &&
                      (() => {
                        const realProgress = clamp(
                          Number(getCourseProgress?.(course.id) ?? course.finalGrade ?? course.progress ?? 0),
                        )
                        const color = getProgressColor(realProgress)

                        return (
                          <>
                            <div className="circle-progress">
                              <div className="circle-wrap">
                                <Ring size={90} stroke={10} value={realProgress} color={color} />
                                <div className="circle-center" style={{ color }}>
                                  {realProgress}%
                                </div>
                              </div>
                              <div className="circle-caption">Progreso</div>
                            </div>
                            <div className="stat">
                              <span className="icon">🎯</span>
                              <span>{course.minExamPercentage}% mínimo</span>
                            </div>
                            <button
                              className="enroll-btn student-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/curso/${course.code}`)
                              }}
                              disabled={
                                course.enrollmentStatus === "completado" || course.enrollmentStatus === "retirado"
                              }
                            >
                              {course.enrollmentStatus === "activo"
                                ? "Continuar"
                                : course.enrollmentStatus === "completado"
                                  ? "Completado"
                                  : course.enrollmentStatus === "retirado"
                                    ? "Retirado"
                                    : "Acceder"}
                            </button>
                          </>
                        )
                      })()}
                  </aside>
                </div>
              )
            })
          )}
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              ← Anterior
            </button>
            <div className="pagination-info">
              <span>
                Página {currentPage} de {totalPages}
              </span>
              <span className="total-courses">
                ({filteredCourses.length} curso{filteredCourses.length !== 1 ? "s" : ""}
                {searchTerm ? ` encontrado${filteredCourses.length !== 1 ? "s" : ""}` : " total"})
              </span>
            </div>
            <button
              className="pagination-btn"
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              Siguiente →
            </button>
          </div>
        )}
      </div>
    </>
  )
}

export default CourseList
