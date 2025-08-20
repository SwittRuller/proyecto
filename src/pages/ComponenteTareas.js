// src/pages/ComponenteTareas.jsx
import React, { useEffect, useMemo, useState, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import { ArrowLeft, Package, CheckSquare, Trophy, Clock, HelpCircle, Gamepad2 } from "lucide-react"
import TareasModal from "../components/tareas/tareasmodal"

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

  // Estado modal de tareas
  const [taskModal, setTaskModal] = useState({
    open: false,
    tarea: null,
    actividades: []
  })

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
          // primer componente desbloqueado "gratis"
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
    const id = parseInt(structureId, 10)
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
        navigate(`/curso/${codigoCurso}`, { replace: true })
      }
    }
  }, [loading, progressLoading, selectedComponent, codigoCurso, navigate])

  // === Helpers: actividades sin duplicados ===
  const collectTaskActivities = useCallback((tarea) => {
    if (!tarea) return []

    // 1) Si el backend ya trae actividades en children, usamos SOLO esas
    const childActs = Array.isArray(tarea.children)
      ? tarea.children.filter(ch => ch?.tipo === "actividad")
      : []

    if (childActs.length > 0) {
      // Normalizamos por si falta 'tipo_actividad'
      return childActs.map(a => ({
        ...a,
        tipo: "actividad",
        tipo_actividad: a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta") // heurística mínima
      }))
    }

    // 2) Si NO hay children de tipo actividad, construimos desde preguntas/juegos
    const list = []

    if (Array.isArray(tarea.preguntas)) {
      tarea.preguntas.forEach((p, idx) => {
        list.push({
          ...p,
          id: p.id ?? `pregunta-${tarea.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "pregunta",
          parent_id: tarea.id,
        })
      })
    }

    if (Array.isArray(tarea.juegos)) {
      tarea.juegos.forEach((g, idx) => {
        list.push({
          ...g,
          id: g.id ?? `juego-${tarea.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "juego",
          parent_id: tarea.id,
        })
      })
    }

    return list
  }, [])

  const calculateRealProgress = (item) => {
    if (!curso || !item) return 0
    return getElementProgress(curso.id, item.id)
  }

  // Conteo para dots/porcentaje y para mini resumen
  const getActivityProgress = (tarea) => {
    if (!curso || !tarea) return { completed: 0, total: 0, counts: { preguntas: 0, juegos: 0 } }
    const actividades = collectTaskActivities(tarea)

    // Contadores por tipo
    const counts = actividades.reduce(
      (acc, a) => {
        if (a.tipo_actividad === "pregunta") acc.preguntas++
        else if (a.tipo_actividad === "juego") acc.juegos++
        return acc
      },
      { preguntas: 0, juegos: 0 }
    )

    // Preferir lógica del contexto si existe
    try {
      const { completed, total } = getTaskActivityProgress(curso.id, tarea.id, actividades)
      return { completed, total, counts }
    } catch {
      const completedCount = actividades.filter(a => isElementCompleted(curso.id, a.id)).length
      return { completed: completedCount, total: actividades.length, counts }
    }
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

  // --- Modal: abrir/cerrar e iniciar ---
  const openTaskModal = useCallback((tarea) => {
    if (!tarea) return
    const actividadesRaw = collectTaskActivities(tarea)

    const actividadesVM = actividadesRaw.map(act => ({
      ...act,
      _label: act.tipo_actividad === "juego" ? "Juego" : "Pregunta",
      _completed: (curso && act?.id) ? !!isElementCompleted(curso.id, act.id) : false,
    }))

    setTaskModal({ open: true, tarea, actividades: actividadesVM })
  }, [collectTaskActivities, curso, isElementCompleted])

  const closeTaskModal = useCallback(() => {
    setTaskModal({ open: false, tarea: null, actividades: [] })
  }, [])

  const handleStartTask = useCallback(() => {
    if (!taskModal.tarea) return
    // Enviamos cursoId, componentId y las actividades ya calculadas (¡sin duplicados!)
    navigate(
      `/curso/${codigoCurso}/tarea/${taskModal.tarea.id}/resolver`,
      {
        state: {
          cursoId: curso?.id,
          componentId: selectedComponent?.id,
          tarea: taskModal.tarea,
          actividades: taskModal.actividades,
        }
      }
    )
  }, [navigate, codigoCurso, taskModal, curso?.id, selectedComponent?.id])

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
    <div
      className="task-view"
      style={{
        padding: "2rem",
        paddingBottom: "calc(var(--footer-h, 120px) + 16px)", // 👈 deja espacio para el footer fijo
        maxWidth: 1200,
        margin: "0 auto"
      }}
    >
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
        <div className="tasks-grid">
          {tareas.map((tarea, idx) => {
            const { completed, total, counts } = getActivityProgress(tarea)
            const done = isCompleted(tarea)
            const tareaProgress = studentProgress[curso.id]?.[tarea.id]

            return (
              <article
                key={tarea.id}
                className={`task-card ${done ? 'completed' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => openTaskModal(tarea)}
                onKeyDown={(e) => { if (e.key === "Enter") openTaskModal(tarea) }}
              >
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

                {(counts.preguntas > 0 || counts.juegos > 0) && (
                  <div className="mini-summary" style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    {counts.preguntas > 0 && (
                      <span
                        style={{
                          display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px",
                          borderRadius: 9999, fontSize: 12, background: "#fff7ed", color: "#c2410c",
                          border: "1px solid #fed7aa"
                        }}
                        title={`${counts.preguntas} pregunta(s)`}
                      >
                        <HelpCircle className="w-4 h-4" />
                        {counts.preguntas}
                      </span>
                    )}
                    {counts.juegos > 0 && (
                      <span
                        style={{
                          display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px",
                          borderRadius: 9999, fontSize: 12, background: "#f5f3ff", color: "#6d28d9",
                          border: "1px solid #ddd6fe"
                        }}
                        title={`${counts.juegos} juego(s)`}
                      >
                        <Gamepad2 className="w-4 h-4" />
                        {counts.juegos}
                      </span>
                    )}
                  </div>
                )}

                {tareaProgress?.fecha_completado && (
                  <div className="completion-info" style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#4CAF50", fontSize: "0.9rem", marginTop: "0.75rem" }}>
                    <Clock className="w-4 h-4" />
                    <span>Completada el {new Date(tareaProgress.fecha_completado).toLocaleDateString()}</span>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="no-tasks" style={{ textAlign: "center", color: "#666", padding: "3rem 1rem" }}>
          <Package className="w-12 h-12 text-gray-400" />
          <p>Este componente aún no tiene tareas.</p>
        </div>
      )}

      {/* Modal de tareas */}
      <TareasModal
        open={taskModal.open}
        onClose={closeTaskModal}
        tarea={taskModal.tarea}
        actividades={taskModal.actividades}
        onStart={handleStartTask}
      />

      <style>{`
/* Grid de tareas: 2 columnas en desktop, 1 en móvil */
.tasks-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;
  align-items:stretch;
}
@media (max-width: 980px){
  .tasks-grid{ grid-template-columns:1fr; }
}

/* Tarjeta de tarea: ocupa toda la celda y mantiene altura coherente */
.task-card{
  background:#fff;
  border-radius:12px;
  padding:1.5rem;
  box-shadow:0 4px 12px rgba(0,0,0,0.05);
  border:2px solid transparent;
  cursor:pointer;
  display:flex;
  flex-direction:column;
  height:100%;
  transition:box-shadow .18s ease, transform .18s ease, border-color .18s ease;
}
.task-card:hover{
  box-shadow:0 10px 24px rgba(0,0,0,.08);
  transform:translateY(-2px);
}
.task-card.completed{
  border-color:#4CAF50;
  background-image:linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%);
}

/* Progreso y estados */
.activity-progress { background: #f8f9fa; padding: 1rem; border-radius: 8px; margin: 1rem 0; }
.activity-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.stat-item { display: flex; align-items: center; gap: 0.5rem; color: #555; }
.stat-percentage { font-weight: bold; color: #1976D2; }
.activity-dots { display: flex; gap: 0.5rem; margin-top: 0.75rem; flex-wrap: wrap; }
.activity-dot { width: 12px; height: 12px; border-radius: 50%; transition: all 0.3s ease; }
.activity-dot.completed { background: #4CAF50; }
.activity-dot.pending { background: #e0e0e0; }

/* Estados globales de carga / error */
.loading-container, .error-container { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 2rem; text-align: center; color: #666; }
.loading-spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #1976D2; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 1rem; }
@keyframes spin { 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }

/* 👇 Asegura espacio extra para el footer fijo en esta página */
.task-view { padding-bottom: calc(var(--footer-h, 120px) + 16px); }
      `}</style>
    </div>
  )
}

export default ComponenteTareas
