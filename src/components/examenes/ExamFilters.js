export default function ExamFilters({
  searchTerm, setSearchTerm,
  filterDate, setFilterDate,
  filterStatus, setFilterStatus,
  onClear, onAdd
}) {
  return (
    <div style={{ background: "white", padding: 24, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,.1)", marginBottom: 24, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 300, position: "relative" }}>
        <input
          type="text"
          placeholder="🔍 Buscar horarios..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ width: "100%", padding: "12px 16px", paddingRight: searchTerm ? 40 : 16, border: "2px solid #e9ecef", borderRadius: 12, fontSize: 16, outline: "none", transition: "all .3s" }}
          onFocus={(e) => (e.target.style.borderColor = "#4CAF50")}
          onBlur={(e) => (e.target.style.borderColor = "#e9ecef")}
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm("")}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#6c757d", padding: 4 }}
            title="Limpiar búsqueda">✕</button>
        )}
      </div>

      <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)}
        style={{ padding: "12px 16px", border: "2px solid #e9ecef", borderRadius: 12, fontSize: 16, outline: "none", minWidth: 150, cursor: "pointer" }} />

      <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
        style={{ padding: "12px 16px", border: "2px solid #e9ecef", borderRadius: 12, fontSize: 16, outline: "none", minWidth: 150, cursor: "pointer" }}>
        <option value="">Todos los estados</option>
        <option value="activo">Activos</option>
        <option value="inactivo">Inactivos</option>
      </select>

      {(searchTerm || filterDate || filterStatus) && (
        <button onClick={onClear}
          style={{ background: "#6c757d", color: "white", border: "none", padding: "12px 20px", borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: "pointer" }}>
          Limpiar
        </button>
      )}

      <button
        onClick={onAdd}
        style={{ background: "linear-gradient(135deg, #4CAF50, #2E7D32)", color: "white", border: "none", padding: "12px 24px", borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 18 }}>+</span> Nuevo Horario
      </button>
    </div>
  );
}
