// src/pages/tareas/renderers/JuegoRenderer.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { RotateCcw, Clock, Check, X, Image as ImageIcon, Lightbulb, SkipForward } from "lucide-react";


// ---- Gamified UI (solo estética) ----
const GAMI_STYLES = (
  <style>{`
  :root{
    --gami-primary:#6366f1;
    --gami-primary-2:#8b5cf6;
    --gami-accent:#22c55e;
    --gami-border: rgba(255,255,255,.12);
    --gami-text:#e5e7eb;
    --gami-dim:#9ca3af;
  }

  .gami-enter{ animation:gami-enter .25s ease both; }
  @keyframes gami-enter{ from{opacity:0; transform: translateY(6px)} to{opacity:1; transform:none} }

  .gami-panel{
    position:relative;
    border:1px solid var(--gami-border);
    border-radius:16px;
    padding:16px;
    color:var(--gami-text);
    background:
      linear-gradient(180deg, rgba(255,255,255,.02), rgba(255,255,255,.04)),
      radial-gradient(1200px 400px at 0% -10%, rgba(99,102,241,.12), transparent 40%),
      radial-gradient(500px 200px at 100% 0%, rgba(34,197,94,.10), transparent 50%),
      rgba(17,24,39,.65);
    box-shadow: 0 10px 30px rgba(2,8,23,.25), inset 0 1px 0 rgba(255,255,255,.04);
    backdrop-filter: blur(6px);
  }
  .gami-panel h3{ margin:0; letter-spacing:.2px; font-weight:800; }
  .gami-panel .sub{ color:var(--gami-dim); font-size:13px; }

  /* Botones base */
  .gami-panel button{
    border-radius:10px;
    border:1px solid rgba(255,255,255,.08);
    background: rgba(255,255,255,.03);
    color: var(--gami-text);
    padding:10px 12px;
    transition: transform .12s ease, filter .2s ease, box-shadow .2s ease, background .2s ease;
    box-shadow: 0 6px 18px rgba(2,8,23,.25), inset 0 1px 0 rgba(255,255,255,.06);
  }
  .gami-panel button:hover{ transform: translateY(-1px); filter: brightness(1.05); }
  .gami-panel button:disabled{ opacity:.5; cursor:not-allowed; }
  .gami-panel .primary{
    border:none;
    background: linear-gradient(90deg, var(--gami-primary), var(--gami-primary-2));
    color:#fff;
  }
  .gami-panel .danger{ border:none; background:linear-gradient(90deg,#ef4444,#f97316); color:#fff; }
  .gami-panel .success{ border:none; background:linear-gradient(90deg,#22c55e,#16a34a); color:#fff; }

  /* Inputs */
  .gami-panel input[type="text"],
  .gami-panel input[type="search"],
  .gami-panel input[type="number"]{
    width:100%;
    color:var(--gami-text);
    background: rgba(255,255,255,.03);
    border:1px solid var(--gami-border);
    border-radius:10px;
    padding:10px 12px;
    outline:none;
    transition: box-shadow .2s ease, border-color .2s ease, background .2s ease;
  }
  .gami-panel input:focus{
    border-color: rgba(99,102,241,.55);
    box-shadow: 0 0 0 3px rgba(99,102,241,.25);
    background: rgba(255,255,255,.05);
  }

  /* Alertas gamificadas */
  .gami-alert{
    display:flex; align-items:center; gap:8px;
    padding:12px 14px; border-radius:12px;
    border:1px solid var(--gami-border);
    background: rgba(255,255,255,.03);
  }
  .gami-alert.success{
    border-color: rgba(34,197,94,.4);
    background: linear-gradient(180deg, rgba(34,197,94,.08), rgba(34,197,94,.12));
    color:#bbf7d0;
  }
  .gami-alert.error{
    border-color: rgba(239,68,68,.45);
    background: linear-gradient(180deg, rgba(239,68,68,.08), rgba(249,115,22,.10));
    color:#fecaca;
  }
  .gami-alert.warn{
    border-color: rgba(245,158,11,.45);
    background: linear-gradient(180deg, rgba(245,158,11,.10), rgba(245,158,11,.14));
    color:#fde68a;
  }

  /* === Panel fijo con body scrolleable === */
.gami-panel{
  display: flex;
  flex-direction: column;
  height: var(--panel-h, 68vh); /* alto fijo del panel */
  min-height: 560px;            /* seguridad en pantallas pequeñas */
  
  max-height: 780px;
  max-width: 100%;            /* tope en pantallas grandes */
  overflow: hidden;             /* que nada se desborde del panel */
}

.gami-body{
  flex: 1;
  min-height: 0;  /* importante para que flex permita scroll */
  overflow: auto; /* el contenido scrollea dentro del panel */
}

/* Evitar desbordes en cualquier input o layout interno */
.gami-panel * { box-sizing: border-box; }

  `}</style>
);

