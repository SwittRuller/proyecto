"use client"

import { useState, useEffect } from "react"
import { useParams, Link } from "react-router-dom"
import { useCourseStructure } from "../../context/CourseStructureContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import CourseStructurePreviewModal from "../../components/CourseStructurePreviewModal"
import StructureFormModal from "../../components/StructureFormModal"
import ModuleResourcesModal from "../../components/ModuleResourcesModal"
import StructureItem from "../../components/StructureItem"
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
  
  // Estados para formulario
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedParent, setSelectedParent] = useState(null)
  const [itemType, setItemType] = useState("nivel")
  const [preserveScrollPosition, setPreserveScrollPosition] = useState(false)

  // Estados para drag and drop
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
    uploadModuleResources,
    getModuleResources,
    deleteModuleResource,
    viewModuleResource,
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

  const handleAdd = (type, parent = null) => {
    setItemType(type)
    setSelectedParent(parent)
    setSelectedItem(null)
    setShowAddModal(true)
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

      <ModuleResourcesModal
        isOpen={showResourcesModal}
        onClose={() => setShowResourcesModal(false)}
        selectedModule={selectedItem}
        onUploadResources={uploadModuleResources}
        onGetModuleResources={getModuleResources}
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

        /* Botón de recursos */
        .resources-button {
          background: #7B1FA2;
          color: white;
          border: none;
          padding: 6px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .resources-button:hover {
          background: #6A1B9A;
        }

        /* Modal de recursos */
        .resources-modal {
          max-width: 800px;
          max-height: 90vh;
        }

        .resources-content {
          padding: 24px;
          max-height: calc(90vh - 120px);
          overflow-y: auto;
        }

        .upload-section {
          margin-bottom: 32px;
          padding-bottom: 24px;
          border-bottom: 1px solid #e9ecef;
        }

        .upload-section h3 {
          margin: 0 0 16px 0;
          color: #2c3e50;
          font-size: 1.2rem;
        }

        .file-types-info {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          color: #856404;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 16px;
          font-size: 14px;
        }

        .file-input-container {
          position: relative;
          margin-bottom: 16px;
        }

        .file-input {
          position: absolute;
          opacity: 0;
          width: 0;
          height: 0;
        }

        .file-input-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          background: linear-gradient(135deg, #7B1FA2, #6A1B9A);
          color: white;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.2s;
        }

        .file-input-label:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(123, 31, 162, 0.3);
        }

        .selected-files {
          background: #f8f9fa;
          border: 1px solid #e9ecef;
          border-radius: 8px;
          padding: 16px;
        }

        .selected-files h4 {
          margin: 0 0 12px 0;
          color: #2c3e50;
          font-size: 1rem;
        }

        .files-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 16px;
        }

        .file-item {
          display: flex;
          align-items: center;
          gap: 12px;
          background: white;
          padding: 12px;
          border-radius: 6px;
          border: 1px solid #e9ecef;
        }

        .file-info {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .file-name {
          font-weight: 500;
          color: #2c3e50;
          font-size: 14px;
        }

        .file-size {
          color: #6c757d;
          font-size: 12px;
        }

        .remove-file-btn {
          background: #f44336;
          color: white;
          border: none;
          padding: 4px;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .remove-file-btn:hover {
          background: #d32f2f;
        }

        .upload-btn {
          background: linear-gradient(135deg, #2E7D32, #1B5E20);
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .upload-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(46, 125, 50, 0.3);
        }

        .upload-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .existing-resources h3 {
          margin: 0 0 16px 0;
          color: #2c3e50;
          font-size: 1.2rem;
        }

        .loading-resources {
          display: flex;
          align-items: center;
          gap: 12px;
          justify-content: center;
          padding: 40px;
          color: #6c757d;
        }

        .no-resources {
          text-align: center;
          padding: 40px;
          color: #6c757d;
        }

        .no-resources p {
          margin: 12px 0 0 0;
        }

        .resources-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 16px;
        }

        .resource-card {
          background: white;
          border: 1px solid #e9ecef;
          border-radius: 8px;
          padding: 16px;
          transition: all 0.2s;
        }

        .resource-card:hover {
          border-color: #7B1FA2;
          box-shadow: 0 2px 8px rgba(123, 31, 162, 0.1);
        }

        .resource-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }

        .resource-actions {
          display: flex;
          gap: 8px;
        }

        .download-btn, .delete-resource-btn {
          background: none;
          border: none;
          padding: 6px;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .download-btn {
          color: #1976D2;
        }

        .download-btn:hover {
          background: #1976D220;
        }

        .delete-resource-btn {
          color: #f44336;
        }

        .delete-resource-btn:hover {
          background: #f4433620;
        }

        .resource-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .resource-name {
          font-weight: 600;
          color: #2c3e50;
          margin: 0;
          font-size: 14px;
          word-break: break-word;
        }

        .resource-size, .resource-date {
          color: #6c757d;
          font-size: 12px;
          margin: 0;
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

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .modal-content {
          background: white;
          border-radius: 16px;
          padding: 0;
          max-width: 600px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
        }

        .modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid #e9ecef;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h2 {
          margin: 0;
          color: #2c3e50;
          font-size: 1.3rem;
        }

        .modal-close {
          background: none;
          border: none;
          color: #6c757d;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          transition: all 0.2s;
        }

        .modal-close:hover {
          background: #f8f9fa;
          color: #2c3e50;
        }

        .structure-form {
          padding: 24px;
        }

        .form-group {
          margin-bottom: 16px;
        }

        .form-group label {
          display: block;
          margin-bottom: 6px;
          font-weight: 600;
          color: #2c3e50;
          font-size: 14px;
        }

        .form-group input,
        .form-group textarea {
          width: 100%;
          padding: 10px 12px;
          border: 2px solid #e9ecef;
          border-radius: 8px;
          font-size: 14px;
          transition: border-color 0.2s;
          box-sizing: border-box;
        }

        .form-group input:focus,
        .form-group textarea:focus {
          outline: none;
          border-color: #2E7D32;
        }

        .input-error {
          border-color: #f44336 !important;
        }

        .error-text {
          color: #f44336;
          font-size: 12px;
          margin-top: 4px;
        }

        .checkbox-group {
          display: flex;
          align-items: center;
          margin-top: 24px;
        }

        .checkbox-label {
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-weight: 500;
        }

        .checkbox-text {
          color: #2c3e50;
        }

        .form-actions {
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #e9ecef;
        }

        .btn-cancel {
          padding: 10px 20px;
          border: 2px solid #e9ecef;
          border-radius: 8px;
          background: white;
          color: #6c757d;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.2s;
        }

        .btn-cancel:hover {
          border-color: #6c757d;
          color: #2c3e50;
        }

        .btn-submit {
          padding: 10px 20px;
          border: none;
          border-radius: 8px;
          background: linear-gradient(135deg, #2E7D32, #1B5E20);
          color: white;
          cursor: pointer;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .btn-submit:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(46, 125, 50, 0.3);
        }

        .btn-submit:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid transparent;
          border-top: 2px solid currentColor;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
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

          .resources-grid {
            grid-template-columns: 1fr;
          }

          .resources-modal {
            max-width: 95vw;
          }
        }
      `}</style>
    </div>
  )
}

export default GestionarCurso