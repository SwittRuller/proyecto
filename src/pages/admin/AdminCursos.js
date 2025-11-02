"use client"

// pages/admin/AdminCursos.jsx - Versión con búsqueda completamente frontend
import { useState, useEffect, useCallback, useMemo } from "react"
import { Link } from "react-router-dom"
import { useFuncion } from "../../context/FuncionContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import { limitAndValidate, validateTextFields } from "../../utils/formFieldRules.js"

const AdminCursos = () => {
  // ====== CURSOS (filtros y estados globales) ======
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("todos")
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 20

  // ====== MODALES ======
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showStudentsModal, setShowStudentsModal] = useState(false)
  const [showParaTodosConfirm, setShowParaTodosConfirm] = useState(false)

  // ====== CURSO SELECCIONADO / ERRORES / LOADING ======
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Para el modal de "Curso para todos"
  const [nextParaTodosValue, setNextParaTodosValue] = useState(false)

  // ====== DATA GENERAL ======
  const [allCourses, setAllCourses] = useState([]) // Todos los cursos del backend
  const [courseStats, setCourseStats] = useState({
    total: 0,
    active: 0,
    totalStudents: 0,
    averageStudents: 0,
  })

  // ====== FORMULARIO CREAR/EDITAR CURSO ======
  const [formData, setFormData] = useState({
    codigo_curso: "",
    nombre: "",
    descripcion: "",
    porcentaje_minimo_examen: 70,
    activo: true,
    para_todos: false,
    tipo: "regular",
  })
  const [formErrors, setFormErrors] = useState({
    codigo_curso: "",
    nombre: "",
    descripcion: "",
    tipo: "",
    porcentaje_minimo_examen: ""
  })
  const [submitting, setSubmitting] = useState(false)

  // ====== ESTUDIANTES DEL CURSO (MODAL) ======
  const [courseStudents, setCourseStudents] = useState([])
  const [studentsLoading, setStudentsLoading] = useState(false)

  // búsqueda/paginación local dentro del modal de estudiantes
  const [studentsSearchTerm, setStudentsSearchTerm] = useState("")
  const [studentsPage, setStudentsPage] = useState(1)
  const STUDENTS_PER_PAGE = 10

  // ====== API / CONTEXT ======
  const { fetchCourses, createCourse, updateCourse, deleteCourse, getCourseStudents } = useFuncion()

  // -------------------------------------------------
  // CARGAR TODOS LOS CURSOS UNA SOLA VEZ
  // -------------------------------------------------
  const loadAllCourses = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await fetchCourses({ page: 1, limit: 1000, showAll: true })
      const coursesArray = Array.isArray(data) ? data : data.courses || []
      setAllCourses(coursesArray)

      const activeCount = coursesArray.filter((c) => c.activo).length
      const totalStudents = coursesArray.reduce((sum, c) => {
        const students = Number.parseInt(c.total_estudiantes) || 0
        return sum + students
      }, 0)

      setCourseStats({
        total: coursesArray.length,
        active: activeCount,
        totalStudents,
        averageStudents:
          coursesArray.length > 0
            ? Math.round(totalStudents / coursesArray.length)
            : 0,
      })
    } catch (err) {
      console.error("Error cargando cursos:", err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [fetchCourses])

  // -------------------------------------------------
  // FILTRADO LOCAL DE CURSOS
  // -------------------------------------------------
  const getFilteredCourses = useCallback(() => {
    let filtered = [...allCourses]

    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim()
      filtered = filtered.filter((course) => {
        return (
          course.nombre.toLowerCase().includes(searchLower) ||
          course.codigo_curso.toLowerCase().includes(searchLower) ||
          (course.descripcion &&
            course.descripcion.toLowerCase().includes(searchLower)) ||
          (course.docentes_principales &&
            course.docentes_principales.toLowerCase().includes(searchLower))
        )
      })
    }

    if (filterStatus !== "todos") {
      if (filterStatus === "activo")
        filtered = filtered.filter((course) => course.activo)
      else if (filterStatus === "inactivo")
        filtered = filtered.filter((course) => !course.activo)
    }

    return filtered
  }, [allCourses, searchTerm, filterStatus])

  // -------------------------------------------------
  // PAGINACIÓN LOCAL DE CURSOS
  // -------------------------------------------------
  const getPaginatedCourses = useCallback(() => {
    const filtered = getFilteredCourses()
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE)
    const validPage = Math.min(
      Math.max(1, currentPage),
      Math.max(1, totalPages)
    )

    // clamp visual (sin forzar setState aquí para evitar loops)
    const startIndex = (validPage - 1) * ITEMS_PER_PAGE
    const endIndex = startIndex + ITEMS_PER_PAGE
    const paginatedCourses = filtered.slice(startIndex, endIndex)

    return {
      courses: paginatedCourses,
      pagination: {
        page: validPage,
        limit: ITEMS_PER_PAGE,
        total: filtered.length,
        totalPages: totalPages,
        hasNext: validPage < totalPages,
        hasPrev: validPage > 1,
      },
    }
  }, [getFilteredCourses, currentPage])

  // Datos paginados actuales de cursos
  const { courses: displayCourses, pagination } = getPaginatedCourses()

  // -------------------------------------------------
  // EFFECTS
  // -------------------------------------------------
  useEffect(() => {
    loadAllCourses()
  }, [loadAllCourses])

  // Resetear página de cursos cuando cambian los filtros
  useEffect(() => {
    if (currentPage !== 1) setCurrentPage(1)
  }, [searchTerm, filterStatus, currentPage])

  // Bloquear scroll body si algún modal está abierto
  useEffect(() => {
    const anyModalOpen =
      showAddModal || showEditModal || showStudentsModal || showParaTodosConfirm
    if (anyModalOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [showAddModal, showEditModal, showStudentsModal, showParaTodosConfirm])

  // Cuando se cambia el término de búsqueda interno del modal estudiantes,
  // volvemos siempre a la página 1
  useEffect(() => {
    setStudentsPage(1)
  }, [studentsSearchTerm])

  // -------------------------------------------------
  // HANDLERS FORM CURSO
  // -------------------------------------------------
  function handleFormChange(field, rawValue) {
    const newData = { ...formData }
    const newErrors = { ...formErrors }

    // Campos de texto con límite centralizado
    if (
      field === "codigo_curso" ||
      field === "nombre" ||
      field === "descripcion"
    ) {
      const { value, error } = limitAndValidate(field, rawValue)
      newData[field] = value
      newErrors[field] = error || ""
    }
    // porcentaje mínimo examen
    else if (field === "porcentaje_minimo_examen") {
      const n = Number(rawValue)
      newData[field] = n
      newErrors.porcentaje_minimo_examen =
        isNaN(n) || n < 0 || n > 100
          ? "Debe ser un número entre 0 y 100"
          : ""
    }
    // tipo
    else if (field === "tipo") {
      newData[field] = rawValue
      newErrors.tipo = !rawValue ? "Selecciona un tipo" : ""
    }
    // checkboxes / otros
    else {
      newData[field] = rawValue
    }

    setFormData(newData)
    setFormErrors(newErrors)
  }

  const validateForm = () => {
    // 1. Validar los campos de texto comunes usando el helper
    const textErrors = validateTextFields({
      codigo_curso: formData.codigo_curso,
      nombre: formData.nombre,
      descripcion: formData.descripcion,
    })

    // 2. Validaciones específicas
    const finalErrors = { ...textErrors }

    if (!["regular", "examen_solo"].includes(formData.tipo)) {
      finalErrors.tipo = "Selecciona un tipo de curso válido"
    }

    const n = Number(formData.porcentaje_minimo_examen)
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      finalErrors.porcentaje_minimo_examen =
        "El porcentaje debe estar entre 0 y 100"
    }

    if (typeof formData.activo !== "boolean") {
      finalErrors.activo = "El estado activo/inactivo es inválido"
    }

    setFormErrors(finalErrors)

    // true si NO hay errores con mensaje
    return Object.values(finalErrors).filter(Boolean).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return
    setSubmitting(true)
    try {
      if (selectedCourse) {
        await updateCourse(selectedCourse.id, formData)
      } else {
        await createCourse(formData)
      }
      setShowAddModal(false)
      setShowEditModal(false)
      resetForm()
      await loadAllCourses()
    } catch (err) {
      console.error("Error guardando curso:", err)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setFormData({
      codigo_curso: "",
      nombre: "",
      descripcion: "",
      porcentaje_minimo_examen: 70,
      activo: true,
      para_todos: false,
      tipo: "regular",
    })
    setFormErrors({})
    setSelectedCourse(null)
  }

  const handleEdit = (course) => {
    setSelectedCourse(course)
    setFormData({
      codigo_curso: course.codigo_curso,
      nombre: course.nombre,
      descripcion: course.descripcion || "",
      porcentaje_minimo_examen: course.porcentaje_minimo_examen || 70,
      activo: course.activo || false,
      para_todos: Boolean(course.para_todos),
      tipo: course.tipo || "regular",
    })
    setShowEditModal(true)
  }

  const handleDelete = async (courseId) => {
    if (!window.confirm("¿Estás seguro de que quieres eliminar este curso?"))
      return
    try {
      await deleteCourse(courseId)
      await loadAllCourses()
    } catch (err) {
      console.error("Error eliminando curso:", err)
      setError(err.message)
    }
  }

  // -------------------------------------------------
  // HANDLERS MODAL ESTUDIANTES
  // -------------------------------------------------
  const handleViewStudents = async (course) => {
    setSelectedCourse(course)
    setStudentsLoading(true)
    setStudentsSearchTerm("")
    setStudentsPage(1)

    try {
      // Puedes subir el limit si quieres precargar más para filtrar localmente
      const studentsData = await getCourseStudents(course.id, {
        page: 1,
        limit: 50,
      })
      setCourseStudents(studentsData || [])
      setShowStudentsModal(true)
    } catch (err) {
      console.error("Error cargando estudiantes:", err)
      setError(err.message)
    } finally {
      setStudentsLoading(false)
    }
  }

  const handleCloseStudentsModal = () => {
    setShowStudentsModal(false)
    setSelectedCourse(null)
    setCourseStudents([])
    setStudentsSearchTerm("")
    setStudentsPage(1)
  }

  // Filtro local de estudiantes (modal)
  const filteredStudents = useMemo(() => {
    if (!studentsSearchTerm.trim()) return courseStudents
    const s = studentsSearchTerm.toLowerCase().trim()
    return courseStudents.filter((st) => {
      const fullName = `${st.nombres || ""} ${st.apellidos || ""}`.toLowerCase()
      const email = (st.email || "").toLowerCase()
      const code = (st.codigo_institucional || "").toLowerCase()
      const estado = (st.estado || "").toLowerCase()
      return (
        fullName.includes(s) ||
        email.includes(s) ||
        code.includes(s) ||
        estado.includes(s)
      )
    })
  }, [courseStudents, studentsSearchTerm])

  // Paginación local de estudiantes
  const studPagination = useMemo(() => {
    const total = filteredStudents.length
    const totalPages = Math.ceil(total / STUDENTS_PER_PAGE) || 1
    const page = Math.min(Math.max(1, studentsPage), totalPages)

    const start = (page - 1) * STUDENTS_PER_PAGE
    const end = start + STUDENTS_PER_PAGE
    const slice = filteredStudents.slice(start, end)

    return {
      data: slice,
      page,
      total,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
    }
  }, [filteredStudents, studentsPage])

  const handleStudentsPageChange = (newPage) => {
    setStudentsPage(newPage)
  }

  // -------------------------------------------------
  // HELPERS VISUALES
  // -------------------------------------------------
  const getStatusColor = (estado) => (estado ? "#4CAF50" : "#f44336")
  const getStatusText = (estado) => (estado ? "Activo" : "Inactivo")
  const handlePageChange = (newPage) => setCurrentPage(newPage)
  const clearSearch = () => {
    setSearchTerm("")
    setFilterStatus("todos")
  }

  // -------------------------------------------------
  // RENDER (return)
  // -------------------------------------------------
  if (error && !allCourses.length) {
    return (
      <div
        style={{
          padding: "40px 20px",
          maxWidth: "1400px",
          margin: "0 auto",
          textAlign: "center",
        }}
      >
        <div
          style={{
            background: "white",
            padding: "40px",
            borderRadius: "20px",
            boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
            border: "2px solid #f44336",
          }}
        >
          <div style={{ fontSize: "4rem", marginBottom: "20px" }}>⚠️</div>
          <h2 style={{ color: "#f44336", marginBottom: "16px" }}>
            Error al cargar cursos
          </h2>
          <p style={{ color: "#6c757d", marginBottom: "24px" }}>{error}</p>
          <button
            onClick={() => loadAllCourses()}
            style={{
              background: "#f44336",
              color: "white",
              border: "none",
              padding: "12px 24px",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "1rem",
              fontWeight: "600",
            }}
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        padding: "40px 20px",
        maxWidth: "1400px",
        margin: "0 auto",
        minHeight: "100vh",
        background: "#f8f9fa",
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <Link
          to="/admin"
          style={{
            textDecoration: "none",
            color: "#6c757d",
            fontSize: "14px",
            fontWeight: "500",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "16px",
          }}
        >
          ← Volver al Dashboard
        </Link>
        <div
          style={{
            background: "white",
            padding: "32px",
            borderRadius: "20px",
            boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
            border: "1px solid rgba(0, 0, 0, 0.05)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              marginBottom: "16px",
            }}
          >
            <div style={{ fontSize: "3rem" }}>📚</div>
            <div>
              <h1
                style={{
                  fontSize: "2.2rem",
                  color: "#2E7D32",
                  marginBottom: "8px",
                  fontWeight: "800",
                }}
              >
                Gestionar Cursos
              </h1>
              <p
                style={{
                  color: "#6c757d",
                  margin: 0,
                  fontSize: "1.1rem",
                }}
              >
                Crea, edita y organiza cursos y contenido educativo
              </p>
            </div>
          </div>
          {error && (
            <div
              style={{
                background: "#ffebee",
                border: "1px solid #f44336",
                color: "#d32f2f",
                padding: "12px 16px",
                borderRadius: "8px",
                marginTop: "16px",
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>

      {/* Filtros y Búsqueda */}
      <div
        style={{
          background: "white",
          padding: "24px",
          borderRadius: "16px",
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.1)",
          marginBottom: "24px",
          display: "flex",
          gap: "20px",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: 1, minWidth: "300px", position: "relative" }}>
          <input
            type="text"
            placeholder="🔍 Buscar por nombre, código o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: "100%",
              padding: "12px 16px",
              paddingRight: searchTerm ? "40px" : "16px",
              border: "2px solid #e9ecef",
              borderRadius: "12px",
              fontSize: "16px",
              outline: "none",
              transition: "all 0.3s ease",
              boxSizing: "border-box",
            }}
            onFocus={(e) => (e.target.style.borderColor = "#4CAF50")}
            onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              style={{
                position: "absolute",
                right: "8px",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                fontSize: "18px",
                cursor: "pointer",
                color: "#6c757d",
                padding: "4px",
              }}
              title="Limpiar búsqueda"
            >
              ✕
            </button>
          )}
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          style={{
            padding: "12px 16px",
            border: "2px solid #e9ecef",
            borderRadius: "12px",
            fontSize: "16px",
            outline: "none",
            minWidth: "150px",
            cursor: "pointer",
          }}
        >
          <option value="todos">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>
        {(searchTerm || filterStatus !== "todos") && (
          <button
            onClick={clearSearch}
            style={{
              background: "#6c757d",
              color: "white",
              border: "none",
              padding: "12px 20px",
              borderRadius: "12px",
              fontSize: "16px",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.3s ease",
            }}
          >
            Limpiar
          </button>
        )}
        <button
          onClick={() => setShowAddModal(true)}
          style={{
            background: "linear-gradient(135deg, #4CAF50, #2E7D32)",
            color: "white",
            border: "none",
            padding: "12px 24px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "600",
            cursor: "pointer",
            transition: "all 0.3s ease",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
          onMouseOver={(e) => {
            e.target.style.transform = "translateY(-2px)"
            e.target.style.boxShadow =
              "0 6px 20px rgba(76, 175, 80, 0.4)"
          }}
          onMouseOut={(e) => {
            e.target.style.transform = "translateY(0)"
            e.target.style.boxShadow = "none"
          }}
        >
          <span style={{ fontSize: "18px" }}>+</span>
          Nuevo Curso
        </button>
      </div>

      {/* Estadísticas */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        {[
          {
            label: "Total Cursos",
            value: courseStats.total,
            icon: "📚",
            color: "#2196F3",
          },
          {
            label: "Activos",
            value: courseStats.active,
            icon: "✅",
            color: "#4CAF50",
          },
          {
            label: "Estudiantes",
            value: courseStats.totalStudents,
            icon: "🎓",
            color: "#9C27B0",
          },
          {
            label: "Promedio por Curso",
            value: courseStats.averageStudents,
            icon: "📊",
            color: "#FF9800",
          },
        ].map((stat, index) => (
          <div
            key={index}
            style={{
              background: "white",
              padding: "20px",
              borderRadius: "12px",
              boxShadow:
                "0 4px 15px rgba(0, 0, 0, 0.1)",
              textAlign: "center",
              border: `2px solid ${stat.color}20`,
            }}
          >
            <div
              style={{
                fontSize: "2rem",
                marginBottom: "8px",
              }}
            >
              {stat.icon}
            </div>
            <div
              style={{
                fontSize: "1.5rem",
                fontWeight: "700",
                color: stat.color,
              }}
            >
              {stat.value}
            </div>
            <div
              style={{
                fontSize: "0.9rem",
                color: "#6c757d",
              }}
            >
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Indicador de filtros activos */}
      {(searchTerm || filterStatus !== "todos") && (
        <div
          style={{
            background: "#e3f2fd",
            border: "1px solid #2196f3",
            borderRadius: "8px",
            padding: "12px 16px",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "14px",
            color: "#1976d2",
          }}
        >
          <span>🔍</span>
          <span>
            Mostrando {pagination.total} de{" "}
            {allCourses.length} cursos
            {searchTerm && ` con "${searchTerm}"`}
            {filterStatus !== "todos" &&
              ` (${filterStatus}s)`}
          </span>
        </div>
      )}

      {/* Lista/Grid de Cursos */}
      {loading && allCourses.length === 0 ? (
        <LoadingSpinner message="Cargando cursos..." />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill, minmax(350px, 1fr))",
              gap: "24px",
            }}
          >
            {displayCourses.map((curso) => (
              <div
                key={curso.id}
                style={{
                  background: "white",
                  borderRadius: "16px",
                  boxShadow:
                    "0 8px 32px rgba(0, 0, 0, 0.1)",
                  overflow: "hidden",
                  transition: "all 0.3s ease",
                  border:
                    "1px solid rgba(0, 0, 0, 0.05)",
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform =
                    "translateY(-8px)"
                  e.currentTarget.style.boxShadow =
                    "0 16px 40px rgba(0, 0, 0, 0.15)"
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform =
                    "translateY(0)"
                  e.currentTarget.style.boxShadow =
                    "0 8px 32px rgba(0, 0, 0, 0.1)"
                }}
              >
                {/* Header del curso */}
                <div
                  style={{
                    background:
                      "linear-gradient(135deg, #4CAF50, #2E7D32)",
                    padding: "20px",
                    color: "white",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent:
                        "space-between",
                      alignItems: "flex-start",
                      marginBottom: "12px",
                    }}
                  >
                    <div
                      style={{ fontSize: "2rem" }}
                    >
                      📚
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                      }}
                    >
                      <span
                        style={{
                          background: `${getStatusColor(
                            curso.activo
                          )}`,
                          padding:
                            "4px 12px",
                          borderRadius:
                            "20px",
                          fontSize:
                            "12px",
                          fontWeight:
                            "600",
                          textTransform:
                            "capitalize",
                        }}
                      >
                        {getStatusText(
                          curso.activo
                        )}
                      </span>

                      {curso.tipo ===
                      "examen_solo" ? (
                        <span
                          style={{
                            background:
                              "#6A1B9A",
                            color: "white",
                            padding:
                              "4px 12px",
                            borderRadius:
                              "20px",
                            fontSize:
                              "12px",
                            fontWeight:
                              "700",
                          }}
                        >
                          Curso sin curso
                        </span>
                      ) : (
                        <span
                          style={{
                            background:
                              "#455A64",
                            color: "white",
                            padding:
                              "4px 12px",
                            borderRadius:
                              "20px",
                            fontSize:
                              "12px",
                            fontWeight:
                              "700",
                          }}
                        >
                          Regular
                        </span>
                      )}

                      {curso.para_todos && (
                        <span
                          title="Se auto-inscribe a todos los estudiantes (existentes y nuevos)"
                          style={{
                            background:
                              "#1976D2",
                            color: "white",
                            padding:
                              "4px 12px",
                            borderRadius:
                              "20px",
                            fontSize:
                              "12px",
                            fontWeight:
                              "700",
                            textTransform:
                              "none",
                          }}
                        >
                          Para todos
                        </span>
                      )}
                    </div>
                  </div>

                  <h3
                    style={{
                      margin: 0,
                      fontSize:
                        "1.3rem",
                      fontWeight: "700",
                      marginBottom:
                        "8px",
                    }}
                  >
                    {curso.nombre}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      opacity: 0.9,
                      fontSize:
                        "0.9rem",
                      fontWeight:
                        "600",
                    }}
                  >
                    Código:{" "}
                    {curso.codigo_curso}
                  </p>
                </div>

                {/* Contenido del curso */}
                <div style={{ padding: "20px" }}>
                  <div
                    style={{
                      marginBottom: "16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems:
                          "flex-start",
                        gap: "8px",
                        marginBottom:
                          "8px",
                      }}
                    >
                      <span
                        style={{
                          fontSize:
                            "1.2rem",
                        }}
                      >
                        📝
                      </span>
                      <div>
                        <span
                          style={{
                            fontWeight:
                              "600",
                            color:
                              "#2c3e50",
                          }}
                        >
                          Descripción:
                        </span>
                        <p
                          style={{
                            color:
                              "#6c757d",
                            margin:
                              "4px 0 0 0",
                            fontSize:
                              "0.9rem",
                            lineHeight:
                              "1.4",
                          }}
                        >
                          {curso.descripcion ||
                            "Sin descripción"}
                        </p>
                      </div>
                    </div>

                    {curso.docentes_principales && (
                      <div
                        style={{
                          display: "flex",
                          alignItems:
                            "center",
                          gap: "8px",
                          marginBottom:
                            "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize:
                              "1.2rem",
                          }}
                        >
                          👨‍🏫
                        </span>
                        <span
                          style={{
                            fontWeight:
                              "600",
                            color:
                              "#2c3e50",
                          }}
                        >
                          Docentes:
                        </span>
                        <span
                          style={{
                            color:
                              "#6c757d",
                            fontSize:
                              "0.9rem",
                          }}
                        >
                          {
                            curso.docentes_principales
                          }
                        </span>
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        alignItems:
                          "center",
                        gap: "8px",
                        marginBottom:
                          "8px",
                      }}
                    >
                      <span
                        style={{
                          fontSize:
                            "1.2rem",
                        }}
                      >
                        🎓
                      </span>
                      <span
                        style={{
                          fontWeight:
                            "600",
                          color:
                            "#2c3e50",
                        }}
                      >
                        Estudiantes:
                      </span>
                      <span
                        style={{
                          color:
                            "#6c757d",
                        }}
                      >
                        {Number.parseInt(
                          curso.total_estudiantes
                        ) || 0}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems:
                          "center",
                        gap: "8px",
                      }}
                    >
                      <span
                        style={{
                          fontSize:
                            "1.2rem",
                        }}
                      >
                        📊
                      </span>
                      <span
                        style={{
                          fontWeight:
                            "600",
                          color:
                            "#2c3e50",
                        }}
                      >
                        Porcentaje
                        mínimo:
                      </span>
                      <span
                        style={{
                          color:
                            "#6c757d",
                        }}
                      >
                        {Number.parseFloat(
                          curso.porcentaje_minimo_examen
                        ) || 70}
                        %
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      background:
                        "#f8f9fa",
                      padding: "12px",
                      borderRadius: "8px",
                      marginBottom:
                        "16px",
                    }}
                  >
                    <div
                      style={{
                        fontSize:
                          "0.85rem",
                        color:
                          "#6c757d",
                      }}
                    >
                      Creado el:{" "}
                      {new Date(
                        curso.fecha_creacion
                      ).toLocaleDateString()}
                    </div>
                    {curso.creado_por_nombre && (
                      <div
                        style={{
                          fontSize:
                            "0.85rem",
                          color:
                            "#6c757d",
                        }}
                      >
                        Por:{" "}
                        {
                          curso.creado_por_nombre
                        }
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <Link
                      to={`/admin/cursos/${curso.id}/gestionar`}
                      style={{
                        flex: 1,
                        minWidth:
                          "120px",
                        background:
                          "linear-gradient(135deg, #2E7D32, #1B5E20)",
                        color: "white",
                        border: "none",
                        padding:
                          "10px 16px",
                        borderRadius:
                          "8px",
                        fontSize:
                          "14px",
                        fontWeight:
                          "600",
                        cursor:
                          "pointer",
                        transition:
                          "all 0.2s ease",
                        textDecoration:
                          "none",
                        textAlign:
                          "center",
                        display:
                          "flex",
                        alignItems:
                          "center",
                        justifyContent:
                          "center",
                        gap: "6px",
                      }}
                      onMouseOver={(e) =>
                        (e.target.style.transform =
                          "translateY(-1px)")
                      }
                      onMouseOut={(e) =>
                        (e.target.style.transform =
                          "translateY(0)")
                      }
                    >
                      {curso.tipo ===
                      "examen_solo"
                        ? "🧩 Banco"
                        : "🏗️ Gestionar"}
                    </Link>

                    <button
                      onClick={() =>
                        handleEdit(
                          curso
                        )
                      }
                      style={{
                        flex: 1,
                        minWidth:
                          "100px",
                        background:
                          "linear-gradient(135deg, #2196F3, #1976D2)",
                        color: "white",
                        border: "none",
                        padding:
                          "10px 16px",
                        borderRadius:
                          "8px",
                        fontSize:
                          "14px",
                        fontWeight:
                          "600",
                        cursor:
                          "pointer",
                        transition:
                          "all 0.2s ease",
                      }}
                      onMouseOver={(e) =>
                        (e.target.style.transform =
                          "translateY(-1px)")
                      }
                      onMouseOut={(e) =>
                        (e.target.style.transform =
                          "translateY(0)")
                      }
                    >
                      ✏️ Editar
                    </button>

                    <button
                      onClick={() =>
                        handleViewStudents(
                          curso
                        )
                      }
                      style={{
                        flex: 1,
                        minWidth:
                          "120px",
                        background:
                          "linear-gradient(135deg, #FF9800, #F57C00)",
                        color: "white",
                        border: "none",
                        padding:
                          "10px 16px",
                        borderRadius:
                          "8px",
                        fontSize:
                          "14px",
                        fontWeight:
                          "600",
                        cursor:
                          "pointer",
                        transition:
                          "all 0.2s ease",
                      }}
                      onMouseOver={(e) =>
                        (e.target.style.transform =
                          "translateY(-1px)")
                      }
                      onMouseOut={(e) =>
                        (e.target.style.transform =
                          "translateY(0)")
                      }
                    >
                      👥 Estudiantes
                    </button>

                    <button
                      onClick={() =>
                        handleDelete(
                          curso.id
                        )
                      }
                      style={{
                        background:
                          "linear-gradient(135deg, #f44336, #d32f2f)",
                        color: "white",
                        border: "none",
                        padding:
                          "10px 12px",
                        borderRadius:
                          "8px",
                        fontSize:
                          "14px",
                        fontWeight:
                          "600",
                        cursor:
                          "pointer",
                        transition:
                          "all 0.2s ease",
                      }}
                      onMouseOver={(e) =>
                        (e.target.style.transform =
                          "translateY(-1px)")
                      }
                      onMouseOut={(e) =>
                        (e.target.style.transform =
                          "translateY(0)")
                      }
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Paginación cursos */}
          {pagination.totalPages > 1 && (
            <div
              style={{
                padding: "20px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: "12px",
                marginTop: "24px",
              }}
            >
              <button
                disabled={!pagination.hasPrev}
                onClick={() =>
                  handlePageChange(currentPage - 1)
                }
                style={{
                  padding:
                    "8px 16px",
                  border:
                    "1px solid #e9ecef",
                  borderRadius:
                    "6px",
                  cursor: pagination.hasPrev
                    ? "pointer"
                    : "not-allowed",
                  opacity: pagination.hasPrev
                    ? 1
                    : 0.5,
                  background:
                    "white",
                }}
              >
                ← Anterior
              </button>

              <span
                style={{
                  color: "#6c757d",
                  fontSize: "14px",
                }}
              >
                Página{" "}
                {pagination.page} de{" "}
                {pagination.totalPages}
              </span>

              <button
                disabled={!pagination.hasNext}
                onClick={() =>
                  handlePageChange(currentPage + 1)
                }
                style={{
                  padding:
                    "8px 16px",
                  border:
                    "1px solid #e9ecef",
                  borderRadius:
                    "6px",
                  cursor: pagination.hasNext
                    ? "pointer"
                    : "not-allowed",
                  opacity: pagination.hasNext
                    ? 1
                    : 0.5,
                  background:
                    "white",
                }}
              >
                Siguiente →
              </button>
            </div>
          )}
        </>
      )}

      {/* Sin cursos / sin resultados */}
      {displayCourses.length === 0 && !loading && (
        <div
          style={{
            background: "white",
            padding: "60px 20px",
            borderRadius: "16px",
            textAlign: "center",
            color: "#6c757d",
            boxShadow:
              "0 4px 20px rgba(0, 0, 0, 0.1)",
          }}
        >
          <div
            style={{
              fontSize: "3rem",
              marginBottom: "16px",
            }}
          >
            🔍
          </div>
          <h3>No se encontraron cursos</h3>
          <p>
            {searchTerm ||
            filterStatus !== "todos"
              ? "Intenta cambiar los filtros de búsqueda"
              : "No hay cursos disponibles"}
          </p>
          {(searchTerm ||
            filterStatus !== "todos") && (
            <button
              onClick={clearSearch}
              style={{
                background:
                  "#2196F3",
                color: "white",
                border: "none",
                padding:
                  "12px 24px",
                borderRadius:
                  "8px",
                cursor:
                  "pointer",
                fontSize:
                  "16px",
                fontWeight:
                  "600",
                marginTop:
                  "16px",
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {/* Modal Agregar/Editar Curso */}
      {(showAddModal || showEditModal) && (
        <div
          className="modal-overlay"
          onClick={() => {
            setShowAddModal(false)
            setShowEditModal(false)
            resetForm()
          }}
        >
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {selectedCourse
                  ? "Editar Curso"
                  : "Nuevo Curso"}
              </h2>
              <button
                className="modal-close"
                onClick={() => {
                  setShowAddModal(false)
                  setShowEditModal(false)
                  resetForm()
                }}
                aria-label="Cerrar"
                title="Cerrar"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="course-form"
            >
              <div className="form-grid">
                {/* ==== CÓDIGO DEL CURSO ==== */}
                <div className="form-group">
                  <label htmlFor="codigo_curso">
                    Código del Curso *
                  </label>
                  <input
                    type="text"
                    id="codigo_curso"
                    value={formData.codigo_curso}
                    onChange={(e) =>
                      handleFormChange(
                        "codigo_curso",
                        e.target.value
                      )
                    }
                    placeholder="Ej: MAT-101"
                    required
                    maxLength={10}
                    className={
                      formErrors.codigo_curso
                        ? "input-error"
                        : ""
                    }
                  />
                  <div className="field-footer-row">
                    {formErrors.codigo_curso && (
                      <div className="error-text">
                        {
                          formErrors.codigo_curso
                        }
                      </div>
                    )}
                    <small className="char-count">
                      {formData.codigo_curso
                        ?.length || 0}
                      /10
                    </small>
                  </div>
                </div>

                {/* ==== NOMBRE DEL CURSO ==== */}
                <div className="form-group">
                  <label htmlFor="nombre">
                    Nombre del Curso *
                  </label>
                  <input
                    type="text"
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) =>
                      handleFormChange(
                        "nombre",
                        e.target.value
                      )
                    }
                    placeholder="Ej: Matemáticas Avanzadas"
                    required
                    maxLength={40}
                    className={
                      formErrors.nombre
                        ? "input-error"
                        : ""
                    }
                  />
                  <div className="field-footer-row">
                    {formErrors.nombre && (
                      <div className="error-text">
                        {formErrors.nombre}
                      </div>
                    )}
                    <small className="char-count">
                      {formData.nombre
                        ?.length || 0}
                      /40
                    </small>
                  </div>
                </div>

                {/* ==== DESCRIPCIÓN ==== */}
                <div className="form-group form-group--full">
                  <label htmlFor="descripcion">
                    Descripción *
                  </label>
                  <textarea
                    id="descripcion"
                    value={formData.descripcion}
                    onChange={(e) =>
                      handleFormChange(
                        "descripcion",
                        e.target.value
                      )
                    }
                    placeholder="Descripción del curso..."
                    rows="4"
                    required
                    maxLength={100}
                    className={
                      formErrors.descripcion
                        ? "input-error"
                        : ""
                    }
                  />
                  <div className="field-footer-row">
                    {formErrors.descripcion && (
                      <div className="error-text">
                        {
                          formErrors.descripcion
                        }
                      </div>
                    )}
                    <small className="char-count">
                      {formData.descripcion
                        ?.length || 0}
                      /100
                    </small>
                  </div>
                </div>

                {/* ==== TIPO ==== */}
                <div className="form-group">
                  <label htmlFor="tipo">
                    Tipo de curso *
                  </label>
                  <select
                    id="tipo"
                    value={formData.tipo}
                    onChange={(e) =>
                      handleFormChange(
                        "tipo",
                        e.target.value
                      )
                    }
                    className={
                      formErrors.tipo
                        ? "input-error"
                        : ""
                    }
                  >
                    <option value="regular">
                      Regular (con
                      estructura)
                    </option>
                    <option value="examen_solo">
                      Curso sin curso
                      (solo banco de
                      preguntas)
                    </option>
                  </select>
                  {formErrors.tipo && (
                    <div className="error-text">
                      {formErrors.tipo}
                    </div>
                  )}
                  {formData.tipo ===
                    "examen_solo" && (
                    <small className="form-hint">
                      Este curso no
                      tendrá estructura
                      (niveles/módulos).
                      Gestiona su{" "}
                      <b>
                        banco de
                        preguntas
                      </b>{" "}
                      desde “Gestionar”.
                    </small>
                  )}
                </div>

                {/* ==== PORCENTAJE MÍNIMO ==== */}
                <div className="form-group">
                  <label htmlFor="porcentaje_minimo_examen">
                    Porcentaje Mínimo
                    para Aprobar (%)
                  </label>
                  <input
                    type="number"
                    id="porcentaje_minimo_examen"
                    min="0"
                    max="100"
                    step="0.01"
                    value={
                      formData.porcentaje_minimo_examen
                    }
                    onChange={(e) =>
                      handleFormChange(
                        "porcentaje_minimo_examen",
                        Number.parseFloat(
                          e.target.value
                        ) || 0
                      )
                    }
                    placeholder="70"
                    className={
                      formErrors.porcentaje_minimo_examen
                        ? "input-error"
                        : ""
                    }
                    disabled={
                      formData.tipo ===
                      "examen_solo"
                    }
                  />
                  {formErrors.porcentaje_minimo_examen && (
                    <div className="error-text">
                      {
                        formErrors.porcentaje_minimo_examen
                      }
                    </div>
                  )}
                </div>

                {/* ==== CURSO ACTIVO ==== */}
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={formData.activo}
                      onChange={(e) =>
                        handleFormChange(
                          "activo",
                          e.target.checked
                        )
                      }
                    />
                    <span className="checkbox-text">
                      Curso activo
                    </span>
                  </label>
                  <small className="form-hint">
                    Los cursos inactivos
                    no serán visibles
                    para estudiantes
                  </small>
                </div>

                {/* ==== PARA TODOS ==== */}
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={
                        formData.para_todos
                      }
                      onChange={(e) => {
                        const checked =
                          e.target.checked
                        if (
                          checked &&
                          !formData.para_todos
                        ) {
                          setNextParaTodosValue(
                            true
                          )
                          setShowParaTodosConfirm(
                            true
                          )
                        } else {
                          handleFormChange(
                            "para_todos",
                            checked
                          )
                        }
                      }}
                    />
                    <span className="checkbox-text">
                      Curso para todos
                    </span>
                  </label>
                  <small className="form-hint">
                    Si está activo,
                    cualquier estudiante
                    nuevo quedará
                    inscrito
                    automáticamente. Al
                    activarlo en un
                    curso existente,
                    se inscriben todos
                    los estudiantes
                    actuales (trigger).
                  </small>
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => {
                    setShowAddModal(false)
                    setShowEditModal(false)
                    resetForm()
                  }}
                  disabled={submitting}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-submit"
                  disabled={submitting}
                >
                  {submitting
                    ? "Guardando..."
                    : selectedCourse
                    ? "Actualizar"
                    : "Crear Curso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ver Estudiantes */}
      {showStudentsModal && selectedCourse && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px",
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              background: "white",
              borderRadius: "16px",
              padding: "24px 24px 16px",
              maxWidth: "900px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow:
                "0 20px 60px rgba(0,0,0,0.2)",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del modal estudiantes */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: "1 1 auto",
                  minWidth: "200px",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    color: "#2c3e50",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    fontSize: "1.1rem",
                    fontWeight: 700,
                    lineHeight: 1.3,
                  }}
                >
                  <span style={{ fontSize: "1.5rem" }}>
                    👥
                  </span>
                  <span>
                    Estudiantes de{" "}
                    {selectedCourse.nombre}
                  </span>
                </h2>

                {/* Info de conteo */}
                <div
                  style={{
                    fontSize: "0.8rem",
                    color: "#6c757d",
                    marginTop: "6px",
                    lineHeight: 1.4,
                  }}
                >
                  {studentsLoading
                    ? "Cargando..."
                    : `Mostrando ${studPagination.total} estudiante${
                        studPagination.total === 1
                          ? ""
                          : "s"
                      }`}
                </div>
              </div>

              {/* Buscador dentro del modal */}
              <div
                style={{
                  flex: "0 1 260px",
                  minWidth: "220px",
                  position: "relative",
                }}
              >
                <input
                  type="text"
                  value={studentsSearchTerm}
                  onChange={(e) =>
                    setStudentsSearchTerm(
                      e.target.value
                    )
                  }
                  placeholder="🔎 Buscar estudiante..."
                  style={{
                    width: "100%",
                    padding:
                      "10px 12px",
                    border:
                      "2px solid #e9ecef",
                    borderRadius:
                      "10px",
                    fontSize:
                      "0.9rem",
                    outline: "none",
                  }}
                />
                {studentsSearchTerm && (
                  <button
                    onClick={() =>
                      setStudentsSearchTerm(
                        ""
                      )
                    }
                    style={{
                      position:
                        "absolute",
                      right: "8px",
                      top: "50%",
                      transform:
                        "translateY(-50%)",
                      background:
                        "none",
                      border:
                        "none",
                      fontSize:
                        "16px",
                      cursor:
                        "pointer",
                      color:
                        "#6c757d",
                      padding:
                        "4px",
                      lineHeight:
                        1,
                    }}
                    title="Limpiar búsqueda"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Tabla o mensaje */}
            <div style={{ flex: "1 1 auto" }}>
              {studentsLoading ? (
                <LoadingSpinner message="Cargando estudiantes..." />
              ) : courseStudents.length > 0 ? (
                <>
                  <div
                    style={{
                      overflowX: "auto",
                      border:
                        "1px solid #f1f3f4",
                      borderRadius:
                        "12px",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse:
                          "collapse",
                        minWidth:
                          "600px",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background:
                              "#f8f9fa",
                          }}
                        >
                          <th
                            style={{
                              padding:
                                "12px",
                              textAlign:
                                "left",
                              fontWeight:
                                "600",
                              color:
                                "#2c3e50",
                              fontSize:
                                ".9rem",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            Estudiante
                          </th>
                          <th
                            style={{
                              padding:
                                "12px",
                              textAlign:
                                "center",
                              fontWeight:
                                "600",
                              color:
                                "#2c3e50",
                              fontSize:
                                ".9rem",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            Código
                          </th>
                          <th
                            style={{
                              padding:
                                "12px",
                              textAlign:
                                "center",
                              fontWeight:
                                "600",
                              color:
                                "#2c3e50",
                              fontSize:
                                ".9rem",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            Estado
                          </th>
                          <th
                            style={{
                              padding:
                                "12px",
                              textAlign:
                                "center",
                              fontWeight:
                                "600",
                              color:
                                "#2c3e50",
                              fontSize:
                                ".9rem",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            Nota Final
                          </th>
                          <th
                            style={{
                              padding:
                                "12px",
                              textAlign:
                                "center",
                              fontWeight:
                                "600",
                              color:
                                "#2c3e50",
                              fontSize:
                                ".9rem",
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            Fecha
                            Inscripción
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {studPagination.data.map(
                          (student) => (
                            <tr
                              key={
                                student.id
                              }
                              style={{
                                borderBottom:
                                  "1px solid #f1f3f4",
                              }}
                            >
                              <td
                                style={{
                                  padding:
                                    "12px",
                                  verticalAlign:
                                    "top",
                                }}
                              >
                                <div>
                                  <div
                                    style={{
                                      fontWeight:
                                        "600",
                                      color:
                                        "#2c3e50",
                                      fontSize:
                                        ".9rem",
                                      lineHeight:
                                        1.3,
                                    }}
                                  >
                                    {student.nombres}{" "}
                                    {
                                      student.apellidos
                                    }
                                  </div>
                                  <div
                                    style={{
                                      fontSize:
                                        "12px",
                                      color:
                                        "#6c757d",
                                      wordBreak:
                                        "break-word",
                                    }}
                                  >
                                    {
                                      student.email
                                    }
                                  </div>
                                </div>
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                  textAlign:
                                    "center",
                                  color:
                                    "#6c757d",
                                  fontSize:
                                    ".85rem",
                                  verticalAlign:
                                    "middle",
                                  wordBreak:
                                    "break-word",
                                }}
                              >
                                {student.codigo_institucional ||
                                  "—"}
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                  textAlign:
                                    "center",
                                  verticalAlign:
                                    "middle",
                                }}
                              >
                                <span
                                  style={{
                                    background:
                                      student.estado ===
                                      "inscrito"
                                        ? "#4CAF5020"
                                        : student.estado ===
                                          "completado"
                                        ? "#2196F320"
                                        : "#FF980020",
                                    color:
                                      student.estado ===
                                      "inscrito"
                                        ? "#4CAF50"
                                        : student.estado ===
                                          "completado"
                                        ? "#2196F3"
                                        : "#FF9800",
                                    padding:
                                      "4px 8px",
                                    borderRadius:
                                      "12px",
                                    fontSize:
                                      "12px",
                                    fontWeight:
                                      "600",
                                    textTransform:
                                      "capitalize",
                                    whiteSpace:
                                      "nowrap",
                                  }}
                                >
                                  {
                                    student.estado
                                  }
                                </span>
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                  textAlign:
                                    "center",
                                  color:
                                    "#6c757d",
                                  fontSize:
                                    ".9rem",
                                  verticalAlign:
                                    "middle",
                                }}
                              >
                                {student.nota_final
                                  ? `${student.nota_final}%`
                                  : "-"}
                              </td>

                              <td
                                style={{
                                  padding:
                                    "12px",
                                  textAlign:
                                    "center",
                                  color:
                                    "#6c757d",
                                  fontSize:
                                    ".9rem",
                                  verticalAlign:
                                    "middle",
                                  whiteSpace:
                                    "nowrap",
                                }}
                              >
                                {new Date(
                                  student.fecha_inscripcion
                                ).toLocaleDateString()}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* paginación estudiantes */}
                  {studPagination.totalPages >
                    1 && (
                    <div
                      style={{
                        display:
                          "flex",
                        justifyContent:
                          "center",
                        alignItems:
                          "center",
                        gap: "12px",
                        marginTop:
                          "20px",
                      }}
                    >
                      <button
                        disabled={
                          !studPagination.hasPrev
                        }
                        onClick={() =>
                          handleStudentsPageChange(
                            studPagination.page -
                              1
                          )
                        }
                        style={{
                          padding:
                            "8px 16px",
                          border:
                            "1px solid #e9ecef",
                          borderRadius:
                            "6px",
                          cursor: studPagination.hasPrev
                            ? "pointer"
                            : "not-allowed",
                          opacity: studPagination.hasPrev
                            ? 1
                            : 0.5,
                          background:
                            "white",
                          fontSize:
                            ".9rem",
                        }}
                      >
                        ← Anterior
                      </button>

                      <span
                        style={{
                          color:
                            "#6c757d",
                          fontSize:
                            "14px",
                        }}
                      >
                        Página{" "}
                        {
                          studPagination.page
                        }{" "}
                        de{" "}
                        {
                          studPagination.totalPages
                        }
                      </span>

                      <button
                        disabled={
                          !studPagination.hasNext
                        }
                        onClick={() =>
                          handleStudentsPageChange(
                            studPagination.page +
                              1
                          )
                        }
                        style={{
                          padding:
                            "8px 16px",
                          border:
                            "1px solid #e9ecef",
                          borderRadius:
                            "6px",
                          cursor: studPagination.hasNext
                            ? "pointer"
                            : "not-allowed",
                          opacity: studPagination.hasNext
                            ? 1
                            : 0.5,
                          background:
                            "white",
                          fontSize:
                            ".9rem",
                        }}
                      >
                        Siguiente →
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "#6c757d",
                  }}
                >
                  <div
                    style={{
                      fontSize:
                        "3rem",
                      marginBottom:
                        "16px",
                    }}
                  >
                    👤
                  </div>
                  <h3
                    style={{
                      marginTop: 0,
                      marginBottom:
                        "8px",
                    }}
                  >
                    No hay estudiantes
                    inscritos
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize:
                        ".95rem",
                    }}
                  >
                    Este curso aún no tiene
                    estudiantes asignados
                  </p>
                </div>
              )}
            </div>

            {/* Footer acciones modal estudiantes */}
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end",
                marginTop: "24px",
              }}
            >
              <button
                onClick={handleCloseStudentsModal}
                style={{
                  padding: "12px 24px",
                  border: "2px solid #e9ecef",
                  borderRadius: "8px",
                  background: "white",
                  color: "#6c757d",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "600",
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación "Curso para todos" */}
      {showParaTodosConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setShowParaTodosConfirm(false)
            setNextParaTodosValue(false)
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1100,
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "white",
              width: "100%",
              maxWidth: 640,
              borderRadius: 16,
              boxShadow:
                "0 20px 60px rgba(0,0,0,0.2)",
              overflow: "hidden",
            }}
          >
            {/* Header */}
            <div
              style={{
                background:
                  "linear-gradient(135deg, #1976D2, #0D47A1)",
                color: "white",
                padding: "20px 24px",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  fontSize:
                    "1.8rem",
                }}
              >
                ⚠️
              </div>
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize:
                      "1.25rem",
                  }}
                >
                  ¿Activar “Curso para
                  todos”?
                </h3>
                <div
                  style={{
                    opacity: 0.9,
                    fontSize: 14,
                  }}
                >
                  Esta acción inscribirá
                  automáticamente a{" "}
                  <b>
                    todos los estudiantes
                  </b>{" "}
                  actuales y a los que se
                  creen en el futuro.
                </div>
              </div>
            </div>

            {/* Body */}
            <div
              style={{
                padding: 24,
              }}
            >
              <ul
                style={{
                  margin:
                    "0 0 16px 0",
                  paddingLeft: 20,
                  color: "#374151",
                  lineHeight: 1.5,
                }}
              >
                <li>
                  Se crearán inscripciones
                  para todos los usuarios
                  con rol{" "}
                  <b>estudiante</b>{" "}
                  activos.
                </li>
                <li>
                  No se duplicarán
                  inscripciones existentes.
                </li>
                <li>
                  Si luego lo desactivas,
                  no se desinscribirá
                  automáticamente a nadie
                  (se conserva el historial).
                </li>
              </ul>

              <div
                style={{
                  background:
                    "#E3F2FD",
                  border:
                    "1px solid #90CAF9",
                  color: "#0D47A1",
                  borderRadius: 8,
                  padding:
                    "12px 14px",
                  fontSize: 14,
                }}
              >
                Consejo: puedes identificar
                estos cursos con la etiqueta{" "}
                <b>“Para todos”</b> en la
                tarjeta del curso.
              </div>
            </div>

            {/* Actions */}
            <div
              style={{
                padding: 16,
                display: "flex",
                justifyContent:
                  "flex-end",
                gap: 12,
                borderTop:
                  "1px solid #F1F3F4",
              }}
            >
              <button
                onClick={() => {
                  setShowParaTodosConfirm(
                    false
                  )
                  setNextParaTodosValue(
                    false
                  )
                }}
                style={{
                  padding:
                    "10px 16px",
                  border:
                    "2px solid #e9ecef",
                  background:
                    "white",
                  color:
                    "#6c757d",
                  borderRadius: 10,
                  cursor:
                    "pointer",
                  fontWeight: 600,
                }}
              >
                Cancelar
              </button>

              <button
                onClick={() => {
                  handleFormChange(
                    "para_todos",
                    true
                  )
                  setShowParaTodosConfirm(
                    false
                  )
                  setNextParaTodosValue(
                    false
                  )
                }}
                style={{
                  padding:
                    "10px 18px",
                  background:
                    "linear-gradient(135deg, #1976D2, #0D47A1)",
                  color:
                    "white",
                  border:
                    "none",
                  borderRadius: 10,
                  cursor:
                    "pointer",
                  fontWeight: 700,
                }}
              >
                Sí, activar ahora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== CSS de modales (inyectado) ===== */}
      <style>{`
        :root{
          --modal-bg: #ffffff;
          --modal-border: #e9ecef;
          --overlay: rgba(0,0,0,.55);
          --text: #2c3e50;
          --muted: #6c757d;
          --primary: #2E7D32;
          --primary-600: #1B5E20;
          --accent: #2196F3;
          --error: #d32f2f;
          --ring: rgba(46,125,50,.3);
        }
        /* Overlay base para crear/editar */
        .modal-overlay{
          position: fixed;
          inset: 0;
          background: var(--overlay);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 1200;
          backdrop-filter: blur(2px);
          animation: overlayIn .12s ease;
        }
        @keyframes overlayIn{ from{opacity:.0} to{opacity:1} }

        /* Contenedor del modal */
        .modal-content{
          width: 100%;
          max-width: 760px;
          background: var(--modal-bg);
          color: var(--text);
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0,0,0,.25);
          border: 1px solid var(--modal-border);
          overflow: hidden;
          animation: modalIn .18s ease;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
        }
        @keyframes modalIn{
          from{ opacity:0; transform: translateY(10px) scale(.98) }
          to  { opacity:1; transform: translateY(0)    scale(1) }
        }

        /* Header */
        .modal-header{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 18px;
          border-bottom: 1px solid var(--modal-border);
          background: linear-gradient(135deg, #f8fff9, #f3f7ff);
        }
        .modal-title{
          margin: 0;
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--primary);
        }
        .modal-close{
          width: 36px; height: 36px;
          border-radius: 10px;
          background: #fff;
          border: 1px solid var(--modal-border);
          cursor: pointer;
          font-size: 20px;
          line-height: 1;
          color: var(--muted);
          transition: all .15s ease;
        }
        .modal-close:hover{
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(0,0,0,.08);
        }

        /* Formulario */
        .course-form{ padding: 16px; overflow-y:auto; }
        .form-grid{
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }
        .form-group{ display: flex; flex-direction: column; gap: 8px; }
        .form-group--full{ grid-column: 1 / -1; }
        .form-group label{
          font-weight: 700;
          color: var(--text);
          font-size: .92rem;
        }

        .field-footer-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-top: 4px;
          min-height: 18px;
          font-size: 12px;
          line-height: 1.2;
        }

        .error-text {
          color: #e11d48;
          font-size: 12px;
          line-height: 1.2;
          font-weight: 500;
        }

        .char-count {
          margin-left: auto;
          color: #6b7280;
          font-size: 12px;
          line-height: 1.2;
          font-variant-numeric: tabular-nums;
        }

        .course-form input[type="text"],
        .course-form input[type="number"],
        .course-form textarea,
        .course-form select{
          width: 100%;
          border: 2px solid var(--modal-border);
          border-radius: 12px;
          padding: 10px 12px;
          font-size: 0.98rem;
          outline: none;
          transition: border-color .15s ease, box-shadow .15s ease;
          background: #fff;
        }
        .course-form textarea{ resize: vertical; }
        .course-form input:focus,
        .course-form textarea:focus,
        .course-form select:focus{
          border-color: var(--primary);
          box-shadow: 0 0 0 4px var(--ring);
        }
        .input-error{
          border-color: var(--error) !important;
          box-shadow: 0 0 0 3px rgba(211,47,47,.15) !important;
        }

        /* Checkboxes */
        .checkbox-group .checkbox-label{
          display: inline-flex; align-items: center; gap: 8px; cursor: pointer;
        }
        .checkbox-group input[type="checkbox"]{
          width: 18px; height: 18px; accent-color: var(--primary);
          cursor: pointer;
        }
        .checkbox-text{ font-weight: 700; color: var(--text); }
        .form-hint{ color: var(--muted); font-size: .82rem; margin-top: -2px; }

        /* Footer acciones */
        .form-actions{
          position: sticky;
          bottom: 0;
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          background: linear-gradient(180deg, rgba(255,255,255,.8), #fff);
          padding: 12px 16px;
          border-top: 1px solid var(--modal-border);
          margin-top: 14px;
        }
        .btn-cancel, .btn-submit{
          min-width: 140px;
          height: 40px;
          border-radius: 10px;
          font-weight: 800;
          cursor: pointer;
          transition: transform .12s ease, box-shadow .12s ease, opacity .12s ease;
        }
        .btn-cancel{
          background: #fff;
          color: var(--muted);
          border: 2px solid var(--modal-border);
        }
        .btn-cancel:hover{
          transform: translateY(-1px);
          box-shadow: 0 8px 18px rgba(0,0,0,.06);
        }
        .btn-submit{
          background: linear-gradient(135deg, var(--primary), var(--primary-600));
          color: #fff;
          border: none;
        }
        .btn-submit:hover{
          transform: translateY(-1px);
          box-shadow: 0 10px 22px rgba(46,125,50,.35);
        }

        /* Responsive */
        @media (max-width: 760px){
          .form-grid{ grid-template-columns: 1fr; }
          .modal-content{ max-width: 96vw; }
        }
      `}</style>
    </div>
  )
}

export default AdminCursos