const FLIP_STYLES = (
  <style>{`
    .memo-card { perspective: 900px; }
    .memo-inner {
      position: relative;
      width: 100%; height: 100%;
      transform-style: preserve-3d;
      transition: transform .35s ease;
      border-radius: 10px;
    }
    .memo-card.flipped .memo-inner { transform: rotateY(180deg); }
    .memo-face {
      position: absolute; inset: 0;
      display: flex; align-items: center; justify-content: center;
      backface-visibility: hidden;
      border-radius: 10px;
      padding: 8px; text-align: center;
    }
    .memo-front {
      background: #f8fafc;
    }
    .memo-back {
      background: #f0f9ff;
      transform: rotateY(180deg); /* <- evita texto espejo */
    }
  `}</style>
);


/** Utilidades */
function normalize(s = "") {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function useCountdown(seconds, active) {
  const [left, setLeft] = useState(seconds || 0);
  const saved = useRef({ active, seconds });

  useEffect(() => {
    saved.current = { active, seconds };
    setLeft(seconds || 0);
  }, [seconds,active]);

  useEffect(() => {
    if (!active || !left) return;
    const id = setInterval(() => {
      setLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [active, left]);

  return left;
}

/** Contenedor común */

function Panel({ title, subtitle, right, children }) {
  return (
    <div className="gami-panel gami-enter" style={{ borderRadius: 16, padding: 16, "--panel-h": "68vh" }}>
      {GAMI_STYLES}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <div>
          <div className="sub">{subtitle}</div>
          <h3>{title}</h3>
        </div>
        {right}
      </div>
      <div className="gami-body">
      {children}
      </div>
    </div>
  );
}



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


/** ========== RENDERER PRINCIPAL ========== */
export default function JuegoRenderer({ game, onResult, onSkip }) {
  const tipo = game?.tipo_juego || "memorama";
  const instrucciones = game?.instrucciones || game?.descripcion;
  const tiempoLimite = game?.tiempo_limite_segundos ?? null;
  const puntos = game?.puntuacion_maxima ?? 100;
  const title = game?.nombre || (tipo.charAt(0).toUpperCase() + tipo.slice(1).replace("_", " "));

  function ChipBase(){ return { background:"#f4f4f5", padding:"6px 10px", borderRadius:10, fontSize:13, color:"#111827" }; }
function BtnBase(bg="#fff", color="#111827"){ return { display:"inline-flex", alignItems:"center", gap:6, background:bg, color, padding:"8px 12px", borderRadius:10, border:"1px solid #e5e7eb", cursor:"pointer", fontSize:13 }; }

function ControlesJuego({ comodines, onPista, onReintentar, onSaltar, busy }) {
  const sinComodines = comodines <= 0 || !!busy;
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
        <span style={{
          ...ChipBase(),
          background: sinComodines ? "#fee2e2" : (comodines === 1 ? "#fef3c7" : "#f4f4f5"),
          color: sinComodines ? "#dc2626" : (comodines === 1 ? "#92400e" : "#111827"),
        }}>
          Comodines: <b>{comodines}</b>
        </span>
        <button onClick={onPista} style={{ ...BtnBase(sinComodines ? "#f3f4f6" : "#fff"), opacity: sinComodines ? .5 : 1 }} disabled={sinComodines} title={sinComodines ? "No hay comodines" : "Mostrar pista"}>
          <Lightbulb size={16}/> Pista
        </button>
        <button onClick={onReintentar} style={{ ...BtnBase(sinComodines ? "#f3f4f6" : "#f4f4f5"), opacity: sinComodines ? .5 : 1 }} disabled={sinComodines} title={sinComodines ? "No hay comodines" : "Reiniciar el juego"}>
          <RotateCcw size={16}/> Reintentar
        </button>
        <button onClick={onSaltar} style={BtnBase("#0ea5e9", "#fff")} title="Saltar este juego">
          <SkipForward size={16}/> Saltar
        </button>
      </div>
    </div>
  );
}

  const headerRight = (
    <div style={{ textAlign: "right" }}>
      <div style={{ fontSize: 12, color: "#6b7280" }}>{puntos} pt</div>
      {tiempoLimite ? (
        <div style={{ fontSize: 12, color: "#6b7280", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Clock size={14} /> Límite: {tiempoLimite}s
        </div>
      ) : null}
    </div>
  );

  
const [comodines, setComodines] = useState(3);
const [busy, setBusy] = useState(false);
const [showHint, setShowHint] = useState(false);
const [resetKey, setResetKey] = useState('init');

const pedirPista = () => {
  if (comodines <= 0) return;
  setComodines(c => Math.max(0, c-1));
  setShowHint(true);
};

const reintentar = () => {
  if (comodines <= 0) return;
  setComodines(c => Math.max(0, c-1));
  setShowHint(false);
  setResetKey(String(Date.now())); // fuerza remount del juego
};

const saltar = () => {
  if (typeof onSkip === 'function') onSkip();
  else onResult?.(false); // fallback
};

  if (tipo === "memorama") {
    return (
      <Panel title={title} subtitle="Juego: Memorama" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <Memorama key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "trivia") {
    return (
      <Panel title={title} subtitle="Juego: Trivia" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <Trivia key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "ahorcado") {
    return (
      <Panel title={title} subtitle="Juego: Ahorcado" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <Ahorcado key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "rompecabezas") {
    return (
      <Panel title={title} subtitle="Juego: Rompecabezas" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <Rompecabezas key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "crucigrama") {
    return (
      <Panel title={title} subtitle="Juego: Crucigrama (v1 lite)" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <CrucigramaLite key={resetKey} configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "sopa_letras") {
    return (
      <Panel title={title} subtitle="Juego: Sopa de Letras" right={headerRight}>
        <ControlesJuego
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={saltar}
        busy={busy}
      />
        <SopaLetrasGrid
          key={resetKey}
          configuracion={game?.configuracion}
          tiempoGlobal={tiempoLimite}
          instrucciones={instrucciones}
          onResult={onResult}
        />
      </Panel>
    );
  }



  return (
    <Panel title={title} subtitle={`Juego: ${tipo}`} right={headerRight}>
      <p style={{ color: "#6b7280" }}>Tipo de juego no soportado aún.</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={() => onResult(true)}
          className="success" style={{ padding: "10px 16px", borderRadius: 8, cursor: "pointer" }}
        >
          Marcar Correcto
        </button>
        <button
          onClick={() => onResult(false)}
          className="danger" style={{ padding: "10px 16px", borderRadius: 8, cursor: "pointer" }}
        >
          Marcar Incorrecto
        </button>
      </div>
    </Panel>
  );
}

/** ========== MEMORAMA ========== */
function Memorama({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  const pares = configuracion?.pares || [];
  const intentosMax = configuracion?.intentos_maximos ?? 20;
  const mostrarTiempo = configuracion?.mostrar_tiempo !== false;
  const [deck, setDeck] = useState(() => makeDeck(pares));
  const [flipped, setFlipped] = useState([]); // indices
  const [matched, setMatched] = useState(new Set()); // pairIds resueltos
  const [tries, setTries] = useState(0);
  const [finished, setFinished] = useState(null); // true/false/null

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [timeLeft, tiempoGlobal, finished, onResult]);

  function makeDeck(pairs) {
    const cards = [];
    pairs.forEach((p) => {
      const pid = p.id ?? Math.random();
      cards.push({ id: `${pid}-q`, pairId: pid, text: p.pregunta, kind: "Q" });
      cards.push({ id: `${pid}-r`, pairId: pid, text: p.respuesta, kind: "R" });
    });
    // shuffle
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  const allSolved = matched.size === (pares?.length || 0);

  useEffect(() => {
    if (allSolved && finished == null) {
      setFinished(true);
      onResult(true);
    }
  }, [allSolved, finished, onResult]);

  const clickCard = (idx) => {
    if (finished != null) return;
    if (flipped.includes(idx)) return;
    if (matched.has(deck[idx].pairId)) return;

    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);
    if (newFlipped.length === 2) {
      const [a, b] = newFlipped.map(i => deck[i]);
      if (a.pairId === b.pairId && a.kind !== b.kind) {
        // match
        setMatched(prev => new Set(prev).add(a.pairId));
        setFlipped([]);
      } else {
        // mismatch
        setTries(t => t + 1);
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  useEffect(() => {
    if (tries > intentosMax && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tries, intentosMax, finished, onResult]);

  const restart = () => {
    setDeck(makeDeck(pares));
    setFlipped([]);
    setMatched(new Set());
    setTries(0);
    setFinished(null);
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8 }}>
        <span>Pares: {matched.size}/{pares.length}</span>
        <span>Intentos: {tries}/{intentosMax}</span>
        {mostrarTiempo && tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      {FLIP_STYLES}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
          gap: 10,
          perspective: "900px",
        }}
      >
        {deck.map((c, idx) => {
    const isFlipped = flipped.includes(idx) || matched.has(c.pairId);
    return (
      <button
        key={c.id}
        onClick={() => clickCard(idx)}
        disabled={finished != null}
        className={`memo-card ${isFlipped ? "flipped" : ""}`}
        style={{
          height: 90,
          borderRadius: 10,
          border: "1px solid #e5e7eb",
          cursor: finished != null ? "not-allowed" : "pointer",
          boxShadow: isFlipped
            ? "inset 0 0 0 2px rgba(14,165,233,.25)"
            : "0 4px 14px rgba(2,8,23,.25)",
          padding: 0,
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

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart} className="primary" style={{ padding: "8px 12px", borderRadius: 8, border: "none", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/** ========== TRIVIA ========== */
function Trivia({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  const preguntas = useMemo(() => configuracion?.preguntas || [], [configuracion?.preguntas]);
  const tpp = configuracion?.tiempo_por_pregunta || null; // segundos por pregunta
  const aleatorio = configuracion?.orden_aleatorio !== false;

  const order = useMemo(() => {
    const arr = preguntas.map((_, i) => i);
    if (aleatorio) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    return arr;
  }, [preguntas, aleatorio]);

  const [idx, setIdx] = useState(0);
  const [allCorrect, setAllCorrect] = useState(true);
  const [finished, setFinished] = useState(null);

  // countdown global y por pregunta
  const timeLeftGlobal = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  const timeLeftQ = useCountdown(tpp || 0, !!tpp);

  useEffect(() => {
    if (tiempoGlobal && timeLeftGlobal === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tiempoGlobal, timeLeftGlobal, finished, onResult]);

  useEffect(() => {
    if (!tpp) return;
    if (timeLeftQ === 0) {
      // Se toma como incorrecta y avanza
      setAllCorrect(false);
      next();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeftQ]);

  const current = preguntas[order[idx]];

  const answer = (optIndex) => {
    if (finished != null) return;
    const ok = Number(optIndex) === Number(current?.respuesta_correcta);
    if (!ok) setAllCorrect(false);
    next();
  };

  function next() {
    if (idx + 1 < preguntas.length) {
      setIdx((v) => v + 1);
    } else {
      // Fin
      setFinished(allCorrect);
      onResult(!!allCorrect);
    }
  }

  const restart = () => {
    setIdx(0);
    setAllCorrect(true);
    setFinished(null);
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8 }}>
        <span>Pregunta {Math.min(idx + 1, preguntas.length)}/{preguntas.length}</span>
        {tpp ? <span>⏱️ Pregunta: {timeLeftQ}s</span> : null}
        {tiempoGlobal ? <span>⏱️ Juego: {timeLeftGlobal}s</span> : null}
      </div>

      {current ? (
        <div>
          <div style={{ marginBottom: 8, fontWeight: 600 }}>{current.pregunta}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {current.opciones?.map((op, i) => (
              <button
                key={i}
                onClick={() => answer(i)}
                disabled={finished != null}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  background: "white",
                  cursor: "pointer",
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

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart} className="primary" style={{ padding: "8px 12px", borderRadius: 8, border: "none", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/** ========== AHORCADO ========== */
function Ahorcado({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  const items = configuracion?.palabras_con_pistas || [];
  const intentosMax = configuracion?.intentos_maximos ?? 6;

  const [index, setIndex] = useState(() => (items.length ? Math.floor(Math.random() * items.length) : 0));
  const current = items[index] || { palabra: "", pista: "" };

  const [guessed, setGuessed] = useState(new Set());
  const [fails, setFails] = useState(0);
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tiempoGlobal, timeLeft, finished, onResult]);

  const letters = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");

  const secret = normalize(current.palabra || "").replace(/[^a-zñ]/g, "");
  const display = (current.palabra || "").split("").map(ch => {
    const nc = normalize(ch);
    return /[a-zñ]/.test(nc) ? (guessed.has(nc) ? ch : "_") : ch;
  });
  const won = secret.length > 0 && secret.split("").every(c => guessed.has(c) || !/[a-zñ]/.test(c));
  const lost = fails >= intentosMax;

  useEffect(() => {
    if (won && finished == null) {
      setFinished(true);
      onResult(true);
    } else if (lost && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [won, lost, finished, onResult]);

  const pick = (l) => {
    if (finished != null) return;
    const n = normalize(l);
    if (guessed.has(n)) return;
    setGuessed(prev => new Set(prev).add(n));
    if (!secret.includes(n)) setFails(f => f + 1);
  };

  const restart = () => {
    setGuessed(new Set());
    setFails(0);
    setFinished(null);
  };

  const changeWord = () => {
    const next = items.length ? Math.floor(Math.random() * items.length) : 0;
    setIndex(next);
    setGuessed(new Set());
    setFails(0);
    setFinished(null);
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8 }}>
        <span>Errores: {fails}/{intentosMax}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      {current.pista ? <div style={{ fontStyle: "italic", color: "#6b7280", marginBottom: 8 }}>Pista: {current.pista}</div> : null}

      <div style={{
        letterSpacing: 4,
        fontSize: 28,
        fontWeight: 700,
        marginBottom: 12,
        wordBreak: "break-word"

      }}>
        {display.join(" ")}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {letters.map(l => (
          <button
            key={l}
            onClick={() => pick(l)}
            disabled={finished != null || guessed.has(normalize(l))}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid #e5e7eb",
              background: guessed.has(normalize(l)) ? "#f3f4f6" : "white",
              cursor: "pointer",
              minWidth: 36,
              color: "#1b1a1aff",
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart} className="primary" style={{ padding: "8px 12px", borderRadius: 8, border: "none", color: "white", cursor: "pointer" }}
        >
          Reiniciar
        </button>
        <button
          type="button"
          onClick={changeWord}
          style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#0ea5e9", color: "white", cursor: "pointer" }}
        >
          Cambiar palabra
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/** ========== ROMPECABEZAS (tiles con swap) ========== */
function Rompecabezas({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  const url = configuracion?.imagen_url || "";
  const piezas = configuracion?.piezas || 16; // 9/16/25/36
  const n = Math.sqrt(piezas) | 0;
  const valid = n * n === piezas ? n : 4;

  const [tiles, setTiles] = useState(() => {
    const arr = Array.from({ length: valid * valid }, (_, i) => i); // orden correcto
    // mezclar
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  });
  const [select, setSelect] = useState(null);
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tiempoGlobal, timeLeft, finished, onResult]);

  const solved = tiles.every((v, i) => v === i);
  useEffect(() => {
    if (solved && finished == null) {
      setFinished(true);
      onResult(true);
    }
  }, [solved, finished, onResult]);

  const click = (i) => {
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

  const size = 360; // px
  const cell = Math.floor(size / valid);

  const restart = () => {
    const arr = Array.from({ length: valid * valid }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setTiles(arr);
    setSelect(null);
    setFinished(null);
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
        <ImageIcon size={16} />
        <span>{valid}×{valid}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div
        style={{
          width: size,
          height: size,
          borderRadius: 12,
          border: "1px solid #e5e7eb",
          overflow: "hidden",
          display: "grid",
          gridTemplateColumns: `repeat(${valid}, 1fr)`,
          userSelect: "none"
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
                width: cell,
                height: cell,
                border: "1px solid #e5e7eb",
                padding: 0,
                backgroundImage: url ? `url(${url})` : "linear-gradient(135deg,#e5e7eb,#f3f4f6)",
                backgroundSize: `${valid * 100}% ${valid * 100}%`,
                transition: "transform .12s ease, box-shadow .2s ease",
                transform: selected ? "scale(.96)" : "none",
                boxShadow: selected ? "0 0 0 3px rgba(14,165,233,.35) inset" : "none",
                backgroundPosition: `${(col / (valid - 1)) * 100}% ${(row / (valid - 1)) * 100}%`,
                outline: selected ? "3px solid #0ea5e9" : "none",
                cursor: "pointer",
              }}
              title={`Pieza ${piece + 1}`}
            />
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart} className="primary" style={{ padding: "8px 12px", borderRadius: 8, border: "none", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}

/** ========== CRUCIGRAMA LITE (sin tablero, por pistas) ========== */
function CrucigramaLite({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  const palabras = configuracion?.palabras || []; // [{ palabra, pista, ... }]
  const [answers, setAnswers] = useState(() => palabras.map(() => ""));
  const [finished, setFinished] = useState(null);

  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tiempoGlobal, timeLeft, finished, onResult]);

  const allCorrect =
    palabras.length > 0 &&
    palabras.every((p, i) => normalize(answers[i]) === normalize(p.palabra));

  const submit = (e) => {
    e.preventDefault();
    const ok = allCorrect;
    setFinished(ok);
    onResult(!!ok);
  };

  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {palabras.map((p, i) => (
          <div key={p.id ?? i} style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12, background: "#f8fafc" }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Pista #{i + 1}</div>
            <div style={{ color: "#6b7280", marginBottom: 8 }}>{p.pista || "(sin pista)"}</div>
            <input
              type="text"
              value={answers[i]}
              onChange={(e) => setAnswers(prev => prev.map((v, idx) => (idx === i ? e.target.value : v)))}
              placeholder="Respuesta…"
              style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #e5e7eb" }}
            />
          </div>
        ))}

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={answers.some(a => !a.trim())}
            style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: answers.every(a => a.trim()) ? "#2563eb" : "#93c5fd", color: "white", cursor: answers.every(a => a.trim()) ? "pointer" : "not-allowed" }}
          >
            Comprobar
          </button>
          <button
            type="button"
            onClick={() => { setFinished(false); onResult(false); }}
            className="danger" style={{ padding: "10px 16px", borderRadius: 8, cursor: "pointer" }}
          >
            Rendirse
          </button>
        </div>
      </form>

      <Info ok={finished} />
    </>
  );
}


/** ========== SOPA DE LETRAS (PREGUNTAS → RESPUESTAS EN TABLERO) ========== */
function SopaLetrasGrid({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  // Normalizadores
  const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZÑ";
  const normClean = (s = "") =>
    String(s)
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-ZÑ]/g, "");

  // 1) Soporte de estructuras:
  // - Nuevo: configuracion.items: [{pregunta, respuesta}]
  // - Intermedio: configuracion.preguntas + configuracion.palabras (mismo largo)
  // - Legacy: solo configuracion.palabras (pregunta genérica)
  const rawItems = useMemo(() => {
    const items = [];
    if (Array.isArray(configuracion?.items) && configuracion.items.length) {
      configuracion.items.forEach((it) => {
        items.push({
          pregunta: String(it.pregunta || "").trim(),
          respuesta: normClean(it.respuesta || ""),
          originalRespuesta: String(it.respuesta || "").trim(),
        });
      });
    } else if (
      Array.isArray(configuracion?.preguntas) &&
      Array.isArray(configuracion?.palabras) &&
      configuracion.palabras.length
    ) {
      const n = configuracion.palabras.length;
      for (let i = 0; i < n; i++) {
        const q = String(configuracion.preguntas[i] ?? "").trim();
        const ans = String(configuracion.palabras[i] ?? "").trim();
        items.push({
          pregunta: q || `Encuentra: ${ans}`,
          respuesta: normClean(ans),
          originalRespuesta: ans,
        });
      }
    } else {
      // Legacy
      const arr = (configuracion?.palabras || []).map(String).filter(Boolean);
      arr.forEach((ans) =>
        items.push({
          pregunta: `Encuentra: ${ans}`,
          respuesta: normClean(ans),
          originalRespuesta: ans,
        })
      );
    }
    return items.filter((it) => it.respuesta.length > 0);
  }, [configuracion]);

  // 2) Parámetros de tablero
  const rows = Math.max(5, Number(configuracion?.tamaño_tablero?.filas || 15));
  const cols = Math.max(5, Number(configuracion?.tamaño_tablero?.columnas || 15));

  const allowed = useMemo(() => {
    const dirs = configuracion?.direcciones || ["horizontal", "vertical", "diagonal"];
    return {
      H: dirs.includes("horizontal"),
      V: dirs.includes("vertical"),
      D: dirs.includes("diagonal"),
    };
  }, [configuracion?.direcciones]);

  // 3) Generación de tablero con placements exactos por palabra
  const genBoard = useCallback(() => {
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
    const placements = []; // {index, cells:[{r,c}], text}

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
      const cells = [];
      let rr = r, cc = c;
      for (let i = 0; i < text.length; i++) {
        grid[rr][cc] = text[i];
        cells.push({ r: rr, c: cc });
        rr += dr; cc += dc;
      }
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

        if (canPlace(r0, c0, dr, dc, text)) {
          doPlace(r0, c0, dr, dc, text, idx);
          placed = true;
        }
      }
    });

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid[r][c]) grid[r][c] = ABC[Math.floor(Math.random() * ABC.length)];
      }
    }

    return { grid, placements };
  }, [rows, cols, allowed, rawItems]);

  const [{ grid, placements }, setBoard] = useState(() => genBoard());

  // Estado de progreso
  const [foundFlags, setFoundFlags] = useState(() => rawItems.map(() => false));
  const [finished, setFinished] = useState(null);

  // Drag/selección
  const [dragStart, setDragStart] = useState(null);
  const [dragPath, setDragPath] = useState([]);
  const [isDragging, setIsDragging] = useState(false);

  // Tiempo global
  const timeLeft = useCountdown(tiempoGlobal || 0, !!tiempoGlobal);
  useEffect(() => {
    if (tiempoGlobal && timeLeft === 0 && finished == null) {
      setFinished(false);
      onResult(false);
    }
  }, [tiempoGlobal, timeLeft, finished, onResult]);
  // ¿todo encontrado?
  const allFound = foundFlags.every(Boolean);
  useEffect(() => {
    if (allFound && finished == null) {
      setFinished(true);
      onResult(true);
    }
  }, [allFound, finished, onResult]);

  // Celdas permanentes para resaltado
  const permanent = useMemo(() => {
    const s = new Set();
    placements.forEach((pl) => {
      if (foundFlags[pl.index]) pl.cells.forEach(({ r, c }) => s.add(`${r},${c}`));
    });
    return s;
  }, [placements, foundFlags]);

  // Helpers de dirección/paths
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
    if (sr === 0 && sc !== 0) {
      const path = []; const inc = sc;
      for (let c = c0; inc > 0 ? c <= c1 : c >= c1; c += inc) path.push({ r: r0, c });
      return path;
    }
    if (sc === 0 && sr !== 0) {
      const path = []; const inc = sr;
      for (let r = r0; inc > 0 ? r <= r1 : r >= r1; r += inc) path.push({ r, c: c0 });
      return path;
    }
    if (Math.abs(dr) === Math.abs(dc)) {
      const len = Math.abs(dr), path = [];
      for (let i = 0; i <= len; i++) path.push({ r: r0 + i * sr, c: c0 + i * sc });
      return path;
    }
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
      const backwardEqual = pl.cells.length === path.length && pl.cells.every((cell, i) => {
        const j = path.length - 1 - i;
        return cell.r === path[j].r && cell.c === path[j].c;
      });
      if ((forwardEqual && clean === pl.text) || (backwardEqual && reversed === pl.text)) {
        setFoundFlags((prev) => prev.map((v, idx) => (idx === pl.index ? true : v)));
        return true;
      }
    }
    return false;
  };

  // Mouse/touch
  const onCellDown = (r, c) => { setIsDragging(true); setDragStart({ r, c }); setDragPath([{ r, c }]); };
  const onCellEnter = (r, c) => { if (!isDragging || !dragStart) return; setDragPath(linePath(dragStart.r, dragStart.c, r, c)); };
  const finishDrag = () => { if (!isDragging) return; if (dragPath.length > 1) tryMatch(dragPath); setIsDragging(false); setDragStart(null); setDragPath([]); };

  const gridRef = useRef(null);
  const outerRef = useRef(null);
  const [containerW, setContainerW] = useState(0);
  useEffect(() => {
    if (!outerRef.current) return;
    const ro = new ResizeObserver(([entry]) => setContainerW(entry.contentRect.width));
    ro.observe(outerRef.current);
    return () => ro.disconnect();
  }, []);

  const minWidth = 280;
  const availableW = Math.max(minWidth, containerW - 2);
  const winH = typeof window !== "undefined" ? window.innerHeight : 800;
  const maxGridHeight = Math.max(240, Math.floor(winH * 0.6));
  const cellSize = Math.floor(Math.min(availableW / cols, maxGridHeight / rows));

  const onTouchStart = (e) => {
    const t = e.touches[0];
    const el = gridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const c = Math.floor((t.clientX - rect.left) / (rect.width / cols));
    const r = Math.floor((t.clientY - rect.top) / (rect.height / rows));
    if (r >= 0 && r < rows && c >= 0 && c < cols) onCellDown(r, c);
  };
  const onTouchMove = (e) => {
    if (!isDragging) return;
    const t = e.touches[0];
    const el = gridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const c = Math.floor((t.clientX - rect.left) / (rect.width / cols));
    const r = Math.floor((t.clientY - rect.top) / (rect.height / rows));
    if (r >= 0 && r < rows && c >= 0 && c < cols) onCellEnter(r, c);
  };
  const onTouchEnd = () => finishDrag();

  const restart = () => {
    setBoard(genBoard());
    setFoundFlags(rawItems.map(() => false));
    setFinished(null);
    setIsDragging(false);
    setDragStart(null);
    setDragPath([]);
  };

  // Layout: tablero a la izquierda y preguntas a la derecha
  return (
    <>
      {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
        <span>Resueltas: {foundFlags.filter(Boolean).length}/{rawItems.length}</span>
        {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Tablero */}
        <div className="col-span-12 lg:col-span-7" ref={outerRef} style={{ width: "100%" }}>
          <div style={{ overflowX: "auto", paddingBottom: 8 }}>
            <div
              ref={gridRef}
              style={{
                width: cellSize * cols,
                height: cellSize * rows,
                display: "grid",
                gridTemplateColumns: `repeat(${cols}, 1fr)`,
                userSelect: "none",
                border: "1px solid #e5e7eb",
                borderRadius: 12,
                overflow: "hidden",
                touchAction: "none",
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
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      letterSpacing: 1,
                      cursor: "pointer",
                      borderRight: "1px solid #e5e7eb",
                      borderBottom: "1px solid #e5e7eb",
                      background: selected ? "#97adc9ff" : isPermanent ? "#5ee274ff" : "white",
                      color: "#111827",
                      boxSizing: "border-box",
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

        {/* Preguntas (lista a la derecha) */}
        <div className="col-span-12 lg:col-span-5">
          <h3 style={{ fontWeight: 600, marginBottom: 8 }}>Preguntas</h3>
          <ul className="space-y-3">
            {rawItems.map((it, i) => {
              const ok = !!foundFlags[i];
              return (
                <li
                  key={i}
                  className={`p-3 rounded-xl border text-sm leading-5 ${ok ? "bg-green-50 border-green-300" : "bg-white border-gray-200"
                    }`}
                >
                  <div style={{ fontWeight: 600, marginBottom: 6, color: "#111827" }}>
                    {it.pregunta || `(sin pregunta)`}
                  </div>
                  <div
                    style={{
                      marginTop: 2,
                      fontSize: 12,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                      color: ok ? "#166534" : "#9ca3af",
                    }}
                  >
                    {ok ? it.originalRespuesta : "— — —"}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          className="danger" style={{ padding: "10px 16px", borderRadius: 8, cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart} className="primary" style={{ padding: "10px 16px", borderRadius: 8, border: "none", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}
