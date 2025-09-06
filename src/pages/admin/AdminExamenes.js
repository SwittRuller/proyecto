// src/pages/admin/AdminExamenes.jsx
import { useState } from "react";
import { Link } from "react-router-dom";
import ExamsPanel from "../../components/examenes/ExamsPanel";
import ScheduleManager from "../../components/examenes/ScheduleManager";
import LevelTestsPanel from "../../components/examenes/LevelTestsPanel";

const TAB = { EXAMS: "exams", SCHEDULES: "schedules", LEVEL_TESTS: "level_tests" };


export default function AdminExamenes() {
  const [tab, setTab] = useState(TAB.EXAMS);// o TAB.EXAMS si quieres arrancar en exámenes

  return (
    <div style={{ padding: "40px 20px", maxWidth: 1400, margin: "0 auto", minHeight: "100vh", background: "#f8f9fa" }}>
      <div style={{ marginBottom: 24 }}>
        <Link to="/admin" style={{ textDecoration: "none", color: "#6c757d", fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          ← Volver al Dashboard
        </Link>

        <div style={{ background: "white", padding: 24, borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,.06)", border: "1px solid rgba(0,0,0,.05)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div style={{ fontSize: "2.4rem" }}>📝</div>
            <div>
              <h1 style={{ fontSize: "1.9rem", color: "#111827", margin: 0, fontWeight: 800 }}>Gestión de Exámenes</h1>
              <p style={{ color: "#6b7280", margin: "6px 0 0" }}>Define exámenes y administra sus horarios</p>
            </div>
          </div>

          <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
            <button onClick={() => setTab(TAB.SCHEDULES)} style={tabBtnStyle(tab === TAB.SCHEDULES)}>Horarios de examen</button>
            <button onClick={() => setTab(TAB.EXAMS)} style={tabBtnStyle(tab === TAB.EXAMS)}>Exámenes</button>
            <button onClick={() => setTab(TAB.LEVEL_TESTS)} style={tabBtnStyle(tab === TAB.LEVEL_TESTS)}>Tests de nivel</button>
          </div>
        </div>
      </div>

      {tab === TAB.SCHEDULES
        ? <ScheduleManager />
        : tab === TAB.EXAMS
          ? <ExamsPanel />
          : <LevelTestsPanel />}
    </div>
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
  };
}
