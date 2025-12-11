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
import {
  ArrowLeft,
  Target,
  CheckCircle,
  ChevronRight,
  Wand2,
  Coins as CoinsIcon,
  HelpCircle,
  Gamepad2,
} from "lucide-react";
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
    <div className="reward-overlay" role="dialog" aria-modal="true" aria-label="Recompensa de la tarea">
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
              <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize="32" fontWeight="bold" fill="#8b4513">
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
            {coins > 0 ? "¡Sigue así, lo estás haciendo genial! 🎉" : "Ya habías reclamado las monedas de esta tarea."}
          </p>

          <div className="rt-buttons" style={{ marginTop: 16 }}>
            <button onClick={onBack} className="rt-btn rt-btn-light">
              Volver al Componente
            </button>
            {hasNext && (
              <button onClick={onNext} className="rt-btn rt-btn-primary rt-btn-inline">
                Siguiente tarea <ChevronRight size={16} />
              </button>
            )}
          </div>

          {onClose && (
            <button onClick={onClose} aria-label="Cerrar" className="rt-btn rt-btn-ghost reward-close-btn">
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
          Este comodín se aplicará <strong>solo al componente actual</strong>. No se comparte con otros componentes.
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

        {!canBuy && <div className="buy-banner">Necesitas {Math.max(0, price - coinsNow)} UTMCoins adicionales para completar la compra.</div>}
      </div>
    </div>
  );
}

/* ===================== Modal de respuesta correcta (auto-avance) ===================== */
function CorrectModal({ autoMs = 1800, onContinue }) {
  useEffect(() => {
    const t = setTimeout(() => onContinue?.(), autoMs);
    return () => clearTimeout(t);
  }, [autoMs, onContinue]);

  return (
    <div className="cm-overlay" role="dialog" aria-modal="true" aria-label="Respuesta correcta">
      <div className="cm-card">
        <div className="cm-icon">
          <CheckCircle size={28} />
        </div>
        <h3 className="cm-title">¡Respuesta correcta!</h3>
        <p className="cm-sub">Pasando a la siguiente actividad…</p>

        <div className="cm-progress" style={{ ["--cm-ms"]: `${autoMs}ms` }} />

        <div className="cm-actions">
          <button className="rt-btn rt-btn-success" onClick={onContinue}>
            Continuar ahora
          </button>
        </div>
      </div>
    </div>
  );
}



/* ===================== Subbloques reutilizables ===================== */
function TaskInfoCard({ tarea, isReview }) {
  if (!tarea) return null;
  return (
    <div className="rt-card rt-pop">
      <div className="rt-eyebrow rt-eyebrow-blue">Tarea</div>
      <h2 className="rt-title">{tarea.nombre}{isReview ? " — Revisión" : ""}</h2>
      {tarea.descripcion && <p className="rt-desc">{tarea.descripcion}</p>}
    </div>
  );
}

// Fisher–Yates in-place (retorna copia barajada)
function shuffleArray(list) {
  const a = Array.isArray(list) ? [...list] : [];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function ProgressBlock({ total, correctCount, pct, activities, queue, results, isReview, questionCount, gameCount, lives = 3 }) {
  return (
    <div className="rt-card">
      <div className="rt-chips">
        <span className="rt-chip rt-chip-q" title={`${questionCount} pregunta(s)`}>
          <HelpCircle size={14} /> <strong>{questionCount}</strong>
        </span>
        <span className="rt-chip rt-chip-g" title={`${gameCount} juego(s)`}>
          <Gamepad2 size={14} /> <strong>{gameCount}</strong>
        </span>
        <span className="rt-chip rt-chip-life" title="Vidas restantes">
          ❤️ <strong style={{ marginLeft: 4 }}>{lives}</strong>
        </span>
      </div>

      {/* Progreso general */}
      <div className="rt-row rt-row-between rt-row-gap" style={{ marginTop: 6 }}>
        <div className="rt-row rt-row-gap">
          <Target size={16} className="rt-icon-blue" />
          <strong className="rt-strong">{correctCount}</strong>
          <span className="rt-dim">/ {total} {isReview ? "contestadas" : "correctas"}</span>
        </div>
        <div className={`rt-badge ${pct === 100 ? "rt-badge-success" : ""}`}>{pct}%</div>
      </div>

      <div className="rt-progress">
        <div className="rt-progress-bar" style={{ width: `${pct}%` }} />
        <div className="rt-progress-stripes" />
      </div>

      {/* Mapa de puntos por actividad con indicador de actual */}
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
  );
}

function ComodinBlock({
  isReview,
  comodinLoading,
  comodin,
  canBuyComodin,
  buyingComodin,
  setConfirmBuyOpen,
  coinsNow,
  comodinMsg,
}) {
  if (isReview) return null;
  return (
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
          <span className="rt-dim">Necesitas {Math.max(0, (Number(comodin.price || 0) - coinsNow))} UTMCoins más</span>
        )}
      </div>

      {comodinMsg.msg && (
        <div className={`rt-banner ${comodinMsg.type === "ok" ? "rt-banner-ok" : "rt-banner-err"}`} style={{ marginTop: 8 }}>
          {comodinMsg.msg}
        </div>
      )}
    </div>
  );
}

