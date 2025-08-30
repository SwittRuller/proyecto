"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { useParams, Link } from "react-router-dom"
import { useCourseStructure } from "../../context/CourseStructureContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import CourseStructurePreviewModal from "../../components/CourseStructurePreviewModal"
import StructureFormModal from "../../components/StructureFormModal"
import ModuleResourcesModal from "../../components/ModuleResourcesModal"
import StructureItem from "../../components/StructureItem"
import ActivityQuestionsModal from "../../components/ActivityQuestionsModal"
import ActivityGamesModal from "../../components/ActivityGamesModal"
import ChooseActivityTypeModal from "../../components/ChooseActivityTypeModal";
import AIActivityQuestionsModal from "../../components/AIActivityQuestionsModal"
import AIActivityGamesModal from "../../components/AIActivityGamesModal"
import { Plus, Eye, Info, FolderOpen, HelpCircle, Gamepad2, Pencil, Trash2 } from "lucide-react"
import { useFuncion } from "../../context/FuncionContext"

// Buscar por id
function findById(items, id) {
  if (!id) return null
  const stack = [...(items || [])]
  while (stack.length) {
    const node = stack.pop()
    if (node.id === id) return node
    if (node.children?.length) stack.push(...node.children)
  }
  return null
}

// Obtener el camino de IDs (ancestros + el propio id)
function findPathIds(items, targetId) {
  const dfs = (nodes, curr) => {
    for (const n of nodes || []) {
      curr.push(n.id)
      if (n.id === targetId) return true
      if (n.children?.length && dfs(n.children, curr)) return true
      curr.pop()
    }
    return false
  }
  const tmp = []
  if (dfs(items, tmp)) return tmp
  return []
}

