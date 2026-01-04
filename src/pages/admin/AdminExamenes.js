// src/pages/admin/AdminExamenes.jsx
import { Link, NavLink, Outlet } from "react-router-dom";

export default function AdminExamenes() {
  return (
    <div
      style={{
        padding: "40px 20px",
        maxWidth: 1400,
        margin: "0 auto",
        minHeight: "100vh",
        background: "#f8f9fa",
      }}
    >
      <div style={{ marginBottom: 24 }}>
        <Link
          to="/admin"
          style={{
            textDecoration: "none",
            color: "#6c757d",
            fontSize: 14,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 16,
          }}
        >
          ← Volver al Dashboard
        </Link>

        <div
          style={{
            background: "white",
            padding: 24,
            borderRadius: 16,
            boxShadow: "0 8px 32px rgba(0,0,0,.06)",
            border: "1px solid rgba(0,0,0,.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div style={{ fontSize: "2.4rem" }}>📝</div>
            <div>
              <h1 style={{ fontSize: "1.9rem", color: "#111827", margin: 0, fontWeight: 800 }}>
                Gestión de Exámenes
              </h1>
              <p style={{ color: "#6b7280", margin: "6px 0 0" }}>
                Crea horarios y, dentro de cada uno, define sus exámenes. Revisa también el
                proctoring de las presentaciones.
              </p>
            </div>
          </div>

          {/* Tabs como enlaces de router (URLs compartibles y persistentes al recargar) */}
          <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <TabLink to="horarios-examenes" label="Horarios y Exámenes" />
            <TabLink to="test-nivel" label="Tests de nivel" />
            <TabLink to="proctoring" label="Revisar examenes" />
          </div>
        </div>
      </div>

      {/* Aquí se renderiza la sub-ruta activa */}
      <Outlet />
    </div>
  );
}

function TabLink({ to, label }) {
  return (
    <NavLink
      to={to}
      end
      style={({ isActive }) => tabBtnStyle(isActive)}
    >
      {label}
    </NavLink>
  );
}

function tabBtnStyle(active) {
  return {
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    background: active ? "linear-gradient(135deg,#e0f2fe,#e6fffa)" : "#fff",
    color: active ? "#111827" : "#374151",
    fontWeight: 700,
    cursor: "pointer",
    textDecoration: "none",
    display: "inline-block",
  };
}