/* ===================== Hook unificado de controles (skip/retry/consumos + vidas) ===================== */
function useTaskControls({ tareaId, componentId, goNext, getComodinesState, callComodin, onOpenBuyComodin }) {
  const [estado, setEstado] = React.useState({
    comodines: 3,
    sinGanancias: false,
    bloqueadoGlobal: false,
    vidas: 3,                 // 👈 NUEVO
  });

  const [modals, setModals] = React.useState({
    skipBlocked: false,
    noComodines: false,
    sinGanancias: false,
    noLives: false,           // 👈 NUEVO
  });

  const refresh = React.useCallback(async () => {
    if (!getComodinesState) return;
    if (!componentId && !tareaId) return;

    // 👈 Pedimos estado con ambos IDs: vidas por tarea, comodines por componente
    const data = await getComodinesState({
      componenteId: componentId ?? undefined,
      tareaId: tareaId ?? undefined,
    }).catch(() => null);

    setEstado((s) => ({
      ...s,
      comodines: Number.isFinite(data?.comodines_restantes) ? Number(data.comodines_restantes) : s.comodines,
      vidas: Number.isFinite(data?.vidas_restantes) ? Number(data.vidas_restantes) : s.vidas,
      sinGanancias: !!data?.sin_ganancias,
      bloqueadoGlobal: !!data?.bloqueado_global,
    }));
  }, [componentId, tareaId, getComodinesState]);


  React.useEffect(() => { refresh(); }, [refresh]);

  const applyServerState = (data, fallback = {}) => {
    setEstado((s) => {
      const comodines = Number.isFinite(data?.comodines_restantes) ? data.comodines_restantes : (fallback.decComodin ? Math.max(0, s.comodines - 1) : s.comodines);
      const vidas = Number.isFinite(data?.vidas_restantes) ? data.vidas_restantes : (fallback.decVida ? Math.max(0, s.vidas - 1) : s.vidas);
      const sinG = !!data?.sin_ganancias || comodines <= 0;
      const bloqueadoG = !!data?.bloqueado_global && !sinG ? data.bloqueado_global : s.bloqueadoGlobal;
      return { ...s, comodines, vidas, sinGanancias: sinG, bloqueadoGlobal: bloqueadoG };
    });
  };

  // Consumo genérico de comodín (pista/reintentar/otros)
  const consume = async (kind) => {
    const id = String(componentId ?? tareaId ?? "");
    if (!id || !callComodin) return { ok: false };
    if (estado.comodines <= 0) {
      setModals(m => ({ ...m, noComodines: true }));
      return { ok: false, reason: "no-comodines" };
    }
    try {
      const data = await callComodin(id, {
        kind,
        componenteId: componentId ?? undefined,
        tareaId: componentId ? undefined : tareaId,
      });
      applyServerState(data, { decComodin: 1 });
      return { ok: true, ...data };
    } catch (e) {
      return { ok: false, error: e };
    }
  };

  // Reintentar (usa comodín)
  const retry = async () => consume("reintentar");

  // Saltar
  const skip = ({ locked } = {}) => {
    if (locked && !estado.sinGanancias && !estado.bloqueadoGlobal && estado.comodines > 0) {
      setModals(m => ({ ...m, skipBlocked: true }));
      return;
    }
    goNext();
  };
  const confirmSkipBlocked = () => {
    setModals(m => ({ ...m, skipBlocked: false }));
    setEstado(s => ({ ...s, bloqueadoGlobal: true }));
    goNext();
  };

  const loseLife = async () => {
    // Si ya no hay vidas antes de intentar quitar otra:
    if (estado.vidas <= 0) {
      // 🔒 Solo bloquear si TAMBIÉN no hay comodines
      if (estado.comodines <= 0) {
        setModals(m => ({ ...m, noLives: true }));
        onOpenBuyComodin?.();
      }
      // 👇 Si hay comodines, NO mostramos modal; el usuario puede usar Reintentar/Pista
      return;
    }

    let afterLives = Math.max(0, estado.vidas - 1);
    let srvComodines = estado.comodines;
    let srvVidas = afterLives;

    const ownerCompId = componentId ?? null;
    const idForCall = String(ownerCompId ?? tareaId ?? "");

    try {
      const data = await callComodin?.(idForCall, {
        kind: "quitar_vida",
        componenteId: ownerCompId ?? undefined,
        tareaId,
      });

      srvVidas = Number.isFinite(data?.vidas_restantes) ? Number(data.vidas_restantes) : afterLives;
      srvComodines = Number.isFinite(data?.comodines_restantes) ? Number(data.comodines_restantes) : estado.comodines;
      applyServerState(data, { decVida: !Number.isFinite(data?.vidas_restantes) ? 1 : 0 });
    } catch {
      setEstado(s => ({ ...s, vidas: afterLives }));
      srvVidas = afterLives;
      srvComodines = estado.comodines;
    }

    // Si te quedaste sin vidas:
    if (srvVidas <= 0) {
      if (srvComodines <= 0) {
        // 👉 Sin comodines: mostramos modal y ofrecemos compra
        setModals(m => ({ ...m, noLives: true }));
        onOpenBuyComodin?.();
      }
      // 👉 Con comodines: NO mostramos modal. El usuario puede usar Reintentar/Pista.
    }
  };


  return {
    estado,              // { comodines, sinGanancias, bloqueadoGlobal, vidas }
    consume,
    retry,
    skip,
    loseLife,            // 👈 NUEVO
    modals, setModals,
    confirmSkipBlocked,
    refresh,
  };
}



