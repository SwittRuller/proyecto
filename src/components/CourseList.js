// src/components/CourseList.js
"use client"

import { useState, useEffect, useCallback } from "react"
import { useFuncion } from "../context/FuncionContext"
import LoadingSpinner from "../components/LoadingSpinner"
import { useAuth } from "../context/AuthContext"
import { useNavigate, Link } from "react-router-dom"
import "../CSS/CourseList.css"

/* ============================
   Helpers base / utilidades
   ============================ */
const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0))

const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v)
  return Number.isFinite(n) ? n : d
}

const getProgressColor = (pRaw) => {
  const p = toNumber(pRaw, 0)
  return p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6"
}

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

// ==== Helpers de fecha/hora del examen ====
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
    return new Date(d).toLocaleDateString("es-EC", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  } catch {
    return String(d)
  }
}

/* ============================================================
   Componente: Acciones rápidas de Examen (agenda / ir al examen)
   ============================================================ */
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

  // Estado "cargando"
  if (loadingAll) {
    return (
      <div className="exam-card loading">
        <div className="exam-card-header">
          <div className="exam-card-header-left">
            <span className="exam-emoji" role="img" aria-label="exam">
              📝
            </span>
            <span className="exam-title">Examen</span>
          </div>
          <div className="exam-skel-bar" />
        </div>
      </div>
    )
  }

  // Si no hay booking y tampoco cumple para examen, no mostramos nada
  if (!book && !completed) return null

  return (
    <div className="exam-card">
      <div className="exam-card-header">
        <div className="exam-card-header-left">
          <span className="exam-emoji" role="img" aria-label="exam">
            📝
          </span>
          <span className="exam-title">Examen</span>

          {String(course?.tipo || "").toLowerCase() === "examen_solo" && (
            <span className="exam-badge">Examen único</span>
          )}
        </div>

        {/* Lado derecho */}
        {err ? (
          <span className="exam-error">Error: {err}</span>
        ) : book ? (
          <div className="exam-card-right">
            <span className="pill-ok">Agendado</span>
            <button
              className="enroll-btn student-btn btn-sm"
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
            className="enroll-btn student-btn btn-sm"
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
        <div className="exam-extra">
          <span>
            📅 {fmtDate(book.fecha_examen)} · ⏰ {fmtTime(book.hora_inicio)}–{fmtTime(book.hora_fin)}
          </span>
          {book?.is_virtual != null && (
            <span className="exam-mode"> · {book.is_virtual ? "Virtual" : "Presencial"}</span>
          )}
        </div>
      )}
    </div>
  )
}

/* ============================================================
   FILA DE LISTA (vista "list") PARA ESTUDIANTE
   ============================================================ */
function StudentListRow({
  course,
  realProgress,
  onEnterCourse,
  studentStatus,
  showExamBtn,
  isExamOpen,
  toggleExam,
  examApi,
}) {
  return (
    <div
      className="course-row compact-row student"
      role="button"
      tabIndex={0}
      onClick={() => onEnterCourse()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onEnterCourse()
        }
      }}
    >
      <div className="compact-col--name">{course.title}</div>
      <div className="compact-col--code">{course.code || "—"}</div>
      <div className="compact-col--desc">{course.description || "—"}</div>

      <div className="compact-col--date">
        {course.enrollmentDate ? course.enrollmentDate.toLocaleDateString("es-EC") : "—"}
      </div>

      {/* % + mini barra */}
      <div className="compact-col--progress">
        <div className="compact-progress">
          <span className="progress-number">
            {realProgress}% - Min: {course.minExamPercentage ?? 100}% 🎯
          </span>
          <div className="progress-bar xs">
            <div
              className="progress-fill"
              style={{ width: `${realProgress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="compact-col--status">
        {studentStatus ? (
          <span className={`status-badge xs ${studentStatus.color}`}>{studentStatus.text}</span>
        ) : (
          "—"
        )}
      </div>

      <div className="compact-col--actions">
        <button
          className="row-enter-btn student-btn btn-sm"
          onClick={(e) => {
            e.stopPropagation()
            onEnterCourse()
          }}
        >
          Ingresar
        </button>

        {showExamBtn && (
          <div className="exam-holder">
            <button
              className="row-enter-btn outline btn-sm"
              onClick={(e) => {
                e.stopPropagation()
                toggleExam(course.id)
              }}
              title="Examen"
            >
              Examen
            </button>

            {isExamOpen && (
              <div
                className="exam-pop"
                onClick={(e) => e.stopPropagation()}
              >
                <ExamQuickAction
                  course={course}
                  examApi={examApi}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ============================================================
   FILA DE LISTA (vista "list") PARA ADMIN / DOCENTE
   (para docente usamos mismo layout general que admin)
   ============================================================ */
function AdminListRow({ course, navigate }) {
  return (
    <div className="course-row compact-row admin">
      <div className="compact-col--name">{course.title}</div>
      <div className="compact-col--code">{course.code || "—"}</div>
      <div className="compact-col--desc">{course.description || "—"}</div>

      <div className="compact-col--progress">
        🎯 {course.minExamPercentage ?? 100}%
      </div>

      <div className="compact-col--progress">👥 {course.totalStudents ?? 0}</div>
      <div className="compact-col--progress">👨‍🏫 {course.totalTeachers ?? 0}</div>

      <div className="compact-col--status">
        <span
          className={`status-badge xs ${course.active ? "green" : "red"}`}
        >
          {course.active ? "Activo" : "Inactivo"}
        </span>
      </div>

      <div className="compact-col--actions">
        <button
          className="row-enter-btn admin-btn btn-sm"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/curso/${course.code}`)
          }}
        >
          Visualizar
        </button>
        <button
          className="row-enter-btn admin-btn outline btn-sm"
          onClick={(e) => {
            e.stopPropagation()
            navigate("/admin")
          }}
        >
          Configurar
        </button>
      </div>
    </div>
  )
}

