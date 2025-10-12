
import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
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
  ChevronRight,
  Coins,
  Zap,
} from "lucide-react";
import TareasModal, { StartActivityButton } from "../components/tareas/tareasmodal";
import StreakModal from "../components/gamification/StreakModal";

/* ===== Utilidades de animación ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const AnimatedNumber = ({ value = 0, duration = 700 }) => {
  const [display, setDisplay] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const start = prev.current;
    const end = Number(value) || 0;
    const t0 = performance.now();
    let raf;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      setDisplay(Math.round(start + (end - start) * easeOutCubic(p)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
    prev.current = end;
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{display}</>;
};

/* ===== Funciones/Componentes de PROGRESO ===== */
const getProgressColor = (p) =>
  p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6";

const Ring = ({ size = 120, stroke = 10, value = 0, track = "#e9ecef", color }) => {
=======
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
        style={{ transition: "stroke-dashoffset .6s cubic-bezier(.22,.61,.36,1)" }}
      />
    </svg>
  );
};

/* Evitar errores si coins o streak vienen como objeto/str */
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

  // pop cuando sube
  const [coinsPop, setCoinsPop] = useState(false);
  const [streakPop, setStreakPop] = useState(false);
  const prevCoins = useRef(coinsNum);
  const prevStreak = useRef(streakNum);
  useEffect(() => {
    if (coinsNum > prevCoins.current) { setCoinsPop(true); setTimeout(() => setCoinsPop(false), 600); }
    prevCoins.current = coinsNum;
  }, [coinsNum]);
  useEffect(() => {
    if (streakNum > prevStreak.current) { setStreakPop(true); setTimeout(() => setStreakPop(false), 600); }
    prevStreak.current = streakNum;
  }, [streakNum]);

  return (
    <div className="gami-stats">
      <div className={`gami-chip ${coinsPop ? "pop" : ""}`}>
        <span className="gami-dot">⭘</span>
        <strong><AnimatedNumber value={coinsNum} /></strong>
        <span className="gami-label">UTMCOINS</span>
      </div>
      <div className={`gami-chip ${streakPop ? "pop" : ""}`}>
        <span className="gami-dot">⚡</span>
        <strong><AnimatedNumber value={streakNum} /></strong>
        <span className="gami-label">RACHA</span>
      </div>
    </div>
  );
}

