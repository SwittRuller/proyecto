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
  ArrowDown,
  Upload
} from "lucide-react"
import { useFuncion } from "../context/FuncionContext" // 👈 IMPORTAR EL CONTEXTO

const StructureItem = ({
  item,
  level = 0,
  expandedItems,
  onToggleExpanded,
  onAdd,
  onEdit,
  onDelete,
  onManageResources,
  // Drag and Drop props
  draggedItem,
  dragOverItem,
  isDragging,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
  canDropOn
}) => {
  // 👈 OBTENER FUNCIÓN DESDE EL CONTEXTO
  const { canHaveContent, contentTypesLoading } = useFuncion()

  const hasChildren = item.children && item.children.length > 0
  const isExpanded = expandedItems.has(item.id)
  const canAddChild = level < 4

  // Estados visuales
  const isBeingDragged = draggedItem?.id === item.id
  const isDropTarget = dragOverItem?.id === item.id && canDropOn(item)
  const isValidDropZone = canDropOn(item) && isDragging

  // 👈 VERIFICAR SI ESTE TIPO PUEDE TENER CONTENIDO (DINÁMICO)
  const canShowResourcesButton = !contentTypesLoading && canHaveContent(item.tipo)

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

  return (
    <div className="structure-item">
      <div
        className={`item-row ${isBeingDragged ? "dragging" : ""} ${isDropTarget ? "drop-target" : ""} ${isValidDropZone ? "valid-drop-zone" : ""}`}
        style={{
          paddingLeft: `${level * 24}px`,
          borderLeft: level > 0 ? "2px solid #e9ecef" : "none",
          marginLeft: level > 0 ? "12px" : "0",
        }}
        draggable
        onDragStart={(e) => onDragStart(e, item)}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDragEnter={(e) => onDragEnter(e, item)}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, item)}
      >
        {/* Indicador de drop */}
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
                <button onClick={() => onToggleExpanded(item.id)} className="expand-button">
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
                  {item.duracion_estimada && <span className="item-duration">⏱️ {item.duracion_estimada}</span>}
                  <span className={`item-status ${item.activo ? "active" : "inactive"}`}>
                    {item.activo ? "Activo" : "Inactivo"}
                  </span>
                  {/* 👈 INDICADOR VISUAL SI PUEDE TENER CONTENIDO */}
                </div>
              </div>
            </div>
            <div className="item-actions">
              {/* 👈 BOTÓN DE RECURSOS DINÁMICO */}
              {canShowResourcesButton && (
                <button
                  onClick={() => onManageResources(item)}
                  className="resources-button"
                  title={`Gestionar recursos de ${item.tipo}`}
                >
                  <Upload className="w-4 h-4" />
                </button>
              )}
              
              {/* 👈 INDICADOR DE CARGA SI ESTÁ CARGANDO */}
              {contentTypesLoading && (
                <div className="loading-content-types" title="Cargando configuración...">
                  <div className="spinner-small"></div>
                </div>
              )}

              {canAddChild && (
                <div className="add-dropdown">
                  <button className="add-button">
                    <Plus className="w-4 h-4" />
                  </button>
                  <div className="add-menu">
                    {item.tipo === "nivel" && (
                      <button onClick={() => onAdd("modulo", item)}>
                        <Layers className="w-4 h-4" /> Agregar Módulo
                      </button>
                    )}
                    {item.tipo === "modulo" && (
                      <button onClick={() => onAdd("componente", item)}>
                        <Package className="w-4 h-4" /> Agregar Componente
                      </button>
                    )}
                    {item.tipo === "componente" && (
                      <button onClick={() => onAdd("tarea", item)}>
                        <CheckSquare className="w-4 h-4" /> Agregar Tarea
                      </button>
                    )}
                    {item.tipo === "tarea" && (
                      <button onClick={() => onAdd("actividad", item)}>
                        <Play className="w-4 h-4" /> Agregar Actividad
                      </button>
                    )}
                  </div>
                </div>
              )}
              <button onClick={() => onEdit(item)} className="edit-button">
                <Edit className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(item)} className="delete-button">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
      {hasChildren && isExpanded && (
        <div className="item-children">
          {item.children.map((child) => (
            <StructureItem
              key={child.id}
              item={child}
              level={level + 1}
              expandedItems={expandedItems}
              onToggleExpanded={onToggleExpanded}
              onAdd={onAdd}
              onEdit={onEdit}
              onDelete={onDelete}
              onManageResources={onManageResources}
              draggedItem={draggedItem}
              dragOverItem={dragOverItem}
              isDragging={isDragging}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onDragOver={onDragOver}
              onDragEnter={onDragEnter}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              canDropOn={canDropOn}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default StructureItem