/* ============================================================
   TARJETA DE CURSO (vista "grid" / cuadrícula)
   ============================================================ */
function CourseCardGrid({
  course,
  currentRole,
  navigate,
  getCourseProgress,
  examApi,
  onEnterCourse,
  studentStatus,
}) {
  const isStudent = currentRole === "estudiante"
  const realProgress = clamp(
    Number(getCourseProgress?.(course.id) ?? course.finalGrade ?? course.progress ?? 0),
  )
  const color = getProgressColor(realProgress)

  return (
    <div
      className={
        "course-card " +
        (course.featured ? "featured " : "") +
        (!course.active ? "inactive " : "") +
        (studentStatus ? "enrolled " : "") +
        (isStudent ? "clickable" : "")
      }
      role={isStudent ? "button" : undefined}
      tabIndex={isStudent ? 0 : undefined}
      onClick={isStudent ? onEnterCourse : undefined}
      onKeyDown={
        isStudent
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onEnterCourse()
              }
            }
          : undefined
      }
    >
      {course.featured && <div className="featured-badge">Destacado</div>}
      {!course.active && <div className="inactive-badge">Inactivo</div>}

      {/* Media */}
      <div className="cr-media">
        <div className="course-image">
          <img src={course.image || "/placeholder.svg"} alt={course.title} />
          <div className="course-overlay" />
        </div>
      </div>

      {/* Contenido principal */}
      <div className="course-content cr-main">
        <div className="course-meta">
          <div className="title-row">
            <h3 className="course-title">{course.title}</h3>
            {course.code && <span className="course-code">{course.code}</span>}
          </div>
        </div>

        <p className="course-description">{course.description}</p>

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

        {currentRole === "estudiante" && (
          <>
            <div className="student-info">
              <div className="enrollment-details">
                <div className="detail-item">
                  <span className="detail-label">Fecha de inscripción:</span>
                  <span className="detail-value">
                    {course.enrollmentDate
                      ? course.enrollmentDate.toLocaleDateString()
                      : "No disponible"}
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
                    <div
                      className="progress-fill"
                      style={{ width: `${course.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {(course.finalGrade ?? null) !== null && (
                <div className="final-grade">
                  <span className="grade-label">Nota final:</span>
                  <span
                    className={`grade-value ${
                      course.finalGrade >= course.minExamPercentage
                        ? "passed"
                        : "failed"
                    }`}
                  >
                    {course.finalGrade}%
                  </span>
                </div>
              )}
            </div>

            {studentStatus && (
              <div className="detail-item enroll-status-inline">
                <span className={`status-badge ${studentStatus.color}`}>
                  {studentStatus.text}
                </span>
              </div>
            )}

            <ExamQuickAction
              course={course}
              examApi={examApi}
            />
          </>
        )}
      </div>

      {/* Aside derecho */}
      <aside className="cr-aside">
        {currentRole === "administrador" && (
          <>
            <div className="course-status">
              <span
                className={`status-indicator ${
                  course.active ? "active" : "inactive"
                }`}
              >
                {course.active ? "ACTIVO" : "INACTIVO"}
              </span>
            </div>
            <div className="course-actions">
              <button
                className="enroll-btn admin-btn"
                onClick={() => navigate(`/curso/${course.code}`)}
              >
                Visualizar
              </button>
              <Link to="/admin">
                <button className="enroll-btn admin-btn">Configurar</button>
              </Link>
            </div>
          </>
        )}

        {currentRole === "docente" && (
          <>
            <div className="course-status">
              <span
                className={`status-indicator ${
                  course.active ? "active" : "inactive"
                }`}
              >
                {course.active ? "Activo" : "Inactivo"}
              </span>
            </div>
            <button
              className="enroll-btn teacher-btn"
              disabled={!course.active}
            >
              {course.active ? "Enseñar" : "No Disponible"}
            </button>
          </>
        )}

        {currentRole === "estudiante" && (
          <>
            <div className="circle-progress">
              <div className="circle-wrap">
                <Ring value={realProgress} color={color} />
                <div
                  className="circle-center"
                  style={{ color }}
                >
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
                onEnterCourse()
              }}
              disabled={
                course.enrollmentStatus === "completado" ||
                course.enrollmentStatus === "retirado"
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
        )}
      </aside>
    </div>
  )
}

/* ============================================================
   Ring circular de progreso (se reutiliza en tarjeta estudiante)
   ============================================================ */
const Ring = ({ size = 90, stroke = 10, value = 0, track = "#d9dbdcff", color }) => {
  const val = toNumber(value, 0)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <svg
      width={size}
      height={size}
      className="ring"
      role="img"
      aria-label={`Progreso ${val}%`}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={track}
        strokeWidth={stroke}
      />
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

/* ============================================================
   COMPONENTE PRINCIPAL CourseList
   ============================================================ */
export default function CourseList() {
  const {
    fetchCourses,
    fetchStudentCourses,
    fetchTeacherCourses,
    fetchMyExamBookings,
    getCourseProgress,
    progressLoading,
  } = useFuncion()

  const { currentRole } = useAuth()
  const navigate = useNavigate()

  const isAdmin = currentRole === "administrador"
  const isTeacher = currentRole === "docente"
  const isStudent = currentRole === "estudiante"

  // estado data
  const [allCourses, setAllCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // filtros/paginación
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const coursesPerPage = 20

  // layout grid/list
  const [layout, setLayout] = useState(() => {
    try {
      const saved = localStorage.getItem("courseListLayout")
      if (saved === "grid" || saved === "list") return saved
      if (saved === "one" || saved === "two") return "grid"
      return "grid"
    } catch {
      return "grid"
    }
  })
  const changeLayout = (mode) => {
    setLayout(mode)
    try {
      localStorage.setItem("courseListLayout", mode)
    } catch {}
  }

  // exam popover por curso
  const [openExamId, setOpenExamId] = useState(null)
  const toggleExam = (id) => setOpenExamId((prev) => (prev === id ? null : id))

  /* ======================
     Cargar cursos según rol
     ====================== */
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
          // fallback
          data = await fetchStudentCourses({ page, limit: coursesPerPage })
        }

        // normalizamos estructura
        const transformedCourses = data.map((course) => {
          const courseData = course.curso || course
          const baseData = {
            id: courseData.id,
            title: courseData.nombre,
            description: courseData.descripcion,
            code: courseData.codigo_curso,
            minExamPercentage: Number.parseFloat(
              courseData.porcentaje_minimo_examen ??
                courseData.porcentaje_minimo_aprobacion ??
                100,
            ),
            active: courseData.activo,
            createdById: courseData.creado_por_id,
            createdByName: courseData.creado_por_nombre,
            createdAt: courseData.fecha_creacion,
            updatedAt: courseData.fecha_actualizacion,
            category: "Curso",
            image:
              "https://i.postimg.cc/FKxNvvRd/cursos-online-gratuitos-seguridad-inform-tica.jpg",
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
              myStudents: course.myStudents,
            }
          } else if (isStudent) {
            return {
              ...baseData,
              enrollmentStatus: course.estado || "inscrito",
              finalGrade: course.nota_final
                ? Number.parseFloat(course.nota_final)
                : null,
              enrollmentDate: course.fecha_inscripcion
                ? new Date(course.fecha_inscripcion)
                : null,
              statusDate: course.fecha_estado
                ? new Date(course.fecha_estado)
                : null,
              progress: course.nota_final
                ? Math.min(100, Number.parseFloat(course.nota_final))
                : course.progreso ?? Math.floor(Math.random() * 100),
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
    [
      isAdmin,
      isTeacher,
      isStudent,
      coursesPerPage,
      fetchCourses,
      fetchTeacherCourses,
      fetchStudentCourses,
    ],
  )

  /* efectos */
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

  /* filtros y paginación */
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
    if (currentRole === "docente")
      return "No tienes cursos asignados como docente."
    if (currentRole === "administrador")
      return "No hay cursos disponibles en este momento."
    return "No se encontraron cursos."
  }

  /* Navegar al curso en modo estudiante */
  const enterCourseAndStoreFlags = (course) => {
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

  /* ===========================
     Render principal
     =========================== */

  if (loading) {
    return <LoadingSpinner message="Cargando cursos..." />
  }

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
    <div className="courses-page">
      <div className="courses-container">
        {/* ================= CABECERA ================= */}
        <div className="header-combo">
          {/* Desktop / tablet */}
          <div className="hc-left">
            <h1 className="page-title">
              {currentRole === "administrador" ? "Gestión de Cursos" : "Mis Cursos"}
            </h1>
            <p className="page-subtitle">
              {currentRole === "administrador"
                ? "Administra todos los cursos de la plataforma"
                : currentRole === "docente"
                ? "Gestiona tus cursos asignados"
                : "Accede a tus cursos y revisa tu progreso"}
            </p>
          </div>

          {/* Móvil (se muestra en CSS a <640px) */}
          <div className="mobile-title">
            <h1 className="page-title">
              {currentRole === "administrador" ? "Gestión de Cursos" : "Mis Cursos"}
            </h1>
            <p className="page-subtitle">
              {currentRole === "administrador"
                ? "Administra todos los cursos de la plataforma"
                : currentRole === "docente"
                ? "Gestiona tus cursos asignados"
                : "Accede a tus cursos y revisa tu progreso"}
            </p>
          </div>

          {/* Buscador + toggle vista */}
          <div className="hc-right">
            <div className="search-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="search-input"
                placeholder="Buscar por nombre o código..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  if (e.target.value.trim()) setCurrentPage(1)
                }}
              />
            </div>

            <div className="view-toggle">
              <span className="vt-label">Vista:</span>
              <button
                className="vt-btn"
                aria-pressed={layout === "list"}
                onClick={() => changeLayout("list")}
                title="Vista de lista (filas)"
              >
                Lista
              </button>
              <button
                className="vt-btn"
                aria-pressed={layout === "grid"}
                onClick={() => changeLayout("grid")}
                title="Vista de tarjetas"
              >
                Cuadrícula
              </button>
            </div>
          </div>
        </div>

        {/* ================== STATS (admin/docente) ================== */}
        {(currentRole === "administrador" || currentRole === "docente") &&
          allCourses.length > 0 && (
            <div className="stats-bar">
              {currentRole === "administrador" && (
                <>
                  <div className="stat-item">
                    <span className="stat-number">{filteredCourses.length}</span>
                    <span className="stat-label">
                      Cursos {searchTerm ? "encontrados" : ""}
                    </span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">
                      {allCourses
                        .reduce(
                          (sum, c) => sum + (c.totalStudents || 0),
                          0,
                        )
                        .toLocaleString()}
                    </span>
                    <span className="stat-label">Estudiantes</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">
                      {allCourses.reduce(
                        (sum, c) => sum + (c.totalTeachers || 0),
                        0,
                      )}
                    </span>
                    <span className="stat-label">Docentes</span>
                  </div>
                </>
              )}

              {currentRole === "docente" && (
                <>
                  <div className="stat-item">
                    <span className="stat-number">{filteredCourses.length}</span>
                    <span className="stat-label">
                      Mis Cursos {searchTerm ? "encontrados" : ""}
                    </span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">
                      {allCourses.reduce(
                        (sum, c) => sum + (c.myStudents || 0),
                        0,
                      )}
                    </span>
                    <span className="stat-label">Estudiantes</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-number">
                      {
                        allCourses.filter(
                          (c) => c.averageGrade >= 80,
                        ).length
                      }
                    </span>
                    <span className="stat-label">Exitosos</span>
                  </div>
                </>
              )}
            </div>
          )}

        {/* ================== LISTA / GRID ================== */}
        <div
          className={`courses-list ${
            layout === "list" ? "list-rows" : "grid-cards"
          }`}
        >
          {/* Cabecera tipo tabla (solo vista lista y si hay cursos) */}
          {layout === "list" && paginatedCourses.length > 0 && (
            <div
              className={
                "list-header-row " +
                (isStudent ? "student" : isAdmin ? "admin" : "generic")
              }
            >
              {isStudent && (
                <>
                  <div className="lh-col lh-name">Nombre</div>
                  <div className="lh-col lh-code">Código</div>
                  <div className="lh-col lh-desc">Descripción</div>
                  <div className="lh-col lh-date">Fecha de inscripción</div>
                  <div className="lh-col lh-progress">% / Mínimo examen</div>
                  <div className="lh-col lh-status">Estado</div>
                  <div className="lh-col lh-actions">Acciones</div>
                </>
              )}

              {isAdmin && (
                <>
                  <div className="lh-col lh-name">Nombre</div>
                  <div className="lh-col lh-code">Código</div>
                  <div className="lh-col lh-desc">Descripción</div>
                  <div className="lh-col lh-progress">Mín. aprobación</div>
                  <div className="lh-col lh-students">Estudiantes</div>
                  <div className="lh-col lh-teachers">Docentes</div>
                  <div className="lh-col lh-status">Estado</div>
                  <div className="lh-col lh-actions">Acciones</div>
                </>
              )}

              {!isStudent && !isAdmin && (
                <>
                  <div className="lh-col lh-name">Nombre</div>
                  <div className="lh-col lh-code">Código</div>
                  <div className="lh-col lh-desc">Descripción</div>
                  <div className="lh-col lh-date">Asignación / Fecha</div>
                  <div className="lh-col lh-progress">Mín. aprobación</div>
                  <div className="lh-col lh-status">Estado</div>
                  <div className="lh-col lh-actions">Acciones</div>
                </>
              )}
            </div>
          )}

          {/* Si no hay cursos */}
          {paginatedCourses.length === 0 ? (
            <div className="no-results">
              <div className="no-results-icon">📚</div>
              <h3>
                {searchTerm
                  ? "No se encontraron cursos"
                  : "No hay cursos disponibles"}
              </h3>
              <p>
                {searchTerm
                  ? `No se encontraron cursos que coincidan con "${searchTerm}"`
                  : getNoResultsMessage()}
              </p>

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
                  }[course.enrollmentStatus] || {
                    text: "Desconocido",
                    color: "gray",
                  }
                : null

              const realProgress = clamp(
                Number(
                  getCourseProgress?.(course.id) ??
                    course.finalGrade ??
                    course.progress ??
                    0,
                ),
              )

              const tipoLower = String(course?.tipo || "").toLowerCase()
              const showExamBtn = tipoLower.includes("examen")

              const onEnterCourse = () => {
                if (!isStudentView) return
                enterCourseAndStoreFlags(course)
              }

              if (layout === "list") {
                if (isStudentView) {
                  return (
                    <StudentListRow
                      key={course.id}
                      course={course}
                      realProgress={realProgress}
                      onEnterCourse={onEnterCourse}
                      studentStatus={studentStatus}
                      showExamBtn={showExamBtn}
                      isExamOpen={openExamId === course.id}
                      toggleExam={toggleExam}
                      examApi={{
                        fetchMyExamBookings,
                        getCourseProgress,
                        progressLoading,
                      }}
                    />
                  )
                }

                return (
                  <AdminListRow
                    key={course.id}
                    course={course}
                    navigate={navigate}
                  />
                )
              }

              // Vista GRID
              return (
                <CourseCardGrid
                  key={course.id}
                  course={course}
                  currentRole={currentRole}
                  navigate={navigate}
                  getCourseProgress={getCourseProgress}
                  examApi={{
                    fetchMyExamBookings,
                    getCourseProgress,
                    progressLoading,
                  }}
                  onEnterCourse={onEnterCourse}
                  studentStatus={studentStatus}
                />
              )
            })
          )}
        </div>

        {/* ================== PAGINACIÓN ================== */}
        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="pagination-btn"
              onClick={() =>
                setCurrentPage((prev) => Math.max(prev - 1, 1))
              }
              disabled={currentPage === 1}
            >
              ← Anterior
            </button>

            <div className="pagination-info">
              <span>
                Página {currentPage} de {totalPages}
              </span>
              <span className="total-courses">
                ({filteredCourses.length} curso
                {filteredCourses.length !== 1 ? "s" : ""}
                {searchTerm
                  ? ` encontrado${
                      filteredCourses.length !== 1 ? "s" : ""
                    }`
                  : " total"}
                )
              </span>
            </div>

            <button
              className="pagination-btn"
              onClick={() =>
                setCurrentPage((prev) =>
                  Math.min(prev + 1, totalPages),
                )
              }
              disabled={currentPage === totalPages}
            >
              Siguiente →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
