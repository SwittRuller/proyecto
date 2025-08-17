import {
  ChevronDown, ChevronRight,
  BookOpen, Layers, Package, CheckSquare,
  GripVertical, ArrowDown
} from "lucide-react";

const StructureItem = ({
  item, level = 0, expandedItems, onToggleExpanded,
  draggedItem, dragOverItem, isDragging,
  onDragStart, onDragEnd, onDragOver,
  onDragEnter, onDragLeave, onDrop, canDropOn,
  onSelect, selectedId
}) => {
  const hasChildren = Array.isArray(item.children) && item.children.length > 0
  const isExpanded = expandedItems.has(item.id)
  const isTask = item.tipo === "tarea"

  // Solo permitimos expandir si NO es tarea
  const canExpand = !isTask && hasChildren

  const isBeingDragged = draggedItem?.id === item.id
  const isDropTarget = dragOverItem?.id === item.id && canDropOn(item)
  const isValidDropZone = canDropOn(item) && isDragging
  const isSelected = selectedId === item.id

  const getIcon = (type) => ({
    nivel: <BookOpen className="w-5 h-5" />,
    modulo: <Layers className="w-5 h-5" />,
    componente: <Package className="w-5 h-5" />,
    tarea: <CheckSquare className="w-5 h-5" />
  }[type] || <BookOpen className="w-5 h-5" />)

  const getTypeColor = (type) => ({
    nivel: "#2E7D32",
    modulo: "#1976D2",
    componente: "#7B1FA2",
    tarea: "#F57C00"
  }[type] || "#2E7D32")

  const getTypeText = (type) => type.toUpperCase()

  // Descripción corta para tareas: solo contadores
  const getDescription = () => {
    if (isTask) {
      const p = item.preguntas?.length || 0
      const j = item.juegos?.length || 0
      const parts = []
      if (p) parts.push(`${p} pregunta${p > 1 ? "s" : ""}`)
      if (j) parts.push(`${j} juego${j > 1 ? "s" : ""}`)
      return parts.length ? `Contiene: ${parts.join(", ")}` : (item.descripcion || "")
    }
    return item.descripcion || ""
  }

  const stop = (e) => e.stopPropagation()

  return (
    <div className="structure-item">
      <div
        className={[
          "item-row",
          isBeingDragged && "dragging",
          isDropTarget && "drop-target",
          isValidDropZone && "valid-drop-zone",
          isSelected && "selected"
        ].filter(Boolean).join(" ")}
        style={{
          paddingLeft: `${level * 24}px`,
          borderLeft: level > 0 ? "2px solid #e9ecef" : "none",
          marginLeft: level > 0 ? "12px" : "0",
        }}
        data-node-id={item.id}
        draggable // seguimos permitiendo DnD
        onDragStart={(e) => { stop(e); onDragStart(e, item) }}
        onDragEnd={(e) => { stop(e); onDragEnd(e) }}
        onDragOver={(e) => { onDragOver(e) }}
        onDragEnter={(e) => { onDragEnter(e, item) }}
        onDragLeave={onDragLeave}
        onDrop={(e) => onDrop(e, item)}
        onClick={() => onSelect?.(item)}
      >
        {isDropTarget && (
          <div className="drop-indicator">
            <ArrowDown className="w-4 h-4" />
            <span>Soltar para reordenar</span>
          </div>
        )}

        <div className="item-content">
          <div className="item-header">
            <div className="item-info">
              <GripVertical className="drag-handle" onClick={stop} />

              {canExpand ? (
                <button onClick={(e) => { stop(e); onToggleExpanded(item.id) }} className="expand-button">
                  {isExpanded ? <ChevronDown /> : <ChevronRight />}
                </button>
              ) : (
                <div className="expand-spacer" />
              )}

              <div className="item-icon" style={{ color: getTypeColor(item.tipo) }}>
                {getIcon(item.tipo)}
              </div>

              <div className="item-details" onClick={() => onSelect?.(item)}>
                <h4 className="item-name">{item.nombre}</h4>
                <p className="item-description">{getDescription()}</p>
                <div className="item-meta">
                  <span
                    className="item-type"
                    style={{ backgroundColor: `${getTypeColor(item.tipo)}20`, color: getTypeColor(item.tipo) }}
                  >
                    {getTypeText(item.tipo)}
                  </span>

                  {item.duracion_estimada && (
                    <span className="item-duration">⏱️ {item.duracion_estimada}</span>
                  )}

                  <span className={`item-status ${item.activo ? "active" : "inactive"}`}>
                    {item.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>
              </div>
            </div>

            {/* sin acciones en el árbol */}
            <div className="item-actions" onClick={stop} />
          </div>
        </div>
      </div>

      {/* Solo renderizamos hijos si NO es tarea */}
      {canExpand && isExpanded && (
        <div className="item-children">
          {item.children.map((child) => (
            <StructureItem
              key={child.id}
              item={child}
              level={level + 1}
              expandedItems={expandedItems}
              onToggleExpanded={onToggleExpanded}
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
              onSelect={onSelect}
              selectedId={selectedId}
            />
          ))}
        </div>
      )}

      <style>{`
        .item-row { transition: all .2s ease; border-radius:8px; margin:2px 0; border:1px solid transparent; position:relative; }
        .item-row:hover { border-color:#e5e7eb; background:#fafafa; }
        .item-row.selected { border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,0.15); background:#f8fbff; }

        .item-content { padding: .75rem; }
        .item-header { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; }
        .item-info { display:flex; align-items:flex-start; gap:.75rem; flex:1; }

        .drag-handle { color:#9ca3af; cursor:grab; margin-top:2px; }
        .drag-handle:active { cursor:grabbing; }

        .expand-button { background:none; border:none; cursor:pointer; padding:0; color:#6b7280; margin-top:2px; }
        .expand-button:hover { color:#374151; }

        .item-icon { margin-top:2px; }
        .item-details { flex:1; min-width:0; cursor:pointer; }
        .item-name { margin:0 0 .25rem 0; font-size:1rem; font-weight:600; color:#1f2937; line-height:1.3; }
        .item-description { margin:0 0 .5rem 0; font-size:.875rem; color:#6b7280; line-height:1.4; }

        .item-meta { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; }
        .item-type { font-size:.75rem; font-weight:600; padding:.125rem .5rem; border-radius:4px; border:1px solid currentColor; }
        .item-duration { font-size:.75rem; color:#6b7280; }
        .item-status { font-size:.75rem; font-weight:500; padding:.125rem .375rem; border-radius:12px; }
        .item-status.active { background:#dcfce7; color:#166534; }
        .item-status.inactive { background:#fef2f2; color:#dc2626; }

        .item-actions { display:flex; align-items:center; gap:.5rem; flex-shrink:0; }

        .drop-indicator { position:absolute; top:0; left:0; right:0; background:#3b82f6; color:white; padding:.5rem; display:flex; align-items:center; justify-content:center; gap:.5rem; font-size:.875rem; font-weight:500; z-index:5; }
        .drop-target { position:relative; }
        .valid-drop-zone { border: 2px dashed #3b82f6; background: rgba(59,130,246,.05); }
        .dragging { opacity:.5; transform: rotate(2deg); }

        .item-children { margin-top:.5rem; }
        .structure-item:last-child .item-row { margin-bottom:0; }

        @media (max-width: 768px) {
          .item-meta { gap:.25rem; }
        }
      `}</style>
    </div>
  )
}

export default StructureItem
