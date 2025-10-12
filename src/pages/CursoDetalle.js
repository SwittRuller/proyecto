// src/pages/CursoDetalle.jsx
import React, { useEffect, useMemo, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useFuncion } from "../context/FuncionContext"
import {
  BookOpen, Layers, Package, CheckSquare, Play, Trophy, Coins, Zap, Lock,
  ChevronDown, ChevronUp, Filter, Info, FolderOpen, ChevronRight
} from "lucide-react"

const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};

const CursoDetalle = () => {
  const { codigoCurso } = useParams()
  const navigate = useNavigate()
  const {
    fetchCourses,
    getCourseStructureStudent,
    utmCoins,
    studentStreak,
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    initializeStudentData,
    getCourseProgress,
  } = useFuncion()

  const [curso, setCurso] = useState(null)
  const [estructura, setEstructura] = useState([])
  const [loading, setLoading] = useState(true)
  const [firstComponentId, setFirstComponentId] = useState(null)

  // UI
  const [openModules, setOpenModules] = useState({})
  const [filter, setFilter] = useState("all") // all | unlocked | completed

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

  useEffect(() => {
    if (!utmCoins || !studentStreak) initializeStudentData()
  }, [utmCoins, studentStreak, initializeStudentData])

  useEffect(() => {
    // refresco ligero al entrar al detalle
    initializeStudentData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoCurso]);

  useEffect(() => {
    let isMounted = true
    setLoading(true)
      ; (async () => {
        try {
          const courseData = await fetchCourses({ search: codigoCurso })
          if (!isMounted) return
          const found = courseData.courses.find(c => c.codigo_curso === codigoCurso)
          console.log(found)
          setCurso(found || null)

          if (found) {
            // Si es examen_solo, NO cargar estructura
            if (String(found.tipo) === "examen_solo") {
              setEstructura([])
              return
            }

            // Caso normal: cargar estructura
            const structureData = await getCourseStructureStudent(found.id)
            if (!isMounted) return

            if (structureData.structure.length > 0) {
              const niv = structureData.structure[0]
              const mod = niv.children?.[0]
              const comp = mod?.children?.[0]
              if (comp) setFirstComponentId(comp.id)
            }
            setEstructura(structureData.structure)
          }
        } catch (e) {
          console.error("Error cargando curso:", e)
        } finally {
          if (isMounted) setLoading(false)
        }
      })()
    return () => { isMounted = false }
  }, [codigoCurso, fetchCourses, getCourseStructureStudent])

  // ===== Helpers =====
  const calculateRealProgress = (item) =>
    curso ? toNumber(getElementProgress(curso.id, item.id), 0) : 0;
  const isCompletedItem = (item) => (curso ? isElementCompleted(curso.id, item.id) : false)
  const isUnlockedItem = (item) => {
    if (!curso) return false
    if (item.tipo === "componente" && item.id === firstComponentId) return true
    return isElementUnlocked(curso.id, item.id)
  }

  const isLevelCompleted = (nivel) => {
    if (!curso) return false
    return isElementCompleted(curso.id, nivel.id) || calculateRealProgress(nivel) >= 100
  }

  const getIcon = (type) => ({
    nivel: <BookOpen className="w-4 h-4" />,
    modulo: <Layers className="w-4 h-4" />,
    componente: <Package className="w-4 h-4" />,
    tarea: <CheckSquare className="w-4 h-4" />,
    actividad: <Play className="w-4 h-4" />
  }[type] || <BookOpen className="w-4 h-4" />)

  const typeStyle = useMemo(() => ({
    nivel: { color: "#1e6f4a", bg: "linear-gradient(135deg,#e8f5f1,#f5fffb)" },
    modulo: { color: "#0f5fb8", bg: "linear-gradient(135deg,#e8f1fb,#f5f9ff)" },
    componente: { color: "#6b1fa2", bg: "linear-gradient(135deg,#f4e9fb,#fcf7ff)" },
    tarea: { color: "#d96b00", bg: "linear-gradient(135deg,#fff1e6,#fff8f2)" },
    actividad: { color: "#b31919", bg: "linear-gradient(135deg,#fdeaea,#fff7f7)" }
  }), [])

  const getProgressColor = (pRaw) => {
    const p = toNumber(pRaw, 0);
    return p >= 80 ? "#24a148" : p >= 50 ? "#ff8a00" : p >= 20 ? "#f1c21b" : "#c6c6c6";
  };

  const handleComponentClick = (component) => {
    if (!curso) return
    if (isUnlockedItem(component)) navigate(`/curso/${codigoCurso}/tarea/${component.id}`)
  }



  // ===== UI Bits =====
  const LinearProgress = ({ value, color, height = 10, label }) => (
    <div className="lp-wrap">
      <div className="lp-track" style={{ height }}>
        <div className="lp-fill" style={{ width: `${value}%`, background: color }} />
      </div>
      {label ? <span className="lp-label">{label}</span> : null}
    </div>
  )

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


  // ===== Circular Component =====
  const CircularComponent = ({ component }) => {
    const progress = toNumber(calculateRealProgress(component), 0);
    const completed = isCompletedItem(component)
    const unlocked = isUnlockedItem(component)
    const t = typeStyle[component.tipo] || {}

    const SIZE = 156
    const STROKE = 10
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
          {/* Disco interior */}
          <div className="inner-disk" />
          {/* Icono */}
          <div className="component-icon" style={{ color: t.color }}>
          </div>
          {/* Porcentaje centrado */}
          <div className="center-percent" style={{ color: COLOR }}>{progress}%</div>

          {!unlocked && (
            <div className="lock-overlay" aria-hidden="true">
              <Lock className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* Texto fuera del círculo */}
        <div className="component-info">
          <h2 className="component-title">{component.nombre}</h2>
          <div className="tags-row">
            <span className="pill muted">{component.tipo}</span>
            {completed ? <span className="pill win">Completado</span> : null}
            {!unlocked ? <span className="pill lock">Bloqueado</span> : null}
          </div>
        </div>
      </button>
    )
  }

  const filterComponents = (items = []) => {
    switch (filter) {
      case "completed": return items.filter(isCompletedItem)
      case "unlocked": return items.filter(isUnlockedItem)
      default: return items
    }
  }

  // ===== Renderers =====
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
          {/* Barra de progreso compacta en header */}
          <div className="module-progress">
            <LinearProgress value={progress} color={t.color} height={8} />
            <span className="progress-text">{progress}%</span>
          </div>

          <button
            className="chip"
            title="Ver recursos del módulo"
            onClick={() =>
              navigate(`/curso/${codigoCurso}/modulo/${mod.id}/recursos`)
            }
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <FolderOpen size={16} /> Recursos
            {typeof mod.recursos_count === "number" && (
              <span className="count-badge">{mod.recursos_count}</span>
            )}
          </button>

          <button
            className="ghost-btn"
            onClick={() =>
              setOpenModules((s) => ({ ...s, [mod.id]: !open }))
            }
          >
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </header>

      {/* Eliminamos la barra de progreso por fuera (ya está en el header) */}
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


  const LevelTestGate = ({ nivel, onStart }) => {
    const navigate = useNavigate();
    const { getLevelTestStatus, startLevelTest } = useFuncion();
    const [state, setState] = useState({ loading: true });

    useEffect(() => {
      let alive = true;
      (async () => {
        try {
          const data = await getLevelTestStatus(nivel.id);
          if (alive) setState({ loading: false, ...data });
        } catch (e) {
          if (alive) setState({ loading: false, error: true });
        }
      })();
      return () => { alive = false; }
    }, [nivel.id, getLevelTestStatus]);

    if (state.loading || state.status === 'no_test') return null;
    if (state.error) return null;

    const CTA = () => {
      if (state.status === 'approved') {
        return <span className="pill win">Test aprobado ✓</span>;
      }
      if (state.status === 'in_progress') {
        return (
          <div className="tg-actions">
            <button className="chip primary"
              onClick={() => navigate(`/curso/${codigoCurso}/nivel/${nivel.id}/test/${state.presentacionId}`)}>
              Continuar intento
            </button>
            <span className="muted">{state.restantes} / {state.intentosMax} intentos</span>
            <span className={`pill ${state.eligibleCoins ? 'win' : 'lock'}`}>
              {state.eligibleCoins ? 'Con UTMCoins' : 'Sin UTMCoins'}
            </span>
          </div>
        );
      }
      // enabled | exhausted -> siempre permitir rendir
      return (
        <div className="tg-actions">
          <button className="chip primary" onClick={async () => {
            const res = await startLevelTest(state.testId);
            onStart?.(res.presentacionId);
          }}>
            <Play size={16} /> Rendir Test
          </button>
          <span className="muted">{state.restantes} / {state.intentosMax} intentos</span>
          <span className={`pill ${state.eligibleCoins ? 'win' : 'lock'}`}>
            {state.eligibleCoins ? 'Con UTMCoins' : 'Sin UTMCoins'}
          </span>
        </div>
      );
    };

    return (
      <div className="test-gate">
        <div className="tg-left">
          <div className="tg-icon"><Play size={18} /></div>
          <div className="tg-text">
            <strong>Test del nivel</strong>
            <span className="muted">Debes aprobar para avanzar al siguiente nivel.</span>
          </div>
        </div>
        <div className="tg-right"><CTA /></div>
      </div>
    );
  };

  const renderLevel = (nivel) => {
  const progress = calculateRealProgress(nivel);
  const t = typeStyle[nivel.tipo] || {};

  return (
    <section key={nivel.id} className="level-section">
      <header className="level-header">
        {/* ICONO + TÍTULO ALINEADOS */}
        <div className="level-title">
          <div className="level-icon" style={{ background: t.bg, color: t.color }}>
            {getIcon(nivel.tipo)}
          </div>
          <h2 className="level-name" style={{ color: t.color }}>
            {nivel.nombre}
          </h2>
        </div>

        {/* PROGRESO A LA DERECHA DEL TÍTULO */}
        <div className="level-progress-inline">
          <LinearProgress value={progress} color={t.color} height={10} />
          <span className="progress-text">{progress}%</span>
        </div>

        {/* FILTROS A LA DERECHA DEL PROGRESO */}
        <div className="filters-inline">
          <Filter size={16} className="muted-icon" />
          <button
            className={`chip ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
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
        </div>
      </header>

      {/* La descripción va debajo para no desalinear el header */}
      {nivel.descripcion ? <p className="muted level-desc">{nivel.descripcion}</p> : null}

      <div className="modules-list">
        {nivel.children?.filter((m) => m.tipo === "modulo").map(renderModule)}
      </div>
    </section>
  );
};



  // ===== Header / Stats =====
  const GamificationStats = () => (
    <div className="gamification-stats">
      <div className="stat-card">
        <div className="stat-icon"><Coins className="w-5 h-5" /></div>
        <div className="stat-info">
          <span className="stat-value">{utmCoins?.cantidad_actual ?? 0}</span>
          <span className="stat-label">UTMCoins</span>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-icon"><Zap className="w-5 h-5" /></div>
        <div className="stat-info">
          <span className="stat-value">{studentStreak?.racha_actual_dias ?? 0}</span>
          <span className="stat-label">Racha (días)</span>
        </div>
      </div>
    </div>
  )

  // ===== Loading / Empty =====
  if (loading || progressLoading) {
    return (
      <div className="loading-wrap">
        <div className="skeleton hero" />
        <div className="skeleton row" />
        <div className="skeleton card" />
        <div className="skeleton card" />
      </div>
    )
  }

  if (!curso) {
    return <div className="error-container"><p>Curso no encontrado</p></div>
  }

  // ===== Vista especial para cursos SOLO EXAMEN =====
  if (String(curso?.tipo) === "examen_solo") {
    return (
      <div className="exSolo-wrap" aria-live="polite" role="region" aria-label="Curso solo examen">
        <section className="exSolo-hero" aria-labelledby="exSolo-title">
          <div className="exSolo-decorGrid" aria-hidden="true" />
          <div className="exSolo-orb orb-1" aria-hidden="true" />
          <div className="exSolo-orb orb-2" aria-hidden="true" />
          <div className="exSolo-sheen" aria-hidden="true" />

          <header className="exSolo-head">
            <span className="exSolo-ribbon">
              <Trophy size={16} aria-hidden="true" />
              Examen único
            </span>

            <span className="exSolo-code" title="Código del curso">
              {curso?.codigo_curso || codigoCurso}
            </span>

            <h1 id="exSolo-title" className="exSolo-title">
              {curso?.nombre || "Curso con evaluación única"}
            </h1>

            <p className="exSolo-sub">
              Este curso se evalúa mediante un <strong>único examen</strong>.
            </p>
          </header>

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

        <style>{`
  /* ===== Paleta y tokens ===== */
  :root{
    --ex-bg-1:#0b1220;
    --ex-bg-2:#0e162a;
    --ex-bg-3:#111827;
    --ex-emerald:#22c55e;
    --ex-emerald-dark:#16a34a;
    --ex-purple:#7c3aed;
    --ex-sky:#60a5fa;
    --ex-card:#0c1220cc; /* glass */
    --ex-border:rgba(255,255,255,.12);
    --ex-text:#e6edf6;
    --ex-text-dim:#c7d2fe;
  }

  .exSolo-wrap{
    padding: 20px 16px 34px;
    display:flex; flex-direction:column; gap:16px;
    min-height: calc(100svh - var(--footer-h, 0px));
  }
  .exam-focus .exSolo-wrap{ min-height:100svh!important; }

  /* ===== HERO ===== */
  .exSolo-hero{
    position:relative;
    display:grid;
    place-items:center;
    margin-block:auto;
    border-radius:28px;
    padding: clamp(24px, 4vw, 48px);
    color: var(--ex-text);
    background:
      radial-gradient(1200px 600px at 10% -10%, rgba(34,197,94,0.12), transparent 60%),
      radial-gradient(1000px 520px at 100% 0%, rgba(124,58,237,0.12), transparent 55%),
      linear-gradient(180deg, var(--ex-bg-2), var(--ex-bg-3));
    box-shadow:
      0 30px 80px rgba(0,0,0,.45),
      inset 0 1px 0 rgba(255,255,255,.06);
    overflow:hidden;
    isolation:isolate;
  }

  /* Glass card interna para texto, mejora legibilidad sobre fondos vivos */
  .exSolo-head{
    position:relative; z-index:2;
    width:min(900px, 100%);
    padding: clamp(16px, 2.5vw, 28px);
    border-radius:22px;
    background: linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02));
    border:1px solid var(--ex-border);
    backdrop-filter: blur(10px) saturate(120%);
    display:flex; flex-direction:column; gap:12px;
  }

  /* Ribbon */
  .exSolo-ribbon{
    align-self:flex-start;
    display:inline-flex; gap:8px; align-items:center;
    font-weight:800; letter-spacing:.2px; font-size:12px;
    padding:6px 10px; border-radius:999px;
    color:#05130a;
    background: linear-gradient(135deg, var(--ex-emerald), #a7f3d0);
    box-shadow: 0 6px 18px rgba(34,197,94,.35), inset 0 1px 0 rgba(255,255,255,.5);
  }

  .exSolo-code{
    align-self:flex-start;
    font-weight:800; letter-spacing:.4px; font-size:12px;
    padding:6px 10px; border-radius:999px;
    color: var(--ex-text);
    background: rgba(255,255,255,.08);
    border:1px solid var(--ex-border);
    backdrop-filter: blur(6px);
  }

  .exSolo-title{
    margin:4px 0 0;
    font-weight:900;
    font-size: clamp(24px, 2.8vw + 12px, 44px);
    line-height:1.12;
    letter-spacing:.2px;
    text-wrap:balance;
    text-shadow: 0 2px 14px rgba(0,0,0,.35);
  }

  .exSolo-sub{
    margin:2px 0 0;
    font-size: clamp(14px, 1.1vw + 10px, 18px);
    color: var(--ex-text-dim);
  }

  .exSolo-ctaRow{
    position:relative; z-index:2;
    width:min(900px, 100%);
    margin-top: clamp(12px, 2.5vw, 20px);
    display:flex; align-items:center; flex-wrap:wrap; gap:12px;
  }

  .exSolo-btn{
    display:inline-flex; align-items:center; justify-content:center;
    height:44px; padding:0 18px;
    border-radius:14px; border:1px solid transparent; cursor:pointer;
    font-weight:900; font-size:14px; letter-spacing:.2px;
    transition: transform .12s ease, box-shadow .2s ease, filter .2s ease, border-color .2s ease;
    outline-offset:2px;
  }
  .exSolo-btn--primary{
    background: linear-gradient(135deg, var(--ex-emerald), var(--ex-emerald-dark));
    color:#07150b;
    box-shadow: 0 12px 26px rgba(34,197,94,.35), inset 0 1px 0 rgba(255,255,255,.35);
  }
  .exSolo-btn--primary:hover{ transform: translateY(-1px); filter: brightness(1.05); box-shadow: 0 12px 30px rgba(34,197,94,.42); }
  .exSolo-btn--ghost{
    background: rgba(255,255,255,.06);
    border-color: var(--ex-border);
    color: var(--ex-text);
  }
  .exSolo-btn--ghost:hover{ transform: translateY(-1px); border-color: rgba(255,255,255,.28); }

  .exSolo-hint{
    margin-left:auto;
    display:inline-flex; align-items:center; gap:8px;
    padding:8px 10px; border-radius:12px; font-size:13px; color:#dbe7ff;
    background: rgba(255,255,255,.06);
    border:1px solid var(--ex-border);
  }
  .exSolo-icon{
    width:22px; height:22px; border-radius:999px; display:inline-flex; align-items:center; justify-content:center;
    background: rgba(255,255,255,.10); border:1px solid var(--ex-border);
    color:#cfe0ff;
  }

  /* ===== Decorativos ===== */
  .exSolo-decorGrid{
    position:absolute; inset:0; z-index:0; pointer-events:none;
    background-image:
      linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px);
    background-size: 28px 28px, 28px 28px;
    mask-image: radial-gradient(60% 60% at 50% 40%, #000 60%, transparent 100%);
  }
  .exSolo-orb{
    position:absolute; z-index:1; filter: blur(28px); opacity:.55; pointer-events:none;
    mix-blend-mode: screen;
  }
  .exSolo-orb.orb-1{
    width:420px; height:420px; border-radius:50%;
    background: radial-gradient(circle at 30% 30%, rgba(124,58,237,.55), transparent 60%),
                radial-gradient(circle at 70% 70%, rgba(96,165,250,.55), transparent 60%);
    top:-120px; right:-120px;
  }
  .exSolo-orb.orb-2{
    width:360px; height:360px; border-radius:50%;
    background: radial-gradient(circle at 30% 30%, rgba(34,197,94,.55), transparent 60%),
                radial-gradient(circle at 70% 70%, rgba(16,185,129,.45), transparent 60%);
    bottom:-120px; left:-100px;
  }
  .exSolo-sheen{
    position:absolute; inset:-2px; z-index:1; pointer-events:none; opacity:.6;
    background: radial-gradient(900px 260px at 10% -10%, rgba(34,197,94,.18), transparent 60%),
                radial-gradient(900px 260px at 100% 0%, rgba(124,58,237,.18), transparent 55%);
  }

  /* ===== Accesibilidad movimiento ===== */
  @media (prefers-reduced-motion: reduce){
    .exSolo-btn:hover{ transform:none; }
    .exSolo-orb{ filter: blur(18px); }
  }

  /* ===== Responsive ===== */
  @media (max-width: 760px){
    .exSolo-hero{ padding:22px 16px; border-radius:22px; }
    .exSolo-btn{ width:100%; }
    .exSolo-hint{ width:100%; margin-left:0; justify-content:center; }
  }
`}</style>

      </div>
    );
  }




  // ===== Vista normal (no examen_solo) =====
  return (
    <div className="course-detail">
      {/* HERO */}
      <div className="hero">
        <div className="hero-left">
          <div className="hero-title-row">
            <h1>{curso.nombre}  <span className="code-pill">{curso.codigo_curso}</span> </h1>
           
          </div>

          <p className="hero-desc">
            {curso.descripcion || "Este curso aún no tiene descripción."}
          </p>

          <div className="hero-hints">
            <Info size={16} />{" "}
            <span className="muted">
              Completa módulos para desbloquear nuevos componentes.
            </span>
          </div>
        </div>

        {/* Progreso Global (anillo) + Stats */}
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
        </div>
      </div>

      {/* ESTRUCTURA */}
      <div className="course-structure">
        {/* <div className="section-head">
          <h2>Estructura del curso</h2>
        </div> */}

        {estructura.length > 0 ? (
          estructura.map(renderLevel)
        ) : (
          <div className="empty-state">
            <BookOpen className="empty-icon" />
            <h3>No hay estructura definida</h3>
            <p>Cuando el docente agregue niveles y módulos, podrás verlos aquí.</p>
          </div>
        )}
      </div>

      {/* STYLES */}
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
        }
          /* Anillo con halo y pulso (idéntico al de ComponenteTareas) */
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

        /* GAMIFICATION */
        .gamification-stats{ display:flex; gap:12px; flex-wrap:wrap; }
        .stat-card{
          background:#fff; border:1px solid var(--border);
          border-radius: 14px; padding:12px 14px; min-width: 150px;
          display:flex; align-items:center; gap:10px; box-shadow: var(--shadow-1);
        }
        .stat-icon{
          width:36px; height:36px; border-radius:999px; background:#f1f5ff;
          display:flex; align-items:center; justify-content:center;
        }
        .stat-value{ font-weight:800; color: var(--brand); line-height:1; }
        .stat-label{ color: var(--muted); font-size:.8rem; }

        .section-head{ margin: 20px 2px 12px; display:flex; align-items:center; justify-content:space-between; }
        .section-head h2{ margin:0; font-size: 1.25rem; color:#0b3b7a; }

        /* LEVEL */
        .level-section{
          background:#fff; border:1px solid var(--border);
          border-radius: var(--radius); padding:18px; margin: 16px 0 22px;
          box-shadow: var(--shadow-1);
        }
        .level-header{
          display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom: 12px;
        }
        .level-title{ display:flex; align-items:flex-start; gap:12px; }
        .level-icon{
          width:40px; height:40px; border-radius:12px; display:flex; align-items:center; justify-content:center;
          border:1px solid var(--border);
        }
        .level-right{ display:flex; align-items:center; gap:10px; min-width: 260px; }
        .progress-text{ color: var(--muted); font-size:.85rem; min-width: 40px; text-align:right; }

        /* LINEAR PROGRESS */
        .lp-wrap{ display:flex; align-items:center; gap:10px; flex:1; }
        .lp-track{
          flex:1; background:#f2f4f7; border-radius:999px; overflow:hidden;
          box-shadow: inset 0 1px 2px rgba(0,0,0,.04);
        }
        .lp-fill{ height:100%; border-radius:999px; transition: width .35s ease; }
        .lp-label{ color: var(--muted); font-size:.85rem; }

        /* FILTERS */
        .filters-row{
          display:flex; align-items:center; justify-content:space-between; gap:12px; margin: 10px 2px 6px;
          flex-wrap: wrap;
        }
        .legend{ color: var(--muted); display:flex; align-items:center; gap:14px; }
        .legend-dot{ width:10px; height:10px; border-radius:999px; display:inline-block; }
        .muted-icon{ color: var(--muted); margin-right:6px; }
        .chip{
          border:1px solid var(--border); background:#fff; color:#374151; padding:6px 10px; border-radius:999px;
          font-size:.85rem; transition: all .2s ease;
        }
        .chip:hover{ transform: translateY(-1px); box-shadow: var(--shadow-1); }
        .chip.active{ border-color:#c7d2fe; background:#eef2ff; color:#3730a3; font-weight:600; }
        .chip.primary{ border-color:#2563eb; background:#2563eb; color:#fff; font-weight:700; }

        /* MODULE */
        .modules-list{ display:grid; gap:14px; }
        .module-section{
          border:1px solid var(--border); border-radius: 14px; padding:14px 14px 10px;
          box-shadow: var(--shadow-1);
        }
       
        .type-dot{ width:10px; height:10px; border-radius:999px; display:inline-block; }
        .soft-badge{
          margin-left:6px; font-size:.75rem; color:#4b5563; background:#fff; border:1px dashed var(--border);
          border-radius:999px; padding:3px 8px;
        }
        .count-badge{
          margin-left:6px; font-size:.75rem; color:#1f2937; background:#fff; border:1px solid var(--border);
          border-radius:999px; padding:3px 8px; font-weight:700;
        }
        .progress-chip{
          background:#fff; border:1px dashed var(--border); border-radius:999px; padding:6px 10px; font-weight:600;
        }
        .ghost-btn{ border:none; background:transparent; padding:6px; border-radius:8px; cursor:pointer; }
        .ghost-btn:hover{ background: rgba(0,0,0,.04); }

        /* GRID de componentes */
        .components-grid{
          display:grid; gap: 18px; padding: 12px 4px 14px;
          grid-template-columns: repeat(auto-fit, minmax(156px, 1fr));
          transition: grid-template-rows .25s ease, opacity .25s ease;
        }
        .components-grid.closed{ opacity:.95; }
        .empty-mini{ color: var(--muted); font-size:.9rem; padding: 8px 2px 14px; }

        /* CIRCULARES */
        .circular-component{
          appearance:none; background:transparent; border:0; cursor:pointer;
          display:flex; flex-direction:column; align-items:center; gap:10px;
          padding:10px; border-radius: 14px; transition: transform .2s, box-shadow .2s, background .2s;
        }
        .circular-component:hover:not(.is-locked){
          transform: translateY(-4px);
          background: #fff;
          box-shadow: var(--shadow-2);
        }
        .circular-component.is-locked{ cursor:not-allowed; opacity:.75; }

        .component-circle{ position:relative; width:156px; height:156px; }
        .ring{ display:block; }
        .inner-disk{
          position:absolute; left:50%; top:50%; transform: translate(-50%,-50%);
          width:104px; height:104px; border-radius:999px; background:#fff; border:1px solid var(--border);
          box-shadow: inset 0 1px 0 rgba(0,0,0,.02), 0 2px 8px rgba(0,0,0,.05);
        }
        .component-icon{
          position:absolute; inset:0; display:flex; align-items:center; justify-content:center; z-index:2;
          font-size: 1.25rem;
        }
        .center-percent{
          position:absolute; inset:0; display:flex; align-items:center; justify-content:center; z-index:3;
          font-weight:800; font-size:1rem;
        }
        .lock-overlay{
          position:absolute; right:10px; bottom:10px; z-index:3;
          width:26px; height:26px; border-radius:999px; background:#111827; color:#fff;
          display:flex; align-items:center; justify-content:center; box-shadow: 0 4px 12px rgba(0,0,0,.25);
        }

        .component-info{ text-align:center; max-width: 200px; }
        .component-name{
          margin:6px 0 4px; color:#111827; font-weight:700; font-size:.96rem; line-height:1.25;
        }
        .tags-row{ display:flex; gap:6px; justify-content:center; flex-wrap:wrap; }
        .pill{
          border:1px solid var(--border); background:#fff; color:#4b5563; font-size:.75rem; padding:4px 8px; border-radius:999px;
          font-weight:600;
        }
        .pill.win{ border-color:#b7e4c7; background:#ecfdf5; color:#047857; }
        .pill.lock{ border-color:#fde68a; background:#fffbeb; color:#92400e; }

        /* EMPTY / ERROR / LOADING */
        .empty-state{
          text-align:center; background:#fff; border:1px dashed var(--border); border-radius: 14px;
          padding: 28px; color: var(--muted);
        }
        .empty-icon{ width:48px; height:48px; color:#9ca3af; margin-bottom: 8px; }
        .error-container{ padding: 40px 12px; text-align:center; color:#b91c1c; }

        .loading-wrap{
          max-width: 1100px; margin: 14px auto; padding: 14px;
          display:grid; gap:12px;
        }
        .skeleton{
          background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%);
          background-size: 400% 100%; animation: shimmer 1.4s infinite;
          border-radius: 14px;
        }
        .skeleton.hero{ height: 120px; }
        .skeleton.row{ height: 28px; }
        .skeleton.card{ height: 180px; }
        @keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }

        .muted{ color: var(--muted); }
        .mtop{ margin-top: 6px; }

        @media (max-width: 860px){
          .hero{ grid-template-columns: 1fr; }
          .hero-right{ justify-content:flex-start; }
          .level-right{ width:100%; }
        }

        .test-gate{
          margin: 10px 0 14px; padding: 10px 12px;
          border: 1px dashed var(--border); border-radius: 12px;
          background: #fff; display:flex; align-items:center; justify-content:space-between; gap:12px;
        }
        .tg-left{ display:flex; align-items:center; gap:10px; }
        .tg-icon{ width:30px; height:30px; border-radius:999px; background:#f1f5ff; display:flex; align-items:center; justify-content:center; }
        .tg-text{ display:flex; flex-direction:column; line-height:1.2; }
        .tg-right{ display:flex; align-items:center; gap:10px; }
        .tg-actions{ display:flex; align-items:center; gap:10px; }

        /* === HERO: título + código en una fila === */
.hero-title-row{
  display:flex; align-items:center; gap:12px; flex-wrap:wrap;
}
.hero-title-row h1{ margin:0; }
.hero .code-pill{ margin:0; } /* ya no arriba del título */

/* ======= NIVEL: Alineaciones y layout en una sola fila ======= */
.level-header{
  display:flex;
  align-items:center;          /* centro vertical perfecto entre icono, título, barra y filtros */
  gap:12px;
  flex-wrap:nowrap;            /* se mantiene en una línea en escritorio */
}

.level-title{
  display:flex;
  align-items:center;          /* asegura que el texto alinee al centro del icono */
  gap:10px;
  min-width: 260px;
  flex: 0 1 auto;              /* ocupa lo justo, deja espacio al progreso */
}

.level-icon{
  width:36px; height:36px;
  display:flex; align-items:center; justify-content:center;
  border-radius:10px;
  flex: 0 0 36px;              /* fija el ancho para que no “salte” */
}

.level-name{
  margin:0;
  line-height:1.2;
  font-size: clamp(1.05rem, 1.2vw + .8rem, 1.4rem);
  white-space:nowrap;          /* evita salto feo del título; quita si necesitas wraps */
  overflow:hidden;
  text-overflow:ellipsis;
}

/* Barra de progreso a la derecha del título */
.level-progress-inline{
  display:flex;
  align-items:center;
  gap:8px;
  flex: 1 1 40%;               /* zona central flexible */
  min-width: 260px;
  max-width: 600px;
}

/* Filtros a la derecha de la barra */
.filters-inline{
  display:flex;
  align-items:center;
  gap:8px;
  flex: 0 0 auto;
  white-space: nowrap;
}

/* Descripción separada del header para no afectar alineación */
.level-desc{ margin-top: 6px; }

/* Responsivo: cuando no quepa, que haga wrap en orden lógico */
@media (max-width: 900px){
  .level-header{ flex-wrap:wrap; }
  .level-title{ order:1; flex: 1 1 100%; }
  .level-progress-inline{ order:2; flex: 1 1 100%; min-width: 0; }
  .filters-inline{ order:3; flex: 1 1 100%; }
}


/* === MÓDULO: barra compacta en header y recursos a la derecha === */
.module-header{
  display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:2px; margin-top:-1rem;
}
.module-title{ display:flex; align-items:center; gap:10px; min-width: 200px; }
.module-toolbar{
  display:flex; align-items:center; gap:10px; flex-wrap:wrap; justify-content:flex-end;
  flex: 1 1 auto; min-width: 320px;
}
.module-progress{
  display:flex; align-items:center; gap:8px;
  min-width: 220px; max-width: 420px; flex: 1 1 280px;
}
.progress-text{ color: var(--muted); font-size:.85rem; min-width: 40px; text-align:right; }

/* Ajustes responsivos */
@media (max-width: 860px){
  .level-header{ flex-direction:column; align-items:stretch; }
  .level-toolbar{ justify-content:flex-start; }
  .module-header{ flex-direction:column; align-items:stretch; }
  .module-toolbar{ justify-content:flex-start; }
}

      `}</style>
    </div>
  )
}

export default CursoDetalle
