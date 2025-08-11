const cards = (s) => ([
  { label: "Total Horarios", value: s.total_horarios || 0, icon: "📅", color: "#2196F3" },
  { label: "Horarios Activos", value: s.horarios_activos || 0, icon: "✅", color: "#4CAF50" },
  { label: "Cupos Totales", value: s.cupos_totales || 0, icon: "🎯", color: "#FF9800" },
  { label: "Estudiantes Agendados", value: s.estudiantes_agendados || 0, icon: "👥", color: "#9C27B0" },
]);

export default function ExamStats({ stats }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
      {cards(stats).map((stat, i) => (
        <div key={i} style={{ background: "white", padding: 20, borderRadius: 12, boxShadow: "0 4px 15px rgba(0,0,0,.1)", textAlign: "center", border: `2px solid ${stat.color}20` }}>
          <div style={{ fontSize: "2rem", marginBottom: 8 }}>{stat.icon}</div>
          <div style={{ fontSize: "1.5rem", fontWeight: 700, color: stat.color }}>{stat.value}</div>
          <div style={{ fontSize: ".9rem", color: "#6c757d" }}>{stat.label}</div>
        </div>
      ))}
    </div>
  );
}
