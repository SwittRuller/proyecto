// src/components/examenes/ExamsPanel.jsx
import ExamsSection from "./ExamsSection";

export default function ExamsPanel() {
  return (
    <>
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0, color: "#111827", fontSize: "1.25rem" }}>Exámenes (definición)</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>Crea/edita exámenes, asigna curso, nombre, requisitos, etc.</p>
      </div>
      <ExamsSection />
    </>
  );
}
