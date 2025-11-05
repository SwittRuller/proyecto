// src/pages/tareas/renderers/JuegoRenderer.js
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import {
  RotateCcw,
  Clock,
  Check,
  X,
  Image as ImageIcon,
  Lightbulb,
  SkipForward,
  Coins,
} from "lucide-react";
import { useFuncion } from "../../../context/FuncionContext";

/* =====================================================================
   ESTILOS UNIFICADOS (tema claro, mismos tokens que PreguntaRenderer)
   ===================================================================== */
const GAMI_STYLES = (
  <style>{`
  :root{
    --gami-bg-card:#ffffff;
    --gami-border:#e5e7eb;
    --gami-shadow:0 6px 24px rgba(0,0,0,.06);
    --gami-shadow-hover:0 10px 30px rgba(0,0,0,.08);
    --gami-text:#0f172a;
    --gami-dim:#64748b;
    --gami-primary:#4f46e5;
    --gami-primary-2:#7c3aed;
    --gami-accent:#16a34a;
    --gami-warn:#0ea5e9;
    --gami-danger:#dc2626;
    --gami-radius:14px;
  }

  .gami-enter{ animation:gami-enter .25s ease both; }
  @keyframes gami-enter{ from{opacity:0; transform: translateY(6px)} to{opacity:1; transform:none} }

  .gami-panel{
    position:relative; display:flex; flex-direction:column;
    border:1px solid var(--gami-border); border-radius: var(--gami-radius);
    box-shadow: var(--gami-shadow);
    background: radial-gradient(500px 200px at -10% -20%, rgba(15,95,184,0.07), transparent 70%), var(--gami-bg-card);
    color:var(--gami-text); padding:16px; min-width:0; min-height:0;
    overflow:visible; max-height:70vh;
  }

  .gami-body{ flex:1; min-height:0; overflow:auto; padding-right:4px; }

  .game-headRow{ display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:12px; }
  .game-headLeft{ flex:1; min-width:0; }
  .gami-qTitle{ margin:0; font-weight:700; font-size:1rem; line-height:1.3; color:var(--gami-text); word-break:break-word; }
  .game-sub{ font-size:.8rem; line-height:1.3; font-weight:500; color:var(--gami-dim); margin-top:4px; }
  .game-headRight{ display:flex; flex-direction:column; align-items:flex-end; gap:4px; font-size:.75rem; line-height:1.2; text-align:right; }
  .game-chip{ display:inline-flex; align-items:center; gap:4px; border-radius:8px; background:#f8fafc; border:1px solid var(--gami-border); color:var(--gami-text); font-size:.7rem; font-weight:600; padding:4px 8px; line-height:1.2; box-shadow:0 1px 2px rgba(0,0,0,.04) inset; }

  .gami-header-row{ margin-bottom:12px; }
  .gami-actions-row{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  .gami-chip{ display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:10px; font-size:.8rem; font-weight:600; border:1px solid var(--gami-border); background:#f8fafc; color:var(--gami-text); }
  .gami-chip.warn{ background:#fef3c7; color:#92400e; border-color:#fde68a; }
  .gami-chip.danger{ background:#fee2e2; color:#dc2626; border-color:#fecaca; }

  .gami-btn{
    display:inline-flex; align-items:center; gap:6px; padding:8px 12px; font-size:.8rem; font-weight:600;
    border-radius:10px; border:1px solid var(--gami-border); background:#fff; color:var(--gami-text);
    cursor:pointer; line-height:1.2; box-shadow:0 1px 2px rgba(0,0,0,.04) inset; transition:transform .12s ease, box-shadow .15s ease, background .15s ease;
  }
  .gami-btn:hover{ transform: translateY(-1px); box-shadow: var(--gami-shadow-hover); background:#f8fafc; }
  .gami-btn[disabled], .gami-btn.disabled{ opacity:.5; cursor:not-allowed; transform:none; box-shadow:0 1px 2px rgba(0,0,0,.04) inset; }
  .gami-btn.solid-warn{ background:var(--gami-warn); color:#fff; border:1px solid var(--gami-warn); box-shadow:0 10px 24px rgba(14,165,233,.18); }

  .gami-alert{ display:flex; flex-wrap:wrap; align-items:flex-start; gap:8px; padding:12px 14px; border-radius:12px; border:1px solid var(--gami-border); background:#fff; box-shadow:0 1px 2px rgba(0,0,0,.04) inset; font-size:.85rem; line-height:1.4; margin-bottom:12px; }
  .gami-alert.success{ background:#ecfdf5; border-color:#bbf7d0; color:#065f46; }
  .gami-alert.error{ background:#fff1f2; border-color:#fecaca; color:#991b1b; }
  .gami-alert.warn{ background:#fff7ed; border-color:#fed7aa; color:#9a3412; }

  /* Badge "Sin UTM Coins" */
  .gami-noCoinsBadge{
    display:inline-flex; align-items:center; gap:4px; border-radius:9999px;
    background:#fff1f2; border:1px solid #fecaca; color:#dc2626; font-size:.7rem; font-weight:600;
    padding:4px 8px; line-height:1.2; box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
  }

  /* Bloqueos */
  .gami-locked-block{ border:1px solid #fecaca; background:#fff1f2; border-radius:12px; padding:12px; color:#991b1b; font-size:.85rem; font-weight:500; line-height:1.4; display:flex; gap:8px; }
  .gami-locked-global{ border:1px solid #fecaca; background:#fff1f2; border-radius:12px; padding:12px; color:#991b1b; font-size:.85rem; font-weight:500; line-height:1.4; }
  .gami-locked-global-title{ font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px; color:#991b1b; }
  .gami-locked-global-sub{ font-size:.8rem; color:#991b1b; }

  /* GRID SOPA (igual) */
  .sopa-layout{ display:flex; flex-direction:column; gap:16px; }
  .sopa-left{ width:100%; } .sopa-right{ width:100%; }
  @media(min-width:768px){ .sopa-layout{ flex-direction:row; align-items:flex-start; } .sopa-left{ flex:0 0 60%; } .sopa-right{ flex:1; } }

  .sopa-pregItem{ border:1px solid #e5e7eb; border-radius:12px; background:#fff; padding:12px; font-size:.85rem; line-height:1.4; margin-bottom:12px; }
  .sopa-pregItem.ok{ background:#ecfdf5; border-color:#bbf7d0; }
  .sopa-pregItem-title{ font-weight:600; color:#111827; margin-bottom:4px; }
  .sopa-pregItem-ans{ font-size:.7rem; line-height:1.3; letter-spacing:1px; text-transform:uppercase; color:#9ca3af; }
  .sopa-pregItem-ans.ok{ color:#166534; }

  @media (max-width:480px){
    .gami-panel{ max-height:none; border-radius:12px; padding:14px; }
    .gami-body{ max-height:60vh; }
  }
  `}</style>
);

