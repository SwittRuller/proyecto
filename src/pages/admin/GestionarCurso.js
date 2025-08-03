"use client"

import { useState, useEffect } from "react"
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
import { Plus, Eye } from "lucide-react"

const GestionarCurso = () => {
  const { cursoId: courseId } = useParams()
  const [course, setCourse] = useState(null)
  const [structure, setStructure] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [expandedItems, setExpandedItems] = useState(new Set())

  // Estados para modales
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [showResourcesModal, setShowResourcesModal] = useState(false)
  const [showChooseActivityType, setShowChooseActivityType] = useState(false)
  const [showQuestionsModal, setShowQuestionsModal] = useState(false)
  const [showGamesModal, setShowGamesModal] = useState(false)
  const [showAIQuestionsModal, setShowAIQuestionsModal] = useState(false)
  const [showAIGamesModal, setShowAIGamesModal] = useState(false)

  // Estados para formulario de estructura
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedParent, setSelectedParent] = useState(null)
  const [itemType, setItemType] = useState("nivel")
  const [preserveScrollPosition, setPreserveScrollPosition] = useState(false)

  // Drag & drop
  const [draggedItem, setDraggedItem] = useState(null)
  const [dragOverItem, setDragOverItem] = useState(null)
  const [isDragging, setIsDragging] = useState(false)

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
  } = useCourseStructure()

  // Cargar datos del curso y estructura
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
        if (structureResponse.structure) {
          structureData = structureResponse.structure
        } else if (Array.isArray(structureResponse)) {
          structureData = structureResponse
        } else {
          structureData = []
        }
      }

      setStructure(structureData)

      // Solo expandir automáticamente si no estamos preservando scroll (primera carga)
      if (!shouldPreserveScroll && structureData.length > 0) {
        const newExpanded = new Set()
        structureData.forEach((item) => {
          newExpanded.add(item.id)
          if (item.children && item.children.length > 0) {
            item.children.forEach((child) => {
              newExpanded.add(child.id)
            })
          }
        })
        setExpandedItems(newExpanded)
      }

      // Restaurar scroll si es necesario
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

  // 🆕 FUNCIÓN OPTIMIZADA PARA ACTUALIZAR SOLO UNA TAREA ESPECÍFICA
  const updateTaskActivities = async (taskId) => {
    try {
      console.log("🔄 Actualizando actividades para tarea:", taskId)

      // Obtener solo la estructura actualizada
      const structureResponse = await getCourseStructure(courseId)

      let newStructureData = []
      if (structureResponse) {
        if (structureResponse.structure) {
          newStructureData = structureResponse.structure
        } else if (Array.isArray(structureResponse)) {
          newStructureData = structureResponse
        }
      }

      // Actualizar el estado local manteniendo expansiones
      setStructure(newStructureData)

      console.log("✅ Actividades actualizadas sin pestañeo")
    } catch (err) {
      console.error("❌ Error actualizando actividades:", err)
      setError(err.message)
    }
  }

  // Expandir/contraer elementos
  const toggleExpanded = (itemId) => {
    const newExpanded = new Set(expandedItems)
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId)
    } else {
      newExpanded.add(itemId)
    }
    setExpandedItems(newExpanded)
  }

  const getNextAvailableOrder = (parentItem = null) => {
    const getItemsAtLevel = (items, targetParentId) => {
      let result = []
      items.forEach((item) => {
        if (item.parent_id === targetParentId) {
          result.push(item)
        }
        if (item.children && item.children.length > 0) {
          result = result.concat(getItemsAtLevel(item.children, targetParentId))
        }
      })
      return result
    }

    const targetParentId = parentItem?.id || null
    const itemsAtSameLevel = getItemsAtLevel(structure, targetParentId)
    const maxOrder = itemsAtSameLevel.reduce((max, item) => {
      return Math.max(max, item.orden || 0)
    }, 0)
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

    if (!selectedItem) {
      itemData.orden = getNextAvailableOrder(selectedParent)
    }

    if (selectedItem) {
      await updateStructureItem(selectedItem.id, itemData)
    } else {
      await createStructureItem(itemData)
    }

    setShowAddModal(false)
    setShowEditModal(false)
    resetForm()

    // Marcar que queremos preservar scroll y recargar
    setPreserveScrollPosition(true)
    await loadCourseData()

    // Restaurar posición con un pequeño delay para asegurar que el DOM se haya actualizado
    setTimeout(() => {
      scrollElement.scrollTo(scrollX, scrollY)
    }, 50)
  }

  const resetForm = () => {
    setSelectedItem(null)
    setSelectedParent(null)
    setItemType("nivel")
  }

  // ========================================
  // 🆕 FUNCIONES OPTIMIZADAS PARA ACTIVIDADES
  // ========================================

  const handleChooseActivity = ({ type, mode }) => {
    setShowChooseActivityType(false)
    if (type === "preguntas") {
      if (mode === "ia") setShowAIQuestionsModal(true)
      else setShowQuestionsModal(true)
    } else {
      if (mode === "ia") setShowAIGamesModal(true)
      else setShowGamesModal(true)
    }
  }

  // Agregar pregunta a una tarea
  const handleAddQuestion = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null) // Importante: null para crear
    setShowQuestionsModal(true)
  }

  // Agregar juego a una tarea
  const handleAddGame = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null) // Importante: null para crear
    setShowGamesModal(true)
  }

  // Editar pregunta específica
  const handleEditQuestion = (question) => {
    // Encontrar la tarea padre de esta pregunta
    const parentTask = findParentTask(question.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(question)
    setShowQuestionsModal(true)
  }

  // Editar juego específico
  const handleEditGame = (game) => {
    // Encontrar la tarea padre de este juego
    const parentTask = findParentTask(game.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(game)
    setShowGamesModal(true)
  }

  // Función auxiliar para encontrar la tarea padre
  const findParentTask = (taskId) => {
    const findInStructure = (items) => {
      for (const item of items) {
        if (item.id === taskId) {
          return item
        }
        if (item.children) {
          const found = findInStructure(item.children)
          if (found) return found
        }
      }
      return null
    }
    return findInStructure(structure)
  }

  // Eliminar pregunta específica - OPTIMIZADO
  const handleDeleteQuestion = async (question) => {
    if (!window.confirm(`¿Estás seguro de eliminar la pregunta "${question.nombre}"?`)) {
      return
    }

    try {
      const realId = parseInt(question.id.replace('pregunta-', ''))
      await deleteQuestion(realId)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(question.parent_id)

      console.log("✅ Pregunta eliminada sin pestañeo")
    } catch (err) {
      console.error("❌ Error eliminando pregunta:", err)
      setError(err.message)
    }
  }

  // Eliminar juego específico - OPTIMIZADO
  const handleDeleteGame = async (game) => {
    if (!window.confirm(`¿Estás seguro de eliminar el juego "${game.nombre}"?`)) {
      return
    }

    try {
      const realId = parseInt(game.id.replace('juego-', ''))
      await deleteGame(realId)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(game.parent_id)

      console.log("✅ Juego eliminado sin pestañeo")
    } catch (err) {
      console.error("❌ Error eliminando juego:", err)
      setError(err.message)
    }
  }

  // Guardar pregunta - OPTIMIZADO
  const handleSaveQuestion = async (questionData) => {
    try {
      if (selectedItem?.estructura_pregunta_id) {
        // Actualizar pregunta existente
        await updateQuestion(selectedItem.estructura_pregunta_id, questionData)
      } else {
        // Crear nueva pregunta
        await createQuestion({
          estructura_id: selectedParent.id,
          ...questionData
        })
      }

      // Cerrar modal inmediatamente
      setShowQuestionsModal(false)
      setSelectedItem(null)
      setSelectedParent(null)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(selectedParent.id)

      console.log("✅ Pregunta guardada sin pestañeo")
    } catch (err) {
      console.error("❌ Error guardando pregunta:", err)
      setError(err.message)
    }
  }

  // Guardar pregunta generada por IA - OPTIMIZADO
  const handleSaveQuestionAI = async (aiConfig) => {
    try {
      await createQuestion({
        estructura_id: selectedParent.id,
        ...aiConfig,
      })

      // Cerrar modal inmediatamente
      setShowAIQuestionsModal(false)
      setSelectedParent(null)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(selectedParent.id)

      console.log("✅ Pregunta IA guardada sin pestañeo")
    } catch (err) {
      console.error("❌ Error guardando pregunta IA:", err)
      setError(err.message)
    }
  }

  // Guardar juego - OPTIMIZADO
  const handleSaveGame = async (gameData) => {
    try {
      if (selectedItem?.estructura_juego_id) {
        // Actualizar juego existente
        await updateGame(selectedItem.estructura_juego_id, gameData)
      } else {
        // Crear nuevo juego
        await createGame({
          estructura_id: selectedParent.id,
          ...gameData
        })
      }

      // Cerrar modal inmediatamente
      setShowGamesModal(false)
      setSelectedItem(null)
      setSelectedParent(null)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(selectedParent.id)

      console.log("✅ Juego guardado sin pestañeo")
    } catch (err) {
      console.error("❌ Error guardando juego:", err)
      setError(err.message)
    }
  }

  // Guardar juego generado por IA - OPTIMIZADO
  const handleSaveGameAI = async (aiConfig) => {
    try {
      await createGame({
        estructura_id: selectedParent.id,
        ...aiConfig,
      })

      // Cerrar modal inmediatamente
      setShowAIGamesModal(false)
      setSelectedParent(null)

      // 🚀 OPTIMIZACIÓN: Solo actualizar la tarea específica
      await updateTaskActivities(selectedParent.id)

      console.log("✅ Juego IA guardado sin pestañeo")
    } catch (err) {
      console.error("❌ Error guardando juego IA:", err)
      setError(err.message)
    }
  }

  // ========================================
  // 🔧 FUNCIONES PARA ESTRUCTURA PRINCIPAL
  // ========================================

  const handleAdd = (type, parent) => {
    setItemType(type);
    setSelectedParent(parent);
    setSelectedItem(null);
    setShowAddModal(true);
  }

  const handleEdit = (item) => {
    setSelectedItem(item)
    setItemType(item.tipo)
    setSelectedParent(item.parent_id ? { id: item.parent_id } : null)
    setShowEditModal(true)
  }

  const handleDelete = async (item) => {
    if (
      !window.confirm(
        `¿Estás seguro de eliminar "${item.nombre}"? Esto también eliminará todos sus elementos hijos y recursos asociados.`
      )
    ) {
      return
    }

    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft

    try {
      await deleteStructureItem(item.id)
      setPreserveScrollPosition(true)
      await loadCourseData()
      setTimeout(() => {
        scrollElement.scrollTo(scrollX, scrollY)
      }, 50)
    } catch (err) {
      console.error("❌ Error eliminando elemento:", err)
      setError(err.message)
    }
  }

  // Funciones para manejo de recursos
  const handleManageResources = (module) => {
    setSelectedItem(module)
    setShowResourcesModal(true)
  }

  // Drag and Drop handlers
  const handleDragStart = (e, item) => {
    setDraggedItem(item)
    setIsDragging(true)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", item.id)
  }

  const handleDragEnd = () => {
    setDraggedItem(null)
    setDragOverItem(null)
    setIsDragging(false)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }

  const handleDragEnter = (e, item) => {
    e.preventDefault()
    if (draggedItem && draggedItem.id !== item.id && canDropOn(item)) {
      setDragOverItem(item)
    }
  }

  const handleDragLeave = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX
    const y = e.clientY
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      setDragOverItem(null)
    }
  }

  const handleDrop = async (e, targetItem) => {
    e.preventDefault()
    e.stopPropagation()

    if (!draggedItem || draggedItem.id === targetItem.id) {
      setDragOverItem(null)
      return
    }

    // Verificar que están en el mismo nivel
    if (draggedItem.parent_id !== targetItem.parent_id) {
      setError("Solo se pueden reordenar elementos del mismo nivel")
      setDragOverItem(null)
      return
    }

    // Capturar posición ANTES de cualquier cambio
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft

    try {
      // Primero actualizar el estado local inmediatamente (sin recargar)
      updateLocalStructureOrder(draggedItem, targetItem)
      // Luego hacer la llamada al backend en segundo plano
      await reorderStructureItems(draggedItem.id, targetItem.id)
      setError(null)
    } catch (err) {
      console.error("❌ Error reordenando elementos:", err)
      setError(`Error al reordenar: ${err.message}`)
      // Solo si hay error, revertir con una recarga
      setPreserveScrollPosition(true)
      await loadCourseData()
      // Restaurar posición después de la recarga de error
      setTimeout(() => {
        scrollElement.scrollTo(scrollX, scrollY)
      }, 100)
    } finally {
      setDragOverItem(null)
      setPreserveScrollPosition(false)
      // Asegurar que la posición se mantiene
      requestAnimationFrame(() => {
        scrollElement.scrollTo(scrollX, scrollY)
      })
    }
  }

  const updateLocalStructureOrder = (draggedItem, targetItem) => {
    setStructure((prevStructure) => {
      const newStructure = JSON.parse(JSON.stringify(prevStructure)) // Deep clone
      // Función recursiva para encontrar y reordenar elementos
      const reorderInLevel = (items) => {
        // Encontrar los elementos en el mismo nivel que draggedItem
        const draggedParentId = draggedItem.parent_id
        const sameLevel = items.filter((item) => item.parent_id === draggedParentId)
        const otherLevels = items.filter((item) => item.parent_id !== draggedParentId)

        if (sameLevel.length < 2) {
          // Si no hay suficientes elementos en este nivel, buscar en children
          return items.map((item) => ({
            ...item,
            children: item.children ? reorderInLevel(item.children) : [],
          }))
        }

        // Verificar si los elementos están en este nivel
        const draggedExists = sameLevel.some((item) => item.id === draggedItem.id)
        const targetExists = sameLevel.some((item) => item.id === targetItem.id)

        if (!draggedExists || !targetExists) {
          // Buscar en niveles más profundos
          return items.map((item) => ({
            ...item,
            children: item.children ? reorderInLevel(item.children) : [],
          }))
        }

        // Obtener el elemento arrastrado completo del mismo nivel
        const draggedElement = sameLevel.find((item) => item.id === draggedItem.id)

        // Reordenar en este nivel
        const withoutDragged = sameLevel.filter((item) => item.id !== draggedItem.id)

        // Encontrar la posición del target en la lista SIN el elemento arrastrado
        const targetIndex = withoutDragged.findIndex((item) => item.id === targetItem.id)

        if (targetIndex === -1) {
          console.error("Target not found in filtered list")
          return items
        }

        // Determinar si estamos moviendo hacia arriba o hacia abajo
        const originalDraggedIndex = sameLevel.findIndex((item) => item.id === draggedItem.id)
        const originalTargetIndex = sameLevel.findIndex((item) => item.id === targetItem.id)

        let insertIndex
        if (originalDraggedIndex < originalTargetIndex) {
          // Moviendo hacia abajo: insertar DESPUÉS del target
          insertIndex = targetIndex + 1
        } else {
          // Moviendo hacia arriba: insertar ANTES del target
          insertIndex = targetIndex
        }

        // Insertar el elemento arrastrado en la posición correcta
        withoutDragged.splice(insertIndex, 0, {
          ...draggedElement,
          parent_id: draggedParentId, // Asegurar que el parent_id se mantiene
        })

        // Actualizar los órdenes secuencialmente
        withoutDragged.forEach((item, index) => {
          item.orden = index + 1
        })

        // Combinar con otros niveles y procesar children recursivamente
        const result = [...otherLevels, ...withoutDragged].map((item) => ({
          ...item,
          children: item.children ? reorderInLevel(item.children) : [],
        }))

        return result
      }

      const reorderedStructure = reorderInLevel(newStructure)
      return reorderedStructure
    })
  }

  // Función para determinar si un elemento puede ser drop target
  const canDropOn = (item) => {
    if (!draggedItem) return false
    if (draggedItem.id === item.id) return false
    return draggedItem.parent_id === item.parent_id
  }

  if (loading) {
    return <LoadingSpinner message="Cargando estructura del curso..." />
  }

  if (error && !course) {
    return (
      <div className="error-container">
        <div className="error-content">
          <div className="error-icon">⚠️</div>
          <h2>Error al cargar el curso</h2>
          <p>{error}</p>
          <button onClick={loadCourseData} className="retry-button">
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="course-management">
      {/* Header */}
      <div className="page-header">
        <Link to="/admin/cursos" className="back-link">
          ← Volver a Cursos
        </Link>
        <div className="course-info">
          <div className="course-icon">🏗️</div>
          <div>
            <h1>Gestionar Estructura del Curso</h1>
            {course && (
              <div className="course-details">
                <h2>{course.nombre}</h2>
                <p>
                  {course.codigo_curso} • {course.descripcion}
                </p>
              </div>
            )}
          </div>
        </div>
        {error && <div className="error-banner">{error}</div>}
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-info">
          <span>Estructura jerárquica: NIVEL → MÓDULO → COMPONENTE → TAREA → ACTIVIDAD</span>
          {isDragging && <span className="drag-hint">Arrastrando elemento...</span>}
        </div>
        <div className="toolbar-actions">
          <button
            onClick={() => setShowPreviewModal(true)}
            className="preview-button"
            disabled={structure.length === 0}
          >
            <Eye className="w-4 h-4" />
            Vista Previa
          </button>
          <button onClick={() => handleAdd("nivel")} className="add-level-button">
            <Plus className="w-4 h-4" />
            Agregar Nivel
          </button>
        </div>
      </div>

      {/* Structure Tree */}
      <div className="structure-container">
        {structure.length === 0 ? (
          <div className="empty-structure">
            <div className="empty-icon">📚</div>
            <h3>No hay estructura definida</h3>
            <p>Comienza agregando el primer nivel de tu curso</p>
            <button onClick={() => handleAdd("nivel")} className="add-first-level">
              <Plus className="w-4 h-4" />
              Crear Primer Nivel
            </button>
          </div>
        ) : (
          <div className="structure-tree">
            {console.log(structure)}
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
                // Props específicas para actividades
                onAddQuestion={handleAddQuestion}
                onAddGame={handleAddGame}
                onEditQuestion={handleEditQuestion}
                onEditGame={handleEditGame}
                onDeleteQuestion={handleDeleteQuestion}
                onDeleteGame={handleDeleteGame}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modales */}
      <StructureFormModal
        isOpen={showAddModal || showEditModal}
        onClose={() => {
          setShowAddModal(false)
          setShowEditModal(false)
          resetForm()
        }}
        onSubmit={handleFormSubmit}
        selectedItem={selectedItem}
        itemType={itemType}
        selectedParent={selectedParent}
      />

      {/* Modales para Actividades */}
      <ChooseActivityTypeModal
        isOpen={showChooseActivityType}
        onClose={() => setShowChooseActivityType(false)}
        onChoose={handleChooseActivity}
      />
      <ActivityQuestionsModal
        isOpen={showQuestionsModal}
        onClose={() => {
          setShowQuestionsModal(false)
          setSelectedItem(null)
          setSelectedParent(null)
        }}
        onSubmit={handleSaveQuestion}
        selectedQuestion={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => {
          setShowQuestionsModal(false)
          setShowAIQuestionsModal(true)
        }}
      />

      <AIActivityQuestionsModal
        isOpen={showAIQuestionsModal}
        onClose={() => {
          setShowAIQuestionsModal(false)
          setSelectedParent(null)
        }}
        onSubmit={handleSaveQuestionAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => {
          setShowAIQuestionsModal(false)
          setShowQuestionsModal(true)
        }}
      />

      <ActivityGamesModal
        isOpen={showGamesModal}
        onClose={() => {
          setShowGamesModal(false)
          setSelectedItem(null)
          setSelectedParent(null)
        }}
        onSubmit={handleSaveGame}
        selectedGame={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => {
          // cierra el modal manual y abre el de IA
          setShowGamesModal(false)
          setShowAIGamesModal(true)
        }}
      />

      <AIActivityGamesModal
        isOpen={showAIGamesModal}
        onClose={() => {
          setShowAIGamesModal(false)
          setSelectedParent(null)
        }}
        onSubmit={handleSaveGameAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => {
          // cierra el modal de IA y vuelve al manual
          setShowAIGamesModal(false)
          setShowGamesModal(true)
        }}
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

      <style>{`
        .course-management {
          padding: 20px;
          max-width: 1400px;
          margin: 0 auto;
          min-height: 100vh;
          background: #f8f9fa;
          position: relative;
        }

        /* Estilos para drag and drop */
        .drag-hint {
          color: #666;
          font-weight: 500;
          margin-left: 16px;
          font-size: 14px;
        }

        .item-row.dragging {
          opacity: 0.6;
          border: 1px dashed #999 !important;
          background: #f5f5f5 !important;
        }

        .item-row.valid-drop-zone {
          border: 1px solid #2E7D32 !important;
          background: #f8fff8 !important;
        }

        .item-row.drop-target {
          border: 2px solid #2E7D32 !important;
          background: #f0f8f0 !important;
          position: relative;
        }

        .drop-indicator {
          position: absolute;
          top: -15px;
          left: 50%;
          transform: translateX(-50%);
          background: #2E7D32;
          color: white;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 4px;
          z-index: 10;
          box-shadow: 0 2px 8px rgba(46, 125, 50, 0.2);
        }

        .drag-handle {
          color: #999;
          cursor: move;
          margin-top: 2px;
          transition: color 0.2s;
        }

        .drag-handle:hover {
          color: #666;
        }

        /* Resto de estilos principales */
        .page-header {
          margin-bottom: 24px;
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          color: #6c757d;
          text-decoration: none;
          font-size: 14px;
          font-weight: 500;
          margin-bottom: 16px;
          transition: color 0.2s;
        }

        .back-link:hover {
          color: #2E7D32;
        }

        .course-info {
          background: white;
          padding: 24px;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .course-icon {
          font-size: 3rem;
        }

        .course-info h1 {
          font-size: 1.8rem;
          color: #2E7D32;
          margin: 0 0 8px 0;
          font-weight: 700;
        }

        .course-details h2 {
          font-size: 1.3rem;
          color: #2c3e50;
          margin: 0 0 4px 0;
          font-weight: 600;
        }

        .course-details p {
          color: #6c757d;
          margin: 0;
          font-size: 0.95rem;
        }

        .error-banner {
          background: #ffebee;
          border: 1px solid #f44336;
          color: #d32f2f;
          padding: 12px 16px;
          border-radius: 8px;
          margin-top: 16px;
        }

        .toolbar {
          background: white;
          padding: 16px 20px;
          border-radius: 12px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          margin-bottom: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .toolbar-info {
          color: #6c757d;
          font-size: 14px;
          font-weight: 500;
          display: flex;
          align-items: center;
        }

        .toolbar-actions {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .preview-button {
          background: linear-gradient(135deg, #1976D2, #1565C0);
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .preview-button:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(25, 118, 210, 0.3);
        }

        .preview-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .add-level-button {
          background: linear-gradient(135deg, #2E7D32, #1B5E20);
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .add-level-button:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(46, 125, 50, 0.3);
        }

        .structure-container {
          background: white;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .empty-structure {
          padding: 60px 20px;
          text-align: center;
          color: #6c757d;
        }

        .empty-icon {
          font-size: 4rem;
          margin-bottom: 16px;
        }

        .empty-structure h3 {
          margin: 0 0 8px 0;
          color: #2c3e50;
        }

        .empty-structure p {
          margin: 0 0 24px 0;
        }

        .add-first-level {
          background: linear-gradient(135deg, #2E7D32, #1B5E20);
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .structure-tree {
          padding: 20px;
        }

        .structure-item {
          margin-bottom: 8px;
        }

        .item-row {
          background: #f8f9fa;
          border: 1px solid #e9ecef;
          border-radius: 8px;
          transition: all 0.2s ease;
          cursor: move;
          position: relative;
        }

        .item-row:hover {
          border-color: #2E7D32;
          box-shadow: 0 2px 8px rgba(46, 125, 50, 0.1);
        }

        .item-content {
          padding: 16px;
        }

        .item-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .item-info {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          flex: 1;
        }

        .expand-button {
          background: none;
          border: none;
          color: #6c757d;
          cursor: pointer;
          padding: 2px;
          border-radius: 4px;
          transition: all 0.2s;
        }

        .expand-button:hover {
          background: #e9ecef;
          color: #2E7D32;
        }

        .expand-spacer {
          width: 20px;
        }

        .item-icon {
          margin-top: 2px;
        }

        .item-details {
          flex: 1;
        }

        .item-name {
          font-size: 1.1rem;
          font-weight: 600;
          color: #2c3e50;
          margin: 0 0 4px 0;
        }

        .item-description {
          color: #6c757d;
          margin: 0 0 8px 0;
          font-size: 0.9rem;
          line-height: 1.4;
        }

        .item-meta {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .item-type {
          font-size: 11px;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 12px;
          text-transform: uppercase;
        }

        .item-duration {
          font-size: 12px;
          color: #6c757d;
        }

        .item-status {
          font-size: 12px;
          font-weight: 500;
          padding: 2px 8px;
          border-radius: 12px;
        }

        .item-status.active {
          background: #4CAF5020;
          color: #4CAF50;
        }

        .item-status.inactive {
          background: #f4433620;
          color: #f44336;
        }

        .item-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .add-dropdown {
          position: relative;
        }

        .add-button {
          background: #2E7D32;
          color: white;
          border: none;
          padding: 6px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .add-button:hover {
          background: #1B5E20;
        }

        .add-dropdown:hover .add-menu {
          display: block;
        }

        .add-menu {
          display: none;
          position: absolute;
          top: 100%;
          right: 0;
          background: white;
          border: 1px solid #e9ecef;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          z-index: 10;
          min-width: 180px;
        }

        .add-menu button {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 10px 12px;
          border: none;
          background: none;
          text-align: left;
          cursor: pointer;
          font-size: 14px;
          transition: background 0.2s;
        }

        .add-menu button:hover {
          background: #f8f9fa;
        }

        .edit-button, .delete-button {
          background: none;
          border: none;
          padding: 6px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .edit-button {
          color: #1976D2;
        }

        .edit-button:hover {
          background: #1976D220;
        }

        .delete-button {
          color: #f44336;
        }

        .delete-button:hover {
          background: #f4433620;
        }

        .item-children {
          margin-top: 8px;
        }

        .error-container {
          padding: 40px 20px;
          text-align: center;
        }

        .error-content {
          background: white;
          padding: 40px;
          border-radius: 20px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
          border: 2px solid #f44336;
          max-width: 500px;
          margin: 0 auto;
        }

        .error-icon {
          font-size: 4rem;
          margin-bottom: 20px;
        }

        .error-content h2 {
          color: #f44336;
          margin-bottom: 16px;
        }

        .error-content p {
          color: #6c757d;
          margin-bottom: 24px;
        }

        .retry-button {
          background: #f44336;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 600;
          transition: all 0.2s;
        }

        .retry-button:hover {
          background: #d32f2f;
          transform: translateY(-1px);
        }

        @media (max-width: 768px) {
          .toolbar {
            flex-direction: column;
            gap: 16px;
            align-items: stretch;
          }

          .toolbar-actions {
            justify-content: center;
          }

          .preview-button, .add-level-button {
            flex: 1;
            justify-content: center;
          }
        }
      `}</style>
    </div>
  )
}

export default GestionarCurso