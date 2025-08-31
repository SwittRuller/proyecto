// src/pages/tareas/renderers/JuegoRenderer.js
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Shuffle, RotateCcw, Clock, Check, X, Image as ImageIcon } from "lucide-react";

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
  }, [seconds]);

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
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 14, color: "#6b7280" }}>{subtitle}</div>
          <h3 style={{ margin: 0 }}>{title}</h3>
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Info({ ok, children }) {
  if (ok == null) return null;
  const good = ok === true;
  return (
    <div
      style={{
        marginTop: 12,
        padding: "10px 12px",
        borderRadius: 8,
        border: `1px solid ${good ? "#86efac" : "#fecaca"}`,
        background: good ? "#f0fdf4" : "#fff1f2",
        color: good ? "#166534" : "#991b1b",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      {good ? <Check size={18} /> : <X size={18} />}
      <div style={{ fontWeight: 600 }}>{good ? "¡Completado!" : "No superado"}</div>
      {children}
    </div>
  );
}

/** ========== RENDERER PRINCIPAL ========== */
export default function JuegoRenderer({ game, onResult }) {
  const tipo = game?.tipo_juego || "memorama";
  const instrucciones = game?.instrucciones || game?.descripcion;
  const tiempoLimite = game?.tiempo_limite_segundos ?? null;
  const puntos = game?.puntuacion_maxima ?? 100;
  const title = game?.nombre || (tipo.charAt(0).toUpperCase() + tipo.slice(1).replace("_", " "));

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

  if (tipo === "memorama") {
    return (
      <Panel title={title} subtitle="Juego: Memorama" right={headerRight}>
        <Memorama configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "trivia") {
    return (
      <Panel title={title} subtitle="Juego: Trivia" right={headerRight}>
        <Trivia configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "ahorcado") {
    return (
      <Panel title={title} subtitle="Juego: Ahorcado" right={headerRight}>
        <Ahorcado configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "rompecabezas") {
    return (
      <Panel title={title} subtitle="Juego: Rompecabezas" right={headerRight}>
        <Rompecabezas configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "crucigrama") {
    return (
      <Panel title={title} subtitle="Juego: Crucigrama (v1 lite)" right={headerRight}>
        <CrucigramaLite configuracion={game?.configuracion} tiempoGlobal={tiempoLimite} instrucciones={instrucciones} onResult={onResult} />
      </Panel>
    );
  }
  if (tipo === "sopa_letras") {
  return (
    <Panel title={title} subtitle="Juego: Sopa de Letras" right={headerRight}>
      <SopaLetrasGrid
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
          style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#22c55e", color: "white", cursor: "pointer" }}
        >
          Marcar Correcto
        </button>
        <button
          onClick={() => onResult(false)}
          style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
          gap: 10,
        }}
      >
        {deck.map((c, idx) => {
          const isFlipped = flipped.includes(idx) || matched.has(c.pairId);
          return (
            <button
              key={c.id}
              onClick={() => clickCard(idx)}
              disabled={finished != null}
              style={{
                height: 90,
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: isFlipped ? "#f0f9ff" : "#f8fafc",
                cursor: finished != null ? "not-allowed" : "pointer",
                padding: 8,
                textAlign: "center",
                boxShadow: isFlipped ? "inset 0 0 0 2px #0ea5e940" : "none",
              }}
            >
              {isFlipped ? c.text : "🃏"}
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
          onClick={restart}
          style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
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
  const preguntas = configuracion?.preguntas || [];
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
          onClick={restart}
          style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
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
              minWidth: 36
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
          onClick={restart}
          style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer" }}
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
          onClick={restart}
          style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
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
            style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
          >
            Rendirse
          </button>
        </div>
      </form>

      <Info ok={finished} />
    </>
  );
}


/** ========== SOPA DE LETRAS (TABLERO REAL) ========== */
function SopaLetrasGrid({ configuracion, tiempoGlobal, instrucciones, onResult }) {
  // Config
  const rawWords = (configuracion?.palabras || []).map(String).filter(Boolean);
  const rows = Math.max(5, Number(configuracion?.tamaño_tablero?.filas || 15));
  const cols = Math.max(5, Number(configuracion?.tamaño_tablero?.columnas || 15));
  const showList = configuracion?.mostrar_lista_palabras !== false;

  // Direcciones permitidas
  const allowHorizontal = (configuracion?.direcciones || ["horizontal", "vertical", "diagonal"]).includes("horizontal");
  const allowVertical   = (configuracion?.direcciones || ["horizontal", "vertical", "diagonal"]).includes("vertical");
  const allowDiagonal   = (configuracion?.direcciones || ["horizontal", "vertical", "diagonal"]).includes("diagonal");

  // Helpers
  const ABC = "A B C D E F G H I J K L M N Ñ O P Q R S T U V W X Y Z".replace(/\s/g, "");
  const norm = (s="") =>
    String(s).toUpperCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-ZÑ]/g, "");

  const words = useMemo(() => rawWords.map(w => ({
    original: w,
    clean: norm(w)
  })).filter(w => w.clean.length > 0), [rawWords]);

  // =============== GENERACIÓN DEL TABLERO ===============
  const genBoard = useCallback(() => {
    // grid con "" inicialmente
    const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
    // Para almacenar posiciones de cada palabra {index, cells: [{r,c}], text}
    const placements = [];

    const dirs = [];
    if (allowHorizontal) { dirs.push([0, 1]); dirs.push([0, -1]); }   // → ←
    if (allowVertical)   { dirs.push([1, 0]); dirs.push([-1, 0]); }   // ↓ ↑
    if (allowDiagonal)   {
      dirs.push([1, 1]); dirs.push([-1, -1]); // ↘ ↖
      dirs.push([1, -1]); dirs.push([-1, 1]); // ↙ ↗
    }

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

    function doPlace(r, c, dr, dc, text, wordIndex) {
      const path = [];
      let rr = r, cc = c;
      for (let i = 0; i < text.length; i++) {
        grid[rr][cc] = text[i];
        path.push({ r: rr, c: cc });
        rr += dr; cc += dc;
      }
      placements.push({ index: wordIndex, cells: path, text });
    }

    // Intenta colocar cada palabra (forward o reversed) en una dirección válida aleatoria
    words.forEach((w, idx) => {
      const variants = [w.clean, w.clean.split("").reverse().join("")];
      let placed = false;

      // varios intentos para ser robustos
      for (let attempt = 0; attempt < 500 && !placed; attempt++) {
        const text = variants[Math.floor(Math.random() * variants.length)];
        const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)] || [0, 1];

        // Generar un start que quepa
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

    // Completar vacíos con letras aleatorias
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid[r][c]) {
          grid[r][c] = ABC[Math.floor(Math.random() * ABC.length)];
        }
      }
    }

    return { grid, placements };
  }, [rows, cols, allowHorizontal, allowVertical, allowDiagonal, words,ABC]);

  const [{ grid, placements }, setBoard] = useState(() => genBoard());

  // =============== ESTADO DE JUEGO ===============
  const [foundFlags, setFoundFlags] = useState(() => words.map(() => false));
  const [finished, setFinished] = useState(null);

  // Selección con drag
  const [dragStart, setDragStart] = useState(null);        // {r,c}
  const [dragPath, setDragPath] = useState([]);            // [{r,c}...]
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

  // Celdas “permanentemente” seleccionadas (palabras ya encontradas)
  const permanent = useMemo(() => {
    // retorna un Set de "r,c" encontrados
    const s = new Set();
    placements.forEach((pl) => {
      if (foundFlags[pl.index]) {
        pl.cells.forEach(({ r, c }) => s.add(`${r},${c}`));
      }
    });
    return s;
  }, [placements, foundFlags]);

  // =============== LÓGICA DE SELECCIÓN ===============
  const allowedDirection = (dr, dc) => {
    // norma step a -1,0,1
    const sdr = Math.sign(dr);
    const sdc = Math.sign(dc);
    if (sdr === 0 && sdc === 0) return false;

    if (sdr === 0 && sdc !== 0) return allowHorizontal;             // horizontal
    if (sdr !== 0 && sdc === 0) return allowVertical;               // vertical
    if (Math.abs(dr) === Math.abs(dc)) return allowDiagonal;        // diagonal 45°
    return false;
  };

  const linePath = (r0, c0, r1, c1) => {
    const dr = r1 - r0;
    const dc = c1 - c0;
    if (!allowedDirection(dr, dc)) return [];

    const stepR = Math.sign(dr);
    const stepC = Math.sign(dc);
    // horizontal
    if (stepR === 0 && stepC !== 0) {
      const path = [];
      const inc = stepC;
      for (let c = c0; inc > 0 ? c <= c1 : c >= c1; c += inc) {
        path.push({ r: r0, c });
      }
      return path;
    }
    // vertical
    if (stepC === 0 && stepR !== 0) {
      const path = [];
      const inc = stepR;
      for (let r = r0; inc > 0 ? r <= r1 : r >= r1; r += inc) {
        path.push({ r, c: c0 });
      }
      return path;
    }
    // diagonal (45°)
    if (Math.abs(dr) === Math.abs(dc)) {
      const len = Math.abs(dr);
      const path = [];
      for (let i = 0; i <= len; i++) {
        path.push({ r: r0 + i * stepR, c: c0 + i * stepC });
      }
      return path;
    }
    return [];
  };

  const pathToText = (path) => path.map(({ r, c }) => grid[r][c]).join("");

  const tryMatch = (path) => {
    if (path.length === 0) return false;
    const text = pathToText(path);
    const textClean = norm(text);
    const reversed = textClean.split("").reverse().join("");

    // Busca coincidencia con placements exactos (path igual que el de la palabra)
    // Esto permite que palabras que comparten letras no colisionen.
    for (const pl of placements) {
      if (foundFlags[pl.index]) continue;
      const plText = pl.text; // ya está en CLEAN (mayúsculas sin tildes)
      const forwardEqual =
        pl.cells.length === path.length &&
        pl.cells.every((cell, i) => cell.r === path[i].r && cell.c === path[i].c);
      const backwardEqual =
        pl.cells.length === path.length &&
        pl.cells.every((cell, i) => {
          const j = path.length - 1 - i;
          return cell.r === path[j].r && cell.c === path[j].c;
        });

      if ((forwardEqual && textClean === plText) || (backwardEqual && reversed === plText)) {
        // marcar encontrada
        setFoundFlags((prev) => prev.map((v, idx) => (idx === pl.index ? true : v)));
        return true;
      }
    }
    return false;
  };

  // =============== HANDLERS DE MOUSE/TOUCH ===============
  const onCellDown = (r, c) => {
    setIsDragging(true);
    setDragStart({ r, c });
    setDragPath([{ r, c }]);
  };

  const onCellEnter = (r, c) => {
    if (!isDragging || !dragStart) return;
    const path = linePath(dragStart.r, dragStart.c, r, c);
    setDragPath(path);
  };

  const finishDrag = () => {
    if (!isDragging) return;
    if (dragPath.length > 1) {
      tryMatch(dragPath);
    }
    setIsDragging(false);
    setDragStart(null);
    setDragPath([]);
  };

  // Touch (mismo comportamiento)
  const gridRef = useRef(null);
  const cellFromTouch = (touch) => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    const cellWidth = rect.width / cols;
    const cellHeight = rect.height / rows;
    const c = Math.floor(x / cellWidth);
    const r = Math.floor(y / cellHeight);
    if (r < 0 || r >= rows || c < 0 || c >= cols) return null;
    return { r, c };
  };

  const onTouchStart = (e) => {
    const t = e.touches[0];
    const cell = cellFromTouch(t);
    if (cell) onCellDown(cell.r, cell.c);
  };

  const onTouchMove = (e) => {
    if (!isDragging) return;
    const t = e.touches[0];
    const cell = cellFromTouch(t);
    if (cell) onCellEnter(cell.r, cell.c);
  };

  const onTouchEnd = () => finishDrag();

  // =============== ACCIONES ===============
  const restart = () => {
    const next = genBoard();
    setBoard(next);
    setFoundFlags(words.map(() => false));
    setFinished(null);
    setIsDragging(false);
    setDragStart(null);
    setDragPath([]);
  };

  // =============== RENDER ===============
 const outerRef = useRef(null);
 const [containerW, setContainerW] = useState(0);

 useEffect(() => {
   if (!outerRef.current) return;
   const ro = new ResizeObserver(([entry]) => {
     setContainerW(entry.contentRect.width);
   });
   ro.observe(outerRef.current);
   return () => ro.disconnect();
 }, []);

 // Espacio disponible (con padding de seguridad)
const minWidth = 280; // ancho mínimo de seguridad
const availableW = Math.max(minWidth, containerW - 2); // mínimo razonable
 // Si quieres limitar la altura en pantallas pequeñas:
 const winH = typeof window !== "undefined" ? window.innerHeight : 800;
const maxGridHeight = Math.max(240, Math.floor(winH * 0.6));
 // Tamaño de celda para que quepa en ancho y (opcional) alto:
 const cellSize = Math.floor(
   Math.min(availableW / cols, maxGridHeight / rows)
 );

  return (
  <>
    {instrucciones && <p style={{ color: "#374151" }}>{instrucciones}</p>}

    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
      <span>Palabras: {foundFlags.filter(Boolean).length}/{words.length}</span>
      {tiempoGlobal ? <span>⏱️ {timeLeft}s</span> : null}
    </div>

    {/* ⬇️ wrapper responsivo que mide ancho disponible */}
    <div ref={outerRef} style={{ width: "100%" }}>
      {/* ⬇️ fallback: si igual no cabe, permite scroll horizontal */}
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
            touchAction: "none"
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
            const selected = dragPath.some(p => p.r === r && p.c === c);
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
                  background: selected ? "#dbeafe" : isPermanent ? "#dcfce7" : "white",
                  color: "#111827",
                  boxSizing: "border-box"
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

    {showList && (
      <div style={{ marginTop: 12 }}>
        <div style={{ fontWeight: 600, marginBottom: 8, color: "#374151" }}>Lista de palabras</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {words.map((w, i) => (
            <span
              key={i}
              style={{
                padding: "6px 10px",
                borderRadius: 9999,
                border: "1px solid #e5e7eb",
                background: foundFlags[i] ? "#f0fdf4" : "white",
                color: foundFlags[i] ? "#166534" : "#374151",
                textDecoration: foundFlags[i] ? "line-through" : "none",
                fontSize: 12,
                letterSpacing: 0.5
              }}
              title={w.original}
            >
              {w.original}
            </span>
          ))}
        </div>
      </div>
    )}

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={() => { setFinished(false); onResult(false); }}
          style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
        >
          Rendirse
        </button>
        <button
          type="button"
          onClick={restart}
          style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
        >
          Reiniciar
        </button>
      </div>

      <Info ok={finished} />
    </>
  );
}