/* ===== Efecto flip para el memorama ===== */
const FLIP_STYLES = (
  <style>{`
    .memo-card { perspective: 900px; }
    .memo-inner { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .35s ease; border-radius: 10px; }
    .memo-card.flipped .memo-inner { transform: rotateY(180deg); }
    .memo-face { position: absolute; inset: 0; display:flex; align-items:center; justify-content:center; backface-visibility:hidden; border-radius:10px; padding:8px; text-align:center; font-size:.8rem; line-height:1.3; font-weight:600; color:#1f2937; }
    .memo-front { background:#f8fafc; border:1px solid #e5e7eb; color:#6b7280; font-size:1.25rem; }
    .memo-back { background:#fff; border:1px solid #c7d2fe; box-shadow:0 4px 16px rgba(0,0,0,.06); transform: rotateY(180deg); word-break:break-word; }
  `}</style>
);

/* ============================================================
   Helpers visuales
   ============================================================ */
const BTN_GHOST = {
  padding: "10px 16px",
  borderRadius: 10,
  border: "1px solid var(--gami-border)",
  background: "#fff",
  fontSize: ".85rem",
  lineHeight: 1.2,
  fontWeight: 600,
  cursor: "pointer",
  color: "var(--gami-text)",
  boxShadow: "0 1px 2px rgba(0,0,0,.04) inset",
};
const BTN_PRIMARY = {
  padding: "10px 16px",
  borderRadius: 10,
  border: 0,
  fontSize: ".85rem",
  lineHeight: 1.2,
  fontWeight: 600,
  cursor: "pointer",
  background: "linear-gradient(90deg,var(--gami-primary),var(--gami-primary-2))",
  color: "#fff",
  boxShadow: "0 10px 24px rgba(99,102,241,.18)",
};
const BTN_DANGER = {
  padding: "10px 16px",
  borderRadius: 10,
  border: 0,
  fontSize: ".85rem",
  lineHeight: 1.2,
  fontWeight: 600,
  cursor: "pointer",
  background: "var(--gami-danger)",
  color: "#fff",
  boxShadow: "0 10px 24px rgba(220,38,38,.18)",
};

/* ============================================================
   Utilidades lógicas
   ============================================================ */
function normalize(s = "") {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function useCountdown(seconds, active) {
  const [left, setLeft] = useState(seconds || 0);
  useEffect(() => { setLeft(seconds || 0); }, [seconds, active]);
  useEffect(() => {
    if (!active || !left) return;
    const id = setInterval(() => { setLeft((prev) => (prev > 0 ? prev - 1 : 0)); }, 1000);
    return () => clearInterval(id);
  }, [active, left]);
  return left;
}

/* ============================================================
   Modales (copiados/armonizados con PreguntaRenderer)
   ============================================================ */
function SaltarBloqueadoModal({ open, onClose, onConfirm }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, width: "min(480px,100%)", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", textAlign: "center", maxWidth: "480px" }}>
        <div style={{ fontSize: 44, marginBottom: 16 }}>⚠️</div>
        <div style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 8, color: "#dc2626", textAlign: "center" }}>
          ¿Saltar juego bloqueado?
        </div>
        <p style={{ fontSize: ".9rem", lineHeight: 1.5, color: "#4b5563", textAlign: "center", marginBottom: 20 }}>
          Si saltas este juego mientras está bloqueado, <b>todas las preguntas de la tarea quedarán bloqueadas</b> hasta que uses un comodín.
        </p>
        <div style={{ background: "#dbeafe", padding: "12px", borderRadius: 8, marginBottom: 20, border: "1px solid #3b82f6", fontSize: 13, lineHeight: 1.5, color: "#1e40af", fontWeight: 500, textAlign: "left" }}>
          💡 <b>Recomendación:</b> Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear sin afectar las demás actividades.
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
          <button onClick={onClose} style={{ ...BTN_GHOST, padding: "10px 20px" }}>Cancelar</button>
          <button onClick={onConfirm} style={{ padding: "10px 20px", borderRadius: 10, background: "#dc2626", color: "#fff", fontWeight: 600, border: "0", cursor: "pointer", fontSize: 14, lineHeight: 1.2 }}>Saltar y bloquear todo</button>
        </div>
      </div>
    </div>
  );
}
function NoComodinesModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, width: "min(420px,100%)", boxShadow: "0 12px 36px rgba(0,0,0,0.2)", textAlign: "center", maxWidth: "420px" }}>
        <div style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 12, color: "#dc2626", textAlign: "center" }}>⚠️ Comodines agotados</div>
        <p style={{ fontSize: ".9rem", lineHeight: 1.5, color: "#4b5563", textAlign: "center", marginBottom: 16 }}>
          Has consumido tus 3 comodines para esta tarea. <b>Pista</b> y <b>Reintentar</b> quedan bloqueados.
        </p>
        <div style={{ background: "#fef3c7", padding: "12px", borderRadius: 8, marginBottom: 16, border: "1px solid #f59e0b", color: "#92400e", fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8, justifyContent: "center" }}>
          <Coins size={18} />
          <span>Sin posibilidad de ganar UTM Coins</span>
        </div>
        <button onClick={onClose} style={{ ...BTN_GHOST, background: "#111827", color: "#fff", border: "1px solid #111827", fontWeight: 600 }}>Continuar</button>
      </div>
    </div>
  );
}
function SinGananciasModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px" }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, width: "min(480px,100%)", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", textAlign: "center", maxWidth: "480px" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🪙</div>
        <div style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 8, color: "#dc2626", textAlign: "center" }}>Sin UTM Coins para esta tarea</div>
        <p style={{ fontSize: ".9rem", lineHeight: 1.5, color: "#4b5563", textAlign: "center", marginBottom: 20 }}>
          Has agotado tus 3 comodines. Puedes continuar, pero <b>no ganarás UTM Coins</b> por las respuestas correctas.
        </p>
        <div style={{ background: "#fef3c7", padding: "16px", borderRadius: 12, marginBottom: 24, border: "1px solid #f59e0b", color: "#92400e", fontSize: 14, textAlign: "left", lineHeight: 1.5 }}>
          💡 <b>Consejo:</b> En tu próxima tarea tendrás 3 comodines nuevos.
        </div>
        <button onClick={onClose} style={{ padding: "12px 24px", borderRadius: 12, background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: 16, fontWeight: 600, border: "0", lineHeight: 1.2 }}>
          Entendido, continuar
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   Subcomponente: barra de info / resultado final
   ============================================================ */
