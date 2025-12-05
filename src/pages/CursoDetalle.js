"use client"

import React, { useEffect, useMemo, useState } from "react"
import { useParams, useNavigate, useOutletContext, useLocation } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import LoadingSpinner from "../components/LoadingSpinner"
import ProgressRing from "../components/ui/ProgressRing";
import {
  BookOpen, Layers, Package, CheckSquare, Play, Lock, ChevronDown, ChevronUp, Filter, Info, FolderOpen,
  CalendarDays, Clock, ShieldCheck, Trophy, Eye, EyeOff, ShoppingBag
} from "lucide-react"

import StreakModal from "../components/gamification/StreakModal"
import GamificationStats from "../components/gamification/GamificationStats";

/* ===== Utils ===== */
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v)
  return Number.isFinite(n) ? n : d
}


/* ===== Presentacionales estables (fuera de CursoDetalle) ===== */
const LinearProgress = ({ value, color, height = 10, label }) => (
  <div className="lp-wrap">
    <div className="lp-track" style={{ height }}>
      <div className="lp-fill" style={{ width: `${value}%`, background: color }} />
    </div>
    {label ? <span className="lp-label">{label}</span> : null}
  </div>
);

function CircularComponent({
  component,
  showDetails = false,
  calculateRealProgress,
  isCompletedItem,
  isUnlockedItem,
  handleComponentClick,
  /* 👇 nuevos */
  innerRef,
  domId,
}) {
  const progress = toNumber(calculateRealProgress(component), 0);
  const completed = isCompletedItem(component);
  const unlocked = isUnlockedItem(component);
  const showBeacon = unlocked && !completed && progress < 100;

  return (
    <button
      id={domId}
      ref={innerRef}
      key={component.id}
      className={`circular-component ${completed ? "is-completed" : ""} ${!unlocked ? "is-locked" : ""}`}
      onClick={() => unlocked && handleComponentClick(component)}
      disabled={!unlocked}
      title={unlocked ? "Abrir componente" : "Bloqueado"}
      aria-label={`${component.nombre} ${progress}%`}
    >
      <div className="component-circle">
        {showBeacon && (
          <span className="guide-beacon" aria-hidden="true">
            <span className="beacon-ping" />
            <span className="beacon-dot" />
          </span>
        )}
        <ProgressRing size={140} stroke={12} value={progress} glow animate={false} />
        {!unlocked && (
          <div className="lock-overlay" aria-hidden="true">
            <Lock className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="component-info">
        <h4 className="component-name" title={component.nombre}>{component.nombre}</h4>
        {showDetails && (
          <div className="tags-row">
            <span className="pill muted">{component.tipo}</span>
            {completed ? <span className="pill win">Completado</span> : null}
            {!unlocked ? <span className="pill lock">Bloqueado</span> : null}
          </div>
        )}
      </div>
    </button>
  );
}

const ModuleSection = React.memo(function ModuleSection({
  mod,
  codigoCurso,
  calculateRealProgress,
  filterComponents,
  typeStyle,
  navigate,
  showDetails = false,
  calculateRealProgressFn,   // alias opcional si lo prefieres
  isCompletedItem,
  isUnlockedItem,
  handleComponentClick,
  /* 👇 nuevo */
  registerRef,
}) {
  const progress = toNumber(calculateRealProgress(mod), 0);
  const t = typeStyle[mod.tipo] || {};
  const compsAll = (mod.children || []).filter((c) => c.tipo === "componente");
  const comps = filterComponents(compsAll);

  return (
    <section className="module-section" style={{ background: t.bg }}>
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
        </div>
      </header>

      {mod.descripcion && showDetails ? <p className="muted mtop">{mod.descripcion}</p> : null}

      <div className="components-grid">
        {comps.length ? (
          comps.map((c) => (
            <CircularComponent
              key={c.id}
              component={c}
              showDetails={showDetails}
              calculateRealProgress={calculateRealProgress}
              isCompletedItem={isCompletedItem}
              isUnlockedItem={isUnlockedItem}
              handleComponentClick={handleComponentClick}
              /* 👇 anclaje y ref p/Continuar */
              domId={`comp-${c.id}`}
              innerRef={(el) => registerRef(c.id, el)}
            />
          ))
        ) : (
          <div className="empty-mini">No hay componentes para este filtro</div>
        )}
      </div>
    </section>
  );
});

function LevelTestGate({ nivel, codigoCurso }) {
  const navigate = useNavigate();
  const { getLevelTestStatus, startLevelTest } = useFuncion();
  const [state, setState] = React.useState({ loading: true, status: "loading" });

  const [showInfo, setShowInfo] = React.useState(false);
  const [dontShowAgain, setDontShowAgain] = React.useState(false);
  const storageKey = `hideLevelTestInfo:${codigoCurso}:${nivel.id}`;

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await getLevelTestStatus(nivel.id);
        if (!alive) return;
        setState({ loading: false, ...data });

        const shouldSilence = (() => {
          try { return localStorage.getItem(storageKey) === "1"; } catch { return false; }
        })();
        if (!shouldSilence && data.status !== "approved" && data.status !== "no_test") {
          setShowInfo(true);
        }
      } catch {
        if (alive) setState({ loading: false, error: true });
      }
    })();
    return () => { alive = false; };
  }, [nivel.id, getLevelTestStatus]); // deps correctos

  const closeInfo = () => {
    if (dontShowAgain) {
      try { localStorage.setItem(storageKey, "1"); } catch { }
    }
    setShowInfo(false);
  };

  const goToTest = async () => {
    try {
      if (state.status === "in_progress") {
        navigate(`/curso/${codigoCurso}/nivel/${nivel.id}/test/${state.presentacionId}`);
      } else {
        const res = await startLevelTest(state.testId);
        navigate(`/curso/${codigoCurso}/nivel/${nivel.id}/test/${res.presentacionId}`);
      }
    } finally {
      closeInfo();
    }
  };

  if (state.loading || state.status === "no_test" || state.error) return null;

  const Attempts = () => (
    <span className="tg-tries">
      {state.restantes} / {state.intentosMax} intentos
    </span>
  );
  const CoinsBadge = () => (
    <span className={`tg-badge ${state.eligibleCoins ? "ok" : ""}`}>
      {state.eligibleCoins ? "Con UTMCoins" : "Sin UTMCoins"}
    </span>
  );

  let actions = null;
  if (state.status === "approved") {
    actions = <span className="tg-approved">Test aprobado ✓</span>;
  } else if (state.status === "in_progress") {
    actions = (
      <>
        <button
          className="tg-btn primary"
          onClick={() => navigate(`/curso/${codigoCurso}/nivel/${nivel.id}/test/${state.presentacionId}`)}
        >
          <Play size={16} /> Continuar intento
        </button>
        <Attempts />
        <CoinsBadge />
      </>
    );
  } else {
    actions = (
      <>
        <button
          className="tg-btn primary"
          onClick={async () => {
            try {
              const res = await startLevelTest(state.testId);
              navigate(`/curso/${codigoCurso}/nivel/${nivel.id}/test/${res.presentacionId}`);
            } catch { }
          }}
        >
          <Play size={16} /> Rendir Test
        </button>
        <Attempts />
        <CoinsBadge />
      </>
    );
  }

  return (
    <>
      <div className="test-gate" role="region" aria-label={`Test del nivel ${nivel.nombre}`}>
        <div className="tg-left">
          <div className="tg-ico"><Play size={18} aria-hidden="true" /></div>
          <div className="tg-txt">
            <strong>Test del nivel</strong>
            <span className="muted">Aprueba para desbloquear el siguiente nivel.</span>
          </div>
        </div>
        <div className="tg-right">{actions}</div>
      </div>

      {showInfo && (
        <div className="ltm-backdrop" role="dialog" aria-modal="true" aria-labelledby={`ltm-title-${nivel.id}`}>
          <div className="ltm-card">
            <div className="ltm-head">
              <div className="ltm-ico"><Play size={18} /></div>
              <div>
                <h3 id={`ltm-title-${nivel.id}`}>¡Nivel completado!</h3>
                <p className="ltm-sub">Para avanzar debes <strong>rendir y aprobar</strong> el test del nivel <em>{nivel.nombre}</em>.</p>
              </div>
            </div>

            <ul className="ltm-list">
              <li>Podrás reintentar según los intentos permitidos.</li>
              <li>Si ya iniciaste, continúa tu intento actual.</li>
            </ul>

            <label className="ltm-check">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              No mostrar de nuevo
            </label>

            <div className="ltm-actions">
              <button className="ltm-btn ghost" onClick={closeInfo}>Entendido</button>
              <button className="ltm-btn primary" onClick={goToTest}>
                {state.status === "in_progress" ? "Continuar test" : "Ir al test ahora"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const LevelSection = React.memo(function LevelSection({
  nivel,
  codigoCurso,
  isLevelCompleted,
  calculateRealProgress,
  typeStyle,
  filter,
  setFilter,
  openLevels,
  setOpenLevels,
  navigate,
  filterComponents,
  getIcon,
  isCompletedItem,
  isUnlockedItem,
  handleComponentClick,
  /* 👇 nuevo */
  registerRef,
}) {
  const t = typeStyle[nivel.tipo] || {};
  const progress = toNumber(calculateRealProgress(nivel), 0);
  const isLevelOpen = openLevels[nivel.id] !== false;

  const [levelDetailsOpen, toggleLevelDetails] = useStickyToggle(
    `cd:levelDetails:${codigoCurso}:${nivel.id}`,
    true
  );

  return (
    <section className="level-section">
      <header className="level-header">
        <div className="level-title">
          <div className="level-icon" style={{ background: t.bg, color: t.color }}>
            {getIcon(nivel.tipo)}
          </div>
          <h2 className="level-name" style={{ color: t.color }}>
            {nivel.nombre}
          </h2>
        </div>

        <div className="level-progress-inline">
          <LinearProgress value={progress} color={t.color} height={10} />
          <span className="progress-text">{progress}%</span>
        </div>

        <div className="filters-inline">
          <Filter size={16} className="muted-icon" />
          <button className={`chip ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}>
            Todos
          </button>
          <button
            className={`chip ${filter === "unlocked" ? "active" : ""}`}
            onClick={() => setFilter("unlocked")}
          >
            Desbloqueados
          </button>
          <button
            className={`chip ${filter === "completed" ? "active" : ""}`}
            onClick={() => setFilter("completed")}
          >
            Completados
          </button>

          <button
            className="ghost-btn"
            onClick={() => setOpenLevels((s) => ({ ...s, [nivel.id]: !isLevelOpen }))}
            title={isLevelOpen ? "Contraer nivel" : "Expandir nivel"}
            aria-expanded={isLevelOpen}
          >
            {isLevelOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          <button
            className="mini-link"
            onClick={toggleLevelDetails}
            aria-expanded={levelDetailsOpen}
            title={levelDetailsOpen ? "Ocultar detalles de este nivel" : "Mostrar detalles de este nivel"}
          >
            {levelDetailsOpen ? <EyeOff size={16} /> : <Eye size={16} />} Detalles
          </button>

        </div>
      </header>

      {isLevelCompleted(nivel) && <LevelTestGate nivel={nivel} codigoCurso={codigoCurso} />}

      {nivel.descripcion && levelDetailsOpen ? <p className="muted level-desc">{nivel.descripcion}</p> : null}

      <div className={`modules-list ${!isLevelOpen ? "collapsed" : ""}`}>
        {nivel.children
          ?.filter((m) => m.tipo === "modulo")
          .map((m) => (
            <ModuleSection
              key={m.id}
              mod={m}
              codigoCurso={codigoCurso}
              calculateRealProgress={calculateRealProgress}
              filterComponents={filterComponents}
              typeStyle={typeStyle}
              navigate={navigate}
              showDetails={levelDetailsOpen}
              isCompletedItem={isCompletedItem}
              isUnlockedItem={isUnlockedItem}
              handleComponentClick={handleComponentClick}
              /* 👇 pasa el registrador de refs */
              registerRef={registerRef}
            />
          ))}
      </div>
    </section>
  );
});


/* ===== Persistencia en localStorage ===== */
const useStickyToggle = (key, defaultOpen = true) => {
  const [open, setOpen] = React.useState(defaultOpen);

  // Leer una sola vez
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === "0" || raw === "1") setOpen(raw === "1");
    } catch { }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const toggle = React.useCallback(() => {
    setOpen(prev => {
      const next = !prev;
      try { localStorage.setItem(key, next ? "1" : "0"); } catch { }
      return next;
    });
  }, [key]);

  return [open, toggle];
};

/* ===== Anim ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

const AnimatedNumber = ({ value = 0, duration = 700 }) => {
  const [display, setDisplay] = React.useState(0)
  const prev = React.useRef(0)
  React.useEffect(() => {
    const start = prev.current
    const end = Number(value) || 0
    const t0 = performance.now()
    let raf
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      setDisplay(Math.round(start + (end - start) * easeOutCubic(p)))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    if (raf) cancelAnimationFrame(raf)
    raf = requestAnimationFrame(step)
    prev.current = end
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{display}</>
}

const CursoDetalle = () => {
  const { codigoCurso } = useParams()
  const [heroOpen, toggleHeroOpen] = useStickyToggle(`cd:heroOpen:${codigoCurso}`, true);
  const navigate = useNavigate()
  const location = useLocation()
  const prevFlagsRef = React.useRef(null)
  const { setFooterVisible } = useOutletContext() || {}

  const {
    fetchCourses,
    getCourseStructureStudent,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    initializeStudentData,
    getCourseProgress,
    getStudentStreak,

    /* 🧪 Test de nivel */
    getLevelTestStatus,
    startLevelTest,
  } = useFuncion()

  const [curso, setCurso] = useState(null)
  const [estructura, setEstructura] = useState([])
  const [loading, setLoading] = useState(true)
  const [firstComponentId, setFirstComponentId] = useState(null)

  const [openLevels, setOpenLevels] = useState({})
  const [filter, setFilter] = useState("all")
  const [openStreak, setOpenStreak] = useState(false)

  /* ==== HERO sticky y Continuar ==== */
  const [stuck, setStuck] = useState(false)
  const compRefs = React.useRef(new Map())
  const registerRef = React.useCallback((id, el) => {
    const m = compRefs.current
    if (el) m.set(id, el)
    else m.delete(id)
  }, [])
  const [nextTarget, setNextTarget] = useState(null)
  const [showContinue, setShowContinue] = useState(false)

  useEffect(() => { initializeStudentData?.() }, [codigoCurso, initializeStudentData])

  useEffect(() => {
    if (!curso || progressLoading) return
    const rawMin = curso.porcentaje_minimo_examen ?? curso.porcentaje_minimo_aprobacion ?? 100
    const min = Math.max(0, Math.min(100, Number(rawMin) || 100))
    const progress = Number(getCourseProgress?.(curso.id)) || 0
    const isExamOnly = String(curso?.tipo || "").toLowerCase() === "examen_solo"
    const enrollmentStatus = curso?.estado
    const finalGrade = curso?.nota_final != null ? Number(curso.nota_final) : null
    const eligible =
      isExamOnly || enrollmentStatus === "completado" || (finalGrade != null ? finalGrade >= min : progress >= min)

    const flags = { examEligible: !!eligible, completedCourse: !!eligible, minRequired: min, progress }
    const serialized = JSON.stringify(flags)
    const prevSerialized = JSON.stringify(prevFlagsRef.current)
    if (serialized !== prevSerialized) {
      prevFlagsRef.current = flags
      try { sessionStorage.setItem(`courseFlags:${curso.codigo_curso}`, serialized) } catch { }
    }
  }, [curso, progressLoading, getCourseProgress])

  useEffect(() => { getStudentStreak?.().catch(() => { }) }, [codigoCurso, getStudentStreak])

  useEffect(() => {
    let isMounted = true
    setLoading(true)
      ; (async () => {
        try {
          const courseData = await fetchCourses({ search: codigoCurso })
          if (!isMounted) return
          const found = courseData.courses.find((c) => c.codigo_curso === codigoCurso)
          setCurso(found || null)

          if (found && String(found.tipo) !== "examen_solo") {
            const structureData = await getCourseStructureStudent(found.id)
            if (!isMounted) return
            if (structureData.structure.length > 0) {
              const niv = structureData.structure[0]
              const mod = niv.children?.[0]
              const comp = mod?.children?.[0]
              if (comp) setFirstComponentId(comp.id)
            }
            setEstructura(structureData.structure)
          } else {
            setEstructura([])
          }
        } catch (e) {
          console.error("Error cargando curso:", e)
        } finally {
          if (isMounted) setLoading(false)
        }
      })()
    return () => { isMounted = false }
  }, [codigoCurso, fetchCourses, getCourseStructureStudent])

  useEffect(() => { if (setFooterVisible && (loading || progressLoading)) setFooterVisible(false) }, [loading, progressLoading, setFooterVisible])

  useEffect(() => {
    if (!setFooterVisible || loading || progressLoading) return
    const container = document.querySelector(".course-detail") || document.body
    const assess = () => { setFooterVisible(document.documentElement.scrollHeight > window.innerHeight + 1) }
    const raf = requestAnimationFrame(() => setTimeout(assess, 0))
    assess()
    window.addEventListener("resize", assess)
    let ro, mo
    if ("ResizeObserver" in window) { ro = new ResizeObserver(assess); ro.observe(container) }
    const imgs = Array.from(document.images)
    const onImgLoad = () => assess()
    imgs.forEach((img) => { if (!img.complete) img.addEventListener("load", onImgLoad) })
    if ("MutationObserver" in window) { mo = new MutationObserver(assess); mo.observe(container, { childList: true, subtree: true }) }
    return () => {
      cancelAnimationFrame(raf); window.removeEventListener("resize", assess)
      if (ro) ro.disconnect(); if (mo) mo.disconnect()
      imgs.forEach((img) => img.removeEventListener("load", onImgLoad))
    }
  }, [loading, progressLoading, estructura, curso, filter, setFooterVisible])

  useEffect(() => () => { setFooterVisible?.(true) }, [setFooterVisible])

  /* ===== Helpers ===== */
  const calculateRealProgress = React.useCallback(
    (item) => (curso ? toNumber(getElementProgress(curso.id, item.id), 0) : 0),
    [curso, getElementProgress]
  );

  const isCompletedItem = React.useCallback(
    (item) => (curso ? isElementCompleted(curso.id, item.id) : false),
    [curso, isElementCompleted]
  );

  const isUnlockedItem = React.useCallback(
    (item) => {
      if (!curso) return false;
      if (item.tipo === "componente" && item.id === firstComponentId) return true;
      return isElementUnlocked(curso.id, item.id);
    },
    [curso, firstComponentId, isElementUnlocked]
  );
  const isLevelCompleted = (nivel) =>
    curso ? isElementCompleted(curso.id, nivel.id) || calculateRealProgress(nivel) >= 100 : false

  const getIcon = (type) =>
    ({
      nivel: <BookOpen className="w-4 h-4" />,
      modulo: <Layers className="w-4 h-4" />,
      componente: <Package className="w-4 h-4" />,
      tarea: <CheckSquare className="w-4 h-4" />,
      actividad: <Play className="w-4 h-4" />,
    })[type] || <BookOpen className="w-4 h-4" />

  const typeStyle = useMemo(
    () => ({
      nivel: { color: "#1e6f4a", bg: "linear-gradient(135deg,#e8f5f1,#f5fffb)" },
      modulo: { color: "#0f5fb8", bg: "linear-gradient(135deg,#e8f1fb,#f5f9ff)" },
      componente: { color: "#6b1fa2", bg: "linear-gradient(135deg,#f4e9fb,#fcf7ff)" },
      tarea: { color: "#d96b00", bg: "linear-gradient(135deg,#fff1e6,#fff8f2)" },
      actividad: { color: "#b31919", bg: "linear-gradient(135deg,#fdeaea,#fff7f7)" },
    }),
    [],
  )

  const handleComponentClick = React.useCallback(
    (component) => {
      if (!curso) return;
      if (isUnlockedItem(component)) navigate(`/curso/${codigoCurso}/tarea/${component.id}`);
    },
    [curso, isUnlockedItem, navigate, codigoCurso]
  );

  const courseProgress = curso ? getCourseProgress(curso.id) : 0
  const [ringValue, setRingValue] = useState(0)
  useEffect(() => {
    const t0 = performance.now()
    const start = ringValue
    const end = toNumber(courseProgress, 0)
    let raf
    const step = (now) => {
      const p = Math.min(1, (now - t0) / 800)
      setRingValue(Math.round(start + (end - start) * easeOutCubic(p)))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    if (raf) cancelAnimationFrame(raf)
    raf = requestAnimationFrame(step)
    return () => { if (raf) cancelAnimationFrame(raf) }
  }, [courseProgress]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ====== Lógica “Continuar” ====== */
  const computeNextTarget = React.useCallback(() => {
    // primer componente desbloqueado e incompleto, en orden de árbol
    for (const niv of estructura || []) {
      for (const mod of (niv.children || [])) {
        if (mod.tipo !== "modulo") continue;
        for (const c of (mod.children || [])) {
          if (c.tipo !== "componente") continue;
          if (isUnlockedItem(c) && !isCompletedItem(c)) return c;
        }
      }
    }
    return null;
  }, [estructura, isUnlockedItem, isCompletedItem])

  useEffect(() => {
    setNextTarget(computeNextTarget());
  }, [estructura, filter, curso, computeNextTarget])

  const updateContinueVisibility = React.useCallback(() => {
    const c = nextTarget;
    if (!c) { setShowContinue(false); return; }
    const el = compRefs.current.get(c.id);
    if (!el) { setShowContinue(true); return; } // si aún no está montado, mostramos CTA
    const r = el.getBoundingClientRect();
    // Mostrar sólo si está por DEBAJO de la vista actual (fuera de pantalla)
    setShowContinue(r.top > (window.innerHeight + 40));
  }, [nextTarget])

  useEffect(() => { updateContinueVisibility(); }, [nextTarget, updateContinueVisibility])

  useEffect(() => {
    const onScroll = () => updateContinueVisibility();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [updateContinueVisibility])

  const scrollToNextTarget = React.useCallback(() => {
    const c = nextTarget;
    if (!c) return;
    const el = compRefs.current.get(c.id);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("scroll-highlight");
      setTimeout(() => el.classList.remove("scroll-highlight"), 1600);
    } else {
      // Fallback: abrir el componente si por alguna razón no está en el DOM
      handleComponentClick(c);
    }
  }, [nextTarget, handleComponentClick])

  /* ====== HERO sticky sentinel ====== */
  useEffect(() => {
    const sentinelId = `hero-sentinel-${codigoCurso}`;
    const sentinel = document.getElementById(sentinelId);
    if (!sentinel) return;
    const obs = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { threshold: 1 });
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [codigoCurso])

  if (loading || progressLoading) return <LoadingSpinner message="Cargando…" />
  if (!curso) return <div className="error-container"><p>Curso no encontrado</p></div>


  const filterComponents = (items = []) => {
    switch (filter) {
      case "completed": return items.filter(isCompletedItem)
      case "unlocked": return items.filter(isUnlockedItem)
      default: return items
    }
  }


  /* ====== Vista examen_solo ====== */
  if (String(curso?.tipo) === "examen_solo") {
    const minReq = Math.max(0, Math.min(100, Number(curso?.porcentaje_minimo_examen ?? curso?.porcentaje_minimo_aprobacion ?? 0)));
    const estado = String(curso?.estado ?? "inscrito");
    const notaFinal = (curso?.nota_final != null && !Number.isNaN(Number(curso?.nota_final))) ? Number(curso?.nota_final) : null;
    const intentosMax = (curso?.examen_intentos_max ?? curso?.intentos_max) ?? null;
    const tiempoMin = (curso?.examen_tiempo_minutos ?? curso?.tiempo_limite_minutos) ?? null;

    return (
      <>
        <style>{`
        .exSolo-wrap{ padding: clamp(16px, 2vw, 28px); max-width: 980px; margin: 0 auto; }

        .exSolo-hero{
          position: relative;
          overflow: hidden;
          border-radius: 20px;
          border: 1px solid #e5e7eb;
          background:
            radial-gradient(1200px 300px at 10% -10%, rgba(59,130,246,.12), transparent 60%),
            radial-gradient(900px 260px at 90% 10%, rgba(99,102,241,.12), transparent 60%),
            linear-gradient(135deg, #f7fbff 0%, #ffffff 100%);
          box-shadow: 0 10px 30px rgba(0,0,0,.06);
          padding: clamp(20px, 3vw, 36px);
        }
        .exSolo-head{
          display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: start;
        }
        .exSolo-title{
          display:flex; align-items:center; gap:12px;
        }
        .exSolo-title h1{
          margin:0; font-size: clamp(20px, 3.2vw, 28px); color:#0f172a; letter-spacing:.2px;
        }
        .exSolo-badge{
          display:inline-flex; align-items:center; gap:8px;
          background:#fff; border:1px dashed #c7d2fe; color:#4338ca;
          padding:6px 10px; border-radius:999px; font-weight:700; font-size:.85rem;
        }

        .exSolo-sub{ color:#475569; margin:8px 0 0; line-height:1.6; max-width: 760px; }

        .exSolo-grid{
          display:grid; gap:14px; margin-top:16px;
          grid-template-columns: repeat(12, 1fr);
        }
        .exSolo-col-left{ grid-column: span 8; min-width: 0; }
        .exSolo-col-right{ grid-column: span 4; min-width: 0; }

        @media (max-width: 960px){
          .exSolo-head{ grid-template-columns: 1fr; }
          .exSolo-grid{ grid-template-columns: 1fr; }
          .exSolo-col-left, .exSolo-col-right{ grid-column: auto; }
        }

        /* Cards */
        .exSolo-card{
          background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:14px;
          box-shadow: 0 6px 18px rgba(0,0,0,.05);
        }
        .exSolo-cardHeader{
          display:flex; align-items:center; gap:10px; margin-bottom:10px;
        }
        .exSolo-iconBox{
          width:36px; height:36px; border-radius:10px;
          display:flex; align-items:center; justify-content:center;
          border:1px solid #dbeafe; background:#eff6ff; color:#1d4ed8;
        }
        .exSolo-cardTitle{ margin:0; font-size: .95rem; color:#0f172a; }
        .exSolo-meta{
          display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:10px;
        }
        @media (max-width: 420px){ .exSolo-meta{ grid-template-columns: 1fr; } }

        .exSolo-item{
          display:flex; align-items:center; gap:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px;
        }
        .exSolo-item strong{ color:#0f172a; font-size:.95rem; }
        .exSolo-item span{ color:#475569; font-size:.9rem; }

        /* Steps / Hints */
        .exSolo-steps{
          list-style:none; margin: 4px 0 0; padding:0; display:grid; gap:8px;
        }
        .exSolo-step{
          display:flex; gap:10px; align-items:flex-start; background:#f9fafb; border:1px solid #e5e7eb;
          border-radius:12px; padding:10px;
        }
        .exSolo-step p{ margin:0; color:#475569; line-height:1.5; }

        /* CTA Row */
        .exSolo-ctaRow{
          display:flex; flex-wrap: wrap; align-items:center; gap:10px; margin-top:14px;
        }
        .exSolo-btn{
          padding: 12px 22px; border:none; border-radius:12px; font-weight:800; font-size:15px; cursor:pointer; transition: all .18s ease;
          display:inline-flex; align-items:center; gap:8px;
        }
        .exSolo-btn--primary{
          background: linear-gradient(135deg,#2563eb,#1d4ed8); color:#fff; border:1px solid #1d4ed8;
          box-shadow: 0 12px 28px rgba(37,99,235,.22), inset 0 1px 0 rgba(255,255,255,.35);
        }
        .exSolo-btn--primary:hover{ transform: translateY(-1px); filter: brightness(1.05); }
        .exSolo-btn--ghost{
          background:#fff; color:#0f172a; border:1px solid #e5e7eb;
        }
        .exSolo-btn--ghost:hover{ background:#f9fafb; transform: translateY(-1px); }

        /* Hint inferior */
        .exSolo-hint{
          display:flex; align-items:center; gap:8px; color:#64748b; font-size:.9rem; margin-top:10px;
        }
      `}</style>

        <div className="exSolo-wrap" aria-live="polite" role="region" aria-label="Curso solo examen">
          <section className="exSolo-hero" aria-labelledby="exSolo-title">
            <div className="exSolo-head">
              <div>
                <div className="exSolo-title">
                  <span className="exSolo-badge"><Trophy size={16} /> Examen final</span>
                  <h1 id="exSolo-title">{curso?.nombre ?? "Curso"}</h1>
                </div>
                <p className="exSolo-sub">
                  Este curso es <strong>solo de evaluación</strong>. Desde aquí podrás <strong>agendar</strong> o <strong>rendir</strong> tu examen,
                  revisar requisitos y ver tus intentos disponibles.
                </p>
              </div>

              <div className="exSolo-ctaRow" style={{ justifyContent: "flex-end" }}>
                <button
                  className="exSolo-btn exSolo-btn--primary"
                  onClick={() => navigate(`/curso/${codigoCurso}/examen`)}
                  aria-label="Ir a rendir el examen"
                >
                  <Play size={16} /> Ir a Examen
                </button>
              </div>
            </div>

            <div className="exSolo-grid" role="group" aria-label="Resumen del examen">
              {/* Columna izquierda: Requisitos y pasos */}
              <div className="exSolo-col-left">
                <div className="exSolo-card" aria-labelledby="exSolo-req-title">
                  <div className="exSolo-cardHeader">
                    <div className="exSolo-iconBox" aria-hidden="true"><ShieldCheck size={18} /></div>
                    <h3 id="exSolo-req-title" className="exSolo-cardTitle">Requisitos y recomendaciones</h3>
                  </div>

                  <ul className="exSolo-steps">
                    <li className="exSolo-step">
                      <div className="exSolo-iconBox" aria-hidden="true"><Info size={16} /></div>
                      <p>Verifica tu conexión a internet y usa un navegador actualizado.</p>
                    </li>
                    <li className="exSolo-step">
                      <div className="exSolo-iconBox" aria-hidden="true"><Clock size={16} /></div>
                      <p>El tiempo corre <strong>a partir de iniciar</strong> el examen (si aplica límite).</p>
                    </li>
                    <li className="exSolo-step">
                      <div className="exSolo-iconBox" aria-hidden="true"><CalendarDays size={16} /></div>
                      <p>Si necesitas reagendar, hazlo antes del inicio de tu franja horaria (según políticas).</p>
                    </li>
                  </ul>

                  <div className="exSolo-ctaRow">
                    <button
                      className="exSolo-btn exSolo-btn--ghost"
                      onClick={() => navigate(`/curso/${codigoCurso}/examen`)}
                      aria-label="Abrir pantalla de examen"
                    >
                      <Info size={16} /> Ver detalles del examen
                    </button>
                  </div>

                  <div className="exSolo-hint" role="note">
                    <Info size={16} aria-hidden="true" />
                    <span>En la pantalla del examen podrás <strong>agendar</strong> o <strong>rendir</strong> según corresponda.</span>
                  </div>
                </div>
              </div>

              {/* Columna derecha: Métricas rápidas */}
              <div className="exSolo-col-right">
                <div className="exSolo-card" aria-labelledby="exSolo-metrics-title">
                  <div className="exSolo-cardHeader">
                    <div className="exSolo-iconBox" aria-hidden="true"><Trophy size={18} /></div>
                    <h3 id="exSolo-metrics-title" className="exSolo-cardTitle">Métricas del examen</h3>
                  </div>

                  <div className="exSolo-meta">
                    <div className="exSolo-item" role="group" aria-label="Aprobación mínima">
                      <div className="exSolo-iconBox" aria-hidden="true"><ShieldCheck size={16} /></div>
                      <div>
                        <strong>{minReq ? `${minReq}%` : "—"}</strong><br />
                        <span>Aprobación mínima</span>
                      </div>
                    </div>

                    <div className="exSolo-item" role="group" aria-label="Estado de inscripción">
                      <div className="exSolo-iconBox" aria-hidden="true"><Info size={16} /></div>
                      <div>
                        <strong style={{ textTransform: "capitalize" }}>{estado}</strong><br />
                        <span>Estado</span>
                      </div>
                    </div>

                    <div className="exSolo-item" role="group" aria-label="Intentos máximos">
                      <div className="exSolo-iconBox" aria-hidden="true"><Play size={16} /></div>
                      <div>
                        <strong>{intentosMax ?? "—"}</strong><br />
                        <span>Intentos máx.</span>
                      </div>
                    </div>

                    <div className="exSolo-item" role="group" aria-label="Tiempo límite">
                      <div className="exSolo-iconBox" aria-hidden="true"><Clock size={16} /></div>
                      <div>
                        <strong>{tiempoMin ? `${tiempoMin} min` : "—"}</strong><br />
                        <span>Tiempo límite</span>
                      </div>
                    </div>

                    <div className="exSolo-item" role="group" aria-label="Nota final">
                      <div className="exSolo-iconBox" aria-hidden="true"><Trophy size={16} /></div>
                      <div>
                        <strong>{notaFinal != null ? `${notaFinal}` : "—"}</strong><br />
                        <span>Nota final</span>
                      </div>
                    </div>

                    <div className="exSolo-item" role="group" aria-label="Código del curso">
                      <div className="exSolo-iconBox" aria-hidden="true"><Info size={16} /></div>
                      <div>
                        <strong>{curso?.codigo_curso ?? "—"}</strong><br />
                        <span>Código del curso</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div> {/* /exSolo-grid */}
          </section>
        </div>
      </>
    )
  }


  /* ====== Vista normal ====== */
  return (
    <>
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
        .course-detail{ padding: clamp(16px, 2vw, 28px); max-width: 96%; margin: 0 auto; color: var(--text); }

      /* ==== HERO Sticky Wrapper ==== */
.hero-sentinel{ position: relative; width:100%; height:1px; }
.hero-stick{
  position: sticky;
  top: calc(env(safe-area-inset-top, 0px));
  z-index: 30;
  backdrop-filter: blur(6px) saturate(1.05);
  -webkit-backdrop-filter: blur(6px);
  padding-top: 8px;
}

/* Contenedor visual del hero */
.hero{
  display:grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto auto;
  grid-template-areas:
    "title stats"
    "extra stats";
  align-items:center;
  gap:16px;
  background: linear-gradient(135deg,#eef5ff,#f7fbff 60%,#ffffff);
  border:1px solid var(--border);
  padding: 14px 16px;
  border-radius: 16px;
  box-shadow: var(--shadow-1);
  transition: padding .18s ease, border-color .18s ease, box-shadow .18s ease;
}

/* Estado compacto al “pegarse” arriba: menor altura, oculta extra y reduce anillos */
.hero-stick.is-stuck .hero{
  padding: 8px 12px;
  box-shadow: 0 10px 20px rgba(15,95,184,.06), inset 0 1px 0 rgba(255,255,255,.6);
  border-color: #d8e6ff;
}
.hero-title-area{ grid-area: title; align-self:center; }
.hero-extra-area{ grid-area: extra; }
.hero-right{ grid-area: stats; align-self:center; justify-self:end; display:flex; align-items:center; gap:12px; flex-wrap:wrap; }

.hero-left h1{ margin:0; color: var(--brand); font-size: clamp(20px, 3vw, 28px); letter-spacing:.2px; }
.title-inline{ display:inline-flex; align-items:center; gap:8px; margin-left:8px; flex-wrap:wrap; }

.hero-desc{ color: var(--muted); max-width: 720px; line-height: 1.6; }
.code-pill{
  display:inline-flex; align-items:center; gap:8px;
  background:#fff; border:1px dashed #c7d2fe; color:#4338ca;
  padding:6px 10px; border-radius: 999px; font-weight:700; font-size:.82rem;
}

/* Ocultar detalles cuando está “stuck” para no tapar contenido */
.hero-stick.is-stuck .hero .hero-extra-area{ display:none; }

/* Anillo y stats responsivos y con “shrink” al pegarse */
.course-ring{ width:140px; height:140px; transition: transform .18s ease; }
.hero-stick.is-stuck .course-ring{ transform: scale(.86); }
@media (max-width: 480px){
  .course-ring{ width:116px; height:116px; }
  .hero-stick.is-stuck .course-ring{ transform: scale(.9); }
}

/* Toggle discreto */
.mini-link{
  appearance:none; background:#fff; border:1px solid #c7d2fe; color:#1d4ed8; font-weight:800; font-size:.85rem;
  display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:999px; cursor:pointer;
  box-shadow:0 8px 18px rgba(59,130,246,.12); transition: transform .18s, background .18s, box-shadow .18s, border-color .18s;
}
.mini-link:hover{ transform:translateY(-1px); background:#eff6ff; border-color:#93c5fd; box-shadow:0 12px 24px rgba(59,130,246,.18); }
.mini-link:focus{ outline:2px solid #c7d2fe; outline-offset:2px; }
.mini-link svg{ width:16px; height:16px; }
.pulse-eye{ animation: pulseGlow 1.6s ease-in-out infinite; }
@keyframes pulseGlow{ 0%,100%{ box-shadow:0 8px 18px rgba(59,130,246,.12);} 50%{ box-shadow:0 10px 26px rgba(59,130,246,.22);} }

/* ===== Floating Action Button “Continuar” (abajo-derecha) ===== */
.continue-fab{
  position: fixed;
  right: calc(16px + env(safe-area-inset-right, 0px));
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 50;
  display:inline-flex; align-items:center; gap:10px;
  padding: 12px 16px;
  border-radius: 14px;
  border:1px solid #1d4ed8;
  background: linear-gradient(135deg,#2563eb,#1d4ed8);
  color:#fff; font-weight:800; font-size:14px;
  box-shadow: 0 18px 36px rgba(37,99,235,.28), inset 0 1px 0 rgba(255,255,255,.35);
  cursor:pointer;
  transition: transform .12s ease, filter .12s ease, box-shadow .12s ease;
}
.continue-fab:hover{ transform: translateY(-1px); filter: brightness(1.05); }
.continue-fab:active{ transform: translateY(0); }
@media (max-width: 480px){
  .continue-fab{ padding: 12px 14px; font-size: 15px; border-radius: 12px; }
}

/* Resaltado al hacer “Continuar” */
.scroll-highlight{
  outline: 3px solid #22c55e;
  border-radius: 16px;
  animation: sh 1.2s ease-out 1;
}
@keyframes sh{
  0%{ outline-color: rgba(34,197,94,0); }
  20%{ outline-color: rgba(34,197,94,.9); }
  100%{ outline-color: rgba(34,197,94,0); }
}

        .course-ring{ position:relative; width:140px; height:140px; }
        .cr-title{ font-size:.8rem; color: var(--muted); }

        .stat-card{ position:relative; background:#fff; border:1px solid var(--border); border-radius: 14px; padding:12px 14px; min-width: 150px; display:flex; align-items:center; gap:10px; box-shadow: var(--shadow-1); }
        .stat-btn{ cursor:pointer; transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease; }
        .stat-btn:hover{ transform: translateY(-1px); box-shadow:0 10px 22px rgba(0,0,0,.08); border-color:#cbd5e1; background:#f8fafc; }
        .stat-icon{ width:36px; height:36px; border-radius:999px; background:#f1f5ff; display:flex; align-items:center; justify-content:center; }
        .stat-value{ font-weight:800; color: var(--brand); line-height:1; }
        .stat-label{ color: var(--muted); font-size:.8rem; }

        .level-section{ background:#fff; border:1px solid var(--border); border-radius: var(--radius); padding:18px; margin: 16px 0 22px; box-shadow: var(--shadow-1); }
        .level-header{ display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom: 12px; flex-wrap: wrap; }
        .level-title{ display:flex; align-items:flex-start; gap:12px; }
        .level-icon{ width:40px; height:40px; border-radius:12px; display:flex; align-items:center; justify-content:center; border:1px solid var(--border); }
        .level-name{ margin: 0; font-size: clamp(18px, 2vw, 22px); }
        .level-progress-inline{ display: flex; align-items: center; gap: 10px; flex: 1; min-width: 200px; }
        .filters-inline{ display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .progress-text{ color: var(--muted); font-size:.85rem; min-width: 40px; text-align:right; }

        .lp-wrap{ display:flex; align-items:center; gap:10px; flex:1; }
        .lp-track{ flex:1; background:#f2f4f7; border-radius:999px; overflow:hidden; box-shadow: inset 0 1px 2px rgba(0,0,0,.04); }
        .lp-fill{ height:100%; border-radius:999px; transition: width .35s ease; }

        .modules-list{ display:grid; gap:14px; }
        .modules-list.collapsed{ display:none; }
        .module-section{ border:1px solid var(--border); border-radius: 14px; padding:14px 14px 10px; box-shadow: var(--shadow-1); }
        .module-header{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:2px; flex-wrap: wrap; }
        .module-title{ display:flex; align-items:center; gap:10px; min-width: 200px; }
        .module-toolbar{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; justify-content:flex-end; flex: 1 1 auto; min-width: 280px; }
        .module-progress{ display:flex; align-items:center; gap:8px; min-width: 220px; max-width: 420px; flex: 1 1 280px; }
        .type-dot{ width:10px; height:10px; border-radius:999px; display:inline-block; }
        .count-badge{ margin-left:6px; font-size:.75rem; color:#1f2937; background:#fff; border:1px solid var(--border); border-radius:999px; padding:3px 8px; font-weight:700; }
        .chip{ border:1px solid var(--border); background:#fff; color:#374151; padding:6px 10px; border-radius:999px; font-size:.85rem; transition: all .2s ease; cursor: pointer; }
        .chip:hover{ transform: translateY(-1px); box-shadow: var(--shadow-1); }
        .chip.active{ background: var(--brand); color: white; border-color: var(--brand); }
        .ghost-btn{ background: transparent; border: 1px solid var(--border); padding: 6px; border-radius: 8px; cursor: pointer; transition: all .2s ease; display: flex; align-items: center; justify-content: center; }
        .ghost-btn:hover{ background: #f9fafb; }
        .muted{ color: var(--muted); font-size: .9rem; }
        .mtop{ margin-top: 8px; }

        .components-grid{ display:grid; gap: 18px; padding: 12px 4px 14px; grid-template-columns: repeat(auto-fit, minmax(156px, 1fr)); }
        .circular-component{ appearance:none; background:transparent; border:0; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:10px; padding:10px; border-radius: 14px; transition: transform .2s, box-shadow .2s, background .2s; }
        .circular-component:hover:not(.is-locked){ transform: translateY(-4px); background: #fff; box-shadow: var(--shadow-2); }
        .circular-component.is-locked{ cursor:not-allowed; opacity:.75; }
        .component-circle{ position:relative; width:156px; height:156px; }
        .lock-overlay{ position:absolute; right:10px; bottom:10px; z-index:3; width:26px; height:26px; border-radius:999px; background:#111827; color:#fff; display:flex; align-items:center; justify-content:center; box-shadow: 0 4px 12px rgba(0,0,0,.25); }

        /* Beacon guía */
        .guide-beacon{ position:absolute; top:8px; left:-2rem; width:20px; height:20px; z-index: 4; pointer-events:none; }
        .beacon-ping{ position:absolute; inset:0; border-radius:9999px; background:#16a34a; opacity:.35; animation: beaconPing 1.6s cubic-bezier(0,0,.2,1) infinite; }
        .beacon-dot{ position:absolute; left:50%; top:50%; width:15px; height:15px; transform:translate(-50%, -50%); border-radius:9999px; background:#22c55e; box-shadow: 0 0 14px rgba(34,197,94,.85), inset 0 0 1px rgba(0,0,0,.2); }
        @keyframes beaconPing{ 0%{ transform: scale(.6); opacity:.60; } 70%{ transform: scale(1.35); opacity:.12; } 100%{ transform: scale(1.6); opacity:0; } }

        .component-info{ text-align:center; max-width: 200px; }
        .component-name{ margin:6px 0 4px; color:#111827; font-weight:700; font-size:.96rem; line-height:1.25; }
        .tags-row{ display:flex; gap:6px; justify-content:center; flex-wrap:wrap; }
        .pill{ border:1px solid var(--border); background:#fff; color:#4b5563; font-size:.75rem; padding:4px 8px; border-radius:999px; font-weight:600; }
        .pill.win{ border-color:#b7e4c7; background:#ecfdf5; color:#047857; }
        .pill.lock{ border-color:#fde68a; background:#fffbeb; color:#92400e; }

        /* Resaltado al hacer "Continuar" */
        .scroll-highlight{
          outline: 3px solid #22c55e;
          border-radius: 16px;
          animation: sh 1.2s ease-out 1;
        }
        @keyframes sh{
          0%{ outline-color: rgba(34,197,94,0); }
          20%{ outline-color: rgba(34,197,94,.9); }
          100%{ outline-color: rgba(34,197,94,0); }
        }

        /* ===== Test Gate ===== */
        .test-gate{
          margin: 12px 0 14px; padding: 12px;
          border-radius: 14px;
          background: linear-gradient(180deg, #ffffff, #fbfdff);
          border: 1px solid #dbeafe;
          box-shadow: 0 8px 24px rgba(2,132,199,.08), inset 0 1px 0 rgba(255,255,255,.6);
          display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap: wrap;
        }
        .tg-left{ display:flex; align-items:center; gap:10px; min-width: 220px; }
        .tg-ico{ width:32px; height:32px; border-radius:10px; background:#e0f2fe; color:#075985; display:flex; align-items:center; justify-content:center; border:1px solid #bae6fd; }
        .tg-txt{ display:flex; flex-direction:column; line-height:1.2; }
        .tg-right{ display:flex; align-items:center; gap:10px; flex-wrap: wrap; }
        .tg-btn{
          border:1px solid #1d4ed8;
          background: linear-gradient(135deg,#2563eb,#1d4ed8); color:#fff;
          padding:8px 12px; border-radius:10px; font-weight:800; letter-spacing:.2px; display:inline-flex; gap:8px; align-items:center;
          box-shadow: 0 10px 22px rgba(37,99,235,.22), inset 0 1px 0 rgba(255,255,255,.35);
          transition: transform .12s ease, box-shadow .2s ease, filter .2s ease;
        }
        .tg-btn:hover{ transform: translateY(-1px); filter: brightness(1.05); }
        .tg-tries{ color:#334155; background:#eef2ff; border:1px dashed #c7d2fe; padding:6px 10px; border-radius:999px; font-weight:700; }
        .tg-badge{ color:#92400e; background:#fffbeb; border:1px solid #fde68a; padding:6px 10px; border-radius:999px; font-weight:700; }
        .tg-badge.ok{ color:#065f46; background:#ecfdf5; border-color:#a7f3d0; }
        .tg-approved{ font-weight:900; color:#065f46; background:#ecfdf5; border:1px solid #a7f3d0; padding:6px 10px; border-radius:999px; }

        /* ===== Modal Test Info ===== */
        .ltm-backdrop{
          position:fixed; inset:0; z-index: 9999;
          background: rgba(2, 6, 23, .5);
          display:grid; place-items:center; padding: 16px;
        }
        .ltm-card{
          width:min(560px, 100%); border-radius: 16px; overflow:hidden;
          background: #ffffff;
          box-shadow: 0 30px 80px rgba(0,0,0,.35);
          border: 1px solid #e5e7eb;
          display:flex; flex-direction:column; gap:12px; padding:18px;
        }
        .ltm-head{ display:flex; gap:12px; align-items:flex-start; }
        .ltm-ico{ width:36px; height:36px; border-radius:10px; display:flex; align-items:center; justify-content:center; background:#e0f2fe; color:#075985; border:1px solid #bae6fd; }
        .ltm-sub{ color:#475569; margin:4px 0 0; }
        .ltm-list{ margin: 4px 0 0 0; padding-left: 18px; color:#475569; }
        .ltm-list li{ margin: 4px 0; }
        .ltm-check{ display:flex; align-items:center; gap:8px; margin-top:8px; user-select:none; color:#374151; }
        .ltm-actions{ display:flex; align-items:center; gap:10px; justify-content:flex-end; margin-top:6px; }
        .ltm-btn{ border:1px solid #e5e7eb; background:#fff; color:#111827; padding:8px 12px; border-radius:10px; font-weight:700; cursor:pointer; }
        .ltm-btn.primary{ border-color:#1d4ed8; background:#1d4ed8; color:#fff; }
        .ltm-btn.ghost:hover{ background:#f9fafb; }
        .ltm-btn.primary:hover{ filter:brightness(1.05); transform: translateY(-1px); }

        /* Toggle discreto */
        .mini-link{
          appearance:none; background:#fff; border:1px solid #c7d2fe; color:#1d4ed8; font-weight:800; font-size:.85rem;
          display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:999px; cursor:pointer;
          box-shadow:0 8px 18px rgba(59,130,246,.12); transition: transform .18s, background .18s, box-shadow .18s, border-color .18s;
        }
        .mini-link:hover{ transform:translateY(-1px); background:#eff6ff; border-color:#93c5fd; box-shadow:0 12px 24px rgba(59,130,246,.18); }
        .mini-link:focus{ outline:2px solid #c7d2fe; outline-offset:2px; }
        .mini-link svg{ width:16px; height:16px; }

        /* Layout de áreas del HERO */
        .hero-title-row{ display:flex; align-items:center; gap:12px; flex-wrap:wrap; justify-content:space-between; }
        .hero-title-area{ grid-area: title; align-self:center; }
        .hero-extra-area{ grid-area: extra; }
        .hero-right{ grid-area: stats; align-self:center; justify-self:end; }

        .hero{
          grid-template-columns: 1fr auto;
          grid-template-rows: auto auto;
          grid-template-areas:
            "title stats"
            "extra stats";
        }
        .hero.compact{
          grid-template-rows: auto;
          grid-template-areas: "title stats";
        }
        .hero.compact .hero-extra-area{ display:none; }

        .hero-left h1{ margin:0; color: var(--brand); font-size: clamp(22px, 3vw, 30px); letter-spacing:.2px; }
        .title-inline{ display:inline-flex; align-items:center; gap:8px; margin-left:8px; flex-wrap:wrap; }
        .pulse-eye{ animation: pulseGlow 1.6s ease-in-out infinite; }
      `}</style>

      <div className="course-detail">
        {/* Sentinela + HERO sticky */}
        <div id={`hero-sentinel-${codigoCurso}`} className="hero-sentinel" aria-hidden="true" />
        {/* Sentinela + HERO sticky comprimible */}
        <div id={`hero-sentinel-${codigoCurso}`} className="hero-sentinel" aria-hidden="true" />
        <div className={`hero-stick ${stuck ? "is-stuck" : ""}`}>
          <div className="hero">
            {/* Título */}
            <div className="hero-title-area hero-left">
              <div className="hero-title-row">
                <h1>
                  {curso.nombre}
                  <span className="title-inline">
                    <span className="code-pill">{curso.codigo_curso}</span>
                    <button
                      className={`mini-link ${!heroOpen ? "pulse-eye" : ""}`}
                      onClick={toggleHeroOpen}
                      aria-expanded={heroOpen}
                      aria-controls="hero-extra"
                      title={heroOpen ? "Ocultar detalles del curso" : "Mostrar detalles del curso"}
                    >
                      {heroOpen ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </h1>
              </div>
            </div>

            {/* Métricas / stats */}
            <div className="hero-right">
              <div className="course-ring">
                <ProgressRing size={100} stroke={10} value={ringValue} label="Progreso" glow />
              </div>
              <GamificationStats
                onCoinsClick={() => navigate(`/curso/${codigoCurso}/store`)}
                onStreakClick={() => setOpenStreak(true)}
              />
            </div>

            {/* Extra (se oculta automáticamente cuando está “stuck”) */}
            <div id="hero-extra" className="hero-extra-area">
              {heroOpen && (
                <>
                  <p className="hero-desc">{curso.descripcion || "Este curso aún no tiene descripción."}</p>
                  <div className="hero-hints">
                    <Info size={16} /> <span className="muted">Completa módulos para desbloquear nuevos componentes.</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>


        {/* ESTRUCTURA */}
        <div className="course-structure">
          {estructura.length > 0 ? (
            estructura.map((nivel) => (
              <LevelSection
                key={nivel.id}
                nivel={nivel}
                codigoCurso={codigoCurso}
                isLevelCompleted={isLevelCompleted}
                calculateRealProgress={calculateRealProgress}
                typeStyle={typeStyle}
                filter={filter}
                setFilter={setFilter}
                openLevels={openLevels}
                setOpenLevels={setOpenLevels}
                navigate={navigate}
                filterComponents={filterComponents}
                getIcon={getIcon}
                /* 👇 helpers necesarios para no remount y mantener estado */
                isCompletedItem={isCompletedItem}
                isUnlockedItem={isUnlockedItem}
                handleComponentClick={handleComponentClick}
                /* 👇 registra refs para “Continuar” */
                registerRef={registerRef}
              />
            ))
          ) : (
            <div className="empty-state">
              <BookOpen className="empty-icon" />
              <h3>No hay estructura definida</h3>
              <p>Cuando el docente agregue niveles y módulos, podrás verlos aquí.</p>
            </div>
          )}

        </div>

        {/* Modal de Racha */}
        <StreakModal open={openStreak} onClose={() => setOpenStreak(false)} totalDays={100} />
        {/* FAB “Continuar” fijo abajo-derecha */}
        {showContinue && nextTarget && (
          <button
            className="continue-fab"
            onClick={scrollToNextTarget}
            aria-label={`Continuar en ${nextTarget?.nombre ?? "siguiente"}`}
            title={`Continuar en ${nextTarget?.nombre ?? "siguiente"}`}
          >
            <Play size={16} /> Continuar
          </button>
        )}

      </div>
    </>
  )
}

export default CursoDetalle
