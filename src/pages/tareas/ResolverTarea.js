// src/pages/tareas/ResolverTarea.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useLocation, useOutletContext } from "react-router-dom";
import { useFuncion } from "../../context/FuncionContext";
import { ArrowLeft, Target, CheckCircle, ChevronRight } from "lucide-react";
import PreguntaRenderer from "./renderers/PreguntaRenderer";
import LoadingSpinner from "../../components/LoadingSpinner";
import JuegoRenderer from "./renderers/JuegoRenderer";

/* ===================== Overlay de recompensa con CTA ===================== */
function RewardOverlay({ coins = 0, onBack, onNext, hasNext = false, onClose }) {
  const [particles, setParticles] = React.useState([]);

  React.useEffect(() => {
    const parts = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 120 - 60,
      y: Math.random() * -140 - 60,
      delay: Math.random() * 0.3,
      duration: 0.8 + Math.random() * 0.4,
    }));
    setParticles(parts);
  }, []);

  return (
    <div className="reward-overlay" role="dialog" aria-modal="true" aria-label="Recompensa de la tarea">
      <div className="reward-container">
        {/* Partículas */}
        <div className="reward-particles" aria-hidden>
          {particles.map((p) => (
            <div
              key={p.id}
              className="reward-particle"
              style={{
                "--x": `${p.x}px`,
                "--y": `${p.y}px`,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
              }}
            />
          ))}
        </div>

        {/* Contenido */}
        <div className="reward-content">
          {/* Moneda */}
          <div className="reward-coin-wrapper" aria-hidden>
            <svg className="reward-coin" viewBox="0 0 100 100" width="120" height="120">
              <defs>
                <linearGradient id="coinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffd700" />
                  <stop offset="50%" stopColor="#ffed4e" />
                  <stop offset="100%" stopColor="#ffa500" />
                </linearGradient>
                <filter id="coinGlow">
                  <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <circle cx="50" cy="50" r="45" fill="url(#coinGrad)" filter="url(#coinGlow)" />
              <circle cx="50" cy="50" r="38" fill="none" stroke="#ffa500" strokeWidth="2" opacity="0.6" />
              <text
                x="50"
                y="50"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="32"
                fontWeight="bold"
                fill="#8b4513"
              >
                ₡
              </text>
            </svg>
            <div className="reward-coin-shine" />
          </div>

          {/* Texto */}
          <h2 className="reward-title">¡Tarea Completada!</h2>
          <div className="reward-amount">
            <span className="reward-plus">+</span>
            <span className="reward-value">{coins}</span>
            <span className="reward-label">UTMCoins</span>
          </div>
          <p className="reward-message">
            {coins > 0 ? "¡Sigue así, lo estás haciendo genial! 🎉" : "Ya habías reclamado las monedas de esta tarea."}
          </p>

          {/* Botones */}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
            <button onClick={onBack} className="rt-btn rt-btn-light">
              Volver al Componente
            </button>
            {hasNext && (
              <button onClick={onNext} className="rt-btn rt-btn-primary">
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>

          {/* Cerrar opcional */}
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="rt-btn rt-btn-ghost"
              style={{ position: "absolute", top: 10, right: 10 }}
            >
              ×
            </button>
          )}
        </div>

        {/* Anillos */}
        <div className="reward-rings" aria-hidden>
          <div className="reward-ring" style={{ animationDelay: "0s" }} />
          <div className="reward-ring" style={{ animationDelay: "0.3s" }} />
          <div className="reward-ring" style={{ animationDelay: "0.6s" }} />
        </div>
      </div>
    </div>
  );
}