function Info({ ok, children }) {
  if (ok == null) return null;
  const good = ok === true;
  return (
    <div className={`gami-alert ${good ? "success" : "error"}`} style={{ marginTop: 12 }}>
      {good ? <Check size={18} /> : <X size={18} />}
      <div style={{ fontWeight: 600 }}>{good ? "¡Completado!" : "No superado"}</div>
      {children}
    </div>
  );
}

/* ============================================================
   Controles superiores del juego
   ============================================================ */
function ControlesJuego({ comodines, onPista, onReintentar, onSaltar, busy }) {
  const sinComodines = comodines <= 0 || !!busy;
  return (
    <div className="gami-header-row">
      <div className="gami-actions-row">
        <span className={"gami-chip " + (sinComodines ? "danger" : comodines === 1 ? "warn" : "")}>
          Comodines: <b>{comodines}</b>
        </span>
        <button
          onClick={onPista}
          className={`gami-btn ${sinComodines ? "disabled" : ""}`}
          disabled={sinComodines}
          title={sinComodines ? "No hay comodines disponibles" : "Mostrar pista"}
        >
          <Lightbulb size={16} /> Pista
        </button>
        <button
          onClick={onReintentar}
          className={`gami-btn ${sinComodines ? "disabled" : ""}`}
          disabled={sinComodines}
          title={sinComodines ? "No hay comodines disponibles" : "Reiniciar el juego"}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
        <button onClick={onSaltar} className="gami-btn solid-warn" title="Saltar este juego">
          <SkipForward size={16} /> Saltar
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   Panel contenedor
   ============================================================ */
function Panel({ title, subtitle, right, sinGanancias, children }) {
  return (
    <>
      {GAMI_STYLES}
      <div className="gami-panel gami-enter" style={{ "--panel-h": "68vh" }}>
        <div className="game-headRow">
          <div className="game-headLeft">
            <h3 className="gami-qTitle">{title}</h3>
            <div className="game-sub">
              {subtitle}{" "}
              {sinGanancias && (
                <span className="gami-noCoinsBadge" style={{ marginLeft: 8 }}>
                  <Coins size={14} />
                  <span>Sin UTM Coins</span>
                </span>
              )}
            </div>
          </div>
          <div className="game-headRight">{right}</div>
        </div>
        <div className="gami-body">{children}</div>
      </div>
    </>
  );
}

/* ============================================================
   RENDERER PRINCIPAL (con comodines de backend)
   ============================================================ */
export default function JuegoRenderer({ game, onResult, onSkip }) {
  const { getComodinesState, useComodin: callComodin, utmCoins } = useFuncion();

  const tipo = game?.tipo_juego || "memorama";
  const instrucciones = game?.instrucciones || game?.descripcion;
  const tiempoLimite = game?.tiempo_limite_segundos ?? null;
  const puntos = game?.puntuacion_maxima ?? 100;
  const title = game?.nombre || (tipo.charAt(0).toUpperCase() + tipo.slice(1).replace("_", " "));
  const hintText = game?.pista || game?.configuracion?.pista || "";

  // Tarea/estructura id para asociar comodines a la tarea
  const tareaIdNum = useMemo(() => {
    const n = Number(
      game?.parent_id ??
      game?.tarea_id ??
      game?.estructura_id ??
      game?.grupo_id ??
      game?.curso_id
    );
    return Number.isFinite(n) ? n : null;
  }, [game?.parent_id, game?.tarea_id, game?.estructura_id, game?.grupo_id, game?.curso_id]);

  // Header derecha (puntos/tiempo)
  const headerRight = (
    <div className="game-headRight">
      <div className="game-chip">{puntos} pt</div>
      {tiempoLimite ? (
        <div className="game-chip">
          <Clock size={14} />
          <span>Límite: {tiempoLimite}s</span>
        </div>
      ) : null}
    </div>
  );

  // Estado comodines (backend)
  const COMODINES_MAX = 3;
  const [comodines, setComodines] = useState(COMODINES_MAX);
  const [sinGanancias, setSinGanancias] = useState(false);
  const [bloqueadoGlobal, setBloqueadoGlobal] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);

  // Modales
  const [showNoComodines, setShowNoComodines] = useState(false);
  const [showSinGananciasModal, setShowSinGananciasModal] = useState(false);
  const [showSaltarBloqueadoModal, setShowSaltarBloqueadoModal] = useState(false);

  // Pista visual
  const [mostrarPista, setMostrarPista] = useState(false);

  // Forzar remount del juego al reintentar
  const [resetKey, setResetKey] = useState("init");

  // Cargar estado inicial
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      if (tareaIdNum == null) {
        setComodines(COMODINES_MAX);
        setSinGanancias(false);
        setBloqueadoGlobal(false);
        return;
      }
      try {
        const data = await getComodinesState(String(tareaIdNum), { signal: ctrl.signal });
        setComodines(Number.isFinite(data?.comodines_restantes) ? data.comodines_restantes : COMODINES_MAX);
        setSinGanancias(!!data?.sin_ganancias);
        setBloqueadoGlobal(!!data?.bloqueado_global);
      } catch (e) {
        if (e?.name !== "AbortError") {
          console.error("Error cargando estado de comodines:", e);
        }
        setComodines(COMODINES_MAX);
        setSinGanancias(false);
        setBloqueadoGlobal(false);
      }
    }
    load();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tareaIdNum, getComodinesState, utmCoins]);

  const sinComodines = comodines <= 0;

  // Consumir comodín en backend
  const consumirComodinServidor = async (kind) => {
    if (!tareaIdNum || !callComodin) {
      setComodines((prev) => Math.max(0, prev - 1));
      return;
    }
    try {
      setBusy(true);
      const data = await callComodin(String(tareaIdNum), { kind });
      if (Number.isFinite(data?.comodines_restantes)) {
        setComodines(data.comodines_restantes);
      } else {
        setComodines((prev) => Math.max(0, prev - 1));
      }
      const nextSin =
        Boolean(data?.sin_ganancias) ||
        (Number.isFinite(data?.comodines_restantes) && data.comodines_restantes <= 0);
      setSinGanancias(nextSin);
      if (nextSin) setShowSinGananciasModal(true);

      // desbloqueos
      setLocked(false);
      setBloqueadoGlobal(Boolean(data?.bloqueado_global) && !nextSin ? data.bloqueado_global : false);
    } catch (e) {
      console.error("Fallo al consumir comodín:", e);
      setComodines((prev) => Math.max(0, prev - 1));
      setLocked(false);
      setBloqueadoGlobal(false);
    } finally {
      setBusy(false);
    }
  };

  // Acciones controles
  async function pedirPista() {
    if (sinComodines || busy) {
      setShowNoComodines(true);
      return;
    }
    await consumirComodinServidor("pista");
    setMostrarPista(true);
    setLocked(false);
    setBloqueadoGlobal(false);
  }

  async function reintentar() {
    if (sinComodines || busy) {
      setShowNoComodines(true);
      return;
    }
    await consumirComodinServidor("reintentar");
    setMostrarPista(false);
    setLocked(false);
    setBloqueadoGlobal(false);
    setResetKey(String(Date.now())); // remount del juego
  }

  function handleSaltar() {
    if ((locked || bloqueadoGlobal) && !sinComodines) {
      setShowSaltarBloqueadoModal(true);
      return;
    }
    onSkip?.();
  }
  function confirmarSaltar() {
    setShowSaltarBloqueadoModal(false);
    setBloqueadoGlobal(true);
    onSkip?.();
  }

  // Interceptar resultado de subcomponentes para aplicar bloqueo en fallo
  function handleChildResult(ok) {
    if (!ok && !sinComodines) {
      setLocked(true);
    }
    // Propagar resultado hacia arriba tal cual
    onResult?.(ok);
  }

  // Header del panel recibe sinGanancias para mostrar badge
  const panelProps = { title, subtitle: `Juego: ${tipo === "sopa_letras" ? "Sopa de Letras" : tipo.charAt(0).toUpperCase() + tipo.slice(1).replace("_", " ")}`, right: headerRight, sinGanancias };

  /* ---------- Enrutamiento por tipo de juego (pasando locked y onResult interceptado) ---------- */
  if (tipo === "memorama") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Fallo en el intento.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <Memorama key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "trivia") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Respuesta incorrecta.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <Trivia key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "ahorcado") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Fallo en el intento.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <Ahorcado key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "rompecabezas") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Movimiento incorrecto.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <Rompecabezas key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "crucigrama") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Respuesta incorrecta.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <CrucigramaLite key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "sopa_letras") {
    return (
      <Panel {...panelProps}>
        <ControlesJuego comodines={comodines} onPista={pedirPista} onReintentar={reintentar} onSaltar={handleSaltar} busy={busy} />

        {locked && !bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-block"><X size={16} /><div><b>Selección incorrecta.</b> Usa <b>Pista</b> o <b>Reiniciar</b> para continuar.</div></div>
        )}
        {bloqueadoGlobal && !sinComodines && (
          <div className="gami-locked-global">
            <div className="gami-locked-global-title">🔒 <span>Todas las preguntas están bloqueadas</span></div>
            <div className="gami-locked-global-sub">Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        )}
        {mostrarPista && hintText && (
          <div className="gami-alert success"><Lightbulb size={16} /><div><b>Pista:</b> {hintText}</div></div>
        )}

        <SopaLetrasGrid key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={handleChildResult} locked={locked} />
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  // Fallback
  return (
    <Panel {...panelProps}>
      <p style={{ color: "#6b7280", fontSize: ".9rem", lineHeight: 1.4 }}>Tipo de juego no soportado aún.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <button onClick={() => handleChildResult(true)} style={BTN_PRIMARY}>Marcar Correcto</button>
        <button onClick={() => handleChildResult(false)} style={BTN_DANGER}>Marcar Incorrecto</button>
      </div>
      <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar} />
      <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
      <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
    </Panel>
  );
}

