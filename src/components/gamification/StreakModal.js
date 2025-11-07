// components/gamification/StreakModal.js
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { useFuncion } from "../../context/FuncionContext";
import { ECUADOR_TZ, getEcuadorYMD } from "../../utils/ecuadorTime";

/* ====== Frases y selector sin repetición ====== */
export const STREAK_PHRASES = [
  "Paso a paso, como un bucle bien hecho.",
  "Te luciste hoy: más lógica, menos bugs.",
  "Otro día, otra función dominada.",
  "Suma de hábitos > suma de errores.",
  "Hoy compilaste tu constancia.",
  "Debuggear también es avanzar.",
  "Hoy tu mente hizo push al main.",
  "Código claro, ideas claras.",
  "Una prueba más verde en tu día.",
  "Refactoriza tus dudas, ejecuta tus ideas.",
  "Tu foco = tu framework más potente.",
  "Cada día nuevo, una nueva build.",
  "Aprender es el mejor commit.",
  "Tus ganas son el mejor IDE.",
  "Pequeños pasos, grandes versiones.",
  "Hoy corriste el script de la disciplina.",
  "Tu lógica hoy no tiene nulls.",
  "Eres constante como una promesa resuelta.",
  "Tu disciplina no tiene memory leaks.",
  "Menos excusas, más ejecución.",
  "Cada día te debugeas mejor.",
  "Tu roadmap cada vez más limpio.",
  "Hoy optimizaste tu propio runtime.",
  "Tu actitud: O(1) ante las dudas.",
  "Hoy tu mente pasó todos los tests.",
  "Compilas ideas, ejecutas resultados.",
  "Tu progreso no es async: se nota.",
  "Documentas tu futuro con cada día.",
  "Subiste versión de ti mismo.",
  "Tu hábito no hace rollback.",
  "Otra iteración exitosa.",
  "Tu constancia es tipada: ¡fuerte!",
  "Sin prisa, sin pausa, como una cola.",
  "Hoy hiciste merge con tus metas.",
  "Tu stack: disciplina, curiosidad, práctica.",
  "Hoy no hubo excepción a tu constancia.",
  "Tu aprendizaje: idempotente y sólido.",
  "Cada día: menos deuda técnica personal.",
  "Tu foco no lanza warnings.",
  "Una rama más hacia el objetivo.",
  "Hoy el compilador te guiñó el ojo.",
  "Sigue iterando, dev.",
  "Cada día un PR aprobado por ti.",
  "El hábito es tu mejor patrón.",
  "Build tras build, te pones pro.",
  "Hoy hiciste hot-reload de motivación.",
  "Tus metas con tipado estricto.",
  "La constancia es tu CI/CD.",
  "Tu mente hoy corre en modo release.",
  "Hoy hiciste cache de confianza.",
  "Tu esfuerzo: 100% coverage emocional.",
  "Un día más, un bug menos.",
  "Hoy hiciste profiling de tus hábitos.",
  "Tu plan no tiene race conditions.",
  "Refactor de dudas → claridad.",
  "Cada día: un microservicio de progreso.",
  "Tus límites hoy son mocks.",
  "Aprender es tu dependencia favorita.",
  "Hoy hiciste deploy de valentía.",
  "Tu motivación no se quiebra en producción.",
  "Todo gran sistema empezó simple.",
  "Tu disciplina hace scale.",
  "Hoy hiciste ping a tus sueños.",
  "Tu energía tiene baja latencia.",
  "Eres resiliente como un cluster.",
  "Tus ganas tienen alta disponibilidad.",
  "Tu código interno, cada vez más limpio.",
  "Hoy hiciste health-check de tu foco.",
  "Tu esfuerzo no entra en timeout.",
  "Un día más, un skill más.",
  "Hoy evitaste el anti-patrón del “después”.",
  "Tu constancia es transaccional.",
  "Otra historia cerrada en tu sprint.",
  "Tu autoestima: status 200 OK.",
  "Deploy continuo de disciplina.",
  "Hoy tu actitud no arrojó 500.",
  "Tu aprendizaje hace autoscaling.",
  "Menos “mañana”, más “run”.",
  "Cada día reduces la complejidad.",
  "Tu constancia tiene logs de éxito.",
  "Hoy liberaste una versión mejor de ti.",
  "Tu mente: zero-downtime learning.",
  "Un test diario: presente.",
  "Hoy hiciste GC de excusas.",
  "Tu progreso no tiene locks.",
  "Nueva feature: confianza.",
  "Tu roadmap personal está on track.",
  "Hoy hiciste lint a tus miedos.",
  "Tu hábito compila en cualquier entorno.",
  "Otra review superada por ti.",
  "Hoy escalaste un nivel más.",
  "Tu motivación está cacheada.",
  "Tu voluntad tiene SLA alto.",
  "Cada día reduces latencia de dudas.",
  "Hoy performaste excelente.",
  "Tu constancia no hace memory thrash.",
  "Reintentas hasta que pasa.",
  "Tus sueños tienen uptime total.",
  "Hoy hiciste fork del miedo y lo borraste.",
  "Otro commit de crecimiento.",
  "Tu build: estable y consistente.",
  "Hoy firmaste un contrato con tu meta.",
  "Tu práctica deja métricas claras.",
  "Hoy hiciste benchmark de tu mejor versión.",
  "Sigue, dev: tu release grande viene."
];
const usedIndexes = new Set();
export const getNextStreakPhrase = () => {
  if (usedIndexes.size >= STREAK_PHRASES.length) usedIndexes.clear();
  let idx = Math.floor(Math.random() * STREAK_PHRASES.length);
  while (usedIndexes.has(idx)) idx = Math.floor(Math.random() * STREAK_PHRASES.length);
  usedIndexes.add(idx);
  return STREAK_PHRASES[idx];
};

