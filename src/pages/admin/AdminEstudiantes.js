"use client"

import { useState, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { useFuncion } from "../../context/FuncionContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import StudentReportModal from "../../components/StudentReportModal"

const AdminEstudiantes = () => {
  const [searchTerm, setSearchTerm] = useState("")
  const [, setFilterStatus] = useState("todos")
  const [filterCourse, setFilterCourse] = useState("todos")
  const [showEnrollModal, setShowEnrollModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showCoursesModal, setShowCoursesModal] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showReportModal, setShowReportModal] = useState(false)

  // Estados para los datos paginados desde backend
  const [studentsData, setStudentsData] = useState({
    students: [],
    pagination: {
      page: 1,
      limit: 15,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    },
  })

  const [allCourses, setAllCourses] = useState([])
  const [studentStats, setStudentStats] = useState({
    total: 0,
    inscrito: 0,
    aprobado: 0,
    reprobado: 0,
    retirado: 0,
    totalInscripciones: 0,
  })

  // Configuración de paginación
  const ITEMS_PER_PAGE = 5

  // Estados para el formulario de inscripción
  const [enrollFormData, setEnrollFormData] = useState({
    curso_id: "",
    usuario_id: "",
    estado: "inscrito",
  })
  const [enrollFormErrors, setEnrollFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // Estados para editar inscripción
  const [editFormData, setEditFormData] = useState({
    estado: "inscrito",
    nota_final: "",
  })

  // Estados para cursos del estudiante
  const [coursesLoading, setCoursesLoading] = useState(false)
  const [fromCoursesModal, setFromCoursesModal] = useState(false)

  const {
    fetchStudents,
    fetchCourses,
    enrollStudentToCourse,
    updateStudentEnrollment,
    removeStudentFromCourse,
    getStudentCourses,
  } = useFuncion()

  // Función helper para normalizar datos de inscripciones
  const normalizeStudentData = (student) => {
    const inscripciones = student.inscripciones || student.enrollments || student.cursos || student.courses || []
    return {
      ...student,
      inscripciones: Array.isArray(inscripciones) ? inscripciones : [],
    }
  }

  // Función helper para actualizar los datos del estudiante seleccionado
  const updateSelectedStudent = async () => {
    if (showCoursesModal && selectedStudent) {
      try {
        setCoursesLoading(true)
        const response = await fetchStudents({
          page: 1,
          limit: 1000,
          include_enrollments: true,
        })
        const studentsArray = Array.isArray(response) ? response : response.students || []
        const updatedStudent = studentsArray.find((s) => s.id === selectedStudent.id)
        if (updatedStudent) {
          setSelectedStudent(normalizeStudentData(updatedStudent))
        }
      } catch (err) {
        console.error("Error actualizando datos del estudiante seleccionado:", err)
      } finally {
        setCoursesLoading(false)
      }
    }
  }

  // Función para obtener cursos disponibles para un estudiante específico
  const getAvailableCoursesForStudent = useCallback(
    (studentId) => {
      if (!studentId) return allCourses

      const selectedStudentData = studentsData.students.find((s) => s.id === Number.parseInt(studentId))
      if (!selectedStudentData) {
        return allCourses
      }

      const normalizedStudent = normalizeStudentData(selectedStudentData)
      const enrolledCourseIds = normalizedStudent.inscripciones.map(
        (enrollment) => enrollment.curso_id || enrollment.course_id || enrollment.id,
      )

      return allCourses.filter((course) => !enrolledCourseIds.includes(course.id))
    },
    [allCourses, studentsData.students],
  )

  // Cargar estudiantes con paginación desde backend
  const loadStudents = useCallback(
    async (page = 1, search = "", course = "") => {
      try {
        setLoading(true)
        setError(null)

        const params = {
          page: page,
          limit: ITEMS_PER_PAGE,
          include_enrollments: true,
        }

        if (search && search.trim()) {
          params.search = search.trim()
        }

        if (course && course !== "todos") {
          params.course = course
        }

        const data = await fetchStudents(params)

        if (data && data.students) {
          const normalizedStudents = data.students.map(normalizeStudentData)
          const normalizedData = {
            ...data,
            students: normalizedStudents,
          }

          setStudentsData(normalizedData)

          // Calcular estadísticas desde los datos recibidos
          const students = normalizedStudents
          const inscritoCount = students.filter(
            (s) => s.inscripciones && s.inscripciones.some((i) => i.estado === "inscrito"),
          ).length
          const aprobadoCount = students.filter(
            (s) => s.inscripciones && s.inscripciones.some((i) => i.estado === "aprobado"),
          ).length
          const reprobadoCount = students.filter(
            (s) => s.inscripciones && s.inscripciones.some((i) => i.estado === "reprobado"),
          ).length
          const retiradoCount = students.filter(
            (s) => s.inscripciones && s.inscripciones.some((i) => i.estado === "retirado"),
          ).length
          const totalInscripciones = students.reduce((sum, s) => {
            return sum + (s.inscripciones ? s.inscripciones.length : 0)
          }, 0)

          setStudentStats({
            total: data.pagination.total,
            inscrito: inscritoCount,
            aprobado: aprobadoCount,
            reprobado: reprobadoCount,
            retirado: retiradoCount,
            totalInscripciones,
          })
        } else {
          console.warn("⚠️ Estructura de datos inesperada:", data)
          setStudentsData({
            students: [],
            pagination: {
              page: 1,
              limit: ITEMS_PER_PAGE,
              total: 0,
              totalPages: 0,
              hasNext: false,
              hasPrev: false,
            },
          })
        }
      } catch (err) {
        console.error("❌ Error cargando estudiantes:", err)
        setError(err.message)
        setStudentsData({
          students: [],
          pagination: {
            page: 1,
            limit: ITEMS_PER_PAGE,
            total: 0,
            totalPages: 0,
            hasNext: false,
            hasPrev: false,
          },
        })
      } finally {
        setLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // Cargar cursos disponibles para inscripción
  const loadAvailableCourses = useCallback(async () => {
    try {
      const coursesData = await fetchCourses({ page: 1, limit: 1000, showAll: false })
      const coursesArray = Array.isArray(coursesData) ? coursesData : coursesData.courses || []
      setAllCourses(coursesArray.filter((c) => c.activo))
    } catch (err) {
      console.error("Error cargando cursos:", err)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Efectos
  useEffect(() => {
    loadAvailableCourses()
    loadStudents(1, "", "todos")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, filterCourse])

  useEffect(() => {
    loadStudents(currentPage, searchTerm, filterCourse)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage])

  useEffect(() => {
    if (currentPage === 1) {
      loadStudents(1, searchTerm, filterCourse)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, filterCourse])

  // Form helpers
  const handleEnrollFormChange = (field, value) => {
    setEnrollFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (enrollFormErrors[field]) {
      setEnrollFormErrors((prev) => ({
        ...prev,
        [field]: null,
      }))
    }
  }

  const validateEnrollForm = () => {
    const errors = {}
    if (!enrollFormData.curso_id) {
      errors.curso_id = "Debe seleccionar un curso"
    }
    if (!enrollFormData.usuario_id) {
      errors.usuario_id = "Debe seleccionar un estudiante"
    }
    setEnrollFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleEnrollSubmit = async (e) => {
    e.preventDefault()
    if (!validateEnrollForm()) return
    setSubmitting(true)
    try {
      await enrollStudentToCourse(enrollFormData.curso_id, enrollFormData)
      setShowEnrollModal(false)
      resetEnrollForm()
      await loadStudents(currentPage, searchTerm, filterCourse)
      if (fromCoursesModal && selectedStudent) {
        const response = await fetchStudents({
          page: 1,
          limit: 1000,
          include_enrollments: true,
        })
        const studentsArray = Array.isArray(response) ? response : response.students || []
        const updatedStudent = studentsArray.find((s) => s.id === selectedStudent.id)
        if (updatedStudent) {
          setSelectedStudent(normalizeStudentData(updatedStudent))
        }
        setShowCoursesModal(true)
        setFromCoursesModal(false)
      }
    } catch (err) {
      console.error("Error inscribiendo estudiante:", err)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const resetEnrollForm = () => {
    setEnrollFormData({
      curso_id: "",
      usuario_id: "",
      estado: "inscrito",
    })
    setEnrollFormErrors({})
  }

  const handleEditEnrollment = (student, enrollment) => {
    setSelectedStudent({ ...student, selectedEnrollment: enrollment })
    setEditFormData({
      estado: enrollment.estado,
      nota_final: enrollment.nota_final || "",
    })
    setShowEditModal(true)
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await updateStudentEnrollment(selectedStudent.selectedEnrollment.id, editFormData)
      setShowEditModal(false)
      await loadStudents(currentPage, searchTerm, filterCourse)
      await updateSelectedStudent()
      if (!showCoursesModal) {
        setSelectedStudent(null)
      }
    } catch (err) {
      console.error("Error actualizando inscripción:", err)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemoveEnrollment = async (enrollmentId) => {
    if (!window.confirm("¿Estás seguro de que quieres remover esta inscripción?")) return
    try {
      await removeStudentFromCourse(enrollmentId)
      await loadStudents(currentPage, searchTerm, filterCourse)
      if (showCoursesModal && selectedStudent) {
        const response = await fetchStudents({
          page: 1,
          limit: 1000,
          include_enrollments: true,
        })
        const studentsArray = Array.isArray(response) ? response : response.students || []
        const updatedStudent = studentsArray.find((s) => s.id === selectedStudent.id)
        if (updatedStudent) {
          setSelectedStudent(normalizeStudentData(updatedStudent))
        }
      }
    } catch (err) {
      console.error("Error removiendo inscripción:", err)
      setError(err.message)
    }
  }

  const handleViewCourses = async (student) => {
    const normalizedStudent = normalizeStudentData(student)
    setSelectedStudent(normalizedStudent)
    setCoursesLoading(true)
    try {
      await getStudentCourses(student.id)
      setShowCoursesModal(true)
    } catch (err) {
      console.error("Error cargando cursos del estudiante:", err)
      setError(err.message)
    } finally {
      setCoursesLoading(false)
    }
  }

  const getStatusColor = (estado) => {
    const colors = {
      inscrito: "#2196F3",
      aprobado: "#4CAF50",
      reprobado: "#f44336",
      retirado: "#FF9800",
    }
    return colors[estado] || "#6c757d"
  }

  const getStatusText = (estado) => {
    const texts = {
      inscrito: "Inscrito",
      aprobado: "Aprobado",
      reprobado: "Reprobado",
      retirado: "Retirado",
    }
    return texts[estado] || estado
  }

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > studentsData.pagination.totalPages) return
    if (newPage === currentPage) return
    setCurrentPage(newPage)
  }

  const clearFilters = () => {
    setSearchTerm("")
    setFilterStatus("todos")
    setFilterCourse("todos")
    setCurrentPage(1)
  }

  if (error && !studentsData.students.length) {
    return (
      <div className="ae-container">
        <style>{styles}</style>
        <div className="ae-errorCard">
          <div className="ae-errorIcon">⚠️</div>
          <h2 className="ae-errorTitle">Error al cargar estudiantes</h2>
          <p className="ae-errorText">{error}</p>
          <button className="ae-btn ae-btn-danger" onClick={() => loadStudents(1, searchTerm, filterCourse)}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="ae-container">
      <style>{styles}</style>

      {/* Header */}
      <div className="ae-headerBlock">
        <Link to="/admin" className="ae-backLink">← Volver al Dashboard</Link>

        <div className="ae-card">
          <div className="ae-hero">
            <div className="ae-heroEmoji">🎓</div>
            <div>
              <h1 className="ae-title">Gestionar Estudiantes</h1>
              <p className="ae-subtitle">Administra estudiantes y sus inscripciones a cursos</p>
            </div>
          </div>

          {error && <div className="ae-alertError">{error}</div>}
        </div>
      </div>

      {/* Filtros y Búsqueda */}
      <div className="ae-card ae-filtersBar">
        <div className="ae-searchWrap">
          <input
            className="ae-input"
            type="text"
            placeholder="🔍 Buscar por nombre, email o código..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button className="ae-clearBtn" onClick={() => setSearchTerm("")} title="Limpiar búsqueda">
              ✕
            </button>
          )}
        </div>

        <select className="ae-select" value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)}>
          <option value="todos">Todos los cursos</option>
          {allCourses.map((course) => (
            <option key={course.id} value={course.id.toString()}>
              {course.codigo_curso} - {course.nombre}
            </option>
          ))}
        </select>

        {(searchTerm || filterCourse !== "todos") && (
          <button className="ae-btn ae-btn-gray" onClick={clearFilters}>Limpiar</button>
        )}

        <button
          className="ae-btn ae-btn-primary ae-btn-plus"
          onClick={() => {
            setFromCoursesModal(false)
            setShowEnrollModal(true)
          }}
        >
          <span>+</span> Inscribir Estudiante
        </button>
      </div>

      {/* Estadísticas - ocultas en móvil */}
      <div className="ae-statsGrid">
        {[
          { label: "Total Estudiantes", value: studentStats.total, icon: "🎓", color: "#2196F3" },
          { label: "Inscritos", value: studentStats.inscrito, icon: "📝", color: "#2196F3" },
          { label: "Aprobados", value: studentStats.aprobado, icon: "✅", color: "#4CAF50" },
          { label: "Reprobados", value: studentStats.reprobado, icon: "❌", color: "#f44336" },
          { label: "Retirados", value: studentStats.retirado, icon: "🚪", color: "#FF9800" },
          { label: "Total Inscripciones", value: studentStats.totalInscripciones, icon: "📚", color: "#795548" },
        ].map((stat, i) => (
          <div key={i} className="ae-statCard" style={{ borderColor: `${stat.color}20` }}>
            <div className="ae-statIcon">{stat.icon}</div>
            <div className="ae-statValue" style={{ color: stat.color }}>{stat.value}</div>
            <div className="ae-statLabel">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Indicador de filtros activos */}
      {(searchTerm || filterCourse !== "todos") && (
        <div className="ae-filterIndicator">
          <span>🔍</span>
          <span>
            Mostrando {studentsData.pagination.total} estudiantes
            {searchTerm && ` con "${searchTerm}"`}
            {filterCourse !== "todos" && ` (curso filtrado)`}
          </span>
        </div>
      )}

      {/* Lista de Estudiantes */}
      {loading ? (
        <LoadingSpinner message="Cargando estudiantes..." />
      ) : (
        <>
          <div className="ae-card ae-tableWrap">
            {/* Header de la tabla (oculto en mobile) */}
            <div className="ae-tableHeader">
              <div>ESTUDIANTE</div>
              <div>CÓDIGO</div>
              <div>ESTADO</div>
              <div>INSCRIPCIONES</div>
              <div>ACCIONES</div>
            </div>

            {/* Filas */}
            {studentsData.students.map((student, index) => {
              const normalizedStudent = normalizeStudentData(student)
              return (
                <div key={student.id} className={`ae-row ${index < studentsData.students.length - 1 ? "ae-rowDivider" : ""}`}>
                  {/* Estudiante */}
                  <div className="ae-col ae-col-student">
                    <div className="ae-avatar">{student.nombres ? student.nombres[0] : "?"}</div>
                    <div>
                      <div className="ae-studentName">{student.nombres} {student.apellidos}</div>
                      <div className="ae-studentEmail">{student.email}</div>
                    </div>
                  </div>

                  {/* Código */}
                  <div className="ae-col">
                    <span className="ae-colLabel">CÓDIGO</span>
                    <div className="ae-code">{student.codigo_institucional}</div>
                  </div>

                  {/* Estado */}
                  <div className="ae-col ae-col-center">
                    <span className="ae-colLabel">ESTADO</span>
                    <span className={`ae-badge ${student.activo ? "ae-badge-green" : "ae-badge-red"}`}>
                      {student.activo ? "Activo" : "Inactivo"}
                    </span>
                  </div>

                  {/* Inscripciones */}
                  <div className="ae-col">
                    <span className="ae-colLabel">INSCRIPCIONES</span>
                    <div className="ae-inscCount">{normalizedStudent.inscripciones.length} cursos</div>
                    {normalizedStudent.inscripciones.length > 0 && (
                      <div className="ae-chips">
                        {normalizedStudent.inscripciones.slice(0, 2).map((enrollment, idx) => (
                          <span
                            key={idx}
                            className="ae-chip"
                            style={{ background: getStatusColor(enrollment.estado) }}
                          >
                            {getStatusText(enrollment.estado)}
                          </span>
                        ))}
                        {normalizedStudent.inscripciones.length > 2 && (
                          <span className="ae-chipMore">+{normalizedStudent.inscripciones.length - 2}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Acciones */}
                  <div className="ae-col ae-actions">
                    <button
                      className="ae-iconBtn ae-iconBtn-blue"
                      title="Reporte del estudiante"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedStudent(student)
                        setShowReportModal(true)
                      }}
                    >
                      📈
                    </button>
                    <button
                      className="ae-iconBtn ae-iconBtn-green"
                      title="Ver cursos del estudiante"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleViewCourses(student)
                      }}
                    >
                      📚
                    </button>
                  </div>
                </div>
              )
            })}

            {/* Vacío */}
            {studentsData.students.length === 0 && !loading && (
              <div className="ae-empty">
                <div className="ae-emptyIcon">🔍</div>
                <h3 className="ae-emptyTitle">No se encontraron estudiantes</h3>
                <p className="ae-emptyText">
                  {searchTerm || filterCourse !== "todos"
                    ? "Intenta cambiar los filtros de búsqueda"
                    : "No hay estudiantes disponibles"}
                </p>
                {(searchTerm || filterCourse !== "todos") && (
                  <button className="ae-btn ae-btn-primary" onClick={clearFilters}>Limpiar filtros</button>
                )}
              </div>
            )}
          </div>

          {/* Paginación */}
          {studentsData.pagination.totalPages > 1 && (
            <div className="ae-card ae-pagination">
              <div className="ae-pageInfo">
                Mostrando {studentsData.students.length} de {studentsData.pagination.total} estudiantes
                <br />
                Página {currentPage} de {studentsData.pagination.totalPages}
              </div>
              <div className="ae-pageControls">
                <button
                  className="ae-pageBtn"
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(1)}
                  title="Primera página"
                >⏮️</button>

                <button
                  className="ae-pageBtnText"
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >← Anterior</button>

                {Array.from({ length: Math.min(5, studentsData.pagination.totalPages) }, (_, i) => {
                  let pageNum
                  const totalPages = studentsData.pagination.totalPages
                  if (totalPages <= 5) pageNum = i + 1
                  else if (currentPage <= 3) pageNum = i + 1
                  else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i
                  else pageNum = currentPage - 2 + i

                  return (
                    <button
                      key={pageNum}
                      className={`ae-pageNum ${pageNum === currentPage ? "ae-pageNumActive" : ""}`}
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </button>
                  )
                })}

                <button
                  className="ae-pageBtnText"
                  disabled={currentPage >= studentsData.pagination.totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >Siguiente →</button>

                <button
                  className="ae-pageBtn"
                  disabled={currentPage >= studentsData.pagination.totalPages}
                  onClick={() => handlePageChange(studentsData.pagination.totalPages)}
                  title="Última página"
                >⏭️</button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Reporte Estudiante */}
      {showReportModal && selectedStudent && (
        <StudentReportModal
          isOpen={showReportModal}
          onClose={() => {
            setShowReportModal(false)
            setSelectedStudent(null)
          }}
          student={selectedStudent}
        />
      )}

      {/* Modal Inscribir Estudiante */}
      {showEnrollModal && (
        <EnrollStudentModal
          show={showEnrollModal}
          onClose={() => {
            setShowEnrollModal(false)
            resetEnrollForm()
            if (fromCoursesModal && selectedStudent) {
              setShowCoursesModal(true)
              setFromCoursesModal(false)
            }
          }}
          onSubmit={handleEnrollSubmit}
          formData={enrollFormData}
          formErrors={enrollFormErrors}
          onFormChange={handleEnrollFormChange}
          submitting={submitting}
          allStudents={studentsData.students}
          allCourses={allCourses}
          getAvailableCoursesForStudent={getAvailableCoursesForStudent}
          fromCoursesModal={fromCoursesModal}
        />
      )}

      {/* Modal Editar Inscripción */}
      {showEditModal && selectedStudent && (
        <EditEnrollmentModal
          show={showEditModal}
          student={selectedStudent}
          onClose={() => {
            setShowEditModal(false)
            setSelectedStudent(null)
          }}
          onSubmit={handleEditSubmit}
          formData={editFormData}
          onFormChange={(field, value) => setEditFormData((prev) => ({ ...prev, [field]: value }))}
          submitting={submitting}
        />
      )}

      {/* Modal Ver Cursos del Estudiante */}
      {showCoursesModal && selectedStudent && (
        <StudentCoursesModal
          show={showCoursesModal}
          student={selectedStudent}
          onClose={() => {
            setShowCoursesModal(false)
            setSelectedStudent(null)
          }}
          onEnrollToCourse={() => {
            setEnrollFormData({
              curso_id: "",
              usuario_id: selectedStudent.id,
              estado: "inscrito",
            })
            setFromCoursesModal(true)
            setShowEnrollModal(true)
            setShowCoursesModal(false)
          }}
          onEditEnrollment={handleEditEnrollment}
          onRemoveEnrollment={handleRemoveEnrollment}
          coursesLoading={coursesLoading}
          getStatusColor={getStatusColor}
          getStatusText={getStatusText}
        />
      )}
    </div>
  )
}

/* ---------- Modales ---------- */
const EnrollStudentModal = ({
  show,
  onClose,
  onSubmit,
  formData,
  formErrors,
  onFormChange,
  submitting,
  allStudents,
  getAvailableCoursesForStudent,
  fromCoursesModal,
}) => {
  if (!show) return null
  return (
    <div className="ae-modalOverlay">
      <div className="ae-modal">
        <div className="ae-modalHeader">
          <h2 className="ae-modalTitle">Inscribir Estudiante a Curso</h2>
          <button className="ae-modalClose" onClick={onClose}>×</button>
        </div>

        <form onSubmit={onSubmit}>
          <div className="ae-formGroup">
            <label className="ae-label">Estudiante *</label>
            <select
              className={`ae-select ${formErrors.usuario_id ? "ae-inputError" : ""} ${fromCoursesModal ? "ae-disabled" : ""}`}
              value={formData.usuario_id}
              onChange={(e) => onFormChange("usuario_id", e.target.value)}
              disabled={fromCoursesModal}
              required
            >
              <option value="">Seleccionar estudiante...</option>
              {allStudents.filter((s) => s.activo).map((student) => (
                <option key={student.id} value={student.id}>
                  {student.nombres} {student.apellidos} - {student.email}
                </option>
              ))}
            </select>
            {formErrors.usuario_id && <div className="ae-fieldError">{formErrors.usuario_id}</div>}
            {fromCoursesModal && <div className="ae-helpInfo">🔒 Estudiante pre-seleccionado desde el modal de cursos</div>}
          </div>

          <div className="ae-formGroup">
            <label className="ae-label">Curso *</label>
            <select
              className={`ae-select ${formErrors.curso_id ? "ae-inputError" : ""}`}
              value={formData.curso_id}
              onChange={(e) => onFormChange("curso_id", e.target.value)}
              required
              disabled={!formData.usuario_id}
            >
              <option value="">
                {!formData.usuario_id ? "Primero seleccione un estudiante..." : "Seleccionar curso disponible..."}
              </option>
              {formData.usuario_id &&
                getAvailableCoursesForStudent(formData.usuario_id).map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.codigo_curso} - {course.nombre}
                  </option>
                ))}
            </select>
            {formErrors.curso_id && <div className="ae-fieldError">{formErrors.curso_id}</div>}

            {formData.usuario_id && getAvailableCoursesForStudent(formData.usuario_id).length === 0 && (
              <div className="ae-helpWarn">⚠️ Este estudiante ya está inscrito en todos los cursos disponibles</div>
            )}
            {formData.usuario_id && getAvailableCoursesForStudent(formData.usuario_id).length > 0 && (
              <div className="ae-helpOk">
                ✅ {getAvailableCoursesForStudent(formData.usuario_id).length} cursos disponibles para inscripción
              </div>
            )}
          </div>

          <div className="ae-formGroup">
            <label className="ae-label">Estado de Inscripción</label>
            <select
              className="ae-select"
              value={formData.estado}
              onChange={(e) => onFormChange("estado", e.target.value)}
            >
              <option value="inscrito">Inscrito</option>
              <option value="aprobado">Aprobado</option>
              <option value="reprobado">Reprobado</option>
              <option value="retirado">Retirado</option>
            </select>
          </div>

          <div className="ae-modalActions">
            <button type="button" className="ae-btn ae-btn-outline" onClick={onClose} disabled={submitting}>Cancelar</button>
            <button
              type="submit"
              className={`ae-btn ae-btn-primary ${formData.usuario_id && getAvailableCoursesForStudent(formData.usuario_id).length === 0 ? "ae-btn-disabled" : ""}`}
              disabled={submitting || (formData.usuario_id && getAvailableCoursesForStudent(formData.usuario_id).length === 0)}
            >
              {submitting ? "Inscribiendo..." : "Inscribir"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const EditEnrollmentModal = ({ show, student, onClose, onSubmit, formData, onFormChange, submitting }) => {
  if (!show || !student) return null
  return (
    <div className="ae-modalOverlay">
      <div className="ae-modal">
        <div className="ae-modalHeader">
          <h2 className="ae-modalTitle">Editar Inscripción</h2>
          <button className="ae-modalClose" onClick={onClose}>×</button>
        </div>

        <div className="ae-stuInfoBox">
          <div className="ae-stuName">Estudiante: {student.nombres} {student.apellidos}</div>
          <div className="ae-stuSub">Curso: {student.selectedEnrollment?.curso_nombre}</div>
        </div>

        <form onSubmit={onSubmit}>
          <div className="ae-formGroup">
            <label className="ae-label">Estado de Inscripción</label>
            <select
              className="ae-select"
              value={formData.estado}
              onChange={(e) => onFormChange("estado", e.target.value)}
            >
              <option value="inscrito">Inscrito</option>
              <option value="aprobado">Aprobado</option>
              <option value="reprobado">Reprobado</option>
              <option value="retirado">Retirado</option>
            </select>
          </div>

          <div className="ae-formGroup">
            <label className="ae-label">Nota Final (0-100)</label>
            <input
              className="ae-input"
              type="number"
              min="0"
              max="100"
              step="0.01"
              placeholder="Ejemplo: 85.50"
              value={formData.nota_final}
              onChange={(e) => onFormChange("nota_final", e.target.value)}
            />
          </div>

          <div className="ae-modalActions">
            <button type="button" className="ae-btn ae-btn-outline" onClick={onClose} disabled={submitting}>Cancelar</button>
            <button type="submit" className="ae-btn ae-btn-success" disabled={submitting}>
              {submitting ? "Actualizando..." : "Actualizar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const StudentCoursesModal = ({
  show,
  student,
  onClose,
  onEnrollToCourse,
  onEditEnrollment,
  onRemoveEnrollment,
  coursesLoading,
  getStatusColor,
  getStatusText,
}) => {
  if (!show || !student) return null
  return (
    <div className="ae-modalOverlay">
      <div className="ae-modal ae-modal-lg">
        <div className="ae-modalHeader">
          <h2 className="ae-modalTitle">
            <span className="ae-titleEmoji">🎓</span>
            Cursos de {student.nombres} {student.apellidos}
          </h2>
          <button className="ae-btn ae-btn-success ae-btn-sm" onClick={onEnrollToCourse}>
            <span className="ae-btnPlus">+</span> Inscribir a Curso
          </button>
        </div>

        {coursesLoading ? (
          <LoadingSpinner message="Cargando cursos..." />
        ) : (
          <>
            {student.inscripciones && student.inscripciones.length > 0 ? (
              <div className="ae-coursesList">
                {student.inscripciones.map((enrollment) => (
                  <div key={enrollment.id} className="ae-courseItem">
                    <div className="ae-courseTop">
                      <div>
                        <h3 className="ae-courseTitle">{enrollment.curso_nombre}</h3>
                        <p className="ae-courseCode">Código: {enrollment.curso_codigo}</p>
                      </div>
                      <div className="ae-courseBadges">
                        <span className="ae-badge" style={{ background: getStatusColor(enrollment.estado) }}>
                          {getStatusText(enrollment.estado)}
                        </span>
                        {enrollment.nota_final && <span className="ae-badge ae-badge-slate">Nota: {enrollment.nota_final}</span>}
                      </div>
                    </div>

                    <div className="ae-courseDates">
                      Inscrito el: {new Date(enrollment.fecha_inscripcion).toLocaleDateString()}
                      {enrollment.fecha_estado !== enrollment.fecha_inscripcion && (
                        <span> • Estado actualizado: {new Date(enrollment.fecha_estado).toLocaleDateString()}</span>
                      )}
                    </div>

                    <div className="ae-courseActions">
                      <button className="ae-btn ae-btn-primary ae-btn-sm" onClick={() => onEditEnrollment(student, enrollment)}>
                        ✏️ Editar
                      </button>
                      <button className="ae-btn ae-btn-danger ae-btn-sm" onClick={() => onRemoveEnrollment(enrollment.id)}>
                        🗑️ Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ae-empty">
                <div className="ae-emptyIcon">🎓</div>
                <h3 className="ae-emptyTitle">No tiene cursos inscritos</h3>
                <p className="ae-emptyText">Este estudiante aún no está inscrito en ningún curso</p>
                <button className="ae-btn ae-btn-success" onClick={onEnrollToCourse}>
                  <span className="ae-btnPlus">+</span> Inscribir Primer Curso
                </button>
              </div>
            )}
          </>
        )}

        <div className="ae-modalFooter">
          <button className="ae-btn ae-btn-outline" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  )
}

const styles = `
/* ====== Layout base ====== */
.ae-container{padding:40px 20px;max-width:1400px;margin:0 auto;min-height:100vh;background:#f8f9fa}
@media (max-width:768px){.ae-container{padding:24px 14px}}

/* ====== Cards / Blocks ====== */
.ae-card{background:#fff;border-radius:20px;box-shadow:0 8px 32px rgba(0,0,0,.08);border:1px solid rgba(0,0,0,.05)}
.ae-headerBlock{margin-bottom:32px}
.ae-hero{display:flex;align-items:center;gap:16px;padding:32px}
.ae-heroEmoji{font-size:3rem}
.ae-title{font-size:2.2rem;color:#2196F3;margin:0 0 8px;font-weight:800}
.ae-subtitle{margin:0;font-size:1.1rem;color:#6c757d}

/* ====== Back link & alerts ====== */
.ae-backLink{text-decoration:none;color:#6c757d;font-size:14px;font-weight:500;display:flex;align-items:center;gap:8px;margin-bottom:16px}
.ae-alertError{background:#ffebee;border:1px solid #f44336;color:#d32f2f;padding:12px 16px;border-radius:8px;margin-top:16px}

/* ====== Filters bar ====== */
.ae-filtersBar{padding:24px;margin-bottom:24px;display:flex;gap:20px;align-items:center;flex-wrap:wrap}
.ae-searchWrap{flex:1;min-width:260px;position:relative}
.ae-input{width:100%;padding:12px 16px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;transition:border-color .2s}
.ae-input:focus{border-color:#2196F3}
.ae-clearBtn{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;font-size:18px;cursor:pointer;color:#6c757d;padding:4px}
.ae-select{padding:12px 16px;border:2px solid #e9ecef;border-radius:12px;font-size:16px;outline:none;min-width:200px;cursor:pointer;background:#fff}
.ae-btn{border:none;border-radius:12px;padding:12px 24px;font-size:16px;font-weight:600;cursor:pointer;transition:transform .15s, box-shadow .15s}
.ae-btn:disabled{opacity:.6;cursor:not-allowed}
.ae-btn:hover{transform:translateY(-1px)}
.ae-btn-primary{background:linear-gradient(135deg,#2196F3,#1976D2);color:#fff}
.ae-btn-success{background:linear-gradient(135deg,#4CAF50,#2E7D32);color:#fff}
.ae-btn-danger{background:linear-gradient(135deg,#f44336,#d32f2f);color:#fff}
.ae-btn-gray,.ae-btn-outline{background:#fff;color:#6c757d;border:2px solid #e9ecef}
.ae-btn-plus{display:flex;align-items:center;gap:8px}
.ae-btn-sm{padding:8px 14px;border-radius:8px;font-size:14px}
.ae-btn-disabled{background:#ccc !important}

/* ====== Stats grid (oculto en mobile) ====== */
.ae-statsGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin-bottom:24px}
@media (max-width:768px){.ae-statsGrid{display:none}}
.ae-statCard{background:#fff;padding:16px;border-radius:12px;box-shadow:0 4px 15px rgba(0,0,0,.08);text-align:center;border:2px solid #0000}
.ae-statIcon{font-size:1.8rem;margin-bottom:6px}
.ae-statValue{font-size:1.4rem;font-weight:700}
.ae-statLabel{font-size:.85rem;color:#6c757d}

/* ====== Filter indicator ====== */
.ae-filterIndicator{background:#e3f2fd;border:1px solid #2196f3;border-radius:8px;padding:12px 16px;margin-bottom:16px;display:flex;align-items:center;gap:12px;font-size:14px;color:#1976d2}

/* ====== Table / List ====== */
.ae-tableWrap{overflow:hidden}
.ae-tableHeader{background:linear-gradient(135deg,#2196F3,#1976D2);color:#fff;padding:20px 24px;display:grid;grid-template-columns:1fr 200px 150px 200px 120px;gap:16px;align-items:center;font-weight:600;font-size:14px}
@media (max-width:992px){.ae-tableHeader{grid-template-columns:1fr 140px 120px 160px 100px}}
@media (max-width:768px){.ae-tableHeader{display:none}}
.ae-row{padding:20px 24px;display:grid;grid-template-columns:1fr 200px 150px 200px 120px;gap:16px;align-items:center;transition:background .15s}
.ae-row:hover{background:#f8f9fa}
@media (max-width:992px){.ae-row{grid-template-columns:1fr 140px 120px 160px 100px}}
@media (max-width:768px){
  .ae-row{grid-template-columns:1fr;border:1px solid #f0f0f0;border-radius:12px;margin:12px; padding:16px;background:#fff}
}
.ae-rowDivider{border-bottom:1px solid #f0f0f0}
@media (max-width:768px){.ae-rowDivider{border-bottom:none}}

.ae-col{display:flex;flex-direction:column;gap:6px}
.ae-col-student{display:flex;align-items:center;gap:12px}
.ae-col-center{display:flex;align-items:center;gap:8px}
.ae-colLabel{display:none;font-size:12px;color:#6c757d}
@media (max-width:768px){.ae-colLabel{display:block}}

.ae-avatar{width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#2196F3,#1976D2);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:600;font-size:18px}
.ae-studentName{font-weight:600;color:#2c3e50;font-size:16px}
.ae-studentEmail{color:#6c757d;font-size:14px}
.ae-code{background:#f8f9fa;padding:8px 12px;border-radius:8px;font-size:14px;font-weight:600;color:#495057;text-align:center}
.ae-badge{color:#fff;padding:6px 12px;border-radius:20px;font-size:12px;font-weight:600;display:inline-block}
.ae-badge-green{background:#4CAF50}
.ae-badge-red{background:#f44336}
.ae-badge-slate{background:#607D8B}
.ae-inscCount{font-weight:600;color:#2c3e50}
.ae-chips{display:flex;gap:4px;flex-wrap:wrap}
.ae-chip{color:#fff;padding:2px 6px;border-radius:10px;font-size:10px;font-weight:600}
.ae-chipMore{color:#6c757d;font-size:10px;padding:2px 6px}
.ae-actions{display:flex;gap:8px;justify-content:center}
.ae-iconBtn{border:none;padding:8px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;transition:transform .15s}
.ae-iconBtn:hover{transform:translateY(-1px)}
.ae-iconBtn-blue{background:linear-gradient(135deg,#1976D2,#1565C0);color:#fff}
.ae-iconBtn-green{background:linear-gradient(135deg,#4CAF50,#2E7D32);color:#fff}

/* ====== Empty state ====== */
.ae-empty{padding:60px 20px;text-align:center;color:#6c757d}
.ae-emptyIcon{font-size:3rem;margin-bottom:16px}
.ae-emptyTitle{margin:0 0 8px;color:#2c3e50}
.ae-emptyText{margin:0 0 16px}

/* ====== Pagination ====== */
.ae-pagination{padding:20px;margin-top:24px;display:flex;justify-content:space-between;align-items:center}
@media (max-width:768px){.ae-pagination{flex-direction:column;gap:14px;align-items:flex-start}}
.ae-pageInfo{color:#6c757d;font-size:14px}
.ae-pageControls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ae-pageBtn{padding:8px 12px;border:1px solid #e9ecef;border-radius:6px;background:#fff;font-size:14px;cursor:pointer}
.ae-pageBtn[disabled]{opacity:.5;cursor:not-allowed;background:#f8f9fa}
.ae-pageBtnText{padding:8px 16px;border:1px solid #e9ecef;border-radius:6px;background:#fff;cursor:pointer}
.ae-pageBtnText[disabled]{opacity:.5;cursor:not-allowed;background:#f8f9fa}
.ae-pageNum{padding:8px 12px;border:1px solid #e9ecef;border-radius:6px;background:#fff;cursor:pointer}
.ae-pageNumActive{background:#2196F3;color:#fff;font-weight:700}

/* ====== Error Page ====== */
.ae-errorCard{background:#fff;padding:40px;border-radius:20px;box-shadow:0 8px 32px rgba(0,0,0,.1);border:2px solid #f44336;max-width:700px;margin:40px auto;text-align:center}
.ae-errorIcon{font-size:4rem;margin-bottom:20px}
.ae-errorTitle{color:#f44336;margin:0 0 16px}
.ae-errorText{color:#6c757d;margin:0 0 24px}

/* ====== Modal ====== */
.ae-modalOverlay{position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:1100;padding:20px}
.ae-modal{background:#fff;border-radius:16px;padding:32px;max-width:500px;width:100%;max-height:90vh;overflow:auto}
.ae-modal-lg{max-width:900px}
.ae-modalHeader{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;gap:12px}
.ae-modalTitle{margin:0;color:#2c3e50;display:flex;align-items:center;gap:12px}
.ae-titleEmoji{font-size:1.5rem}
.ae-modalClose{background:none;border:none;font-size:24px;cursor:pointer;color:#6c757d}
.ae-modalFooter{display:flex;justify-content:flex-end;gap:12px;margin-top:24px}

/* ====== Form ====== */
.ae-formGroup{margin-bottom:20px}
.ae-label{display:block;margin-bottom:8px;font-weight:600;color:#2c3e50}
.ae-inputError{border-color:#f44336 !important}
.ae-fieldError{color:#f44336;font-size:14px;margin-top:4px}
.ae-helpInfo{color:#2196F3;font-size:12px;margin-top:4px}
.ae-helpWarn{color:#ff9800;font-size:14px;margin-top:4px}
.ae-helpOk{color:#4caf50;font-size:12px;margin-top:4px}
.ae-modalActions{display:flex;gap:12px}
.ae-disabled{background:#f8f9fa;color:#6c757d;cursor:not-allowed}

/* ====== Student info in edit modal ====== */
.ae-stuInfoBox{margin-bottom:20px;padding:16px;background:#f8f9fa;border-radius:8px}
.ae-stuName{font-weight:600;color:#2c3e50}
.ae-stuSub{color:#6c757d;font-size:14px}

/* ====== Courses list in courses modal ====== */
.ae-coursesList{display:grid;gap:16px}
.ae-courseItem{border:1px solid #e9ecef;border-radius:12px;padding:20px;background:#fff}
.ae-courseTop{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px}
@media (max-width:600px){.ae-courseTop{flex-direction:column;align-items:flex-start}}
.ae-courseTitle{margin:0;color:#2c3e50;font-size:1.2rem}
.ae-courseCode{margin:4px 0;color:#6c757d;font-size:.9rem}
.ae-courseBadges{display:flex;gap:8px;align-items:center}
.ae-courseDates{font-size:.85rem;color:#6c757d;margin-bottom:16px}
.ae-courseActions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
`

export default AdminEstudiantes
