// components/gamification/GamificationStats.js
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Coins, Flame } from "lucide-react";
import { useFuncion } from "../../context/FuncionContext";
import { getEcuadorYMD } from "../../utils/ecuadorTime";

/* ========== CSS embebido (incluye animaciones) ========== */
const CSS = `
:root{
  --stat-border:#e5e7eb;
  --stat-bg:#ffffff;
  --stat-muted:#6b7280;
  --stat-brand:#0f5fb8;
  --coin-bg:#f1f5ff;

  --shadow-1:0 6px 24px rgba(0,0,0,.06);
  --shadow-card:0 10px 22px rgba(0,0,0,.08);

  --ring-track:#f1f5f9;

  --fire-on-a:#ff7a18;
  --fire-on-b:#ffb31c;
  --fire-on-c:#ffd56a;

  --fire-dim-a:#9ca3af;
  --fire-dim-b:#d1d5db;
  --fire-dim-c:#e5e7eb;
}

/* Wrapper general */
.gami-wrap{
  display:flex;
  flex-wrap:wrap;
  align-items:flex-start;
  gap:12px;
}

/* =======================================================
   CARD DE MONEDAS (si alguna vez la quieres de vuelta)
   ======================================================= */
.gami-card{
  position:relative;
  background:var(--stat-bg);
  border:1px solid var(--stat-border);
  border-radius:16px;
  min-width:150px;
  display:flex;
  align-items:center;
  gap:12px;
  padding:12px 14px;
  box-shadow:var(--shadow-1);
  transition:transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease;
}
.gami-card:hover{
  transform:translateY(-1px);
  box-shadow:var(--shadow-card);
  border-color:#cbd5e1;
  background:#f8fafc;
}
.gami-coins-icon{
  width:38px; height:38px; border-radius:999px;
  background:var(--coin-bg); color:var(--stat-brand);
  display:flex; align-items:center; justify-content:center; flex-shrink:0;
}
.gami-coins-val{ font-weight:800; color:var(--stat-brand); line-height:1.1; font-size:1.05rem; }
.gami-coins-label{ color:var(--stat-muted); font-size:.8rem; line-height:1.2; }

/* =======================================================
   COMPONENTE RACHA
   ======================================================= */
.streak-col{
  display:flex; flex-direction:column; align-items:center; justify-content:flex-start;
  gap:6px; min-width:80px; position:relative;
}
.streak-btn{
  background:transparent; border:0; padding:4px; cursor:pointer;
  display:flex; align-items:center; justify-content:center; border-radius:16px; outline:none;
}
.streak-btn:focus-visible{ box-shadow:0 0 0 3px rgba(37,99,235,.4); }

.streak-circle-wrap{
  position:relative; width:80px; height:80px; border-radius:50%;
  flex-shrink:0; display:flex; align-items:center; justify-content:center;
  box-shadow:0 14px 30px rgba(0,0,0,.08);
  transition:transform .12s ease, box-shadow .12s ease, filter .12s ease;
  background:transparent;
}
.streak-circle-wrap.streak-active{ animation: ringGlow 1.6s ease-in-out infinite; }
.streak-circle-wrap.streak-dim{
  filter:grayscale(.25) brightness(.9);
  box-shadow:0 14px 30px rgba(0,0,0,.08), 0 0 10px rgba(0,0,0,.07);
}
.streak-circle-wrap:hover{ transform:scale(1.05); box-shadow:0 18px 34px rgba(0,0,0,.12); }

.streak-ring-svg{
  position:absolute; inset:0; width:80px; height:80px; pointer-events:none;
  transform:rotate(-90deg); transform-origin:50% 50%; filter:drop-shadow(0 0 4px rgba(0,0,0,.15));
}
.ring-track{ fill:none; stroke:var(--ring-track); stroke-width:8; stroke-linecap:round; }
.ring-progress{
  fill:none; stroke:#ff7a18; stroke-width:8; stroke-linecap:round;
  transition:stroke-dashoffset .3s ease; filter:drop-shadow(0 0 6px rgba(0,0,0,.25));
}

/* EFECTO "IGNITE" AL RECLAMAR HOY */
.streak-ignite-ring{ animation: igniteBurst .9s cubic-bezier(.16,1,.3,1); }
.streak-ignite-ring::after{
  content:""; position:absolute; inset:-10px; border-radius:999px;
  background:radial-gradient(circle at 50% 50%, rgba(255,184,77,.6) 0%, rgba(255,122,24,0.0) 70%);
  animation: igniteFlash .9s ease-out forwards; pointer-events:none; filter:blur(6px); z-index:-1;
}

/* Disco interior */
.streak-circle-inner{
  position:relative; width:62px; height:62px; border-radius:50%;
  background:#fff; border:2px solid rgba(0,0,0,.04);
  box-shadow:0 10px 20px rgba(0,0,0,.08), inset 0 1px 2px rgba(0,0,0,.08);
  display:flex; align-items:center; justify-content:center; line-height:1; font-feature-settings:'tnum';
  font-weight:800; letter-spacing:-.03em; font-size:1.1rem; color:#0b1b36; transition:color .12s ease; z-index:2; text-align:center;
}
.streak-circle-inner.dim-num{ color:#6b7280; }
.streak-inner-stack{ display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1.1; gap:2px; }
.streak-flame-icon{ width:22px; height:22px; line-height:0; display:flex; align-items:center; justify-content:center; }
.streak-flame-on{ width:22px; height:22px; color:#ff7a18; filter:drop-shadow(0 4px 6px rgba(255,122,24,.45)); animation: flamePulse 1.4s ease-in-out infinite; }
.streak-flame-dim{ width:22px; height:22px; color:#9ca3af; filter:drop-shadow(0 3px 4px rgba(0,0,0,.25)); opacity:.8; }
.streak-ignite-flame{ animation: igniteFlamePop .7s cubic-bezier(.16,1,.3,1); transform-origin:center bottom; }
.streak-num{ position:relative; z-index:2; font-size:1rem; font-weight:800; color:inherit; }
.streak-ignite-num{ animation: igniteNumPop .7s cubic-bezier(.16,1,.3,1); }

/* Badge racha */
.streak-status-badge{
  font-size:.7rem; font-weight:700; line-height:1.1; border-radius:999px; padding:4px 8px; white-space:nowrap;
  box-shadow:0 10px 22px rgba(0,0,0,.08); display:flex; align-items:center; gap:4px;
}
.streak-status-safe{
  border:1px solid rgba(16,185,129,.4); background:linear-gradient(135deg,#ecfdf5,#f0fff4); color:#065f46;
  box-shadow:0 10px 22px rgba(0,0,0,.06), 0 0 20px rgba(16,185,129,.35);
}
.streak-status-claim{ border:1px solid rgba(244,63,94,.4); background:#fff1f2; color:#be123c; animation: badgePulse 1.3s infinite; }
.streak-status-urgent{ animation: badgeUrgent .7s infinite; box-shadow:0 0 12px rgba(244,63,94,.6), 0 12px 24px rgba(0,0,0,.2); }

/* ================= Animaciones ================ */
@keyframes ringGlow{
  0%{ box-shadow:0 14px 30px rgba(0,0,0,.08), 0 0 12px rgba(255,122,24,.45), 0 0 32px rgba(255,179,28,.25); }
  60%{ box-shadow:0 16px 32px rgba(0,0,0,.10), 0 0 20px rgba(255,122,24,.7), 0 0 44px rgba(255,179,28,.35); }
  100%{ box-shadow:0 14px 30px rgba(0,0,0,.08), 0 0 12px rgba(255,122,24,.45), 0 0 32px rgba(255,179,28,.25); }
}
@keyframes igniteBurst{
  0%{ transform:scale(.4) rotate(-12deg); filter:brightness(1.4);
      box-shadow:0 0 20px rgba(255,122,24,.9), 0 0 60px rgba(255,184,77,.6), 0 20px 40px rgba(0,0,0,.4); }
  40%{ transform:scale(1.2) rotate(4deg); filter:brightness(1.2);
      box-shadow:0 0 16px rgba(255,122,24,.7), 0 0 44px rgba(255,184,77,.45), 0 16px 32px rgba(0,0,0,.3); }
  70%{ transform:scale(.96) rotate(0deg); filter:brightness(1); }
  100%{ transform:scale(1) rotate(0deg); filter:brightness(1); }
}
@keyframes igniteFlash{ 0%{opacity:1; transform:scale(.4);} 40%{opacity:.9; transform:scale(1.4);} 100%{opacity:0; transform:scale(1.8);} }
@keyframes igniteNumPop{ 0%{ transform:scale(.3) translateY(8px); filter:brightness(1.4); }
  40%{ transform:scale(1.25) translateY(-4px); filter:brightness(1.15); }
  70%{ transform:scale(.9) translateY(0); filter:brightness(1); }
  100%{ transform:scale(1) translateY(0); filter:brightness(1); } }
@keyframes flamePulse{ 0%{transform:scale(1); filter:drop-shadow(0 4px 6px rgba(255,122,24,.45));}
  60%{transform:scale(1.08); filter:drop-shadow(0 6px 10px rgba(255,122,24,.6));}
  100%{transform:scale(1); filter:drop-shadow(0 4px 6px rgba(255,122,24,.45));}}
@keyframes igniteFlamePop{
  0%{ transform:translateY(8px) scale(.2) rotate(-20deg); filter:drop-shadow(0 0 8px rgba(255,122,24,.9)); }
  40%{ transform:translateY(-4px) scale(1.4) rotate(8deg); filter:drop-shadow(0 0 18px rgba(255,179,28,.9)); }
  70%{ transform:translateY(0) scale(.9) rotate(0deg); filter:drop-shadow(0 4px 6px rgba(255,122,24,.45)); }
  100%{ transform:translateY(0) scale(1) rotate(0deg); filter:drop-shadow(0 4px 6px rgba(255,122,24,.45)); }
}
@keyframes badgePulse{ 0%{box-shadow:0 0 0 0 rgba(244,63,94,.30);} 70%{box-shadow:0 0 0 12px rgba(244,63,94,0);} 100%{box-shadow:0 0 0 0 rgba(244,63,94,0);} }
@keyframes badgeUrgent{ 0%{transform:scale(1);} 50%{transform:scale(1.08);} 100%{transform:scale(1);} }

/* ===== Tienda: variantes centradas con icono + cantidad ===== */
.shop-col{
  display:flex; flex-direction:column; align-items:center; justify-content:flex-start;
  gap:6px; min-width:80px; position:relative;
}
.shop-btn{
  background:transparent; border:0; padding:4px; cursor:pointer;
  display:flex; align-items:center; justify-content:center; border-radius:16px; outline:none;
}
.shop-btn:focus-visible{ box-shadow:0 0 0 3px rgba(37,99,235,.35); }

.shop-circle-wrap{
  position:relative; width:80px; height:80px; border-radius:50%;
  display:flex; align-items:center; justify-content:center;
  box-shadow:0 14px 30px rgba(0,0,0,.08);
  transition:transform .12s ease, box-shadow .12s ease, filter .12s ease;
  background:transparent;
}
.shop-circle-wrap:hover{ transform:scale(1.05); box-shadow:0 18px 34px rgba(0,0,0,.12); }
.shop-circle-wrap.shop-active{ animation: shopGlow 1.6s ease-in-out infinite; }
.shop-circle-wrap.shop-dim{ filter:grayscale(.15) brightness(.98); }

.shop-ring-svg{
  position:absolute; inset:0; width:80px; height:80px;
  transform:rotate(-90deg); transform-origin:50% 50%;
  filter:drop-shadow(0 0 4px rgba(0,0,0,.15));
}
/* PISTA gris y aro azul SIEMPRE sin porcentaje */
.shop-track{ fill:none; stroke:var(--ring-track); stroke-width:8; stroke-linecap:round; }
.shop-progress{ fill:none; stroke:url(#shopGrad); stroke-width:8; stroke-linecap:round; filter:drop-shadow(0 0 6px rgba(0,0,0,.25)); }

.shop-circle-inner{
  position:relative; width:62px; height:62px; border-radius:50%;
  background:#fff; border:2px solid rgba(0,0,0,.04);
  box-shadow:0 10px 20px rgba(0,0,0,.08), inset 0 1px 2px rgba(0,0,0,.08);
  display:flex; align-items:center; justify-content:center;
}
.shop-inner-stack{ display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1.1; gap:2px; }
.shop-coin-icon{ width:22px; height:22px; color:#f59e0b; filter:drop-shadow(0 3px 4px rgba(245,158,11,.45)); }
.shop-amount{ font-weight:900; font-size:1rem; color:#0b1b36; }

/* Badge “Tienda” */
.shop-status-badge{
  font-size:.7rem; font-weight:700; line-height:1.1; border-radius:999px; padding:4px 8px; white-space:nowrap;
  border:1px solid #bfdbfe; background:#eff6ff; color:#1d4ed8; box-shadow:0 10px 22px rgba(59,130,246,.12);
}

/* Glow azul suave / pops */
@keyframes shopGlow{
  0%{ box-shadow:0 14px 30px rgba(0,0,0,.08), 0 0 12px rgba(59,130,246,.45), 0 0 32px rgba(165,180,252,.25); }
  60%{ box-shadow:0 16px 32px rgba(0,0,0,.10), 0 0 20px rgba(59,130,246,.65), 0 0 44px rgba(165,180,252,.35); }
  100%{ box-shadow:0 14px 30px rgba(0,0,0,.08), 0 0 12px rgba(59,130,246,.45), 0 0 32px rgba(165,180,252,.25); }
}
.shop-ignite-ring{ animation: shopPop .6s cubic-bezier(.16,1,.3,1); }
.shop-ignite-bag{ animation: shopPop .6s cubic-bezier(.16,1,.3,1); }
@keyframes shopPop{
  0%{ transform:scale(.3); filter:brightness(1.25); }
  50%{ transform:scale(1.18); }
  100%{ transform:scale(1); filter:brightness(1); }
}
`;

