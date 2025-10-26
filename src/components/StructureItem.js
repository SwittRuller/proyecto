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
  onSelect, selectedId,
  isMobile = false // 👈 nuevo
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
        draggable={!isMobile}           // 👈 aquí
        onDragStart={(e) => { if (!isMobile) { e.stopPropagation(); onDragStart(e, item); } }}
        onDragEnd={(e) => { if (!isMobile) { e.stopPropagation(); onDragEnd(e); } }}
        onDragOver={(e) => { if (!isMobile) onDragOver(e) }}
        onDragEnter={(e) => { if (!isMobile) onDragEnter(e, item) }}
        onDragLeave={isMobile ? undefined : onDragLeave}
        onDrop={(e) => { if (!isMobile) onDrop(e, item) }}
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
  .item-row { transition: all .15s ease; border-radius:10px; margin:2px 0; border:1px solid transparent; position:relative; }
  .item-row:hover { border-color:#e5e7eb; background:#fafafa; }
  .item-row.selected { border-color:#2563eb; box-shadow:0 0 0 3px rgba(37,99,235,0.15); background:#f8fbff; }

  .item-content { padding: .7rem .75rem; }
  .item-header { display:flex; align-items:flex-start; justify-content:space-between; gap:.8rem; }
  .item-info { display:flex; align-items:flex-start; gap:.6rem; flex:1; min-width:0; }

  .drag-handle { color:#9ca3af; cursor:grab; margin-top:2px; flex-shrink:0; }
  .drag-handle:active { cursor:grabbing; }

  .expand-button { background:none; border:none; cursor:pointer; padding:2px; color:#6b7280; margin-top:0; border-radius:8px; }
  .expand-button:hover { background:#f3f4f6; color:#374151; }
  .expand-spacer{ width:24px; height:24px; }

  .item-icon { margin-top:1px; flex-shrink:0; }
  .item-details { flex:1; min-width:0; cursor:pointer; }
  .item-name { margin:0 0 .2rem 0; font-size:clamp(.95rem, 2.8vw, 1rem); font-weight:800; color:#111827; line-height:1.28; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .item-description { margin:0 0 .45rem 0; font-size:clamp(.82rem, 2.5vw, .875rem); color:#6b7280; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .item-meta { display:flex; align-items:center; gap:.4rem; flex-wrap:wrap; }
  .item-type { font-size:.72rem; font-weight:800; padding:.12rem .5rem; border-radius:999px; border:1px solid currentColor; }
  .item-duration { font-size:.72rem; color:#6b7280; }
  .item-status { font-size:.72rem; font-weight:700; padding:.12rem .5rem; border-radius:999px; }
  .item-status.active { background:#dcfce7; color:#166534; }
  .item-status.inactive { background:#fef2f2; color:#dc2626; }

  .item-actions { display:flex; align-items:center; gap:.5rem; flex-shrink:0; }

  .drop-indicator { position:absolute; top:0; left:0; right:0; background:#3b82f6; color:white; padding:.45rem; display:flex; align-items:center; justify-content:center; gap:.5rem; font-size:.85rem; font-weight:800; z-index:5; border-radius:8px 8px 0 0; }
  .drop-target { position:relative; }
  .valid-drop-zone { border: 2px dashed #3b82f6; background: rgba(59,130,246,.06); }
  .dragging { opacity:.55; transform: rotate(1.2deg); }

  .item-children { margin-top:.4rem; }
  .structure-item:last-child .item-row { margin-bottom:0; }

  @media (max-width: 900px){
    /* Oculta el drag en móvil para no interferir con el scroll */
    .drag-handle{ display:none; }
    /* Evita gestos accidentales: no “grabbable” en móvil */
    [draggable="true"]{ -webkit-user-drag: none; }
  }

  @media (max-width: 768px) {
    .item-content{ padding: .65rem .7rem; }
    .item-header{ gap:.6rem; }
    .item-meta { gap:.3rem; }
    .item-description{ -webkit-line-clamp: 2; }
    .expand-button{ width:28px; height:28px; display:grid; place-items:center; }
  }

  @media (max-width: 480px) {
    .item-name{ max-width: 82vw; }
  }
`}</style>
    </div>
  )
}

export default StructureItem
