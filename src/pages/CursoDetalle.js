// src/pages/CursoDetalle.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import LoadingSpinner from '../components/LoadingSpinner';
import {
  BookOpen, Layers, Package, CheckSquare, Play, Trophy, Coins, Zap, Lock,
  ChevronDown, ChevronUp, Filter, Info, FolderOpen
} from "lucide-react";
import StreakModal from "../components/gamification/StreakModal";

/* ===== Utils ===== */
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};
/* Zona horaria Ecuador para comparar “hoy” */
const ECUADOR_TZ = "America/Guayaquil";
const getEcuadorYMD = () => {
  const dtf = new Intl.DateTimeFormat("es-EC", {
    timeZone: ECUADOR_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(new Date()).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`; // yyyy-mm-dd
};

/* ===== Header stats ===== */
function GamificationStats({ coins = 0, streak = 0, onCoinsClick, onStreakClick, streakAttention = false }) {
  const baseCoins = typeof coins === "object" ? (coins?.cantidad_actual ?? 0) : (Number(coins) || 0);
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
          <span className="stat-value">{baseCoins}</span>
          <span className="stat-label">UTMCoins</span>
        </div>
      </button>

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


const CursoDetalle = () => {
  const { codigoCurso } = useParams();
  const navigate = useNavigate();
  const { setFooterVisible } = useOutletContext() || {};
  const {
    fetchCourses,
    getCourseStructureStudent,
    utmCoins,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    initializeStudentData,
    getCourseProgress,
  } = useFuncion();

  const [curso, setCurso] = useState(null);
  const [estructura, setEstructura] = useState([]);
  const [loading, setLoading] = useState(true);
  const [firstComponentId, setFirstComponentId] = useState(null);

  // UI toggles
  const [openModules, setOpenModules] = useState({});
  const [filter, setFilter] = useState("all");

  /* ===== Racha local (resetea al recargar) ===== */
  const [streakDays, setStreakDays] = useState(0);        // días ya reclamados
  const [claimedMap, setClaimedMap] = useState({});       // { [dayNumber]: true }
  const [lastClaimYMD, setLastClaimYMD] = useState(null); // yyyy-mm-dd Ecuador
  const [openStreak, setOpenStreak] = useState(false);

  const todayYMD = getEcuadorYMD();
  const canClaimToday = lastClaimYMD !== todayYMD;

// ===== Aggregate progress =====
const courseProgress = curso ? getCourseProgress(curso.id) : 0;

// Valor animado del anillo (igual que en ComponenteTareas)
const [ringValue, setRingValue] = useState(0);
useEffect(() => {
  const t0 = performance.now();
  const start = ringValue;
  const end = toNumber(courseProgress, 0);
  let raf = null;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / 800);
    setRingValue(Math.round(start + (end - start) * easeOutCubic(p)));
    if (p < 1) raf = requestAnimationFrame(step);
  };
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(step);
  return () => { if (raf) cancelAnimationFrame(raf); };
}, [courseProgress]);
  /* +5 monedas en UI al reclamar (reflejo inmediato en botón) */
  const [coinsDelta, setCoinsDelta] = useState(0);
  const coinsDisplay = (utmCoins?.cantidad_actual ?? 0) + coinsDelta;

  useEffect(() => {
    if (!utmCoins) initializeStudentData?.();
  }, [utmCoins, initializeStudentData]);

  useEffect(() => {
    // refresco ligero al entrar al detalle
    initializeStudentData?.();
  }, [codigoCurso, initializeStudentData]);

  // 1) Mientras carga, oculta el footer; al desmontar, lo devolvemos
  useEffect(() => {
    if (!setFooterVisible) return;
    if (loading || progressLoading) {
      setFooterVisible(false);
      return; // no instalamos observers aún
    }
  }, [loading, progressLoading, setFooterVisible]);

  // 2) Cuando ya cargó, mostrar SOLO si la página supera el alto de la ventana
  useEffect(() => {
    if (!setFooterVisible) return;
    if (loading || progressLoading) return; // se gestiona en el primer effect
    const container = document.querySelector(".course-detail") || document.body;

    const assess = () => {
      // Si el documento es más alto que la ventana, mostramos el footer
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      setFooterVisible(docH > winH + 1);
    };

    // Medición inicial (después de pintar)
    const raf = requestAnimationFrame(() => setTimeout(assess, 0));
    assess();

    // Re-evaluar en resize de ventana
    window.addEventListener("resize", assess);

    // Re-evaluar en cambios de tamaño del contenedor
    let ro;
    if ("ResizeObserver" in window) {
      ro = new ResizeObserver(assess);
      ro.observe(container);
    }

    // Re-evaluar cuando carguen imágenes (cambian el alto)
    const imgs = Array.from(document.images);
    const onImgLoad = () => assess();
    imgs.forEach(img => { if (!img.complete) img.addEventListener("load", onImgLoad); });

    // Re-evaluar en mutaciones del árbol (apertura/cierre de módulos, etc.)
    let mo;
    if ("MutationObserver" in window) {
      mo = new MutationObserver(assess);
      mo.observe(container, { childList: true, subtree: true });
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", assess);
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      imgs.forEach(img => img.removeEventListener("load", onImgLoad));
    };
    // Re-medir cuando cambie el contenido visible
  }, [loading, progressLoading, estructura, curso, openModules, filter, setFooterVisible]);

  // 3) Seguridad: al desmontar, deja el footer visible
  useEffect(() => () => { setFooterVisible?.(true); }, [setFooterVisible]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    (async () => {
      try {
        const courseData = await fetchCourses({ search: codigoCurso });
        if (!isMounted) return;
        const found = courseData.courses.find(c => c.codigo_curso === codigoCurso);
        setCurso(found || null);

        if (found && String(found.tipo) !== "examen_solo") {
          const structureData = await getCourseStructureStudent(found.id);
          if (!isMounted) return;

          if (structureData.structure.length > 0) {
            const niv = structureData.structure[0];
            const mod = niv.children?.[0];
            const comp = mod?.children?.[0];
            if (comp) setFirstComponentId(comp.id);
          }
          setEstructura(structureData.structure);
        } else {
          setEstructura([]);
        }
      } catch (e) {
        console.error("Error cargando curso:", e);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, [codigoCurso, fetchCourses, getCourseStructureStudent]);

  /* ===== Helpers ===== */
  const calculateRealProgress = (item) =>
    curso ? toNumber(getElementProgress(curso.id, item.id), 0) : 0;

  const isCompletedItem = (item) => (curso ? isElementCompleted(curso.id, item.id) : false);

  const isUnlockedItem = (item) => {
    if (!curso) return false;
    if (item.tipo === "componente" && item.id === firstComponentId) return true;
    return isElementUnlocked(curso.id, item.id);
  };

  const getIcon = (type) => ({
    nivel: <BookOpen className="w-4 h-4" />,
    modulo: <Layers className="w-4 h-4" />,
    componente: <Package className="w-4 h-4" />,
    tarea: <CheckSquare className="w-4 h-4" />,
    actividad: <Play className="w-4 h-4" />,
  }[type] || <BookOpen className="w-4 h-4" />);

  const typeStyle = useMemo(() => ({
    nivel: { color: "#1e6f4a", bg: "linear-gradient(135deg,#e8f5f1,#f5fffb)" },
    modulo: { color: "#0f5fb8", bg: "linear-gradient(135deg,#e8f1fb,#f5f9ff)" },
    componente: { color: "#6b1fa2", bg: "linear-gradient(135deg,#f4e9fb,#fcf7ff)" },
    tarea: { color: "#d96b00", bg: "linear-gradient(135deg,#fff1e6,#fff8f2)" },
    actividad: { color: "#b31919", bg: "linear-gradient(135deg,#fdeaea,#fff7f7)" },
  }), []);

  const getProgressColor = (pRaw) => {
    const p = toNumber(pRaw, 0);
    return p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6";
  };

  const handleComponentClick = (component) => {
    if (!curso) return;
    if (isUnlockedItem(component)) navigate(`/curso/${codigoCurso}/tarea/${component.id}`);
  };


  const courseProgress = curso ? getCourseProgress(curso.id) : 0;

  const LinearProgress = ({ value, color, height = 10, label }) => (
    <div className="lp-wrap">
      <div className="lp-track" style={{ height }}>
        <div className="lp-fill" style={{ width: `${value}%`, background: color }} />
      </div>
      {label ? <span className="lp-label">{label}</span> : null}
    </div>
  );

  const Ring = ({ size = 120, stroke = 10, value = 0, track = "#e9ecef", color }) => {
    const val = toNumber(value, 0);
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    return (
      <svg width={size} height={size} className="ring" role="img" aria-label={`Progreso ${val}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
          strokeWidth={stroke} strokeDasharray={c} strokeDashoffset={c * (1 - val / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset .45s ease" }}
        />
      </svg>
    );
  };

  /* ===== Utilidades de animación (copiadas de ComponenteTareas) ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const AnimatedNumber = ({ value = 0, duration = 700 }) => {
  const [display, setDisplay] = React.useState(0);
  const prev = React.useRef(0);
  React.useEffect(() => {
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

  /* ===== Renderers ===== */

  const CircularComponent = ({ component }) => {
    const progress = toNumber(calculateRealProgress(component), 0);
    const completed = isCompletedItem(component);
    const unlocked = isUnlockedItem(component);
    const t = typeStyle[component.tipo] || {};
    const SIZE = 156;
    const STROKE = 10;
    const COLOR = getProgressColor(progress);

    return (
      <button
        key={component.id}
        className={`circular-component ${completed ? "is-completed" : ""} ${!unlocked ? "is-locked" : ""}`}
        onClick={() => unlocked && handleComponentClick(component)}
        disabled={!unlocked}
        title={unlocked ? "Abrir componente" : "Bloqueado"}
        aria-label={`${component.nombre} ${progress}%`}
      >
        <div className="component-circle">
          <Ring size={SIZE} stroke={STROKE} value={progress} color={COLOR} />
          <div className="inner-disk" />
          <div className="component-icon" style={{ color: t.color }} />
          <div className="center-percent" style={{ color: COLOR }}>{progress}%</div>

          {!unlocked && (
            <div className="lock-overlay" aria-hidden="true">
              <Lock className="w-4 h-4" />
            </div>
          )}
        </div>

        <div className="component-info">
          <h2 className="component-title">{component.nombre}</h2>
          <div className="tags-row">
            <span className="pill muted">{component.tipo}</span>
            {completed ? <span className="pill win">Completado</span> : null}
            {!unlocked ? <span className="pill lock">Bloqueado</span> : null}
          </div>
        </div>
      </button>
    );
  };

  const filterComponents = (items = []) => {
    switch (filter) {
      case "completed": return items.filter(isCompletedItem);
      case "unlocked": return items.filter(isUnlockedItem);
      default: return items;
    }
  };

  const renderModule = (mod) => {
    const progress = toNumber(calculateRealProgress(mod), 0);
    const open = !!openModules[mod.id];
    const t = typeStyle[mod.tipo] || {};
    const compsAll = (mod.children || []).filter((c) => c.tipo === "componente");
    const comps = filterComponents(compsAll);

    return (
      <section key={mod.id} className="module-section" style={{ background: t.bg }}>
        <header className="module-header">
          <div className="module-title">
            <span className="type-dot" style={{ background: t.color }} />
            <h3 style={{ color: t.color }}>{mod.nombre}</h3>
          </div>

          <div className="module-toolbar">
            <div className="module-progress">
              <LinearProgress value={progress} color={t.color} height={8} />
              <span className="progress-text">{progress}%</span>
            </div>

            <button
              className="chip"
              title="Ver recursos del módulo"
              onClick={() => navigate(`/curso/${codigoCurso}/modulo/${mod.id}/recursos`)}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <FolderOpen size={16} /> Recursos
              {typeof mod.recursos_count === "number" && (
                <span className="count-badge">{mod.recursos_count}</span>
              )}
            </button>

            <button
              className="ghost-btn"
              onClick={() => setOpenModules((s) => ({ ...s, [mod.id]: !open }))}
            >
              {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>
        </header>

        {mod.descripcion ? <p className="muted mtop">{mod.descripcion}</p> : null}

        <div className={`components-grid ${open ? "open" : "closed"}`}>
          {comps.length ? (
            comps.map((c) => <CircularComponent key={c.id} component={c} />)
          ) : (
            <div className="empty-mini">No hay componentes para este filtro</div>
          )}
        </div>
      </section>
    );
  };


  if (loading) return <LoadingSpinner message="Cargando…" />;

  if (!curso) {
    return <div className="error-container"><p>Curso no encontrado</p></div>;
  }

  /* ===== Vista examen_solo (sin cambios visuales) ===== */
  if (String(curso?.tipo) === "examen_solo") {
    return (
      <div className="exSolo-wrap" aria-live="polite" role="region" aria-label="Curso solo examen">
        <section className="exSolo-hero" aria-labelledby="exSolo-title">
          {/* ... tu hero de examen_solo se mantiene (omitido por brevedad) ... */}
          <div className="exSolo-ctaRow">
            <button
              className="exSolo-btn exSolo-btn--primary"
              onClick={() => navigate(`/curso/${codigoCurso}/examen`)}
              aria-label="Ir al examen"
            >
              Ir al examen
            </button>
            <div className="exSolo-hint" role="note">
              <span className="exSolo-icon"><Info size={16} aria-hidden="true" /></span>
              <span>Agenda o rinde tu examen desde la siguiente pantalla.</span>
            </div>
          </div>
        </section>
      </div>
    );
  }


  /* ===== Vista normal ===== */
  return (
    <div className="course-detail">
      {/* HERO */}
      <div className="hero">
        <div className="hero-left">
          <div className="hero-title-row">
            <h1>{curso.nombre} <span className="code-pill">{curso.codigo_curso}</span></h1>
          </div>
          <p className="hero-desc">
            {curso.descripcion || "Este curso aún no tiene descripción."}
          </p>
          <div className="hero-hints">
            <Info size={16} />{" "}
            <span className="muted">Completa módulos para desbloquear nuevos componentes.</span>
          </div>
        </div>

        <div className="hero-right">
          <div className="course-ring glow">
            <Ring
              size={140}
              stroke={12}
              value={ringValue}
              color={getProgressColor(ringValue)}
            />
            <div className="course-ring-center">
              <span className="cr-title">Progreso</span>
              <span
                className="cr-value"
                style={{ color: getProgressColor(ringValue) }}
              >
                <AnimatedNumber value={ringValue} />%
              </span>
            </div>
      </div>
          <GamificationStats />
              <span className="cr-value" style={{ color: getProgressColor(courseProgress) }}>
                {toNumber(courseProgress, 0)}%
              </span>
            </div>
          </div>

          <GamificationStats
            coins={{ cantidad_actual: coinsDisplay }}
            streak={streakDays}
            onCoinsClick={() => navigate(`/curso/${codigoCurso}/store`)}
            onStreakClick={() => setOpenStreak(true)}
            streakAttention={canClaimToday}
          />
        </div>
      </div>

      {/* ESTRUCTURA */}
      <div className="course-structure">
        {estructura.length > 0 ? (
          estructura.map((nivel) => {
            const progress = calculateRealProgress(nivel);
            const t = typeStyle[nivel.tipo] || {};
            return (
              <section key={nivel.id} className="level-section">
                <header className="level-header">
                  <div className="level-title">
                    <div className="level-icon" style={{ background: t.bg, color: t.color }}>
                      {getIcon(nivel.tipo)}
                    </div>
                    <h2 className="level-name" style={{ color: t.color }}>{nivel.nombre}</h2>
                  </div>
                  <div className="level-progress-inline">
                    <LinearProgress value={progress} color={t.color} height={10} />
                    <span className="progress-text">{progress}%</span>
                  </div>
                  <div className="filters-inline">
                    <Filter size={16} className="muted-icon" />
                    <button className={`chip ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>Todos</button>
                    <button className={`chip ${filter === "unlocked" ? "active" : ""}`} onClick={() => setFilter("unlocked")}>Desbloqueados</button>
                    <button className={`chip ${filter === "completed" ? "active" : ""}`} onClick={() => setFilter("completed")}>Completados</button>
                  </div>
                </header>

                {nivel.descripcion ? <p className="muted level-desc">{nivel.descripcion}</p> : null}

                <div className="modules-list">
                  {nivel.children?.filter((m) => m.tipo === "modulo").map(renderModule)}
                </div>
              </section>
            );
          })
        ) : (
          <div className="empty-state">
            <BookOpen className="empty-icon" />
            <h3>No hay estructura definida</h3>
            <p>Cuando el docente agregue niveles y módulos, podrás verlos aquí.</p>
          </div>
        )}
      </div>

      {/* ===== Modal de Racha =====
          Importante: onClaim SÓLO actualiza estado local; el modal
          se encarga de mostrar el toast encima y el tip de “regresa mañana”.
      */}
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
          // Actualiza estados locales
          setClaimedMap(prev => ({ ...prev, [day]: true }));
          setStreakDays(s => s + 1);
          setCoinsDelta(c => c + 5);
          setLastClaimYMD(getEcuadorYMD());
          // No cerramos el modal; el toast lo maneja StreakModal
          return { ok: true };
        }}
      />

      {/* ====== STYLES (mismo look que tenías) ====== */}
      <style>{`
        :root{
          --radius: 16px;
          --shadow-1: 0 6px 24px rgba(0,0,0,.06);
          --shadow-2: 0 12px 38px rgba(0,0,0,.08);
          --text: #1f2937;
          --muted: #6b7280;
          --border: #e5e7eb;
          --bg: #fafafa;
          --brand: #0f5fb8;
          --ring-glow:#a5b4fc;
        }
        .course-detail{
          padding: clamp(16px, 2vw, 28px);
          max-width: 1200px; margin: 0 auto;
          color: var(--text);
        }          /* Anillo con halo y pulso (idéntico al de ComponenteTareas) */
          .course-ring.glow::after{
            content:"";
            position:absolute; inset:-6px; border-radius:9999px;
            box-shadow: 0 0 0 3px rgba(165,180,252,.35), 0 0 35px var(--ring-glow);
            pointer-events:none; opacity:.6;
            animation: pulseGlow 2.2s ease-in-out infinite;
          }

          @keyframes pulseGlow{
            0%,100%{ opacity:.55 }
            50%{ opacity:.85 }
          }

        /* HERO */
        .hero{
          display:grid; grid-template-columns: 1fr auto; gap:24px;
          background: linear-gradient(135deg,#eef5ff,#f7fbff 60%,#ffffff);
          border:1px solid var(--border);
          padding: 24px; border-radius: 20px;
          box-shadow: var(--shadow-1);
        }
        .hero-left h1{
          margin: 6px 0 8px; color: var(--brand);
          font-size: clamp(22px, 3vw, 30px);
          letter-spacing: .2px;
        }
        .hero-desc{ color: var(--muted); max-width: 720px; }
        .code-pill{
          display:inline-flex; align-items:center; gap:8px;
          background:#fff; border:1px dashed #c7d2fe; color:#4338ca;
          padding:6px 10px; border-radius: 999px; font-weight:600; font-size:.85rem;
        }
        .hero-hints{ display:flex; align-items:center; gap:8px; margin-top:8px; }
        .hero-right{ display:flex; align-items:center; gap:16px; }
        .course-ring{ position:relative; width:140px; height:140px; }
        .course-ring-center{
          position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;
        }
        .cr-title{ font-size:.8rem; color: var(--muted); }
        .cr-value{ font-size:1.4rem; font-weight:800; }

        .gamification-stats{ display:flex; gap:12px; flex-wrap:wrap; }
        .stat-card{
          position:relative;
          background:#fff; border:1px solid var(--border);
          border-radius: 14px; padding:12px 14px; min-width: 150px;
          display:flex; align-items:center; gap:10px; box-shadow: var(--shadow-1);
        }
        .stat-btn{ cursor:pointer; transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease; }
        .stat-btn:hover{ transform: translateY(-1px); box-shadow:0 10px 22px rgba(0,0,0,.08); border-color:#cbd5e1; background:#f8fafc; }
        .stat-icon{
          width:36px; height:36px; border-radius:999px; background:#f1f5ff;
          display:flex; align-items:center; justify-content:center;
        }
        .stat-value{ font-weight:800; color: var(--brand); line-height:1; }
        .stat-label{ color: var(--muted); font-size:.8rem; }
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

        .level-section{
          background:#fff; border:1px solid var(--border);
          border-radius: var(--radius); padding:18px; margin: 16px 0 22px;
          box-shadow: var(--shadow-1);
        }
        .level-header{ display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom: 12px; }
        .level-title{ display:flex; align-items:flex-start; gap:12px; }
        .level-icon{
          width:40px; height:40px; border-radius:12px; display:flex; align-items:center; justify-content:center;
          border:1px solid var(--border);
        }
        .progress-text{ color: var(--muted); font-size:.85rem; min-width: 40px; text-align:right; }

        .lp-wrap{ display:flex; align-items:center; gap:10px; flex:1; }
        .lp-track{ flex:1; background:#f2f4f7; border-radius:999px; overflow:hidden; box-shadow: inset 0 1px 2px rgba(0,0,0,.04); }
        .lp-fill{ height:100%; border-radius:999px; transition: width .35s ease; }

        .modules-list{ display:grid; gap:14px; }
        .module-section{ border:1px solid var(--border); border-radius: 14px; padding:14px 14px 10px; box-shadow: var(--shadow-1); }
        .module-header{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:2px; margin-top:-1rem; }
        .module-title{ display:flex; align-items:center; gap:10px; min-width: 200px; }
        .module-toolbar{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; justify-content:flex-end; flex: 1 1 auto; min-width: 320px; }
        .module-progress{ display:flex; align-items:center; gap:8px; min-width: 220px; max-width: 420px; flex: 1 1 280px; }
        .type-dot{ width:10px; height:10px; border-radius:999px; display:inline-block; }
        .count-badge{ margin-left:6px; font-size:.75rem; color:#1f2937; background:#fff; border:1px solid var(--border); border-radius:999px; padding:3px 8px; font-weight:700; }
        .chip{ border:1px solid var(--border); background:#fff; color:#374151; padding:6px 10px; border-radius:999px; font-size:.85rem; transition: all .2s ease; }
        .chip:hover{ transform: translateY(-1px); box-shadow: var(--shadow-1); }

        .components-grid{ display:grid; gap: 18px; padding: 12px 4px 14px; grid-template-columns: repeat(auto-fit, minmax(156px, 1fr)); }
        .circular-component{ appearance:none; background:transparent; border:0; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:10px; padding:10px; border-radius: 14px; transition: transform .2s, box-shadow .2s, background .2s; }
        .circular-component:hover:not(.is-locked){ transform: translateY(-4px); background: #fff; box-shadow: var(--shadow-2); }
        .circular-component.is-locked{ cursor:not-allowed; opacity:.75; }
        .component-circle{ position:relative; width:156px; height:156px; }
        .inner-disk{ position:absolute; left:50%; top:50%; transform: translate(-50%,-50%); width:104px; height:104px; border-radius:999px; background:#fff; border:1px solid var(--border); box-shadow: inset 0 1px 0 rgba(0,0,0,.02), 0 2px 8px rgba(0,0,0,.05); }
        .component-icon{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; z-index:2; font-size: 1.25rem; }
        .center-percent{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; z-index:3; font-weight:800; font-size:1rem; }
        .lock-overlay{ position:absolute; right:10px; bottom:10px; z-index:3; width:26px; height:26px; border-radius:999px; background:#111827; color:#fff; display:flex; align-items:center; justify-content:center; box-shadow: 0 4px 12px rgba(0,0,0,.25); }

        .component-info{ text-align:center; max-width: 200px; }
        .component-name{ margin:6px 0 4px; color:#111827; font-weight:700; font-size:.96rem; line-height:1.25; }
        .tags-row{ display:flex; gap:6px; justify-content:center; flex-wrap:wrap; }
        .pill{ border:1px solid var(--border); background:#fff; color:#4b5563; font-size:.75rem; padding:4px 8px; border-radius:999px; font-weight:600; }
        .pill.win{ border-color:#b7e4c7; background:#ecfdf5; color:#047857; }
        .pill.lock{ border-color:#fde68a; background:#fffbeb; color:#92400e; }

        .empty-state{ text-align:center; background:#fff; border:1px dashed var(--border); border-radius: 14px; padding: 28px; color: var(--muted); }
        .empty-icon{ width:48px; height:48px; color:#9ca3af; margin-bottom: 8px; }
        .error-container{ padding: 40px 12px; text-align:center; color:#b91c1c; }

        .loading-wrap{ max-width: 1100px; margin: 14px auto; padding: 14px; display:grid; gap:12px; }
        .skeleton{ background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%); background-size: 400% 100%; animation: shimmer 1.4s infinite; border-radius: 14px; }
        .skeleton.hero{ height: 120px; }
        .skeleton.row{ height: 28px; }
        .skeleton.card{ height: 180px; }
        @keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }

        .muted{ color: var(--muted); }
        .mtop{ margin-top: 6px; }

        @media (max-width: 860px){
          .hero{ grid-template-columns: 1fr; }
          .hero-right{ justify-content:flex-start; }
        }
      `}</style>
    </div>
  );
};

export default CursoDetalle;