/* ===== Overlay toast encima de todo (NO cierra el modal) ===== */
const GlobalToast = ({ open, title = "¡+5 UTMCoins!", subtitle, onDone, duration = 6000, variant = "default" }) => {
  const [mounted, setMounted] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setMounted(true);
    timerRef.current = setTimeout(() => {
      setMounted(false);
      onDone?.();
    }, duration);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [open, duration, onDone]);

  if (!mounted) return null;

  const isStore = variant === "store";
  const bgGradient = isStore
    ? "linear-gradient(135deg, #0f4c3a 0%, #1e3a5f 50%, #2d1b4e 100%)"
    : "#0b1b36";
  const glowColor = isStore ? "16,185,129" : "59,130,246";

  return ReactDOM.createPortal(
    <div className="st-global-toast-wrap" aria-live="polite">
      <div className="st-global-toast" style={{ background: bgGradient }}>
        <div className="coin-icon" aria-hidden><span>🪙</span></div>
        <div className="txt">
          <div className="title">{title}</div>
          {subtitle ? <div className="sub">{subtitle}</div> : null}
        </div>
      </div>
      <style>{`
        .st-global-toast-wrap{ position:fixed; inset:0; display:grid; place-items:center; pointer-events:none; z-index: 9999; }
        .st-global-toast{
          display:flex; align-items:center; gap:14px; padding:16px 18px; border-radius:18px; color:#e6edf6;
          border:1px solid rgba(255,255,255,.12);
          box-shadow: 0 24px 70px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.08);
          transform: translateY(-8px) scale(.96);
          animation: toastIn .35s ease forwards, glow${isStore ? 'Store' : ''} 1.4s ease-in-out infinite;
        }
        .st-global-toast .title{ font-weight:900; font-size:22px; letter-spacing:.3px; }
        .st-global-toast .sub{ opacity:.95; color:#cfe0ff; margin-top:2px; }
        .coin-icon{ width:52px; height:52px; border-radius:14px; display:grid; place-items:center;
          background: linear-gradient(135deg,#ffd166,#ff9f1c); box-shadow: 0 12px 24px rgba(255,159,28,.35);
          transform: scale(.8); animation: coinPop .4s ease .1s forwards;
        }
        .coin-icon span{ font-size:28px; }
        @keyframes toastIn{ to{ transform: translateY(0) scale(1); } }
        @keyframes coinPop{ 60%{ transform: scale(1.08) rotate(-6deg); } 100%{ transform: scale(1) rotate(0deg); } }
        @keyframes glow{
          0%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 0 rgba(59,130,246,.25); }
          70%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 18px rgba(59,130,246,0); }
          100%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 0 rgba(59,130,246,0); }
        }
        @keyframes glowStore{
          0%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 0 rgba(${glowColor},.25); }
          70%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 18px rgba(${glowColor},0); }
          100%{ box-shadow: 0 24px 70px rgba(0,0,0,.45), 0 0 0 0 rgba(${glowColor},0); }
        }
      `}</style>
    </div>,
    document.body
  );
};

