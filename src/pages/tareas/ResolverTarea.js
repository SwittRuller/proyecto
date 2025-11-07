"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useParams,
  useNavigate,
  useLocation,
  useOutletContext,
} from "react-router-dom";
import { useFuncion } from "../../context/FuncionContext";
import { ArrowLeft, Target, CheckCircle, ChevronRight, Wand2, Coins as CoinsIcon } from "lucide-react";
import PreguntaRenderer from "./renderers/PreguntaRenderer";
import LoadingSpinner from "../../components/LoadingSpinner";
import JuegoRenderer from "./renderers/JuegoRenderer";
import ConfirmExitModal from "../../components/ConfirmExitModal";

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
    <div
      className="reward-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Recompensa de la tarea"
    >
      <div className="reward-container">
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

        <div className="reward-content">
          <div className="reward-coin-wrapper" aria-hidden>
            <svg
              className="reward-coin"
              viewBox="0 0 100 100"
              width="120"
              height="120"
            >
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
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="url(#coinGrad)"
                filter="url(#coinGlow)"
              />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#ffa500"
                strokeWidth="2"
                opacity="0.6"
              />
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

          <h2 className="reward-title">¡Tarea Completada!</h2>

          <div className="reward-amount">
            <span className="reward-plus">+</span>
            <span className="reward-value">{coins}</span>
            <span className="reward-label">UTMCoins</span>
          </div>

          <p className="reward-message">
            {coins > 0
              ? "¡Sigue así, lo estás haciendo genial! 🎉"
              : "Ya habías reclamado las monedas de esta tarea."}
          </p>

          <div className="rt-buttons" style={{ marginTop: 16 }}>
            <button onClick={onBack} className="rt-btn rt-btn-light">
              Volver al Componente
            </button>
            {hasNext && (
              <button
                onClick={onNext}
                className="rt-btn rt-btn-primary rt-btn-inline"
              >
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>

          {onClose && (
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="rt-btn rt-btn-ghost reward-close-btn"
            >
              ×
            </button>
          )}
        </div>

        <div className="reward-rings" aria-hidden>
          <div className="reward-ring" style={{ animationDelay: "0s" }} />
          <div className="reward-ring" style={{ animationDelay: "0.3s" }} />
          <div className="reward-ring" style={{ animationDelay: "0.6s" }} />
        </div>
      </div>
    </div>
  );
}

/* ===================== Modal bonito de compra de Comodín ===================== */
function BuyComodinModal({
  open,
  item,
  coinsNow = 0,
  onCancel,
  onConfirm,
  confirming = false,
  canBuy = false,
}) {
  if (!open || !item) return null;

  const price = Number(item.price || 0);
  const after = Math.max(0, coinsNow - price);

  return (
    <div className="buy-overlay" role="dialog" aria-modal="true" aria-label="Comprar comodín">
      <div className="buy-card">
        <div className="buy-ribbon">
          <span className="buy-coin">₡</span>
          <span>Compra de Comodín</span>
        </div>

        <div className="buy-iconWrap" aria-hidden>
          <div className="buy-iconAura" />
          <div className="buy-icon">✨</div>
        </div>

        <h3 className="buy-title">{item.nombre || "Comodín"}</h3>
        <p className="buy-sub">
          Este comodín se aplicará <strong>solo al componente actual</strong>.  
          No se comparte con otros componentes.
        </p>

        <div className="buy-grid">
          <div className="buy-kpi">
            <div className="buy-kpi-label">Saldo actual</div>
            <div className="buy-kpi-value">{coinsNow} UTMCoins</div>
          </div>
          <div className="buy-kpi">
            <div className="buy-kpi-label">Precio</div>
            <div className="buy-kpi-value">{price} UTMCoins</div>
          </div>
          <div className="buy-kpi buy-kpi-strong">
            <div className="buy-kpi-label">Saldo tras comprar</div>
            <div className="buy-kpi-value">{after} UTMCoins</div>
          </div>
        </div>

        <div className="buy-actions">
          <button className="rt-btn rt-btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
          <button
            className="rt-btn rt-btn-primary"
            onClick={onConfirm}
            disabled={confirming || !canBuy}
            title={canBuy ? "Comprar comodín para este componente" : "Saldo insuficiente o sin stock"}
          >
            {confirming ? "Comprando…" : "Comprar ahora"}
          </button>
        </div>

        {!canBuy && (
          <div className="buy-banner">
            Necesitas {Math.max(0, price - coinsNow)} UTMCoins adicionales para completar la compra.
          </div>
        )}
      </div>
    </div>
  );
}


