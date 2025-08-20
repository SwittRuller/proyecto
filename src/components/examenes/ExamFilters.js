import React from "react";

export default function ExamFilters({
  // EXISTENTES
  searchTerm, setSearchTerm,
  filterDate, setFilterDate,           // fecha exacta del examen (opcional)
  filterStatus, setFilterStatus,
  onClear, onAdd,

  // NUEVOS (rango de FECHA DE EXAMEN)
  courseFilter, setCourseFilter,       // id o código
  examFrom, setExamFrom,               // YYYY-MM-DD
  examTo, setExamTo,                   // YYYY-MM-DD
  courseOptions = []
}) {
  const [open, setOpen] = React.useState(false);

  // contamos filtros activos (incluye búsqueda)
  const activeCount = [
    searchTerm, filterStatus, courseFilter, filterDate, examFrom, examTo
  ].filter(Boolean).length;

  const anyFilterOn = activeCount > 0;

  // helpers
  const clearSearch = () => setSearchTerm("");
  const clearStatus = () => setFilterStatus("");
  const clearCourse = () => setCourseFilter("");
  const clearExactDate = () => setFilterDate("");
  const clearRange = () => { setExamFrom(""); setExamTo(""); };

  // exclusión: si pongo exacta, limpio rango; si pongo rango, limpio exacta
  const handleExactDate = (v) => { setFilterDate(v); if (v) clearRange(); };
  const handleFrom = (v) => { setExamFrom(v); if (v) clearExactDate(); };
  const handleTo = (v) => { setExamTo(v); if (v) clearExactDate(); };

  // etiquetas para chips
  const statusLabel = filterStatus === "activo" ? "Activos" :
                      filterStatus === "inactivo" ? "Inactivos" : "";
  const courseLabel = React.useMemo(() => {
    if (!courseFilter) return "";
    const found = courseOptions.find(o => String(o.value) === String(courseFilter));
    return found ? found.label : courseFilter;
  }, [courseFilter, courseOptions]);

  // estilos reutilizables
  const pill = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 10px",
    borderRadius: 999,
    background: "#f3f4f6",
    color: "#374151",
    border: "1px solid #e5e7eb",
    fontSize: 12,
    fontWeight: 600
  };
  const iconBtn = {
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "#6b7280",
    fontSize: 14,
    lineHeight: 1
  };

  return (
    <div
      style={{
        background: "white",
        padding: 16,
        borderRadius: 16,
        boxShadow: "0 4px 20px rgba(0,0,0,.1)",
        marginBottom: 24,
        position: "relative"
      }}
    >
      {/* Toolbar superior */}
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap"
        }}
      >
        {/* Búsqueda */}
        <div style={{ flex: 1, minWidth: 280, position: "relative" }}>
          <input
            type="text"
            placeholder="🔍 Buscar horarios..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: "90%",
              padding: "12px 16px",
              paddingRight: searchTerm ? 40 : 16,
              border: "2px solid #e9ecef",
              borderRadius: 12,
              fontSize: 16,
              outline: "none",
              transition: "all .3s"
            }}
            onFocus={(e) => (e.target.style.borderColor = "#4CAF50")}
            onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
          />
          {searchTerm && (
            <button onClick={clearSearch}
              style={{
                position: "absolute", right: 8, top: "50%",
                transform: "translateY(-50%)", ...iconBtn, fontSize: 18
              }}
              title="Limpiar búsqueda"
            >✕</button>
          )}
        </div>

        {/* Botón Filtros + contador */}
        <button
          onClick={() => setOpen(v => !v)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "white",
            border: "1px solid #e5e7eb",
            padding: "10px 14px",
            borderRadius: 10,
            cursor: "pointer",
            fontWeight: 600,
            color: "#111827",
            boxShadow: open ? "0 2px 8px rgba(0,0,0,.06)" : "none"
          }}
          title="Mostrar filtros"
        >
          ⚙️ Filtros
          {activeCount > 0 && (
            <span
              style={{
                marginLeft: 4,
                minWidth: 20,
                height: 20,
                borderRadius: 999,
                background: "#111827",
                color: "white",
                fontSize: 12,
                lineHeight: "20px",
                textAlign: "center",
                padding: "0 6px"
              }}
            >
              {activeCount}
            </span>
          )}
        </button>

        {/* Limpiar */}
        {anyFilterOn && (
          <button
            onClick={onClear}
            style={{
              background: "#6c757d",
              color: "white",
              border: "none",
              padding: "10px 16px",
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            Limpiar
          </button>
        )}

        {/* Nuevo */}
        <button
          onClick={onAdd}
          style={{
            marginLeft: "auto",
            background: "linear-gradient(135deg, #4CAF50, #2E7D32)",
            color: "white",
            border: "none",
            padding: "10px 18px",
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 8
          }}
        >
          <span style={{ fontSize: 18 }}>＋</span> Nuevo Horario
        </button>
      </div>

      {/* Chips de filtros activos */}
      {(statusLabel || courseLabel || filterDate || examFrom || examTo || searchTerm) && (
        <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
          {searchTerm ? (
            <span style={pill}>Buscar: “{searchTerm}”
              <button style={iconBtn} onClick={clearSearch} title="Quitar">✕</button>
            </span>
          ) : null}
          {statusLabel ? (
            <span style={pill}>Estado: {statusLabel}
              <button style={iconBtn} onClick={clearStatus} title="Quitar">✕</button>
            </span>
          ) : null}
          {courseLabel ? (
            <span style={pill}>Curso: {courseLabel}
              <button style={iconBtn} onClick={clearCourse} title="Quitar">✕</button>
            </span>
          ) : null}
          {filterDate ? (
            <span style={pill}>Fecha: {filterDate}
              <button style={iconBtn} onClick={clearExactDate} title="Quitar">✕</button>
            </span>
          ) : null}
          {(examFrom || examTo) ? (
            <span style={pill}>
              Rango: {examFrom || "…"} — {examTo || "…"}
              <button style={iconBtn} onClick={clearRange} title="Quitar">✕</button>
            </span>
          ) : null}
        </div>
      )}

      {/* Panel de filtros (popover) */}
      {open && (
        <div
          style={{
            position: "absolute",
            zIndex: 50,
            top: "calc(100% - 8px)",
            left: 16,
            right: 16,
            background: "white",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            boxShadow: "0 12px 32px rgba(0,0,0,.12)",
            padding: 16,
            marginTop: 8
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12
            }}
          >
            {/* Estado */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Estado</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{
                  padding: "10px 12px",
                  border: "2px solid #e9ecef",
                  borderRadius: 10,
                  fontSize: 14,
                  outline: "none",
                  cursor: "pointer"
                }}
              >
                <option value="">Todos</option>
                <option value="activo">Activos</option>
                <option value="inactivo">Inactivos</option>
              </select>
            </div>

            {/* Curso */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Curso</label>
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                style={{
                  padding: "10px 12px",
                  border: "2px solid #e9ecef",
                  borderRadius: 10,
                  fontSize: 14,
                  outline: "none",
                  cursor: "pointer",
                  background: "white"
                }}
              >
                <option value="">Todos los cursos</option>
                {courseOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Fecha exacta */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Fecha exacta</label>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => handleExactDate(e.target.value)}
                style={{
                  padding: "10px 12px",
                  border: "2px solid #e9ecef",
                  borderRadius: 10,
                  fontSize: 14,
                  outline: "none",
                  cursor: "pointer"
                }}
              />
            </div>

            {/* Rango: Examen desde / hasta */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <label style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Examen desde</label>
              <input
                type="date"
                value={examFrom}
                onChange={(e) => handleFrom(e.target.value)}
                style={{
                  padding: "10px 12px",
                  border: "2px solid #e9ecef",
                  borderRadius: 10,
                  fontSize: 14,
                  outline: "none",
                  cursor: "pointer"
                }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              <label style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>Examen hasta</label>
              <input
                type="date"
                value={examTo}
                onChange={(e) => handleTo(e.target.value)}
                style={{
                  padding: "10px 12px",
                  border: "2px solid #e9ecef",
                  borderRadius: 10,
                  fontSize: 14,
                  outline: "none",
                  cursor: "pointer"
                }}
              />
            </div>
          </div>

          {/* Footer del panel */}
          <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end", gap: 8 }}>
            {anyFilterOn && (
              <button
                onClick={onClear}
                style={{
                  background: "white",
                  border: "1px solid #e5e7eb",
                  padding: "8px 12px",
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Limpiar todo
              </button>
            )}
            <button
              onClick={() => setOpen(false)}
              style={{
                background: "#111827",
                color: "white",
                border: "none",
                padding: "8px 14px",
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
