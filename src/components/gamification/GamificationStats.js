"use client";

import React, { useEffect, useMemo } from "react";
import { Coins, Zap } from "lucide-react";
import { useFuncion } from "../../context/FuncionContext";
import { getEcuadorYMD } from "../../utils/ecuadorTime"; // 👈 importar util

/* ========== CSS embebido ========== */
const CSS = `
:root{
  --stat-border:#e5e7eb;
  --stat-bg:#fff;
  --stat-muted:#6b7280;
  --stat-brand:#0f5fb8;
  --shadow-1: 0 6px 24px rgba(0,0,0,.06);
}

.gamification-stats{
  display:flex; gap:12px; flex-wrap:wrap;
}

.gamification-stats .stat-card{
  position:relative;
  background: var(--stat-bg);
  border:1px solid var(--stat-border);
  border-radius: 14px;
  padding:12px 14px;
  min-width: 150px;
  display:flex; align-items:center; gap:10px;
  box-shadow: var(--shadow-1);
}

.gamification-stats .stat-btn{
  cursor:pointer;
  transition: transform .12s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease;
}
.gamification-stats .stat-btn:hover{
  transform: translateY(-1px);
  box-shadow: 0 10px 22px rgba(0,0,0,.08);
  border-color:#cbd5e1;
  background:#f8fafc;
}

.gamification-stats .stat-icon{
  width:36px; height:36px; border-radius:999px;
  background:#f1f5ff; color: var(--stat-brand);
  display:flex; align-items:center; justify-content:center;
}

.gamification-stats .stat-value{ font-weight:800; color: var(--stat-brand); line-height:1; }
.gamification-stats .stat-label{ color: var(--stat-muted); font-size:.8rem; }

.gamification-stats .streak-badge{
  position:absolute; top:-10px; right:-10px;
  background:#0b1220; color:#e6edf6;
  border:1px solid rgba(255,255,255,.14);
  border-radius:999px; padding:5px 8px;
  font-size:.72rem; font-weight:900;
  box-shadow: 0 10px 30px rgba(0,0,0,.25);
}

.gamification-stats .streak-attention{
  animation: gmsStreakPulse 1.3s infinite;
  border-color:#c7d2fe !important;
}
@keyframes gmsStreakPulse{
  0%{ box-shadow: 0 0 0 0 rgba(59,130,246,.30); }
  70%{ box-shadow: 0 0 0 12px rgba(59,130,246,0); }
  100%{ box-shadow: 0 0 0 0 rgba(59,130,246,0); }
}

/* helpers por si no usas Tailwind */
.gamification-stats .w-5{ width:20px; }
.gamification-stats .h-5{ height:20px; }
`;

/* inyecta el CSS una sola vez */
function injectStylesOnce() {
  if (typeof document === "undefined") return;
  if (document.getElementById("gms-styles")) return;
  const s = document.createElement("style");
  s.id = "gms-styles";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/* ===== Helpers de racha (usa util de Ecuador TZ) ===== */
const normalizeStreak = (rawIn) => {
  const r = rawIn?.racha ?? rawIn ?? {};
  const current = Number(r.current ?? r.racha_actual_dias ?? 0);
  const best = Number(r.best ?? r.mejor_racha_dias ?? 0);
  const lastClaimYMD =
    r.lastClaimYMD ?? (r.fecha_ultima_conexion ? new Date(r.fecha_ultima_conexion).toISOString().slice(0, 10) : null);
  const claimedToday = r.claimedToday ?? lastClaimYMD === getEcuadorYMD();
  return { current, best, lastClaimYMD, claimedToday };
};

/* ========== Utils ========== */
const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};

/* ========== Componente ========== */
export default function GamificationStats({
  coins,
  streak,
  onCoinsClick,
  onStreakClick,
  streakAttention,
  className = "",
  ariaLabelCoins = "Ir a Store",
  ariaLabelStreak = "Abrir racha diaria",
}) {
  useEffect(() => { injectStylesOnce(); }, []);

  const {
    utmCoins,
    studentStreak,
    initializeStudentData,
    getStudentStreak,
  } = useFuncion();

  // Carga inicial de datos si hace falta
  useEffect(() => {
    initializeStudentData?.();
    getStudentStreak?.().catch(() => {});
  }, [initializeStudentData, getStudentStreak]);

  // Valores desde Context
  const coinsCtx = toNumber(utmCoins?.cantidad_actual, 0);
  const streakCtx = useMemo(() => normalizeStreak(studentStreak), [studentStreak]);

  // Decide fuente: props > context
  const baseCoins =
    coins !== undefined
      ? (typeof coins === "object" ? toNumber(coins?.cantidad_actual, 0) : toNumber(coins, 0))
      : coinsCtx;

  const streakNum =
    streak !== undefined
      ? toNumber(streak, 0)
      : toNumber(streakCtx?.current, 0);

  // Si no te pasan streakAttention, se infiere de la racha (badge "¡Reclama!")
  const showAttention =
    typeof streakAttention === "boolean"
      ? streakAttention
      : Boolean(streakCtx && !streakCtx.claimedToday);

  const onKey = (cb) => (e) => {
    if (!cb) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      cb();
    }
  };

  return (
    <div className={`gamification-stats ${className}`}>
      <button
        type="button"
        className="stat-card stat-btn"
        onClick={onCoinsClick}
        onKeyDown={onKey(onCoinsClick)}
        aria-label={ariaLabelCoins}
        title={ariaLabelCoins}
      >
        <div className="stat-icon">
          <Coins className="w-5 h-5" />
        </div>
        <div className="stat-info">
          <span className="stat-value">{baseCoins}</span>
          <span className="stat-label">UTMCoins</span>
        </div>
      </button>

      <button
        type="button"
        className={`stat-card stat-btn ${showAttention ? "streak-attention" : ""}`}
        onClick={onStreakClick}
        onKeyDown={onKey(onStreakClick)}
        aria-label={ariaLabelStreak}
        title="Racha diaria"
      >
        <div className="stat-icon">
          <Zap className="w-5 h-5" />
        </div>
        <div className="stat-info">
          <span className="stat-value">{streakNum}</span>
          <span className="stat-label">Racha (días)</span>
        </div>
        {showAttention && <span className="streak-badge">¡Reclama!</span>}
      </button>
    </div>
  );
}
