import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import ProgressRing from "../components/ui/ProgressRing";
import GamificationStats from "../components/gamification/GamificationStats";
import LoadingSpinner from "../components/LoadingSpinner"
import { getEcuadorYMD } from "../utils/ecuadorTime";
import {
  ArrowLeft,
  Package,
  BadgeCheck,
  ClipboardList,
  Clock,
  HelpCircle,
  Gamepad2,
  Info,
  ChevronRight,
} from "lucide-react";
import TareasModal, { StartActivityButton } from "../components/tareas/tareasmodal";
import StreakModal from "../components/gamification/StreakModal";

/* ===== Utils / Animación ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const ComponenteTareas = () => {
  const { codigoCurso, structureId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const rootRef = useRef(null);

  const {
    fetchCourses,
    getCourseStructureStudent,
    studentProgress = {},
    progressLoading,
    isElementCompleted,
    isElementUnlocked,
    getElementProgress,
    getTaskActivityProgress,
    utmCoins,
    initComodinIfAbsent,
    getComodinesState,
    useComodin: callComodin,
  } = useFuncion();

  const [curso, setCurso] = useState(null);
  const [estructura, setEstructura] = useState([]);
  const [loading, setLoading] = useState(true);
  const [firstComponentId, setFirstComponentId] = useState(null);

  // Modal de tareas (Detalles)
  const [taskModal, setTaskModal] = useState({ open: false, tarea: null, actividades: [] });

  /* ===== Racha local ===== */
  const [streakDays, setStreakDays] = useState(0);
  const [claimedMap, setClaimedMap] = useState({});
  const [lastClaimYMD, setLastClaimYMD] = useState(null);
  const [openStreak, setOpenStreak] = useState(false);
  const todayYMD = getEcuadorYMD();
  const canClaimToday = lastClaimYMD !== todayYMD;

  // +5 monedas inmediatas en UI (reflejo)
  const [coinsDelta, setCoinsDelta] = useState(0);
  const coinsDisplay = (utmCoins?.cantidad_actual ?? 0) + coinsDelta;

  /* ===== Carga de curso/estructura ===== */
  useEffect(() => {
    let isMounted = true;
    (async () => {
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
        console.error("ComponenteTareas load error:", e);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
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

  /* ===== Helpers actividades ===== */
  const collectTaskActivities = (tareaObj) => {
    if (!tareaObj) return [];

    const seen = new Set();
    const items = [];

    const pushAct = (raw, tipo_actividad, idxFallback = null) => {
      if (!raw) return;
      const ta = String(tipo_actividad || raw.tipo_actividad || "").toLowerCase();

      // Solo contamos preguntas/juegos activos
      if (ta !== "pregunta" && ta !== "juego") return;
      if (raw.activo === false) return;

      // Id robusto
      let id = raw.id;
      if (id == null || id === "") {
        id = ta === "juego"
          ? `juego-${tareaObj.id}-${idxFallback ?? Math.random().toString(36).slice(2)}`
          : `pregunta-${tareaObj.id}-${idxFallback ?? Math.random().toString(36).slice(2)}`;
      }

      const key = `${ta}:${id}`;
      if (seen.has(key)) return;
      seen.add(key);

      items.push({
        ...raw,
        id,
        tipo: "actividad",
        tipo_actividad: ta,
        parent_id: tareaObj.id,
        _label: ta === "juego" ? "Juego" : "Pregunta",
      });
    };

    // 1) Prioridad: hijos estructurados
    const childActs = Array.isArray(tareaObj.children)
      ? tareaObj.children.filter((ch) => ch?.tipo === "actividad")
      : [];

    childActs.forEach((a) => pushAct(a, a?.tipo_actividad));

    // 2) Si no hay hijos válidos, caemos a preguntas/juegos planos
    if (items.length === 0) {
      (Array.isArray(tareaObj.preguntas) ? tareaObj.preguntas : []).forEach((p, idx) =>
        pushAct(p, "pregunta", idx)
      );
      (Array.isArray(tareaObj.juegos) ? tareaObj.juegos : []).forEach((g, idx) =>
        pushAct(g, "juego", idx)
      );
    }

    return items;
  };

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

  const getActivityCountsAndProgress = useCallback(
    (tarea) => {
      if (!curso || !tarea) {
        return {
          completed: 0,
          total: 0,
          counts: { preguntas: 0, juegos: 0 },
        };
      }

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
        const completedCount = actividades.filter((a) =>
          isElementCompleted(curso.id, a.id)
        ).length;
        return {
          completed: completedCount,
          total: actividades.length,
          counts,
        };
      }
    },
    [curso, collectTaskActivities, getTaskActivityProgress, isElementCompleted]
  );

  // progreso real del componente (para el ring grande)
  const calculateRealProgress = useCallback(
    (item) => (curso ? getElementProgress(curso.id, item.id) : 0),
    [curso, getElementProgress]
  );

  const componentProgress = useMemo(() => {
    if (!selectedComponent) return 0;
    return Math.round(calculateRealProgress(selectedComponent));
  }, [selectedComponent, calculateRealProgress]);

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
  }, [componentProgress, ringValue]);

  const isCompletedItem = (item) =>
    curso && item ? isElementCompleted(curso.id, item.id) : false;

  /* ===== Siguiente componente ===== */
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
    navigate(`/curso/${codigoCurso}/tarea/${nextComponent.id}`);
  }, [navigate, codigoCurso, nextComponent]);

  /* ===== Abrir modal de una tarea ===== */
  const openTaskModal = useCallback(
    (tarea) => {
      if (!tarea) return;
      const actividadesVM = buildActividadesVM(tarea);
      setTaskModal({
        open: true,
        tarea,
        actividades: actividadesVM,
      });
    },
    [buildActividadesVM]
  );

  const closeTaskModal = useCallback(
    () =>
      setTaskModal({
        open: false,
        tarea: null,
        actividades: [],
      }),
    []
  );

  /* ===== Calcular si una tarea YA estaba completada ===== */
  const wasTaskCompletedBefore = useCallback(
    (tarea) => {
      if (!tarea || !curso) return false;

      const { completed, total } = getActivityCountsAndProgress(tarea);
      const tareaProgress = studentProgress[curso.id]?.[tarea.id];

      const doneNow =
        isCompletedItem(tarea) ||
        (!!total && completed === total) ||
        !!tareaProgress?.fecha_completado;

      return !!doneNow;
    },
    [curso, studentProgress, getActivityCountsAndProgress, isCompletedItem]
  );

  const ensureLivesOnEnter = useCallback(
    async (compId) => {
      if (!compId) return;
      try {
        await initComodinIfAbsent?.(compId); // solo asegura registro/saldo de comodines del componente
      } catch { /* no-op */ }
    },
    [initComodinIfAbsent]
  );

  const checkVidasForTask = useCallback(
    async (tareaId) => {
      try {
        const st = await getComodinesState?.({ tareaId }).catch(() => null);
        const vidas = Number(st?.vidas_restantes ?? 0);
        const comodines = Number(st?.comodines_restantes ?? 0);
        const compId = Number(st?.componente_id ?? 0);
        return { ok: true, vidas, comodines, compId };
      } catch (e) {
        console.error('Error verificando vidas de la tarea:', e);
        return { ok: false, vidas: 0, comodines: 0, compId: 0 };
      }
    },
    [getComodinesState]
  );


  /* ===== Iniciar tarea =====
     Siempre inicia en modo "start".
     Mandamos alreadyCompleted para que ResolverTarea no vuelva a dar monedas ni bloquear confirmExit.

     ⚠️ COMODINES:
     Antes: initComodinIfAbsent(tarea.id)
     Ahora: los comodines pertenecen al COMPONENTE completo.
     Entonces, si el componente tiene id=selectedComponent.id,
     usamos ese id como "llave" de los 3 comodines compartidos.
  */
  const handleStartTask = useCallback(
    async (tarea, mode = "start") => {
      if (!tarea) return;

      // 1) Asegurar saldo de comodines a nivel de componente (no toca vidas)
      try {
        if (selectedComponent?.id) {
          await ensureLivesOnEnter(selectedComponent.id);
        }
      } catch { /* no-op */ }

      // 2) Verificar vidas de la tarea
      const firstCheck = await checkVidasForTask(tarea.id);
      if (!firstCheck.ok) {
        alert("No se pudo verificar tus vidas para esta tarea. Intenta nuevamente.");
        return;
      }

      let { vidas, comodines, compId } = firstCheck;


      if (vidas <= 0) {
        // 2a) Si hay comodines, intentar añadir +1 vida automáticamente
        if (comodines > 0 && compId) {
          try {
            await callComodin?.(String(compId), {
              kind: "vida",           // <- soportado por tu API
              tareaId: tarea.id,      // <- requerido para sumar vida a HOY
              componenteId: compId,
            });

            const secondCheck = await checkVidasForTask(tarea.id);
            if (!secondCheck.ok) {
              alert("No se pudo verificar tus vidas luego de usar un comodín. Intenta nuevamente.");
              return;
            }
            vidas = secondCheck.vidas;
          } catch (e) {
            console.error("Error usando comodín de vida:", e);
          }
        }

        // 2b) Si aún no hay vidas, bloquear inicio
        if (vidas <= 0) {
          alert("No tienes vidas para esta tarea hoy. Compra/usa un comodín de vida para continuar.");
          return;
        }
      }

      // 3) Cargar actividades y navegar
      const actividadesVM = buildActividadesVM(tarea);
      const alreadyCompleted = wasTaskCompletedBefore(tarea);

      navigate(`/curso/${codigoCurso}/tarea/${tarea.id}/resolver`, {
        state: {
          cursoId: curso?.id,
          componentId: selectedComponent?.id, // importante para ResolverTarea
          tarea,
          actividades: actividadesVM,
          mode, // "start"
          alreadyCompleted,
        },
      });
    },
    [
      buildActividadesVM,
      wasTaskCompletedBefore,
      navigate,
      codigoCurso,
      curso?.id,
      selectedComponent?.id,
      ensureLivesOnEnter,
      checkVidasForTask,
      callComodin,
    ]
  );

  // ripple visual en botones
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onClick = (e) => {
      const btn = e.target.closest(".btn");
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "ripple";
      const size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = e.clientX - rect.left - size / 2 + "px";
      ripple.style.top = e.clientY - rect.top - size / 2 + "px";
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, []);

  /* ===== Navegación a store ===== */
  const handleGoStore = useCallback(() => {
    navigate(`/curso/${codigoCurso}/store`, {
      state: { from: location },
    });
  }, [navigate, codigoCurso, location]);

  if (loading || progressLoading) return <LoadingSpinner message="Cargando tareas del componente..." />

  if (!curso || !selectedComponent) {
    return (
      <div className="error-container">
        <p>No se pudo cargar el componente solicitado.</p>
      </div>
    );
  }

  const tareas =
    selectedComponent.children?.filter((t) => t.tipo === "tarea") || [];

  // tilt card (solo desktop)
  const handleCardMouseMove = (e) => {
    if (window.matchMedia("(max-width: 767px)").matches) return;
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width;
    const my = (e.clientY - r.top) / r.height;
    card.style.setProperty("--rx", `${(0.5 - my) * 6}deg`);
    card.style.setProperty("--ry", `${(mx - 0.5) * 6}deg`);
  };
  const handleCardLeave = (e) => {
    const card = e.currentTarget;
    card.style.setProperty("--rx", `0deg`);
    card.style.setProperty("--ry", `0deg`);
  };

  return (
    <div ref={rootRef} className="task-page">
      {/* ===== TOP NAV (sticky en mobile) ===== */}
      <header className="task-topbar">
        <button
          onClick={() => navigate(`/curso/${codigoCurso}`)}
          className="back-button"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hide-xs">Volver</span>
        </button>

        <div className="topbar-center">
          <span className="topbar-label">{curso?.nombre || codigoCurso}</span>
          <span className="topbar-divider">·</span>
          <span className="topbar-sub">{selectedComponent?.nombre}</span>
        </div>

        {showNextBtn ? (
          <button
            className="next-topbar-btn btnGlow"
            onClick={goNext}
            aria-label="Ir al siguiente componente"
            title="Ir al siguiente componente"
          >
            <span className="hide-xs">Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="topbar-spacer" />
        )}
      </header>

      {/* ===== HERO ===== */}
      <section className="hero-card">
        <div className="hero-main">
          <h2 className="component-title">{selectedComponent.nombre}</h2>

          <div className="hero-stats-mobile">
            <div className="hero-ring-mini">
              <ProgressRing size={110} stroke={8} value={ringValue} label="Progreso" glow />
            </div>

            <div className="hero-gamification">
              <GamificationStats
                variant="component"
                componentId={selectedComponent?.id}
                onCoinsClick={handleGoStore}
              />
            </div>
          </div>
        </div>

        {/* lado derecho sólo visible en pantallas medianas+ */}
        <aside className="hero-side">
          <div className="hero-ring">
            <ProgressRing size={110} stroke={8} value={ringValue} label="Progreso" glow />
          </div>

          <div className="hero-gamification-desktop">
            <GamificationStats
              variant="component"
              componentId={selectedComponent?.id}
              onCoinsClick={handleGoStore}
            />
          </div>
        </aside>
      </section>

      {/* ===== LISTA DE TAREAS ===== */}
      <section className="tasks-wrapper">
        {tareas.length > 0 ? (
          <div className="tasks-grid">
            {tareas.map((tarea, idx) => {
              const { completed, total, counts } = getActivityCountsAndProgress(tarea);
              const tareaProgress = studentProgress[curso.id]?.[tarea.id];
              const done =
                isCompletedItem(tarea) ||
                (!!total && completed === total) ||
                !!tareaProgress?.fecha_completado;

              return (
                <article
                  key={tarea.id}
                  className={`task-card ${done ? "completed shine" : ""}`}
                  style={{
                    animationDelay: `${idx * 40}ms`,
                  }}
                  onMouseMove={handleCardMouseMove}
                  onMouseLeave={handleCardLeave}
                >
                  {done && <div className="ribbon-done">Completada</div>}

                  <div className="task-row">
                    <div
                      className={`task-icon ${done ? "done" : ""}`}
                      title={done ? "Tarea completada" : "Tarea pendiente"}
                    >
                      {done ? <BadgeCheck size={22} /> : <ClipboardList size={22} />}
                    </div>

                    <div className="task-main">
                      <div className="task-headerline">
                        <h3 className="task-title">
                          Tarea #{idx + 1}: {tarea.nombre}
                        </h3>

                        <div className="task-chips">
                          {counts.preguntas > 0 && (
                            <span
                              className="chip chip-q"
                              title={`${counts.preguntas} pregunta(s)`}
                            >
                              <HelpCircle className="w-3 h-3" /> {counts.preguntas}
                            </span>
                          )}
                          {counts.juegos > 0 && (
                            <span
                              className="chip chip-g"
                              title={`${counts.juegos} juego(s)`}
                            >
                              <Gamepad2 className="w-3 h-3" /> {counts.juegos}
                            </span>
                          )}
                        </div>
                      </div>

                      {tarea.descripcion && (
                        <p className="task-desc">{tarea.descripcion}</p>
                      )}

                      {tareaProgress?.fecha_completado && (
                        <div className="completion-info">
                          <Clock className="w-3 h-3" />
                          <span>
                            Completada el{" "}
                            {new Date(
                              tareaProgress.fecha_completado
                            ).toLocaleDateString()}
                          </span>
                        </div>
                      )}

                      <div className="task-actions">
                        {/* Siempre dejar intentar / repetir */}
                        <div data-stop-card-click>
                          <StartActivityButton
                            onStart={() => handleStartTask(tarea, "start")}
                            label={done ? "Intentar de nuevo" : "Iniciar actividad"}
                          />
                        </div>

                        <button
                          className="btn btn-ghost"
                          onClick={() => openTaskModal(tarea)}
                          title="Ver detalles"
                        >
                          <Info className="w-4 h-4" /> Detalles
                        </button>
                      </div>
                    </div>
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
      </section>

      {/* ===== Modales ===== */}
      <TareasModal
        open={taskModal.open}
        onClose={closeTaskModal}
        tarea={taskModal.tarea}
        actividades={taskModal.actividades}
        onStart={() => handleStartTask(taskModal.tarea, "start")}
      />
      <StreakModal
        open={openStreak}
        onClose={() => setOpenStreak(false)}
        totalDays={100}
      />
      {/* ===== Styles ===== */}
      <style>{`
:root{
  --rad:12px;
  --pad:14px;
  --gap:12px;
  --gap-lg:18px;
  --ring-glow:#a5b4fc;
  --shadow-card:0 10px 28px rgba(0,0,0,.07);
  --border-soft:#e2e8f0;
  --bg-page:#f8fafc;
  --text-main:#0f172a;
  --text-dim:#64748b;
  --brand:#0f5fb8;
}

/* ===== RESET MOBILE SAFE ===== */
* {
  box-sizing: border-box;
  max-width: 100%;
}
html, body {
  width: 100%;
  overflow-x: hidden;
}
img, svg {
  max-width: 100%;
  height: auto;
  flex-shrink: 0;
}

/* ===== PAGE WRAPPER ===== */
.task-page{
  background: var(--bg-page);
  min-height: 100dvh;
  padding-bottom: calc(var(--footer-h, 120px) + 16px);
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-left: clamp(12px,2vw,20px);
  padding-right: clamp(12px,2vw,20px);
  padding-top: 12px;
  max-width: 1280px;
  margin: 0 auto;
  width: 100%;
  overflow-x: hidden;
}

/* ===== TOPBAR (sticky en mobile) ===== */
.task-topbar{
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(248,250,252,.8);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(226,232,240,.6);
  border-radius: 14px;
  padding: 10px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  box-shadow: 0 8px 24px rgba(0,0,0,.06);
  flex-wrap: nowrap;
  gap: 8px;
  max-width: 100%;
  overflow: hidden;
}

.back-button{
  flex-shrink: 0;
  position:relative;
  overflow:hidden;
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:8px 12px;
  background:#fff;
  border:1px solid var(--border-soft);
  border-radius:10px;
  cursor:pointer;
  color:var(--text-main);
  font-weight:600;
  line-height:1;
  font-size:.9rem;
  box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
  transition: transform .12s ease, background .2s ease, box-shadow .2s ease;
  max-width: 120px;
}
.back-button:hover{
  background:#f1f5f9;
  transform: translateY(-1px);
}

.topbar-center{
  flex:1 1 auto;
  min-width:0;
  display:flex;
  align-items:center;
  justify-content:center;
  font-size:.8rem;
  font-weight:600;
  line-height:1.2;
  color:#475569;
  text-align:center;
  flex-wrap:wrap;
  row-gap:2px;
  column-gap:4px;
  word-break: break-word;
  overflow:hidden;
  text-overflow:ellipsis;
}
.topbar-label{
  max-width:140px;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
  color:var(--text-main);
  font-weight:600;
}
.topbar-divider{
  padding:0 4px;
  color:#94a3b8;
}
.topbar-sub{
  max-width:140px;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
  color:#64748b;
  font-weight:500;
}

.topbar-spacer{
  width:44px;
  height:32px;
  flex-shrink:0;
}

/* next button arriba a la derecha */
.next-topbar-btn{
  flex-shrink:0;
  position:relative;
  overflow:hidden;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:6px;
  padding:8px 12px;
  border-radius:9999px;
  border:1px solid #0fae0fff;
  background:#ffffffff;
  color:#148b14ff;
  font-weight:700;
  font-size:.8rem;
  line-height:1;
  box-shadow:
    0 12px 28px rgba(17,24,39,.28),
    inset 0 1px 0 rgba(255,255,255,.06),
    0 0 0 0 rgba(59,130,246,.18),
    0 0 22px rgba(59,130,246,.25);
  animation: nextBtnGlow 2.4s ease-in-out infinite;
  transition: transform .12s ease, filter .2s ease;
  max-width: 120px;
  text-wrap: nowrap;
}
.next-topbar-btn:hover{
  transform: translateY(-1px);
  filter: brightness(1.05);
}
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

@media(min-width:768px){
  .task-topbar{
    min-height:56px;
    padding:12px 16px;
  }
  .topbar-center{
    font-size:.9rem;
  }
  .topbar-label,
  .topbar-sub{
    max-width:260px;
  }
  .hide-xs{
    display:inline-block;
  }
}
@media(max-width:767px){
  .hide-xs{
    display:none;
  }
}

/* ===== HERO ===== */
.hero-card{
  background: linear-gradient(180deg,#ffffff 0%,#f8faff 100%);
  border:1px solid #e5e7eb;
  border-radius:16px;
  box-shadow: var(--shadow-card);
  padding:16px;
  display:grid;
  grid-template-columns: 1fr;
  gap:16px;
  max-width:100%;
  overflow-x:hidden;
}

.hero-main{
  min-width:0;
  display:flex;
  flex-direction:column;
  gap:12px;
}

.component-title{
  margin:0;
  font-size:1.1rem;
  font-weight:700;
  line-height:1.2;
  color:var(--brand);
  word-break:break-word;
  text-wrap:balance;
}

.hero-stats-mobile{
  display:grid;
  grid-template-columns:auto 1fr;
  align-items:start;
  column-gap:16px;
  row-gap:12px;
  max-width:100%;
}

.hero-ring-mini{
  display:flex;
  align-items:center;
  justify-content:center;
}

.hero-gamification{
  min-width:0;
  max-width:100%;
}

.hero-side{
  display:none;
  max-width:100%;
}

@media(min-width:768px){
  .hero-card{
    grid-template-columns: 1fr auto;
    align-items:center;
    padding:20px 24px;
  }

  .hero-main{
    gap:16px;
  }

  .component-title{
    font-size:1.25rem;
  }

  .hero-stats-mobile{
    display:none;
  }

  .hero-side{
    display:flex;
    flex-direction:row;
    flex-wrap:wrap;
    align-items:center;
    justify-content:flex-end;
    gap:16px;
    min-width:240px;
  }

  .hero-ring{
    display:flex;
    align-items:center;
    justify-content:center;
  }

  .hero-gamification-desktop{
    min-width:220px;
  }
}

/* ===== GAMIFICATION CARDS tweaks ===== */
.gamification-stats{
  display:flex;
  gap:12px;
  flex-wrap:wrap;
  max-width:100%;
}
.stat-card{
  position:relative;
  background:#fff;
  border:1px solid #e5e7eb;
  border-radius:14px;
  padding:12px 14px;
  min-width:140px;
  flex:1 1 auto;
  display:flex;
  align-items:center;
  gap:10px;
  box-shadow:0 6px 24px rgba(0,0,0,.06);
  max-width:100%;
}
@media(min-width:768px){
  .stat-card{
    min-width:150px;
  }
}
.stat-btn{
  cursor:pointer;
  transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease;
}
.stat-btn:hover{
  transform: translateY(-1px);
  box-shadow:0 10px 22px rgba(0,0,0,.08);
  border-color:#cbd5e1;
  background:#f8fafc;
}
.stat-icon{
  width:36px;
  height:36px;
  border-radius:999px;
  background:#f1f5ff;
  display:flex;
  align-items:center;
  justify-content:center;
  flex-shrink:0;
}
.stat-value{
  font-weight:800;
  color:var(--brand);
  line-height:1;
  font-size:1rem;
  word-break:break-word;
}
.stat-label{
  color:#6b7280;
  font-size:.8rem;
  line-height:1.2;
  word-break:break-word;
}
.streak-badge{
  position:absolute;
  top:-10px;
  right:-10px;
  background:#0b1220;
  color:#e6edf6;
  border:1px solid rgba(255,255,255,.14);
  border-radius:999px;
  padding:5px 8px;
  font-size:.72rem;
  font-weight:900;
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

/* ===== GRID DE TAREAS ===== */
.tasks-wrapper{
  display:block;
  max-width:100%;
  overflow-x:hidden;
}

.tasks-grid{
  display:grid;
  grid-template-columns: 1fr;
  gap:14px;
  max-width:100%;
}
@media(min-width:720px){
  .tasks-grid{
    grid-template-columns: repeat(2,minmax(0,1fr));
    gap:16px;
  }
}
@media(min-width:1080px){
  .tasks-grid{
    grid-template-columns: repeat(3,minmax(0,1fr));
    gap:18px;
  }
}

/* ===== CARD DE TAREA ===== */
@keyframes cardIn{
  from{ opacity:0; transform: translateY(8px); }
  to{ opacity:1; transform: translateY(0); }
}
.task-card{
  position:relative;
  background:#fff;
  border:1px solid #e5e7eb;
  border-radius: var(--rad);
  padding: var(--pad);
  box-shadow:0 2px 8px rgba(0,0,0,.04);
  transition: box-shadow .15s ease, transform .15s ease;
  animation: cardIn .35s both;
  cursor:default; /* <- ya no parece todo clickable */
  max-width:100%;
  overflow:hidden;
  transform: none;
  --rx: 0deg;
  --ry: 0deg;
}
@media(min-width:768px){
  .task-card{
    transform: perspective(700px) rotateX(var(--rx, 0)) rotateY(var(--ry, 0));
  }
}
.task-card:hover{
  box-shadow:var(--shadow-card);
}
.task-card.completed{
  background-image:linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%);
  border-color:#8bd48f;
  /* más espacio arriba para que la cinta no se monte en el título */
  padding-top: calc(var(--pad) + 16px);
}
.task-card.completed.shine::before{
  content:"";
  position:absolute;
  inset:0;
  background: linear-gradient(120deg,transparent 0%,rgba(255,255,255,0.4) 15%,transparent 30%);
  transform: translateX(-150%);
  animation: shine 2.2s ease-in-out infinite;
  border-radius: inherit;
  pointer-events:none;
}
@keyframes shine{
  0%{ transform: translateX(-150%);}
  60%{ transform: translateX(150%);}
  100%{ transform: translateX(150%);}
}

/* cinta de completada reposicionada arriba-derecha */
.ribbon-done{
  position:absolute;
  top:8px;
  right:8px;
  background:#16a34a;
  color:#fff;
  padding:3px 8px;
  border-radius:9999px;
  font-size:.7rem;
  font-weight:600;
  box-shadow:0 1px 4px rgba(0,0,0,.12);
  line-height:1.2;
  pointer-events:none;
}

/* fila interna */
.task-row{
  display:flex;
  align-items:flex-start;
  gap:12px;
  flex-wrap:nowrap;
  max-width:100%;
}

.task-icon{
  width:36px;
  height:36px;
  min-width:36px;
  display:grid;
  place-items:center;
  border-radius:10px;
  border:1px solid #e5e7eb;
  background:linear-gradient(135deg,#eef2ff 0%, #e0e7ff 100%);
  color:var(--brand);
  flex-shrink:0;
}
.task-icon.done{
  background:linear-gradient(135deg,#ecfdf5 0%, #dcfce7 100%);
  color:#16a34a;
  border-color:#bbf7d0;
}

/* contenido de la card */
.task-main{
  flex:1;
  min-width:0;
  display:flex;
  flex-direction:column;
  overflow:hidden;
}

/* header + chips */
.task-headerline{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:8px;
  flex-wrap:wrap;
  max-width:100%;
}
.task-title{
  margin:0;
  font-size:1rem;
  font-weight:700;
  color:var(--text-main);
  min-width:0;
  flex:1 1 auto;
  word-wrap:break-word;
  overflow:hidden;
  text-overflow:ellipsis;
  line-height:1.3;
}
.task-chips{
  display:flex;
  gap:6px;
  flex-wrap:wrap;
  flex-shrink:0;
  order:1;
  max-width:100%;
}

.chip{
  display:inline-flex;
  align-items:center;
  gap:6px;
  padding:2px 8px;
  border-radius:9999px;
  font-size:12px;
  border:1px solid;
  transition: transform .12s ease;
  line-height:1.2;
  white-space:nowrap;
}
.chip:hover{ transform: translateY(-1px); }
.chip-q{
  background:#fff7ed;
  color:#c2410c;
  border-color:#fed7aa;
}
.chip-g{
  background:#f5f3ff;
  color:#6d28d9;
  border-color:#ddd6fe;
}

.task-desc{
  margin:4px 0 6px;
  color:#55627a;
  font-size:.9rem;
  line-height:1.3;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
  word-break:break-word;
}

/* info de completado */
.completion-info{
  display:flex;
  align-items:center;
  gap:6px;
  color:#16a34a;
  font-size:.8rem;
  margin:4px 0 2px;
  font-weight:600;
  flex-wrap:wrap;
  word-break:break-word;
}

/* acciones */
.task-actions{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  margin-top:8px;
  max-width:100%;
}
.btn{
  position:relative;
  overflow:hidden;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  flex-shrink:0;
  gap:8px;
  padding:8px 12px;
  border-radius:10px;
  border:1px solid #e5e7eb;
  background:#fff;
  color:#111827;
  font-weight:700;
  font-size:.85rem;
  line-height:1.2;
  cursor:pointer;
  transition: transform .12s ease, box-shadow .15s ease;
  max-width:100%;
  text-align:center;
  word-break:break-word;
  white-space:nowrap;
}
@media(max-width:399px){
  .btn{
    white-space:normal;
  }
}
.btn:active{
  transform: translateY(1px);
}
.btn-ghost{
  background:#ffffff;
}
.btn-dark{
  background:#111827;
  color:#fff;
  border-color:#111827;
}

/* ripple */
.ripple{
  position:absolute;
  border-radius:50%;
  transform: scale(0);
  background: rgba(255,255,255,.6);
  animation: ripple .6s ease-out;
  pointer-events:none;
}
@keyframes ripple{ to{ transform: scale(3); opacity: 0; } }

/* loading & error */
.loading-container,
.error-container{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  padding: 3rem 1.5rem;
  text-align:center;
  color:#666;
}
.loading-spinner{
  width: 36px;
  height: 36px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #1976D2;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: .75rem;
}
@keyframes spin{
  0% { transform: rotate(0deg) }
  100%{ transform: rotate(360deg) }
}

/* no tasks */
.no-tasks{
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:8px;
  padding: 2rem 1rem;
  color:#6b7280;
}
      `}</style>
    </div>
  );
};

export default ComponenteTareas;
