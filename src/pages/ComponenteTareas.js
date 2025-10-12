// src/pages/ComponenteTareas.js
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import {
  ArrowLeft,
  Package,
  BadgeCheck,
  ClipboardList,
  Clock,
  HelpCircle,
  Gamepad2,
  Info,
  Eye,
  Coins,
  Zap,
} from "lucide-react";
import TareasModal, { StartActivityButton } from "../components/tareas/tareasmodal";
import StreakModal from "../components/gamification/StreakModal";

/* ====== Helpers ====== */
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};
const getProgressColor = (p) =>
  p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6";

/* Zona horaria Ecuador */
const ECUADOR_TZ = "America/Guayaquil";
const getEcuadorYMD = () => {
  const dtf = new Intl.DateTimeFormat("es-EC", {
    timeZone: ECUADOR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date()).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};

/* ===== Header stats (idéntico look & feel a CursoDetalle) ===== */
function GamificationStats({ coins = 0, streak = 0, onCoinsClick, onStreakClick, streakAttention = false }) {
  const coinsNum = typeof coins === "object" ? (coins?.cantidad_actual ?? 0) : (Number(coins) || 0);
  const streakNum = typeof streak === "number" ? streak : Number(streak) || 0;

  const onKey = (cb) => (e) => {
    if (!cb) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cb();
    }
  };

  return (
    <div className="gamification-stats">
      {/* UTMCOINS → Tienda */}
      <button
        type="button"
        className="stat-card stat-btn"
        onClick={onCoinsClick}
        onKeyDown={onKey(onCoinsClick)}
        aria-label="Ir a Store"
        title="Ir a Store"
      >
        <div className="stat-icon"><Coins className="w-5 h-5" /></div>
        <div className="stat-info">
          <span className="stat-value">{coinsNum}</span>
          <span className="stat-label">UTMCoins</span>
        </div>
      </button>

      {/* Racha (con badge ¡Reclama! sólo aquí) */}
      <button
        type="button"
        className={`stat-card stat-btn ${streakAttention ? "streak-attention" : ""}`}
        onClick={onStreakClick}
        onKeyDown={onKey(onStreakClick)}
        aria-label="Abrir racha diaria"
        title="Racha diaria"
      >
        <div className="stat-icon"><Zap className="w-5 h-5" /></div>
        <div className="stat-info">
          <span className="stat-value">{streakNum}</span>
          <span className="stat-label">Racha (días)</span>
        </div>
        {streakAttention && <span className="streak-badge">¡Reclama!</span>}
      </button>
    </div>
  );
}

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

