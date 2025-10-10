import { useState, useMemo, useRef, useEffect } from "react";

export default function ExamsTable({
  loading,
  error,
  exams,
  onEdit,
  onDelete,
  onManageQuestions,
  courseLabel, // opcional: (curso_id, exam) => string
  /** OPCIONAL: eliminar en lote
   *  signature: async (ids: (string|number)[]) => void
   */
  onBulkDelete,
}) {
  const [selected, setSelected] = useState(new Set()); // Set<id>
  const [bulkBusy, setBulkBusy] = useState(false);

  const idsOnPage = useMemo(() => (Array.isArray(exams) ? exams.map((e) => e.id) : []), [exams]);
  const allSelected = idsOnPage.length > 0 && idsOnPage.every((id) => selected.has(id));
  const someSelected = idsOnPage.some((id) => selected.has(id));
  const selectedCount = selected.size;

  // Manejar “indeterminate” visual del checkbox maestro
  const masterRef = useRef(null);
  useEffect(() => {
    if (masterRef.current) masterRef.current.indeterminate = !allSelected && someSelected;
  }, [allSelected, someSelected]);

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        idsOnPage.forEach((id) => next.delete(id));
      } else {
        idsOnPage.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  const handleBulkDelete = async () => {
    if (selectedCount === 0) return;
    const ids = Array.from(selected);
    const msg =
      `¿Eliminar ${selectedCount} examen${selectedCount > 1 ? "es" : ""} seleccionado${selectedCount > 1 ? "s" : ""}? ` +
      `Esta acción no se puede deshacer.`;
    if (!window.confirm(msg)) return;

    try {
      setBulkBusy(true);
      if (typeof onBulkDelete === "function") {
        await onBulkDelete(ids);
      } else if (typeof onDelete === "function") {
        // Fallback: eliminar uno a uno
        await Promise.allSettled(ids.map((id) => onDelete(id)));
      } else {
        alert("No hay manejador de eliminación disponible.");
        return;
      }
      clearSelection();
    } catch (e) {
      console.error(e);
      alert(e?.message || "No se pudieron eliminar los exámenes seleccionados.");
    } finally {
      setBulkBusy(false);
    }
  };

  const isGlobal = (ex) =>
    Number(ex?.curso_id) === 0 || ex?.curso_id === null || ex?.curso_id === undefined;

  const getCourseLabel = (ex) => {
    if (typeof courseLabel === "function") {
      const l = courseLabel(ex.curso_id, ex);
      if (l) return l;
    }
    if (isGlobal(ex)) return "(Global)";
    return ex.curso_nombre || (ex.curso_id != null ? `Curso #${ex.curso_id}` : "—");
  };

  if (loading) {
    return (
      <div style={{ background: "white", padding: 32, borderRadius: 16, textAlign: "center", boxShadow: "0 4px 18px rgba(0,0,0,.08)" }}>
        ⏳ Cargando exámenes...
      </div>
    );
  }
  if (error) {
    return (
      <div style={{ background: "#ffebee", padding: 24, borderRadius: 12, border: "1px solid #f44336", color: "#b71c1c" }}>
        {error}
      </div>
    );
  }
  if (!exams?.length) {
    return (
      <div style={{ background: "white", padding: 40, borderRadius: 16, textAlign: "center", color: "#6c757d", boxShadow: "0 4px 18px rgba(0,0,0,.08)" }}>
        <div style={{ fontSize: "3rem", marginBottom: 12 }}>🧪</div>
        <div>No hay exámenes creados</div>
      </div>
    );
  }

  return (
    <div style={{ background: "white", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,.08)", overflow: "hidden" }}>
      <div style={{ padding: 16, borderBottom: "1px solid #eef1f4", background: "linear-gradient(135deg,#f8f9fa,#eef1f4)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <strong>Listado de Exámenes</strong>

        {/* Barra de acciones masivas */}
        {selectedCount > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, background: "#eef2ff", border: "1px solid #c7d2fe", color: "#4338ca", padding: "4px 8px", borderRadius: 999, fontWeight: 700 }}>
              {selectedCount} seleccionado{selectedCount > 1 ? "s" : ""}
            </span>
            <button
              onClick={handleBulkDelete}
              disabled={bulkBusy}
              style={{
                border: "1px solid #f44336",
                color: "#f44336",
                background: "#FFEBEE",
                padding: "6px 10px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 800,
                cursor: bulkBusy ? "not-allowed" : "pointer",
                opacity: bulkBusy ? 0.7 : 1,
              }}
            >
              {bulkBusy ? "Eliminando…" : "Eliminar seleccionados"}
            </button>
            <button
              onClick={clearSelection}
              disabled={bulkBusy}
              style={{
                border: "1px solid #e5e7eb",
                color: "#111827",
                background: "#fff",
                padding: "6px 10px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: bulkBusy ? "not-allowed" : "pointer",
                opacity: bulkBusy ? 0.7 : 1,
              }}
            >
              Limpiar
            </button>
          </div>
        )}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#f8f9fa" }}>
              {/* checkbox maestro */}
              <th style={{ padding: 12, textAlign: "center", width: 44 }}>
                <input
                  ref={masterRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  title={allSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                />
              </th>
              <th style={{ padding: 12, textAlign: "left" }}>Examen</th>
              <th style={{ padding: 12, textAlign: "center" }}># Preg.</th>
              <th style={{ padding: 12, textAlign: "center" }}>Aprobación</th>
              <th style={{ padding: 12, textAlign: "center" }}>Tiempo</th>
              <th style={{ padding: 12, textAlign: "center" }}>Estado</th>
              <th style={{ padding: 12, textAlign: "center" }}>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {exams.map((ex) => {
              const isChecked = selected.has(ex.id);
              return (
                <tr key={ex.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                  <td style={{ padding: 12, textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleOne(ex.id)}
                      title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                    />
                  </td>

                  <td style={{ padding: 12 }}>
                    <div style={{ fontWeight: 700, color: "#1f2937" }}>{ex.nombre}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                      {ex.descripcion || ""}
                    </div>

                    {/* Curso debajo */}
                    <div style={{ fontSize: 13, color: "#6c757d", marginTop: 6 }}>
                      Curso:{" "}
                      <span style={{ fontWeight: 600, color: "#1f2937" }}>
                        {getCourseLabel(ex)}
                      </span>

                      {/* Pill a la derecha: GLOBAL o código del curso */}
                      {isGlobal(ex) ? (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#f0fdf4",
                            color: "#166534",
                            border: "1px solid #bbf7d0",
                            verticalAlign: "middle",
                          }}
                          title="Examen global (sin curso)"
                        >
                          GLOBAL
                        </span>
                      ) : ex.codigo_curso ? (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "#eef2ff",
                            color: "#4338ca",
                            border: "1px solid #c7d2fe",
                            verticalAlign: "middle",
                          }}
                          title="Código del curso"
                        >
                          {ex.codigo_curso}
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td style={{ padding: 12, textAlign: "center" }}>{ex.numero_preguntas}</td>
                  <td style={{ padding: 12, textAlign: "center" }}>{Number(ex.porcentaje_aprobacion)}%</td>
                  <td style={{ padding: 12, textAlign: "center" }}>{ex.tiempo_limite_minutos} min</td>

                  <td style={{ padding: 12, textAlign: "center" }}>
                    <span
                      style={{
                        background: ex.activo ? "#4CAF5020" : "#f4433620",
                        color: ex.activo ? "#4CAF50" : "#f44336",
                        borderRadius: 20,
                        padding: "4px 10px",
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {ex.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>

                  <td style={{ padding: 12, textAlign: "center" }}>
                    <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                      <button
                        onClick={() => onManageQuestions(ex)}
                        style={{
                          border: "1px solid #2196F3",
                          color: "#2196F3",
                          background: "#E3F2FD",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Preguntas
                      </button>
                      <button
                        onClick={() => onEdit(ex)}
                        style={{
                          border: "1px solid #9C27B0",
                          color: "#9C27B0",
                          background: "#F3E5F5",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => onDelete(ex.id)}
                        style={{
                          border: "1px solid #f44336",
                          color: "#f44336",
                          background: "#FFEBEE",
                          padding: "6px 10px",
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
