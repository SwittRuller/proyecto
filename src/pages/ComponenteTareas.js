// src/pages/ComponenteTareas.jsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import {
  ArrowLeft,
  Package,
  CheckSquare,
  Trophy,
  Clock,
  HelpCircle,
  Gamepad2,
  Info,
  Play,
  Eye,
} from "lucide-react";
import TareasModal from "../components/tareas/tareasmodal";

/* ===== Funciones/Componentes de PROGRESO traídos de CursoDetalle ===== */
const getProgressColor = (p) =>
  p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6";

const Ring = ({ size = 140, stroke = 12, value = 0, track = "#e9ecef", color }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} role="img" aria-label={`Progreso ${value}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset .45s ease" }}
      />
    </svg>
  );
};

/* Acepta número u objeto para evitar el error de objetos como hijos */
function GamificationStats({ coins = 0, streak = 0 }) {
  const toNum = (val, keys = []) => {
    if (val == null) return 0;
    if (typeof val === "number") return Number.isFinite(val) ? val : 0;
    if (typeof val === "string") {
      const n = Number(val);
      return Number.isFinite(n) ? n : 0;
    }
    if (typeof val === "object") {
      for (const k of keys) {
        if (k in val) {
          const n = Number(val[k]);
          if (Number.isFinite(n)) return n;
        }
      }
    }
    return 0;
  };

  const coinsNum =
    toNum(coins, ["cantidad_actual"]) ||
    (typeof coins === "object" && coins
      ? toNum((coins.total_obtenidas ?? 0) - (coins.total_gastadas ?? 0))
      : 0);

  const streakNum = toNum(streak, ["racha_actual_dias", "dias", "count"]);

  return (
    <div className="gami-stats">
      <div className="gami-card">
        <div className="gami-icon">⭘⭘</div>
        <div className="gami-text">
          <strong>{coinsNum}</strong>
          <span>UTMCOINS</span>
        </div>
      </div>
      <div className="gami-card">
        <div className="gami-icon">⚡</div>
        <div className="gami-text">
          <strong>{streakNum}</strong>
          <span>RACHA (DÍAS)</span>
        </div>
      </div>
    </div>
  );
}

const ComponenteTareas = () => {
  const { codigoCurso, structureId } = useParams();
  const navigate = useNavigate();

  const {
    fetchCourses,
    getCourseStructureStudent,
    studentProgress,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    getTaskActivityProgress,
    utmCoins,
    studentStreak,
  } = useFuncion();

  const [curso, setCurso] = useState(null);
  const [estructura, setEstructura] = useState([]);
  const [loading, setLoading] = useState(true);
  const [firstComponentId, setFirstComponentId] = useState(null);

  // Modal
  const [taskModal, setTaskModal] = useState({ open: false, tarea: null, actividades: [] });

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const courseData = await fetchCourses({ search: codigoCurso });
        if (!isMounted) return;
        const found = courseData.courses.find((c) => c.codigo_curso === codigoCurso);
        setCurso(found || null);

        if (found) {
          const structureData = await getCourseStructureStudent(found.id);
          if (!isMounted) return;
          if (structureData.structure.length > 0) {
            const niv = structureData.structure[0];
            const mod = niv.children?.[0];
            const comp = mod?.children?.[0];
            if (comp) setFirstComponentId(comp.id);
          }
          setEstructura(structureData.structure);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [codigoCurso, fetchCourses, getCourseStructureStudent]);

  const selectedComponent = useMemo(() => {
    const id = parseInt(structureId, 10);
    return estructura
      .flatMap((n) => n.children || [])
      .flatMap((m) => m.children || [])
      .find((c) => c.id === id);
  }, [estructura, structureId]);

  const isUnlocked = useCallback(
    (item) => {
      if (!curso || !item) return false;
      if (item.id === firstComponentId) return true;
      return isElementUnlocked(curso.id, item.id);
    },
    [curso, firstComponentId, isElementUnlocked]
  );

  useEffect(() => {
    if (!loading && !progressLoading) {
      if (!selectedComponent || !isUnlocked(selectedComponent)) {
        navigate(`/curso/${codigoCurso}`, { replace: true });
      }
    }
  }, [loading, progressLoading, selectedComponent, codigoCurso, navigate, isUnlocked]);

  // ===== Helpers: actividades sin duplicados =====
  const collectTaskActivities = useCallback((tarea) => {
    if (!tarea) return [];

    const childActs = Array.isArray(tarea.children)
      ? tarea.children.filter((ch) => ch?.tipo === "actividad")
      : [];

    if (childActs.length > 0) {
      return childActs.map((a) => ({
        ...a,
        tipo: "actividad",
        tipo_actividad: a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta"),
      }));
    }

    const list = [];
    if (Array.isArray(tarea.preguntas)) {
      tarea.preguntas.forEach((p, idx) => {
        list.push({
          ...p,
          id: p.id ?? `pregunta-${tarea.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "pregunta",
          parent_id: tarea.id,
        });
      });
    }
    if (Array.isArray(tarea.juegos)) {
      tarea.juegos.forEach((g, idx) => {
        list.push({
          ...g,
          id: g.id ?? `juego-${tarea.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "juego",
          parent_id: tarea.id,
        });
      });
    }
    return list;
  }, []);

  // VM para modal o navegación
  const buildActividadesVM = useCallback(
    (tarea) => {
      const actividadesRaw = collectTaskActivities(tarea);
      return actividadesRaw.map((act) => ({
        ...act,
        _label: act.tipo_actividad === "juego" ? "Juego" : "Pregunta",
        _completed: curso && act?.id ? !!isElementCompleted(curso.id, act.id) : false,
      }));
    },
    [collectTaskActivities, curso, isElementCompleted]
  );

  // Progreso por tarea (para dots/barra)
  const getActivityProgress = useCallback(
    (tarea) => {
      if (!curso || !tarea) return { completed: 0, total: 0, counts: { preguntas: 0, juegos: 0 } };
      const actividades = collectTaskActivities(tarea);

      const counts = actividades.reduce(
        (acc, a) => {
          if (a.tipo_actividad === "pregunta") acc.preguntas++;
          else if (a.tipo_actividad === "juego") acc.juegos++;
          return acc;
        },
        { preguntas: 0, juegos: 0 }
      );

      try {
        const { completed, total } = getTaskActivityProgress(curso.id, tarea.id, actividades);
        return { completed, total, counts };
      } catch {
        const completedCount = actividades.filter((a) => isElementCompleted(curso.id, a.id)).length;
        return { completed: completedCount, total: actividades.length, counts };
      }
    },
    [curso, collectTaskActivities, getTaskActivityProgress, isElementCompleted]
  );

  const calculateRealProgress = useCallback(
    (item) => (curso ? getElementProgress(curso.id, item.id) : 0),
    [curso, getElementProgress]
  );

  const componentProgress = useMemo(() => {
    if (!selectedComponent) return 0;
    return Math.round(calculateRealProgress(selectedComponent));
  }, [selectedComponent, calculateRealProgress]);

  const isCompletedItem = (item) => (curso && item ? isElementCompleted(curso.id, item.id) : false);

  const ProgressBar = ({ progress, size = "small" }) => {
    const height = size === "small" ? "6px" : "8px";
    const radius = size === "small" ? "3px" : "4px";
    const color = getProgressColor(progress);
    return (
      <div style={{ background: "#eee", height, borderRadius: radius, overflow: "hidden", margin: "0.5rem 0" }}>
        <div style={{ height: "100%", width: `${progress}%`, backgroundColor: color, transition: "width 0.3s ease" }} />
      </div>
    );
  };

  const ActivityProgress = ({ completed, total }) => {
    const percentage = total > 0 ? (completed / total) * 100 : 0;
    return (
      <div className="activity-progress">
        <div className="activity-stats">
          <div className="stat-percentage">{Math.round(percentage)}%</div>
        </div>
        <ProgressBar progress={percentage} size="small" />
      </div>
    );
  };

  // Handlers
  const openTaskModal = useCallback(
    (tarea) => {
      if (!tarea) return;
      const actividadesVM = buildActividadesVM(tarea);
      setTaskModal({ open: true, tarea, actividades: actividadesVM });
    },
    [buildActividadesVM]
  );

  const closeTaskModal = useCallback(() => setTaskModal({ open: false, tarea: null, actividades: [] }), []);

  const handleStartTask = useCallback(
    (tarea, mode = "start") => {
      if (!tarea) return;
      const actividadesVM = buildActividadesVM(tarea);
      navigate(`/curso/${codigoCurso}/tarea/${tarea.id}/resolver`, {
        state: { cursoId: curso?.id, componentId: selectedComponent?.id, tarea, actividades: actividadesVM, mode },
      });
    },
    [navigate, codigoCurso, curso?.id, selectedComponent?.id, buildActividadesVM]
  );

  const handleReviewTask = useCallback(
    (tarea) => {
      if (!tarea) return;
      const actividadesVM = buildActividadesVM(tarea);
      navigate(`/curso/${codigoCurso}/tarea/${tarea.id}/resolver`, {
        state: {
          cursoId: curso?.id,
          componentId: selectedComponent?.id,
          tarea,
          actividades: actividadesVM,
          mode: "review", // 👈 ResolverTarea pedirá al backend la entrega
        },
      });
    },
    [navigate, codigoCurso, curso?.id, selectedComponent?.id, buildActividadesVM]
  );

  if (loading || progressLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando tareas del componente...</p>
      </div>
    );
  }

  if (!curso || !selectedComponent) {
    return (
      <div className="error-container">
        <p>No se pudo cargar el componente solicitado.</p>
      </div>
    );
  }

  const tareas = selectedComponent.children?.filter((t) => t.tipo === "tarea") || [];

  return (
    <div
      className="task-view"
      style={{ padding: "2rem", paddingBottom: "calc(var(--footer-h, 120px) + 16px)", maxWidth: 1200, margin: "0 auto" }}
    >
      {/* Volver + título del componente */}
      <div className="task-header" style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.25rem" }}>
        <button
          onClick={() => navigate(`/curso/${codigoCurso}`)}
          className="back-button"
          style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", background: "#f5f5f5", border: "none", borderRadius: 8, cursor: "pointer" }}
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al curso
        </button>
        <div>
          <h2 style={{ margin: 0 }}>{selectedComponent.nombre}</h2>
          <p style={{ margin: 0, color: "#666" }}>{selectedComponent.descripcion}</p>
        </div>
      </div>

      <div className="hero">
        <div className="hero-left">
          <h1 className="hero-title">{curso.nombre}</h1>
        </div>

        <div className="hero-right">
          <div className="course-ring">
            <Ring size={140} stroke={12} value={componentProgress} color={getProgressColor(componentProgress)} />
            <div className="course-ring-center">
              <span className="cr-title">Progreso</span>
              <span className="cr-value" style={{ color: getProgressColor(componentProgress) }}>
                {componentProgress}%
              </span>
            </div>
          </div>
          <GamificationStats coins={utmCoins} streak={studentStreak} />
        </div>
      </div>

      {/* ===== TAREAS ===== */}
      {tareas.length > 0 ? (
        <div className="tasks-grid">
          {tareas.map((tarea, idx) => {
            const { completed, total, counts } = getActivityProgress(tarea);
            const tareaProgress = studentProgress[curso.id]?.[tarea.id];

            // ✅ done solo con datos reales (backend/estado actual)
            const done =
              isCompletedItem(tarea) ||
              (!!total && completed === total) ||
              !!tareaProgress?.fecha_completado;

            return (
              <article key={tarea.id} className={`task-card ${done ? "completed" : ""}`}>
                <div className="task-header-content" style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1rem" }}>
                  <div className="task-icon" style={{ padding: 8, background: "#f0f0f0", borderRadius: 8 }}>
                    {done ? <Trophy className="w-5 h-5 text-green-600" /> : <CheckSquare className="w-5 h-5" />}
                  </div>
                  <div className="task-info" style={{ flex: 1 }}>
                    <h3 style={{ margin: "0 0 0.5rem 0" }}>Tarea #{idx + 1}: {tarea.nombre}</h3>
                    <p style={{ margin: 0, color: "#666" }}>{tarea.descripcion}</p>
                  </div>
                  <div className="task-status">
                    {done && (
                      <div className="completion-badge" style={{ background: "#4CAF50", color: "white", padding: "0.5rem 1rem", borderRadius: 20, fontSize: "0.9rem", fontWeight: 500 }}>
                        ✓ Completada
                      </div>
                    )}
                  </div>
                </div>

                <ActivityProgress completed={completed} total={total} />

                {(counts.preguntas > 0 || counts.juegos > 0) && (
                  <div className="mini-summary" style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    {counts.preguntas > 0 && (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px", borderRadius: 9999, fontSize: 12, background: "#fff7ed", color: "#c2410c", border: "1px solid #fed7aa" }}
                        title={`${counts.preguntas} pregunta(s)`}
                      >
                        <HelpCircle className="w-4 h-4" />
                        {counts.preguntas}
                      </span>
                    )}
                    {counts.juegos > 0 && (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px", borderRadius: 9999, fontSize: 12, background: "#f5f3ff", color: "#6d28d9", border: "1px solid #ddd6fe" }}
                        title={`${counts.juegos} juego(s)`}
                      >
                        <Gamepad2 className="w-4 h-4" />
                        {counts.juegos}
                      </span>
                    )}
                  </div>
                )}

                {tareaProgress?.fecha_completado && (
                  <div className="completion-info" style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#4CAF50", fontSize: "0.9rem", marginTop: "0.75rem" }}>
                    <Clock className="w-4 h-4" />
                    <span>Completada el {new Date(tareaProgress.fecha_completado).toLocaleDateString()}</span>
                  </div>
                )}

                {/* Acciones */}
                <div className="task-actions" style={{ display: "flex", gap: 10, marginTop: 14 }}>
                  {done ? (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleReviewTask(tarea)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: "none",
                        background: "#111827",
                        color: "#fff",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Revisar tarea"
                    >
                      <Eye className="w-4 h-4" />
                      Revisar tarea
                    </button>
                  ) : (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleStartTask(tarea)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: "none",
                        background: "#207418ff",
                        color: "#fff",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Iniciar actividades"
                    >
                      <Play className="w-4 h-4" />
                      Iniciar actividades
                    </button>
                  )}

                  <button
                    className="btn btn-outline"
                    onClick={() => openTaskModal(tarea)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: "1px solid #e5e7eb",
                      background: "#fff",
                      color: "#111827",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                    title="Ver detalles"
                  >
                    <Info className="w-4 h-4" />
                    Ver detalles
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="no-tasks" style={{ textAlign: "center", color: "#666", padding: "3rem 1rem" }}>
          <Package className="w-12 h-12 text-gray-400" />
          <p>Este componente aún no tiene tareas.</p>
        </div>
      )}

      {/* Modal de tareas */}
      <TareasModal
        open={taskModal.open}
        onClose={closeTaskModal}
        tarea={taskModal.tarea}
        actividades={taskModal.actividades}
        onStart={() => handleStartTask(taskModal.tarea)}
      />

      <style>{`
.hero{
  display:flex; align-items:center; justify-content:space-between;
  gap:24px; padding:20px 24px; margin: 8px 0 20px;
  background: linear-gradient(180deg, #f7fbff 0%, #f6f8ff 100%);
  border: 1px solid #e8eef7; border-radius: 18px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.04) inset;
}
.hero-left{ flex:1; min-width: 0; }
.code-pill{
  display:inline-block; font-weight:800; font-size:.85rem; letter-spacing:.6px;
  padding:.35rem .55rem; border-radius:9999px;
  background:#eef2ff; color:#1e40af; border:1px dashed #c7d2fe;
}
.hero-title{ margin:.35rem 0 .25rem; font-size:2rem; color: #0f5fb8; line-height:1.1; }
.hero-desc{ color:#65748b; margin:0 0 .5rem; }
.hero-hints{ display:flex; align-items:center; gap:8px; color:#637081; }
.hero-hints .muted{ opacity:.9; }

.hero-right{ display:flex; align-items:center; gap:18px; }
.course-ring{ position:relative; width:140px; height:140px; }
.course-ring-center{
  position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
}
.cr-title{ font-size:.9rem; color:#94a3b8; display:block; margin-bottom:2px; }
.cr-value{ font-weight:800; font-size:1.6rem; }

/* Stats */
.gami-stats{ display:flex; gap:12px; }
.gami-card{
  display:flex; align-items:center; gap:10px;
  background:#fff; border:1px solid #e5e7eb; border-radius:12px;
  padding:10px 14px; box-shadow:0 4px 10px rgba(0,0,0,.04);
}
.gami-icon{ width:28px; height:28px; display:grid; place-items:center; background:#f1f5f9; border-radius:8px; font-weight:800; }
.gami-text{ display:flex; flex-direction:column; line-height:1; }
.gami-text strong{ color:#0b3b8c; }
.gami-text span{ color:#6b7280; font-size:.8rem; }

/* Responsive */
@media (max-width: 980px){
  .hero{ flex-direction:column; align-items:stretch; }
  .hero-right{ justify-content:space-between; }
}

/* ===== GRID TAREAS ===== */
.tasks-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;
  align-items:stretch;
}
@media (max-width: 980px){
  .tasks-grid{ grid-template-columns:1fr; }
}

.task-card{
  background:#fff;
  border-radius:12px;
  padding:1.5rem;
  box-shadow:0 4px 12px rgba(0,0,0,0.05);
  border:2px solid transparent;
  display:flex;
  flex-direction:column;
  height:100%;
  transition:box-shadow .18s ease, transform .18s ease, border-color .18s ease;
}
.task-card:hover{ box-shadow:0 10px 24px rgba(0,0,0,.08); transform:translateY(-2px); }
.task-card.completed{ border-color:#4CAF50; background-image:linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%); }

.activity-progress { background: #f8f9fa; padding: 1rem; border-radius: 8px; margin: 1rem 0; }
.activity-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.stat-percentage { font-weight: bold; color: #1976D2; }
.activity-dots { display: flex; gap: 0.5rem; margin-top: 0.75rem; flex-wrap: wrap; }
.activity-dot { width: 12px; height: 12px; border-radius: 50%; transition: all 0.3s ease; }
.activity-dot.completed { background: #4CAF50; }
.activity-dot.pending { background: #e0e0e0; }

.loading-container, .error-container { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4rem 2rem; text-align: center; color: #666; }
.loading-spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #1976D2; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 1rem; }
@keyframes spin { 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }

/* Espacio para el footer fijo */
.task-view { padding-bottom: calc(var(--footer-h, 120px) + 16px); }
      `}</style>
    </div>
  );
};

export default ComponenteTareas;
