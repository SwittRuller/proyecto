// src/pages/profile/ProfileView.jsx
import React, { useEffect, useState } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { useNavigate } from "react-router-dom"; 

export default function ProfileView() {
  const { getMyProfile } = useFuncion(); // alias de getMyProfileOverview
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const navigate = useNavigate(); 

  useEffect(() => {
    (async () => {
      try {
        setErr(null);
        const res = await getMyProfile();
        setData(res);
      } catch (e) {
        console.error(e);
        setErr(e?.message || "No se pudo cargar el perfil.");
      } finally {
        setLoading(false);
      }
    })();
  }, [getMyProfile]);

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.cardCenter}>
          <div style={{ fontSize: "2rem", marginBottom: 8 }}>👤</div>
          <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>Cargando perfil…</div>
        </div>
      </div>
    );
  }

  if (err || !data) {
    return (
      <div style={styles.page}>
        <div style={{ ...styles.cardCenter, border: "2px solid #f44336" }}>
          <div style={{ fontSize: "3rem", marginBottom: 12 }}>⚠️</div>
          <h2 style={{ color: "#f44336", marginBottom: 8 }}>Error al cargar el perfil</h2>
          <p style={{ color: "#6c757d", marginBottom: 16 }}>{err || "Intenta nuevamente"}</p>
          <button onClick={() => window.location.reload()} style={styles.btnDanger}>
            Recargar página
          </button>
        </div>
      </div>
    );
  }

  const { user, stats, badges = [], courses = [], activity = [] } = data;

  const fullName =
    [user?.nombres, user?.apellidos].filter(Boolean).join(" ").trim() ||
    user?.nombre ||
    user?.email ||
    "Usuario";
  const joinedDate = user?.joined_at
    ? new Date(user.joined_at).toLocaleDateString("es-EC", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";

  // Quick stats con el mismo look & feel de AdminDashboard
  const quickStats = [
    {
      label: "Progreso General",
      value: `${Math.round(stats?.overall_progress || 0)}%`,
      icon: "📈",
      color: "#3F51B5",
      trend: "de tus cursos",
    },
    {
      label: "UTMCoins",
      value: String(stats?.coins_balance ?? 0),
      icon: "🪙",
      color: "#009688",
      trend: "saldo actual",
    },
    {
      label: "Racha",
      value: `${stats?.streak_days ?? 0} días`,
      icon: "🔥",
      color: "#FF5722",
      trend: "estudio continuo",
    },
  ];

  return (
    <div style={styles.page}>
      {/* Header / Cabecera */}
      <div style={styles.headerCard}>
        <div style={{ fontSize: "3rem", marginBottom: 10 }}>👤</div>
        <h1 style={styles.headerTitle}>{fullName}</h1>
        <p style={styles.headerSub}>
          {user?.email} • Se unió el <strong>{joinedDate}</strong>
        </p>

        {!!(user?.roles && user.roles.length) && (
          <div style={styles.rolesWrap}>
            {user.roles.map((r) => (
              <span key={r} style={styles.rolePill}>
                {r}
              </span>
            ))}
          </div>
        )}

        {/* <div style={{ marginTop: 16, display: "flex", gap: 8, justifyContent: "center" }}>
          <button style={styles.btnSecondary}>✏️ Editar</button>
          <button style={styles.btnSecondary}>🛡️ Seguridad</button>
          <button style={styles.btnSecondary}>⬇️ Exportar</button>
        </div> */}
      </div>

      {/* Quick Stats */}
      <div style={styles.gridQuick}>
        {quickStats.map((s, idx) => (
          <div
            key={idx}
            style={statCardStyle(s.color)}
            onMouseOver={(e) => hoverUp(e)}
            onMouseOut={(e) => hoverDown(e)}
          >
            <div style={styles.statIcon(s.color)}>{s.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={styles.statValue(s.color)}>{s.value}</div>
              <div style={styles.statLabel}>{s.label}</div>
              {s.trend && <div style={styles.statTrend}>{s.trend}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* Badges / Logros */}
      <div style={styles.card}>
        <h2 style={styles.sectionTitle}>Logros</h2>
        {badges.length === 0 ? (
          <div style={{ color: "#6c757d" }}>Aún no tienes logros.</div>
        ) : (
          <div style={styles.badgesGrid}>
            {badges.map((b) => {
              const locked = !!b.locked;
              return (
                <div key={b.id} style={badgeCardStyle(locked)}>
                  <div style={{ fontSize: "2rem", marginBottom: 8 }}>🏅</div>
                  {b.icon ? (
                    <img
                      src={b.icon}
                      alt=""
                      style={{ width: 40, height: 40, objectFit: "contain", marginBottom: 8 }}
                    />
                  ) : null}
                  <div style={{ fontWeight: 700 }}>{b.name}</div>
                  <div style={{ color: "#6c757d", fontSize: ".9rem", marginTop: 4 }}>{b.description}</div>
                  {!locked ? (
                    <div style={{ marginTop: 8, fontSize: ".85rem", color: "#2E7D32" }}>
                      Obtenido: {b.earned_at ? new Date(b.earned_at).toLocaleDateString("es-EC") : "—"}
                    </div>
                  ) : (
                    <div style={{ marginTop: 8, fontSize: ".85rem" }}>
                      Progreso:{" "}
                      {Math.round(((b.progress || 0) / (b.target || 1)) * 100)}
                      %
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cursos + Actividad */}
      <div style={styles.gridMain}>
        {/* Mis cursos */}
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Mis cursos</h2>
          {courses.length === 0 ? (
            <div style={{ color: "#6c757d" }}>No estás inscrito en cursos todavía.</div>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
              {courses.map((c) => (
                <li key={c.curso_id} style={styles.courseItem}>
                  <div>
                    <div style={{ fontWeight: 700, color: "#2c3e50" }}>{c.nombre}</div>
                    <div style={{ color: "#6c757d", fontSize: ".9rem", marginTop: 4 }}>
                      Último actividad realizada:{" "}
                      {c.ultimo_acceso
                        ? new Date(c.ultimo_acceso).toLocaleDateString("es-EC")
                        : "—"}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ color: "#2c3e50", fontWeight: 700 }}>
                      {Math.round(c.progreso || 0)}%
                    </div>
                    <button
                        className="btn-primary" style={styles.btnPrimary}
                        onClick={() => navigate(`/curso/${encodeURIComponent(c.codigo_curso)}`)} // 👈 usa código, no id
                      >
                        Ir
                      </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Próximos / Actividad */}
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Próximos</h2>
          {activity.slice(0, 8).length === 0 ? (
            <div style={{ color: "#6c757d" }}>Sin actividades recientes.</div>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
              {activity.slice(0, 8).map((a, i) => (
                <li key={i} style={styles.activityItem}>
                  <div style={{ fontWeight: 600 }}>{prettyType(a.type)}</div>
                  <div style={{ color: "#2c3e50" }}>{a.title || a.details}</div>
                  <div style={{ color: "#6c757d", fontSize: ".85rem" }}>
                    {new Date(a.date || a.created_at).toLocaleString("es-EC")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* Helpers de estilo reutilizables (mismo espíritu que AdminDashboard) */

const styles = {
  page: {
    padding: "40px 20px",
    maxWidth: 1400,
    margin: "0 auto",
    background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)",
    minHeight: "100vh",
  },
  headerCard: {
    textAlign: "center",
    marginBottom: 40,
    padding: 30,
    background: "white",
    borderRadius: 20,
    boxShadow: "0 8px 32px rgba(0,0,0,.1)",
    border: "1px solid rgba(63,81,181,.2)",
  },
  headerTitle: {
    fontSize: "2rem",
    margin: 0,
    marginBottom: 10,
    fontWeight: 800,
    background: "linear-gradient(135deg, #3F51B5, #673AB7)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  headerSub: {
    color: "#6c757d",
    fontSize: "1rem",
    margin: 0,
  },
  rolesWrap: {
    display: "flex",
    gap: 8,
    justifyContent: "center",
    flexWrap: "wrap",
    marginTop: 12,
  },
  rolePill: {
    padding: "6px 10px",
    borderRadius: 999,
    border: "1px solid #e0e0e0",
    fontSize: ".85rem",
    color: "#2c3e50",
    background: "#fff",
  },

  gridQuick: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
    gap: 20,
    marginBottom: 40,
  },
  statIcon: (color) => ({
    fontSize: "2rem",
    width: 56,
    height: 56,
    borderRadius: "50%",
    background: `linear-gradient(135deg, ${color}20, ${color}10)`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: `2px solid ${color}30`,
  }),
  statValue: (color) => ({
    fontSize: "1.8rem",
    fontWeight: 800,
    color,
    lineHeight: 1,
  }),
  statLabel: { fontSize: ".95rem", color: "#6c757d", fontWeight: 600, marginTop: 4 },
  statTrend: { fontSize: ".8rem", color: "#28a745", marginTop: 2 },

  badgesGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 16,
  },

  gridMain: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr",
    gap: 24,
  },

  card: {
    background: "white",
    padding: 24,
    borderRadius: 20,
    boxShadow: "0 8px 32px rgba(0,0,0,.1)",
    border: "1px solid rgba(0,0,0,.06)",
  },
  cardCenter: {
    background: "white",
    padding: 32,
    borderRadius: 20,
    boxShadow: "0 8px 32px rgba(0,0,0,.1)",
    border: "1px solid rgba(0,0,0,.06)",
    maxWidth: 500,
    margin: "0 auto",
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: "1.2rem",
    fontWeight: 700,
    color: "#2c3e50",
    marginBottom: 16,
  },

  courseItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    border: "1px solid rgba(0,0,0,.06)",
    background: "#fff",
    transition: "all .3s ease",
  },

  activityItem: {
    padding: 12,
    borderRadius: 12,
    border: "1px solid rgba(0,0,0,.06)",
    background: "#fff",
  },

  btnPrimary: {
    textDecoration: "none",
    background: "#3F51B5",
    color: "white",
    border: "none",
    padding: "10px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontSize: ".95rem",
    fontWeight: 700,
  },
  btnSecondary: {
    background: "white",
    color: "#2c3e50",
    border: "1px solid #e0e0e0",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 600,
  },
  btnDanger: {
    background: "#f44336",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
  },
};

function statCardStyle(color) {
  return {
    background: "white",
    padding: 20,
    borderRadius: 16,
    boxShadow: "0 4px 20px rgba(0,0,0,.1)",
    border: "1px solid rgba(0,0,0,.05)",
    display: "flex",
    alignItems: "center",
    gap: 16,
    transition: "all .3s ease",
  };
}

function badgeCardStyle(locked) {
  return {
    background: "white",
    padding: 16,
    borderRadius: 16,
    border: "1px solid rgba(0,0,0,.06)",
    boxShadow: "0 4px 18px rgba(0,0,0,.08)",
    textAlign: "center",
    opacity: locked ? 0.65 : 1,
  };
}

function hoverUp(e) {
  e.currentTarget.style.transform = "translateY(-4px)";
  e.currentTarget.style.boxShadow = "0 8px 28px rgba(0,0,0,.15)";
}
function hoverDown(e) {
  e.currentTarget.style.transform = "translateY(0)";
  e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,.1)";
}

function prettyType(t) {
  if (!t) return "Actividad";
  const map = {
    tarea_completada: "Tarea completada",
    examen_agendado: "Examen agendado",
  };
  return map[t] || t.replace(/_/g, " ");
}
