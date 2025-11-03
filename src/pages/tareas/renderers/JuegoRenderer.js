// src/pages/tareas/renderers/JuegoRenderer.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { RotateCcw, Clock, Check, X, Image as ImageIcon, Lightbulb, SkipForward } from "lucide-react";
const API_BASE = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");


// ---- Gamified UI (solo estética) ----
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
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.4)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:"16px" }}>
      <div style={{ background:"white", borderRadius:16, padding:24, width:"min(480px,100%)", boxShadow:"0 20px 50px rgba(0,0,0,0.3)", textAlign:"center", maxWidth:"480px" }}>
        <div style={{ fontSize:44, marginBottom:16 }}>⚠️</div>
        <div style={{ fontSize:"1rem", fontWeight:700, marginBottom:8, color:"#dc2626", textAlign:"center" }}>
          ¿Saltar juego bloqueado?
        </div>
        <p style={{ fontSize:".9rem", lineHeight:1.5, color:"#4b5563", textAlign:"center", marginBottom:20 }}>
          Si saltas este juego mientras está bloqueado, <b>todas las preguntas de la tarea quedarán bloqueadas</b> hasta que uses un comodín.
        </p>
        <div style={{ background:"#dbeafe", padding:"12px", borderRadius:8, marginBottom:20, border:"1px solid #3b82f6", fontSize:13, lineHeight:1.5, color:"#1e40af", fontWeight:500, textAlign:"left" }}>
          💡 <b>Recomendación:</b> Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear sin afectar las demás actividades.
        </div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:12, justifyContent:"center" }}>
          <button onClick={onClose} style={{ ...BTN_GHOST, padding:"10px 20px" }}>Cancelar</button>
          <button onClick={onConfirm} style={{ padding:"10px 20px", borderRadius:10, background:"#dc2626", color:"#fff", fontWeight:600, border:"0", cursor:"pointer", fontSize:14, lineHeight:1.2 }}>Saltar y bloquear todo</button>
        </div>
      </div>
    </div>
  );
}
function NoComodinesModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.35)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:"16px" }}>
      <div style={{ background:"white", borderRadius:16, padding:24, width:"min(420px,100%)", boxShadow:"0 12px 36px rgba(0,0,0,0.2)", textAlign:"center", maxWidth:"420px" }}>
        <div style={{ fontSize:"1rem", fontWeight:700, marginBottom:12, color:"#dc2626", textAlign:"center" }}>⚠️ Comodines agotados</div>
        <p style={{ fontSize:".9rem", lineHeight:1.5, color:"#4b5563", textAlign:"center", marginBottom:16 }}>
          Has consumido tus 3 comodines para esta tarea. <b>Pista</b> y <b>Reintentar</b> quedan bloqueados.
        </p>
        <div style={{ background:"#fef3c7", padding:"12px", borderRadius:8, marginBottom:16, border:"1px solid #f59e0b", color:"#92400e", fontSize:14, fontWeight:500, display:"flex", alignItems:"center", gap:8, justifyContent:"center" }}>
          <Coins size={18} />
          <span>Sin posibilidad de ganar UTM Coins</span>
        </div>
        <button onClick={onClose} style={{ ...BTN_GHOST, background:"#111827", color:"#fff", border:"1px solid #111827", fontWeight:600 }}>Continuar</button>
      </div>
    </div>
  );
}
function SinGananciasModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.4)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:"16px" }}>
      <div style={{ background:"white", borderRadius:16, padding:24, width:"min(480px,100%)", boxShadow:"0 20px 50px rgba(0,0,0,0.3)", textAlign:"center", maxWidth:"480px" }}>
        <div style={{ fontSize:48, marginBottom:16 }}>🪙</div>
        <div style={{ fontSize:"1rem", fontWeight:700, marginBottom:8, color:"#dc2626", textAlign:"center" }}>Sin UTM Coins para esta tarea</div>
        <p style={{ fontSize:".9rem", lineHeight:1.5, color:"#4b5563", textAlign:"center", marginBottom:20 }}>
          Has agotado tus 3 comodines. Puedes continuar, pero <b>no ganarás UTM Coins</b> por las respuestas correctas.
        </p>
        <div style={{ background:"#fef3c7", padding:"16px", borderRadius:12, marginBottom:24, border:"1px solid #f59e0b", color:"#92400e", fontSize:14, textAlign:"left", lineHeight:1.5 }}>
          💡 <b>Consejo:</b> En tu próxima tarea tendrás 3 comodines nuevos.
        </div>
        <button onClick={onClose} style={{ padding:"12px 24px", borderRadius:12, background:"#dc2626", color:"#fff", cursor:"pointer", fontSize:16, fontWeight:600, border:"0", lineHeight:1.2 }}>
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
  const { getComodinesState, useComodin: callComodin } = useFuncion();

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
  }, [tareaIdNum]);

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
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar}/>
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }
  /* === Trivia eliminado === */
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
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar}/>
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
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar}/>
        <NoComodinesModal open={showNoComodines} onClose={() => setShowNoComodines(false)} />
        <SinGananciasModal open={showSinGananciasModal} onClose={() => setShowSinGananciasModal(false)} />
      </Panel>
    );
  }

  if (tipo === "crucigrama") {
    return (
      <Panel title={title} subtitle="Juego: Crucigrama" right={headerRight}>
        <ControlesJuego
          comodines={comodines}
          onPista={pedirPista}
          onReintentar={reintentar}
          onSaltar={saltar}
          busy={busy}
        />
        {/* Nuevo renderer con tablero */}
        <CrucigramaGrid
          key={resetKey}
          configuracion={game?.configuracion}
          tiempoGlobal={tiempoLimite}
          instrucciones={instrucciones}
          onResult={onResult}
        />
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
        <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar}/>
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
      <SaltarBloqueadoModal open={showSaltarBloqueadoModal} onClose={() => setShowSaltarBloqueadoModal(false)} onConfirm={confirmarSaltar}/>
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
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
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
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight:1.4, marginBottom:12 }}>{instrucciones}</p> : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12, fontSize: ".8rem", lineHeight:1.3, color: "#374151", fontWeight:500 }}>
        <span>Errores: {fails}/{intentosMax}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      {current.pista ? (
        <div style={{ fontStyle: "italic", color: "#6b7280", fontSize: ".8rem", lineHeight:1.4, marginBottom: 12 }}>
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
              minWidth: 36, color: "#1f2937", fontWeight: 600, fontSize: ".9rem", lineHeight:1.2,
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



// ===========================================================
// ================   ROMPECABEZAS (JIGSAW)  =================
// ===========================================================
function Rompecabezas({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  // 1) Resolver URL de imagen (soporte {media.url} o {imagen_url} y /uploads/…)
  const rawUrl = (configuracion?.media?.url || configuracion?.imagen_url || "").trim();
  const imageUrl = rawUrl && rawUrl.startsWith("/uploads") ? `${API_BASE}${rawUrl}` : rawUrl;

  // 2) Parámetros (piezas debe ser cuadrado perfecto: 9, 16, 25, 36…)
  const piezas = Number(configuracion?.piezas) > 0 ? Number(configuracion.piezas) : 16;
  const cols = Math.max(2, Math.round(Math.sqrt(piezas)));
  const rows = cols;

  // 3) Estados base
  const containerRef = React.useRef(null);
  const [img, setImg] = React.useState(null);
  const [containerSize, setContainerSize] = React.useState({ w: 0, h: 0 });
  const [boardSize, setBoardSize] = React.useState({ w: 0, h: 0 }); // tamaño del lienzo base
  const [pieces, setPieces] = React.useState([]); // {id, canvas, x, y, tx, ty, w, h, snapped}
  const [started, setStarted] = React.useState(false);
  const [solved, setSolved] = React.useState(false);
  const [drag, setDrag] = React.useState(null); // {id, offsetX, offsetY}

  // 4) Helpers
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  // Genera bordes con pestañas/huecos: +1 pestaña, -1 hueco, 0 borde recto
  const generateEdgeMap = React.useCallback(() => {
    // Para que encajen, el borde derecho de (r,c) debe ser el inverso del borde izquierdo de (r,c+1), etc.
    const edges = []; // edges[r][c] = { top, right, bottom, left } con valores -1, 0, +1
    for (let r = 0; r < rows; r++) {
      edges[r] = [];
      for (let c = 0; c < cols; c++) {
        const cell = { top: 0, right: 0, bottom: 0, left: 0 };
        // top
        if (r === 0) cell.top = 0;
        else cell.top = -edges[r - 1][c].bottom;
        // left
        if (c === 0) cell.left = 0;
        else cell.left = -edges[r][c - 1].right;
        // right
        if (c === cols - 1) cell.right = 0;
        else cell.right = Math.random() > 0.5 ? 1 : -1;
        // bottom
        if (r === rows - 1) cell.bottom = 0;
        else cell.bottom = Math.random() > 0.5 ? 1 : -1;

        edges[r][c] = cell;
      }
    }
    return edges;
  }, [cols, rows]);

  // Dibuja una pieza con pestañas en un Path2D
  const buildPiecePath = (pw, ph, tab) => {
    // pw, ph = ancho/alto pieza base
    // tab = tamaño de pestaña
    const p = new Path2D();
    const K = 0.3; // suavizado
    // dibujo alrededor: top -> right -> bottom -> left
    // Cada lado puede: 0 recto, +1 pestaña hacia afuera, -1 hueco hacia adentro
    const sidePath = (x0, y0, x1, y1, dir) => {
      // horizontal
      if (y0 === y1) {
        const y = y0;
        const xmid = (x0 + x1) / 2;
        const dx = (x1 - x0);
        const sign = Math.sign(dx);
        const tabDir = dir; // -1 hueco, +1 pestaña
        const ctrl = tab * K;

        if (dir === 0) {
          p.lineTo(x1, y1);
        } else {
          // hasta antes del medio
          p.lineTo(xmid - (tab * 0.6) * sign, y);
          // curva “sale” o “entra”
          p.bezierCurveTo(
            xmid - ctrl * sign, y - tabDir * tab,
            xmid + ctrl * sign, y - tabDir * tab,
            xmid + (tab * 0.6) * sign, y
          );
          // hasta final
          p.lineTo(x1, y1);
        }
      } else {
        // vertical
        const x = x0;
        const ymid = (y0 + y1) / 2;
        const dy = (y1 - y0);
        const sign = Math.sign(dy);
        const tabDir = dir;
        const ctrl = tab * K;

        if (dir === 0) {
          p.lineTo(x1, y1);
        } else {
          p.lineTo(x, ymid - (tab * 0.6) * sign);
          p.bezierCurveTo(
            x - tabDir * tab, ymid - ctrl * sign,
            x - tabDir * tab, ymid + ctrl * sign,
            x, ymid + (tab * 0.6) * sign
          );
          p.lineTo(x1, y1);
        }
      }
    };

    // inicio
    p.moveTo(0, 0);
    return { p, sidePath };
  };

  // Dibuja pieza individual en su canvas con clipping
  const drawPiece = (canvas, img, sx, sy, sw, sh, shape, scale = 1) => {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.clip(shape);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    ctx.restore();
    // borde suave
    ctx.save();
    ctx.scale(scale, scale);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.stroke(shape);
    ctx.restore();
  };

  // Inicializa: cargar imagen + crear piezas
  React.useEffect(() => {
    if (!imageUrl) return;

    const image = new Image();
    image.crossOrigin = "anonymous"; // importante para canvas
    image.onload = () => {
      setImg(image);
    };
    image.onerror = () => {
      console.error("No se pudo cargar la imagen del rompecabezas:", imageUrl);
    };
    image.src = imageUrl;
  }, [imageUrl]);

  // Medir container
  React.useEffect(() => {
    const measure = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setContainerSize({ w: rect.width, h: rect.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // Construir piezas cuando hay imagen y container
  React.useEffect(() => {
    if (!img || !containerSize.w) return;

    // Escalar imagen al ancho disponible, manteniendo aspecto, y capar altura
    const maxW = Math.min(containerSize.w, 900);
    const scale = maxW / img.width;
    const W = Math.round(img.width * scale);
    const H = Math.round(img.height * scale);

    setBoardSize({ w: W, h: H });

    // Tamaño por celda
    const pw = Math.round(W / cols);
    const ph = Math.round(H / rows);
    const tab = Math.round(Math.min(pw, ph) * 0.25);

    const edges = generateEdgeMap();

    // crear piezas
    const created = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Path de pieza
        const { p, sidePath } = buildPiecePath(pw, ph, tab);
        // Top
        sidePath(0, 0, pw, 0, edges[r][c].top);
        // Right
        sidePath(pw, 0, pw, ph, edges[r][c].right);
        // Bottom
        sidePath(pw, ph, 0, ph, edges[r][c].bottom);
        // Left
        sidePath(0, ph, 0, 0, edges[r][c].left);
        p.closePath();

        // Canvas de pieza (se agranda un poquito por pestañas)
        const pad = Math.round(tab * 1.1);
        const cw = pw + pad * 2;
        const ch = ph + pad * 2;

        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;

        // Dibujar (ajustamos para ver pestañas completas)
        const ctx = canvas.getContext("2d");
        ctx.translate(pad, pad);

        // Región de la imagen a recortar
        const sx = Math.round((c * pw) / scale);
        const sy = Math.round((r * ph) / scale);
        const sw = Math.round(pw / scale);
        const sh = Math.round(ph / scale);

        drawPiece(canvas, img, sx, sy, sw, sh, p, 1);

        // Posición correcta (tx, ty) en el tablero
        const tx = c * pw - pad;
        const ty = r * ph - pad;

        // Posición inicial aleatoria alrededor (fuera del tablero) o sobre el tablero
        const margin = 24;
        const rx = Math.floor(Math.random() * Math.max(1, containerSize.w - cw - margin));
        const ry = Math.floor(Math.random() * Math.max(1, Math.max(H + margin, containerSize.h - ch - margin)));

        created.push({
          id: `${r}-${c}`,
          r, c,
          canvas,
          w: cw, h: ch,
          tx, ty, // target
          x: rx, y: ry, // current
          snapped: false,
          pad
        });
      }
    }

    // zIndex: última pieza se dibuja arriba
    setPieces(created);
    setStarted(false);
    setSolved(false);
  }, [img, containerSize.w, containerSize.h, cols, rows, generateEdgeMap]);

  // Iniciar timer si lo hay
  React.useEffect(() => {
    if (!started || solved) return;
    if (!tiempoGlobal) return;
    let remaining = Number(tiempoGlobal) * 1000;
    let raf;
    const tick = (t0) => (t) => {
      const dt = t - t0;
      remaining -= dt;
      if (remaining <= 0) {
        // tiempo agotado => finalizar
        setSolved(true);
        onResult?.({ success: false, tiempoEmpleado: Number(tiempoGlobal), piezas: cols * rows });
      } else {
        raf = requestAnimationFrame(tick(t));
      }
    };
    raf = requestAnimationFrame(tick(performance.now()));
    return () => cancelAnimationFrame(raf);
  }, [started, solved, tiempoGlobal, cols, rows, onResult]);

  // Dibujo del tablero y piezas en DOM (canvas por pieza)
  React.useEffect(() => {
    // Insertar canvas de cada pieza en el DOM
    const host = containerRef.current?.querySelector(".rpz-pieces");
    if (!host) return;
    host.innerHTML = "";
    const els = [];
    for (const p of pieces) {
      const el = p.canvas;
      el.style.position = "absolute";
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.cursor = "grab";
      el.style.touchAction = "none";
      el.draggable = false;
      host.appendChild(el);
      els.push(el);
    }
    return () => {
      for (const el of els) {
        if (el.parentNode === host) host.removeChild(el);
      }
    };
  }, [pieces]);

  // Eventos de arrastre (interactuamos sobre los canvas de piezas)
  React.useEffect(() => {
    const host = containerRef.current?.querySelector(".rpz-pieces");
    if (!host) return;

    const SNAP = Math.max(10, Math.floor(Math.min(boardSize.w, boardSize.h) * 0.02));

    const findPieceByCanvas = (target) => pieces.find(p => p.canvas === target);

    const onPointerDown = (e) => {
      const target = e.target;
      if (!(target instanceof HTMLCanvasElement)) return;
      e.preventDefault();

      const rect = host.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const piece = findPieceByCanvas(target);
      if (!piece || piece.snapped) return;

      const offsetX = px - piece.x;
      const offsetY = py - piece.y;

      // Llevar la pieza al frente
      target.style.zIndex = String(100000 + Date.now() % 10000);
      target.style.cursor = "grabbing";

      setDrag({ id: piece.id, offsetX, offsetY });
      if (!started) setStarted(true);
    };

    const onPointerMove = (e) => {
      if (!drag) return;
      const piece = pieces.find(p => p.id === drag.id);
      if (!piece) return;

      const rect = host.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      let nx = px - drag.offsetX;
      let ny = py - drag.offsetY;

      // Limites suaves
      nx = clamp(nx, -piece.w, Math.max(boardSize.w, containerSize.w) - piece.w + piece.pad);
      ny = clamp(ny, -piece.h, Math.max(boardSize.h, containerSize.h) - piece.h + piece.pad);

      piece.x = nx;
      piece.y = ny;
      piece.canvas.style.left = `${nx}px`;
      piece.canvas.style.top = `${ny}px`;
    };

    const onPointerUp = () => {
      if (!drag) return;

      const piece = pieces.find(p => p.id === drag.id);
      if (!piece) { setDrag(null); return; }

      // Snap si está cerca
      const centerX = piece.x + piece.w / 2;
      const centerY = piece.y + piece.h / 2;
      const targetX = piece.tx + piece.w / 2;
      const targetY = piece.ty + piece.h / 2;

      if (dist(centerX, centerY, targetX, targetY) <= SNAP) {
        piece.x = piece.tx;
        piece.y = piece.ty;
        piece.snapped = true;
        piece.canvas.style.left = `${piece.tx}px`;
        piece.canvas.style.top = `${piece.ty}px`;
        piece.canvas.style.cursor = "default";
        piece.canvas.style.zIndex = "1";
      } else {
        piece.canvas.style.cursor = "grab";
      }

      setDrag(null);

      // ¿terminado?
      const allSnapped = pieces.every(p => p.snapped);
      if (allSnapped && !solved) {
        setSolved(true);
        const total = cols * rows;
        onResult?.({ success: true, piezas: total });
      }
    };

    // Soporte mouse + touch (unificamos a pointer* si quieres; aquí separados por simpleza)
    host.addEventListener("mousedown", onPointerDown);
    window.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);

    host.addEventListener("touchstart", (e) => {
      if (e.target instanceof HTMLCanvasElement) {
        const t = e.touches[0];
        if (!t) return;
        const fake = { target: e.target, clientX: t.clientX, clientY: t.clientY, preventDefault(){} };
        onPointerDown(fake);
      }
    }, { passive: false });

    window.addEventListener("touchmove", (e) => {
      if (!drag) return;
      const t = e.touches[0];
      if (!t) return;
      const fake = { clientX: t.clientX, clientY: t.clientY };
      onPointerMove(fake);
    }, { passive: false });

    window.addEventListener("touchend", onPointerUp, { passive: false });

    return () => {
      host.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseup", onPointerUp);
      // touch
      // Nota: removemos con onPointer* indirecto — si quisieras exactitud,
      // define funciones nombradas para add/remove.
    };
  }, [pieces, drag, boardSize, containerSize, solved, cols, rows, onResult]);

  return (
    <div className="rpz-wrap">
      {instrucciones && (
        <div className="rpz-instrucciones">
          {instrucciones}
        </div>
      )}
      <div
        ref={containerRef}
        className="rpz-container"
        style={{
          position: "relative",
          width: "100%",
          minHeight: Math.max(420, boardSize.h + 120),
          borderRadius: 12,
          border: "1px solid #e5e7eb",
          background: "linear-gradient(180deg, #f8fafc, #eef2f7)"
        }}
      >
        {/* Tablero base (solo marco) */}
        <div
          className="rpz-board"
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            top: 12,
            width: boardSize.w ? `${boardSize.w}px` : "auto",
            height: boardSize.h ? `${boardSize.h}px` : "auto",
            margin: "0 auto",
            borderRadius: 10,
            border: "2px dashed rgba(0,0,0,0.1)",
            background: img ? `url("${imageUrl}") center/contain no-repeat` : "rgba(0,0,0,0.03)"
          }}
        />
        {/* Piezas absolutas */}
        <div className="rpz-pieces" style={{ position: "absolute", inset: 0 }} />
      </div>
      <style>{`
        .rpz-wrap { display: grid; gap: 10px; }
        .rpz-instrucciones { padding: 10px 12px; background:#fff; border:1px solid #edf0f3; border-radius:10px; font-size:.95rem; color:#374151; }
        .rpz-container canvas { user-select: none; }
        @media (max-width: 768px){
          .rpz-instrucciones { font-size:.9rem; }
        }
      `}</style>
    </div>
  );
}


/** ========== CRUCIGRAMA (con tablero, foco fluido y answers para onResult) ========== */
function CrucigramaGrid({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  // --- Normalizadores ---
  const toLetters = (s = "") =>
    String(s)
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-ZÑ]/g, "");

  const canonical = (s = "") => toLetters(s).replace(/\s+/g, ""); // sin espacios

  // --- Entradas (nuevo y legacy) ---
  const words = useMemo(() => {
    // Nuevo
    if (Array.isArray(configuracion?.entradas) && configuracion.entradas.length) {
      return configuracion.entradas
        .map((e, i) => ({
          id: e.id ?? i + 1,
          clue: String(e.pista || "").trim(),
          answerRaw: String(e.respuesta || "").trim(),
          answer: canonical(e.respuesta || ""),
        }))
        .filter((w) => w.answer.length >= 2);
    }
    // Legacy
    if (Array.isArray(configuracion?.palabras) && configuracion.palabras.length) {
      return configuracion.palabras
        .map((p, i) => ({
          id: p.id ?? i + 1,
          clue: String(p.pista || p.concepto || p.clue || "").trim(),
          answerRaw: String(p.respuesta || p.palabra || p.answer || "").trim(),
          answer: canonical(p.respuesta || p.palabra || p.answer || ""),
        }))
        .filter((w) => w.answer.length >= 2);
    }
    return [];
  }, [configuracion]);

  
  // --- Generador de crucigrama (greedy con intersecciones) ---
  const buildCrossword = useCallback((inp) => {
    if (!inp.length) return { cells: new Map(), placed: [], minR: 0, maxR: -1, minC: 0, maxC: -1 };

    const pool = [...inp].sort((a, b) => b.answer.length - a.answer.length);

    const cells = new Map();
    const placed = [];

    const key = (r, c) => `${r},${c}`;
    const get = (r, c) => cells.get(key(r, c));
    const set = (r, c, ch) => cells.set(key(r, c), ch);
    const has = (r, c) => cells.has(key(r, c));

    const aroundFreeFor = (r, c, dir) => {
      if (dir === "A") {
        const up = get(r - 1, c),
          dn = get(r + 1, c);
        return up == null && dn == null;
      } else {
        const lf = get(r, c - 1),
          rg = get(r, c + 1);
        return lf == null && rg == null;
      }
    };

    const endsFree = (r, c, dir, len) => {
      if (dir === "A") {
        const left = get(r, c - 1);
        const right = get(r, c + len);
        return left == null && right == null;
      } else {
        const up = get(r - 1, c);
        const down = get(r + len, c);
        return up == null && down == null;
      }
    };

    const canPlace = (r0, c0, dir, text) => {
      const len = text.length;
      for (let i = 0; i < len; i++) {
        const r = dir === "A" ? r0 : r0 + i;
        const c = dir === "A" ? c0 + i : c0;
        const cell = get(r, c);
        if (cell && cell !== text[i]) return null;
        const isOverlap = cell === text[i];
        if (!isOverlap && !aroundFreeFor(r, c, dir)) return null;
      }
      if (!endsFree(r0, c0, dir, len)) return null;

      const out = [];
      for (let i = 0; i < len; i++) {
        out.push({ r: dir === "A" ? r0 : r0 + i, c: dir === "A" ? c0 + i : c0, ch: text[i] });
      }
      return out;
    };

    // Primera palabra horizontal en 0,0
    const first = pool.shift();
    for (let i = 0; i < first.answer.length; i++) set(0, i, first.answer[i]);
    placed.push({
      id: first.id,
      clue: first.clue,
      answer: first.answer,
      answerRaw: first.answerRaw,
      dir: "A",
      start: { r: 0, c: 0 },
      cells: Array.from({ length: first.answer.length }, (_, i) => ({ r: 0, c: i })),
    });

    const allKeysByLetter = () => {
      const map = new Map();
      for (const [k, ch] of cells.entries()) {
        if (!map.has(ch)) map.set(ch, []);
        map.get(ch).push(k);
      }
      return map;
    };

    const tryPlaceWord = (w) => {
      const letterMap = allKeysByLetter();
      let best = null;
      for (let i = 0; i < w.answer.length; i++) {
        const ch = w.answer[i];
        const spots = letterMap.get(ch) || [];
        for (const spot of spots) {
          const [sr, sc] = spot.split(",").map(Number);
          for (const dir of ["A", "D"]) {
            const r0 = dir === "A" ? sr : sr - i;
            const c0 = dir === "A" ? sc - i : sc;
            const path = canPlace(r0, c0, dir, w.answer);
            if (!path) continue;
            const score = path.filter((p) => get(p.r, p.c) === p.ch).length;
            if (!best || score > best.score) best = { score, dir, r0, c0, path };
          }
        }
      }
      if (!best) {
        let baseR = 2;
        outer: for (;; baseR += 2) {
          const path = canPlace(baseR, 0, "A", w.answer);
          if (path) {
            best = { score: 0, dir: "A", r0: baseR, c0: 0, path };
            break outer;
          }
          if (baseR > 200) break;
        }
      }
      if (!best) return false;
      for (const p of best.path) set(p.r, p.c, p.ch);
      placed.push({
        id: w.id,
        clue: w.clue,
        answer: w.answer,
        answerRaw: w.answerRaw,
        dir: best.dir,
        start: { r: best.r0, c: best.c0 },
        cells: best.path.map(({ r, c }) => ({ r, c })),
      });
      return true;
    };

    for (const w of pool) tryPlaceWord(w);

    let minR = Infinity,
      maxR = -Infinity,
      minC = Infinity,
      maxC = -Infinity;
    for (const k of cells.keys()) {
      const [r, c] = k.split(",").map(Number);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
      minC = Math.min(minC, c);
      maxC = Math.max(maxC, c);
    }
    if (!isFinite(minR)) {
      minR = 0;
      maxR = -1;
      minC = 0;
      maxC = -1;
    }

    return { cells, placed, minR, maxR, minC, maxC };
  }, []);

  const { cells, placed, minR, maxR, minC, maxC } = useMemo(() => buildCrossword(words), [words, buildCrossword]);

  const rows = Math.max(0, maxR - minR + 1);
  const cols = Math.max(0, maxC - minC + 1);

  const K = (r, c) => `${r},${c}`;
  const has = (r, c) => cells.has(K(r, c));
  const numbers = new Map();
  let counter = 1;
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (!has(r, c)) continue;
      const startAcross = !has(r, c - 1) && has(r, c + 1);
      const startDown = !has(r - 1, c) && has(r + 1, c);
      if (startAcross || startDown) numbers.set(K(r, c), counter++);
    }
  }

  // === Entradas del usuario por celda ===
  const [inputs, setInputs] = useState(() => {
    const m = new Map();
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (has(r, c)) m.set(K(r, c), "");
      }
    }
    return m;
  });
  useEffect(() => {
    const m = new Map();
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (has(r, c)) m.set(K(r, c), "");
      }
    }
    setInputs(m);
  }, [minR, maxR, minC, maxC]); // reset si cambia el layout

  // === Foco/cursor fluido ===
  const inputRefs = useRef(new Map());
  const focusCell = (r, c) => {
    const el = inputRefs.current.get(K(r, c));
    if (el) {
      el.focus();
      el.select();
    }
  };

  // Selección activa
  const [sel, setSel] = useState(null); // {r,c,dir:'A'|'D'}
  useEffect(() => {
    if (sel) focusCell(sel.r, sel.c);
  }, [sel]); // <- foco siempre en la celda seleccionada

  const indexByCell = useMemo(() => {
    const m = new Map();
    for (const w of placed) {
      for (const cell of w.cells) {
        const k = K(cell.r, cell.c);
        const slot = m.get(k) || {};
        if (w.dir === "A") slot.across = w;
        else slot.down = w;
        m.set(k, slot);
      }
    }
    return m;
  }, [placed]);

  // Palabras resueltas y celdas resueltas
