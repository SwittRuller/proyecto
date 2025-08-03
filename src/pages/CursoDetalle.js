import React, { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { BookOpen, Layers, Package, CheckSquare, Play } from "lucide-react"
import { useNavigate } from "react-router-dom"


const CursoDetalle = () => {
  const { codigoCurso, structureId } = useParams()
  const { fetchCourses, getCourseStructureStudent } = useFuncion()
  const [curso, setCurso] = useState(null)
  const [estructura, setEstructura] = useState([])
  const [loading, setLoading] = useState(true)
  const currentView = structureId ? "component" : "overview"
  const selectedComponent = estructura
    .flatMap(nivel => nivel.children || [])
    .flatMap(modulo => modulo.children || [])
    .find(component => component.id === parseInt(structureId))
  const navigate = useNavigate()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const courseData = await fetchCourses({ search: codigoCurso })

        const found = courseData.courses.find(c => c.codigo_curso === codigoCurso)

        setCurso(found || null)
        if (found) {
          const structureData = await getCourseStructureStudent(found.id)
          console.log("Datos del curso:", structureData)
          setEstructura(structureData.structure)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [codigoCurso, fetchCourses, getCourseStructureStudent])

  const handleComponentClick = (component) => {
    navigate(`/curso/${codigoCurso}/tarea/${component.id}`)
  }

  const calculateProgress = (item) => {
    if (!item.children || item.children.length === 0) {
      return Math.floor((item.id % 10) * 10) + 10
    }
    const avg = item.children.map(calculateProgress).reduce((a, b) => a + b, 0) / item.children.length
    return Math.floor(avg)
  }

  const getTypeColor = (type) => ({
    nivel: "#2E7D32",
    modulo: "#1976D2",
    componente: "#7B1FA2",
    tarea: "#F57C00",
    actividad: "#D32F2F"
  }[type] || "#2E7D32")

  const getProgressColor = (progress) => {
    if (progress >= 80) return "#4CAF50"
    if (progress >= 50) return "#FF9800"
    if (progress >= 20) return "#FFC107"
    return "#E0E0E0"
  }

  const getIcon = (type) => ({
    nivel: <BookOpen className="w-4 h-4" />,
    modulo: <Layers className="w-4 h-4" />,
    componente: <Package className="w-4 h-4" />,
    tarea: <CheckSquare className="w-4 h-4" />,
    actividad: <Play className="w-4 h-4" />
  }[type] || <BookOpen className="w-4 h-4" />)

  const renderComponent = (component) => {
    const progress = calculateProgress(component)
    return (
      <div
        key={component.id}
        className="component-card"
        onClick={() => handleComponentClick(component)}
        style={{ cursor: "pointer" }}
      >
        <div className="component-header" style={{ borderLeft: `6px solid ${getTypeColor(component.tipo)}` }}>
          <div className="component-icon">{getIcon(component.tipo)}</div>
          <div>
            <h4>{component.nombre}</h4>
            <p>{component.descripcion}</p>
          </div>
        </div>
        <div className="progress-bar-container">
          <div
            className="progress-fill"
            style={{
              width: `${progress}%`,
              backgroundColor: getProgressColor(progress)
            }}
          />
        </div>
        <p style={{ textAlign: "right", fontSize: "0.9rem", color: "#555" }}>{progress}% completado</p>
      </div>
    )
  }

  const renderModule = (modulo) => (
    <div key={modulo.id} className="module-section">
      <h3 style={{ color: getTypeColor(modulo.tipo) }}>{modulo.nombre}</h3>
      <p>{modulo.descripcion}</p>
      <div className="components-list">
        {modulo.children?.filter(c => c.tipo === "componente").map(renderComponent)}
      </div>
    </div>
  )

  const renderLevel = (nivel) => (
    <div key={nivel.id} className="level-section">
      <h2 style={{ color: getTypeColor(nivel.tipo) }}>Nivel: {nivel.nombre}</h2>
      <p>{nivel.descripcion}</p>
      <div className="modules-list">
        {nivel.children?.filter(m => m.tipo === "modulo").map(renderModule)}
      </div>
    </div>
  )

  const renderComponentTasks = () => {
    if (!selectedComponent) return null
    const tareas = selectedComponent.children?.filter(t => t.tipo === "tarea") || []

    return (
      <div style={{ padding: "2rem" }}>
        <button onClick={() => navigate(`/curso/${codigoCurso}`)} style={{ marginBottom: "1rem" }}>
          ← Volver
        </button>
        <h2>Tareas de: {selectedComponent.nombre}</h2>

        {tareas.length > 0 ? (
          tareas.map((tarea, idx) => {
            const progress = calculateProgress(tarea)
            console.log("Tarea:", tarea)
            const actividades = tarea.children?.filter(a => a.tipo === "actividad") || []

            return (
              <div key={tarea.id} style={{
                background: "#fff",
                border: "1px solid #ccc",
                borderRadius: "12px",
                padding: "1rem",
                marginBottom: "1rem"
              }}>
                <h3>Tarea #{idx + 1}: {tarea.nombre}</h3>
                <p>{tarea.descripcion}</p>
                <div className="progress-bar-container">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${progress}%`,
                      backgroundColor: getProgressColor(progress)
                    }}
                  />
                </div>
                {
                  console.log("Actividades de la tarea:", actividades)
                }
                <p style={{ fontSize: "0.9rem", color: "#555" }}>
                  {actividades.length} actividades - {progress}% completado
                </p>
              </div>
            )
          })
        ) : (
          <p>Este componente aún no tiene tareas.</p>
        )}
      </div>
    )
  }


  if (loading) return <div style={{ padding: "2rem" }}>Cargando curso...</div>
  if (!curso) return <div style={{ padding: "2rem" }}>Curso no encontrado</div>

  return (
    <div className="course-detail">
      <h1>{curso.nombre}</h1>
      <p><strong>Código:</strong> {curso.codigo_curso}</p>
      <p><strong>Descripción:</strong> {curso.descripcion}</p>

      <hr style={{ margin: "2rem 0" }} />
      {currentView === "overview" ? (
        <>
          <h2>Estructura del curso</h2>
          {estructura.length > 0 ? (
            estructura.map(renderLevel)
          ) : (
            <p>No hay estructura definida para este curso.</p>
          )}
        </>
      ) : (
        renderComponentTasks()
      )}


      <style>{`
        .component-card {
          background: white;
          padding: 1rem;
          margin: 1rem 0;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        }
        .component-header {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .component-icon {
          background: #f0f0f0;
          padding: 0.5rem;
          border-radius: 50%;
        }
        .progress-bar-container {
          background: #eee;
          height: 8px;
          border-radius: 4px;
          overflow: hidden;
          margin-top: 0.5rem;
        }
        .progress-fill {
          height: 8px;
          transition: width 0.3s ease;
        }
        .module-section {
          padding: 1rem;
          background: #f9f9f9;
          border-radius: 12px;
          margin-bottom: 2rem;
        }
        .components-list {
          margin-top: 1rem;
        }
        .level-section {
          padding: 2rem 1rem;
          border: 1px solid #ddd;
          border-radius: 12px;
          margin-bottom: 2rem;
          background: #fff;
        }
      `}</style>
    </div>
  )
}

export default CursoDetalle