// Panel de detalle
function InspectorPanel({
  course,
  selectedItem,
  onAdd,
  onEdit,
  onDelete,
  onManageResources,
  onAddQuestion,
  onAddGame,
  onSelectChild,
  canHaveContent,
  contentTypesLoading,
  resourcesPreview,
  resourcesLoading,
  onOpenResourcesModal,
  onEditQuestion,
  onDeleteQuestion,
  onEditGame,
  onDeleteGame,
  // 🆕 navegación al padre
  parentNode,
  onGoToParent
}) {
  if (!selectedItem) {
    return (
      <div className="inspector-empty">
        <div className="inspector-empty-emoji">👈</div>
        <h3>Selecciona un elemento</h3>
        <p>El panel de la derecha mostrará sus detalles, acciones rápidas y vista de contenido.</p>
      </div>
    )
  }

  const isTask = selectedItem.tipo === "tarea"
  const canShowResources = !contentTypesLoading && canHaveContent(selectedItem.tipo)

  // Resumen hijos (no se mostrará en tareas)
  const childSummary = (() => {
    if (!selectedItem.children?.length) return "Sin elementos hijos."
    const counts = selectedItem.children.reduce((acc, ch) => {
      acc[ch.tipo] = (acc[ch.tipo] || 0) + 1
      return acc
    }, {})
    return Object.entries(counts).map(([k, v]) => `${v} ${k}${v > 1 ? "s" : ""}`).join(" • ")
  })()

  const activityCounts = (() => {
    if (isTask) {
      const p = selectedItem.preguntas?.length || 0
      const j = selectedItem.juegos?.length || 0
      return { p, j }
    }
    return { p: 0, j: 0 }
  })()

  // 🆕 builders: crear “actividad virtual” con id consistente
  const toPreguntaActivity = (q) => {
    const realId = q.estructura_pregunta_id ?? q.id ?? q.pregunta_id
    return {
      ...q,
      id: `pregunta-${realId}`,
      tipo: "actividad",
      tipo_actividad: "pregunta",
      parent_id: selectedItem.id,
    }
  }
  const toJuegoActivity = (g) => {
    const realId = g.estructura_juego_id ?? g.id ?? g.juego_id
    return {
      ...g,
      id: `juego-${realId}`,
      tipo: "actividad",
      tipo_actividad: "juego",
      parent_id: selectedItem.id,
    }
  }

  return (
    <div className="inspector">
      <div className="inspector-header">
        <div>
          {/* 🆕 Botón volver al padre */}
          {parentNode && (
            <div style={{ marginBottom: 8 }}>
              <button
                className="btn ghost back-btn"
                onClick={onGoToParent}
                title={`Ir a ${parentNode.tipo}`}
              >
                ← Volver a {parentNode.tipo}
              </button>
            </div>
          )}

          <h2 className="inspector-title">{selectedItem.nombre}</h2>
          <div className="inspector-subtitle">
            <span className={`badge badge-type badge-${selectedItem.tipo}`}>{selectedItem.tipo.toUpperCase()}</span>
            <span className={`badge ${selectedItem.activo ? "badge-active" : "badge-inactive"}`}>
              {selectedItem.activo ? "Activo" : "Inactivo"}
            </span>
            {selectedItem.duracion_estimada && <span className="meta-chip">⏱️ {selectedItem.duracion_estimada}</span>}
            <span className="meta-chip">ID: {selectedItem.id}</span>
            {course?.codigo_curso && <span className="meta-chip">Curso: {course.codigo_curso}</span>}
          </div>
        </div>
        <div className="inspector-actions">
          {canShowResources && (
            <button className="btn ghost" onClick={() => onManageResources(selectedItem)} title="Gestionar recursos">
              <FolderOpen className="w-4 h-4" /><span>Recursos</span>
            </button>
          )}
          <button className="btn ghost" onClick={() => onEdit(selectedItem)}>✏️ Editar</button>
          <button className="btn danger ghost" onClick={() => onDelete(selectedItem)}>🗑️ Eliminar</button>
        </div>
      </div>

      {selectedItem.descripcion && (
        <div className="inspector-section">
          <h4><Info className="w-4 h-4" /> Descripción</h4>
          <p className="desc">{selectedItem.descripcion}</p>
        </div>
      )}

      {/* Acciones contextuales */}
      <div className="inspector-section">
        <h4>Acciones rápidas</h4>
        <div className="quick-actions">
          {selectedItem.tipo === "nivel" && (
            <button className="btn" onClick={() => onAdd("modulo", selectedItem)}><Plus className="w-4 h-4" /> Módulo</button>
          )}
          {selectedItem.tipo === "modulo" && (
            <button className="btn" onClick={() => onAdd("componente", selectedItem)}><Plus className="w-4 h-4" /> Componente</button>
          )}
          {selectedItem.tipo === "componente" && (
            <button className="btn" onClick={() => onAdd("tarea", selectedItem)}><Plus className="w-4 h-4" /> Tarea</button>
          )}
          {selectedItem.tipo === "tarea" && (
            <>
              <button className="btn" onClick={() => onAddQuestion(selectedItem)}><HelpCircle className="w-4 h-4" /> Pregunta</button>
              <button className="btn" onClick={() => onAddGame(selectedItem)}><Gamepad2 className="w-4 h-4" /> Juego</button>
            </>
          )}
        </div>
      </div>

      {/* 🔕 Oculto en tareas: Estructura interna */}
      {!isTask && (
        <div className="inspector-section">
          <h4>Estructura interna</h4>
          <p className="muted">{childSummary}</p>
          {!!selectedItem.children?.length && (
            <ul className="child-list">
              {selectedItem.children.map((ch) => (
                <li key={ch.id}>
                  <button className="child-item" onClick={() => onSelectChild(ch.id)}>
                    <span className={`dot dot-${ch.tipo}`} />
                    <span className="child-name">{ch.nombre}</span>
                    <span className="child-type">{ch.tipo}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Actividades para tareas */}
      {isTask && (
        <div className="inspector-section">
          <h4>Actividades</h4>
          <div className="activities-counters">
            <span className="counter"><HelpCircle className="w-4 h-4" /> {activityCounts.p} preguntas</span>
            <span className="counter"><Gamepad2 className="w-4 h-4" /> {activityCounts.j} juegos</span>
          </div>

          {(selectedItem.preguntas?.length || 0) > 0 && (
            <>
              <h5 className="activities-subtitle">Preguntas</h5>
              <ul className="activity-list">
                {selectedItem.preguntas.map((q, idx) => {
                  const aq = toPreguntaActivity(q)
                  return (
                    <li key={`q-${idx}`} className="activity-row">
                      <span className="activity-pill">Pregunta</span>
                      <span className="activity-name">{q.titulo || q.enunciado || `Pregunta ${idx + 1}`}</span>
                      {q.nivel_dificultad && <span className="meta-chip">📊 {q.nivel_dificultad}</span>}
                      <span className="row-actions">
                        <button className="mini-btn" title="Editar" onClick={() => onEditQuestion(aq)}><Pencil className="w-4 h-4" /></button>
                        <button className="mini-btn danger" title="Eliminar" onClick={() => onDeleteQuestion(aq)}><Trash2 className="w-4 h-4" /></button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {(selectedItem.juegos?.length || 0) > 0 && (
            <>
              <h5 className="activities-subtitle">Juegos</h5>
              <ul className="activity-list">
                {selectedItem.juegos.map((g, idx) => {
                  const ag = toJuegoActivity(g)
                  return (
                    <li key={`g-${idx}`} className="activity-row">
                      <span className="activity-pill purple">Juego</span>
                      <span className="activity-name">{g.nombre || `Juego ${idx + 1}`}</span>
                      {g.tipo_juego && <span className="meta-chip">🎮 {g.tipo_juego}</span>}
                      <span className="row-actions">
                        <button className="mini-btn" title="Editar" onClick={() => onEditGame(ag)}><Pencil className="w-4 h-4" /></button>
                        <button className="mini-btn danger" title="Eliminar" onClick={() => onDeleteGame(ag)}><Trash2 className="w-4 h-4" /></button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {/* Recursos */}
      {canShowResources && (
        <div className="inspector-section">
          <h4>Recursos</h4>
          {resourcesLoading ? (
            <div className="muted">Cargando vista previa…</div>
          ) : resourcesPreview?.length ? (
            <>
              <ul className="resources-list">
                {resourcesPreview.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    {console.log(r)}
                    <span className="resource-dot" /> {r.titulo || r.nombre_original || `Recurso ${r.id}`}
                  </li>
                ))}
              </ul>
              <button className="btn ghost" onClick={onOpenResourcesModal}>
                <FolderOpen className="w-4 h-4" /> Gestionar todos los recursos
              </button>
            </>
          ) : (
            <div className="muted">Sin recursos. Puedes añadir desde “Recursos”.</div>
          )}
        </div>
      )}

      <style>{`
        .row-actions{ display:inline-flex; gap:6px; margin-left:auto; }
        .mini-btn{ background:white; border:1px solid #e5e7eb; padding:4px; border-radius:6px; cursor:pointer; color:#6b7280 }
        .mini-btn:hover{ background:#f3f4f6 }
        .mini-btn.danger:hover{ background:#fef2f2; color:#dc2626; border-color:#ef4444 }
      `}</style>
    </div>
  )
}

const GestionarCurso = () => {
  const { cursoId: courseId } = useParams()
  const [course, setCourse] = useState(null)
  const [structure, setStructure] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [expandedItems, setExpandedItems] = useState(new Set())

  // selección + recursos
  const [selectedId, setSelectedId] = useState(null)
  const [resourcesPreview, setResourcesPreview] = useState([])
  const [resourcesLoading, setResourcesLoading] = useState(false)

  // auto-scroll pendiente
  const [pendingScrollId, setPendingScrollId] = useState(null)

  // ancho del panel izquierdo
  const [sidebarWidth, setSidebarWidth] = useState(360)
  const isResizingRef = useRef(false)

  // Modales
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [showResourcesModal, setShowResourcesModal] = useState(false)
  const [showChooseActivityType, setShowChooseActivityType] = useState(false)
  const [showQuestionsModal, setShowQuestionsModal] = useState(false)
  const [showGamesModal, setShowGamesModal] = useState(false)
  const [showAIQuestionsModal, setShowAIQuestionsModal] = useState(false)
  const [showAIGamesModal, setShowAIGamesModal] = useState(false)

  // Form
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedParent, setSelectedParent] = useState(null)
  const [itemType, setItemType] = useState("nivel")
  const [preserveScrollPosition, setPreserveScrollPosition] = useState(false)

  // Drag & drop
  const [draggedItem, setDraggedItem] = useState(null)
  const [dragOverItem, setDragOverItem] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const layoutRef = useRef(null)

  const {
    getCourseStructure,
    createStructureItem,
    updateStructureItem,
    deleteStructureItem,
    reorderStructureItems,
    getCourse,
    uploadStructureResources,
    getStructureResources,
    deleteModuleResource,
    viewModuleResource,
    createQuestion,
    createGame,
    updateQuestion,
    updateGame,
    deleteQuestion,
    deleteGame,
    toAbsoluteUrl,
  } = useCourseStructure()

  const { canHaveContent, contentTypesLoading } = useFuncion()

  // Cargar curso + estructura
  useEffect(() => {
    loadCourseData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId])

  const loadCourseData = async () => {
    const shouldPreserveScroll = preserveScrollPosition
    const scrollElement = document.documentElement || document.body
    const scrollY = shouldPreserveScroll ? scrollElement.scrollTop : 0
    const scrollX = shouldPreserveScroll ? scrollElement.scrollLeft : 0

    try {
      setLoading(!shouldPreserveScroll)
      setError(null)

      const [courseData, structureResponse] = await Promise.all([
        getCourse(courseId),
        getCourseStructure(courseId)
      ])

      setCourse(courseData)

      let structureData = []
      if (structureResponse) {
        if (structureResponse.structure) structureData = structureResponse.structure
        else if (Array.isArray(structureResponse)) structureData = structureResponse
      }
      setStructure(structureData)

      if (!shouldPreserveScroll && structureData.length > 0) {
        const newExpanded = new Set()
        structureData.forEach((item) => {
          newExpanded.add(item.id)
          item.children?.forEach((child) => newExpanded.add(child.id))
        })
        setExpandedItems(newExpanded)
      }

      setSelectedId(prev => prev ?? structureData[0]?.id ?? null)

      if (shouldPreserveScroll) {
        requestAnimationFrame(() => {
          scrollElement.scrollTo(scrollX, scrollY)
        })
      }
    } catch (err) {
      console.error("❌ Error cargando datos del curso:", err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Actualiza solo una tarea tras CRUD de actividades
  const updateTaskActivities = async (taskId) => {
    try {
      const structureResponse = await getCourseStructure(courseId)
      let newStructureData = []
      if (structureResponse) {
        if (structureResponse.structure) newStructureData = structureResponse.structure
        else if (Array.isArray(structureResponse)) newStructureData = structureResponse
      }
      setStructure(newStructureData)
    } catch (err) {
      console.error("❌ Error actualizando actividades:", err)
      setError(err.message)
    }
  }

  // Cargar vista previa de recursos al cambiar selección
  const selectedNode = useMemo(() => findById(structure, selectedId), [structure, selectedId])

  // 🆕 calcular padre del seleccionado usando la ruta
  const parentId = useMemo(() => {
    if (!selectedId) return null;
    const path = findPathIds(structure, selectedId);
    return path.length >= 2 ? path[path.length - 2] : null;
  }, [structure, selectedId]);

  const parentNode = useMemo(() => {
    return parentId ? findById(structure, parentId) : null;
  }, [structure, parentId]);

  useEffect(() => {
    const loadResources = async () => {
      if (!selectedNode) return
      if (!canHaveContent(selectedNode.tipo)) { setResourcesPreview([]); return }
      try {
        setResourcesLoading(true)
        const res = await getStructureResources(selectedNode.id)
        const list = Array.isArray(res) ? res : (res?.recursos || [])
        setResourcesPreview(list || [])
      } catch {
        setResourcesPreview([])
      } finally {
        setResourcesLoading(false)
      }
    }
    loadResources()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNode?.id])

  // Expand/Collapse manual
  const toggleExpanded = (itemId) => {
    const next = new Set(expandedItems)
    next.has(itemId) ? next.delete(itemId) : next.add(itemId)
    setExpandedItems(next)
  }

  // 🆕 Auto-expandir ancestros y hacer scroll al seleccionar un nodo
  useEffect(() => {
    if (!selectedId || !structure?.length) return
    const path = findPathIds(structure, selectedId)
    if (!path.length) return
    setExpandedItems(prev => {
      const next = new Set(prev)
      path.forEach(id => next.add(id)) // expandimos toda la ruta
      return next
    })
    setPendingScrollId(selectedId)
  }, [selectedId, structure])

  useEffect(() => {
    if (!pendingScrollId) return
    const tryScroll = () => {
      const el = document.querySelector(`.structure-tree [data-node-id="${pendingScrollId}"]`)
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" })
        setPendingScrollId(null)
      } else {
        setTimeout(tryScroll, 80)
      }
    }
    tryScroll()
  }, [pendingScrollId, expandedItems])

  const getNextAvailableOrder = (parentItem = null) => {
    const getItemsAtLevel = (items, targetParentId) => {
      let result = []
      items.forEach((item) => {
        if (item.parent_id === targetParentId) result.push(item)
        if (item.children?.length) result = result.concat(getItemsAtLevel(item.children, targetParentId))
      })
      return result
    }
    const targetParentId = parentItem?.id || null
    const itemsAtSameLevel = getItemsAtLevel(structure, targetParentId)
    const maxOrder = itemsAtSameLevel.reduce((max, item) => Math.max(max, item.orden || 0), 0)
    return maxOrder + 1
  }

  const handleFormSubmit = async (formData) => {
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft

    const itemData = {
      ...formData,
      curso_id: courseId,
      parent_id: selectedParent?.id || null,
      tipo: itemType,
    }
    if (!selectedItem) itemData.orden = getNextAvailableOrder(selectedParent)

    if (selectedItem) await updateStructureItem(selectedItem.id, itemData)
    else await createStructureItem(itemData)

    setShowAddModal(false)
    setShowEditModal(false)
    resetForm()

    setPreserveScrollPosition(true)
    await loadCourseData()

    setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 50)
  }

  const resetForm = () => {
    setSelectedItem(null)
    setSelectedParent(null)
    setItemType("nivel")
  }

  // ====== Actividades
  const handleChooseActivity = ({ type, mode }) => {
    setShowChooseActivityType(false)
    if (type === "preguntas") {
      mode === "ia" ? setShowAIQuestionsModal(true) : setShowQuestionsModal(true)
    } else {
      mode === "ia" ? setShowAIGamesModal(true) : setShowGamesModal(true)
    }
  }

  const handleAddQuestion = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null)
    setShowQuestionsModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleAddGame = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null)
    setShowGamesModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleEditQuestion = (question) => {
    const parentTask = findById(structure, question.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(question)
    setShowQuestionsModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleEditGame = (game) => {
    const parentTask = findById(structure, game.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(game)
    setShowGamesModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleDeleteQuestion = async (question) => {
    if (!window.confirm(`¿Eliminar la pregunta "${question.nombre || question.titulo || ""}"?`)) return
    try {
      const realId = parseInt(String(question.id).replace('pregunta-', ''))
      await deleteQuestion(realId)
      await updateTaskActivities(question.parent_id)
    } catch (err) { setError(err.message) }
  }

  const handleDeleteGame = async (game) => {
    if (!window.confirm(`¿Eliminar el juego "${game.nombre || ""}"?`)) return
    try {
      const realId = parseInt(String(game.id).replace('juego-', ''))
      await deleteGame(realId)
      await updateTaskActivities(game.parent_id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveQuestion = async (questionData) => {
    try {
      if (selectedItem?.estructura_pregunta_id) {
        await updateQuestion(selectedItem.estructura_pregunta_id, questionData)
      } else {
        await createQuestion({ estructura_id: selectedParent.id, ...questionData })
      }
      setShowQuestionsModal(false)
      setSelectedItem(null); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveQuestionAI = async (aiConfig) => {
    try {
      await createQuestion({ estructura_id: selectedParent.id, ...aiConfig })
      setShowAIQuestionsModal(false); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveGame = async (gameData) => {
    try {
      if (selectedItem?.estructura_juego_id) {
        await updateGame(selectedItem.estructura_juego_id, gameData)
      } else {
        await createGame({ estructura_id: selectedParent.id, ...gameData })
      }
      setShowGamesModal(false)
      setSelectedItem(null); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveGameAI = async (aiConfig) => {
    try {
      await createGame({ estructura_id: selectedParent.id, ...aiConfig })
      setShowAIGamesModal(false); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  // ====== Estructura principal
  const handleAdd = (type, parent) => {
    setItemType(type)
    setSelectedParent(parent || null)
    setSelectedItem(null)
    setShowAddModal(true)
    if (parent?.id) setSelectedId(parent.id)
  }

  const handleEdit = (item) => {
    setSelectedItem(item)
    setItemType(item.tipo)
    setSelectedParent(item.parent_id ? { id: item.parent_id } : null)
    setShowEditModal(true)
    setSelectedId(item.id)
  }

  const onResizerDown = (e) => {
    e.preventDefault()
    isResizingRef.current = true
    document.body.classList.add('resizing') // cursor + bloquear selección
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.nombre}" y todo su contenido?"`)) return
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft
    try {
      await deleteStructureItem(item.id)
      setPreserveScrollPosition(true)
      await loadCourseData()
      if (selectedId === item.id) setSelectedId(null)
      setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 50)
    } catch (err) { setError(err.message) }
  }

  // Recursos
  const handleManageResources = (node) => {
    setSelectedItem(node)
    setShowResourcesModal(true)
    setSelectedId(node?.id)
  }

  // Drag & Drop (sin cambios funcionales)
  const handleDragStart = (e, item) => {
    setDraggedItem(item); setIsDragging(true)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", item.id)
  }
  const handleDragEnd = () => { setDraggedItem(null); setDragOverItem(null); setIsDragging(false) }
  const handleDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move" }
  const handleDragEnter = (e, item) => { e.preventDefault(); if (draggedItem && draggedItem.id !== item.id && canDropOn(item)) setDragOverItem(item) }
  const handleDragLeave = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const { clientX: x, clientY: y } = e
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) setDragOverItem(null)
  }
  const canDropOn = (item) => draggedItem && draggedItem.id !== item.id && draggedItem.parent_id === item.parent_id

  const handleDrop = async (e, targetItem) => {
    e.preventDefault(); e.stopPropagation()
    if (!draggedItem || draggedItem.id === targetItem.id) { setDragOverItem(null); return }
    if (draggedItem.parent_id !== targetItem.parent_id) {
      setError("Solo se pueden reordenar elementos del mismo nivel")
      setDragOverItem(null); return
    }
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft
    try {
      updateLocalStructureOrder(draggedItem, targetItem)
      await reorderStructureItems(draggedItem.id, targetItem.id)
      setError(null)
    } catch (err) {
      setError(`Error al reordenar: ${err.message}`)
      setPreserveScrollPosition(true)
      await loadCourseData()
      setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 100)
    } finally {
      setDragOverItem(null)
      setPreserveScrollPosition(false)
      requestAnimationFrame(() => { scrollElement.scrollTo(scrollX, scrollY) })
    }
  }

  const updateLocalStructureOrder = (draggedItem, targetItem) => {
    setStructure((prev) => {
      const clone = JSON.parse(JSON.stringify(prev))
      const reorderInLevel = (items) => {
        const draggedParentId = draggedItem.parent_id
        const sameLevel = items.filter((it) => it.parent_id === draggedParentId)
        const otherLevels = items.filter((it) => it.parent_id !== draggedParentId)
        if (sameLevel.length < 2) {
          return items.map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        }
        const draggedExists = sameLevel.some((it) => it.id === draggedItem.id)
        const targetExists = sameLevel.some((it) => it.id === targetItem.id)
        if (!draggedExists || !targetExists) {
          return items.map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        }
        const draggedElement = sameLevel.find((it) => it.id === draggedItem.id)
        const withoutDragged = sameLevel.filter((it) => it.id !== draggedItem.id)
        const targetIndex = withoutDragged.findIndex((it) => it.id === targetItem.id)
        const originalDraggedIndex = sameLevel.findIndex((it) => it.id === draggedItem.id)
        const originalTargetIndex = sameLevel.findIndex((it) => it.id === targetItem.id)
        const insertIndex = originalDraggedIndex < originalTargetIndex ? targetIndex + 1 : targetIndex
        withoutDragged.splice(insertIndex, 0, { ...draggedElement, parent_id: draggedParentId })
        withoutDragged.forEach((it, idx) => { it.orden = idx + 1 })
        const result = [...otherLevels, ...withoutDragged].map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        return result
      }
      return reorderInLevel(clone)
    })
  }

  // Resizer
  useEffect(() => {
    const onMove = (e) => {
      if (!isResizingRef.current) return
      setSidebarWidth(() => {
        const min = 260, max = 520
        return Math.min(max, Math.max(min, e.clientX - 16))
      })
    }
    const onUp = () => { isResizingRef.current = false }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
  }, [])

  useEffect(() => {
    const move = (e) => {
      if (!isResizingRef.current || !layoutRef.current) return
      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const rect = layoutRef.current.getBoundingClientRect()
      const left = rect.left
      const total = rect.width

      const MIN = 260
      // deja al menos 320px para el panel derecho + 8px del resizer
      const MAX_BY_LAYOUT = Math.min(520, total - 328)

      const next = Math.max(MIN, Math.min(MAX_BY_LAYOUT, clientX - left))
      setSidebarWidth(next)
      e.preventDefault()
    }

    const up = () => {
      if (!isResizingRef.current) return
      isResizingRef.current = false
      document.body.classList.remove('resizing')
    }

    window.addEventListener('mousemove', move, { passive: false })
    window.addEventListener('mouseup', up)
    window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up)

    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
    }
  }, [])

  // Render
  if (loading) return <LoadingSpinner message="Cargando estructura del curso..." />

  if (error && !course) {
    return (
      <div className="error-container">
        <div className="error-content">
          <div className="error-icon">⚠️</div>
          <h2>Error al cargar el curso</h2>
          <p>{error}</p>
          <button onClick={loadCourseData} className="retry-button">Reintentar</button>
        </div>
      </div>
    )
  }

  return (
    <div className="course-management">
      {/* Header */}
      <div className="page-header">
        <Link to="/admin/cursos" className="back-link">← Volver a Cursos</Link>
        <div className="course-info">
          <div className="course-icon">🏗️</div>
          <div>
            <h1>Gestionar Estructura del Curso</h1>
            {course && (
              <div className="course-details">
                <h2>{course.nombre}</h2>
                <p>{course.codigo_curso} • {course.descripcion}</p>
              </div>
            )}
          </div>
        </div>
        {error && <div className="error-banner">{error}</div>}
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-info">
          <span>Estructura: NIVEL → MÓDULO → COMPONENTE → TAREA → ACTIVIDAD</span>
          {isDragging && <span className="drag-hint">Arrastrando elemento…</span>}
        </div>
        <div className="toolbar-actions">
          <button onClick={() => setShowPreviewModal(true)} className="preview-button" disabled={structure.length === 0}>
            <Eye className="w-4 h-4" /> Vista Previa
          </button>
          <button onClick={() => handleAdd("nivel")} className="add-level-button">
            <Plus className="w-4 h-4" /> Agregar Nivel
          </button>
        </div>
      </div>

      {/* Layout maestro–detalle */}
      <div
        className="layout"
        ref={layoutRef}
        style={{ gridTemplateColumns: `${sidebarWidth}px 8px 1fr` }}
      >
        {/* Árbol */}
        <div className="sidebar">
          {structure.length === 0 ? (
            <div className="empty-structure">
              <div className="empty-icon">📚</div>
              <h3>No hay estructura definida</h3>
              <p>Comienza agregando el primer nivel de tu curso</p>
              <button onClick={() => handleAdd("nivel")} className="add-first-level">
                <Plus className="w-4 h-4" /> Crear Primer Nivel
              </button>
            </div>
          ) : (
            <div className="structure-tree">
              {structure.map((item) => (
                <StructureItem
                  key={item.id}
                  item={item}
                  level={0}
                  expandedItems={expandedItems}
                  onToggleExpanded={toggleExpanded}
                  onAdd={handleAdd}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onManageResources={handleManageResources}
                  draggedItem={draggedItem}
                  dragOverItem={dragOverItem}
                  isDragging={isDragging}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragOver={handleDragOver}
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  canDropOn={canDropOn}
                  // Actividades
                  onAddQuestion={handleAddQuestion}
                  onAddGame={handleAddGame}
                  onEditQuestion={handleEditQuestion}
                  onEditGame={handleEditGame}
                  onDeleteQuestion={handleDeleteQuestion}
                  onDeleteGame={handleDeleteGame}
                  // Selección
                  onSelect={(node) => setSelectedId(node.id)}
                  selectedId={selectedId}
                />
              ))}
            </div>
          )}
        </div>

        {/* Resizer */}
        <div
          className="resizer"
          onMouseDown={onResizerDown}
          onTouchStart={onResizerDown}
          title="Arrastra para ajustar el ancho"
        />

        {/* Inspector */}
        <div className="content">
          <InspectorPanel
            course={course}
            selectedItem={selectedNode}
            onAdd={handleAdd}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onManageResources={handleManageResources}
            onAddQuestion={handleAddQuestion}
            onAddGame={handleAddGame}
            onSelectChild={(childId) => setSelectedId(childId)}
            canHaveContent={canHaveContent}
            contentTypesLoading={contentTypesLoading}
            resourcesPreview={resourcesPreview}
            resourcesLoading={resourcesLoading}
            onOpenResourcesModal={() => selectedNode && handleManageResources(selectedNode)}
            onEditQuestion={handleEditQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onEditGame={handleEditGame}
            onDeleteGame={handleDeleteGame}
            /* 🆕 props de navegación al padre */
            parentNode={parentNode}
            onGoToParent={() => parentId && setSelectedId(parentId)}
          />
        </div>
      </div>

      {/* Modales */}
      <StructureFormModal
        isOpen={showAddModal || showEditModal}
        onClose={() => { setShowAddModal(false); setShowEditModal(false); resetForm() }}
        onSubmit={handleFormSubmit}
        selectedItem={selectedItem}
        itemType={itemType}
        selectedParent={selectedParent}
      />

      <ChooseActivityTypeModal
        isOpen={showChooseActivityType}
        onClose={() => setShowChooseActivityType(false)}
        onChoose={handleChooseActivity}
      />

      <ActivityQuestionsModal
        isOpen={showQuestionsModal}
        onClose={() => { setShowQuestionsModal(false); setSelectedItem(null); setSelectedParent(null) }}
        onSubmit={handleSaveQuestion}
        selectedQuestion={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => { setShowQuestionsModal(false); setShowAIQuestionsModal(true) }}
        toAbsoluteUrlA={toAbsoluteUrl}
      />

      <AIActivityQuestionsModal
        isOpen={showAIQuestionsModal}
        onClose={() => { setShowAIQuestionsModal(false); setSelectedParent(null) }}
        onSubmit={handleSaveQuestionAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => { setShowAIQuestionsModal(false); setShowQuestionsModal(true) }}
      />

      <ActivityGamesModal
        isOpen={showGamesModal}
        onClose={() => { setShowGamesModal(false); setSelectedItem(null); setSelectedParent(null) }}
        onSubmit={handleSaveGame}
        selectedGame={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => { setShowGamesModal(false); setShowAIGamesModal(true) }}
      />

      <AIActivityGamesModal
        isOpen={showAIGamesModal}
        onClose={() => { setShowAIGamesModal(false); setSelectedParent(null) }}
        onSubmit={handleSaveGameAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => { setShowAIGamesModal(false); setShowGamesModal(true) }}
      />

      <ModuleResourcesModal
        isOpen={showResourcesModal}
        onClose={() => setShowResourcesModal(false)}
        selectedItem={selectedItem}
        onUploadResources={uploadStructureResources}
        onGetStructureResources={getStructureResources}
        onDeleteResource={deleteModuleResource}
        onViewResource={viewModuleResource}
      />

      <CourseStructurePreviewModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        course={course}
        structure={structure}
      />

      {/* Estilos (igual que tu versión previa) */}
      <style>{`
        .course-management { padding: 20px; max-width: 1400px; margin: 0 auto; min-height: 100vh; background: #f8f9fa; position: relative; }
        .drag-hint { color:#666; font-weight:500; margin-left:16px; font-size:14px; }
        .page-header { margin-bottom: 24px; }
        .back-link { display:inline-flex; align-items:center; color:#6c757d; text-decoration:none; font-size:14px; font-weight:500; margin-bottom:16px; }
        .back-link:hover { color:#2E7D32; }
        .course-info { background:white; padding:24px; border-radius:16px; box-shadow:0 4px 20px rgba(0,0,0,0.1); display:flex; align-items:center; gap:16px; }
        .course-icon { font-size:3rem; }
        .course-info h1 { font-size:1.8rem; color:#2E7D32; margin:0 0 8px 0; font-weight:700; }
        .course-details h2 { font-size:1.3rem; color:#2c3e50; margin:0 0 4px 0; font-weight:600; }
        .course-details p { color:#6c757d; margin:0; font-size:0.95rem; }
        .error-banner { background:#ffebee; border:1px solid #f44336; color:#d32f2f; padding:12px 16px; border-radius:8px; margin-top:16px; }
        .toolbar { background:white; padding:16px 20px; border-radius:12px; box-shadow:0 2px 10px rgba(0,0,0,0.1); margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; }
        .toolbar-info { color:#6c757d; font-size:14px; font-weight:500; display:flex; align-items:center; }
        .toolbar-actions { display:flex; gap:12px; align-items:center; }
        .preview-button { background:linear-gradient(135deg,#1976D2,#1565C0); color:white; border:none; padding:10px 20px; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px; transition:all .2s; }
        .preview-button:hover:not(:disabled){ transform: translateY(-1px); box-shadow: 0 4px 12px rgba(25,118,210,0.3); }
        .preview-button:disabled{ opacity:.5; cursor:not-allowed; }
        .add-level-button{ background:linear-gradient(135deg,#2E7D32,#1B5E20); color:white; border:none; padding:10px 20px; border-radius:8px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:8px; transition:all .2s; }
        .add-level-button:hover{ transform: translateY(-1px); box-shadow: 0 4px 12px rgba(46,125,50,0.3); }
        .layout { display:grid; grid-template-columns: 360px 8px 1fr; gap:0; background:white; border-radius:16px; box-shadow:0 4px 20px rgba(0,0,0,0.1); overflow:hidden; }
        .sidebar { min-width: 260px; max-width: 520px; overflow:auto; height: calc(100vh - 280px); }
        .content { padding:20px; overflow:auto; height: calc(100vh - 280px); background: #fafafa; }
        .resizer { background: #eef2f7; cursor: col-resize; }
        .resizer:hover { background:#dbe4ee; }

        .resizing, .resizing * { cursor: col-resize !important; user-select: none !important; }

/* resizer con hotzone más amplia sin romper la grilla */
.resizer { position: relative; background: #eef2f7; }
.resizer::after {
  content: "";
  position: absolute;
  top: 0; bottom: 0; left: -6px; right: -6px;  /* hotzone +12px */
  cursor: col-resize;
}

/* asegura espacio mínimo del panel derecho */
.content { min-width: 320px; }
        .structure-tree { padding: 16px; }
        .inspector { display:flex; flex-direction:column; gap:16px; }
        .inspector-header { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
        .inspector-title { margin:0 0 4px 0; font-size:1.35rem; font-weight:700; color:#1f2937; }
        .inspector-subtitle { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
        .badge { font-size:11px; font-weight:700; padding:2px 8px; border-radius:999px; border:1px solid transparent; }
        .badge-type { background:#eef2ff; color:#3730a3; border-color:#c7d2fe; }
        .badge-nivel { background:#e8f5e9; color:#1b5e20; border-color:#c8e6c9; }
        .badge-modulo { background:#e3f2fd; color:#0d47a1; border-color:#bbdefb; }
        .badge-componente { background:#f3e5f5; color:#4a148c; border-color:#e1bee7; }
        .badge-tarea { background:#fff3e0; color:#e65100; border-color:#ffe0b2; }
        .badge-actividad { background:#ffebee; color:#b71c1c; border-color:#ffcdd2; }
        .badge-active { background:#dcfce7; color:#166534; border-color:#bbf7d0; }
        .badge-inactive { background:#fee2e2; color:#991b1b; border-color:#fecaca; }
        .meta-chip { font-size:12px; padding:2px 8px; background:#f3f4f6; border:1px solid #e5e7eb; border-radius:999px; }
        .inspector-actions { display:flex; gap:8px; flex-wrap:wrap; }
        .btn { background:#2E7D32; color:white; border:none; padding:8px 12px; border-radius:8px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
        .btn.ghost { background:white; color:#374151; border:1px solid #e5e7eb; }
        .btn.danger { background:#dc2626; }
        .btn.ghost:hover { background:#f9fafb; }
        .inspector-section h4 { margin:0 0 8px 0; font-size:1rem; color:#111827; display:flex; gap:8px; align-items:center; }
        .inspector-section .desc { margin:0; color:#4b5563; }
        .muted { color:#6b7280; }
        .quick-actions { display:flex; flex-wrap:wrap; gap:8px; }
        .child-list { list-style:none; margin:8px 0 0; padding:0; display:grid; gap:6px; }
        .child-item { width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:white; border:1px solid #e5e7eb; border-radius:8px; cursor:pointer; }
        .child-item:hover { background:#f9fafb; }
        .dot { width:10px; height:10px; border-radius:999px; display:inline-block; }
        .dot-nivel { background:#2E7D32; }
        .dot-modulo { background:#1976D2; }
        .dot-componente { background:#7B1FA2; }
        .dot-tarea { background:#F57C00; }
        .dot-actividad { background:#D32F2F; }
        .child-name { flex:1; text-align:left; }
        .child-type { font-size:12px; color:#6b7280; }
        .activities-counters { display:flex; gap:12px; margin-bottom:6px; }
        .counter { background:#f3f4f6; border:1px solid #e5e7eb; padding:4px 8px; border-radius:999px; font-size:12px; display:inline-flex; align-items:center; gap:6px; }
        .activities-subtitle { margin:10px 0 4px; color:#374151; font-size:0.95rem; }
        .activity-list { list-style:none; margin:0; padding:0; display:grid; gap:6px; }
        .activity-row { display:flex; gap:8px; align-items:center; background:white; border:1px solid #e5e7eb; border-radius:8px; padding:8px 10px; }
        .activity-pill { font-size:11px; font-weight:700; padding:2px 8px; border-radius:999px; border:1px solid #f59e0b; background:#fffbeb; color:#92400e; }
        .activity-pill.purple { border-color:#8b5cf6; background:#faf5ff; color:#5b21b6; }
        .activity-name { flex:1; }
        .resources-list { list-style:none; margin:6px 0 10px; padding:0; display:grid; gap:6px; }
        .resource-dot { width:6px; height:6px; background:#111827; border-radius:999px; display:inline-block; margin-right:6px; }
        .inspector-empty { height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#6b7280; gap:8px; }
        .inspector-empty-emoji { font-size:48px; }
        .empty-structure { padding: 60px 20px; text-align: center; color: #6c757d; }
        .empty-icon { font-size: 4rem; margin-bottom: 16px; }
        .add-first-level { background: linear-gradient(135deg, #2E7D32, #1B5E20); color: white; border: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: all .2s; }
        .error-container { padding: 40px 20px; text-align:center; }
        .error-content { background:white; padding:40px; border-radius:20px; box-shadow:0 8px 32px rgba(0,0,0,0.1); border:2px solid #f44336; max-width:500px; margin:0 auto; }
        .error-icon { font-size:4rem; margin-bottom:20px; }
        .retry-button { background:#f44336; color:white; border:none; padding:12px 24px; border-radius:8px; cursor:pointer; font-weight:600; }
        @media (max-width: 900px) {
          .layout { grid-template-columns: 1fr; }
          .resizer { display:none; }
          .sidebar { height: auto; max-height: 40vh; border-bottom: 1px solid #e5e7eb; }
          .content { height: auto; }
        }
      `}</style>
    </div>
  )
}

export default GestionarCurso
