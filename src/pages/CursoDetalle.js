import React, { useEffect, useState } from "react"
import { useParams } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { BookOpen, Layers, Package, CheckSquare, Play, Clock, Trophy, Target, ArrowLeft, Coins, Zap } from "lucide-react"
import { useNavigate } from "react-router-dom"

const CursoDetalle = () => {
  const { codigoCurso, structureId } = useParams()
  const {
    fetchCourses,
    getCourseStructureStudent,
    studentProgress,
    utmCoins,
    studentStreak,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    getTaskActivityProgress,
    initializeStudentData
  } = useFuncion()

  const [curso, setCurso] = useState(null)
  const [estructura, setEstructura] = useState([])
  const [loading, setLoading] = useState(true)
  const [firstComponentId, setFirstComponentId] = useState(null);
  const currentView = structureId ? "component" : "overview"
  const selectedComponent = estructura
    .flatMap(nivel => nivel.children || [])
    .flatMap(modulo => modulo.children || [])
    .find(component => component.id === parseInt(structureId))
  const navigate = useNavigate()


  useEffect(() => {
    if (!utmCoins || !studentStreak) {
      initializeStudentData()
    }
    // Sólo depende de utmCoins y studentStreak
  }, [utmCoins, studentStreak, initializeStudentData])

  useEffect(() => {
    let isMounted = true
    setLoading(true)

    const fetchData = async () => {
      try {
        const courseData = await fetchCourses({ search: codigoCurso })
        if (!isMounted) return

        const found = courseData.courses.find(c => c.codigo_curso === codigoCurso)
        setCurso(found || null)

        if (found) {
          const structureData = await getCourseStructureStudent(found.id)
          if (!isMounted) return
          console.log("Datos del curso con progreso:", structureData)
          if (found && structureData.structure.length > 0) {
            const niv = structureData.structure[0];
            const mod = niv.children?.[0];
            const comp = mod?.children?.[0];
            if (comp) setFirstComponentId(comp.id);
          }
          setEstructura(structureData.structure)
        }
      } catch (err) {
        console.error("Error cargando curso:", err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchData()

    return () => {
      isMounted = false
    }
    // 👉 Sólo se vuelve a disparar cuando cambie `codigoCurso`
    // y **asumiendo** que fetchCourses/getCourseStructureStudent vienen
    // memoizados (useCallback) en el contexto:
  }, [codigoCurso, fetchCourses, getCourseStructureStudent])

  const handleComponentClick = (component) => {
    if (curso && isUnlocked(component)) {
      navigate(`/curso/${codigoCurso}/tarea/${component.id}`);
    }
  };


  // Función para calcular progreso real basado en el contexto
  const calculateRealProgress = (item) => {
    if (!curso) return 0
    return getElementProgress(curso.id, item.id)
  }

  // Función para contar actividades completadas usando el contexto
  const getActivityProgress = (tarea) => {
    if (!tarea.children || !curso) return { completed: 0, total: 0 }

    const actividades = tarea.children.filter(child => child.tipo === 'actividad')
    return getTaskActivityProgress(curso.id, tarea.id, actividades)
  }

  // Verificar estados usando el contexto
  const isCompleted = (item) => curso ? isElementCompleted(curso.id, item.id) : false
  const isUnlocked = (item) => {
    if (!curso) return false;
    // Si es el primer componente, siempre unlocked:
    if (item.id === firstComponentId) return true;
    return isElementUnlocked(curso.id, item.id);
  };


  useEffect(() => {
    // Sólo chequear si estamos en “tarea” (structureId) 
    // y ya cargó todo
    if (!loading && !progressLoading && structureId) {
      // Si el componente no existe o no está desbloqueado:
      if (!selectedComponent || !isUnlocked(selectedComponent)) {
        // Redirige al overview del curso
        navigate(`/curso/${codigoCurso}`, { replace: true });
      }
    }
  }, [
    loading,
    progressLoading,
    structureId,
    selectedComponent,
    isUnlocked,
    navigate,
    codigoCurso
  ]);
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

  const ProgressBar = ({ progress, size = "normal" }) => {
    const height = size === "small" ? "6px" : "8px"
    const borderRadius = size === "small" ? "3px" : "4px"

    return (
      <div className="progress-container" style={{
        background: "#eee",
        height,
        borderRadius,
        overflow: "hidden",
        margin: "0.5rem 0"
      }}>
        <div
          className="progress-fill"
          style={{
            height: "100%",
            width: `${progress}%`,
            backgroundColor: getProgressColor(progress),
            transition: "width 0.3s ease",
            borderRadius
          }}
        />
      </div>
    )
  }

  const ActivityProgress = ({ completed, total }) => {
    const percentage = total > 0 ? (completed / total) * 100 : 0

    return (
      <div className="activity-progress">
        <div className="activity-stats">
          <div className="stat-item">
            <Target className="w-4 h-4" />
            <span>{completed}/{total} actividades</span>
          </div>
          <div className="stat-percentage">
            {Math.round(percentage)}%
          </div>
        </div>
        <ProgressBar progress={percentage} size="small" />

        <div className="activity-dots">
          {Array.from({ length: total }, (_, index) => (
            <div
              key={index}
              className={`activity-dot ${index < completed ? 'completed' : 'pending'}`}
            />
          ))}
        </div>
      </div>
    )
  }

  // Componente para mostrar gamificación
  const GamificationStats = () => (
    <div className="gamification-stats">
      <div className="stat-card">
        <div className="stat-icon">
          <Coins className="w-5 h-5" />
        </div>
        <div className="stat-info">
          <span className="stat-value">{utmCoins?.cantidad_actual || 0}</span>
          <span className="stat-label">UTMCoins</span>
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-icon">
          <Zap className="w-5 h-5" />
        </div>
        <div className="stat-info">
          <span className="stat-value">{studentStreak?.racha_actual_dias || 0}</span>
          <span className="stat-label">Días seguidos</span>
        </div>
      </div>
    </div>
  )

  const renderComponent = (component) => {
    const progress = calculateRealProgress(component)
    const isComponentCompleted = isCompleted(component)
    const isComponentUnlocked = isUnlocked(component)

    return (
      <div
        key={component.id}
        className={`component-card ${isComponentCompleted ? 'completed' : ''} ${!isComponentUnlocked ? 'locked' : ''}`}
        onClick={() => handleComponentClick(component)}
        style={{ cursor: isComponentUnlocked ? "pointer" : "not-allowed" }}
      >
        <div className="component-header" style={{ borderLeft: `6px solid ${getTypeColor(component.tipo)}` }}>
          <div className="component-icon" style={{ background: isComponentCompleted ? "#4CAF50" : "#f0f0f0" }}>
            {isComponentCompleted ? <Trophy className="w-4 h-4 text-white" /> : getIcon(component.tipo)}
          </div>
          <div className="component-info">
            <h4>{component.nombre}</h4>
            <p>{component.descripcion}</p>
            {!isComponentUnlocked && <span className="locked-badge">Bloqueado</span>}
          </div>
          <div className="component-progress-info">
            <div className="progress-number">{progress}%</div>
            {isComponentCompleted && (
              <div className="completion-date">
                <Clock className="w-3 h-3" />
                <span>Completado</span>
              </div>
            )}
          </div>
        </div>
        <ProgressBar progress={progress} />
      </div>
    )
  }

  const renderModule = (modulo) => {
    const progress = calculateRealProgress(modulo)

    return (
      <div key={modulo.id} className="module-section">
        <div className="module-header">
          <h3 style={{ color: getTypeColor(modulo.tipo) }}>{modulo.nombre}</h3>
          <div className="module-progress">
            <span className="progress-text">{progress}% completado</span>
          </div>
        </div>
        <p>{modulo.descripcion}</p>
        <ProgressBar progress={progress} />
        <div className="components-list">
          {modulo.children?.filter(c => c.tipo === "componente").map(renderComponent)}
        </div>
      </div>
    )
  }

  const renderLevel = (nivel) => {
    const progress = calculateRealProgress(nivel)

    return (
      <div key={nivel.id} className="level-section">
        <div className="level-header">
          <h2 style={{ color: getTypeColor(nivel.tipo) }}>Nivel: {nivel.nombre}</h2>
          <div className="level-progress">
            <span className="progress-text">{progress}% completado</span>
          </div>
        </div>
        <p>{nivel.descripcion}</p>
        <ProgressBar progress={progress} />
        <div className="modules-list">
          {nivel.children?.filter(m => m.tipo === "modulo").map(renderModule)}
        </div>
      </div>
    )
  }

  const renderComponentTasks = () => {
    if (!selectedComponent) return null
    const tareas = selectedComponent.children?.filter(t => t.tipo === "tarea") || []

    return (
      <div className="task-view">
        <div className="task-header">
          <button
            onClick={() => navigate(`/curso/${codigoCurso}`)}
            className="back-button"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver
          </button>
          <div>
            <h2>{selectedComponent.nombre}</h2>
            <p>{selectedComponent.descripcion}</p>
          </div>
        </div>

        {tareas.length > 0 ? (
          <div className="tasks-list">
            {tareas.map((tarea, idx) => {
              const progress = calculateRealProgress(tarea)
              const { completed, total } = getActivityProgress(tarea)
              const isTareaCompleted = isCompleted(tarea)
              const tareaProgress = curso ? studentProgress[curso.id]?.[tarea.id] : null

              return (
                <div key={tarea.id} className={`task-card ${isTareaCompleted ? 'completed' : ''}`}>
                  <div className="task-header-content">
                    <div className="task-icon">
                      {isTareaCompleted ? (
                        <Trophy className="w-5 h-5 text-green-600" />
                      ) : (
                        <CheckSquare className="w-5 h-5" />
                      )}
                    </div>
                    <div className="task-info">
                      <h3>Tarea #{idx + 1}: {tarea.nombre}</h3>
                      <p>{tarea.descripcion}</p>
                    </div>
                    <div className="task-status">
                      {isTareaCompleted && (
                        <div className="completion-badge">
                          ✓ Completada
                        </div>
                      )}
                    </div>
                  </div>

                  <ActivityProgress completed={completed} total={total} />

                  {tareaProgress?.fecha_completado && (
                    <div className="completion-info">
                      <Clock className="w-4 h-4" />
                      <span>Completada el {new Date(tareaProgress.fecha_completado).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="no-tasks">
            <Package className="w-12 h-12 text-gray-400" />
            <p>Este componente aún no tiene tareas.</p>
          </div>
        )}
      </div>
    )
  }

  if (loading || progressLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando curso y progreso...</p>
      </div>
    )
  }

  if (!curso) {
    return (
      <div className="error-container">
        <p>Curso no encontrado</p>
      </div>
    )
  }

  return (
    <div className="course-detail">
      <div className="course-header">
        <div className="course-title-section">
          <h1>{curso.nombre}</h1>
          <div className="course-info">
            <p><strong>Código:</strong> {curso.codigo_curso}</p>
            <p><strong>Descripción:</strong> {curso.descripcion}</p>
          </div>
        </div>

        <GamificationStats />
      </div>

      <hr className="divider" />

      {currentView === "overview" ? (
        <div className="course-structure">
          <h2>Estructura del curso</h2>
          {estructura.length > 0 ? (
            estructura.map(renderLevel)
          ) : (
            <div className="no-structure">
              <BookOpen className="w-12 h-12 text-gray-400" />
              <p>No hay estructura definida para este curso.</p>
            </div>
          )}
        </div>
      ) : (
        renderComponentTasks()
      )}

      <style>{`
        .course-detail {
          padding: 2rem;
          max-width: 1200px;
          margin: 0 auto;
        }

        .course-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 2rem;
          gap: 2rem;
        }

        .course-title-section {
          flex: 1;
        }

        .course-header h1 {
          color: #1976D2;
          margin-bottom: 1rem;
        }

        .course-info {
          display: flex;
          gap: 2rem;
          flex-wrap: wrap;
        }

        .gamification-stats {
          display: flex;
          gap: 1rem;
        }

        .stat-card {
          background: white;
          border-radius: 12px;
          padding: 1rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          display: flex;
          align-items: center;
          gap: 0.75rem;
          min-width: 120px;
        }

        .stat-icon {
          background: #f0f0f0;
          padding: 0.5rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .stat-info {
          display: flex;
          flex-direction: column;
        }

        .stat-value {
          font-size: 1.25rem;
          font-weight: bold;
          color: #1976D2;
        }

        .stat-label {
          font-size: 0.8rem;
          color: #666;
        }

        .divider {
          border: none;
          height: 1px;
          background: #e0e0e0;
          margin: 2rem 0;
        }

        .component-card {
          background: white;
          padding: 1.5rem;
          margin: 1rem 0;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.05);
          border: 2px solid transparent;
          transition: all 0.3s ease;
        }

        .component-card:hover:not(.locked) {
          box-shadow: 0 6px 20px rgba(0,0,0,0.1);
          transform: translateY(-2px);
        }

        .component-card.completed {
          border-color: #4CAF50;
          background: linear-gradient(135deg, #ffffff 0%, #f1f8e9 100%);
        }

        .component-card.locked {
          opacity: 0.6;
          background: #f5f5f5;
        }

        .component-header {
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .component-icon {
          padding: 0.75rem;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .component-info {
          flex: 1;
        }

        .component-info h4 {
          margin: 0 0 0.5rem 0;
          color: #333;
        }

        .component-info p {
          margin: 0;
          color: #666;
          font-size: 0.9rem;
        }

        .locked-badge {
          background: #ff9800;
          color: white;
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          margin-top: 0.5rem;
          display: inline-block;
        }

        .component-progress-info {
          text-align: right;
        }

        .progress-number {
          font-size: 1.2rem;
          font-weight: bold;
          color: #1976D2;
        }

        .completion-date {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          color: #4CAF50;
          font-size: 0.8rem;
          margin-top: 0.25rem;
        }

        .module-section, .level-section {
          background: white;
          border-radius: 12px;
          padding: 2rem;
          margin-bottom: 2rem;
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }

        .module-header, .level-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .progress-text {
          color: #666;
          font-size: 0.9rem;
        }

        .task-view {
          padding: 2rem;
        }

        .task-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .back-button {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 1rem;
          background: #f5f5f5;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.2s;
        }

        .back-button:hover {
          background: #e0e0e0;
        }

        .task-card {
          background: white;
          border-radius: 12px;
          padding: 1.5rem;
          margin-bottom: 1.5rem;
          box-shadow: 0 4px 12px rgba(0,0,0,0.05);
          border: 2px solid transparent;
        }

        .task-card.completed {
          border-color: #4CAF50;
          background: linear-gradient(135deg, #ffffff 0%, #f1f8e9 100%);
        }

        .task-header-content {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
          margin-bottom: 1rem;
        }

        .task-icon {
          padding: 0.5rem;
          background: #f0f0f0;
          border-radius: 8px;
        }

        .task-info {
          flex: 1;
        }

        .task-info h3 {
          margin: 0 0 0.5rem 0;
          color: #333;
        }

        .task-info p {
          margin: 0;
          color: #666;
        }

        .completion-badge {
          background: #4CAF50;
          color: white;
          padding: 0.5rem 1rem;
          border-radius: 20px;
          font-size: 0.9rem;
          font-weight: 500;
        }

        .activity-progress {
          background: #f8f9fa;
          padding: 1rem;
          border-radius: 8px;
          margin: 1rem 0;
        }

        .activity-stats {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5rem;
        }

        .stat-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: #555;
        }

        .stat-percentage {
          font-weight: bold;
          color: #1976D2;
        }

        .activity-dots {
          display: flex;
          gap: 0.5rem;
          margin-top: 0.75rem;
          flex-wrap: wrap;
        }

        .activity-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          transition: all 0.3s ease;
        }

        .activity-dot.completed {
          background: #4CAF50;
        }

        .activity-dot.pending {
          background: #e0e0e0;
        }

        .completion-info {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: #4CAF50;
          font-size: 0.9rem;
          margin-top: 1rem;
        }

        .loading-container, .error-container, .no-structure, .no-tasks {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 4rem 2rem;
          text-align: center;
          color: #666;
        }

        .loading-spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f3f3f3;
          border-top: 4px solid #1976D2;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-bottom: 1rem;
        }

        @keyframes spin {
          0% { transform: rotate(0deg) }
          100% { transform: rotate(360deg) }
        }

        @media (max-width: 768px) {
          .course-detail {
            padding: 1rem;
          }
          
          .course-header {
            flex-direction: column;
            align-items: flex-start;
          }
          
          .gamification-stats {
            width: 100%;
            justify-content: space-between;
          }
          
          .component-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.5rem;
          }
          
          .component-progress-info {
            text-align: left;
          }
          
          .module-header, .level-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.5rem;
          }
          
          .activity-dots {
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  )
}

export default CursoDetalle