const ComponenteTareas = () => {
  const { codigoCurso, structureId } = useParams();
  const navigate = useNavigate();
  const rootRef = useRef(null);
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

  // ✅ hooks antes de cualquier return
  const [ringValue, setRingValue] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const start = ringValue;
    const end = componentProgress;
    let raf;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / 800);
      setRingValue(Math.round(start + (end - start) * easeOutCubic(p)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [componentProgress]);

  const isCompletedItem = (item) => (curso && item ? isElementCompleted(curso.id, item.id) : false);

  const ProgressBar = ({ progress, size = "small" }) => {
    const height = size === "small" ? "6px" : "8px";
    const radius = size === "small" ? "3px" : "4px";
    const color = getProgressColor(progress);
    const animated = progress < 100;
    return (
      <div style={{ background: "#edf2f7", height, borderRadius: radius, overflow: "hidden" }}>
        <div className={`pb-inner ${animated ? "striped" : ""}`} style={{ height: "100%", width: `${progress}%`, backgroundColor: color }} />
      </div>
    );
  };

  const ActivityProgress = ({ completed, total, done = false }) => {
    const totalSafe = done ? (total || 1) : total;
    const completedSafe = done ? totalSafe : completed;
    const percentage = totalSafe > 0 ? (completedSafe / totalSafe) * 100 : done ? 100 : 0;

    return (
      <div className="activity-progress compact">
        <div className="ap-head">
          <span className="ap-percent"><AnimatedNumber value={Math.round(percentage)} />%</span>
          <span className="ap-divider" />
          <span className="ap-counts">{completedSafe}/{totalSafe}</span>
        </div>
        <ProgressBar progress={percentage} size="small" />
      </div>
    );
  };

  // ====== Siguiente componente ======
  const componentsFlat = useMemo(() => {
    return estructura
      .flatMap((n) => n.children || [])
      .flatMap((m) => m.children || [])
      .filter((c) => c?.tipo === "componente");
  }, [estructura]);

  const nextComponent = useMemo(() => {
    if (!selectedComponent) return null;
    const idx = componentsFlat.findIndex((c) => c.id === selectedComponent.id);
    if (idx >= 0 && idx + 1 < componentsFlat.length) return componentsFlat[idx + 1];
    return null;
  }, [componentsFlat, selectedComponent]);

  const showNextBtn = componentProgress >= 100 && nextComponent && isUnlocked(nextComponent);

  const goNext = useCallback(() => {
    if (!nextComponent) return;
    // misma convención de rutas que ya usas: /curso/:codigoCurso/tarea/:structureId
    navigate(`/curso/${codigoCurso}/tarea/${nextComponent.id}`);
  }, [navigate, codigoCurso, nextComponent]);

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

  // Ripple en botones (delegado)
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onClick = (e) => {
      const btn = e.target.closest('.btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      const size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
      ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, []);

  // ❗️ early returns DESPUÉS de todos los hooks arriba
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

  // tilt de tarjeta (ligero) + click en hueco abre detalles
  const handleCardMouseMove = (e) => {
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width;
    const my = (e.clientY - r.top) / r.height;
    card.style.setProperty('--rx', `${(0.5 - my) * 6}deg`);
    card.style.setProperty('--ry', `${(mx - 0.5) * 6}deg`);
  };
  const handleCardLeave = (e) => {
    const card = e.currentTarget;
    card.style.setProperty('--rx', `0deg`);
    card.style.setProperty('--ry', `0deg`);
  };
  const handleCardClick = (tarea) => (e) => {
    if (e.target.closest('.btn')) return; // evitar conflicto con botones
    openTaskModal(tarea);
  };

  return (
    <div ref={rootRef} className="task-view compact" style={{ maxWidth: 1200, margin: "0 auto" }}>
      {/* Volver + título del componente en una sola línea */}
      <div className="task-topbar">
        <button onClick={() => navigate(`/curso/${codigoCurso}`)} className="back-button">
          <ArrowLeft className="w-4 h-4" />
          <span>Volver</span>
        </button>
        {showNextBtn && (
          <button
            className="next-topbar-btn btnGlow"
            onClick={goNext}
            aria-label="Ir al siguiente componente"
            title="Ir al siguiente componente"
          >
            <span>Siguiente Componente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* HERO compacto y gamificado */}
      <div className="hero compact">

        <div className="hero-left">
          <div className="component-head">
            <h2 className="component-title">{selectedComponent.nombre}</h2>
          </div>
          {selectedComponent.descripcion && (
            <p className="component-desc">{selectedComponent.descripcion}</p>
          )}
        </div>
        <div className="hero-right">
          <div className="course-ring glow">
            <Ring size={120} stroke={10} value={ringValue} color={getProgressColor(ringValue)} />
            <div className="course-ring-center">
              <span className="cr-title">Progreso</span>
              <span className="cr-value" style={{ color: getProgressColor(ringValue) }}>
                <AnimatedNumber value={ringValue} />%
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
        <div className="tasks-grid tight">
          {tareas.map((tarea, idx) => {
            const { completed, total, counts } = getActivityProgress(tarea);
            const tareaProgress = studentProgress[curso.id]?.[tarea.id];

            const done =
              isCompletedItem(tarea) ||
              (!!total && completed === total) ||
              !!tareaProgress?.fecha_completado;

            return (
              <article
                key={tarea.id}
                className={`task-card tight ${done ? "completed shine" : ""}`}
                style={{ animationDelay: `${idx * 40}ms` }}
                onMouseMove={handleCardMouseMove}
                onMouseLeave={handleCardLeave}
                onClick={handleCardClick(tarea)}
              >
                {/* Cinta inferior si está completada */}
                {done && <div className="ribbon-done">Completada</div>}

                <div className="task-row">
                  <div
                    className={`task-icon ${done ? "done" : ""}`}
                    title={done ? "Tarea completada" : "Tarea pendiente"}
                  >
                    {done ? (
                      <BadgeCheck size={22} />
                    ) : (
                      <ClipboardList size={22} />
                    )}
                  </div>

                  <div className="task-main">
                    <div className="task-title-line">
                      <h3 className="task-title">Tarea #{idx + 1}: {tarea.nombre}</h3>
                      <div className="task-chips">
                        {counts.preguntas > 0 && (
                          <span className="chip chip-q" title={`${counts.preguntas} pregunta(s)`}>
                            <HelpCircle className="w-3 h-3" /> {counts.preguntas}
                          </span>
                        )}
                        {counts.juegos > 0 && (
                          <span className="chip chip-g" title={`${counts.juegos} juego(s)`}>
                            <Gamepad2 className="w-3 h-3" /> {counts.juegos}
                          </span>
                        )}
                      </div>
                    </div>
                    {tarea.descripcion && (
                      <p className="task-desc">{tarea.descripcion}</p>
                    )}

                    {/* <ActivityProgress completed={completed} total={total} done={done} /> */}

                    {tareaProgress?.fecha_completado && (
                      <div className="completion-info">
                        <Clock className="w-3 h-3" />
                        <span>
                          Completada el {new Date(tareaProgress.fecha_completado).toLocaleDateString()}
                        </span>
                      </div>
                    )}

                    <div className="task-actions">
                      {done ? (
                        <button className="btn btn-dark" onClick={() => handleReviewTask(tarea)} title="Revisar tarea">
                          <Eye className="w-4 h-4" /> Revisar
                        </button>
                      ) : (
                        <StartActivityButton onStart={() => handleStartTask(tarea)} label="Iniciar actividades" />
                      )}

                      <button className="btn btn-ghost" onClick={() => openTaskModal(tarea)} title="Ver detalles">
                        <Info className="w-4 h-4" /> Detalles
                      </button>
                    </div>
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
        <div className="no-tasks">
          <Package className="w-10 h-10 text-gray-400" />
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
/* ===== Vista compacta + animada ===== */
:root{ --rad:12px; --pad:14px; --gap:12px; --gap-lg:18px; --ring-glow:#a5b4fc; --shadow:0 6px 16px rgba(0,0,0,.08); }
.task-view.compact{ padding: 16px 18px calc(var(--footer-h, 120px) + 12px); }

/* Topbar en una línea */
.task-topbar{ display:flex; align-items:center; justify-content:space-between; gap:10px; margin: 4px 0 12px; }
.back-button{ position:relative; overflow:hidden; display:inline-flex; align-items:center; gap:8px; padding:8px 12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; cursor:pointer; color:#0f172a; transition: transform .12s ease, background .2s ease, box-shadow .2s ease; box-shadow: 0 1px 2px rgba(0,0,0,.04) inset; }
.back-button:hover{ background:#e2e8f0; transform: translateY(-1px); }

/* Botón Siguiente en topbar (con glow animado en el propio botón) */
.next-topbar-btn{
  position:relative; overflow:hidden; display:inline-flex; align-items:center; gap:10px;
  padding:10px 14px; border-radius:9999px; border:1px solid #111827; background:#111827; color:#fff;
  font-weight:800; letter-spacing:.2px; transition: transform .12s ease, filter .2s ease;
  /* sombras base + capas de glow (importante: TODAS en la misma propiedad) */
  box-shadow:
    0 12px 28px rgba(17,24,39,.28),
    inset 0 1px 0 rgba(255,255,255,.06),
    0 0 0 0 rgba(59,130,246,.18),
    0 0 22px rgba(59,130,246,.25);
  animation: nextBtnGlow 2.4s ease-in-out infinite;
}
.next-topbar-btn:hover{ transform: translateY(-1px); filter: brightness(1.05); }

@keyframes nextBtnGlow{
  0%,100%{
    box-shadow:
      0 12px 28px rgba(17,24,39,.28),
      inset 0 1px 0 rgba(255,255,255,.06),
      0 0 0 0 rgba(59,130,246,.18),
      0 0 22px rgba(59,130,246,.25);
  }
  50%{
    box-shadow:
      0 12px 28px rgba(17,24,39,.28),
      inset 0 1px 0 rgba(255,255,255,.06),
      0 0 0 6px rgba(59,130,246,.12),
      0 0 32px rgba(59,130,246,.35);
  }
}
/* HERO más apretado */
.hero.compact{ display:flex; align-items:center; justify-content:space-between; gap:var(--gap-lg); padding:12px 14px; margin: 6px 0 18px; background: linear-gradient(180deg, #f7fbff 0%, #f6f8ff 100%); border: 1px solid #e8eef7; border-radius: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.04) inset; }
.hero-left{ flex:1; min-width:0; }
.hero-title{ margin:0; font-size:1.25rem; color:#0f5fb8; line-height:1.15; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
.hero-right{ display:flex; align-items:center; gap:14px; }
.course-ring{ position:relative; width:120px; height:120px; }
.course-ring.glow::after{ content:""; position:absolute; inset:-6px; border-radius:9999px; box-shadow: 0 0 0 3px rgba(165,180,252,.35), 0 0 35px var(--ring-glow); pointer-events:none; opacity:.6; animation: pulseGlow 2.2s ease-in-out infinite; }
@keyframes pulseGlow{ 0%,100%{ opacity:.55 } 50%{ opacity:.85 } }
.course-ring-center{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.cr-title{ font-size:.8rem; color:#94a3b8; margin-bottom:1px; }
.cr-value{ font-weight:800; font-size:1.35rem; }

.gami-stats{ display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.gami-chip{ display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:9999px; border:1px solid #e2e8f0; background:#ffffff; font-size:.9rem; transition: transform .15s ease, box-shadow .25s ease; box-shadow: 0 1px 2px rgba(0,0,0,.04); }
.gami-chip.pop{ transform: scale(1.06); box-shadow: 0 6px 16px rgba(0,0,0,.12); }
.gami-dot{ font-size:1rem; line-height:1; }
.gami-label{ color:#64748b; font-size:.75rem; letter-spacing:.4px; }

@media (max-width: 920px){
  .hero.compact{ flex-direction:column; align-items:stretch; }
  .hero-right{ justify-content:space-between; }
}

/* GRID de tarjetas: stagger-in */
.tasks-grid.tight{ display:grid; grid-template-columns: 1fr; gap: 14px; }
@media (min-width: 720px){ .tasks-grid.tight{ grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } }

@keyframes cardIn{ from{ opacity:0; transform: translateY(8px); } to{ opacity:1; transform: translateY(0); } }

/* Tarjeta compacta con tilt y shine en completadas */
.task-card.tight{ position:relative; background:#fff; border:1px solid #e5e7eb; border-radius: var(--rad); padding: var(--pad); box-shadow:0 2px 8px rgba(0,0,0,.04); transition: box-shadow .15s ease, transform .15s ease; animation: cardIn .35s both; transform: perspective(700px) rotateX(var(--rx, 0)) rotateY(var(--ry, 0)); }
.task-card.tight:hover{ box-shadow:var(--shadow); }
.task-card.tight.completed{ background-image:linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%); border-color:#8bd48f; }
.task-card.tight.completed.shine::before{ content:""; position:absolute; inset:0; background: linear-gradient(120deg, transparent 0%, rgba(255,255,255,0.4) 15%, transparent 30%); transform: translateX(-150%); animation: shine 2.2s ease-in-out infinite; border-radius: inherit; pointer-events:none; }
@keyframes shine{ 0%{ transform: translateX(-150%);} 60%{ transform: translateX(150%);} 100%{ transform: translateX(150%);} }

/* Cinta inferior para completadas */
.ribbon-done{ position:absolute; bottom:8px; right:8px; background:#16a34a; color:#fff; padding:2px 8px; border-radius:9999px; font-size:.75rem; font-weight:600; box-shadow:0 1px 4px rgba(0,0,0,.12); }

/* Layout interno en fila */
.task-row{ display:flex; align-items:flex-start; gap: 12px; }
.task-icon{ width:36px; height:36px; min-width:36px; display:grid; place-items:center; border-radius:10px; border:1px solid #e5e7eb; background:linear-gradient(135deg,#eef2ff 0%, #e0e7ff 100%); color:#0f5fb8; }
.task-icon.done{ background:linear-gradient(135deg,#ecfdf5 0%, #dcfce7 100%); color:#16a34a; border-color:#bbf7d0; }
.task-main{ flex:1; min-width:0; }

.task-title-line{ display:flex; align-items:center; justify-content:space-between; gap: 8px; }
.task-title{ margin:0; font-size:1rem; font-weight:700; color:#0f172a; min-width:0; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
.task-chips{ display:flex; gap:6px; flex-wrap:wrap; }
.chip{ display:inline-flex; align-items:center; gap:6px; padding:2px 8px; border-radius:9999px; font-size:12px; border:1px solid; transition: transform .12s ease; }
.chip:hover{ transform: translateY(-1px); }
.chip-q{ background:#fff7ed; color:#c2410c; border-color:#fed7aa; }
.chip-g{ background:#f5f3ff; color:#6d28d9; border-color:#ddd6fe; }

.task-desc{ margin:4px 0 6px; color:#55627a; line-height:1.25; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }

/* Progreso compacto con rayas animadas */
.activity-progress.compact{ background:#f8fafc; padding:8px; border-radius:10px; border:1px solid #eef2f7; margin:6px 0 8px; }
.ap-head{ display:flex; align-items:center; gap:8px; margin-bottom:6px; font-size:.9rem; }
.ap-percent{ font-weight:800; color:#0f5fb8; }
.ap-divider{ flex:0 0 1px; align-self:stretch; background:#e2e8f0; width:1px; }
.ap-counts{ color:#64748b; }
.pb-inner{ transition: width .3s cubic-bezier(.22,.61,.36,1); }
.pb-inner.striped{ background-image: repeating-linear-gradient( -45deg, rgba(255,255,255,.35), rgba(255,255,255,.35) 8px, transparent 8px, transparent 16px ); background-size: 22px 22px; animation: stripes 1.2s linear infinite; }
@keyframes stripes{ from{ background-position: 0 0 } to{ background-position: 22px 0 } }

/* Info de completado */
.completion-info{ display:flex; align-items:center; gap:6px; color:#16a34a; font-size:.85rem; margin: 4px 0 2px; }

/* Acciones con ripple */
.task-actions{ display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; }
.btn{ position:relative; overflow:hidden; display:inline-flex; align-items:center; gap:8px; padding:8px 12px; border-radius:10px; border:1px solid #e5e7eb; background:#fff; color:#111827; font-weight:700; cursor:pointer; transition: transform .12s ease, box-shadow .15s ease; }
.btn:active{ transform: translateY(1px); }
.btn-ghost{ background:#ffffff; }
.btn-dark{ background:#111827; color:#fff; border-color:#111827; }
.ripple{ position:absolute; border-radius:50%; transform: scale(0); background: rgba(255,255,255,.6); animation: ripple .6s ease-out; pointer-events:none; }
@keyframes ripple{ to{ transform: scale(3); opacity: 0; } }

/* Loading / errores */
.loading-container, .error-container{ display:flex; flex-direction:column; align-items:center; justify-content:center; padding: 3rem 1.5rem; text-align:center; color:#666; }
.loading-spinner{ width: 36px; height: 36px; border: 4px solid #f3f3f3; border-top: 4px solid #1976D2; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: .75rem; }
@keyframes spin{ 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }

/* Espacio para el footer fijo */
.task-view{ padding-bottom: calc(var(--footer-h, 120px) + 12px); }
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