/* ===== Tip “Regresa mañana” anclado ===== */
const NextDayTip = ({ anchorEl, open, onClose }) => {
  if (!open || !anchorEl) return null;
  const rect = anchorEl.getBoundingClientRect();
  const top = rect.top - 16;
  const left = rect.left + rect.width / 2;

  return ReactDOM.createPortal(
    <div className="st-nextday-tip" style={{ top, left }}>
      <div className="content">
        <strong>Regresa mañana</strong>
        <span>para conseguir más UTMCoins</span>
        <button className="ok" onClick={onClose}>De acuerdo</button>
      </div>
      <div className="arrow" />
      <style>{`
        .st-nextday-tip{ position:fixed; transform: translate(-50%,-100%); z-index: 9998; pointer-events:auto; }
        .st-nextday-tip .content{
          display:flex; flex-direction:column; gap:6px; padding:12px 14px; border-radius:12px;
          background:#0b1b36; color:#e6edf6; border:1px solid rgba(255,255,255,.12);
          box-shadow: 0 18px 40px rgba(0,0,0,.35); min-width: 220px; align-items:center; text-align:center; animation: tipIn .18s ease;
        }
        .st-nextday-tip .ok{ margin-top:6px; height:32px; padding:0 12px; border-radius:8px; border:1px solid #c7d2fe; background:#eef2ff; color:#1e3a8a; font-weight:800; cursor:pointer; }
        .st-nextday-tip .arrow{
          width:12px; height:12px; transform: translate(-50%,4px) rotate(45deg); background:#0b1b36;
          border-left:1px solid rgba(255,255,255,.12); border-top:1px solid rgba(255,255,255,.12);
          position:absolute; left:50%; bottom: -6px;
        }
        @keyframes tipIn{ from{ opacity:0; transform: translate(-50%,-110%); } to{ opacity:1; transform: translate(-50%,-100%);} }
      `}</style>
    </div>,
    document.body
  );
};

/* ===== Normalización de racha ===== */
const normalizeStreak = (rawIn) => {
  const r = rawIn?.racha ?? rawIn ?? {};
  const current = Number(r.current ?? r.racha_actual_dias ?? 0);
  const best = Number(r.best ?? r.mejor_racha_dias ?? 0);
  const lastClaimYMD =
    r.lastClaimYMD ?? (r.fecha_ultima_conexion ? new Date(r.fecha_ultima_conexion).toISOString().slice(0, 10) : null);

  const claimedToday = r.claimedToday ?? (lastClaimYMD === getEcuadorYMD());
  return { current, best, lastClaimYMD, claimedToday };
};

