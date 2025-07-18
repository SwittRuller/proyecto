"use client"

import { useState, useEffect } from "react"
import { useParams, Link } from "react-router-dom"
import { useCourseStructure } from "../../context/CourseStructureContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Edit,
  Trash2,
  BookOpen,
  Layers,
  Package,
  CheckSquare,
  Play,
  GripVertical,
  Save,
  X,
  ArrowDown,
} from "lucide-react"

const GestionarCurso = () => {
  const { cursoId: courseId } = useParams()
  const [course, setCourse] = useState(null)
  const [structure, setStructure] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [expandedItems, setExpandedItems] = useState(new Set())
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedParent, setSelectedParent] = useState(null)
  const [itemType, setItemType] = useState("nivel")

  // 🎯 Estados simplificados para drag and drop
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
  } = useCourseStructure()

  // Estados para el formulario
  const [formData, setFormData] = useState({
    nombre: "",
    descripcion: "",
    orden: 1,
    activo: true,
    duracion_estimada: "",
    objetivos: "",
    recursos: "",
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // Cargar datos del curso y estructura
  useEffect(() => {
    loadCourseData()
  }, [courseId])

  const loadCourseData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [courseData, structureData] = await Promise.all([getCourse(courseId), getCourseStructure(courseId)])
      setCourse(courseData)
      setStructure(structureData || [])
    } catch (err) {
      console.error("Error cargando datos del curso:", err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Iconos para cada tipo de elemento
  const getIcon = (type) => {
    const icons = {
      nivel: <BookOpen className="w-5 h-5" />,
      modulo: <Layers className="w-5 h-5" />,
      componente: <Package className="w-5 h-5" />,
      tarea: <CheckSquare className="w-5 h-5" />,
      actividad: <Play className="w-5 h-5" />,
    }
    return icons[type] || <BookOpen className="w-5 h-5" />
  }

  // Colores para cada tipo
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

  // 🔧 Función mejorada para obtener elementos hermanos
  const getSiblingItems = (targetParentId) => {
    const findSiblings = (items) => {
      let siblings = []

      // Buscar en el nivel actual
      items.forEach((item) => {
        if (item.parent_id === targetParentId) {
          siblings.push(item)
        }
        // Buscar recursivamente en children
        if (item.children && item.children.length > 0) {
          siblings = siblings.concat(findSiblings(item.children))
        }
      })

      return siblings
    }

    return findSiblings(structure)
  }

  // 🔧 Función mejorada para actualizar estructura localmente
  const updateStructureLocally = (draggedItemId, targetItemId) => {
    const draggedElement = findItemById(structure, draggedItemId)
    const targetElement = findItemById(structure, targetItemId)

    if (!draggedElement || !targetElement) {
      console.error("No se encontraron los elementos para reordenar")
      return structure
    }

    // Verificar que están en el mismo nivel
    if (draggedElement.parent_id !== targetElement.parent_id) {
      console.error("Los elementos no están en el mismo nivel")
      return structure
    }

    const updateStructureRecursive = (items) => {
      return items.map((item) => {
        if (item.id === draggedItemId) {
          return { ...item, orden: targetElement.orden }
        }
        if (item.id === targetItemId) {
          return { ...item, orden: draggedElement.orden }
        }
        if (item.children && item.children.length > 0) {
          return {
            ...item,
            children: updateStructureRecursive(item.children),
          }
        }
        return item
      })
    }

    const updatedStructure = updateStructureRecursive(structure)

    // Reordenar por orden
    const sortByOrder = (items) => {
      return items
        .map((item) => ({
          ...item,
          children: item.children ? sortByOrder(item.children) : [],
        }))
        .sort((a, b) => (a.orden || 0) - (b.orden || 0))
    }

    return sortByOrder(updatedStructure)
  }

  // 🔧 Función auxiliar para encontrar elemento por ID
  const findItemById = (items, id) => {
    for (const item of items) {
      if (item.id === id) {
        return item
      }
      if (item.children && item.children.length > 0) {
        const found = findItemById(item.children, id)
        if (found) return found
      }
    }
    return null
  }

  // Función para preservar scroll position
  const preserveScrollPosition = () => {
    const scrollY = window.scrollY
    const scrollX = window.scrollX
    setTimeout(() => {
      window.scrollTo(scrollX, scrollY)
    }, 0)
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

  // Manejar formulario
  const handleFormChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (formErrors[field]) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: null,
      }))
    }
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.nombre.trim()) {
      errors.nombre = "El nombre es requerido"
    }
    if (!formData.descripcion.trim()) {
      errors.descripcion = "La descripción es requerida"
    }
    if (formData.orden < 1) {
      errors.orden = "El orden debe ser mayor a 0"
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    const scrollY = window.scrollY
    const scrollX = window.scrollX

    setSubmitting(true)
    try {
      const itemData = {
        ...formData,
        ...(selectedItem
          ? {}
          : {
              curso_id: courseId,
              parent_id: selectedParent?.id || null,
            }),
        ...(selectedItem
          ? {
              ...(selectedParent && selectedParent.id !== selectedItem.parent_id
                ? { parent_id: selectedParent.id }
                : {}),
            }
          : {}),
        tipo: itemType,
      }

      if (selectedItem) {
        await updateStructureItem(selectedItem.id, itemData)
      } else {
        const newItemData = {
          ...itemData,
          curso_id: courseId,
          parent_id: selectedParent?.id || null,
        }
        await createStructureItem(newItemData)
      }

      setShowAddModal(false)
      setShowEditModal(false)
      resetForm()
      await loadCourseData()

      setTimeout(() => {
        window.scrollTo(scrollX, scrollY)
      }, 100)
    } catch (err) {
      console.error("Error guardando elemento:", err)
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setFormData({
      nombre: "",
      descripcion: "",
      orden: 1,
      activo: true,
      duracion_estimada: "",
      objetivos: "",
      recursos: "",
    })
    setFormErrors({})
    setSelectedItem(null)
    setSelectedParent(null)
    setItemType("nivel")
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

  const handleAdd = (type, parent = null) => {
    const nextOrder = getNextAvailableOrder(parent)
    setItemType(type)
    setSelectedParent(parent)
    setFormData({
      nombre: "",
      descripcion: "",
      orden: nextOrder,
      activo: true,
      duracion_estimada: "",
      objetivos: "",
      recursos: "",
    })
    setShowAddModal(true)
  }

  const handleEdit = (item) => {
    setSelectedItem(item)
    setItemType(item.tipo)
    setSelectedParent(item.parent_id ? { id: item.parent_id } : null)
    setFormData({
      nombre: item.nombre || "",
      descripcion: item.descripcion || "",
      orden: item.orden || 1,
      activo: item.activo !== false,
      duracion_estimada: item.duracion_estimada || "",
      objetivos: item.objetivos || "",
      recursos: item.recursos || "",
    })
    setShowEditModal(true)
  }

  const handleDelete = async (item) => {
    if (
      !window.confirm(`¿Estás seguro de eliminar "${item.nombre}"? Esto también eliminará todos sus elementos hijos.`)
    ) {
      return
    }

    const scrollY = window.scrollY
    const scrollX = window.scrollX

    try {
      await deleteStructureItem(item.id)
      await loadCourseData()
      setTimeout(() => {
        window.scrollTo(scrollX, scrollY)
      }, 100)
    } catch (err) {
      console.error("Error eliminando elemento:", err)
      setError(err.message)
    }
  }

  // 🎯 Drag and Drop simplificado
  const handleDragStart = (e, item) => {
    console.log("🎯 Iniciando drag:", item.nombre)
    setDraggedItem(item)
    setIsDragging(true)

    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", item.id)

    // Imagen de drag más sutil
    const dragImage = document.createElement("div")
    dragImage.innerHTML = `
      <div style="
        background: white;
        border: 1px solid #ddd;
        border-radius: 6px;
        padding: 8px 12px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        font-family: system-ui;
        font-size: 13px;
        color: #333;
        max-width: 200px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      ">
        ${item.nombre}
      </div>
    `
    dragImage.style.position = "absolute"
    dragImage.style.top = "-1000px"
    document.body.appendChild(dragImage)
    e.dataTransfer.setDragImage(dragImage, 0, 0)

    setTimeout(() => {
      document.body.removeChild(dragImage)
    }, 0)
  }

  const handleDragEnd = (e) => {
    console.log("🎯 Finalizando drag")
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

    console.log("🎯 Drop en:", targetItem.nombre)

    if (!draggedItem || draggedItem.id === targetItem.id) {
      setDragOverItem(null)
      return
    }

    // Verificar que están en el mismo nivel
    if (draggedItem.parent_id !== targetItem.parent_id) {
      console.log("❌ No se pueden reordenar elementos de diferentes niveles")
      setError("Solo se pueden reordenar elementos del mismo nivel")
      setDragOverItem(null)
      return
    }

    const scrollY = window.scrollY
    const scrollX = window.scrollX

    try {
      console.log("🔄 Reordenando elementos...")

      // 🔧 Enviar información adicional al backend
      const reorderData = {
        draggedItemId: draggedItem.id,
        targetItemId: targetItem.id,
        parentId: draggedItem.parent_id,
        draggedOrder: draggedItem.orden,
        targetOrder: targetItem.orden,
        // Enviar lista de hermanos para ayudar al backend
        siblings: getSiblingItems(draggedItem.parent_id).map((item) => ({
          id: item.id,
          orden: item.orden,
        })),
      }

      console.log("📦 Datos de reordenamiento:", reorderData)

      // Actualizar estructura localmente primero
      const updatedStructure = updateStructureLocally(draggedItem.id, targetItem.id)
      setStructure(updatedStructure)

      preserveScrollPosition()

      // Hacer la petición al servidor
      await reorderStructureItems(draggedItem.id, targetItem.id)
      console.log("✅ Elementos reordenados exitosamente")

      setError(null)
    } catch (err) {
      console.error("❌ Error reordenando elementos:", err)
      setError(`Error al reordenar: ${err.message}`)
      // Recargar estructura desde el servidor
      await loadCourseData()
      setTimeout(() => {
        window.scrollTo(scrollX, scrollY)
      }, 100)
    } finally {
      setDragOverItem(null)
    }
  }

  // Función para determinar si un elemento puede ser drop target
  const canDropOn = (item) => {
    if (!draggedItem) return false
    if (draggedItem.id === item.id) return false
    return draggedItem.parent_id === item.parent_id
  }

  // Renderizar elemento de la estructura
  const renderStructureItem = (item, level = 0) => {
    const hasChildren = item.children && item.children.length > 0
    const isExpanded = expandedItems.has(item.id)
    const canAddChild = level < 4

    // Estados visuales simplificados
    const isBeingDragged = draggedItem?.id === item.id
    const isDropTarget = dragOverItem?.id === item.id && canDropOn(item)
    const isValidDropZone = canDropOn(item) && isDragging

    return (
      <div key={item.id} className="structure-item">
        <div
          className={`item-row ${isBeingDragged ? "dragging" : ""} ${isDropTarget ? "drop-target" : ""} ${isValidDropZone ? "valid-drop-zone" : ""}`}
          style={{
            paddingLeft: `${level * 24}px`,
            borderLeft: level > 0 ? "2px solid #e9ecef" : "none",
            marginLeft: level > 0 ? "12px" : "0",
          }}
          draggable
          onDragStart={(e) => handleDragStart(e, item)}
          onDragEnd={handleDragEnd}
          onDragOver={handleDragOver}
          onDragEnter={(e) => handleDragEnter(e, item)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, item)}
        >
          {/* Indicador de drop simplificado */}
          {isDropTarget && (
            <div className="drop-indicator">
              <ArrowDown className="w-4 h-4" />
              <span>Soltar para reordenar</span>
            </div>
          )}

          <div className="item-content">
            <div className="item-header">
              <div className="item-info">
                <GripVertical className="drag-handle" />
                {hasChildren && (
                  <button onClick={() => toggleExpanded(item.id)} className="expand-button">
                    {isExpanded ? <ChevronDown /> : <ChevronRight />}
                  </button>
                )}
                {!hasChildren && <div className="expand-spacer" />}
                <div className="item-icon" style={{ color: getTypeColor(item.tipo) }}>
                  {getIcon(item.tipo)}
                </div>
                <div className="item-details">
                  <h4 className="item-name">{item.nombre}</h4>
                  <p className="item-description">{item.descripcion}</p>
                  <div className="item-meta">
                    <span
                      className="item-type"
                      style={{ backgroundColor: `${getTypeColor(item.tipo)}20`, color: getTypeColor(item.tipo) }}
                    >
                      {item.tipo.toUpperCase()}
                    </span>
                    <span className="item-order">Orden: {item.orden}</span>
                    {item.duracion_estimada && <span className="item-duration">⏱️ {item.duracion_estimada}</span>}
                    <span className={`item-status ${item.activo ? "active" : "inactive"}`}>
                      {item.activo ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="item-actions">
                {canAddChild && (
                  <div className="add-dropdown">
                    <button className="add-button">
                      <Plus className="w-4 h-4" />
                    </button>
                    <div className="add-menu">
                      {item.tipo === "nivel" && (
                        <button onClick={() => handleAdd("modulo", item)}>
                          <Layers className="w-4 h-4" /> Agregar Módulo
                        </button>
                      )}
                      {item.tipo === "modulo" && (
                        <button onClick={() => handleAdd("componente", item)}>
                          <Package className="w-4 h-4" /> Agregar Componente
                        </button>
                      )}
                      {item.tipo === "componente" && (
                        <button onClick={() => handleAdd("tarea", item)}>
                          <CheckSquare className="w-4 h-4" /> Agregar Tarea
                        </button>
                      )}
                      {item.tipo === "tarea" && (
                        <button onClick={() => handleAdd("actividad", item)}>
                          <Play className="w-4 h-4" /> Agregar Actividad
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <button onClick={() => handleEdit(item)} className="edit-button">
                  <Edit className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(item)} className="delete-button">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
        {hasChildren && isExpanded && (
          <div className="item-children">{item.children.map((child) => renderStructureItem(child, level + 1))}</div>
        )}
      </div>
    )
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
        <button onClick={() => handleAdd("nivel")} className="add-level-button">
          <Plus className="w-4 h-4" />
          Agregar Nivel
        </button>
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
          <div className="structure-tree">{structure.map((item) => renderStructureItem(item))}</div>
        )}
      </div>

      {/* Modal Agregar/Editar */}
      {(showAddModal || showEditModal) && (
        <div
          className="modal-overlay"
          onClick={() => {
            setShowAddModal(false)
            setShowEditModal(false)
            resetForm()
          }}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {selectedItem ? "Editar" : "Agregar"} {itemType.charAt(0).toUpperCase() + itemType.slice(1)}
              </h2>
              <button
                className="modal-close"
                onClick={() => {
                  setShowAddModal(false)
                  setShowEditModal(false)
                  resetForm()
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="structure-form">
              {!selectedItem && (
                <div className="form-group">
                  <label htmlFor="nombre">Nombre *</label>
                  <input
                    type="text"
                    id="nombre"
                    value={formData.nombre}
                    onChange={(e) => handleFormChange("nombre", e.target.value)}
                    placeholder={`Nombre del ${itemType}`}
                    className={formErrors.nombre ? "input-error" : ""}
                  />
                  {formErrors.nombre && <div className="error-text">{formErrors.nombre}</div>}
                </div>
              )}

              {selectedItem && (
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="nombre">Nombre *</label>
                    <input
                      type="text"
                      id="nombre"
                      value={formData.nombre}
                      onChange={(e) => handleFormChange("nombre", e.target.value)}
                      placeholder={`Nombre del ${itemType}`}
                      className={formErrors.nombre ? "input-error" : ""}
                    />
                    {formErrors.nombre && <div className="error-text">{formErrors.nombre}</div>}
                  </div>
                  <div className="form-group">
                    <label htmlFor="orden">Orden</label>
                    <input
                      type="number"
                      id="orden"
                      min="1"
                      value={formData.orden}
                      onChange={(e) => handleFormChange("orden", Number.parseInt(e.target.value) || 1)}
                      className={formErrors.orden ? "input-error" : ""}
                    />
                    {formErrors.orden && <div className="error-text">{formErrors.orden}</div>}
                  </div>
                </div>
              )}

              {!selectedItem && (
                <div className="auto-order-info">
                  <span className="info-icon">ℹ️</span>
                  <span>Se asignará automáticamente el orden {formData.orden}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="descripcion">Descripción *</label>
                <textarea
                  id="descripcion"
                  value={formData.descripcion}
                  onChange={(e) => handleFormChange("descripcion", e.target.value)}
                  placeholder={`Descripción del ${itemType}`}
                  rows="3"
                  className={formErrors.descripcion ? "input-error" : ""}
                />
                {formErrors.descripcion && <div className="error-text">{formErrors.descripcion}</div>}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="duracion_estimada">Duración Estimada</label>
                  <input
                    type="text"
                    id="duracion_estimada"
                    value={formData.duracion_estimada}
                    onChange={(e) => handleFormChange("duracion_estimada", e.target.value)}
                    placeholder="Ej: 2 horas, 30 minutos"
                  />
                </div>
                <div className="form-group checkbox-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={formData.activo}
                      onChange={(e) => handleFormChange("activo", e.target.checked)}
                    />
                    <span className="checkbox-text">Activo</span>
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="objetivos">Objetivos</label>
                <textarea
                  id="objetivos"
                  value={formData.objetivos}
                  onChange={(e) => handleFormChange("objetivos", e.target.value)}
                  placeholder="Objetivos de aprendizaje"
                  rows="3"
                />
              </div>

              <div className="form-group">
                <label htmlFor="recursos">Recursos</label>
                <textarea
                  id="recursos"
                  value={formData.recursos}
                  onChange={(e) => handleFormChange("recursos", e.target.value)}
                  placeholder="Recursos necesarios"
                  rows="3"
                />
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
                <button type="submit" className="btn-submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <div className="spinner" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      {selectedItem ? "Actualizar" : "Crear"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .course-management {
          padding: 20px;
          max-width: 1400px;
          margin: 0 auto;
          min-height: 100vh;
          background: #f8f9fa;
          position: relative;
        }

        /* 🎯 ESTILOS SIMPLIFICADOS PARA DRAG AND DROP */
        .drag-hint {
          color: #666;
          font-weight: 500;
          margin-left: 16px;
          font-size: 14px;
        }

        /* Estados de los elementos durante drag - más sutiles */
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

        /* Resto de estilos existentes */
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

        .item-order, .item-duration {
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

        .form-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 16px;
          margin-bottom: 16px;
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

        .auto-order-info {
          background: #e3f2fd;
          border: 1px solid #2196f3;
          border-radius: 8px;
          padding: 8px 12px;
          margin-bottom: 16px;
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          color: #1976d2;
        }

        .info-icon {
          font-size: 16px;
        }
      `}</style>
    </div>
  )
}

export default GestionarCurso