/* inyecta el CSS una sola vez */
function injectStylesOnce() {
  if (typeof document === "undefined") return;
  if (document.getElementById("gami-stats-styles")) return;
  const s = document.createElement("style");
  s.id = "gami-stats-styles";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/* ===== Helpers de racha ===== */
const normalizeStreak = (rawIn) => {
  const r = rawIn?.racha ?? rawIn ?? {};
  const current = Number(r.current ?? r.racha_actual_dias ?? 0);
  const best = Number(r.best ?? r.mejor_racha_dias ?? 0);
  const lastClaimYMD =
    r.lastClaimYMD ??
    (r.fecha_ultima_conexion
      ? new Date(r.fecha_ultima_conexion).toISOString().slice(0, 10)
      : null);

  const claimedToday = r.claimedToday ?? lastClaimYMD === getEcuadorYMD();
  return { current, best, lastClaimYMD, claimedToday };
};

/* Utils */
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};

/* ========== Componente principal ========== */
export default function GamificationStats({
  coins,
  streak,
  onCoinsClick,
  onStreakClick,
  streakAttention,
  className = "",
  ariaLabelCoins = "Ir a Store",
  ariaLabelStreak = "Abrir racha diaria",
  streakGoalDays = 100, // cuántos días pintan el círculo completo
}) {
  const {
    utmCoins,
    studentStreak,
    initializeStudentData,
    getStudentStreak,
  } = useFuncion();

  // Inyecta CSS una sola vez
  const [stylesInjected, setStylesInjected] = useState(false);
  useEffect(() => {
    if (!stylesInjected) {
      injectStylesOnce();
      setStylesInjected(true);
    }
  }, [stylesInjected]);

  // Carga inicial de datos
  useEffect(() => {
    initializeStudentData?.();
    getStudentStreak?.().catch(() => {});
  }, [initializeStudentData, getStudentStreak]);

  // Datos normalizados del contexto
  const coinsCtx = toNumber(utmCoins?.cantidad_actual, 0);
  const streakCtx = useMemo(() => normalizeStreak(studentStreak), [studentStreak]);

  // Valores mostrados
  const baseCoins =
    coins !== undefined
      ? (typeof coins === "object" ? toNumber(coins?.cantidad_actual, 0) : toNumber(coins, 0))
      : coinsCtx;

  const streakNum =
    streak !== undefined ? toNumber(streak, 0) : toNumber(streakCtx?.current, 0);

  const claimedToday = !!streakCtx?.claimedToday; // ya protegida hoy
  const needClaimToday = !claimedToday;           // falta reclamar hoy

  // === Urgencia al final del día ===
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const checkLate = () => {
      const now = new Date();
      const h = now.getHours();
      setIsLate(h >= 20); // >=20h local => tarde
    };
    checkLate();
    const id = setInterval(checkLate, 60 * 1000);
    return () => clearInterval(id);
  }, []);
  const urgent = needClaimToday && isLate;

  // Mostrar badge (debajo del aro)
  const showBadge =
    typeof streakAttention === "boolean"
      ? streakAttention || urgent
      : needClaimToday || urgent || claimedToday;

  // ================== Progreso del anillo (Racha) ==================
  const pctRaw = streakGoalDays > 0 ? streakNum / streakGoalDays : 0;
  const pct = Math.max(0, Math.min(1, pctRaw));
  const RADIUS = 32;
  const CIRC = 2 * Math.PI * RADIUS;
  const dashArray = CIRC;
  const dashOffset = CIRC * (1 - pct);
  const progressStroke = needClaimToday ? "url(#streakDimGrad)" : "url(#streakGrad)";

  /* ========== ANIMACIÓN "IGNITE" RACHA ========== */
  const prevClaimedRef = useRef(claimedToday);
  const [ignite, setIgnite] = useState(false);
  useEffect(() => {
    if (claimedToday && !prevClaimedRef.current) {
      setIgnite(true);
      const t = setTimeout(() => setIgnite(false), 1000);
      return () => clearTimeout(t);
    }
    prevClaimedRef.current = claimedToday;
  }, [claimedToday]);

  // ===== Tienda: pop si aumentan monedas (visual) =====
  const hasCoins = baseCoins > 0;
  const [igniteShop, setIgniteShop] = useState(false);
  const prevCoinsRef = useRef(baseCoins);
  useEffect(() => {
    if (baseCoins > prevCoinsRef.current) {
      setIgniteShop(true);
      const t = setTimeout(() => setIgniteShop(false), 800);
      return () => clearTimeout(t);
    }
    prevCoinsRef.current = baseCoins;
  }, [baseCoins]);

  // Accesibilidad teclado para botones
  const onKey = (cb) => (e) => {
    if (!cb) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cb();
    }
  };

  // Badge debajo del círculo (Racha)
  const StatusBadge = () => {
    if (!showBadge) return null;
    if (claimedToday) {
      return <span className="streak-status-badge streak-status-safe">Reclamada</span>;
    }
    return (
      <span className={"streak-status-badge streak-status-claim " + (urgent ? "streak-status-urgent" : "")}>
        {urgent ? "¡Reclama!" : "Reclamar"}
      </span>
    );
  };

  return (
    <div className={`gami-wrap ${className}`}>
      {/* ===== Columna Racha ===== */}
      <div className="streak-col">
        <button
          type="button"
          className="streak-btn"
          onClick={onStreakClick}
          onKeyDown={onKey(onStreakClick)}
          aria-label={ariaLabelStreak}
          title="Racha diaria"
        >
          <div
            className={
              "streak-circle-wrap " +
              (claimedToday ? "streak-active" : "streak-dim") +
              (ignite ? " streak-ignite-ring" : "")
            }
          >
            <svg className="streak-ring-svg" viewBox="0 0 80 80" width="80" height="80">
              <defs>
                <linearGradient id="streakGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#ff7a18" />
                  <stop offset="60%" stopColor="#ffb31c" />
                  <stop offset="100%" stopColor="#ffd56a" />
                </linearGradient>
                <linearGradient id="streakDimGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#9ca3af" />
                  <stop offset="60%" stopColor="#d1d5db" />
                  <stop offset="100%" stopColor="#e5e7eb" />
                </linearGradient>
              </defs>

              {/* pista gris (100%) */}
              <circle className="ring-track" cx="40" cy="40" r={RADIUS} strokeWidth="8" strokeLinecap="round" />
              {/* progreso */}
              <circle
                className="ring-progress"
                cx="40" cy="40" r={RADIUS} strokeWidth="8" strokeLinecap="round"
                style={{ strokeDasharray: dashArray, strokeDashoffset: dashOffset, stroke: progressStroke }}
              />
            </svg>

            {/* disco blanco con flama y número */}
            <div className={"streak-circle-inner " + (needClaimToday ? "dim-num " : "") + (ignite ? "streak-ignite-num" : "")}>
              <div className="streak-inner-stack">
                <div className="streak-flame-icon">
                  <Flame className={(needClaimToday ? "streak-flame-dim" : "streak-flame-on") + (ignite ? " streak-ignite-flame" : "")} />
                </div>
                <span className="streak-num">{streakNum}</span>
              </div>
            </div>
          </div>
        </button>
        <StatusBadge />
      </div>

      {/* ===== Botón Tienda: aro simple con icono + cantidad ===== */}
      <div className="shop-col">
        <button
          type="button"
          className="shop-btn"
          onClick={onCoinsClick}
          onKeyDown={onKey(onCoinsClick)}
          aria-label={ariaLabelCoins}
          title="Abrir Tienda"
        >
          <div className={"shop-circle-wrap " + (hasCoins ? "shop-active" : "shop-dim") + (igniteShop ? " shop-ignite-ring" : "")}>
            <svg className="shop-ring-svg" viewBox="0 0 80 80" width="80" height="80">
              <defs>
                <linearGradient id="shopGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0f5fb8" />
                  <stop offset="60%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#a5b4fc" />
                </linearGradient>
              </defs>
              {/* Pista completa gris */}
              <circle className="shop-track" cx="40" cy="40" r="32" strokeWidth="8" strokeLinecap="round" />
              {/* Aro azul completo (sin cálculos) */}
              <circle className="shop-progress" cx="40" cy="40" r="32" strokeWidth="8" strokeLinecap="round" />
            </svg>

            {/* Disco blanco con icono + cantidad */}
            <div className="shop-circle-inner">
              <div className="shop-inner-stack">
                <Coins className={"shop-coin-icon" + (igniteShop ? " shop-ignite-bag" : "")} />
                <span className="shop-amount">{baseCoins}</span>
              </div>
            </div>
          </div>
        </button>
        <span className="shop-status-badge">Tienda</span>
      </div>
    </div>
  );
}