/* ============================= Componente principal ============================= */
export default function ResolverTarea() {
  const { codigoCurso, tareaId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { setFooterVisible } = useOutletContext() || {};
  const [hardLockNoLives, setHardLockNoLives] = useState(false);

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
    // ✅ funciones de comodines:
    getComodinesState,
    useComodin: callComodin, // 👈 alias: ya no “parece” hook
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [curso, setCurso] = useState(null);
  const [tarea, setTarea] = useState(null);

  // toast de correcta + temporizador para auto avance
  const [showCorrectToast, setShowCorrectToast] = useState(false);
  const correctToastTimerRef = useRef(null);
  const AUTO_ADVANCE_MS = 2000;

  // avanzar después del toast
  const advanceAfterCorrect = useCallback(() => {
    setQueue((prevQueue) => {
      if (!prevQueue.length) return prevQueue;
      const [, ...rest] = prevQueue;
      return rest;
    });
  }, []);

  // componente dueño
  const [componentId, setComponentId] = useState(location.state?.componentId ?? null);
  const [nextTask, setNextTask] = useState(null);

  // ==== Quick-buy de comodín ====
  const [comodin, setComodin] = useState(null);
  const [comodinLoading, setComodinLoading] = useState(false);
  const [buyingComodin, setBuyingComodin] = useState(false);
  const [comodinMsg, setComodinMsg] = useState({ type: "", msg: "" });
  const [comodinesRefreshKey, setComodinesRefreshKey] = useState(0);
  const [confirmBuyOpen, setConfirmBuyOpen] = useState(false);

  const ensureLivesOnEnter = useCallback(
    async (compId) => {
      if (!compId && !tareaId) return;
      try {
        // 👇 Pedimos STATE con ambos IDs para leer vidas correctas de la tarea
        const st = await getComodinesState?.({
          componenteId: compId ?? undefined,
          tareaId: Number(tareaId),
        }).catch(() => null);

        const vidas = Number(st?.vidas_restantes ?? NaN);

        // Si el backend reporta 0 vidas, reseteamos vidas de la TAREA
        if (Number.isFinite(vidas) && vidas <= 0 && compId) {
          await callComodin?.(String(compId), {
            kind: "reset_vidas",
            componenteId: compId,
            tareaId: Number(tareaId),
          });
        }
      } catch { /* no-op */ }
    },
    [getComodinesState, callComodin, tareaId]
  );



  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setComodinLoading(true);
        const res = await fetchStoreItems?.({ onlyActive: true }).catch(() => ({}));
        const raw = Array.isArray(res?.items) ? res.items : res?.products || [];
        const first = raw.find((it) => String(it?.categoria ?? it?.tipo ?? "").toLowerCase() === "comodin");
        if (alive && first) {
          setComodin({
            id: first.id,
            nombre: first.nombre || first.name || "Comodín",
            price: Number(first.precio_coins ?? first.price_coins ?? first.price ?? 0),
            activo: (first.activo ?? first.active ?? true) === true,
            stock: first.stock_infinito === true ? null : first.stock_actual ?? first.stock ?? null,
            limit_per_user: first.limit_per_user ?? first.limit ?? null,
          });
        }
      } finally {
        alive && setComodinLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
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
  const norm = (s) => toStr(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  const toArray = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);
  const isPlainObject = (x) => x != null && typeof x === "object" && !Array.isArray(x);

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

  const buildSubmissionPayload = (cursoId, tareaIdNum, acts, resMap) => {
    const qActs = acts.filter((a) => a.tipo_actividad === "pregunta");
    const answers = qActs.map((a) => {
      const r = resMap[a.id] || {};
      const tipo = r?.meta?.tipo_pregunta || a?.tipo_pregunta || a?.tipo || "pregunta";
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
    const gActs = acts.filter((a) => a.tipo_actividad === "juego");
    const actividades = gActs.map((a) => {
      const r = resMap[a.id] || {};
      return { id: a.id, tipo: "juego", correct: !!r.correct, attempts: 1 };
    });
    return { curso_id: Number(cursoId), tarea_id: Number(tareaIdNum), actividades };
  };

  const collectTaskActivities = useCallback((tareaObj) => {
    if (!tareaObj) return [];
    const childActs = Array.isArray(tareaObj.children) ? tareaObj.children.filter((ch) => ch?.tipo === "actividad") : [];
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

  const questionCount = useMemo(() => activities.filter((a) => a.tipo_actividad === "pregunta").length, [activities]);
  const gameCount = useMemo(() => activities.filter((a) => a.tipo_actividad === "juego").length, [activities]);
  const pct = total ? Math.round((correctCount / total) * 100) : 0;

  /* ====================== envío/completado ====================== */
  const sendTaskCompletion = useCallback(async () => {
    if (!curso || !tarea || !reportTaskCompletion) return null;

    const finishedAt = new Date();
    const answersPayload = buildSubmissionPayload(curso.id, tarea.id, activities, results);

    const metaWrap = {
      ...answersPayload,
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),
      component_id: componentId ?? null,
      meta: { from: "ResolverTarea.jsx", user_agent: navigator?.userAgent ?? "" },
    };

    const r = await reportTaskCompletion(metaWrap);
    sentCompletionRef.current = true;
    setCompletionSent(true);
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
      const arr = Array.isArray(value?.correctas) ? value.correctas : Array.isArray(value) ? value : value == null ? [] : [value];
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

              setResults((prev) => {
                const merged = { ...prev };
                for (const [id, entry] of Object.entries(map)) {
                  const prevEntry = prev[id] || {};
                  merged[id] = {
                    ...prevEntry,
                    ...entry,
                    correct: prevEntry.correct || entry.correct,
                    attempts: prevEntry.attempts ?? entry.attempts ?? 1,
                  };
                }
                return merged;
              });

              setQueue([]);
            }
          } catch (e) {
            console.warn("No se pudo actualizar la revisión con getTaskSubmission:", e);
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
    showCorrectToast,
    completionSent,
    wasCompletedBefore,
    curso,
    tarea,
    sendTaskCompletion,
    getTaskSubmission,
    activities,
    tareaId,
  ]);

  useEffect(
    () => () => {
      if (correctToastTimerRef.current) clearTimeout(correctToastTimerRef.current);
    },
    []
  );

  /* ============================ carga inicial ============================ */
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    (async () => {
      setLoading(true);
      try {
        // 1. Buscar curso por código
        const courseData = await fetchCourses({ search: codigoCurso });
        const foundCourse = courseData.courses.find((c) => c.codigo_curso === codigoCurso);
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
          .find((t) => String(t.id) === String(tid) && t.tipo === "tarea");

        if (!tareaNode) throw new Error("Tarea no encontrada");
        setTarea(tareaNode);

        // 4. Actividades de la tarea (barajar solo en modo "start")
        const rawActs = collectTaskActivities(tareaNode);
        const acts = isReview ? rawActs : shuffleArray(rawActs);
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

          const tareasList = (compNode?.children || []).filter((t) => t.tipo === "tarea");
          const idx = tareasList.findIndex((t) => String(t.id) === String(tid));
          if (idx >= 0 && idx + 1 < tareasList.length) next = tareasList[idx + 1];
        } catch { }

        setNextTask(next);

        // ✅ Asegura vidas al entrar (si están en 0 => reset a 3)
        try {
          const ownerCompId = componentId ?? compId;
          await ensureLivesOnEnter(ownerCompId);
        } catch { /* no-op */ }

        // 7. Si estamos en modo Revisión, precargamos respuestas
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

  useEffect(
    () => () => {
      setFooterVisible?.(true);
    },
    [setFooterVisible]
  );

  // ============================== SALIDA / BLOQUEO ==============================
  const [canLeaveSafely, setCanLeaveSafely] = useState(isReview || wasCompletedBefore || false);

  useEffect(() => {
    if (isReview || wasCompletedBefore || done || completionSent) {
      setCanLeaveSafely(true);
      setConfirmExitOpen(false);
    }
  }, [isReview, wasCompletedBefore, done, completionSent]);

  const canLeaveSafelyRef = useRef(canLeaveSafely);
  useEffect(() => {
    canLeaveSafelyRef.current = canLeaveSafely;
  }, [canLeaveSafely]);

  const leaveNow = useCallback(async () => {
    isTryingHardLeaveRef.current = true;

    if (!isReview && done && !completionSent && !wasCompletedBefore && curso && tarea) {
      try {
        setSending(true);
        await sendTaskCompletion();
      } finally {
        setSending(false);
      }
    }

    if (componentId) {
      navigate(`/curso/${codigoCurso}/tarea/${componentId}`, { replace: true });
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

  const attemptLeave = useCallback(() => {
    if (canLeaveSafelyRef.current) {
      leaveNow();
    } else {
      setConfirmExitOpen(true);
    }
  }, [leaveNow]);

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
      if (isTryingHardLeaveRef.current) return;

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

  // === Controles unificados para Saltar/Reintentar/Consumos de comodines ===
  const controls = useTaskControls({
    tareaId: tarea?.id,
    componentId,                 // 👈 importante: vidas a nivel de componente
    goNext,
    getComodinesState,
    callComodin,
    onOpenBuyComodin: () => setConfirmBuyOpen(true),  // 👈 abre compra si te quedas sin vidas
  });

  useEffect(() => {
    const v = controls?.estado?.vidas ?? 0;
    const c = controls?.estado?.comodines ?? 0;

    if (v <= 0 && c <= 0) {
      // ✅ Solo bloquear/sugerir salida si NO hay comodines
      setCanLeaveSafely(true);
      setConfirmExitOpen(false);
      setHardLockNoLives(true);
    } else {
      // ❌ No bloquear si hay comodines disponibles
      setHardLockNoLives(false);
    }
  }, [controls?.estado?.vidas, controls?.estado?.comodines]);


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
        setShowCorrectToast(true); // mostrará modal y auto-avance
      } else {
        controls.loseLife();       // 👈 resta 1 vida al fallar
      }
    },
    [isReview, currentIndex, currentActivity, results, controls]
  );



  const handleGoNextTask = useCallback(
    async () => {
      if (isReview || !nextTask) return;
      try {
        if (done && !completionSent && !wasCompletedBefore && curso && tarea) {
          setSending(true);
          await sendTaskCompletion();
        }
      } finally {
        setSending(false);
      }
      const targetUrl = `/curso/${codigoCurso}/tarea/${nextTask.id}/resolver`;
      window.location.assign(targetUrl);
    },
    [isReview, nextTask, done, completionSent, wasCompletedBefore, curso, tarea, sendTaskCompletion, codigoCurso]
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
        <button onClick={attemptLeave} disabled={sending} className="rt-btn rt-btn-back">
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
        {/* ===== SIDEBAR ===== */}
        <aside className="rt-sidebar">
          {/* Topbar / volver (solo desktop) */}
          <div className="rt-topbar">
            <button onClick={attemptLeave} disabled={sending} className="rt-btn rt-btn-back">
              <ArrowLeft size={16} />
              <span>{sending ? "Guardando…" : "Volver"}</span>
            </button>
          </div>

          <TaskInfoCard tarea={tarea} isReview={isReview} />
          <ProgressBlock
            total={total}
            correctCount={correctCount}
            pct={pct}
            activities={activities}
            queue={queue}
            results={results}
            isReview={isReview}
            questionCount={questionCount}
            gameCount={gameCount}
            lives={controls.estado.vidas}         // 👈 NUEVO
          />

          <ComodinBlock
            isReview={isReview}
            comodinLoading={comodinLoading}
            comodin={comodin}
            canBuyComodin={canBuyComodin}
            buyingComodin={buyingComodin}
            setConfirmBuyOpen={setConfirmBuyOpen}
            coinsNow={coinsNow}
            comodinMsg={comodinMsg}
          />
          {/* (Se eliminó KPIsBlock por solicitud) */}
        </aside>

        {/* ===== CONTENIDO PRINCIPAL ===== */}
        <main className="rt-main">
          {!isReview ? (
            done ? (
              <div className="rt-done">
                <div className="rt-done-icon">
                  <CheckCircle size={36} />
                </div>

                <h3 className="rt-done-title">¡Tarea Completada!</h3>

                <p className="rt-done-desc">Todas las actividades fueron respondidas correctamente.</p>

                <div className="rt-buttons" style={{ marginTop: 8 }}>
                  <button onClick={attemptLeave} className="rt-btn rt-btn-light">
                    Volver al Componente
                  </button>
                  {!!nextTask && (
                    <button onClick={handleGoNextTask} className="rt-btn rt-btn-success rt-btn-inline">
                      Siguiente tarea <ChevronRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            ) : currentActivity ? (
              <ActivityRunner
                key={currentActivity?.id}
                activity={currentActivity}
                onResult={handleResult}
                componentId={componentId}
                comodinesRefreshKey={comodinesRefreshKey}
                showInlineCorrect={showCorrectToast}
                controls={controls}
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

      {showCorrectToast && (
        <CorrectModal
          autoMs={AUTO_ADVANCE_MS}
          onContinue={() => {
            setShowCorrectToast(false);
            advanceAfterCorrect();
          }}
        />
      )}
      {showReward && !showCorrectToast && (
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
        message={done ? "Vas a salir de esta tarea." : "Todavía no has terminado. ¿Seguro que quieres salir?"}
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
          onCancel={() => {
            setConfirmBuyOpen(false);
            if (hardLockNoLives || controls?.estado?.vidas <= 0) {
              // Canceló la compra sin vidas: salir al componente
              leaveNow();
            }
          }}
          onConfirm={async () => {
            await buyOneComodin();
            setConfirmBuyOpen(false);
          }}
        />
      )}


      {/* ===== Modales centralizados para skip/retry/coins ===== */}
      {controls.modals.skipBlocked && (
        <div className="cxm-overlay">
          <div className="cxm-card">
            <div className="cxm-ribbon">Acción sensible</div>
            <h4 className="cxm-title">¿Saltar actividad bloqueada?</h4>
            <p className="cxm-msg">
              Si saltas estando bloqueado, <b>todas las preguntas</b> quedarán bloqueadas hasta que uses un comodín.
            </p>
            <div className="cxm-actions">
              <button className="rt-btn cxm-btn-cancel" onClick={() => controls.setModals(m => ({ ...m, skipBlocked: false }))}>
                Cancelar
              </button>
              <button className="rt-btn cxm-btn-confirm" onClick={controls.confirmSkipBlocked}>
                Saltar y bloquear todo
              </button>
            </div>
          </div>
        </div>
      )}

      {controls.modals.noComodines && (
        <div className="cxm-overlay">
          <div className="cxm-card">
            <div className="cxm-ribbon" style={{ background: 'linear-gradient(90deg,#f59e0b,#fbbf24)' }}>Aviso</div>
            <h4 className="cxm-title">Comodines agotados</h4>
            <p className="cxm-msg">No puedes usar <b>Reintentar</b> ni <b>Pista</b> en esta tarea.</p>
            <div className="cxm-actions">
              <button className="rt-btn cxm-btn-cancel" onClick={() => controls.setModals(m => ({ ...m, noComodines: false }))}>
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {controls.modals.sinGanancias && (
        <div className="cxm-overlay">
          <div className="cxm-card">
            <div className="cxm-ribbon" style={{ background: 'linear-gradient(90deg,#16a34a,#22c55e)' }}>Economía</div>
            <h4 className="cxm-title">Sin UTM Coins en esta tarea</h4>
            <p className="cxm-msg">Puedes continuar, pero no ganarás monedas por las respuestas correctas.</p>
            <div className="cxm-actions">
              <button className="rt-btn cxm-btn-cancel" onClick={() => controls.setModals(m => ({ ...m, sinGanancias: false }))}>
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {controls.modals.noLives && (
        <div className="cxm-overlay">
          <div className="cxm-card">
            <div className="cxm-ribbon" style={{ background: 'linear-gradient(90deg,#0f172a,#1f2937)' }}>Vidas agotadas</div>
            <h4 className="cxm-title">Te has quedado sin vidas</h4>

            {controls.estado.comodines > 0 ? (
              <p className="cxm-msg">
                No puedes seguir intentando sin comodín. Usa <b>Reintentar</b> o <b>Pista</b> (consumen comodín) para continuar con la tarea.
              </p>
            ) : (
              <p className="cxm-msg">
                No puedes seguir intentando por ahora. Compra un <b>comodín</b> para continuar o vuelve al componente.
              </p>
            )}

            <div className="cxm-actions">
              {controls.estado.comodines > 0 ? (
                // 👉 Solo cerrar el modal si aún tiene comodines (no forzamos compra)
                <button
                  className="rt-btn cxm-btn-cancel"
                  onClick={() => controls.setModals(m => ({ ...m, noLives: false }))}
                >
                  Entendido
                </button>
              ) : (
                // 👉 Sin comodines: sí ofrecemos compra directa
                <button
                  className="rt-btn cxm-btn-cancel"
                  onClick={() => {
                    controls.setModals(m => ({ ...m, noLives: false }));
                    setConfirmBuyOpen(true);
                  }}
                >
                  Comprar comodín
                </button>
              )}

              {/* Salida rápida siempre disponible */}
              <button className="rt-btn cxm-btn-confirm" onClick={leaveNow}>
                Volver al componente
              </button>
            </div>
          </div>
        </div>
      )}


      {RT_STYLES}
    </div>
  );
}

/* ================= Renderers puente ================= */
function ActivityRunner({ activity, onResult, componentId, comodinesRefreshKey, showInlineCorrect, controls }) {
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
        controls={controls}                 // ✅ NUEVO
      />
    );
  }

  if (isQuestion) {
    return (
      <PreguntaRenderer
        question={activity}
        onResult={onResult}
        componentId={componentId}
        comodinesRefreshKey={comodinesRefreshKey}
        showInlineCorrect={showInlineCorrect}
        controls={controls}                 // ✅ NUEVO
      />
    );
  }

  return (
    <div className="rt-fallback">
      <div className="rt-eyebrow rt-eyebrow-blue">Actividad</div>
      <h3 className="rt-title-sm">{activity?.nombre || activity?.titulo || "Actividad"}</h3>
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
          <div key={a.id} className={`rt-review-card ${r.correct ? "rt-review-ok" : ""}`}>
            <div className="rt-row rt-row-between">
              <strong className="rt-review-strong">Actividad {idx + 1}: {a.titulo || a.nombre || a.tipo_actividad}</strong>
              {r.correct && <span className="rt-dot rt-dot-ok" />}
            </div>

            <div className="rt-review-grid">
              <div className="rt-review-col">
                <div className="rt-eyebrow rt-eyebrow-blue">Tu respuesta</div>
                <div className="rt-review-val">{showAnswer}</div>
              </div>
              <div className="rt-review-col">
                <div className="rt-eyebrow rt-eyebrow-blue">Respuesta correcta</div>
                <div className="rt-review-val">{showExpected}</div>
              </div>

              {r.meta?.explicacion && (
                <div className="rt-explain">
                  <div className="rt-eyebrow rt-eyebrow-blue">Explicación</div>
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

  /* header compacto (visible solo en móvil) */
  .rt-header-mobile {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  .rt-header-mobile-info { flex:1; min-width:0; }
  .rt-mobile-title{
    font-weight:700; font-size:1rem; color:var(--rt-text-main);
    line-height:1.2; word-break:break-word;
  }
  .rt-eyebrow {
    font-size: .7rem; text-transform: uppercase; font-weight:600;
    letter-spacing:.08em; color: var(--rt-text-dim);
  }
  .rt-eyebrow-blue { color: var(--rt-blue-main); }

  /* ========================= GRID POR ÁREAS ========================= */
  .rt-container {
    max-width: 1280px;
    width: 100%;
    margin: 0 auto;
    display: grid;
    column-gap: clamp(16px,2vw,24px);
    row-gap: 16px;
    grid-template-columns: 320px minmax(0,1fr);
    grid-template-areas:
      "sidebar main";
    align-items: start;
    flex: 1 1 auto;
    min-height: 0;
  }
  .rt-sidebar { grid-area: sidebar; }
  .rt-main { grid-area: main; }

  /* MAIN CONTENT */
  .rt-main {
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
    position: sticky;
    top: 10px;
    align-self: start;
    display: grid;
    gap: 12px;
    height: fit-content;
  }
    .rt-chip-life{
  background:#fee2e2;
  color:#b91c1c;
  border-color:#fecaca;
}

  /* Top bar (volver) solo desktop */
  .rt-topbar { display:flex; justify-content:flex-start; }

  /* CARD BASE */
  .rt-card {
    background: var(--rt-card-bg);
    border: 1px solid var(--rt-card-border);
    border-radius: var(--rt-card-radius);
    box-shadow: var(--rt-shadow-card);
    padding: 14px 16px;
  }

  .rt-pop { position: relative; overflow: hidden; }
  .rt-pop:before{
    content:""; position:absolute; inset:0; pointer-events:none;
    background: radial-gradient(500px 200px at -10% -20%, rgba(15,95,184,0.10), transparent 70%);
  }

  .rt-title {
    margin: 4px 0 4px; font-size: 1rem; color: var(--rt-text-main);
    font-weight: 800; letter-spacing: .02em; line-height:1.25; word-break: break-word;
  }
  .rt-title-sm { margin: 4px 0; font-size: .95rem; font-weight:700; color:var(--rt-text-main); }
  .rt-desc { margin: 4px 0 0; color: var(--rt-text-dim); font-size:.9rem; line-height:1.35; }

  .rt-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
  .rt-row-between { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; flex-wrap:wrap; }
  .rt-row-gap { gap:8px; }

  .rt-icon-blue { color: var(--rt-blue-main); }
  .rt-strong { font-weight:700; color:var(--rt-text-main); }

  /* BADGES / PILLS */
  .rt-badge {
    padding: 4px 10px; border-radius: var(--rt-radius-pill); border:1px solid var(--rt-card-border);
    background:#f8fafc; font-weight:700; font-size:.75rem; color:var(--rt-text-main);
    line-height:1.2; box-shadow: 0 1px 2px rgba(0,0,0,.04) inset;
  }
  .rt-badge-success { background: var(--rt-green-bg); border-color: var(--rt-green-border); color: var(--rt-green-main); }

  /* PROGRESS BAR */
  .rt-progress {
    position: relative; height: 10px; border-radius: var(--rt-radius-pill);
    overflow: hidden; border:1px solid var(--rt-card-border); background: #f1f59; margin-top: 10px;
  }
  .rt-progress-bar {
    position:absolute; inset:0; width:0; background: linear-gradient(90deg,#4f46e5,#7c3aed);
    animation: rtGrow .45s ease;
  }
  .rt-progress-stripes {
    position:absolute; inset:0; background-size:20px 20px;
    background-image:linear-gradient(45deg,rgba(255,255,255,.4) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.4) 50%,rgba(255,255,255,.4) 75%,transparent 75%,transparent);
    mix-blend-mode: soft-light; animation: rtMove 1.2s linear infinite; pointer-events:none;
  }

  /* DOTS */
  .rt-dots { display:flex; flex-wrap:wrap; gap:6px; margin-top:12px; }
  .rt-dot { width:12px; height:12px; border-radius:var(--rt-radius-pill); background:#e2e8f0; border:1px solid var(--rt-card-border); }
  .rt-dot-ok { background: var(--rt-green-bg); border-color: var(--rt-green-border); box-shadow:0 0 0 2px rgba(22,163,74,.15); }
  .rt-dot-current { outline:2px solid var(--rt-blue-main); box-shadow:0 0 0 2px rgba(15,95,184,.25); }

  /* Chips */
  .rt-chips{ display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
  .rt-chip{
    display:inline-flex; align-items:center; gap:6px; padding:4px 8px;
    border-radius:9999px; border:1px solid; font-size:.85rem; line-height:1; white-space:nowrap;
  }
  .rt-chip svg{ width:14px; height:14px; }
  .rt-chip-q{ background:#fff7ed; color:#c2410c; border-color:#fed7aa; }
  .rt-chip-g{ background:#f5f3ff; color:#6d28d9; border-color:#ddd6fe; }

  /* BUTTONS */
  .rt-buttons { display:flex; flex-wrap:wrap; row-gap:8px; column-gap:10px; justify-content:center; }
  .rt-btn {
    position:relative; overflow:hidden; display:inline-flex; align-items:center; justify-content:center;
    gap:8px; padding:10px 14px; border-radius:10px; border:1px solid var(--rt-card-border);
    background:#fff; color:var(--rt-text-main); font-weight:700; font-size:.9rem; cursor:pointer; line-height:1.2;
    transition:transform .12s ease, box-shadow .15s ease, background .15s ease;
  }
  .rt-btn:hover { transform: translateY(-1px); box-shadow: var(--rt-shadow-hover); }
  .rt-btn-primary{ background: linear-gradient(90deg,#4f46e5,#7c3aed); color:#fff; border:none; box-shadow: 0 10px 24px rgba(99,102,241,.18); }
  .rt-btn-primary:hover{ filter:brightness(1.05); }
  .rt-btn-success{ background: var(--rt-green-main); border:none; color:#fff; }
  .rt-btn-light{ background:#f8fafc; border:1px solid var(--rt-card-border); color:#var(--rt-text-main); }
  .rt-btn-ghost{ background:#fff; border:1px solid var(--rt-card-border); color:#var(--rt-text-dim); }
  .rt-btn-inline{ display:inline-flex; align-items:center; }

  .rt-btn-back {
    background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset; font-weight:600; font-size:.85rem;
    line-height:1.2; color:#0f172a; padding:8px 12px;
  }

  /* ====== CorrectModal (blanco + verde) ====== */
.cm-overlay{
  position:fixed; inset:0; z-index:10000;
  display:grid; place-items:center; padding:16px;
  background:rgba(0,0,0,.55); backdrop-filter:blur(6px);
  animation: cxmFade .2s ease;
}
.cm-card{
  width:min(92vw, 420px);
  background:#ffffff; color:var(--rt-text-main);
  border:1px solid var(--rt-green-border);
  border-radius:18px; box-shadow:0 30px 80px rgba(0,0,0,.35);
  padding:18px 16px 14px; text-align:center; animation: cxmPop .28s cubic-bezier(.16,1,.3,1);
}
.cm-icon{
  width:48px; height:48px; border-radius:9999px; margin:0 auto 8px;
  display:flex; align-items:center; justify-content:center;
  background:var(--rt-green-bg); color:var(--rt-green-main); border:1px solid var(--rt-green-border);
}
.cm-title{ margin:0; font-size:1.05rem; font-weight:900; color:var(--rt-text-main); }
.cm-sub{ margin:4px 0 10px; font-size:.9rem; color:var(--rt-text-dim); }
.cm-actions{ display:flex; justify-content:center; gap:10px; }
.cm-progress{
  position:relative; height:3px; background:#e5e7eb; border-radius:999px; overflow:hidden; margin:8px 0 12px;
}
.cm-progress::before{
  content:""; position:absolute; inset:0 auto 0 0; width:0;
  background:var(--rt-green-main);
  animation: cmFill var(--cm-ms, 1800ms) linear forwards;
}
@keyframes cmFill { to { width:100%; } }

/* ====== Tarea Completada (blanco + verde) ====== */
.rt-done{
  border:1px solid var(--rt-green-border);
  background:#ffffff; border-radius:16px; padding:20px;
  text-align:center; color:var(--rt-text-main);
  box-shadow: var(--rt-shadow-card);
}
.rt-done-icon{
  width:48px; height:48px; border-radius:9999px; margin:0 auto 6px;
  display:flex; align-items:center; justify-content:center;
  background:var(--rt-green-bg); color:var(--rt-green-main); border:1px solid var(--rt-green-border);
}
.rt-done-title{ margin:0; font-size:1.25rem; font-weight:900; color:var(--rt-text-main); }
.rt-done-desc{ margin:2px 0 0; font-size:.9rem; color:var(--rt-text-dim); }

/* ====== Pequeños fixes ====== */
.rt-btn-light{ color: var(--rt-text-main); }          /* antes tenía un #var... */
.rt-progress { background:#f1f5f9; }                  /* corregido hex inválido */


  /* FALLBACK / EMPTY */
  .rt-fallback, .rt-empty {
    border:1px solid var(--rt-card-border); background:var(--rt-card-bg); border-radius:16px;
    box-shadow:var(--rt-shadow-card); padding:16px; text-align:center; color:var(--rt-text-dim); font-size:.9rem;
  }

  /* REVIEW LIST */
  .rt-review { display:grid; gap:12px; }
  .rt-review-card {
    background: var(--rt-card-bg); border:1px solid var(--rt-card-border); border-radius: var(--rt-card-radius);
    box-shadow: var(--rt-shadow-card); padding:14px 16px; transition: box-shadow .15s ease, transform .15s ease;
  }
  .rt-review-card:hover { box-shadow: var(--rt-shadow-hover); transform: translateY(-1px); }
  .rt-review-ok { background: linear-gradient(135deg,#ffffff 0%,#f1f8e9 100%); border-color: var(--rt-green-border); box-shadow:0 8px 24px rgba(0,0,0,.05); }
  .rt-review-strong { font-weight:600; color:var(--rt-text-main); font-size:.9rem; line-height:1.3; }
  .rt-review-grid { display:grid; gap:12px; margin-top:12px; }
  .rt-review-col .rt-review-val{ font-size:.9rem; color:var(--rt-text-main); line-height:1.4; word-break:break-word; }
  .rt-explain { border-top:1px dashed var(--rt-card-border); padding-top:8px; }
  .rt-explain-text { color:var(--rt-text-dim); font-size:.85rem; line-height:1.4; word-break:break-word; }

  /* ====== Toast correcto + barra ====== */
  .rt-toast{
    position:fixed; left:50%; bottom:22px; transform:translateX(-50%);
    z-index:9999; display:flex; align-items:center; gap:8px;
    padding:10px 14px 14px; border-radius:12px; font-size:.92rem; font-weight:700;
    box-shadow:0 12px 30px rgba(0,0,0,.18); animation: toastIn .18s ease;
  }
  .rt-toast-correct{ background:linear-gradient(135deg,#16a34a,#22c55e); color:#fff; border:1px solid rgba(255,255,255,.2); }
  .rt-toast-sub{ font-weight:600; opacity:.9; }
  .rt-toast-dot{ width:10px; height:10px; border-radius:999px; background:#fff; box-shadow:0 0 0 6px rgba(255,255,255,.18); }
  .rt-toast-progress{
    position:absolute; left:0; right:0; bottom:0; height:3px; background:rgba(255,255,255,.9);
    transform-origin:left; animation: rtToastProgress linear forwards;
  }
  @keyframes rtToastProgress { from{ transform:scaleX(0); } to{ transform:scaleX(1); } }
  @keyframes toastIn { from{ transform:translateX(-50%) translateY(10px); opacity:0 } to{ transform:translateX(-50%) translateY(0); opacity:1 } }

  /* ================= Overlay recompensa ================= */
  .reward-overlay {
    position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center;
    background: radial-gradient(circle at center, rgba(16, 185, 129, 0.15), transparent 70%), rgba(0, 0, 0, 0.85);
    backdrop-filter: blur(8px); animation: rewardFadeIn 0.3s ease; padding:16px;
  }
  .reward-container {
    position: relative; width: min(90vw, 420px); padding: 3rem 2rem;
    background: linear-gradient(135deg, #0a1f0d 0%, #1a3a1f 100%);
    border: 2px solid rgba(16, 185, 129, 0.3); border-radius: 24px;
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 60px rgba(16, 185, 129, 0.3);
    animation: rewardBounceIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55); color: #fff; text-align:center;
  }
  .reward-content { position: relative; z-index: 2; text-align: center; }
  .reward-close-btn {
    position:absolute; top:10px; right:10px; padding:4px 8px; font-size:1rem; line-height:1; border-radius:8px;
    background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#fff; font-weight:600;
  }
  .reward-coin-wrapper { position: relative; display: inline-block; margin-bottom: 1.5rem; animation: rewardCoinFloat 1.5s ease-in-out infinite; }
  .reward-coin { display: block; filter: drop-shadow(0 10px 30px rgba(255, 215, 0, 0.4)); animation: rewardCoinRotate 3s linear infinite; }
  .reward-coin-shine {
    position: absolute; inset: 0; background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
    border-radius: 50%; animation: rewardShine 2s ease-in-out infinite; pointer-events: none;
  }
  .reward-title {
    margin: 0 0 1rem; font-size: 2rem; font-weight: 900;
    background: linear-gradient(135deg, #10b981, #34d399);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
  }
  .reward-amount { display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin-bottom: 1rem; font-size: 3rem; font-weight: 900; color: #ffd700; text-shadow: 0 0 20px rgba(255, 215, 0, 0.6); line-height:1; }
  .reward-plus { font-size: 2rem; opacity: 0.8; color:#ffd700; }
  .reward-value { font-size: 4rem; letter-spacing: -0.02em; color:#ffd700; }
  .reward-label { font-size: 1.2rem; color: #34d399; font-weight: 700; margin-left: 0.25rem; line-height:1.2; }
  .reward-particles { position: absolute; inset: 0; overflow: hidden; border-radius: 24px; pointer-events: none; }
  .reward-particle {
    position: absolute; bottom: 0; left: 50%; width: 8px; height: 8px; background: radial-gradient(circle, #ffd700, #ffa500);
    border-radius: 50%; box-shadow: 0 0 10px rgba(255, 215, 0, 0.8);
    animation: rewardParticleRise forwards; transform: translateX(var(--x)) translateY(var(--y)); opacity: 0;
  }
  .reward-rings { position: absolute; inset: 0; pointer-events: none; }
  .reward-ring {
    position: absolute; top: 50%; left: 50%; width: 100px; height: 100px; margin: -50px 0 0 -50px;
    border: 3px solid rgba(16, 185, 129, 0.6); border-radius: 50%; animation: rewardRingExpand 2s ease-out infinite;
  }
  @keyframes rewardFadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes rewardBounceIn { 0% { opacity: 0; transform: scale(0.3) rotate(-10deg); } 50% { transform: scale(1.05) rotate(2deg); } 70% { transform: scale(0.95) rotate(-1deg); } 100% { opacity: 1; transform: scale(1) rotate(0); } }
  @keyframes rewardCoinFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-15px); } }
  @keyframes rewardCoinRotate { 0% { transform: rotateY(0deg); } 100% { transform: rotateY(360deg); } }
  @keyframes rewardShine { 0% { transform: translateX(-200%) rotate(45deg); opacity: 0; } 50% { opacity: 1; } 100% { transform: translateX(200%) rotate(45deg); opacity: 0; } }
  @keyframes rewardParticleRise { 0% { opacity: 0; transform: translateX(var(--x)) translateY(0) scale(0); } 10% { opacity: 1; } 100% { opacity: 0; transform: translateX(var(--x)) translateY(var(--y)) scale(1.5); } }
  @keyframes rewardRingExpand { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(3); opacity: 0; } }

  /* ================= ConfirmExitModal ================= */
  .cxm-overlay { position: fixed; inset: 0; z-index: 9998; display: grid; place-items: center; padding:16px; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); animation: cxmFade .2s ease; }
  .cxm-card {
    width: min(90vw, 360px); background: #ffffff; color: var(--rt-text-main); border-radius: 20px; border: 1px solid var(--rt-card-border);
    box-shadow: 0 30px 80px rgba(0,0,0,.4), 0 4px 12px rgba(0,0,0,.15); padding:20px 16px 16px; text-align:center; position:relative; animation: cxmPop .28s cubic-bezier(0.16,1,0.3,1);
  }
  .cxm-ribbon {
    position:absolute; top:0; left:0; right:0; background:linear-gradient(90deg,#dc2626,#ef4444);
    border-radius:20px 20px 0 0; padding:6px 12px; display:flex; align-items:center; justify-content:center; gap:6px; color:#fff;
    font-size:.7rem; font-weight:700; letter-spacing:.05em; text-transform:uppercase; box-shadow:0 8px 20px rgba(220,38,38,.4);
  }
  .cxm-title { margin:0; font-size:1rem; font-weight:700; color:var(--rt-text-main); line-height:1.3; }
  .cxm-msg { margin:8px auto 16px; font-size:.9rem; line-height:1.4; color:var(--rt-text-dim); max-width:260px; white-space: pre-line; }
  .cxm-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; }
  .cxm-btn-cancel { min-width:110px; justify-content:center; font-size:.85rem; }
  .cxm-btn-confirm {
    min-width:110px; justify-content:center; font-size:.85rem; background:linear-gradient(90deg,#dc2626,#ef4444);
    color:#fff; border:none; box-shadow:0 10px 24px rgba(239,68,68,.3);
  }
  .cxm-btn-confirm:hover{ filter:brightness(1.05); }
  @keyframes cxmFade { from { opacity:0; } to { opacity:1; } }
  @keyframes cxmPop { 0%{ opacity:0; transform:scale(.8) translateY(10px); } 60%{ opacity:1; transform:scale(1.03) translateY(0); } 100%{ transform:scale(1); } }

  /* ====== Buy Comodín Modal ====== */
  .buy-overlay{ position:fixed; inset:0; z-index:9998; display:grid; place-items:center; padding:16px; background:rgba(0,0,0,.6); backdrop-filter:blur(6px); animation: cxmFade .2s ease; }
  .buy-card{
    width:min(92vw, 440px); background:linear-gradient(135deg,#0b1430,#0f1f4a 70%,#0a1430); color:#fff; border-radius:22px; border:1px solid rgba(59,130,246,.35);
    box-shadow:0 30px 80px rgba(0,0,0,.45), 0 0 60px rgba(59,130,246,.25); padding:22px 16px 18px; position:relative; text-align:center; animation: cxmPop .28s cubic-bezier(.16,1,.3,1);
  }
  .buy-ribbon{ position:absolute; top:0; left:0; right:0; display:flex; gap:6px; align-items:center; justify-content:center; padding:6px 10px; border-radius:22px 22px 0 0; background:linear-gradient(90deg,#1d4ed8,#3b82f6); font-size:.7rem; font-weight:800; letter-spacing:.06em; box-shadow:0 8px 20px rgba(59,130,246,.35); }
  .buy-coin{ font-weight:900; filter:drop-shadow(0 0 8px rgba(255,215,0,.8)); }
  .buy-iconWrap{ position:relative; margin-top:28px; margin-bottom:10px; display:flex; justify-content:center; }
  .buy-iconAura{ position:absolute; width:64px; height:64px; border-radius:9999px; background:radial-gradient(circle at 30% 30%, rgba(59,130,246,.5), transparent 70%); filter:blur(10px); }
  .buy-icon{
    width:46px; height:46px; border-radius:14px; display:flex; align-items:center; justify-content:center;
    background:linear-gradient(135deg,#eff6ff,#dbeafe); color:#1d4ed8; border:2px solid #93c5fd; box-shadow:0 10px 22px rgba(59,130,246,.35);
    font-weight:800;
  }
  .buy-title{ margin:2px 0 0; font-size:1.1rem; font-weight:900; }
  .buy-sub{ margin:6px auto 12px; max-width:340px; color:#c7d2fe; font-size:.9rem; }
  .buy-grid{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin:8px 0 12px; }
  .buy-kpi{ background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.12); border-radius:12px; padding:10px; }
  .buy-kpi-strong{ background:rgba(16,185,129,.12); border-color:rgba(16,185,129,.3); }
  .buy-kpi-label{ font-size:.7rem; letter-spacing:.06em; text-transform:uppercase; opacity:.8; }
  .buy-kpi-value{ font-size:1.05rem; font-weight:900; }
  .buy-actions{ display:flex; justify-content:center; gap:10px; margin-top:6px; }
  .buy-banner{ margin-top:10px; font-size:.85rem; color:#fee2e2; background:rgba(239,68,68,.25); border:1px solid rgba(239,68,68,.45); border-radius:12px; padding:8px 10px; }
  @media(max-width:480px){ .buy-grid{ grid-template-columns:1fr 1fr; } }

  /* ====== Responsivo ====== */
  @media (min-width: 768px){
    .rt-header-mobile { display:none; }
  }

  @media (max-width: 767px){
    .rt-container {
      grid-template-columns: 1fr;
      grid-template-areas:
        "sidebar"
        "main";
    }
    .rt-sidebar { position: static; }
    .rt-topbar { display:none; }
  }

  @media (min-width: 640px){
    .rt-review-grid { grid-template-columns: 1fr 1fr; }
    .rt-explain { grid-column: 1 / -1; }
  }

  @media (max-width:480px){
    .rt-done-dark{ padding:16px; border-radius:14px; }
    .rt-done-title-dark{ font-size:1.1rem; }
    .rt-done-desc-dark{ font-size:.8rem; }
    .rt-buttons{ flex-direction:column; }
    .rt-buttons .rt-btn{ width:100%; justify-content:center; }
  }

  @keyframes rtGrow { from { width:0 } to { width: var(--rt-pct,100%) } }
  @keyframes rtMove { 0%{ background-position:0 0 } 100%{ background-position:40px 0 } }
  `}</style>
);