const solvedWordIds = useMemo(() => {
  const ok = new Set();
  for (const w of placed) {
    const typed = w.cells.map(({ r, c }) => (inputs.get(`${r},${c}`) || "").toUpperCase()).join("");
    if (typed && typed.length === w.answer.length && typed === w.answer) ok.add(w.id);
  }
  return ok;
}, [inputs, placed]);

const solvedCells = useMemo(() => {
  const s = new Set();
  for (const w of placed) {
    if (solvedWordIds.has(w.id)) w.cells.forEach(({ r, c }) => s.add(`${r},${c}`));
  }
  return s;
}, [solvedWordIds, placed]);


  const selectDefault = (r, c) => {
    const slot = indexByCell.get(K(r, c)) || {};
    if (slot.across) setSel({ r, c, dir: "A" });
    else if (slot.down) setSel({ r, c, dir: "D" });
    else setSel(null);
  };
  const toggleDirAt = (r, c) => {
    const slot = indexByCell.get(K(r, c)) || {};
    if (slot.across && slot.down) {
      setSel((prev) => ({ r, c, dir: prev?.dir === "A" ? "D" : "A" }));
    } else if (slot.across) setSel({ r, c, dir: "A" });
    else if (slot.down) setSel({ r, c, dir: "D" });
  };

  const wordPath = (r, c, dir) => {
    let rr = r,
      cc = c;
    const stepR = dir === "A" ? 0 : -1;
    const stepC = dir === "A" ? -1 : 0;
    while (has(rr + stepR, cc + stepC)) {
      rr += stepR;
      cc += stepC;
    }
    const fwR = dir === "A" ? 0 : 1;
    const fwC = dir === "A" ? 1 : 0;
    const path = [];
    while (has(rr, cc)) {
      path.push({ r: rr, c: cc });
      rr += fwR;
      cc += fwC;
    }
    return path;
  };

  const move = (r, c, dir, delta) => {
    const path = wordPath(r, c, dir);
    const idx = path.findIndex((p) => p.r === r && p.c === c);
    const next = path[idx + delta];
    if (next) setSel({ r: next.r, c: next.c, dir });
  };

  const setChar = (r, c, ch) => {
    const val = toLetters(ch).slice(-1);
    setInputs((prev) => {
      const m = new Map(prev);
      m.set(K(r, c), val || "");
      return m;
    });
  };

  // === Compleción y envío de answers al onResult ===
  const allFilledCorrect = useMemo(() => {
    if (rows === 0 || cols === 0) return false;
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!has(r, c)) continue;
        const expected = cells.get(K(r, c));
        const typed = (inputs.get(K(r, c)) || "").toUpperCase();
        if (typed !== expected) return false;
      }
    }
    return true;
  }, [inputs, cells, minR, maxR, minC, maxC, rows, cols]);

  const startedAt = useRef(Date.now());
  const secondsSpent = () => Math.floor((Date.now() - startedAt.current) / 1000);

  const buildAnswerSummary = (passed) => {
    const answers = placed.map((w) => {
      const typed = w.cells.map(({ r, c }) => (inputs.get(K(r, c)) || "").toUpperCase()).join("");
      const number = numbers.get(K(w.cells[0].r, w.cells[0].c));
      return {
        number,
        clue: w.clue,
        expected: w.answerRaw || w.answer,
        given: typed,
        correct: typed === w.answer,
        direction: w.dir === "A" ? "across" : "down",
        length: w.answer.length,
      };
    });
    const correctCount = answers.filter((a) => a.correct).length;
    return {
      tipo: "crucigrama",
      answers,                 // <-- evita "No hay respuestas válidas para enviar"
      correctCount,
      total: answers.length,
      time_spent_seconds: secondsSpent(),
      passed: !!passed,
    };
  };

  const [finished, setFinished] = useState(null);

  useEffect(() => {
    if (allFilledCorrect && finished == null) {
      const details = buildAnswerSummary(true);
      setFinished(true);
      onResult(true, details);
    }
  }, [allFilledCorrect, finished, onResult]); // eslint-disable-line

  // Tiempo global
  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      const details = buildAnswerSummary(false);
      setFinished(false);
      onResult(false, details);
    }
  }, [tiempoGlobal, timeLeft, finished, onResult]); // eslint-disable-line

  // === Estilos de celda y contenedor del tablero (separación visual) ===
  const cellStyle = {
    width: 36,
    height: 36,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRight: "1px solid #e5e7eb",
    borderBottom: "1px solid #e5e7eb",
    position: "relative",
  };
  const inputStyle = {
    width: "100%",
    height: "100%",
    border: "none",
    textAlign: "center",
    fontWeight: 700,
    fontSize: 16,
    outline: "none",
    textTransform: "uppercase",
    background: "transparent",
    color: "#111827",
    cursor: "text",
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
        <span>Palabras: {placed.length}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* === Tablero (con wrapper acolchado para no pegarse al panel) === */}
        <div className="col-span-12 lg:col-span-7" style={{ overflowX: "auto" }}>
          <div
            style={{
              display: "inline-block",
              padding: 12,
              borderRadius: 12,
              border: "1px solid #e5e7eb",
              background: "#ffffff",
              boxShadow: "0 1px 2px rgba(0,0,0,.04)",
            }}
          >
            {rows > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${cols}, 36px)`,
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  overflow: "hidden",
                  userSelect: "none",
                }}
              >
                {Array.from({ length: rows * cols }, (_, i) => {
                  const r = minR + Math.floor(i / cols);
                  const c = minC + (i % cols);
                  const hasLetter = has(r, c);

                  if (!hasLetter) {
                    return (
                      <div
                        key={`${r},${c}`}
                        style={{
                          width: 36,
                          height: 36,
                          background: "transparent",
                          border: "none",
                          pointerEvents: "none",
                        }}
                      />
                    );
                  }


                  const num = numbers.get(K(r, c));
                  const isSel = sel && sel.r === r && sel.c === c;
                  const path = sel ? wordPath(sel.r, sel.c, sel.dir) : [];
                  const inActiveWord = path.some((p) => p.r === r && p.c === c);
                  const keyCell = `${r},${c}`;
                  const isSolved = solvedCells.has(keyCell);
                  const hasUp = has(r - 1, c);
                  const hasLeft = has(r, c - 1);



                  return (
                    <div
                      key={`${r},${c}`}
                      style={{
                        ...cellStyle,
                        background: inActiveWord ? "#e0f2fe" : "white",
                        outline: isSel ? "2px solid #0ea5e9" : "none",
                        outlineOffset: -2,
                        borderRight: "1px solid #e5e7eb",
                        borderBottom: "1px solid #e5e7eb",
                        borderTop: hasUp ? "none" : "1px solid #e5e7eb",
                        borderLeft: hasLeft ? "none" : "1px solid #e5e7eb",
                      }}
                      onClick={() => selectDefault(r, c)}
                    >
                      {num ? (
                        <div style={{ position: "absolute", top: 2, left: 4, fontSize: 10, color: "#6b7280" }}>{num}</div>
                      ) : null}
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(K(r, c), el);
                          else inputRefs.current.delete(K(r, c));
                        }}
                        value={inputs.get(K(r, c)) || ""}
                        readOnly={isSolved}
                        disabled={isSolved}
                        onChange={(e) => setChar(r, c, e.target.value)}
                        onFocus={() => selectDefault(r, c)}
                        onKeyDown={(e) => {
                          const here = sel && sel.r === r && sel.c === c ? sel : { r, c, dir: indexByCell.get(K(r, c))?.across ? "A" : "D" };
                          const dir = here.dir;

                          if (/^[a-zA-ZñÑ]$/.test(e.key)) {
                            setChar(r, c, e.key);
                            setTimeout(() => move(r, c, dir, 1), 0);
                          } else if (e.key === "Backspace") {
                            if ((inputs.get(K(r, c)) || "") === "") {
                              setTimeout(() => move(r, c, dir, -1), 0);
                            } else {
                              setChar(r, c, "");
                            }
                          } else if (e.key === " " || e.key === "Tab") {
                            e.preventDefault();
                            toggleDirAt(r, c);
                          } else if (e.key === "ArrowRight") {
                            e.preventDefault(); move(r, c, "A", 1);
                          } else if (e.key === "ArrowLeft") {
                            e.preventDefault(); move(r, c, "A", -1);
                          } else if (e.key === "ArrowDown") {
                            e.preventDefault(); move(r, c, "D", 1);
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault(); move(r, c, "D", -1);
                          }
                        }}
                        style={{
                          ...inputStyle,
                          color: isSolved ? "#065f46" : "#111827",
                          fontWeight: isSolved ? 800 : 700,
                          cursor: isSolved ? "default" : "text",
                        }}
                        maxLength={1}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="gami-alert warn">No se pudo generar el crucigrama con las entradas dadas.</div>
            )}
          </div>
        </div>

        {/* === Pistas === */}
        <div className="col-span-12 lg:col-span-5">
          <h3 style={{ fontWeight: 700, marginBottom: 6 }}>Pistas</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Horizontales</div>
              <ul style={{ display: "grid", gap: 6 }}>
                {placed
                  .filter((w) => w.dir === "A")
                  .sort((a, b) => numbers.get(K(a.start.r, a.start.c)) - numbers.get(K(b.start.r, b.start.c)))
                  .map((w) => (
                    <li key={`A-${numbers.get(K(w.start.r, w.start.c))}`} style={{ fontSize: 14, color: "#111827" }}>
                      <span style={{ fontWeight: 700, marginRight: 6 }}>{numbers.get(K(w.start.r, w.start.c))}.</span>
                      <button
                        type="button"
                        onClick={() => setSel({ r: w.start.r, c: w.start.c, dir: "A" })}
                        style={{ border: "none", background: "transparent", textAlign: "left", cursor: "pointer", padding: 0 }}
                        title={`Longitud: ${w.answer.length}`}
                      >
                        {w.clue || "(sin pista)"} <span style={{ color: "#6b7280" }}>({w.answer.length})</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Verticales</div>
              <ul style={{ display: "grid", gap: 6 }}>
                {placed
                  .filter((w) => w.dir === "D")
                  .sort((a, b) => numbers.get(K(a.start.r, a.start.c)) - numbers.get(K(b.start.r, b.start.c)))
                  .map((w) => (
                    <li key={`D-${numbers.get(K(w.start.r, w.start.c))}`} style={{ fontSize: 14, color: "#111827" }}>
                      <span style={{ fontWeight: 700, marginRight: 6 }}>{numbers.get(K(w.start.r, w.start.c))}.</span>
                      <button
                        type="button"
                        onClick={() => setSel({ r: w.start.r, c: w.start.c, dir: "D" })}
                        style={{ border: "none", background: "transparent", textAlign: "left", cursor: "pointer", padding: 0 }}
                        title={`Longitud: ${w.answer.length}`}
                      >
                        {w.clue || "(sin pista)"} <span style={{ color: "#6b7280" }}>({w.answer.length})</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Controles inferiores (opcional) */}

      <Info ok={finished} />
    </>
  );
}




/** ========== SOPA DE LETRAS (PREGUNTAS → RESPUESTAS EN TABLERO) ========== */
function SopaLetrasGrid({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  // Normalizadores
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
      {instrucciones ? <p style={{ color: "#374151", fontSize: ".9rem", lineHeight:1.4, marginBottom:12 }}>{instrucciones}</p> : null}

      <div style={{ fontSize: ".8rem", lineHeight:1.3, color: "#374151", fontWeight:500, marginBottom:12, display: "flex", flexWrap: "wrap", gap: 12 }}>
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
                      color: "#111827", fontSize: ".9rem", lineHeight:1.2, boxSizing: "border-box",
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
          <h3 style={{ fontWeight: 600, marginBottom: 8, color: "#0f172a", fontSize: ".9rem", lineHeight:1.4 }}>Preguntas</h3>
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
