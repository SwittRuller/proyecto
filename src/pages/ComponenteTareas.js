// src/pages/ComponenteTareas.jsx
import React, { useEffect, useMemo, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { ArrowLeft, Package, CheckSquare, Trophy, Target, Clock } from "lucide-react"

const ComponenteTareas = () => {
  const { codigoCurso, structureId } = useParams()
  const navigate = useNavigate()

  const {
    fetchCourses,
    getCourseStructureStudent,
    studentProgress,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    getTaskActivityProgress
  } = useFuncion()

  const [curso, setCurso] = useState(null)
  const [estructura, setEstructura] = useState([])
  const [loading, setLoading] = useState(true)
  const [firstComponentId, setFirstComponentId] = useState(null)

  useEffect(() => {
    let isMounted = true
    const load = async () => {
      setLoading(true)
      try {
        const courseData = await fetchCourses({ search: codigoCurso })
        if (!isMounted) return
        const found = courseData.courses.find(c => c.codigo_curso === codigoCurso)
        setCurso(found || null)

        if (found) {
          const structureData = await getCourseStructureStudent(found.id)
          if (!isMounted) return
          // detectar primer componente (para desbloqueo inicial)
          if (structureData.structure.length > 0) {
            const niv = structureData.structure[0]
            const mod = niv.children?.[0]
            const comp = mod?.children?.[0]
            if (comp) setFirstComponentId(comp.id)
          }
          setEstructura(structureData.structure)
        }
      } catch (e) {
        console.error(e)
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    load()
    return () => { isMounted = false }
  }, [codigoCurso, fetchCourses, getCourseStructureStudent])

  const selectedComponent = useMemo(() => {
    const id = parseInt(structureId)
    return estructura
      .flatMap(n => n.children || [])
      .flatMap(m => m.children || [])
      .find(c => c.id === id)
  }, [estructura, structureId])

  const isUnlocked = (item) => {
    if (!curso || !item) return false
    if (item.id === firstComponentId) return true
    return isElementUnlocked(curso.id, item.id)
  }

  useEffect(() => {
    if (!loading && !progressLoading) {
      if (!selectedComponent || !isUnlocked(selectedComponent)) {
        // Si no existe o está bloqueado, vuelve al overview
        navigate(`/curso/${codigoCurso}`, { replace: true })
      }
    }
  }, [loading, progressLoading, selectedComponent, codigoCurso, navigate])

  const calculateRealProgress = (item) => {
    if (!curso || !item) return 0
    return getElementProgress(curso.id, item.id)
  }

  const getActivityProgress = (tarea) => {
    if (!tarea?.children || !curso) return { completed: 0, total: 0 }
    const actividades = tarea.children.filter(child => child.tipo === "actividad")
    return getTaskActivityProgress(curso.id, tarea.id, actividades)
  }

  const isCompleted = (item) => (curso && item ? isElementCompleted(curso.id, item.id) : false)

  const ProgressBar = ({ progress, size = "small" }) => {
    const height = size === "small" ? "6px" : "8px"
    const radius = size === "small" ? "3px" : "4px"
    const color = progress >= 80 ? "#4CAF50" : progress >= 50 ? "#FF9800" : progress >= 20 ? "#FFC107" : "#E0E0E0"
    return (
      <div style={{ background: "#eee", height, borderRadius: radius, overflow: "hidden", margin: "0.5rem 0" }}>
        <div style={{ height: "100%", width: `${progress}%`, backgroundColor: color, transition: "width 0.3s ease" }} />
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
          <div className="stat-percentage">{Math.round(percentage)}%</div>
        </div>
        <ProgressBar progress={percentage} size="small" />
        <div className="activity-dots">
          {Array.from({ length: total }, (_, i) => (
            <div key={i} className={`activity-dot ${i < completed ? 'completed' : 'pending'}`} />
          ))}
        </div>
      </div>
    )
  }

  if (loading || progressLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando tareas del componente...</p>
      </div>
    )
  }

  if (!curso || !selectedComponent) {
    return (
      <div className="error-container">
        <p>No se pudo cargar el componente solicitado.</p>
      </div>
    )
  }

  const tareas = selectedComponent.children?.filter(t => t.tipo === "tarea") || []

  return (
    <div className="task-view" style={{ padding: "2rem", maxWidth: 1200, margin: "0 auto" }}>
      <div className="task-header" style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "2rem" }}>
        <button onClick={() => navigate(`/curso/${codigoCurso}`)} className="back-button" style={{
          display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem",
          background: "#f5f5f5", border: "none", borderRadius: 8, cursor: "pointer"
        }}>
          <ArrowLeft className="w-4 h-4" />
          Volver al curso
        </button>
        <div>
          <h2 style={{ margin: 0 }}>{selectedComponent.nombre}</h2>
          <p style={{ margin: 0, color: "#666" }}>{selectedComponent.descripcion}</p>
        </div>
      </div>

      {tareas.length > 0 ? (
        <div className="tasks-list">
          {tareas.map((tarea, idx) => {
            const progress = calculateRealProgress(tarea)
            const { completed, total } = getActivityProgress(tarea)
            const done = isCompleted(tarea)
            const tareaProgress = studentProgress[curso.id]?.[tarea.id]

            return (
              <div key={tarea.id} className={`task-card ${done ? 'completed' : ''}`} style={{
                background: "white", borderRadius: 12, padding: "1.5rem", marginBottom: "1.5rem",
                boxShadow: "0 4px 12px rgba(0,0,0,0.05)", border: "2px solid transparent",
                ...(done ? { borderColor: "#4CAF50", backgroundImage: "linear-gradient(135deg, #ffffff 0%, #f1f8e9 100%)" } : {})
              }}>
                <div className="task-header-content" style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1rem" }}>
                  <div className="task-icon" style={{ padding: 8, background: "#f0f0f0", borderRadius: 8 }}>
                    {done ? <Trophy className="w-5 h-5 text-green-600" /> : <CheckSquare className="w-5 h-5" />}
                  </div>
                  <div className="task-info" style={{ flex: 1 }}>
                    <h3 style={{ margin: "0 0 0.5rem 0" }}>Tarea #{idx + 1}: {tarea.nombre}</h3>
                    <p style={{ margin: 0, color: "#666" }}>{tarea.descripcion}</p>
                  </div>
                  <div className="task-status">
                    {done && <div className="completion-badge" style={{
                      background: "#4CAF50", color: "white", padding: "0.5rem 1rem", borderRadius: 20, fontSize: "0.9rem", fontWeight: 500
                    }}>✓ Completada</div>}
                  </div>
                </div>

                <ActivityProgress completed={completed} total={total} />

                {tareaProgress?.fecha_completado && (
                  <div className="completion-info" style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#4CAF50", fontSize: "0.9rem", marginTop: "1rem" }}>
                    <Clock className="w-4 h-4" />
                    <span>Completada el {new Date(tareaProgress.fecha_completado).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="no-tasks" style={{ textAlign: "center", color: "#666", padding: "3rem 1rem" }}>
          <Package className="w-12 h-12 text-gray-400" />
          <p>Este componente aún no tiene tareas.</p>
        </div>
      )}

      <style>{`
        .task-card.completed { border-color: #4CAF50; }
        .activity-progress { background: #f8f9fa; padding: 1rem; border-radius: 8px; margin: 1rem 0; }
        .activity-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
        .stat-item { display: flex; align-items: center; gap: 0.5rem; color: #555; }
        .stat-percentage { font-weight: bold; color: #1976D2; }
        .activity-dots { display: flex; gap: 0.5rem; margin-top: 0.75rem; flex-wrap: wrap; }
        .activity-dot { width: 12px; height: 12px; border-radius: 50%; transition: all 0.3s ease; }
        .activity-dot.completed { background: #4CAF50; }
        .activity-dot.pending { background: #e0e0e0; }
        .loading-container, .error-container { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 2rem; text-align: center; color: #666; }
        .loading-spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #1976D2; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 1rem; }
        @keyframes spin { 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }
      `}</style>
    </div>
  )
}

export default ComponenteTareas
