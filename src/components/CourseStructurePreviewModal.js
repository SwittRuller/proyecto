"use client"
import { useState } from "react"
import { X, BookOpen, Layers, Package, CheckSquare, Play, ArrowLeft } from "lucide-react"

const CourseStructurePreviewModal = ({ isOpen, onClose, course, structure }) => {
  const [currentView, setCurrentView] = useState("overview") // 'overview' | 'component'
  const [selectedComponent, setSelectedComponent] = useState(null)

  if (!isOpen) return null

  // Función para calcular progreso real basado en la estructura
  const calculateProgress = (item) => {
    if (!item.children || item.children.length === 0) {
      // Para elementos sin hijos, simular progreso basado en ID
      return Math.floor((item.id % 10) * 10) + 10
    }
    // Para elementos con hijos, calcular progreso promedio
    const childrenProgress = item.children.map((child) => calculateProgress(child))
    const avgProgress = childrenProgress.reduce((sum, progress) => sum + progress, 0) / childrenProgress.length
    return Math.floor(avgProgress)
  }

  // Función para obtener el color del progreso
  const getProgressColor = (progress) => {
    if (progress >= 80) return "#4CAF50"
    if (progress >= 50) return "#FF9800"
    if (progress >= 20) return "#FFC107"
    return "#E0E0E0"
  }

  // Función para obtener el color por tipo
  const getTypeColor = (type) => {
    const colors = {
      nivel: "#2E7D32",
      modulo: "#1976D2",
      componente: "#7B1FA2",
      tarea: "#F57C00",
      actividad: "#D32F2F",
    }
    return colors[type] || "#2E7D32"
  }

  // Función para obtener el icono por tipo
  const getIcon = (type) => {
    const icons = {
      nivel: <BookOpen className="w-4 h-4" />,
      modulo: <Layers className="w-4 h-4" />,
      componente: <Package className="w-4 h-4" />,
      tarea: <CheckSquare className="w-4 h-4" />,
      actividad: <Play className="w-4 h-4" />,
    }
    return icons[type] || <BookOpen className="w-4 h-4" />
  }

  // Manejar click en componente
  const handleComponentClick = (component) => {
    setSelectedComponent(component)
    setCurrentView("component")
  }

  // Volver a la vista general
  const handleBackToOverview = () => {
    setCurrentView("overview")
    setSelectedComponent(null)
  }

  // Renderizar componente circular
  const renderCircularComponent = (component) => {
    const progress = calculateProgress(component)
    const isCompleted = progress >= 100

    return (
      <div key={component.id} className="circular-component" onClick={() => handleComponentClick(component)}>
        <div className={`component-circle ${isCompleted ? "completed" : ""}`}>
          <div className="component-icon" style={{ color: getTypeColor(component.tipo) }}>
            {getIcon(component.tipo)}
          </div>
          <div className="component-progress-ring">
            <svg className="progress-circle" width="80" height="80">
              <circle className="progress-track" cx="40" cy="40" r="35" fill="none" stroke="#e9ecef" strokeWidth="4" />
              <circle
                className="progress-bar"
                cx="40"
                cy="40"
                r="35"
                fill="none"
                stroke={getProgressColor(progress)}
                strokeWidth="4"
                strokeDasharray={`${2 * Math.PI * 35}`}
                strokeDashoffset={`${2 * Math.PI * 35 * (1 - progress / 100)}`}
                transform="rotate(-90 40 40)"
              />
            </svg>
            <div className="progress-text">{progress}%</div>
          </div>
        </div>
        <div className="component-info">
          <h4 className="component-name">{component.nombre}</h4>
          <p className="component-status">{progress}% completado</p>
        </div>
      </div>
    )
  }

  // Renderizar módulo con componentes circulares
  const renderModule = (module) => {
    const progress = calculateProgress(module)
    const components = module.children?.filter((child) => child.tipo === "componente") || []

    return (
      <div key={module.id} className="module-card">
        <div className="module-header">
          <div className="module-info">
            <div className="module-icon" style={{ color: getTypeColor(module.tipo) }}>
              {getIcon(module.tipo)}
            </div>
            <div>
              <h3 className="module-title">{module.nombre}</h3>
              <p className="module-description">{module.descripcion}</p>
            </div>
          </div>
          <div className="module-progress">
            <div className="progress-bar-module">
              <div
                className="progress-fill-module"
                style={{
                  width: `${progress}%`,
                  backgroundColor: getProgressColor(progress),
                }}
              />
            </div>
            <span className="progress-text-module">{progress}% completado</span>
          </div>
        </div>

        {components.length > 0 && (
          <div className="components-grid">{components.map((component) => renderCircularComponent(component))}</div>
        )}
      </div>
    )
  }

  // Renderizar nivel con sus módulos
  const renderLevel = (level) => {
    const modules = level.children?.filter((child) => child.tipo === "modulo") || []

    return (
      <div key={level.id} className="level-section">
        <div className="level-header">
          <div className="level-badge" style={{ backgroundColor: getTypeColor(level.tipo) }}>
            NIVEL #{level.orden || 1}
          </div>
          <h1 className="level-title">{level.nombre}</h1>
          <p className="level-description">{level.descripcion}</p>
        </div>

        <div className="modules-grid">
          {modules.length > 0 ? (
            modules.map((module) => renderModule(module))
          ) : (
            <div className="empty-modules">
              <p>No hay módulos definidos para este nivel</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Renderizar vista de tareas del componente
  const renderComponentTasks = () => {
    if (!selectedComponent) return null

    const tasks = selectedComponent.children?.filter((child) => child.tipo === "tarea") || []

    return (
      <div className="component-tasks-view">
        <div className="tasks-header">
          <button className="back-button" onClick={handleBackToOverview}>
            <ArrowLeft className="w-4 h-4" />
            Volver a la estructura
          </button>
          <div className="component-info-header">
            <div className="component-badge" style={{ backgroundColor: getTypeColor(selectedComponent.tipo) }}>
              COMPONENTE
            </div>
            <h2 className="component-title">{selectedComponent.nombre}</h2>
            <p className="component-description">{selectedComponent.descripcion}</p>
          </div>
        </div>

        <div className="tasks-list">
          {tasks.length > 0 ? (
            tasks.map((task) => {
              const progress = calculateProgress(task)
              const activities = task.children?.filter((child) => child.tipo === "actividad") || []

              return (
                <div key={task.id} className="task-card">
                  <div className="task-header">
                    <div className="task-info">
                      <div className="task-icon" style={{ color: getTypeColor(task.tipo) }}>
                        {getIcon(task.tipo)}
                      </div>
                      <div className="task-details">
                        <h3 className="task-name">Tarea #{task.orden || 1}</h3>
                        <h4 className="task-title">{task.nombre}</h4>
                        <p className="task-description">{task.descripcion}</p>
                      </div>
                    </div>
                    <div className="task-progress">
                      <div className="progress-circle-task">
                        <svg width="60" height="60">
                          <circle cx="30" cy="30" r="25" fill="none" stroke="#e9ecef" strokeWidth="4" />
                          <circle
                            cx="30"
                            cy="30"
                            r="25"
                            fill="none"
                            stroke={getProgressColor(progress)}
                            strokeWidth="4"
                            strokeDasharray={`${2 * Math.PI * 25}`}
                            strokeDashoffset={`${2 * Math.PI * 25 * (1 - progress / 100)}`}
                            transform="rotate(-90 30 30)"
                          />
                        </svg>
                        <div className="progress-text-task">{progress}%</div>
                      </div>
                      <span className="progress-label">
                        {activities.length}/{activities.length} completado
                      </span>
                    </div>
                  </div>

                  {activities.length > 0 && (
                    <div className="activities-section">
                      <h5 className="activities-title">Actividades {activities.length}</h5>
                      <p className="activities-description">
                        Este ítem permite asegurar la pregunta con una respuesta del 100%
                      </p>
                    </div>
                  )}
                </div>
              )
            })
          ) : (
            <div className="empty-tasks">
              <div className="empty-icon">📝</div>
              <h3>No hay tareas definidas</h3>
              <p>Este componente aún no tiene tareas configuradas</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <h2>
              {currentView === "overview"
                ? "Vista Previa de la Estructura del Curso"
                : `Tareas del Componente: ${selectedComponent?.nombre}`}
            </h2>
            {course && currentView === "overview" && <p className="course-name">{course.nombre}</p>}
          </div>
          <button className="close-button" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="modal-body">
          {currentView === "overview" ? (
            <div className="course-overview">
              {structure && structure.length > 0 ? (
                structure.map((level) => renderLevel(level))
              ) : (
                <div className="empty-structure">
                  <div className="empty-icon">📚</div>
                  <h3>No hay estructura definida</h3>
                  <p>La estructura del curso aún no ha sido configurada</p>
                </div>
              )}
            </div>
          ) : (
            renderComponentTasks()
          )}
        </div>

        <style jsx>{`
          .modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1000;
            padding: 20px;
          }

          .modal-content {
            background: white;
            border-radius: 20px;
            overflow: hidden;
            width: 100%;
            max-width: 1400px;
            max-height: 90vh;
            display: flex;
            flex-direction: column;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          }

          .modal-header {
            background: linear-gradient(135deg, #2E7D32, #1B5E20);
            color: white;
            padding: 24px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }

          .modal-title h2 {
            margin: 0 0 4px 0;
            font-size: 1.5rem;
            font-weight: 600;
          }

          .course-name {
            margin: 0;
            opacity: 0.9;
            font-size: 1rem;
          }

          .close-button {
            background: rgba(255, 255, 255, 0.2);
            color: white;
            border: none;
            border-radius: 8px;
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.3s;
          }

          .close-button:hover {
            background: rgba(255, 255, 255, 0.3);
            transform: scale(1.05);
          }

          .modal-body {
            flex: 1;
            overflow-y: auto;
            background: #f8f9fa;
          }

          /* VISTA GENERAL */
          .course-overview {
            padding: 30px;
            max-width: 1200px;
            margin: 0 auto;
          }

          .level-section {
            margin-bottom: 40px;
          }

          .level-header {
            text-align: center;
            margin-bottom: 30px;
            background: white;
            padding: 30px;
            border-radius: 16px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
          }

          .level-badge {
            display: inline-block;
            color: white;
            padding: 8px 24px;
            border-radius: 25px;
            font-weight: bold;
            font-size: 14px;
            margin-bottom: 15px;
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
          }

          .level-title {
            font-size: 2rem;
            font-weight: 700;
            color: #2c3e50;
            margin: 0 0 10px 0;
          }

          .level-description {
            color: #666;
            font-size: 1.1rem;
            margin: 0;
            line-height: 1.5;
          }

          .modules-grid {
            display: flex;
            flex-direction: column;
            gap: 25px;
          }

          .module-card {
            background: white;
            border-radius: 16px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            overflow: hidden;
            border: 2px solid #e9ecef;
            transition: all 0.3s;
          }

          .module-card:hover {
            border-color: #1976D2;
            box-shadow: 0 6px 25px rgba(25, 118, 210, 0.15);
          }

          .module-header {
            padding: 25px;
            background: linear-gradient(135deg, #f8f9fa, #e9ecef);
            border-bottom: 1px solid #dee2e6;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }

          .module-info {
            display: flex;
            align-items: center;
            gap: 15px;
          }

          .module-icon {
            padding: 12px;
            background: rgba(25, 118, 210, 0.1);
            border-radius: 12px;
            font-size: 1.2rem;
          }

          .module-title {
            font-size: 1.4rem;
            font-weight: 600;
            color: #2c3e50;
            margin: 0 0 5px 0;
          }

          .module-description {
            color: #6c757d;
            margin: 0;
            font-size: 0.95rem;
            line-height: 1.4;
          }

          .module-progress {
            text-align: right;
            min-width: 150px;
          }

          .progress-bar-module {
            height: 8px;
            background: #e9ecef;
            border-radius: 10px;
            overflow: hidden;
            margin-bottom: 8px;
            width: 120px;
          }

          .progress-fill-module {
            height: 100%;
            transition: width 0.3s ease;
            border-radius: 10px;
          }

          .progress-text-module {
            font-size: 0.9rem;
            font-weight: 600;
            color: #6c757d;
          }

          .components-grid {
            padding: 30px;
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 25px;
            justify-items: center;
          }

          .circular-component {
            display: flex;
            flex-direction: column;
            align-items: center;
            cursor: pointer;
            transition: all 0.3s;
            padding: 15px;
            border-radius: 12px;
          }

          .circular-component:hover {
            transform: translateY(-5px);
            background: rgba(123, 31, 162, 0.05);
          }

          .component-circle {
            position: relative;
            margin-bottom: 12px;
          }

          .component-circle.completed {
            filter: drop-shadow(0 4px 12px rgba(76, 175, 80, 0.3));
          }

          .progress-circle {
            transform: rotate(-90deg);
          }

          .progress-track {
            opacity: 0.3;
          }

          .progress-bar {
            transition: stroke-dashoffset 0.5s ease;
          }

          .component-icon {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 1.5rem;
          }

          .progress-text {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 0.8rem;
            font-weight: 600;
            color: #2c3e50;
            margin-top: 8px;
          }

          .component-info {
            text-align: center;
          }

          .component-name {
            font-size: 0.9rem;
            font-weight: 600;
            color: #2c3e50;
            margin: 0 0 4px 0;
          }

          .component-status {
            font-size: 0.8rem;
            color: #6c757d;
            margin: 0;
          }

          /* VISTA DE TAREAS */
          .component-tasks-view {
            padding: 30px;
            max-width: 1000px;
            margin: 0 auto;
          }

          .tasks-header {
            margin-bottom: 30px;
          }

          .back-button {
            background: rgba(46, 125, 50, 0.1);
            color: #2E7D32;
            border: 1px solid rgba(46, 125, 50, 0.3);
            padding: 10px 16px;
            border-radius: 8px;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 500;
            margin-bottom: 20px;
            transition: all 0.2s;
          }

          .back-button:hover {
            background: rgba(46, 125, 50, 0.2);
            transform: translateX(-2px);
          }

          .component-info-header {
            background: white;
            padding: 25px;
            border-radius: 16px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            text-align: center;
          }

          .component-badge {
            display: inline-block;
            color: white;
            padding: 6px 16px;
            border-radius: 20px;
            font-weight: bold;
            font-size: 12px;
            margin-bottom: 12px;
            text-transform: uppercase;
          }

          .component-title {
            font-size: 1.8rem;
            font-weight: 700;
            color: #2c3e50;
            margin: 0 0 8px 0;
          }

          .component-description {
            color: #6c757d;
            font-size: 1rem;
            margin: 0;
            line-height: 1.5;
          }

          .tasks-list {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }

          .task-card {
            background: white;
            border-radius: 16px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            overflow: hidden;
            border: 2px solid #e9ecef;
            transition: all 0.3s;
          }

          .task-card:hover {
            border-color: #F57C00;
            box-shadow: 0 6px 25px rgba(245, 124, 0, 0.15);
          }

          .task-header {
            padding: 25px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }

          .task-info {
            display: flex;
            align-items: center;
            gap: 15px;
            flex: 1;
          }

          .task-icon {
            padding: 12px;
            background: rgba(245, 124, 0, 0.1);
            border-radius: 12px;
            font-size: 1.2rem;
          }

          .task-details h3 {
            font-size: 0.9rem;
            font-weight: 600;
            color: #F57C00;
            margin: 0 0 4px 0;
            text-transform: uppercase;
          }

          .task-title {
            font-size: 1.2rem;
            font-weight: 600;
            color: #2c3e50;
            margin: 0 0 6px 0;
          }

          .task-description {
            color: #6c757d;
            margin: 0;
            font-size: 0.95rem;
            line-height: 1.4;
          }

          .task-progress {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
          }

          .progress-circle-task {
            position: relative;
          }

          .progress-text-task {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 0.9rem;
            font-weight: 600;
            color: #2c3e50;
          }

          .progress-label {
            font-size: 0.8rem;
            color: #6c757d;
            font-weight: 500;
          }

          .activities-section {
            padding: 20px 25px;
            background: #f8f9fa;
            border-top: 1px solid #e9ecef;
          }

          .activities-title {
            font-size: 1rem;
            font-weight: 600;
            color: #2c3e50;
            margin: 0 0 6px 0;
          }

          .activities-description {
            color: #6c757d;
            margin: 0;
            font-size: 0.9rem;
            line-height: 1.4;
          }

          /* ESTADOS VACÍOS */
          .empty-structure, .empty-modules, .empty-tasks {
            text-align: center;
            padding: 60px 20px;
            color: #6c757d;
          }

          .empty-icon {
            font-size: 4rem;
            margin-bottom: 16px;
          }

          .empty-structure h3, .empty-modules p, .empty-tasks h3 {
            margin: 0 0 8px 0;
            color: #2c3e50;
          }

          .empty-tasks p {
            margin: 0;
            color: #6c757d;
          }

          /* RESPONSIVE */
          @media (max-width: 768px) {
            .modal-content {
              margin: 10px;
              max-height: 95vh;
            }

            .course-overview, .component-tasks-view {
              padding: 20px;
            }

            .components-grid {
              grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
              gap: 20px;
              padding: 20px;
            }

            .module-header, .task-header {
              flex-direction: column;
              align-items: flex-start;
              gap: 15px;
            }

            .module-progress, .task-progress {
              align-self: stretch;
              text-align: left;
            }

            .level-title {
              font-size: 1.5rem;
            }

            .component-title {
              font-size: 1.4rem;
            }
          }
        `}</style>
      </div>
    </div>
  )
}

export default CourseStructurePreviewModal