/* ====== Modal principal ====== */
const StreakModal = ({
  open,
  onClose,
  streakDays,
  claimedMap,
  lastClaimYMD,
  onClaim,
  totalDays = 100,
  variant = "default",
}) => {
  const {
    studentStreak,
    getStudentStreak,
    claimStudentStreak,
    initializeStudentData,
    refreshUTMCoins,
  } = useFuncion();

  const [claiming, setClaiming] = useState(false);

  // cargar datos al abrir
  useEffect(() => {
    if (!open) return;
    initializeStudentData?.();
    getStudentStreak?.().catch(() => { });
  }, [open, initializeStudentData, getStudentStreak]);

  // datos desde contexto normalizados
  const ctx = useMemo(() => normalizeStreak(studentStreak), [studentStreak]);
  const numericDaysRaw = typeof streakDays === "number" ? streakDays : (ctx.current ?? 0);
  const numericDays = Number.isFinite(numericDaysRaw) ? numericDaysRaw : 0;

  const lastYMD = lastClaimYMD ?? ctx.lastClaimYMD ?? null;
  const todayYMD = getEcuadorYMD();

  // ¿ya reclamó HOY (aunque no le haya tocado coins)?
  const hasClaimedToday = lastYMD === todayYMD;

  // si ya reclamó hoy => HOY está cerrado, solo se puede volver mañana
  // si no ha reclamado hoy => hoy puede reclamar el "día siguiente"
  const canClaimToday = !hasClaimedToday;

  // día "siguiente lógico" respecto a la racha actual
  const nextDayNumber = numericDays + 1;

  // mapa de días ya reclamados (histórico visible)
  const baseClaimedMap = useMemo(() => {
    if (claimedMap && Object.keys(claimedMap).length > 0) return claimedMap;
    const m = {};
    for (let i = 1; i <= numericDays; i++) m[i] = true;
    return m;
  }, [claimedMap, numericDays]);

  const [page, setPage] = useState(0); // 0..n (15/día)
  const [showToast, setShowToast] = useState(false);
  const [toastText, setToastText] = useState("");
  const [tip, setTip] = useState({ open: false, anchor: null });
  const [localClaimed, setLocalClaimed] = useState({}); // reclamos de esta sesión

  const mergedClaimedMap = useMemo(
    () => ({ ...baseClaimedMap, ...localClaimed }),
    [baseClaimedMap, localClaimed]
  );

  // paginación visual: queremos que se muestre la página donde cae nextDayNumber
  const pages = Math.ceil(totalDays / 15);
  useEffect(() => {
    const idx = Math.floor((nextDayNumber - 1) / 15);
    setPage(Math.min(Math.max(idx, 0), pages - 1));
  }, [nextDayNumber, pages, open]);

  const allDays = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => i + 1),
    [totalDays]
  );

  // ==========================
  // CLAIM HANDLER con protección
  // ==========================
  const tryClaim = async (day) => {
    // solo puede intentar reclamar si:
    // - no está en spam
    // - hoy todavía NO reclamó
    // - está tocando justo el nextDayNumber
    if (claiming) return;
    if (!canClaimToday) return;
    if (day !== nextDayNumber) return;

    setClaiming(true);
    let apiRes = null;

    try {
      if (typeof onClaim === "function") {
        apiRes = await onClaim(day, { ymd: todayYMD, timezone: ECUADOR_TZ });
      } else if (typeof claimStudentStreak === "function") {
        apiRes = await claimStudentStreak();
      }

      // refrescar saldo y racha desde server
      await Promise.allSettled([refreshUTMCoins?.(), getStudentStreak?.()]);
    } catch (err) {
      console.error("streak claim error", err);
    } finally {
      setClaiming(false);
    }

    if (!apiRes) return;

    const claimedDayFromServer = Number(apiRes.streakDayClaimed ?? day ?? 0);

    // siempre marcar como reclamado ese bloque visualmente,
    // aunque awarded sea 0 porque ya cobró ese "Día Racha N" en otra vida
    setLocalClaimed(prev => ({
      ...prev,
      [claimedDayFromServer]: true
    }));

    const awardedNow = Number(apiRes.awarded ?? 0);

    if (awardedNow > 0) {
      const phrase = getNextStreakPhrase();
      setToastText(phrase);
      setShowToast(true);

      const next = claimedDayFromServer + 1;
      setTimeout(() => {
        const anchor = document.querySelector(`[data-streak-day="${next}"]`);
        if (anchor) setTip({ open: true, anchor });
      }, 6200);
    }
  };

  if (!open) return null;

  return ReactDOM.createPortal(
    <div className="streak-modal-overlay" role="dialog" aria-modal="true">
      <div className="streak-modal">
        <header className="sm-head">
          <div className="title"><span className="bolt">⚡</span> Tu racha diaria</div>
          <button className="close" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>

        <div className="sm-sub">
          <span>Racha: <strong>{numericDays}</strong> día(s)</span>
          <span className="dot">•</span>
          <div className="pager">
            <button disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>‹</button>
            <span> Días {page * 15 + 1}–{Math.min((page + 1) * 15, totalDays)} / {totalDays} </span>
            <button disabled={page >= pages - 1} onClick={() => setPage(p => Math.min(pages - 1, p + 1))}>›</button>
          </div>
        </div>

        <div className="grid">
          {allDays.slice(page * 15, page * 15 + 15).map((absolute) => {
            // --- estados por día ---
            const claimed = !!mergedClaimedMap[absolute];           // ya cobrado en historial visible
            const isClaimableNow = canClaimToday && absolute === nextDayNumber;
            const isTomorrow = hasClaimedToday && absolute === nextDayNumber;
            const locked = !claimed && !isClaimableNow && !isTomorrow && absolute > nextDayNumber;

            // status visual (clase CSS)
            const status = claimed
              ? "claimed"
              : (isClaimableNow || isTomorrow)
                ? "pending"
                : locked
                  ? "locked"
                  : "passed";

            // texto badge
            const label = claimed
              ? "Reclamado"
              : isClaimableNow
                ? "Pendiente"
                : isTomorrow
                  ? "Mañana"
                  : locked
                    ? "Bloqueado"
                    : "Pasado";

            // botón solo habilitado si es el que PUEDES reclamar hoy
            const disabledBtn = (
              claiming ||
              claimed ||
              !isClaimableNow // si no es el que toca reclamar HOY, deshabilitado
            );

            return (
              <button
                key={absolute}
                className={`day ${status}`}
                data-streak-day={absolute}
                onClick={() => tryClaim(absolute)}
                disabled={disabledBtn}
                title={`Día ${absolute} • ${label}`}
                aria-label={`Día ${absolute} • ${label}`}
              >
                <div className="d-index">Día {absolute}</div>
                <div className="d-badge">{label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast encima del modal */}
      <GlobalToast
        open={showToast}
        subtitle={toastText}
        onDone={() => setShowToast(false)}
        duration={6000}
        variant={variant}
      />

      {/* Tip “Regresa mañana” */}
      <NextDayTip
        anchorEl={tip.anchor}
        open={tip.open}
        onClose={() => setTip({ open: false, anchor: null })}
      />

      <style>{`
        .streak-modal-overlay{ position:fixed; inset:0; background: rgba(2,6,23,.45); display:grid; place-items:center; z-index: 5000; padding:14px; }
        .streak-modal{ width:min(920px, 100%); max-height: 86svh; overflow:auto; background:#fff; border:1px solid #e5e7eb; border-radius:20px; box-shadow: 0 30px 80px rgba(0,0,0,.35); }
        .sm-head{ display:flex; align-items:center; justify-content:space-between; padding:14px 16px; border-bottom:1px solid #e5e7eb; }
        .sm-head .title{ font-weight:900; color:#0b3b7a; letter-spacing:.2px; }
        .sm-head .close{ border:none; background:transparent; font-size:18px; cursor:pointer; }
        .sm-sub{ padding:10px 16px 6px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
        .sm-sub .dot{ color:#9ca3af; }
        .sm-sub .pager{ margin-left:auto; display:flex; align-items:center; gap:8px; }
        .sm-sub .pager button{ width:28px; height:28px; border-radius:8px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; }
        .grid{ padding: 12px 16px 18px; display:grid; gap:12px; grid-template-columns: repeat(5, minmax(0,1fr)); }
        .day{
          display:flex; flex-direction:column; gap:10px; align-items:center; justify-content:center;
          height: 92px; padding:10px; border-radius:16px; border:2px solid #e5e7eb; background:#fff;
          position:relative; cursor:pointer; transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease;
        }
        .day:hover{ transform: translateY(-2px); box-shadow: 0 10px 22px rgba(0,0,0,.06); }
        .day .d-index{ font-weight:800; color:#0b3b7a; }
        .day .d-badge{ font-size:.85rem; padding:6px 10px; border-radius:999px; background:#f1f5f9; color:#334155; border:1px solid #e2e8f0; }
        .day.claimed{ border-color:#86efac; background: linear-gradient(135deg,#ecfdf5,#f0fff4); }
        .day.claimed .d-badge{ background:#ecfdf5; border-color:#bbf7d0; color:#065f46; }
        .day.pending{ border-color:#c7d2fe; background: linear-gradient(135deg,#eef2ff,#f5f8ff); animation: pulsePending 1.2s ease-in-out infinite; }
        .day.pending .d-badge{ background:#eef2ff; border-color:#c7d2fe; color:#3730a3; }
        .day.locked{ opacity:.6; cursor:not-allowed; }
        @keyframes pulsePending{
          0%{ box-shadow: 0 0 0 0 rgba(59,130,246,.25); }
          70%{ box-shadow: 0 0 0 12px rgba(59,130,246,0); }
          100%{ box-shadow: 0 0 0 0 rgba(59,130,246,0); }
        }
        @media (max-width: 860px){ .grid{ grid-template-columns: repeat(3, minmax(0,1fr)); } }
      `}</style>
    </div>,
    document.body
  );
};

export default StreakModal;