/* ===================== Toast de respuesta correcta (2s) ===================== */
function CorrectToast() {
  return (
    <div className="rt-toast rt-toast-correct" role="status" aria-live="polite">
      <div className="rt-toast-dot" />
      <strong>¡Respuesta correcta!</strong>
      <span className="rt-toast-sub">Avanzando…</span>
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
    reportTaskCompletion,
    getTaskSubmission,
    utmCoins,
    fetchStoreItems,
    buyStoreItem,
    refreshUTMCoins,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [curso, setCurso] = useState(null);
  const [tarea, setTarea] = useState(null);

  // modal de correcta
  const [showCorrectToast, setShowCorrectToast] = useState(false);
  const correctToastTimerRef = useRef(null);


  // avanzar después del modal de correcta
  const advanceAfterCorrect = useCallback(() => {
  setQueue((prevQueue) => {
    if (!prevQueue.length) return prevQueue;
    const [, ...rest] = prevQueue;
    return rest;
  });
}, []);


  // componente dueño (para volver y para comodines compartidos entre tareas del mismo componente)
  const [componentId, setComponentId] = useState(
    location.state?.componentId ?? null
  );

  const [nextTask, setNextTask] = useState(null);

  // ==== Quick-buy de comodín ====
  const [comodin, setComodin] = useState(null);
  const [comodinLoading, setComodinLoading] = useState(false);
  const [buyingComodin, setBuyingComodin] = useState(false);
  const [comodinMsg, setComodinMsg] = useState({ type: "", msg: "" });
  const [comodinesRefreshKey, setComodinesRefreshKey] = useState(0);
  const [confirmBuyOpen, setConfirmBuyOpen] = useState(false); // 👈 NUEVO

  // Carga del item tipo 'comodin' desde la tienda
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setComodinLoading(true);
        const res = await fetchStoreItems?.({ onlyActive: true }).catch(() => ({}));
        const raw = Array.isArray(res?.items) ? res.items : (res?.products || []);
        // toma el primero con categoria/tipo 'comodin'
        const first = raw.find(it => String(it?.categoria ?? it?.tipo ?? "").toLowerCase() === "comodin");
        if (alive && first) {
          setComodin({
            id: first.id,
            nombre: first.nombre || first.name || "Comodín",
            price: Number(first.precio_coins ?? first.price_coins ?? first.price ?? 0),
            activo: (first.activo ?? first.active ?? true) === true,
            stock: first.stock_infinito === true ? null : (first.stock_actual ?? first.stock ?? null),
            limit_per_user: first.limit_per_user ?? first.limit ?? null,
          });
        }
      } finally {
        alive && setComodinLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [fetchStoreItems]);

  const coinsNow = Number(utmCoins?.cantidad_actual ?? 0);
  const canBuyComodin =
    !!comodin &&
    comodin.activo &&
    (comodin.stock == null || Number(comodin.stock) > 0) &&
    coinsNow >= Number(comodin.price || 0);

  const buyOneComodin = useCallback(async () => {
    if (!comodin || !buyStoreItem) return;
    try {
      setBuyingComodin(true);
      setComodinMsg({ type: "", msg: "" });

      // Pasamos componentId para que se aplique a ESTE componente
      const res = await buyStoreItem({
        itemId: comodin.id,
        quantity: 1,
        componentId: componentId ?? null,
      });

      const ok = Boolean(res?.ok ?? res?.success ?? res?.purchase?.id ?? res?.data?.purchase?.id ?? res?.id);
      if (ok) {
        setComodinMsg({ type: "ok", msg: "Comodín comprado y aplicado al componente." });
        await refreshUTMCoins?.();
        setComodinesRefreshKey((k) => k + 1);
      } else {
        throw new Error(res?.message || "No se pudo completar la compra.");
      }
    } catch (e) {
      setComodinMsg({ type: "err", msg: e?.message || "Error al comprar." });
    } finally {
      setBuyingComodin(false);
    }
  }, [comodin, buyStoreItem, refreshUTMCoins, componentId]);



  
  // actividades de la tarea
  const [activities, setActivities] = useState([]);
  const [queue, setQueue] = useState([]);
  const [results, setResults] = useState({});

  // control envío / completado
  const hasLoadedRef = useRef(false);
  const sentCompletionRef = useRef(false);
  const [completionSent, setCompletionSent] = useState(false);
  const [startedAt] = useState(() => new Date());
  const [sending, setSending] = useState(false);
  

  // recompensa
  const [showReward, setShowReward] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);

  // confirmar salida
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  // listeners popstate
  const popSetupRef = useRef(false);

  // marca: usuario realmente ya aceptó irse
  const isTryingHardLeaveRef = useRef(false);

  // modo navegación
  const navMode = location.state?.mode; // "start" | "review"
  const isReview = navMode === "review";

  // bandera: la tarea YA estaba completa antes de entrar
  const wasCompletedBefore = location.state?.alreadyCompleted ?? false;

  /* ========= helpers ========= */
  const toStr = (v) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };
  const norm = (s) =>
    toStr(s)
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .trim()
      .toLowerCase();
  const toArray = (v) =>
    Array.isArray(v) ? v : v == null || v === "" ? [] : [v];
  const isPlainObject = (x) =>
    x != null && typeof x === "object" && !Array.isArray(x);

  const normalizeAnswerByType = (tipo, raw) => {
    const t = (tipo || "").toLowerCase();
    switch (t) {
      case "opcion_multiple":
        if (raw == null || raw === "") return null;
        return Number.isNaN(Number(raw)) ? String(raw) : Number(raw);
      case "seleccion_multiple":
      case "multi_seleccion": {
        const arr = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
        const normArr = [
          ...new Set(
            arr.map((v) => (Number.isNaN(Number(v)) ? String(v) : Number(v)))
          ),
        ];
        normArr.sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
        return normArr;
      }
      case "verdadero_falso":
        return typeof raw === "boolean"
          ? raw
          : String(raw).toLowerCase() === "true";
      case "completar":
      case "respuesta_corta":
        return (raw ?? "").toString().trim();
      default:
        return raw ?? null;
    }
  };

  const compareByType = (tipo_pregunta, expected, respuesta) => {
    const t = (tipo_pregunta || "").toLowerCase();

    if (t === "seleccion_multiple" || t === "multi_seleccion") {
      const exp = Array.isArray(expected?.correctas)
        ? expected.correctas
        : Array.isArray(expected)
          ? expected
          : [];
      const res = Array.isArray(respuesta)
        ? respuesta
        : respuesta == null
          ? []
          : [respuesta];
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
      const left = Number.isNaN(Number(respuesta))
        ? String(respuesta)
        : Number(respuesta);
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

  const buildSubmissionPayload = (cursoId, tareaIdNum, acts, resMap) => {
     const qActs = acts.filter((a) => a.tipo_actividad === "pregunta");
     const answers = qActs.map((a) => {
      const r = resMap[a.id] || {};
      const tipo =
        r?.meta?.tipo_pregunta || a?.tipo_pregunta || a?.tipo || "pregunta";
      const rawAnswer = r?.answer ?? null;
      const respuesta = normalizeAnswerByType(tipo, rawAnswer);
      const rawId = a.estructura_pregunta_id ?? a.id;
      const actividad_id =
        typeof rawId === "number"
          ? rawId
          : Number.isFinite(Number(rawId))
            ? Number(rawId)
            : String(rawId);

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

  const collectTaskActivities = useCallback((tareaObj) => {
    if (!tareaObj) return [];
    // caso árbol nuevo
    const childActs = Array.isArray(tareaObj.children)
      ? tareaObj.children.filter((ch) => ch?.tipo === "actividad")
      : [];
    if (childActs.length > 0) {
      return childActs.map((a) => ({
        ...a,
        tipo: "actividad",
        tipo_actividad:
          a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta"),
        _label: a.tipo_actividad === "juego" ? "Juego" : "Pregunta",
      }));
    }

    // compatibilidad vieja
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
          if (
            (comp.children || []).some((t) => String(t.id) === String(tid))
          ) {
            return comp.id;
          }
        }
      }
    }
    return null;
  }, []);

  /* ============================== derivados ============================== */
  const total = activities.length;
  const correctCount = useMemo(
    () => Object.values(results).filter((r) => r.correct).length,
    [results]
  );
  const done = total > 0 && correctCount === total;

  const questionCount = useMemo(
    () => activities.filter((a) => a.tipo_actividad === "pregunta").length,
    [activities]
  );
  const gameCount = useMemo(
    () => activities.filter((a) => a.tipo_actividad === "juego").length,
    [activities]
  );
  const pct = total ? Math.round((correctCount / total) * 100) : 0;

  /* ====================== envío/completado ====================== */
  const sendTaskCompletion = useCallback(async () => {
    if (!curso || !tarea || !reportTaskCompletion) return null;

    const finishedAt = new Date();
    const answersPayload = buildSubmissionPayload(
      curso.id,
      tarea.id,
      activities,
      results
    );

    const metaWrap = {
      ...answersPayload,
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),

      component_id: componentId ?? null, // 👈 NUEVO

      meta: {
        from: "ResolverTarea.jsx",
        user_agent: navigator?.userAgent ?? "",
      },
    };

    const r = await reportTaskCompletion(metaWrap);
    sentCompletionRef.current = true;
    setCompletionSent(true); // <- importante para desbloquear salida
    return r;
  }, [curso, tarea, activities, results, reportTaskCompletion, startedAt, componentId]);

  const extractOptions = (a) => {
    let op = a?.opciones;
    if (typeof op === "string") {
      try {
        op = JSON.parse(op);
      } catch { }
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

  // auto-report + refresco post-completado
  useEffect(() => {
   if (!done || isReview || showCorrectToast) return;
    if (completionSent) return;
    if (wasCompletedBefore) return;
    if (!curso || !tarea) return;

    (async () => {
      try {
        setSending(true);

        const result = await sendTaskCompletion();

        // 🔁 refrescar submission => para mostrar revisión inmediata
        if (getTaskSubmission) {
          try {
            const submission = await getTaskSubmission(curso.id, Number(tareaId));
            if (
              Array.isArray(submission?.answers) &&
              submission.answers.length
            ) {
              const map = {};
              activities.forEach((a) => {
                const s =
                  submission.answers.find(
                    (x) =>
                      Number(x.actividad_id) ===
                      Number(a.estructura_pregunta_id ?? a.id)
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

              // 🔄 MERGE SIN PERDER CORRECT
              // Si el frontend ya marcó una actividad como correcta (por ejemplo un juego),
              // NO dejamos que el servidor la "baje" a incorrecta/null.
              setResults((prev) => {
                const merged = { ...prev };
                for (const [id, entry] of Object.entries(map)) {
                  const prevEntry = prev[id] || {};
                  merged[id] = {
                    ...prevEntry,
                    ...entry,
                    correct: prevEntry.correct || entry.correct,
                    // si ya teníamos attempts previos, mantenlos
                    attempts:
                      prevEntry.attempts ??
                      entry.attempts ??
                      1,
                  };
                }
                return merged;
              });

              // ya no quedan pendientes en la cola visual
              setQueue([]);
            }
          } catch (e) {
            console.warn(
              "No se pudo actualizar la revisión con getTaskSubmission:",
              e
            );
          }
        }

        const coins =
          (typeof result?.utmcoins_ganadas === "number" && result.utmcoins_ganadas) ||
          (typeof result?.coins === "number" && result.coins) ||
          (typeof result?.utmcoins === "number" && result.utmcoins) ||
          0;

        const firstTime =
          typeof result?.primera_vez === "boolean"
            ? result.primera_vez
            : typeof result?.first_time === "boolean"
              ? result.first_time
              : true;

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
  }, [
    done,
    isReview,
    showCorrectToast,   // 👈 importante
    completionSent,
    wasCompletedBefore,
    curso,
    tarea,
    sendTaskCompletion,
    getTaskSubmission,
    activities,
    tareaId,
  ]);

  useEffect(() => () => {
  if (correctToastTimerRef.current) clearTimeout(correctToastTimerRef.current);
}, []);


  /* ============================ carga inicial ============================ */
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    (async () => {
      setLoading(true);
      try {
        // 1. Buscar curso por código
        const courseData = await fetchCourses({
          search: codigoCurso,
        });
        const foundCourse = courseData.courses.find(
          (c) => c.codigo_curso === codigoCurso
        );
        if (!foundCourse) throw new Error("Curso no encontrado");

        setCurso(foundCourse);

        // 2. Traer estructura estudiante
        const structureData = await getCourseStructureStudent(foundCourse.id);
        const struct = structureData.structure || [];

        // 3. Localizar la tarea dentro del árbol
        const tid = isNaN(Number(tareaId)) ? tareaId : Number(tareaId);
        const tareaNode = struct
          .flatMap((n) => n.children || [])
          .flatMap((m) => m.children || [])
          .flatMap((comp) => comp.children || [])
          .find(
            (t) => String(t.id) === String(tid) && t.tipo === "tarea"
          );

        if (!tareaNode) throw new Error("Tarea no encontrada");

        setTarea(tareaNode);

        // 4. Actividades de la tarea
        const acts = collectTaskActivities(tareaNode);
        setActivities(acts);

        // 5. ID del componente padre
        const compId = findComponentIdForTask(struct, tid);
        setComponentId((prevVal) => prevVal ?? compId);

        // 6. Encontrar siguiente tarea en el mismo componente
        let next = null;
        try {
          const ownerCompId = componentId ?? compId;

          const compNode = struct
            .flatMap((n) => n.children || [])
            .flatMap((m) => m.children || [])
            .find((c) => String(c.id) === String(ownerCompId));

          const tareasList = (compNode?.children || []).filter(
            (t) => t.tipo === "tarea"
          );

          const idx = tareasList.findIndex(
            (t) => String(t.id) === String(tid)
          );

          if (idx >= 0 && idx + 1 < tareasList.length) {
            next = tareasList[idx + 1];
          }
        } catch { }

        setNextTask(next);

        // 7. Si estamos en modo Revisión, precargamos respuestas
        if (isReview && getTaskSubmission) {
          try {
            const submission = await getTaskSubmission(
              foundCourse.id,
              Number(tareaId)
            );
            if (
              Array.isArray(submission?.answers) &&
              submission.answers.length
            ) {
              const map = {};
              acts.forEach((a) => {
                const s =
                  submission.answers.find(
                    (x) =>
                      Number(x.actividad_id) ===
                      Number(a.estructura_pregunta_id ?? a.id)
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
              setQueue([]); // review mode => no cola
              setLoading(false);
              return;
            }
          } catch (e) {
            console.error("Error cargando review:", e);
          }
        }

        // 8. Modo normal (start): inicializar resultados + cola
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
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoCurso, tareaId, isReview]);

  /* ===================== Footer visible ===================== */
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
      mo.observe(container, {
        childList: true,
        subtree: true,
      });
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", assess);
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      imgs.forEach((img) => img.removeEventListener("load", onImgLoad));
    };
  }, [
    loading,
    activities.length,
    queue.length,
    results,
    sending,
    isReview,
    setFooterVisible,
  ]);

  useEffect(
    () => () => {
      setFooterVisible?.(true);
    },
    [setFooterVisible]
  );

  // ============================== SALIDA / BLOQUEO ==============================
  // estado global que dice “ya puedes irte sin modal”
  const [canLeaveSafely, setCanLeaveSafely] = useState(
    isReview || wasCompletedBefore || false
  );

  // update canLeaveSafely cuando cambian condiciones
  useEffect(() => {
    if (isReview || wasCompletedBefore || done || completionSent) {
      setCanLeaveSafely(true);
      setConfirmExitOpen(false);
    }
  }, [isReview, wasCompletedBefore, done, completionSent]);

  // ref en vivo para listeners
  const canLeaveSafelyRef = useRef(canLeaveSafely);
  useEffect(() => {
    canLeaveSafelyRef.current = canLeaveSafely;
  }, [canLeaveSafely]);

  // acción final de salida
  const leaveNow = useCallback(async () => {
    isTryingHardLeaveRef.current = true;

    // si terminaste pero faltaba mandar completion, lo mandamos antes de irnos
    if (
      !isReview &&
      done &&
      !completionSent &&
      !wasCompletedBefore &&
      curso &&
      tarea
    ) {
      try {
        setSending(true);
        await sendTaskCompletion();
      } finally {
        setSending(false);
      }
    }

    if (componentId) {
      navigate(`/curso/${codigoCurso}/tarea/${componentId}`, {
        replace: true,
      });
    } else {
      navigate(-1);
    }
  }, [
    isReview,
    done,
    completionSent,
    wasCompletedBefore,
    curso,
    tarea,
    componentId,
    navigate,
    codigoCurso,
    sendTaskCompletion,
  ]);

  // cuando el usuario intenta salir (botón Volver, cerrar overlay, etc)
  const attemptLeave = useCallback(() => {
    if (canLeaveSafelyRef.current) {
      leaveNow();
    } else {
      setConfirmExitOpen(true);
    }
  }, [leaveNow]);

  // bloquear botón atrás del navegador
  useEffect(() => {
    if (popSetupRef.current) return;
    popSetupRef.current = true;

    const pushBlockState = () => {
      try {
        window.history.pushState({ rtBlock: true }, "");
      } catch { }
    };

    pushBlockState();

    const onPopState = () => {
      if (isTryingHardLeaveRef.current) {
        return;
      }

      if (canLeaveSafelyRef.current) {
        leaveNow();
        return;
      }

      setConfirmExitOpen(true);
      pushBlockState();
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [leaveNow]);

  // bloqueo recargar / cerrar pestaña SOLO si aún no puede irse
  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (isTryingHardLeaveRef.current) return;
      if (!canLeaveSafelyRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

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
    const answer = isObj
      ? res.answer ?? null
      : results[currentActivity.id]?.answer ?? null;
    const meta = isObj
      ? res.meta ?? null
      : results[currentActivity.id]?.meta ?? null;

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
      // ✅ mostrar barra verde 2s y avanzar
      setShowCorrectToast(true);
      if (correctToastTimerRef.current) clearTimeout(correctToastTimerRef.current);
      correctToastTimerRef.current = setTimeout(() => {
        setShowCorrectToast(false);
        advanceAfterCorrect(); // rota la cola
      }, 2000);
    }
  },
  [isReview, currentIndex, currentActivity, results, advanceAfterCorrect]
);


  const restartAll = useCallback(() => {
    if (isReview) return;
    const init = {};
    activities.forEach((a) => {
      init[a.id] = {
        correct: false,
        attempts: 0,
        answer: null,
        meta: null,
      };
    });
    setResults(init);
    setQueue(activities.map((_, idx) => idx));
    sentCompletionRef.current = false;
    setCompletionSent(false);
  }, [activities, isReview]);

  const handleGoNextTask = useCallback(
    async () => {
      if (isReview || !nextTask) return;
      try {
        if (
          done &&
          !completionSent &&
          !wasCompletedBefore &&
          curso &&
          tarea
        ) {
          setSending(true);
          await sendTaskCompletion();
        }
      } finally {
        setSending(false);
      }
      const targetUrl = `/curso/${codigoCurso}/tarea/${nextTask.id}/resolver`;
      window.location.assign(targetUrl);
    },
    [
      isReview,
      nextTask,
      done,
      completionSent,
      wasCompletedBefore,
      curso,
      tarea,
      sendTaskCompletion,
      codigoCurso,
    ]
  );

  /* ============================== Render ============================== */
  if (loading) return <LoadingSpinner message="Cargando tarea…" />;

  if (!curso || !tarea) {
    return (
      <div className="rt-root">
        {RT_STYLES}
        <div className="rt-empty">
          <span className="rt-dim">No se pudo cargar la tarea.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rt-root">
      {RT_STYLES}

      {/* Header móvil con botón volver y título corto */}
      <div className="rt-header-mobile">
        <button
          onClick={attemptLeave}
          disabled={sending}
          className="rt-btn rt-btn-back"
        >
          <ArrowLeft size={16} />
          <span>{sending ? "Guardando…" : "Volver"}</span>
        </button>

        <div className="rt-header-mobile-info">
          <div className="rt-eyebrow rt-eyebrow-blue">Tarea</div>
          <div className="rt-mobile-title">
            {tarea.nombre}
            {isReview ? " — Revisión" : ""}
          </div>
        </div>
      </div>

      <div className="rt-container">
        {/* ===== SIDEBAR (izquierda en desktop) ===== */}
        <aside className="rt-sidebar">
          {/* Topbar / volver (desktop) */}
          <div className="rt-topbar">
            <button
              onClick={attemptLeave}
              disabled={sending}
              className="rt-btn rt-btn-back"
            >
              <ArrowLeft size={16} />
              <span>{sending ? "Guardando…" : "Volver"}</span>
            </button>
          </div>

          {/* Card tarea */}
          <div className="rt-card rt-pop">
            <div className="rt-eyebrow rt-eyebrow-blue">Tarea</div>
            <h2 className="rt-title">
              {tarea.nombre}
              {isReview ? " — Revisión" : ""}
            </h2>
            {tarea.descripcion && (
              <p className="rt-desc">{tarea.descripcion}</p>
            )}
          </div>

          {/* Progreso */}
          <div className="rt-card">
            <div className="rt-row rt-row-between rt-row-gap">
              <div className="rt-row rt-row-gap">
                <Target size={16} className="rt-icon-blue" />
                <strong className="rt-strong">{correctCount}</strong>
                <span className="rt-dim">
                  / {total} {isReview ? "contestadas" : "correctas"}
                </span>
              </div>
              <div className={`rt-badge ${done ? "rt-badge-success" : ""}`}>
                {pct}%
              </div>
            </div>

            <div className="rt-progress">
              <div
                className="rt-progress-bar"
                style={{
                  width: `${pct}%`,
                }}
              />
              <div className="rt-progress-stripes" />
            </div>

            {/* Dots */}
            <div className="rt-dots">
              {activities.map((a, i) => {
                const r = results[a.id] || {
                  correct: false,
                };
                const isCurrent = !isReview && i === (queue[0] ?? null);
                return (
                  <div
                    key={a.id}
                    title={`${a._label ?? "Actividad"} #${i + 1} - ${r.correct ? "Correcta" : "Pendiente"
                      }`}
                    className={`rt-dot ${r.correct ? "rt-dot-ok" : ""} ${isCurrent ? "rt-dot-current" : ""
                      }`}
                  />
                );
              })}
            </div>
          </div>

          {/* ==== Compra rápida de Comodín (desktop) ==== */}
          {!isReview && (
            <div className="rt-card">
              <div className="rt-row rt-row-between">
                <div className="rt-row rt-row-gap">
                  <Wand2 size={16} className="rt-icon-blue" />
                  <strong className="rt-strong">Comodín</strong>
                </div>
                {comodinLoading ? (
                  <span className="rt-dim">Cargando…</span>
                ) : comodin ? (
                  <div className="rt-row rt-row-gap" title="Precio">
                    <CoinsIcon size={14} />
                    <strong>{Number(comodin.price || 0)}</strong>
                  </div>
                ) : (
                  <span className="rt-dim">No disponible</span>
                )}
              </div>

              <div className="rt-row" style={{ marginTop: 8 }}>
                <button
                  className="rt-btn rt-btn-primary"
                  disabled={!comodin || !canBuyComodin || buyingComodin}
                  onClick={() => setConfirmBuyOpen(true)}
                  title={canBuyComodin ? "Comprar comodín para este componente" : "Saldo insuficiente o sin stock"}
                >
                  {buyingComodin ? "Comprando…" : "Comprar comodín"}
                </button>

                {!canBuyComodin && comodin && (
                  <span className="rt-dim">
                    Necesitas {Math.max(0, (Number(comodin.price || 0) - coinsNow))} UTMCoins más
                  </span>
                )}
              </div>

              {comodinMsg.msg && (
                <div className={`rt-banner ${comodinMsg.type === "ok" ? "rt-banner-ok" : "rt-banner-err"}`} style={{ marginTop: 8 }}>
                  {comodinMsg.msg}
                </div>
              )}
            </div>
          )}


          {/* KPIs y Siguiente */}
          <div className="rt-card rt-card-grid">
            <div className="rt-kpi rt-kpi-blue">
              <div className="rt-kpi-label">Preguntas</div>
              <div className="rt-kpi-value">{questionCount}</div>
            </div>
            <div className="rt-kpi rt-kpi-purple">
              <div className="rt-kpi-label">Juegos</div>
              <div className="rt-kpi-value">{gameCount}</div>
            </div>

            {done && nextTask && !isReview && (
              <button
                onClick={handleGoNextTask}
                className="rt-btn rt-btn-primary rt-nexttask-btn"
              >
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>
        </aside>

        {/* ===== BLOQUE RESUMEN PARA MÓVIL ===== */}
        <div className="rt-mobileProgress">
          {/* Card tarea resumida */}
          <div className="rt-card rt-pop">
            <div className="rt-eyebrow rt-eyebrow-blue">Tarea</div>
            <h2 className="rt-title">
              {tarea.nombre}
              {isReview ? " — Revisión" : ""}
            </h2>
            {tarea.descripcion && (
              <p className="rt-desc">{tarea.descripcion}</p>
            )}
          </div>

          {/* Progreso */}
          <div className="rt-card">
            <div className="rt-row rt-row-between rt-row-gap">
              <div className="rt-row rt-row-gap">
                <Target size={16} className="rt-icon-blue" />
                <strong className="rt-strong">{correctCount}</strong>
                <span className="rt-dim">
                  / {total} {isReview ? "contestadas" : "correctas"}
                </span>
              </div>
              <div className={`rt-badge ${done ? "rt-badge-success" : ""}`}>
                {pct}%
              </div>
            </div>

            <div className="rt-progress">
              <div
                className="rt-progress-bar"
                style={{
                  width: `${pct}%`,
                }}
              />
              <div className="rt-progress-stripes" />
            </div>

            <div className="rt-dots">
              {activities.map((a, i) => {
                const r = results[a.id] || {
                  correct: false,
                };
                const isCurrent = !isReview && i === (queue[0] ?? null);
                return (
                  <div
                    key={a.id}
                    title={`${a._label ?? "Actividad"} #${i + 1} - ${r.correct ? "Correcta" : "Pendiente"
                      }`}
                    className={`rt-dot ${r.correct ? "rt-dot-ok" : ""} ${isCurrent ? "rt-dot-current" : ""
                      }`}
                  />
                );
              })}
            </div>
          </div>

          {/* KPIs */}
          <div className="rt-card rt-card-grid">
            <div className="rt-kpi rt-kpi-blue">
              <div className="rt-kpi-label">Preguntas</div>
              <div className="rt-kpi-value">{questionCount}</div>
            </div>
            <div className="rt-kpi rt-kpi-purple">
              <div className="rt-kpi-label">Juegos</div>
              <div className="rt-kpi-value">{gameCount}</div>
            </div>

            {done && nextTask && !isReview && (
              <button
                onClick={handleGoNextTask}
                className="rt-btn rt-btn-primary rt-nexttask-btn"
              >
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>

        {/* ===== CONTENIDO PRINCIPAL ===== */}
        <main className="rt-main">
          {!isReview ? (
            done ? (
              <div className="rt-done rt-done-dark">
                <div className="rt-done-icon rt-done-icon-dark">
                  <CheckCircle size={36} />
                </div>

                <h3 className="rt-done-title-dark">¡Tarea Completada!</h3>

                <p className="rt-done-desc-dark">
                  Todas las actividades fueron respondidas correctamente.
                </p>

                <div className="rt-buttons" style={{ marginTop: 8 }}>
                  <button
                    onClick={attemptLeave}
                    className="rt-btn rt-btn-light"
                  >
                    Volver al Componente
                  </button>
                </div>

                <div className="rt-restart-zone">
                  <button
                    onClick={restartAll}
                    className="rt-btn rt-btn-ghost"
                  >
                    Reintentar toda la tarea
                  </button>
                </div>
              </div>
            ) : currentActivity ? (
              <ActivityRunner
                key={currentActivity.id}
                activity={currentActivity}
                onResult={handleResult}
                onSkip={skipQuestion}
                componentId={componentId}
                comodinesRefreshKey={comodinesRefreshKey}
                showInlineCorrect={showCorrectToast}
              />
            ) : (
              <div className="rt-empty">
                <span className="rt-dim">Cargando actividad…</span>
              </div>
            )
          ) : (
            <ReviewAnswers activities={activities} results={results} />
          )}
        </main>
      </div>

      

  

      {showReward && !showCorrectToast  && (
        <RewardOverlay
          coins={coinsEarned}
          onBack={attemptLeave}
          onNext={handleGoNextTask}
          hasNext={!!nextTask && !isReview}
          onClose={attemptLeave}
        />
      )}


      {/* Modal de confirmación de salida */}
      <ConfirmExitModal
        open={confirmExitOpen}
        title="¿Salir de la tarea?"
        message={
          done
            ? "Vas a salir de esta tarea."
            : "Todavía no has terminado. ¿Seguro que quieres salir?"
        }
        cancelLabel="Seguir aquí"
        confirmLabel="Salir ahora"
        onCancel={() => setConfirmExitOpen(false)}
        onConfirm={async () => {
          setConfirmExitOpen(false);
          await leaveNow();
        }}
      />

      {comodin && (
  <BuyComodinModal
    open={confirmBuyOpen}
    item={comodin}
    coinsNow={coinsNow}
    confirming={buyingComodin}
    canBuy={canBuyComodin}
    onCancel={() => setConfirmBuyOpen(false)}
    onConfirm={async () => {
      await buyOneComodin();
      setConfirmBuyOpen(false);
    }}
  />
)}


      {RT_STYLES}
    </div>
  );
}

/* ================= Renderers puente ================= */
function ActivityRunner({ activity, onResult, onSkip, componentId, comodinesRefreshKey, showInlineCorrect }) {
  const isGame = activity?.tipo_actividad === "juego";
  const isQuestion = activity?.tipo_actividad === "pregunta";

  if (isGame) {
    return (
      <JuegoRenderer
        game={activity}
        onResult={onResult}
        componentId={componentId}
        comodinesRefreshKey={comodinesRefreshKey}
        showInlineCorrect={showInlineCorrect}
      />
    );
  }

  if (isQuestion) {
    return (
      <PreguntaRenderer
        question={activity}
        onResult={onResult}
        onSkip={onSkip}
        componentId={componentId}
        comodinesRefreshKey={comodinesRefreshKey}
        showInlineCorrect={showInlineCorrect}
      />
    );
  }

  return (
    <div className="rt-fallback">
      <div className="rt-eyebrow rt-eyebrow-blue">Actividad</div>
      <h3 className="rt-title-sm">
        {activity?.nombre || activity?.titulo || "Actividad"}
      </h3>
      <p className="rt-desc">Renderer pendiente de implementar.</p>
      <div className="rt-buttons">
        <button
          onClick={() => onResult(true)}
          className="rt-btn rt-btn-success"
        >
          Marcar Correcto
        </button>
        <button
          onClick={() => onResult(false)}
          className="rt-btn rt-btn-light"
        >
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
          <div
            key={a.id}
            className={`rt-review-card ${r.correct ? "rt-review-ok" : ""}`}
          >
            <div className="rt-row rt-row-between">
              <strong className="rt-review-strong">
                Actividad {idx + 1}: {a.titulo || a.nombre || a.tipo_actividad}
              </strong>
              {r.correct && <span className="rt-dot rt-dot-ok" />}
            </div>

            <div className="rt-review-grid">
              <div className="rt-review-col">
                <div className="rt-eyebrow rt-eyebrow-blue">Tu respuesta</div>
                <div className="rt-review-val">{showAnswer}</div>
              </div>
              <div className="rt-review-col">
                <div className="rt-eyebrow rt-eyebrow-blue">
                  Respuesta correcta
                </div>
                <div className="rt-review-val">{showExpected}</div>
              </div>

              {r.meta?.explicacion && (
                <div className="rt-explain">
                  <div className="rt-eyebrow rt-eyebrow-blue">
                    Explicación
                  </div>
                  <div className="rt-explain-text">{r.meta.explicacion}</div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
    
  );
  
}

/* ============================= Estilos unificados ============================= */
const RT_STYLES = (
  <style>{`
  :root {
    --rt-bg-page: #f8fafc;
    --rt-card-bg: #ffffff;
    --rt-card-border: #e5e7eb;
    --rt-card-radius: 14px;
    --rt-text-main: #0f172a;
    --rt-text-dim: #64748b;
    --rt-blue-main: #0f5fb8;
    --rt-blue-bg: #eef5ff;
    --rt-blue-border: #bfdbfe;
    --rt-green-main: #16a34a;
    --rt-green-bg: #ecfdf5;
    --rt-green-border: #bbf7d0;
    --rt-purple-bg: #f5f3ff;
    --rt-purple-border: #ddd6fe;
    --rt-purple-main: #6d28d9;
    --rt-shadow-card: 0 6px 24px rgba(0,0,0,0.06);
    --rt-shadow-hover: 0 10px 30px rgba(0,0,0,0.08);
    --rt-radius-pill: 9999px;
  }

  /* ROOT LAYOUT */
  .rt-root {
    background: var(--rt-bg-page);
    min-height: calc(100vh - var(--footer-h, 0px));
    padding: 16px clamp(12px, 2vw, 20px);
    color: var(--rt-text-main);
    display: flex;
    flex-direction: column;
  }

  /* header compacto sólo visible en móvil */
  .rt-header-mobile {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  .rt-header-mobile-info {
    flex:1;
    min-width:0;
  }
  .rt-mobile-title{
    font-weight:700;
    font-size:1rem;
    color:var(--rt-text-main);
    line-height:1.2;
    word-break:break-word;
  }
  .rt-eyebrow {
    font-size: .7rem;
    text-transform: uppercase;
    font-weight:600;
    letter-spacing:.08em;
    color: var(--rt-text-dim);
  }
  .rt-eyebrow-blue {
    color: var(--rt-blue-main);
  }

  /* =========================
     GRID DESKTOP
     sidebar izquierda (320px), preguntas derecha (flexible)
     ========================= */
  .rt-container {
    max-width: 1280px;
    width: 100%;
    margin: 0 auto;
    display: grid;
    column-gap: clamp(16px,2vw,24px);
    row-gap: 16px;
    grid-template-columns: 320px minmax(0,1fr);
    align-items: start;
    flex: 1 1 auto;
    min-height: 0;
  }

  /* MAIN CONTENT */
  .rt-main {
    grid-column: 2;
    grid-row: 1;
    background: var(--rt-card-bg);
    border: 1px solid var(--rt-card-border);
    border-radius: var(--rt-card-radius);
    box-shadow: var(--rt-shadow-card);
    padding: 16px;
    min-height: 0;
    min-width: 0;
  }

  /* SIDEBAR */
  .rt-sidebar {
    grid-column: 1;
    grid-row: 1;
    position: sticky;
    top: 10px;
    align-self: start;
    display: grid;
    gap: 12px;
    height: fit-content;
  }

  /* resumen móvil (hidden desktop por defecto) */
  .rt-mobileProgress {
    display:none;
  }

  /* Top bar (volver) desktop-only */
  .rt-topbar {
    display:flex;
    justify-content:flex-start;
  }

  /* CARD BASE */
  .rt-card {
    background: var(--rt-card-bg);
    border: 1px solid var(--rt-card-border);
    border-radius: var(--rt-card-radius);
    box-shadow: var(--rt-shadow-card);
    padding: 14px 16px;
  }

  .rt-pop {
    position: relative;
    overflow: hidden;
  }
  .rt-pop:before{
    content:"";
    position:absolute;
    inset:0;
    pointer-events:none;
    background: radial-gradient(
      500px 200px at -10% -20%,
      rgba(15,95,184,0.10),
      transparent 70%
    );
  }

  .rt-title {
    margin: 4px 0 4px;
    font-size: 1rem;
    color: var(--rt-text-main);
    font-weight: 800;
    letter-spacing: .02em;
    line-height:1.25;
    word-break: break-word;
  }
  .rt-title-sm {
    margin: 4px 0;
    font-size: .95rem;
    font-weight:700;
    color: var(--rt-text-main);
  }
  .rt-desc {
    margin: 4px 0 0 0;
    color: var(--rt-text-dim);
    font-size:.9rem;
    line-height:1.35;
  }

  .rt-row {
    display:flex;
    align-items:center;
    gap:8px;
    flex-wrap:wrap;
  }
  .rt-row-between {
    display:flex;
    align-items:flex-start;
    justify-content:space-between;
    gap:8px;
    flex-wrap:wrap;
  }
  .rt-row-gap { gap:8px; }

  .rt-icon-blue {
    color: var(--rt-blue-main);
  }
  .rt-strong {
    font-weight:700;
    color:var(--rt-text-main);
  }

  /* BADGES / PILLS */
  .rt-badge {
    padding: 4px 10px;
    border-radius: var(--rt-radius-pill);
    border:1px solid var(--rt-card-border);
    background:#f8fafc;
    font-weight:700;
    font-size:.75rem;
    color:var(--rt-text-main);
    line-height:1.2;
    box-shadow: 0 1px 2px rgba(0,0,0,.04) inset;
  }
  .rt-badge-success {
    background: var(--rt-green-bg);
    border-color: var(--rt-green-border);
    color: var(--rt-green-main);
  }

  /* PROGRESS BAR */
  .rt-progress {
    position: relative;
    height: 10px;
    border-radius: var(--rt-radius-pill);
    overflow: hidden;
    border:1px solid var(--rt-card-border);
    background: #f1f5f9;
    margin-top: 10px;
  }
  .rt-progress-bar {
    position:absolute;
    inset:0;
    width:0;
    background: linear-gradient(90deg,#4f46e5,#7c3aed);
    animation: rtGrow .45s ease;
  }
  .rt-progress-stripes {
    position:absolute;
    inset:0;
    background-size:20px 20px;
    background-image:linear-gradient(45deg,rgba(255,255,255,.4) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.4) 75%,transparent 75%,transparent);
    mix-blend-mode: soft-light;
    animation: rtMove 1.2s linear infinite;
    pointer-events:none;
  }

  /* DOTS progreso preguntas */
  .rt-dots {
    display:flex;
    flex-wrap:wrap;
    gap:6px;
    margin-top:12px;
  }
  .rt-dot {
    width:12px;
    height:12px;
    border-radius:var(--rt-radius-pill);
    background:#e2e8f0;
    border:1px solid var(--rt-card-border);
  }
  .rt-dot-ok {
    background: var(--rt-green-bg);
    border-color: var(--rt-green-border);
    box-shadow:0 0 0 2px rgba(22,163,74,.15);
  }
  .rt-dot-current {
    outline:2px solid var(--rt-blue-main);
    box-shadow:0 0 0 2px rgba(15,95,184,.25);
  }

  /* KPI GRID */
  .rt-card-grid {
    display:grid;
    grid-template-columns: repeat(2,minmax(0,1fr));
    gap:12px;
  }
  .rt-kpi {
    border:1px solid var(--rt-card-border);
    border-radius:12px;
    background:#f8fafc;
    padding:10px 12px;
    box-shadow:0 2px 4px rgba(0,0,0,.03) inset;
  }
  .rt-kpi-label {
    font-size:.7rem;
    letter-spacing:.08em;
    text-transform:uppercase;
    color:var(--rt-text-dim);
    font-weight:600;
  }
  .rt-kpi-value {
    font-size:1.25rem;
    font-weight:800;
    color:var(--rt-text-main);
    line-height:1.2;
  }
  .rt-kpi-blue {
    box-shadow: inset 0 0 0 1px var(--rt-blue-border);
    background: var(--rt-blue-bg);
    color: var(--rt-blue-main);
  }
  .rt-kpi-purple {
    box-shadow: inset 0 0 0 1px var(--rt-purple-border);
    background: var(--rt-purple-bg);
    color: var(--rt-purple-main);
  }

  .rt-nexttask-btn {
    grid-column: 1 / -1;
    justify-content:center;
    text-align:center;
    font-size:.9rem;
    font-weight:700;
  }

  /* BUTTONS */
  .rt-buttons {
    display:flex;
    flex-wrap:wrap;
    row-gap:8px;
    column-gap:10px;
    justify-content:center;
  }

  .rt-btn {
    position:relative;
    overflow:hidden;
    display:inline-flex;
    align-items:center;
    justify-content:center;
    gap:8px;
    padding:10px 14px;
    border-radius:10px;
    border:1px solid var(--rt-card-border);
    background:#fff;
    color:var(--rt-text-main);
    font-weight:700;
    font-size:.9rem;
    cursor:pointer;
    line-height:1.2;
    transition:transform .12s ease, box-shadow .15s ease, background .15s ease;
  }
  .rt-btn svg { flex-shrink:0; }

  /* Hover genérico: no toques fondo, solo animación */
.rt-btn:hover {
  transform: translateY(-1px);
  box-shadow: var(--rt-shadow-hover);
}

/* Hover específico del primario: mantener el gradiente */
.rt-btn-primary:hover{
  background: linear-gradient(90deg,#4f46e5,#7c3aed);
  filter:brightness(1.05);
}


  .rt-btn-back {
    background:#f8fafc;
    border:1px solid #e2e8f0;
    border-radius:10px;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
    font-weight:600;
    font-size:.85rem;
    line-height:1.2;
    color:#0f172a;
    padding:8px 12px;
  }

  .rt-btn-primary {
    background: linear-gradient(90deg,#4f46e5,#7c3aed);
    color:#fff;
    border:none;
    box-shadow: 0 10px 24px rgba(99,102,241,.18);
  }
  .rt-btn-primary:hover{
    filter:brightness(1.05);
  }

  .rt-btn-success {
    background: var(--rt-green-main);
    border:none;
    color:#fff;
  }

  .rt-btn-light {
    background:#f8fafc;
    border:1px solid var(--rt-card-border);
    color:var(--rt-text-main);
  }

  .rt-btn-ghost {
    background:#fff;
    border:1px solid var(--rt-card-border);
    color:var(--rt-text-dim);
  }

  .rt-btn-inline {
    display:inline-flex;
    align-items:center;
  }

  /* COMPLETED STATE BOX (modo dark reward-like) */
  .rt-done-dark {
    border-radius: 16px;
    padding: 20px;
    text-align: center;
    display: grid;
    place-items: center;
    gap: 8px;

    background: linear-gradient(135deg, #0a1f0d 0%, #1a3a1f 100%);
    border: 2px solid rgba(16, 185, 129, 0.3);
    box-shadow:
      0 25px 50px rgba(0, 0, 0, 0.5),
      inset 0 1px 0 rgba(255, 255, 255, 0.05),
      0 0 60px rgba(16, 185, 129, 0.2);
    color: #fff;
  }

  .rt-done-icon-dark {
    color: #10b981;
    display: flex;
    filter: drop-shadow(0 0 8px rgba(16,185,129,.6));
  }

  .rt-done-title-dark {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 800;
    background: linear-gradient(135deg, #10b981, #34d399);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    text-shadow: 0 0 20px rgba(16,185,129,.4);
  }

  .rt-done-desc-dark {
    margin: 0;
    font-size: .9rem;
    line-height: 1.4;
    color: #9ca3af;
  }

  .rt-done-dark .rt-btn-light{
    background:rgba(255,255,255,0.08);
    border:1px solid rgba(255,255,255,0.2);
    color:#fff;
  }
  .rt-done-dark .rt-btn-primary{
    background: linear-gradient(90deg,#10b981,#34d399);
    color:#0f172a;
    border:0;
    box-shadow:0 10px 24px rgba(16,185,129,.4);
  }
  .rt-done-dark .rt-btn-ghost{
    background:rgba(255,255,255,0.06);
    border:1px solid rgba(255,255,255,0.12);
    color:#9ca3af;
  }

  .rt-restart-zone {
    margin-top:12px;
  }

  /* FALLBACK / EMPTY */
  .rt-fallback,
  .rt-empty {
    border:1px solid var(--rt-card-border);
    background:var(--rt-card-bg);
    border-radius:16px;
    box-shadow:var(--rt-shadow-card);
    padding:16px;
    text-align:center;
    color:var(--rt-text-dim);
    font-size:.9rem;
  }

  /* REVIEW LIST */
  .rt-review {
    display:grid;
    gap:12px;
  }
  .rt-review-card {
    background: var(--rt-card-bg);
    border:1px solid var(--rt-card-border);
    border-radius: var(--rt-card-radius);
    box-shadow: var(--rt-shadow-card);
    padding:14px 16px;
    transition: box-shadow .15s ease, transform .15s ease;
  }
  .rt-review-card:hover {
    box-shadow: var(--rt-shadow-hover);
    transform: translateY(-1px);
  }
  .rt-review-ok {
    background: linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%);
    border-color: var(--rt-green-border);
    box-shadow:0 8px 24px rgba(0,0,0,.05);
  }
  .rt-review-strong {
    font-weight:600;
    color:var(--rt-text-main);
    font-size:.9rem;
    line-height:1.3;
  }
  .rt-review-grid {
    display:grid;
    gap:12px;
    margin-top:12px;
  }
  .rt-review-col .rt-review-val{
    font-size:.9rem;
    color:var(--rt-text-main);
    line-height:1.4;
    word-break:break-word;
  }
  .rt-explain {
    border-top:1px dashed var(--rt-card-border);
    padding-top:8px;
  }
  .rt-explain-text {
    color:var(--rt-text-dim);
    font-size:.85rem;
    line-height:1.4;
    word-break:break-word;
  }

  /* =================== RESPONSIVE =================== */

  @media (min-width: 768px){
    .rt-header-mobile { display:none; }
    .rt-mobileProgress{ display:none; }
  }

  @media (max-width: 767px){
    .rt-container {
      grid-template-columns: 1fr;
    }
    .rt-main, .rt-sidebar {
      grid-column: 1;
      grid-row: auto;
    }
    .rt-sidebar {
      position: static;
      display:none;
    }
    .rt-topbar {
      display:none;
    }

    .rt-mobileProgress{
      display:grid;
      gap:12px;
      grid-column:1;
      grid-row:auto;
    }

    .rt-card-grid {
      grid-template-columns: repeat(2,minmax(0,1fr));
    }

    .rt-nexttask-btn {
      grid-column:1 / -1;
      width:100%;
    }
  }

  @media (min-width: 640px){
    .rt-review-grid {
      grid-template-columns: 1fr 1fr;
    }
    .rt-explain {
      grid-column: 1 / -1;
    }
  }

  @media (max-width:480px){
    .rt-done-dark{
      padding:16px;
      border-radius:14px;
    }
    .rt-done-title-dark{
      font-size:1.1rem;
    }
    .rt-done-desc-dark{
      font-size:.8rem;
    }

    .rt-buttons{
      flex-direction:column;
    }
    .rt-buttons .rt-btn{
      width:100%;
      justify-content:center;
    }
  }

  @keyframes rtGrow { from { width:0 } to { width: var(--rt-pct,100%) } }
  @keyframes rtMove { 0%{ background-position:0 0 } 100%{ background-position:40px 0 } }

  /* ================= Overlay recompensa ================= */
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
    padding:16px;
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
    color: #fff;
    text-align:center;
  }

  .reward-content {
    position: relative;
    z-index: 2;
    text-align: center;
  }

  .reward-close-btn {
    position:absolute;
    top:10px;
    right:10px;
    padding:4px 8px;
    font-size:1rem;
    line-height:1;
    border-radius:8px;
    background:rgba(255,255,255,0.08);
    border:1px solid rgba(255,255,255,0.2);
    color:#fff;
    font-weight:600;
  }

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

  .rt-banner{ padding:8px 10px; border-radius:10px; border:1px solid var(--rt-card-border); font-size:.85rem; }
.rt-banner-ok{ background: var(--rt-green-bg); border-color: var(--rt-green-border); color: var(--rt-green-main); }
.rt-banner-err{ background:#fef2f2; border-color:#fecaca; color:#991b1b; }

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
    line-height:1;
  }

  .reward-plus {
    font-size: 2rem;
    opacity: 0.8;
    color:#ffd700;
  }

  .reward-value {
    font-size: 4rem;
    letter-spacing: -0.02em;
    color:#ffd700;
  }

  .reward-label {
    font-size: 1.2rem;
    color: #34d399;
    font-weight: 700;
    margin-left: 0.25rem;
    line-height:1.2;
  }

  .reward-message {
    margin: 0;
    color: #9ca3af;
    font-size: 1rem;
    line-height:1.4;
  }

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
  @keyframes rewardRingExpand {
    0% { transform: scale(1); opacity: 1; }
    100% { transform: scale(3); opacity: 0; }
  }

  /* ================= ConfirmExitModal ================= */

  .cxm-overlay {
    position: fixed;
    inset: 0;
    z-index: 9998;
    display: grid;
    place-items: center;
    padding:16px;
    background: rgba(0,0,0,0.6);
    backdrop-filter: blur(4px);
    animation: cxmFade .2s ease;
  }

  .cxm-card {
    width: min(90vw, 360px);
    background: #ffffff;
    color: var(--rt-text-main);
    border-radius: 20px;
    border: 1px solid var(--rt-card-border);
    box-shadow:
      0 30px 80px rgba(0,0,0,.4),
      0 4px 12px rgba(0,0,0,.15);
    padding:20px 16px 16px;
    text-align:center;
    position:relative;
    animation: cxmPop .28s cubic-bezier(0.16,1,0.3,1);
  }

  .cxm-ribbon {
    position:absolute;
    top:0;
    left:0;
    right:0;
    background:linear-gradient(90deg,#dc2626,#ef4444);
    border-radius:20px 20px 0 0;
    padding:6px 12px;
    display:flex;
    align-items:center;
    justify-content:center;
    gap:6px;
    color:#fff;
    font-size:.7rem;
    font-weight:700;
    letter-spacing:.05em;
    text-transform:uppercase;
    box-shadow:0 8px 20px rgba(220,38,38,.4);
  }
  .cxm-ribbon-icon{
    display:flex;
    line-height:0;
  }
  .cxm-ribbon-text{
    line-height:1.2;
  }

  .cxm-iconWrap {
    position:relative;
    display:flex;
    justify-content:center;
    margin-top:28px;
    margin-bottom:12px;
  }

  .cxm-iconAura {
    position:absolute;
    width:56px;
    height:56px;
    border-radius:9999px;
    background: radial-gradient(
      circle at 30% 30%,
      rgba(251,191,36,0.4),
      rgba(251,146,60,0) 70%
    );
    filter: blur(8px);
  }

  .cxm-icon {
    position:relative;
    width:40px;
    height:40px;
    border-radius:12px;
    background:linear-gradient(135deg,#fff7ed,#ffedd5);
    border:2px solid #fdba74;
    box-shadow:0 10px 20px rgba(251,146,60,.4);
    color:#c2410c;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:700;
  }

  .cxm-title {
    margin:0;
    font-size:1rem;
    font-weight:700;
    color:var(--rt-text-main);
    line-height:1.3;
  }

  .cxm-msg {
    margin:8px auto 16px;
    font-size:.9rem;
    line-height:1.4;
    color:var(--rt-text-dim);
    max-width:260px;
    white-space: pre-line;
  }

  .cxm-actions {
    display:flex;
    flex-wrap:wrap;
    justify-content:center;
    gap:10px;
  }

  .cxm-btn-cancel {
    min-width:110px;
    justify-content:center;
    font-size:.85rem;
  }

  .cxm-btn-confirm {
    min-width:110px;
    justify-content:center;
    font-size:.85rem;
    background:linear-gradient(90deg,#dc2626,#ef4444);
    color:#fff;
    border:none;
    box-shadow:0 10px 24px rgba(239,68,68,.3);
  }
  .cxm-btn-confirm:hover{
    filter:brightness(1.05);
  }

  @media(max-width:480px){
    .cxm-actions {
      flex-direction:column;
    }
    .cxm-btn-cancel,
    .cxm-btn-confirm {
      width:100%;
    }
  }

  @keyframes cxmFade {
    from { opacity:0; }
    to { opacity:1; }
  }

  @keyframes cxmPop {
    0%   { opacity:0; transform:scale(.8) translateY(10px); }
    60%  { opacity:1; transform:scale(1.03) translateY(0); }
    100% { transform:scale(1); }
  }

   /* ================= Modal "Correcto" por pregunta ================= */
  .ok-overlay{
    position:fixed; inset:0; z-index:9999;
    display:grid; place-items:center;
    background: radial-gradient(circle at center, rgba(34,197,94,.18), transparent 65%),
                rgba(0,0,0,.72);
    backdrop-filter: blur(6px);
    padding:16px;
    animation: okFade .2s ease;
  }
  .ok-card{
    position:relative;
    width:min(92vw, 380px);
    border-radius:22px;
    padding:22px 16px 16px;
    text-align:center;
    color:#fff;
    background: linear-gradient(135deg, #072112, #0f3a20 70%, #0b2d13);
    border:2px solid rgba(34,197,94,.35);
    box-shadow:
      0 25px 50px rgba(0,0,0,.45),
      inset 0 1px 0 rgba(255,255,255,.08),
      0 0 60px rgba(34,197,94,.25);
    animation: okPop .28s cubic-bezier(.16,1,.3,1);
    overflow:hidden;
  }
  .ok-confetti{
    position:absolute; inset:0; overflow:hidden; pointer-events:none;
  }
  .ok-piece{
    position:absolute; left:50%; bottom:18%;
    border-radius:3px;
    background: linear-gradient(135deg, #22c55e, #86efac);
    box-shadow: 0 0 12px rgba(134,239,172,.6);
    animation: okConfetti ease-out forwards;
    opacity:.95;
  }
  .ok-icon{
    display:flex; justify-content:center; margin-top:6px; margin-bottom:6px;
    color:#22c55e; filter: drop-shadow(0 0 10px rgba(34,197,94,.7));
  }
  .ok-title{
    margin:0;
    font-size:1.25rem; font-weight:900;
    background: linear-gradient(135deg, #22c55e, #86efac);
    -webkit-background-clip: text; background-clip:text; -webkit-text-fill-color: transparent;
  }
  .ok-sub{
    margin:4px 0 10px; color:#a3e3b9; font-size:.9rem; line-height:1.35;
  }
  .ok-autobar{
    position:relative; height:8px; border-radius:9999px;
    background: rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.15);
    overflow:hidden;
  }
  .ok-autobar span{
    position:absolute; inset:0; width:100%;
    background: linear-gradient(90deg,#22c55e,#16a34a);
    animation: okShrink .9s linear forwards;
  }

  @keyframes okFade { from{opacity:0} to{opacity:1} }
  @keyframes okPop {
    0%{ opacity:0; transform: scale(.85) translateY(6px); }
    60%{ opacity:1; transform: scale(1.03) translateY(0); }
    100%{ transform: scale(1); }
  }
  @keyframes okConfetti {
    0%{ transform: translate(0,0) rotate(0deg); opacity:0 }
    10%{ opacity:1 }
    100%{ transform: translate(var(--ok-x, 0), var(--ok-y, -120px)) rotate(280deg); opacity:0 }
  }
  @keyframes okShrink {
    from{ width:100% } to{ width:0% }
  }

  /* ====== Buy Comodín Modal ====== */
.buy-overlay{
  position:fixed; inset:0; z-index:9998; display:grid; place-items:center;
  padding:16px; background:rgba(0,0,0,.6); backdrop-filter:blur(6px);
  animation: cxmFade .2s ease;
}
.buy-card{
  width:min(92vw, 440px);
  background:linear-gradient(135deg,#0b1430,#0f1f4a 70%,#0a1430);
  color:#fff; border-radius:22px; border:1px solid rgba(59,130,246,.35);
  box-shadow:0 30px 80px rgba(0,0,0,.45), 0 0 60px rgba(59,130,246,.25);
  padding:22px 16px 18px; position:relative; text-align:center;
  animation: cxmPop .28s cubic-bezier(.16,1,.3,1);
}
.buy-ribbon{
  position:absolute; top:0; left:0; right:0;
  display:flex; gap:6px; align-items:center; justify-content:center;
  padding:6px 10px; border-radius:22px 22px 0 0;
  background:linear-gradient(90deg,#1d4ed8,#3b82f6);
  font-size:.7rem; font-weight:800; letter-spacing:.06em;
  box-shadow:0 8px 20px rgba(59,130,246,.35);
}
.buy-coin{ font-weight:900; filter:drop-shadow(0 0 8px rgba(255,215,0,.8)); }
.buy-iconWrap{ position:relative; margin-top:28px; margin-bottom:10px; display:flex; justify-content:center; }
.buy-iconAura{
  position:absolute; width:64px; height:64px; border-radius:9999px;
  background:radial-gradient(circle at 30% 30%, rgba(59,130,246,.5), transparent 70%);
  filter:blur(10px);
}
.buy-icon{
  width:46px; height:46px; border-radius:14px;
  display:flex; align-items:center; justify-content:center;
  background:linear-gradient(135deg,#eff6ff,#dbeafe); color:#1d4ed8;
  border:2px solid #93c5fd; box-shadow:0 10px 22px rgba(59,130,246,.35);
  font-weight:800;
}
.buy-title{ margin:2px 0 0; font-size:1.1rem; font-weight:900; }
.buy-sub{ margin:6px auto 12px; max-width:340px; color:#c7d2fe; font-size:.9rem; }
.buy-grid{
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin:8px 0 12px;
}
.buy-kpi{
  background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.12);
  border-radius:12px; padding:10px;
}
.buy-kpi-strong{ background:rgba(16,185,129,.12); border-color:rgba(16,185,129,.3); }
.buy-kpi-label{ font-size:.7rem; letter-spacing:.06em; text-transform:uppercase; opacity:.8; }
.buy-kpi-value{ font-size:1.05rem; font-weight:900; }
.buy-actions{ display:flex; justify-content:center; gap:10px; margin-top:6px; }
.buy-banner{
  margin-top:10px; font-size:.85rem; color:#fee2e2; background:rgba(239,68,68,.25);
  border:1px solid rgba(239,68,68,.45); border-radius:12px; padding:8px 10px;
}
@media(max-width:480px){
  .buy-grid{ grid-template-columns:1fr 1fr; }
}

/* ====== Toast correcto ====== */
.rt-toast{
  position:fixed; left:50%; bottom:22px; transform:translateX(-50%);
  z-index:9999; display:flex; align-items:center; gap:8px;
  padding:10px 14px; border-radius:12px; font-size:.92rem; font-weight:700;
  box-shadow:0 12px 30px rgba(0,0,0,.18); animation: toastIn .18s ease;
}
.rt-toast-correct{
  background:linear-gradient(135deg,#16a34a,#22c55e);
  color:#fff; border:1px solid rgba(255,255,255,.2);
}
.rt-toast-sub{ font-weight:600; opacity:.9; }
.rt-toast-dot{ width:10px; height:10px; border-radius:999px; background:#fff; box-shadow:0 0 0 6px rgba(255,255,255,.18); }
@keyframes toastIn { from{ transform:translateX(-50%) translateY(10px); opacity:0 } to{ transform:translateX(-50%) translateY(0); opacity:1 } }


/* ====== Toast correcto ====== */
.rt-toast{
  position:fixed; left:50%; bottom:22px; transform:translateX(-50%);
  z-index:9999; display:flex; align-items:center; gap:8px;
  padding:10px 14px; border-radius:12px; font-size:.92rem; font-weight:700;
  box-shadow:0 12px 30px rgba(0,0,0,.18); animation: toastIn .18s ease;
}
.rt-toast-correct{
  background:linear-gradient(135deg,#16a34a,#22c55e);
  color:#fff; border:1px solid rgba(255,255,255,.2);
}
.rt-toast-sub{ font-weight:600; opacity:.9; }
.rt-toast-dot{ width:10px; height:10px; border-radius:999px; background:#fff; box-shadow:0 0 0 6px rgba(255,255,255,.18); }
@keyframes toastIn { from{ transform:translateX(-50%) translateY(10px); opacity:0 } to{ transform:translateX(-50%) translateY(0); opacity:1 } }

  `}</style>
);
