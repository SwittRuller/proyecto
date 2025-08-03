import {
  ChevronDown, ChevronRight, Plus, Edit, Trash2,
  BookOpen, Layers, Package, CheckSquare, Play,
  GripVertical, ArrowDown, Upload, HelpCircle, Gamepad2
} from "lucide-react";
import { useFuncion } from "../context/FuncionContext";

const StructureItem = ({
  item, level = 0, expandedItems, onToggleExpanded,
  onAdd, onEdit, onDelete, onManageResources,
  draggedItem, dragOverItem, isDragging,
  onDragStart, onDragEnd, onDragOver,
  onDragEnter, onDragLeave, onDrop, canDropOn,
  // Nuevas props para actividades
  onEditQuestion, onDeleteQuestion, onEditGame, onDeleteGame,
  onAddQuestion, onAddGame
}) => {
  const { canHaveContent, contentTypesLoading } = useFuncion()

  const hasChildren = item.children && item.children.length > 0
  const isExpanded = expandedItems.has(item.id)
  const canAddChild = level < 4

  // Identificar si es una actividad real (pregunta o juego individual)
  const isActivity = item.tipo === 'actividad' && item.tipo_actividad

  // Identificar si es una tarea con actividades en sus children
  const isTaskWithActivities = 
    item.tipo === 'tarea' && 
    item.children && 
    item.children.some(child => child.tipo === 'actividad')

  // Estados visuales drag&drop
  const isBeingDragged = draggedItem?.id === item.id
  const isDropTarget = dragOverItem?.id === item.id && canDropOn(item)
  const isValidDropZone = canDropOn(item) && isDragging

  const canShowResourcesButton = !contentTypesLoading && canHaveContent(item.tipo)

  // Iconos y colores por tipo (incluyendo actividades)
  const getIcon = (type, tipoActividad) => {
    if (type === 'actividad') {
      if (tipoActividad === 'pregunta') return <HelpCircle className="w-5 h-5" />
      if (tipoActividad === 'juego') return <Gamepad2 className="w-5 h-5" />
    }
    return {
      nivel: <BookOpen className="w-5 h-5" />,
      modulo: <Layers className="w-5 h-5" />,
      componente: <Package className="w-5 h-5" />,
      tarea: <CheckSquare className="w-5 h-5" />,
      actividad: <Play className="w-5 h-5" />
    }[type] || <BookOpen className="w-5 h-5" />
  }

  const getTypeColor = (type, tipoActividad) => {
    if (type === 'actividad') {
      if (tipoActividad === 'pregunta') return "#F59E0B" // Amber
      if (tipoActividad === 'juego') return "#8B5CF6"     // Purple
    }
    return {
      nivel: "#2E7D32",
      modulo: "#1976D2",
      componente: "#7B1FA2",
      tarea: "#F57C00",
      actividad: "#D32F2F"
    }[type] || "#2E7D32"
  }

  // Función para manejar edición según tipo de actividad
  const handleEditActivity = () => {
    if (item.tipo_actividad === 'pregunta') {
      onEditQuestion(item)
    } else if (item.tipo_actividad === 'juego') {
      onEditGame(item)
    }
  }

  // Función para manejar eliminación según tipo de actividad
  const handleDeleteActivity = () => {
    if (item.tipo_actividad === 'pregunta') {
      onDeleteQuestion(item)
    } else if (item.tipo_actividad === 'juego') {
      onDeleteGame(item)
    }
  }

  // Obtener texto del tipo para mostrar
  const getTypeText = (type, tipoActividad) => {
    if (type === 'actividad') {
      return tipoActividad?.toUpperCase() || 'ACTIVIDAD'
    }
    return type.toUpperCase()
  }

  // Obtener descripción específica para actividades
  const getActivityDescription = () => {
    if (item.tipo === 'actividad') {
      if (item.tipo_actividad === 'pregunta') {
        return `Dificultad: ${item.nivel_dificultad || 'No especificada'}`
      }
      if (item.tipo_actividad === 'juego') {
        return `Puntuación máxima: ${item.puntuacion_maxima || 100}`
      }
    }
    // Para tareas con actividades, mostrar resumen
    if (isTaskWithActivities) {
      const preguntasCount = item.preguntas?.length || 0
      const juegosCount = item.juegos?.length || 0
      let summary = []
      if (preguntasCount > 0) summary.push(`${preguntasCount} pregunta${preguntasCount > 1 ? 's' : ''}`)
      if (juegosCount > 0) summary.push(`${juegosCount} juego${juegosCount > 1 ? 's' : ''}`)
      return `Contiene: ${summary.join(', ')}`
    }
    return item.descripcion
  }

  // Renderizar actividades de una tarea
  const renderTaskActivities = () => {
    if (!isTaskWithActivities || !isExpanded) return null

    const activities = []
    
    // Agregar preguntas como actividades
    if (item.preguntas?.length > 0) {
      item.preguntas.forEach((pregunta, index) => {
        activities.push({
          ...pregunta,
          id: `pregunta-${item.id}-${index}`,
          tipo: 'actividad',
          tipo_actividad: 'pregunta',
          parent_id: item.id
        })
      })
    }

    // Agregar juegos como actividades
    if (item.juegos?.length > 0) {
      item.juegos.forEach((juego, index) => {
        activities.push({
          ...juego,
          id: `juego-${item.id}-${index}`,
          tipo: 'actividad',
          tipo_actividad: 'juego',
          parent_id: item.id
        })
      })
    }

    return (
      <div className="task-activities">
        {activities.map((activity) => (
          <StructureItem
            key={activity.id}
            item={activity}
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
            onEditQuestion={onEditQuestion}
            onDeleteQuestion={onDeleteQuestion}
            onEditGame={onEditGame}
            onDeleteGame={onDeleteGame}
            onAddQuestion={onAddQuestion}
            onAddGame={onAddGame}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="structure-item">
      <div
        className={[
          "item-row",
          isActivity && "activity-item",
          isTaskWithActivities && "task-with-activities",
          isBeingDragged && "dragging",
          isDropTarget && "drop-target",
          isValidDropZone && "valid-drop-zone"
        ].filter(Boolean).join(" ")}
        style={{
          paddingLeft: `${level * 24}px`,
          borderLeft: level > 0 ? "2px solid #e9ecef" : "none",
          marginLeft: level > 0 ? "12px" : "0",
        }}
        draggable={!isActivity} // Las actividades no se pueden arrastrar
        onDragStart={!isActivity ? (e) => onDragStart(e, item) : undefined}
        onDragEnd={!isActivity ? onDragEnd : undefined}
        onDragOver={!isActivity ? onDragOver : undefined}
        onDragEnter={!isActivity ? (e) => onDragEnter(e, item) : undefined}
        onDragLeave={!isActivity ? onDragLeave : undefined}
        onDrop={!isActivity ? (e) => onDrop(e, item) : undefined}
      >
        {/* Indicador "Soltar para reordenar" */}
        {isDropTarget && (
          <div className="drop-indicator">
            <ArrowDown className="w-4 h-4" />
            <span>Soltar para reordenar</span>
          </div>
        )}

        <div className="item-content">
          <div className="item-header">
            <div className="item-info">
              {!isActivity && <GripVertical className="drag-handle" />}

              {/* Botón expandir/colapsar */}
              {(hasChildren || isTaskWithActivities) ? (
                <button onClick={() => onToggleExpanded(item.id)} className="expand-button">
                  {isExpanded ? <ChevronDown /> : <ChevronRight />}
                </button>
              ) : (
                <div className="expand-spacer" />
              )}

              <div
                className="item-icon"
                style={{ color: getTypeColor(item.tipo, item.tipo_actividad) }}
              >
                {getIcon(item.tipo, item.tipo_actividad)}
              </div>

              <div className="item-details">
                <h4 className="item-name">{item.nombre}</h4>
                <p className="item-description">
                  {getActivityDescription()}
                </p>
                <div className="item-meta">
                  <span
                    className="item-type"
                    style={{
                      backgroundColor: `${getTypeColor(item.tipo, item.tipo_actividad)}20`,
                      color: getTypeColor(item.tipo, item.tipo_actividad)
                    }}
                  >
                    {getTypeText(item.tipo, item.tipo_actividad)}
                  </span>

                  {/* Metadatos específicos para actividades */}
                  {isActivity && (
                    <>
                      {item.tipo_actividad === 'pregunta' && item.nivel_dificultad && (
                        <span className="activity-meta">
                          📊 {item.nivel_dificultad}
                        </span>
                      )}
                      {item.tipo_actividad === 'juego' && item.tipo_juego && (
                        <span className="activity-meta">
                          🎮 {item.tipo_juego}
                        </span>
                      )}
                      {item.tiempo_limite_segundos && (
                        <span className="activity-meta">
                          ⏱️ {item.tiempo_limite_segundos}s
                        </span>
                      )}
                    </>
                  )}

                  {/* Metadatos para tareas con actividades */}
                  {isTaskWithActivities && (
                    <>
                      {item.preguntas?.length > 0 && (
                        <span className="activity-meta">
                          ❓ {item.preguntas.length}
                        </span>
                      )}
                      {item.juegos?.length > 0 && (
                        <span className="activity-meta">
                          🎮 {item.juegos.length}
                        </span>
                      )}
                    </>
                  )}

                  {!isActivity && item.duracion_estimada && (
                    <span className="item-duration">⏱️ {item.duracion_estimada}</span>
                  )}

                  <span className={`item-status ${item.activo ? "active" : "inactive"}`}>
                    {item.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>
              </div>
            </div>

            <div className="item-actions">
              {/* Botón de recursos solo para estructuras (no actividades) */}
              {!isActivity && canShowResourcesButton && (
                <button
                  onClick={() => onManageResources(item)}
                  className="resources-button"
                  title={`Gestionar recursos de ${item.tipo}`}
                >
                  <Upload className="w-4 h-4" />
                </button>
              )}

              {!isActivity && contentTypesLoading && (
                <div className="loading-content-types" title="Cargando configuración...">
                  <div className="spinner-small"></div>
                </div>
              )}

              {/* Menú de agregar para tareas */}
              {item.tipo === "tarea" && (
                <div className="add-dropdown">
                  <button className="add-button">
                    <Plus className="w-4 h-4" />
                  </button>
                  <div className="add-menu">
                    <button onClick={() => onAddQuestion(item)}>
                      <HelpCircle className="w-4 h-4" /> Agregar Pregunta
                    </button>
                    <button onClick={() => onAddGame(item)}>
                      <Gamepad2 className="w-4 h-4" /> Agregar Juego
                    </button>
                  </div>
                </div>
              )}

              {/* Menú de "Agregar" para estructuras según nivel */}
              {!isActivity && canAddChild && item.tipo !== "tarea" && (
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
                  </div>
                </div>
              )}

              {/* Botones de editar y eliminar */}
              <button
                onClick={isActivity ? handleEditActivity : () => onEdit(item)}
                className="edit-button"
                title={isActivity ? `Editar ${item.tipo_actividad}` : "Editar"}
              >
                <Edit className="w-4 h-4" />
              </button>

              <button
                onClick={isActivity ? handleDeleteActivity : () => onDelete(item)}
                className="delete-button"
                title={isActivity ? `Eliminar ${item.tipo_actividad}` : "Eliminar"}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Children recursivos para estructuras y actividades */}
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
              onEditQuestion={onEditQuestion}
              onDeleteQuestion={onDeleteQuestion}
              onEditGame={onEditGame}
              onDeleteGame={onDeleteGame}
              onAddQuestion={onAddQuestion}
              onAddGame={onAddGame}
            />
          ))}
        </div>
      )}

      <style>{`
        /* Estilos específicos para actividades */
        .activity-item {
          border-left: 3px solid #f59e0b;
          background: #fffbeb;
        }

        .activity-item:hover {
          border-left-color: #d97706;
          background: #fef3c7;
        }

        .activity-item .item-content {
          padding: 0.5rem 0.75rem;
        }

        .activity-item .item-name {
          font-size: 0.875rem;
        }

        .activity-item .item-description {
          font-size: 0.75rem;
        }

        /* Estilos diferenciados por tipo de actividad */
        .activity-item[data-activity-type="pregunta"] {
          border-left-color: #f59e0b;
          background: #fffbeb;
        }

        .activity-item[data-activity-type="pregunta"]:hover {
          border-left-color: #d97706;
          background: #fef3c7;
        }

        .activity-item[data-activity-type="juego"] {
          border-left-color: #8b5cf6;
          background: #faf5ff;
        }

        .activity-item[data-activity-type="juego"]:hover {
          border-left-color: #7c3aed;
          background: #f3e8ff;
        }

        /* Estilos para tareas con actividades */
        .task-with-activities {
          border: 1px solid #e5e7eb;
          background: #fafafa;
        }

        .task-with-activities:hover {
          border-color: #d1d5db;
          background: #f5f5f5;
        }

        /* Estilos generales */
        .expand-spacer {
          width: 24px;
          height: 24px;
        }

        .spinner-small {
          width: 16px;
          height: 16px;
          border: 2px solid #e5e7eb;
          border-top: 2px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .add-dropdown {
          position: relative;
          display: inline-block;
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
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          z-index: 10;
          min-width: 180px;
          padding: 0.5rem 0;
        }

        .add-menu button {
          width: 100%;
          text-align: left;
          padding: 0.5rem 1rem;
          border: none;
          background: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.875rem;
          color: #374151;
          transition: background-color 0.2s;
        }

        .add-menu button:hover {
          background: #f3f4f6;
        }

        .item-row {
          transition: all 0.2s ease;
          border-radius: 8px;
          margin: 2px 0;
          border: 1px solid transparent;
        }

        .item-row:hover {
          border-color: #e5e7eb;
          background: #fafafa;
        }

        .item-content {
          padding: 0.75rem;
        }

        .item-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
        }

        .item-info {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          flex: 1;
        }

        .drag-handle {
          color: #9ca3af;
          cursor: grab;
          margin-top: 2px;
        }

        .drag-handle:active {
          cursor: grabbing;
        }

        .expand-button {
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          color: #6b7280;
          margin-top: 2px;
        }

        .expand-button:hover {
          color: #374151;
        }

        .item-icon {
          margin-top: 2px;
        }

        .item-details {
          flex: 1;
          min-width: 0;
        }

        .item-name {
          margin: 0 0 0.25rem 0;
          font-size: 1rem;
          font-weight: 600;
          color: #1f2937;
          line-height: 1.3;
        }

        .item-description {
          margin: 0 0 0.5rem 0;
          font-size: 0.875rem;
          color: #6b7280;
          line-height: 1.4;
        }

        .item-meta {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .item-type {
          font-size: 0.75rem;
          font-weight: 600;
          padding: 0.125rem 0.5rem;
          border-radius: 4px;
          border: 1px solid currentColor;
        }

        .activity-meta {
          font-size: 0.75rem;
          color: #6b7280;
          background: #f3f4f6;
          padding: 0.125rem 0.375rem;
          border-radius: 4px;
          border: 1px solid #e5e7eb;
        }

        .item-duration {
          font-size: 0.75rem;
          color: #6b7280;
        }

        .item-status {
          font-size: 0.75rem;
          font-weight: 500;
          padding: 0.125rem 0.375rem;
          border-radius: 12px;
        }

        .item-status.active {
          background: #dcfce7;
          color: #166534;
        }

        .item-status.inactive {
          background: #fef2f2;
          color: #dc2626;
        }

        .item-actions {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-shrink: 0;
        }

        .resources-button,
        .add-button,
        .edit-button,
        .delete-button {
          background: none;
          border: 1px solid #e5e7eb;
          padding: 0.5rem;
          border-radius: 6px;
          cursor: pointer;
          color: #6b7280;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .resources-button:hover {
          background: #eff6ff;
          border-color: #3b82f6;
          color: #2563eb;
        }

        .add-button:hover {
          background: #f0fdf4;
          border-color: #16a34a;
          color: #15803d;
        }

        .edit-button:hover {
          background: #fef3c7;
          border-color: #f59e0b;
          color: #d97706;
        }

        .delete-button:hover {
          background: #fef2f2;
          border-color: #ef4444;
          color: #dc2626;
        }

        .drop-indicator {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          background: #3b82f6;
          color: white;
          padding: 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-size: 0.875rem;
          font-weight: 500;
          z-index: 5;
        }

        .drop-target {
          position: relative;
        }

        .valid-drop-zone {
          border: 2px dashed #3b82f6;
          background: rgba(59, 130, 246, 0.05);
        }

        .dragging {
          opacity: 0.5;
          transform: rotate(2deg);
        }

        .loading-content-types {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0.5rem;
        }

        .item-children {
          margin-top: 0.5rem;
        }

        /* Animaciones */
        .item-row {
          animation: fadeIn 0.3s ease-out;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Estados especiales */
        .structure-item:last-child .item-row {
          margin-bottom: 0;
        }

        /* Responsive adjustments */
        @media (max-width: 768px) {
          .item-actions {
            gap: 0.25rem;
          }
          
          .add-menu {
            min-width: 160px;
          }
          
          .item-meta {
            gap: 0.25rem;
          }
        }
      `}</style>
    </div>
  )
}

export default StructureItem