const ComponenteTareas = () => {
  const { codigoCurso, structureId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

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
    initComodinIfAbsent,
  } = useFuncion();

  const [curso, setCurso] = useState(null);
  const [estructura, setEstructura] = useState([]);
  const [loading, setLoading] = useState(true);
  const [firstComponentId, setFirstComponentId] = useState(null);

  // Modal de tareas
  const [taskModal, setTaskModal] = useState({ open: false, tarea: null, actividades: [] });

  /* ====== Racha local (idéntica a CursoDetalle) ====== */
  const [streakDays, setStreakDays] = useState(0);
  const [claimedMap, setClaimedMap] = useState({});
  const [lastClaimYMD, setLastClaimYMD] = useState(null);
  const [openStreak, setOpenStreak] = useState(false);
  const todayYMD = getEcuadorYMD();
  const canClaimToday = lastClaimYMD !== todayYMD;

  // +5 monedas inmediatas en UI
  const [coinsDelta, setCoinsDelta] = useState(0);
  const coinsDisplay = (utmCoins?.cantidad_actual ?? 0) + coinsDelta;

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
    return () => { isMounted = false; };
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

  /* ===== Helpers: actividades ===== */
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

  const ActivityProgress = ({ completed, total, done = false }) => {
    const totalSafe = done ? (total || 1) : total;
    const completedSafe = done ? totalSafe : completed;
    const percentage = totalSafe > 0 ? (completedSafe / totalSafe) * 100 : (done ? 100 : 0);

    return (
      <div className="activity-progress">
        <div className="activity-stats">
          <div className="stat-percentage">{Math.round(percentage)}%</div>
        </div>
        <ProgressBar progress={percentage} size="small" />
      </div>
    );
  };

  // Handlers tareas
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
    async (tarea, mode = "start") => {
      if (!tarea) return;
      try { await initComodinIfAbsent?.(tarea.id); } catch {}
      const actividadesVM = buildActividadesVM(tarea);
      navigate(`/curso/${codigoCurso}/tarea/${tarea.id}/resolver`, {
        state: { cursoId: curso?.id, componentId: selectedComponent?.id, tarea, actividades: actividadesVM, mode },
      });
    },
    [navigate, codigoCurso, curso?.id, selectedComponent?.id, buildActividadesVM, initComodinIfAbsent]
  );
  const handleReviewTask = useCallback(
    (tarea) => {
      if (!tarea) return;
      const actividadesVM = buildActividadesVM(tarea);
      navigate(`/curso/${codigoCurso}/tarea/${tarea.id}/resolver`, {
        state: { cursoId: curso?.id, componentId: selectedComponent?.id, tarea, actividades: actividadesVM, mode: "review" },
      });
    },
    [navigate, codigoCurso, curso?.id, selectedComponent?.id, buildActividadesVM]
  );

  // Navegar a Store dentro del curso
  const handleGoStore = useCallback(() => {
    navigate(`/curso/${codigoCurso}/store`, { state: { from: location } });
  }, [navigate, codigoCurso, location]);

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

      {/* HERO con progreso + stats (mismo look que CursoDetalle) */}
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

          <GamificationStats
            coins={{ cantidad_actual: coinsDisplay }}
            streak={streakDays}
            onCoinsClick={handleGoStore}
            onStreakClick={() => setOpenStreak(true)}
            streakAttention={canClaimToday}
          />
        </div>
      </div>

      {/* ===== TAREAS ===== */}
      {tareas.length > 0 ? (
        <div className="tasks-grid">
          {tareas.map((tarea, idx) => {
            const { completed, total, counts } = getActivityProgress(tarea);
            const tareaProgress = studentProgress[curso.id]?.[tarea.id];

            const done =
              isCompletedItem(tarea) ||
              (!!total && completed === total) ||
              !!tareaProgress?.fecha_completado;

            return (
              <article key={tarea.id} className={`task-card ${done ? "completed" : ""}`}>
                <div className="task-header-content" style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1rem" }}>
                  <div
                    className="task-icon"
                    style={{
                      width: 44,
                      height: 44,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 12,
                      border: "1px solid #e5e7eb",
                      background: done
                        ? "linear-gradient(135deg,#ecfdf5 0%, #dcfce7 100%)"
                        : "linear-gradient(135deg,#eef2ff 0%, #e0e7ff 100%)",
                    }}
                    title={done ? "Tarea completada" : "Tarea pendiente"}
                  >
                    {done ? (
                      <BadgeCheck size={28} style={{ color: "#16a34a" }} />
                    ) : (
                      <ClipboardList size={28} style={{ color: "#0f5fb8" }} />
                    )}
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

                <ActivityProgress completed={completed} total={total} done={done} />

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
                        background: "#207418ff",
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
                    <StartActivityButton onStart={() => handleStartTask(tarea)} label="Iniciar actividades" />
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

      {/* ===== Modal de Racha (igual que CursoDetalle) ===== */}
      <StreakModal
        open={openStreak}
        onClose={() => setOpenStreak(false)}
        streakDays={streakDays}
        claimedMap={claimedMap}
        lastClaimYMD={lastClaimYMD}
        totalDays={100}
        onClaim={async (day) => {
          const todayIndex = streakDays + 1;
          if (day !== todayIndex || !canClaimToday) return { ok: false };
          setClaimedMap(prev => ({ ...prev, [day]: true }));
          setStreakDays(s => s + 1);
          setCoinsDelta(c => c + 5);
          setLastClaimYMD(getEcuadorYMD());
          return { ok: true };
        }}
      />

      <style>{`
/* ===== HERO ===== */
.hero{
  display:flex; align-items:center; justify-content:space-between;
  gap:24px; padding:20px 24px; margin: 8px 0 32px;
  background: linear-gradient(180deg, #f7fbff 0%, #f6f8ff 100%);
  border: 1px solid #e8eef7; border-radius: 18px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.04) inset;
  position: relative; z-index: 1;
}
.hero-left{ flex:1; min-width: 0; }
.hero-title{ margin:.35rem 0 .25rem; font-size:2rem; color: #0f5fb8; line-height:1.1; }
.hero-right{ display:flex; align-items:center; gap:18px; }
.course-ring{ position:relative; width:140px; height:140px; }
.course-ring-center{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.course-ring, .course-ring * { pointer-events: none; }

/* ===== Stats (idénticos a CursoDetalle) ===== */
.gamification-stats{ display:flex; gap:12px; flex-wrap:wrap; }
.stat-card{
  position:relative;
  background:#fff; border:1px solid #e5e7eb;
  border-radius: 14px; padding:12px 14px; min-width: 150px;
  display:flex; align-items:center; gap:10px; box-shadow: 0 6px 24px rgba(0,0,0,.06);
}
.stat-btn{ cursor:pointer; transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease; }
.stat-btn:hover{ transform: translateY(-1px); box-shadow:0 10px 22px rgba(0,0,0,.08); border-color:#cbd5e1; background:#f8fafc; }
.stat-icon{
  width:36px; height:36px; border-radius:999px; background:#f1f5ff;
  display:flex; align-items:center; justify-content:center;
}
.stat-value{ font-weight:800; color:#0f5fb8; line-height:1; }
.stat-label{ color:#6b7280; font-size:.8rem; }

/* Badge ¡Reclama! + pulso */
.streak-badge{
  position:absolute; top:-10px; right:-10px;
  background:#0b1220; color:#e6edf6; border:1px solid rgba(255,255,255,.14);
  border-radius:999px; padding:5px 8px; font-size:.72rem; font-weight:900;
  box-shadow: 0 10px 30px rgba(0,0,0,.25);
}
.streak-attention{
  animation: streakPulse 1.3s infinite;
  border-color:#c7d2fe !important;
}
@keyframes streakPulse{
  0%{ box-shadow: 0 0 0 0 rgba(59,130,246,.30); }
  70%{ box-shadow: 0 0 0 12px rgba(59,130,246,0); }
  100%{ box-shadow: 0 0 0 0 rgba(59,130,246,0); }
}

/* ===== GRID TAREAS ===== */
.tasks-grid{
  display:grid;
  grid-template-columns: 1fr;
  column-gap: 22px;
  row-gap: clamp(32px, 5vw, 48px);
  align-items: stretch;
  isolation: isolate;
  position: relative; z-index: 0;
}
@media (min-width: 720px){
  .tasks-grid{
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 32px;
    row-gap: clamp(40px, 5vw, 56px);
  }
}
.task-card{
  background:#fff;
  border-radius:12px;
  padding: clamp(1rem, 1.5vw, 1.5rem);
  box-shadow:0 4px 12px rgba(0,0,0,0.05);
  border:2px solid transparent;
  display:flex; flex-direction:column; height:100%;
  transition:box-shadow .18s ease, transform .18s ease, border-color .18s ease;
}
.task-card:hover{ box-shadow:0 8px 20px rgba(0,0,0,.08); transform: translateY(-1px); }
.task-card.completed{ border-color:#4CAF50; background-image:linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%); }

.task-header-content{ display:flex; align-items:flex-start; gap: .85rem; margin-bottom: 1rem; flex-wrap: wrap; }
.task-info h3{ margin: 0 0 .5rem 0; font-size: clamp(14px, 1.8vw, 18px); }
.task-info p{ margin:0; color:#666; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.task-actions{ display:flex; flex-wrap: wrap; gap: clamp(8px, 1vw, 12px); margin-top: 14px; }
.mini-summary{ display:flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
.completion-badge{ white-space: nowrap; }

/* Progreso */
.activity-progress { background: #f8f9fa; padding: 1rem; border-radius: 10px; margin: 1.1rem 0; }
.activity-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.stat-percentage { font-weight: bold; color: #1976D2; }

/* Loading / errores */
.loading-container, .error-container { display:flex; flex-direction:column; align-items:center; justify-content:center; padding:4rem 2rem; text-align:center; color:#666; }
.loading-spinner { width:40px; height:40px; border:4px solid #f3f3f3; border-top:4px solid #1976D2; border-radius:50%; animation: spin 1s linear infinite; margin-bottom:1rem; }
@keyframes spin { 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }

/* Espacio para footer fijo */
.task-view { padding-bottom: calc(var(--footer-h, 120px) + 16px); }
      `}</style>
    </div>
  );
};

export default ComponenteTareas;