export default function ResolverTarea() {
  const { codigoCurso, tareaId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { setFooterVisible } = useOutletContext() || {};

  const {
    fetchCourses,
    getCourseStructureStudent,
    isElementCompleted,
    reportTaskCompletion, // {curso_id, tarea_id, answers}
    getTaskSubmission, // {curso_id, tarea_id, answers:[...]}
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [curso, setCurso] = useState(null);
  const [tarea, setTarea] = useState(null);
  const [componentId, setComponentId] = useState(location.state?.componentId ?? null);
  const [nextTask, setNextTask] = useState(null);

  // Estado actividades
  const [activities, setActivities] = useState([]);
  const [queue, setQueue] = useState([]);
  const [results, setResults] = useState({});

  // Control envío/completado
  const hasLoadedRef = useRef(false);
  const sentCompletionRef = useRef(false);
  const [startedAt] = useState(() => new Date());
  const [sending, setSending] = useState(false);

  // Recompensa
  const [showReward, setShowReward] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);

  // Modo navegación
  const navMode = location.state?.mode; // "start" | "review"
  const isReview = navMode === "review";

  /* ==================== normalizadores / comparadores ==================== */
  const toStr = (v) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };
  const norm = (s) => toStr(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  const toArray = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
  const isPlainObject = (x) => x != null && typeof x === "object" && !Array.isArray(x);

  // Normaliza por tipo (para payload)
  const normalizeAnswerByType = (tipo, raw) => {
    const t = (tipo || "").toLowerCase();
    switch (t) {
      case "opcion_multiple":
        if (raw == null || raw === "") return null;
        return Number.isNaN(Number(raw)) ? String(raw) : Number(raw);
      case "seleccion_multiple":
      case "multi_seleccion": {
        const arr = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
        const normArr = [...new Set(arr.map((v) => (Number.isNaN(Number(v)) ? String(v) : Number(v))))];
        normArr.sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
        return normArr;
      }
      case "verdadero_falso":
        return typeof raw === "boolean" ? raw : String(raw).toLowerCase() === "true";
      case "completar":
      case "respuesta_corta":
        return (raw ?? "").toString().trim();
      default:
        return raw ?? null;
    }
  };

  // Comparador
  const compareByType = (tipo_pregunta, expected, respuesta) => {
    const t = (tipo_pregunta || "").toLowerCase();

    if (t === "seleccion_multiple" || t === "multi_seleccion") {
      const exp = Array.isArray(expected?.correctas) ? expected.correctas : Array.isArray(expected) ? expected : [];
      const res = Array.isArray(respuesta) ? respuesta : respuesta == null ? [] : [respuesta];
      const toKey = (v) => (Number.isNaN(Number(v)) ? String(v) : Number(v));
      const A = [...new Set(exp.map(toKey))].sort();
      const B = [...new Set(res.map(toKey))].sort();
      if (A.length === 0) return null;
      if (A.length !== B.length) return false;
      for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return false;
      return true;
    }

    if (t === "opcion_multiple") {
      const exp = expected?.correcta ?? expected;
      if (exp == null || exp === "") return null;
      const left = Number.isNaN(Number(respuesta)) ? String(respuesta) : Number(respuesta);
      const right = Number.isNaN(Number(exp)) ? String(exp) : Number(exp);
      return left === right;
    }

    if (t === "verdadero_falso") {
      const exp = expected?.correcta ?? expected;
      if (typeof exp === "undefined" || exp === null) return null;
      return Boolean(respuesta) === Boolean(exp);
    }

    if (t === "completar") {
      if (isPlainObject(expected) && isPlainObject(respuesta)) {
        const keys = Object.keys(expected);
        if (keys.length === 0) return null;
        return keys.every((k) => norm(respuesta[k]) === norm(expected[k]));
      }
      const expArr = toArray(expected).map(norm).sort();
      const ansArr = toArray(respuesta).map(norm).sort();
      if (expArr.length === 0) return null;
      if (expArr.length !== ansArr.length) return false;
      return expArr.every((v, i) => v === ansArr[i]);
    }

    if (t === "respuesta_corta") {
      const opts = toArray(expected).map(norm).filter(Boolean);
      if (opts.length === 0) return null;
      return opts.includes(norm(respuesta));
    }

    if (expected == null || expected === "") return null;
    return norm(respuesta) === norm(expected);
  };

  // Payload
  const buildSubmissionPayload = (cursoId, tareaIdNum, acts, resMap) => {
     const qActs = acts.filter((a) => a.tipo_actividad === "pregunta");
     const answers = qActs.map((a) => {
      const r = resMap[a.id] || {};
      const tipo = r?.meta?.tipo_pregunta || a?.tipo_pregunta || a?.tipo || "pregunta";
      const rawAnswer = r?.answer ?? null;
      const respuesta = normalizeAnswerByType(tipo, rawAnswer);
      const rawId = a.estructura_pregunta_id ?? a.id;
      const actividad_id =
        typeof rawId === "number" ? rawId : Number.isFinite(Number(rawId)) ? Number(rawId) : String(rawId);

      return {
        actividad_id,
        tipo_pregunta: tipo,
        respuesta,
        puntos: r?.meta?.puntos ?? a?.puntos ?? 1,
        explicacion: r?.meta?.explicacion ?? a?.explicacion ?? null,
      };
    });

    if (answers.length) {
   return { curso_id: Number(cursoId), tarea_id: Number(tareaIdNum), answers };
 }
 // 👉 Solo hay juegos: usa el shape “completo”
 const gActs = acts.filter((a) => a.tipo_actividad === "juego");
 const actividades = gActs.map((a) => {
   const r = resMap[a.id] || {};
   return { id: a.id, tipo: "juego", correct: !!r.correct, attempts: 1 };
 });
 return { curso_id: Number(cursoId), tarea_id: Number(tareaIdNum), actividades };
  };

  /* ========================== helpers de estructura ========================== */
  const collectTaskActivities = useCallback((tareaObj) => {
    if (!tareaObj) return [];
    const childActs = Array.isArray(tareaObj.children)
      ? tareaObj.children.filter((ch) => ch?.tipo === "actividad")
      : [];
    if (childActs.length > 0) {
      return childActs.map((a) => ({
        ...a,
        tipo: "actividad",
        tipo_actividad: a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta"),
        _label: a.tipo_actividad === "juego" ? "Juego" : "Pregunta",
      }));
    }
    const list = [];
    if (Array.isArray(tareaObj.preguntas)) {
      tareaObj.preguntas.forEach((p, idx) => {
        list.push({
          ...p,
          id: p.id ?? `pregunta-${tareaObj.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "pregunta",
          parent_id: tareaObj.id,
          _label: "Pregunta",
        });
      });
    }
    if (Array.isArray(tareaObj.juegos)) {
      tareaObj.juegos.forEach((g, idx) => {
        list.push({
          ...g,
          id: g.id ?? `juego-${tareaObj.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "juego",
          parent_id: tareaObj.id,
          _label: "Juego",
        });
      });
    }
    return list;
  }, []);

  const findComponentIdForTask = useCallback((struct, tid) => {
    for (const n of struct) {
      for (const m of n.children || []) {
        for (const comp of m.children || []) {
          if ((comp.children || []).some((t) => String(t.id) === String(tid))) {
            return comp.id;
          }
        }
      }
    }
    return null;
  }, []);

  /* ============================== derivados ============================== */
  const total = activities.length;
  const correctCount = useMemo(() => Object.values(results).filter((r) => r.correct).length, [results]);
  const done = total > 0 && correctCount === total;

  const questionCount = useMemo(
    () => activities.filter((a) => a.tipo_actividad === "pregunta").length,
    [activities]
  );
  const gameCount = useMemo(() => activities.filter((a) => a.tipo_actividad === "juego").length, [activities]);
  const pct = total ? Math.round((correctCount / total) * 100) : 0;

  /* ====================== envío al completar (sin fallback local) ====================== */
  const sendTaskCompletion = useCallback(async () => {
    if (!curso || !tarea || !reportTaskCompletion) return;

    const finishedAt = new Date();
    const answersPayload = buildSubmissionPayload(curso.id, tarea.id, activities, results);

    const metaWrap = {
      ...answersPayload,
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),
      meta: { from: "ResolverTarea.jsx", user_agent: navigator?.userAgent ?? "" },
    };

    const r = await reportTaskCompletion(metaWrap); // debe ser 2xx si el backend confirma
    sentCompletionRef.current = true;
    return r;
  }, [curso, tarea, activities, results, reportTaskCompletion, startedAt]);

  // Normaliza opciones
  const extractOptions = (a) => {
    let op = a?.opciones;
    if (typeof op === "string") {
      try {
        op = JSON.parse(op);
      } catch {}
    }
    if (Array.isArray(op)) return op;
    if (Array.isArray(op?.opciones)) return op.opciones;
    if (Array.isArray(op?.options)) return op.options;
    if (Array.isArray(op?.items)) return op.items;
    return [];
  };

  const toId = (v) => (Number.isNaN(Number(v)) ? String(v) : Number(v));

  const optionTextMap = (a) => {
    const list = extractOptions(a);
    const map = new Map();
    list.forEach((it, idx) => {
      const id = toId(it?.id ?? idx + 1);
      const texto = it?.texto ?? it?.label ?? String(it?.value ?? "");
      map.set(id, texto);
    });
    return map;
  };

  const toDisplay = (tipo, value, a) => {
    const t = (tipo || "").toLowerCase();
    const map = optionTextMap(a);
    const join = (arr) => arr.filter(Boolean).join(", ");

    if (t === "verdadero_falso") {
      if (typeof value === "boolean") return value ? "Verdadero" : "Falso";
      const s = String(value).toLowerCase();
      if (s === "true") return "Verdadero";
      if (s === "false") return "Falso";
      return String(value ?? "—");
    }

    if (t === "opcion_multiple") {
      const id = toId(value?.correcta ?? value);
      return map.get(id) ?? String(value ?? "—");
    }

    if (t === "seleccion_multiple" || t === "multi_seleccion") {
      const arr = Array.isArray(value?.correctas)
        ? value.correctas
        : Array.isArray(value)
        ? value
        : value == null
        ? []
        : [value];
      const labels = arr.map((v) => map.get(toId(v)) ?? String(v));
      return labels.length ? join(labels) : "—";
    }

    if (t === "completar" || t === "respuesta_corta") {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        try {
          return JSON.stringify(value);
        } catch {
          return String(value);
        }
      }
      if (Array.isArray(value)) return join(value.map(String));
      return String(value ?? "—");
    }

    return String(value ?? "—");
  };

  // Envía al completar y re-consulta submission para dejarla “resuelta”
  useEffect(() => {
    if (!done || isReview) return;
    if (sentCompletionRef.current) return;
    if (!curso || !tarea) return;

    (async () => {
      try {
        setSending(true);

        // 1) Reportar
        const result = await sendTaskCompletion();

        // 2) Re-consultar submission para poblar revisión y marcarla resuelta (sin local)
        if (getTaskSubmission) {
          try {
            const submission = await getTaskSubmission(curso.id, Number(tareaId));
            if (Array.isArray(submission?.answers) && submission.answers.length) {
              const map = {};
              activities.forEach((a) => {
                const s =
                  submission.answers.find(
                    (x) => Number(x.actividad_id) === Number(a.estructura_pregunta_id ?? a.id)
                  ) || {};

                const tipo = s.tipo_pregunta ?? a.tipo_pregunta;
                const expected = s.expected ?? a.expected ?? null;
                const respuesta = s.respuesta ?? a.respuesta ?? null;

                const expectedText = toDisplay(tipo, expected, a);
                const answerText = toDisplay(tipo, respuesta, a);

                const correct = compareByType(tipo, expected, respuesta);

                map[a.id] = {
                  correct: !!correct,
                  attempts: 1,
                  answer: respuesta,
                  answerText,
                  expected,
                  expectedText,
                  meta: {
                    tipo_pregunta: tipo,
                    puntos: s.puntos ?? a.puntos ?? 1,
                    explicacion: s.explicacion ?? a.explicacion ?? "",
                  },
                };
              });

              setResults(map);
              setQueue([]); // ya no hay pendientes
            }
          } catch (e) {
            console.warn("No se pudo actualizar la revisión con getTaskSubmission:", e);
          }
        }

        // 3) Mostrar animación solo si backend reportó monedas y (si aplica) primera_vez
        const coins =
          (typeof result?.utmcoins_ganadas === "number" && result.utmcoins_ganadas) ||
          (typeof result?.coins === "number" && result.coins) ||
          (typeof result?.utmcoins === "number" && result.utmcoins) ||
          0;

        const firstTime =
          typeof result?.primera_vez === "boolean"
            ? result.primera_vez
            : (typeof result?.first_time === "boolean" ? result.first_time : true);

        if (coins > 0 && firstTime) {
          setCoinsEarned(coins);
          setShowReward(true);
        }
      } catch (e) {
        console.error("Error al reportar finalización:", e);
      } finally {
        setSending(false);
      }
    })();
  }, [done, isReview, curso, tarea, sendTaskCompletion, getTaskSubmission, activities, tareaId]);

  /* ============================ carga inicial ============================ */
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    (async () => {
      setLoading(true);
      try {
        const courseData = await fetchCourses({ search: codigoCurso });
        const foundCourse = courseData.courses.find((c) => c.codigo_curso === codigoCurso);
        if (!foundCourse) throw new Error("Curso no encontrado");

        setCurso(foundCourse);

        const structureData = await getCourseStructureStudent(foundCourse.id);
        const struct = structureData.structure || [];

        const tid = isNaN(Number(tareaId)) ? tareaId : Number(tareaId);
        const tareaNode = struct
          .flatMap((n) => n.children || [])
          .flatMap((m) => m.children || [])
          .flatMap((comp) => comp.children || [])
          .find((t) => String(t.id) === String(tid) && t.tipo === "tarea");

        if (!tareaNode) throw new Error("Tarea no encontrada");

        setTarea(tareaNode);
        const acts = collectTaskActivities(tareaNode);
        setActivities(acts);

        const compId = findComponentIdForTask(struct, tid);
        setComponentId(compId);

        // siguiente tarea en mismo componente
        let next = null;
        try {
          const compNode = struct
            .flatMap((n) => n.children || [])
            .flatMap((m) => m.children || [])
            .find((c) => c.id === compId);
          const tareasList = (compNode?.children || []).filter((t) => t.tipo === "tarea");
          const idx = tareasList.findIndex((t) => String(t.id) === String(tid));
          if (idx >= 0 && idx + 1 < tareasList.length) {
            next = tareasList[idx + 1];
          }
        } catch {}
        setNextTask(next);

        if (isReview && getTaskSubmission) {
          try {
            const submission = await getTaskSubmission(foundCourse.id, Number(tareaId));
            if (Array.isArray(submission?.answers) && submission.answers.length) {
              const map = {};
              acts.forEach((a) => {
                const s =
                  submission.answers.find(
                    (x) => Number(x.actividad_id) === Number(a.estructura_pregunta_id ?? a.id)
                  ) || {};

                const tipo = s.tipo_pregunta ?? a.tipo_pregunta;
                const expected = s.expected ?? a.expected ?? null;
                const respuesta = s.respuesta ?? a.respuesta ?? null;

                const expectedText = toDisplay(tipo, expected, a);
                const answerText = toDisplay(tipo, respuesta, a);

                const correct = compareByType(tipo, expected, respuesta);

                map[a.id] = {
                  correct: !!correct,
                  attempts: 1,
                  answer: respuesta,
                  answerText,
                  expected,
                  expectedText,
                  meta: {
                    tipo_pregunta: tipo,
                    puntos: s.puntos ?? a.puntos ?? 1,
                    explicacion: s.explicacion ?? a.explicacion ?? "",
                  },
                };
              });

              setResults(map);
              setQueue([]); // review
              setLoading(false);
              return;
            }
          } catch (e) {
            console.error("Error cargando review:", e);
          }
        }

        // No review o sin submission
        const init = {};
        acts.forEach((a) => {
          init[a.id] = {
            correct: !!isElementCompleted?.(foundCourse.id, a.id),
            attempts: 0,
            answer: null,
          };
        });
        const initialQueue = acts
          .map((a, idx) => ({ a, idx }))
          .filter(({ a }) => !init[a.id].correct)
          .map(({ idx }) => idx);

        setResults(init);
        setQueue(initialQueue);
      } catch (e) {
        // silencioso
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoCurso, tareaId, isReview]);

  /* ===================== Footer: mostrar/ocultar ===================== */
  useEffect(() => {
    if (!setFooterVisible) return;
    if (loading) setFooterVisible(false);
  }, [loading, setFooterVisible]);

  useEffect(() => {
    if (!setFooterVisible) return;
    if (loading) return;

    const container = document.querySelector(".rt-root") || document.body;

    const assess = () => {
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      setFooterVisible(docH > winH + 1);
    };

    const raf = requestAnimationFrame(() => setTimeout(assess, 0));
    assess();

    window.addEventListener("resize", assess);

    let ro;
    if ("ResizeObserver" in window) {
      ro = new ResizeObserver(assess);
      ro.observe(container);
    }

    const imgs = Array.from(document.images);
    const onImgLoad = () => assess();
    imgs.forEach((img) => {
      if (!img.complete) img.addEventListener("load", onImgLoad);
    });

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
      imgs.forEach((img) => img.removeEventListener("load", onImgLoad));
    };
  }, [loading, activities.length, queue.length, results, sending, isReview, setFooterVisible]);

  useEffect(() => () => { setFooterVisible?.(true); }, [setFooterVisible]);

  /* ============================== interacción ============================== */
  const currentIndex = queue[0] ?? null;
  const currentActivity = currentIndex != null ? activities[currentIndex] : null;

  const goNext = useCallback(() => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      return [...rest, head];
    });
  }, []);
  const skipQuestion = goNext;

  const handleResult = useCallback(
    (res) => {
      if (isReview) return;
      if (currentIndex == null || !currentActivity) return;

      const isObj = typeof res === "object" && res !== null;
      const isCorrect = isObj ? !!res.correct : !!res;
      const answer = isObj ? res.answer ?? null : results[currentActivity.id]?.answer ?? null;
      const meta = isObj ? res.meta ?? null : results[currentActivity.id]?.meta ?? null;

      setResults((prev) => ({
        ...prev,
        [currentActivity.id]: {
          correct: prev[currentActivity.id]?.correct || isCorrect,
          attempts: (prev[currentActivity.id]?.attempts ?? 0) + 1,
          answer,
          meta,
        },
      }));

      if (isCorrect) {
        setQueue((prevQueue) => {
          if (prevQueue.length === 0) return prevQueue;
          const [head, ...rest] = prevQueue;
          return rest;
        });
      }
    },
    [currentIndex, currentActivity, results, isReview]
  );

  const restartAll = useCallback(() => {
    if (isReview) return;
    const init = {};
    activities.forEach((a) => {
      init[a.id] = { correct: false, attempts: 0, answer: null, meta: null };
    });
    setResults(init);
    setQueue(activities.map((_, idx) => idx));
    sentCompletionRef.current = false;
  }, [activities, isReview]);

  const handleBackToComponent = useCallback(async () => {
    if (!isReview && done && !sentCompletionRef.current && curso && tarea) {
      try {
        setSending(true);
        await sendTaskCompletion();
      } finally {
        setSending(false);
      }
    }
    if (componentId) navigate(`/curso/${codigoCurso}/tarea/${componentId}`, { replace: true });
    else navigate(-1);
  }, [navigate, codigoCurso, componentId, done, curso, tarea, sendTaskCompletion, isReview]);

  const handleReview = () => {
    navigate(location.pathname, { state: { mode: "review" } });
  };

  const handleGoNextTask = useCallback(async () => {
    if (isReview || !nextTask) return;
    try {
      if (done && !sentCompletionRef.current && curso && tarea) {
        setSending(true);
        await sendTaskCompletion();
      }
    } finally {
      setSending(false);
    }
    const targetUrl = `/curso/${codigoCurso}/tarea/${nextTask.id}/resolver`;
    window.location.assign(targetUrl);
  }, [isReview, nextTask, done, curso, tarea, sendTaskCompletion, codigoCurso]);

  /* ============================== Render ============================== */
  if (loading) return <LoadingSpinner message="Cargando tarea…" />;

  if (!curso || !tarea) {
    return (
      <div className="rt-root rt-center">
        <span className="rt-dim">No se pudo cargar la tarea.</span>
        {RT_STYLES}
      </div>
    );
  }

  return (
    <div className="rt-root">
      {RT_STYLES}

      <div className="rt-container">
        {/* Sidebar Derecha */}
        <aside className="rt-sidebar">
          {/* Topbar / Volver */}
          <div className="rt-topbar">
            <button onClick={handleBackToComponent} disabled={sending} className="rt-btn rt-btn-ghost">
              <ArrowLeft size={16} /> {sending ? "Guardando…" : "Volver"}
            </button>
          </div>

          {/* Info tarea */}
          <div className="rt-card rt-pop">
            <div className="rt-eyebrow">Tarea</div>
            <h2 className="rt-title">
              {tarea.nombre}
              {isReview ? " — Revisión" : ""}
            </h2>
            {tarea.descripcion && <p className="rt-desc">{tarea.descripcion}</p>}
          </div>

          {/* Progreso */}
          <div className="rt-card">
            <div className="rt-row rt-row-gap">
              <div className="rt-row rt-row-gap">
                <Target size={16} />
                <strong>{correctCount}</strong>
                <span className="rt-dim">/ {total} {isReview ? "contestadas" : "correctas"}</span>
              </div>
              <div className={`rt-badge ${done ? "rt-badge-success" : ""}`}>{pct}%</div>
            </div>

            <div className="rt-progress">
              <div className="rt-progress-bar" style={{ width: `${pct}%` }} />
              <div className="rt-progress-stripes" />
            </div>

            {/* Dots */}
            <div className="rt-dots">
              {activities.map((a, i) => {
                const r = results[a.id] || { correct: false };
                const isCurrent = !isReview && i === (queue[0] ?? null);
                return (
                  <div
                    key={a.id}
                    title={`${a._label ?? "Actividad"} #${i + 1} - ${r.correct ? "Correcta" : "Pendiente"}`}
                    className={`rt-dot ${r.correct ? "rt-dot-ok" : ""} ${isCurrent ? "rt-dot-current" : ""}`}
                  />
                );
              })}
            </div>
          </div>

          {/* KPIs y Siguiente */}
          <div className="rt-grid-2">
            <div className="rt-kpi rt-kpi-blue">
              <div className="rt-kpi-label">Preguntas</div>
              <div className="rt-kpi-value">{questionCount}</div>
            </div>
            <div className="rt-kpi rt-kpi-purple">
              <div className="rt-kpi-label">Juegos</div>
              <div className="rt-kpi-value">{gameCount}</div>
            </div>

            {done && nextTask && !isReview && (
              <button onClick={handleGoNextTask} className="rt-btn rt-btn-primary" style={{ marginTop: 10 }}>
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>
        </aside>

        {/* Contenido */}
        <main className="rt-main">
          {!isReview ? (
            done ? (
              <div className="rt-done">
                <CheckCircle size={36} />
                <h3>¡Tarea completada!</h3>
                <p>Todas las actividades fueron respondidas correctamente.</p>
                <div className="rt-buttons">
                  <button onClick={handleBackToComponent} className="rt-btn rt-btn-light">
                    Volver al Componente
                  </button>
                  <button onClick={() => handleReview()} className="rt-btn rt-btn-primary">
                    Revisar
                  </button>
                </div>
              </div>
            ) : currentActivity ? (
              <ActivityRunner key={currentActivity.id} activity={currentActivity} onResult={handleResult} onSkip={skipQuestion} />
            ) : (
              <div className="rt-center rt-dim">Cargando actividad…</div>
            )
          ) : (
            <ReviewAnswers activities={activities} results={results} />
          )}
        </main>
      </div>

      {/* Overlay de recompensa con CTAs */}
      {showReward && (
        <RewardOverlay
          coins={coinsEarned}
          onBack={handleBackToComponent}
          onNext={handleGoNextTask}
          hasNext={!!nextTask && !isReview}
          onClose={() => setShowReward(false)}
        />
      )}
    </div>
  );
}

/* ================= Renderers puente ================= */
function ActivityRunner({ activity, onResult, onSkip }) {
  const isGame = activity?.tipo_actividad === "juego";
  const isQuestion = activity?.tipo_actividad === "pregunta";

  if (isGame) {
    return <JuegoRenderer game={activity} onResult={onResult} />;
  }

  if (isQuestion) {
    return <PreguntaRenderer question={activity} onResult={onResult} onSkip={onSkip} />;
  }

  return (
    <div className="rt-fallback">
      <div className="rt-eyebrow">Actividad</div>
      <h3 className="rt-title-sm">{activity?.nombre || "Actividad"}</h3>
      <p className="rt-desc">Renderer pendiente de implementar.</p>
      <div className="rt-buttons">
        <button onClick={() => onResult(true)} className="rt-btn rt-btn-success">
          Marcar Correcto
        </button>
        <button onClick={() => onResult(false)} className="rt-btn rt-btn-light">
          Marcar Incorrecto
        </button>
      </div>
    </div>
  );
}

function ReviewAnswers({ activities, results }) {
  const formatValue = (v) => {
    if (v == null || v === "") return "—";
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "object") {
      try {
        return JSON.stringify(v);
      } catch {
        return String(v);
      }
    }
    return String(v);
  };

  return (
    <div className="rt-review">
      {activities.map((a, idx) => {
        const r = results[a.id] || {};
        const showAnswer = r.answerText ?? formatValue(r.answer);
        const showExpected = r.expectedText ?? formatValue(r.expected);

        return (
          <div key={a.id} className={`rt-card rt-review-card ${r.correct ? "rt-review-ok" : ""}`}>
            <div className="rt-row rt-row-between">
              <strong>
                Actividad {idx + 1}: {a.titulo || a.nombre || a.tipo_actividad}
              </strong>
              {r.correct && <span className="rt-dot rt-dot-ok" />}
            </div>

            <div className="rt-review-grid">
              <div>
                <div className="rt-eyebrow">Tu respuesta</div>
                <div>{showAnswer}</div>
              </div>
              <div>
                <div className="rt-eyebrow">Respuesta correcta</div>
                <div>{showExpected}</div>
              </div>

              {r.meta?.explicacion && (
                <div className="rt-explain">
                  <div className="rt-eyebrow">Explicación</div>
                  <div className="rt-dim">{r.meta.explicacion}</div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ============================= Estilos locales ============================= */
const RT_STYLES = (
  <style>{`
  :root {
    --rt-bg: #313131ff;
    --rt-card: #09230c7c;
    --rt-card-2: #09230c86;
    --rt-border: rgba(255,255,255,.08);
    --rt-text: #e5e7eb;
    --rt-dim: #9ca3af;
    --rt-primary: #6366f1;
    --rt-primary-2: #8b5cf6;
    --rt-green: #10b981;
    --rt-amber: #f59e0b;
    --rt-blue: #3b82f6;
    --rt-purple: #a855f7;
    --rt-gradient:
    radial-gradient(1200px 600px at 10% -10%, rgba(99, 241, 111, 0.25), transparent 60%),
    radial-gradient(900px 500px at 100% 10%, rgba(88, 238, 7, 0.18), transparent 60%),
    var(--rt-bg);
  }

  .rt-root {
    min-height: calc(100vh - var(--footer-h, 0px));
    padding: 14px 16px;
    background: radial-gradient(1200px 600px at 10% -10%, rgba(99, 241, 111, 0.25), transparent 60%),
                radial-gradient(900px 500px at 100% 10%, rgba(88, 238, 7, 0.18), transparent 60%),
                var(--rt-bg);
    color: var(--rt-text);
    display: flex; flex-direction: column;
  }
  .rt-center { display:flex; align-items:center; justify-content:center; }
  .rt-dim { color: var(--rt-dim); }

 .rt-container {
  max-width: 1280px; width: 100%; margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  column-gap: clamp(16px, 2.2vw, 28px);
  row-gap: 16px;
  align-items: start;
  flex: 1 1 auto; min-height: 0;
}

.rt-main {
  grid-column: 1;
  grid-row: 1;
  border: 1px solid var(--rt-border);
  background: linear-gradient(180deg, rgba(255,255,255,.02), rgba(255,255,255,.01));
  border-radius: 14px; padding: 14px;
  min-height: 0;
  min-width: 0;
}

.rt-sidebar {
  grid-column: 2;
  grid-row: 1;
  position: sticky; top: 10px;
  align-self: start;
  display: grid; gap: 12px; height: fit-content;
  margin-left: 15px;
  transition: transform .2s ease, opacity .2s ease;
}

  .rt-topbar { display:flex; justify-content:flex-start; }

  .rt-card { border: 1px solid var(--rt-border); background: var(--rt-card); border-radius: 14px; padding: 14px; }
  .rt-pop { position: relative; overflow: hidden; }
  .rt-pop:before{ content:""; position:absolute; inset: -1px; border-radius: 16px; background: radial-gradient(400px 120px at -20% -20%, rgba(99,102,241,.25), transparent 60%); pointer-events:none; }

  .rt-title { margin: 6px 0 4px 0; font-size: 18px; font-weight: 800; letter-spacing:.2px; }
  .rt-title-sm { margin: 6px 0 4px 0; font-size: 16px; font-weight: 700; }
  .rt-eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: .12em; color: var(--rt-dim); }
  .rt-desc { margin: 6px 0 0 0; color: var(--rt-dim); }

  .rt-row { display:flex; align-items:center; gap: 8px; }
  .rt-row-between { display:flex; align-items:center; justify-content:space-between; gap: 8px; }
  .rt-row-gap { gap: 8px; }

  .rt-badge { padding: 4px 10px; border-radius: 999px; border:1px solid var(--rt-border); background: rgba(255,255,255,.04); font-weight:700; font-size:12px; }
  .rt-badge-success { background: rgba(16,185,129,.15); border-color: rgba(16,185,129,.3); }

  .rt-progress { position: relative; height: 10px; border-radius: 999px; overflow: hidden; border:1px solid var(--rt-border); background: linear-gradient(180deg, #0e200bff, #1b1b1bff); margin-top: 10px; }
  .rt-progress-bar { position:absolute; inset:0; width:0; background: linear-gradient(90deg, var(--rt-primary), var(--rt-primary-2)); animation: rtGrow .45s ease; }
  .rt-progress-stripes { position:absolute; inset:0; background-size: 20px 20px; background-image: linear-gradient(45deg, rgba(255,255,255,.08) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.08) 50%, rgba(255,255,255,.08) 75%, transparent 75%, transparent); mix-blend-mode: overlay; animation: rtMove 1.2s linear infinite; pointer-events:none; }

  .rt-dots { display:flex; flex-wrap:wrap; gap: 6px; margin-top: 12px; }
  .rt-dot { width: 12px; height: 12px; border-radius: 999px; background: #1f2937; border:1px solid var(--rt-border); }
  .rt-dot-ok { background: var(--rt-green); box-shadow: 0 0 0 2px rgba(16,185,129,.15); }
  .rt-dot-current { outline:2px solid var(--rt-blue); box-shadow: 0 0 0 2px rgba(147,197,253,.35); }

  .rt-grid-2 { display:grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .rt-kpi { border: 1px solid var(--rt-border); border-radius: 12px; padding: 10px; background: var(--rt-card-2); }
  .rt-kpi-label { font-size: 11px; color: var(--rt-dim); letter-spacing:.08em; text-transform:uppercase; }
  .rt-kpi-value { font-size: 22px; font-weight: 800; }
  .rt-kpi-blue { box-shadow: inset 0 0 0 1px rgba(59,130,246,.12); }
  .rt-kpi-purple { box-shadow: inset 0 0 0 1px rgba(168,85,247,.12); }

  .rt-btn { position:relative; overflow:hidden; display:inline-flex; align-items:center; gap:8px; padding:8px 12px; border-radius:10px; border:1px solid var(--rt-border); cursor:pointer; font-weight:700; }
  .rt-btn svg { flex: 0 0 auto; }
  .rt-btn-primary { background: linear-gradient(90deg, var(--rt-primary), var(--rt-primary-2)); color:#fff; border:none; box-shadow: 0 10px 24px rgba(99,102,241,.18); }
  .rt-btn-primary:hover{ transform: translateY(-1px); filter: brightness(1.03); }
  .rt-btn-success { background: var(--rt-green); color:#00110a; border:none; }
  .rt-btn-light { background: rgba(255,255,255,.06); color:#fff; }
  .rt-btn-ghost { background: rgba(255,255,255,.04); color:#fff; }

  .rt-done { border: 1px solid var(--rt-border); background: radial-gradient(600px 200px at -10% -40%, rgba(16,185,129,.18), transparent 60%), var(--rt-card); border-radius: 16px; padding: 20px; text-align:center; display:grid; place-items:center; gap: 8px; }
  .rt-buttons { display:flex; gap: 10px; justify-content:center; flex-wrap:wrap; margin-top: 4px; }

  .rt-fallback { border: 1px solid var(--rt-border); background: var(--rt-card); border-radius: 16px; padding: 16px; }

  .rt-review { display: grid; gap: 12px; }
  .rt-review-card { transition: transform .15s ease; }
  .rt-review-card:hover{ transform: translateY(-1px); }
  .rt-review-grid { display:grid; gap:8px; grid-template-columns: 1fr; }
  .rt-explain { border-top: 1px dashed var(--rt-border); padding-top: 8px; }
  .rt-review-ok { box-shadow: inset 0 0 0 1px rgba(16,185,129,.18); }

 @media (max-width: 900px){
  .rt-container { grid-template-columns: 1fr; }
  .rt-main, .rt-sidebar {
    grid-column: 1;
    grid-row: auto;
  }
  .rt-sidebar { position: static; }
}

  /* Animaciones */
  @keyframes rtGrow { from { width:0 } to { width: var(--rt-pct,100%) } }
  @keyframes rtMove { 0%{ background-position:0 0 } 100%{ background-position:40px 0 } }

  html, body{
    height: 100%;
    margin: 0;
    background: var(--rt-gradient);
    background-attachment: fixed;
  }

  #root, .app{
    min-height: 100%;
    background: transparent;
  }

  /* ===== Overlay de recompensa ===== */
.reward-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at center, rgba(16, 185, 129, 0.15), transparent 70%),
              rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  animation: rewardFadeIn 0.3s ease;
}

.reward-container {
  position: relative;
  width: min(90vw, 420px);
  padding: 3rem 2rem;
  background: linear-gradient(135deg, #0a1f0d 0%, #1a3a1f 100%);
  border: 2px solid rgba(16, 185, 129, 0.3);
  border-radius: 24px;
  box-shadow: 
    0 25px 50px rgba(0, 0, 0, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    0 0 60px rgba(16, 185, 129, 0.3);
  animation: rewardBounceIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.reward-content {
  position: relative;
  z-index: 2;
  text-align: center;
}

/* Moneda animada */
.reward-coin-wrapper {
  position: relative;
  display: inline-block;
  margin-bottom: 1.5rem;
  animation: rewardCoinFloat 1.5s ease-in-out infinite;
}

.reward-coin {
  display: block;
  filter: drop-shadow(0 10px 30px rgba(255, 215, 0, 0.4));
  animation: rewardCoinRotate 3s linear infinite;
}

.reward-coin-shine {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, 
    transparent 0%, 
    rgba(255, 255, 255, 0.6) 50%, 
    transparent 100%);
  border-radius: 50%;
  animation: rewardShine 2s ease-in-out infinite;
  pointer-events: none;
}

/* Textos */
.reward-title {
  margin: 0 0 1rem 0;
  font-size: 2rem;
  font-weight: 900;
  background: linear-gradient(135deg, #10b981, #34d399);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.reward-amount {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  font-size: 3rem;
  font-weight: 900;
  color: #ffd700;
  text-shadow: 0 0 20px rgba(255, 215, 0, 0.6);
}

.reward-plus {
  font-size: 2rem;
  opacity: 0.8;
}

.reward-value {
  font-size: 4rem;
  letter-spacing: -0.02em;
}

.reward-label {
  font-size: 1.2rem;
  color: #34d399;
  font-weight: 700;
  margin-left: 0.25rem;
}

.reward-message {
  margin: 0;
  color: #9ca3af;
  font-size: 1rem;
}

/* Partículas flotantes */
.reward-particles {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 24px;
  pointer-events: none;
}

.reward-particle {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 8px;
  height: 8px;
  background: radial-gradient(circle, #ffd700, #ffa500);
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(255, 215, 0, 0.8);
  animation: rewardParticleRise forwards;
  transform: translateX(var(--x)) translateY(var(--y));
  opacity: 0;
}

/* Anillos */
.reward-rings {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.reward-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 100px;
  height: 100px;
  margin: -50px 0 0 -50px;
  border: 3px solid rgba(16, 185, 129, 0.6);
  border-radius: 50%;
  animation: rewardRingExpand 2s ease-out infinite;
}

/* Animaciones */
@keyframes rewardFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes rewardBounceIn {
  0% { opacity: 0; transform: scale(0.3) rotate(-10deg); }
  50% { transform: scale(1.05) rotate(2deg); }
  70% { transform: scale(0.95) rotate(-1deg); }
  100% { opacity: 1; transform: scale(1) rotate(0); }
}
@keyframes rewardCoinFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-15px); } }
@keyframes rewardCoinRotate { 0% { transform: rotateY(0deg); } 100% { transform: rotateY(360deg); } }
@keyframes rewardShine {
  0% { transform: translateX(-200%) rotate(45deg); opacity: 0; }
  50% { opacity: 1; }
  100% { transform: translateX(200%) rotate(45deg); opacity: 0; }
}
@keyframes rewardParticleRise {
  0% { opacity: 0; transform: translateX(var(--x)) translateY(0) scale(0); }
  10% { opacity: 1; }
  100% { opacity: 0; transform: translateX(var(--x)) translateY(var(--y)) scale(1.5); }
}
@keyframes rewardRingExpand { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(3); opacity: 0; } }
  `}</style>
);