/* ============================================================
   MEMORAMA
   ============================================================ */
function Memorama({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const pares = configuracion?.pares || [];
  const intentosMax = configuracion?.intentos_maximos ?? 20;
  const mostrarTiempo = configuracion?.mostrar_tiempo !== false;

  const makeDeck = useCallback((pairs) => {
    const cards = [];
    pairs.forEach((p) => {
      const pid = p.id ?? Math.random();
      cards.push({ id: `${pid}-q`, pairId: pid, text: p.pregunta, kind: "Q" });
      cards.push({ id: `${pid}-r`, pairId: pid, text: p.respuesta, kind: "R" });
    });
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[cards[i], cards[j]] = [cards[j], cards[i]]; }
    return cards;
  }, []);

  const [deck, setDeck] = useState(() => makeDeck(pares));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState(new Set());
  const [tries, setTries] = useState(0);
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);

  useEffect(() => { if (tiempoGlobal && timeLeft === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeft, finished, onResult]);
  const allSolved = matched.size === (pares?.length || 0);
  useEffect(() => { if (allSolved && finished == null) { setFinished(true); onResult(true); } }, [allSolved, finished, onResult]);

  const clickCard = (idx) => {
    if (locked) return;
    if (finished != null) return;
    if (flipped.includes(idx)) return;
    if (matched.has(deck[idx].pairId)) return;

    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      const [a, b] = newFlipped.map((i) => deck[i]);
      if (a.pairId === b.pairId && a.kind !== b.kind) {
        setMatched((prev) => new Set(prev).add(a.pairId));
        setFlipped([]);
      } else {
        setTries((t) => t + 1);
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  useEffect(() => { if (tries > intentosMax && finished == null) { setFinished(false); onResult(false); } }, [tries, intentosMax, finished, onResult]);

  const restart = () => { setDeck(makeDeck(pares)); setFlipped([]); setMatched(new Set()); setTries(0); setFinished(null); };

  return (
    <>
      {FLIP_STYLES}
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12, fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500 }}>
        <span>Pares: {matched.size}/{pares.length}</span>
        <span>Intentos: {tries}/{intentosMax}</span>
        {mostrarTiempo && tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(120px,45%), 1fr))", gap: 10 }}>
        {deck.map((c, idx) => {
          const isFlipped = flipped.includes(idx) || matched.has(c.pairId);
          return (
            <button
              key={c.id}
              onClick={() => clickCard(idx)}
              disabled={finished != null}
              className={`memo-card ${isFlipped ? "flipped" : ""}`}
              style={{
                height: 100, borderRadius: 10, border: "1px solid #e5e7eb",
                cursor: finished != null || locked ? "not-allowed" : "pointer",
                boxShadow: isFlipped ? "0 0 0 2px rgba(79,70,229,.25) inset" : "0 4px 16px rgba(0,0,0,.06)",
                padding: 0, background: "transparent", opacity: locked ? .5 : 1
              }}
              title={isFlipped ? c.text : "Carta"}
            >
              <div className="memo-inner">
                <div className="memo-face memo-front">🃏</div>
                <div className="memo-face memo-back">{c.text}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_GHOST}>Rendirse</button>
        <button type="button" onClick={restart} style={{ ...BTN_PRIMARY, display: "inline-flex", alignItems: "center", gap: 6 }} disabled={locked}>
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/* ============================================================
   TRIVIA
   ============================================================ */
function Trivia({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const preguntas = useMemo(() => configuracion?.preguntas || [], [configuracion?.preguntas]);
  const tpp = configuracion?.tiempo_por_pregunta || null;
  const aleatorio = configuracion?.orden_aleatorio !== false;

  const order = useMemo(() => {
    const arr = preguntas.map((_, i) => i);
    if (aleatorio) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; } }
    return arr;
  }, [preguntas, aleatorio]);

  const [idx, setIdx] = useState(0);
  const [allCorrect, setAllCorrect] = useState(true);
  const [finished, setFinished] = useState(null);

  const timeLeftGlobal = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  const timeLeftQ = useCountdown(tpp || 0, !!tpp);

  useEffect(() => { if (tiempoGlobal && timeLeftGlobal === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeftGlobal, finished, onResult]);
  useEffect(() => { if (!tpp) return; if (timeLeftQ === 0) { setAllCorrect(false); next(); } /* eslint-disable-next-line */ }, [timeLeftQ]);

  const current = preguntas[order[idx]];

  function answer(optIndex) {
    if (locked) return;
    if (finished != null) return;
    const ok = Number(optIndex) === Number(current?.respuesta_correcta);
    if (!ok) setAllCorrect(false);
    next();
  }
  function next() {
    if (idx + 1 < preguntas.length) setIdx((v) => v + 1);
    else { setFinished(allCorrect); onResult(!!allCorrect); }
  }
  const restart = () => { setIdx(0); setAllCorrect(true); setFinished(null); };

  return (
    <>
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12, fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500 }}>
        <span>Pregunta {Math.min(idx + 1, preguntas.length)}/{preguntas.length}</span>
        {tpp ? <span>⏱️ P: {timeLeftQ}s</span> : null}
        {tiempoGlobal ? <span>⏱️ Juego: {timeLeftGlobal}s</span> : null}
      </div>

      {current ? (
        <div>
          <div style={{ marginBottom: 8, fontWeight: 600, color: "#0f172a", fontSize: ".9rem", lineHeight: 1.4 }}>{current.pregunta}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {current.opciones?.map((op, i) => (
              <button
                key={i}
                onClick={() => answer(i)}
                disabled={finished != null || locked}
                style={{
                  textAlign: "left", padding: "10px 12px", borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff",
                  cursor: finished != null || locked ? "not-allowed" : "pointer", fontSize: ".9rem", lineHeight: 1.4, fontWeight: 500, color: "#1f2937",
                  boxShadow: "0 1px 2px rgba(0,0,0,.04) inset", opacity: locked ? .6 : 1
                }}
              >
                {op}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ color: "#6b7280" }}>Cargando…</div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_GHOST}>Rendirse</button>
        <button type="button" onClick={restart} style={{ ...BTN_PRIMARY, display: "inline-flex", alignItems: "center", gap: 6 }} disabled={locked}>
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/* ============================================================
   AHORCADO
   ============================================================ */
function Ahorcado({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const items = configuracion?.palabras_con_pistas || [];
  const intentosMax = configuracion?.intentos_maximos ?? 6;

  const [index, setIndex] = useState(() => (items.length ? Math.floor(Math.random() * items.length) : 0));
  const current = items[index] || { palabra: "", pista: "" };

  const [guessed, setGuessed] = useState(new Set());
  const [fails, setFails] = useState(0);
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);

  useEffect(() => { if (tiempoGlobal && timeLeft === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeft, finished, onResult]);

  const letters = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
  const secret = normalize(current.palabra || "").replace(/[^a-zñ]/g, "");

  const display = (current.palabra || "").split("").map((ch) => {
    const nc = normalize(ch);
    return /[a-zñ]/.test(nc) ? (guessed.has(nc) ? ch : "_") : ch;
  });

  const won = secret.length > 0 && secret.split("").every((c) => guessed.has(c) || !/[a-zñ]/.test(c));
  const lost = fails >= intentosMax;

  useEffect(() => { if (won && finished == null) { setFinished(true); onResult(true); } else if (lost && finished == null) { setFinished(false); onResult(false); } }, [won, lost, finished, onResult]);

  const pick = (l) => {
    if (locked) return;
    if (finished != null) return;
    const n = normalize(l);
    if (guessed.has(n)) return;
    setGuessed((prev) => new Set(prev).add(n));
    if (!secret.includes(n)) setFails((f) => f + 1);
  };

  const restart = () => { setGuessed(new Set()); setFails(0); setFinished(null); };
  const changeWord = () => { const next = items.length ? Math.floor(Math.random() * items.length) : 0; setIndex(next); setGuessed(new Set()); setFails(0); setFinished(null); };

  return (
    <>
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12, fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500 }}>
        <span>Errores: {fails}/{intentosMax}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      {current.pista ? (
        <div style={{ fontStyle: "italic", color: "#6b7280", fontSize: ".8rem", lineHeight: 1.4, marginBottom: 12 }}>
          Pista: {current.pista}
        </div>
      ) : null}

      <div style={{ letterSpacing: 4, fontSize: 28, fontWeight: 700, marginBottom: 16, wordBreak: "break-word", color: "#0f172a" }}>
        {display.join(" ")}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {letters.map((l) => (
          <button
            key={l}
            onClick={() => pick(l)}
            disabled={finished != null || guessed.has(normalize(l)) || locked}
            style={{
              padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb",
              background: guessed.has(normalize(l)) ? "#f3f4f6" : "#fff",
              cursor: finished != null || locked ? "not-allowed" : "pointer",
              minWidth: 36, color: "#1f2937", fontWeight: 600, fontSize: ".9rem", lineHeight: 1.2,
              boxShadow: "0 1px 2px rgba(0,0,0,.04) inset", opacity: locked ? .6 : 1
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_GHOST}>Rendirse</button>
        <button type="button" onClick={restart} style={BTN_PRIMARY} disabled={locked}>Reiniciar</button>
        <button type="button" onClick={changeWord} style={{ ...BTN_PRIMARY, background: "var(--gami-warn)", boxShadow: "0 10px 24px rgba(14,165,233,.18)", display: "inline-flex", alignItems: "center", gap: 6 }} disabled={locked}>
          Cambiar palabra
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/* ============================================================
   ROMPECABEZAS
   ============================================================ */
function Rompecabezas({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const url = configuracion?.imagen_url || "";
  const piezas = configuracion?.piezas || 16; // 9/16/25/36...
  const n = Math.sqrt(piezas) | 0;
  const valid = n * n === piezas ? n : 4;

  const mixTiles = useCallback(() => {
    const arr = Array.from({ length: valid * valid }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }, [valid]);

  const [tiles, setTiles] = useState(() => mixTiles());
  const [select, setSelect] = useState(null);
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);

  useEffect(() => { if (tiempoGlobal && timeLeft === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeft, finished, onResult]);

  const solved = tiles.every((v, i) => v === i);
  useEffect(() => { if (solved && finished == null) { setFinished(true); onResult(true); } }, [solved, finished, onResult]);

  const click = (i) => {
    if (locked) return;
    if (finished != null) return;
    if (select == null) setSelect(i);
    else if (select === i) setSelect(null);
    else {
      const copy = [...tiles];
      [copy[select], copy[i]] = [copy[i], copy[select]];
      setTiles(copy);
      setSelect(null);
    }
  };

  const outerRef = useRef(null);
  const [boardSize, setBoardSize] = useState(320);
  useEffect(() => {
    if (!outerRef.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      const maxWanted = 400;
      const size = Math.min(w, maxWanted);
      setBoardSize(size);
    });
    ro.observe(outerRef.current);
    return () => ro.disconnect();
  }, []);
  const cell = Math.floor(boardSize / valid);

  const restart = () => { setTiles(mixTiles()); setSelect(null); setFinished(null); };

  return (
    <>
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12, fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500 }}>
        <ImageIcon size={16} />
        <span>{valid}×{valid}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div ref={outerRef} style={{ width: "100%", maxWidth: 420 }}>
        <div
          style={{
            width: boardSize, height: boardSize, borderRadius: 12, border: "1px solid #e5e7eb", overflow: "hidden",
            display: "grid", gridTemplateColumns: `repeat(${valid}, 1fr)`, userSelect: "none", backgroundColor: "#fff",
            boxShadow: "0 4px 16px rgba(0,0,0,.06)", margin: "0 auto"
          }}
        >
          {tiles.map((piece, idx) => {
            const row = Math.floor(piece / valid);
            const col = piece % valid;
            const selected = select === idx;
            return (
              <button
                key={idx}
                onClick={() => click(idx)}
                style={{
                  width: cell, height: cell, border: "1px solid #e5e7eb", padding: 0,
                  backgroundImage: url ? `url(${url})` : "linear-gradient(135deg,#e5e7eb,#f3f4f6)",
                  backgroundSize: `${valid * 100}% ${valid * 100}%`,
                  backgroundPosition: `${(col / (valid - 1)) * 100}% ${(row / (valid - 1)) * 100}%`,
                  transition: "transform .12s ease, box-shadow .2s ease",
                  transform: selected ? "scale(.96)" : "none",
                  boxShadow: selected ? "0 0 0 3px rgba(14,165,233,.35) inset" : "none",
                  outline: selected ? "3px solid #0ea5e9" : "none",
                  cursor: finished != null || locked ? "not-allowed" : "pointer",
                  opacity: locked ? .6 : 1
                }}
                title={`Pieza ${piece + 1}`}
                disabled={finished != null || locked}
              />
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_GHOST}>Rendirse</button>
        <button type="button" onClick={restart} style={{ ...BTN_PRIMARY, display: "inline-flex", alignItems: "center", gap: 6 }} disabled={locked}>
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/* ============================================================
   CRUCIGRAMA LITE
   ============================================================ */
function CrucigramaLite({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const palabras = configuracion?.palabras || [];
  const [answers, setAnswers] = useState(() => palabras.map(() => ""));
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => { if (tiempoGlobal && timeLeft === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeft, finished, onResult]);

  const allCorrect = palabras.length > 0 && palabras.every((p, i) => normalize(answers[i]) === normalize(p.palabra));

  const submit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ok = allCorrect;
    setFinished(ok);
    onResult(!!ok);
  };

  return (
    <>
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}
      {tiempoGlobal ? <div style={{ fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500, marginBottom: 12, display: "flex", flexWrap: "wrap", gap: 12 }}>
        <span>⏱️ {timeLeft}s</span>
      </div> : null}

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {palabras.map((p, i) => (
          <div key={p.id ?? i} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 12, background: "#f8fafc", opacity: locked ? .6 : 1 }}>
            <div style={{ fontWeight: 600, marginBottom: 4, color: "#111827", fontSize: ".85rem", lineHeight: 1.4 }}>Pista #{i + 1}</div>
            <div style={{ color: "#6b7280", marginBottom: 8, fontSize: ".8rem", lineHeight: 1.4 }}>{p.pista || "(sin pista)"}</div>
            <input
              type="text"
              value={answers[i]}
              onChange={(e) => !locked && setAnswers((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
              placeholder="Respuesta…"
              disabled={locked}
              style={{
                width: "100%", padding: 10, borderRadius: 10, border: "1px solid #e5e7eb", background: "#fff",
                fontSize: ".9rem", lineHeight: 1.4, color: "#1f2937", boxShadow: "0 1px 2px rgba(0,0,0,.04) inset", outline: "none"
              }}
            />
          </div>
        ))}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="submit"
            disabled={locked || answers.some((a) => !a.trim())}
            style={{
              ...BTN_PRIMARY,
              background: !locked && answers.every((a) => a.trim())
                ? "linear-gradient(90deg,var(--gami-primary),var(--gami-primary-2))"
                : "#93c5fd",
              boxShadow: !locked && answers.every((a) => a.trim())
                ? "0 10px 24px rgba(99,102,241,.18)"
                : "0 10px 24px rgba(147,197,253,.18)",
              cursor: !locked && answers.every((a) => a.trim()) ? "pointer" : "not-allowed",
              opacity: !locked && answers.every((a) => a.trim()) ? 1 : 0.7,
            }}
          >
            Comprobar
          </button>

          <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_DANGER}>Rendirse</button>
        </div>
      </form>

      <Info ok={finished} />
    </>
  );
}

/* ============================================================
   SOPA DE LETRAS
   ============================================================ */
function SopaLetrasGrid({ configuracion, tiempoGlobal, instrucciones, onResult, locked }) {
  const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZÑ";
  const normClean = (s = "") => String(s).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-ZÑ]/g, "");

  const rawItems = useMemo(() => {
    const items = [];
    if (Array.isArray(configuracion?.items) && configuracion.items.length) {
      configuracion.items.forEach((it) => items.push({ pregunta: String(it.pregunta || "").trim(), respuesta: normClean(it.respuesta || ""), originalRespuesta: String(it.respuesta || "").trim() }));
    } else if (Array.isArray(configuracion?.preguntas) && Array.isArray(configuracion?.palabras) && configuracion.palabras.length) {
      const n = configuracion.palabras.length;
      for (let i = 0; i < n; i++) {
        const q = String(configuracion.preguntas[i] ?? "").trim();
        const ans = String(configuracion.palabras[i] ?? "").trim();
        items.push({ pregunta: q || `Encuentra: ${ans}`, respuesta: normClean(ans), originalRespuesta: ans });
      }
    } else {
      (configuracion?.palabras || []).map(String).filter(Boolean).forEach((ans) => items.push({ pregunta: `Encuentra: ${ans}`, respuesta: normClean(ans), originalRespuesta: ans }));
    }
    return items.filter((it) => it.respuesta.length > 0);
  }, [configuracion]);

  const rows = Math.max(5, Number(configuracion?.tamaño_tablero?.filas || 15));
  const cols = Math.max(5, Number(configuracion?.tamaño_tablero?.columnas || 15));

  const allowed = useMemo(() => {
    const dirs = configuracion?.direcciones || ["horizontal", "vertical", "diagonal"];
    return { H: dirs.includes("horizontal"), V: dirs.includes("vertical"), D: dirs.includes("diagonal") };
  }, [configuracion?.direcciones]);

  const genBoard = useCallback(() => {
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
    const placements = [];

    const dirList = [];
    if (allowed.H) { dirList.push([0, 1]); dirList.push([0, -1]); }
    if (allowed.V) { dirList.push([1, 0]); dirList.push([-1, 0]); }
    if (allowed.D) { dirList.push([1, 1]); dirList.push([-1, -1]); dirList.push([1, -1]); dirList.push([-1, 1]); }

    function canPlace(r, c, dr, dc, text) {
      let rr = r, cc = c;
      for (let i = 0; i < text.length; i++) {
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) return false;
        const cell = grid[rr][cc];
        if (cell !== "" && cell !== text[i]) return false;
        rr += dr; cc += dc;
      }
      return true;
    }
    function doPlace(r, c, dr, dc, text, index) {
      const cells = []; let rr = r, cc = c;
      for (let i = 0; i < text.length; i++) { grid[rr][cc] = text[i]; cells.push({ r: rr, c: cc }); rr += dr; cc += dc; }
      placements.push({ index, cells, text });
    }

    rawItems.forEach((w, idx) => {
      const variants = [w.respuesta, w.respuesta.split("").reverse().join("")];
      let placed = false;
      for (let attempt = 0; attempt < 500 && !placed; attempt++) {
        const text = variants[Math.floor(Math.random() * variants.length)];
        const pick = dirList[Math.floor(Math.random() * dirList.length)] || [0, 1];
        const [dr, dc] = pick;

        const maxR = dr === 1 ? rows - text.length : dr === -1 ? rows - 1 : rows - 1;
        const minR = dr === -1 ? text.length - 1 : 0;
        const maxC = dc === 1 ? cols - text.length : dc === -1 ? cols - 1 : cols - 1;
        const minC = dc === -1 ? text.length - 1 : 0;

        const r0 = Math.floor(Math.random() * (maxR - minR + 1)) + minR;
        const c0 = Math.floor(Math.random() * (maxC - minC + 1)) + minC;

        if (canPlace(r0, c0, dr, dc, text)) { doPlace(r0, c0, dr, dc, text, idx); placed = true; }
      }
    });

    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!grid[r][c]) grid[r][c] = ABC[Math.floor(Math.random() * ABC.length)];
    return { grid, placements };
  }, [rows, cols, allowed, rawItems, ABC]);

  const [{ grid, placements }, setBoard] = useState(() => genBoard());
  const [foundFlags, setFoundFlags] = useState(() => rawItems.map(() => false));
  const [finished, setFinished] = useState(null);

  const [dragStart, setDragStart] = useState(null);
  const [dragPath, setDragPath] = useState([]);
  const [isDragging, setIsDragging] = useState(false);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => { if (tiempoGlobal && timeLeft === 0 && finished == null) { setFinished(false); onResult(false); } }, [tiempoGlobal, timeLeft, finished, onResult]);

  const allFound = foundFlags.every(Boolean);
  useEffect(() => { if (allFound && finished == null) { setFinished(true); onResult(true); } }, [allFound, finished, onResult]);

  const permanent = useMemo(() => {
    const s = new Set();
    placements.forEach((pl) => { if (foundFlags[pl.index]) { pl.cells.forEach(({ r, c }) => s.add(`${r},${c}`)); } });
    return s;
  }, [placements, foundFlags]);

  const allowedDirection = (dr, dc) => {
    const sdr = Math.sign(dr), sdc = Math.sign(dc);
    if (sdr === 0 && sdc !== 0) return allowed.H;
    if (sdr !== 0 && sdc === 0) return allowed.V;
    if (Math.abs(dr) === Math.abs(dc)) return allowed.D;
    return false;
  };
  const linePath = (r0, c0, r1, c1) => {
    const dr = r1 - r0, dc = c1 - c0;
    if (!allowedDirection(dr, dc)) return [];
    const sr = Math.sign(dr), sc = Math.sign(dc);
    if (sr === 0 && sc !== 0) { const inc = sc; const path = []; for (let c = c0; inc > 0 ? c <= c1 : c >= c1; c += inc) path.push({ r: r0, c }); return path; }
    if (sc === 0 && sr !== 0) { const inc = sr; const path = []; for (let r = r0; inc > 0 ? r <= r1 : r >= r1; r += inc) path.push({ r, c: c0 }); return path; }
    if (Math.abs(dr) === Math.abs(dc)) { const len = Math.abs(dr); const path = []; for (let i = 0; i <= len; i++) path.push({ r: r0 + i * sr, c: c0 + i * sc }); return path; }
    return [];
  };
  const pathToText = (path) => path.map(({ r, c }) => grid[r][c]).join("");

  const tryMatch = (path) => {
    if (!path.length) return false;
    const text = pathToText(path);
    const clean = normClean(text);
    const reversed = clean.split("").reverse().join("");
    for (const pl of placements) {
      if (foundFlags[pl.index]) continue;
      const forwardEqual = pl.cells.length === path.length && pl.cells.every((cell, i) => cell.r === path[i].r && cell.c === path[i].c);
      const backwardEqual = pl.cells.length === path.length && pl.cells.every((cell, i) => { const j = path.length - 1 - i; return cell.r === path[j].r && cell.c === path[j].c; });
      if (
        (forwardEqual && clean === pl.text) ||
        (backwardEqual && reversed === pl.text)
      ) {
        setFoundFlags((prev) => prev.map((v, idx) => (idx === pl.index ? true : v)));
        return true;
      }
    }
    return false;
  };

  const onCellDown = (r, c) => { if (locked) return; setIsDragging(true); setDragStart({ r, c }); setDragPath([{ r, c }]); };
  const onCellEnter = (r, c) => { if (!isDragging || !dragStart) return; if (locked) return; setDragPath(linePath(dragStart.r, dragStart.c, r, c)); };
  const finishDrag = () => { if (!isDragging) return; if (dragPath.length > 1) tryMatch(dragPath); setIsDragging(false); setDragStart(null); setDragPath([]); };

  const gridRef = useRef(null);
  const outerRef = useRef(null);
  const [containerW, setContainerW] = useState(0);
  useEffect(() => {
    if (!outerRef.current) return;
    const ro = new ResizeObserver(([entry]) => { setContainerW(entry.contentRect.width); });
    ro.observe(outerRef.current);
    return () => ro.disconnect();
  }, []);
  const minWidth = 280;
  const availableW = Math.max(minWidth, containerW - 2);
  const winH = typeof window !== "undefined" ? window.innerHeight : 800;
  const maxGridHeight = Math.max(240, Math.floor(winH * 0.6));
  const cellSize = Math.floor(Math.min(availableW / cols, maxGridHeight / rows));

  const onTouchStart = (e) => {
    if (locked) return;
    const t = e.touches[0];
    const el = gridRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const c = Math.floor((t.clientX - rect.left) / (rect.width / cols));
    const r = Math.floor((t.clientY - rect.top) / (rect.height / rows));
    if (r >= 0 && r < rows && c >= 0 && c < cols) onCellDown(r, c);
  };
  const onTouchMove = (e) => {
    if (!isDragging || locked) return;
    const t = e.touches[0];
    const el = gridRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const c = Math.floor((t.clientX - rect.left) / (rect.width / cols));
    const r = Math.floor((t.clientY - rect.top) / (rect.height / rows));
    if (r >= 0 && r < rows && c >= 0 && c < cols) onCellEnter(r, c);
  };
  const onTouchEnd = () => { finishDrag(); };

  const restart = () => { setBoard(genBoard()); setFoundFlags(rawItems.map(() => false)); setFinished(null); setIsDragging(false); setDragStart(null); setDragPath([]); };

  return (
    <>
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight: 1.4, marginBottom: 12 }}>{instrucciones}</p> : null}

      <div style={{ fontSize: ".8rem", lineHeight: 1.3, color: "#374151", fontWeight: 500, marginBottom: 12, display: "flex", flexWrap: "wrap", gap: 12 }}>
        <span>Resueltas: {foundFlags.filter(Boolean).length}/{rawItems.length}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div className="sopa-layout">
        <div className="sopa-left" ref={outerRef} style={{ width: "100%" }}>
          <div style={{ overflowX: "auto", paddingBottom: 8 }}>
            <div
              ref={gridRef}
              style={{
                width: cellSize * cols, height: cellSize * rows, display: "grid",
                gridTemplateColumns: `repeat(${cols}, 1fr)`, userSelect: "none",
                border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden",
                touchAction: "none", boxShadow: "0 4px 16px rgba(0,0,0,.06)", background: "#fff", margin: "0 auto"
              }}
              onMouseLeave={finishDrag}
              onMouseUp={finishDrag}
              onTouchEnd={onTouchEnd}
              onTouchCancel={onTouchEnd}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
            >
              {Array.from({ length: rows * cols }, (_, i) => {
                const r = Math.floor(i / cols);
                const c = i % cols;
                const key = `${r},${c}`;
                const selected = dragPath.some((p) => p.r === r && p.c === c);
                const isPermanent = permanent.has(key);
                return (
                  <div
                    key={key}
                    onMouseDown={() => onCellDown(r, c)}
                    onMouseEnter={() => onCellEnter(r, c)}
                    style={{
                      width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
                      fontWeight: 700, letterSpacing: 1, cursor: locked ? "not-allowed" : "pointer",
                      borderRight: "1px solid #e5e7eb", borderBottom: "1px solid #e5e7eb",
                      background: selected ? "#bfdbfe" : isPermanent ? "#bbf7d0" : "#fff",
                      color: "#111827", fontSize: ".9rem", lineHeight: 1.2, boxSizing: "border-box",
                      opacity: locked ? .6 : 1
                    }}
                    title={`${r + 1}, ${c + 1}`}
                  >
                    {grid[r][c]}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="sopa-right" style={{ width: "100%" }}>
          <h3 style={{ fontWeight: 600, marginBottom: 8, color: "#0f172a", fontSize: ".9rem", lineHeight: 1.4 }}>Preguntas</h3>
          {rawItems.map((it, i) => {
            const ok = !!foundFlags[i];
            return (
              <div key={i} className={`sopa-pregItem ${ok ? "ok" : ""}`}>
                <div className="sopa-pregItem-title">{it.pregunta || "(sin pregunta)"}</div>
                <div className={`sopa-pregItem-ans ${ok ? "ok" : ""}`}>{ok ? it.originalRespuesta : "— — —"}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <button type="button" onClick={() => { setFinished(false); onResult(false); }} style={BTN_DANGER}>Rendirse</button>
        <button type="button" onClick={restart} style={{ ...BTN_PRIMARY, display: "inline-flex", alignItems: "center", gap: 6 }} disabled={locked}>
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}
