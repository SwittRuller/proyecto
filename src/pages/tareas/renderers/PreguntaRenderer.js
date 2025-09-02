// src/pages/tareas/renderers/PreguntaRenderer.js
import React, { useMemo, useState, useEffect, useRef } from "react";
import { Check, X, ArrowUp, ArrowDown, Shuffle, RotateCcw, Lightbulb, Clock3, SkipForward } from "lucide-react";

function normalize(s = "") {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function calcularPuntaje(intentosEfectivos, pistas, puntosBase) {
  const factorIntento = intentosEfectivos <= 1 ? 1 : intentosEfectivos === 2 ? 0.7 : 0.5;
  const penalizacionPistas = pistas * 0.2;
  const factor = clamp(factorIntento - penalizacionPistas, 0, 1);
  return Math.round((puntosBase * factor) * 100) / 100;
}
function toAbsoluteMediaUrl(url) {
  const u = String(url || "");
  if (/^(?:https?:|data:|blob:)/i.test(u)) return u;

  let base = "";
  // .env en CRA / Webpack
  if (typeof process !== "undefined" && process.env) {
    base = process.env.REACT_APP_API_URL || process.env.VITE_API_URL || "";
  }
  // Fallbacks runtime (puedes setearlo en index.html)
  if (!base && typeof window !== "undefined") {
    base = window.__API_URL__ || window.__BASE_API_URL__ || "";
  }
  // Si es un recurso de /uploads y aún no hay base, usa 3001 en local
  if (!base && /^(\/)?uploads\//i.test(u) || u.startsWith("/uploads/")) {
    base = "http://localhost:3001";
  }

  if (u.startsWith("/")) {
    return (base ? base.replace(/\/+$/, "") : "") + u;
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (base || origin).replace(/\/+$/, "") + "/" + u.replace(/^\/+/, "");
}
function getQuestionMedia(q) {
  return q?.media || q?.opciones?.media || null; // {type:'image'|'audio', url, alt?, caption?}
}
function useTemporizador(segundos, activo, onTimeout) {
  const [restante, setRestante] = useState(segundos || 0);
  const ref = useRef(null);
  useEffect(() => { setRestante(segundos || 0); }, [segundos]);
  useEffect(() => {
    if (!activo || !segundos || segundos <= 0) return;
    ref.current = setInterval(() => {
      setRestante((r) => {
        if (r <= 1) {
          clearInterval(ref.current);
          onTimeout?.();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [activo, segundos, onTimeout]);
  return restante;
}

function CabeceraControles({
  intentos,
  pistasUsadas,
  tiempoRestante,
  tiempoTotal,
  onPista,
  onReintentar,
  onBarajar,
  permiteBarajar,
  onSaltar,
}) {
  const progresoTiempo = tiempoTotal > 0 ? (tiempoRestante / tiempoTotal) * 100 : 0;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
      <span style={chip()}>Intentos: <b>{intentos}</b></span>
      <span style={chip()}>Pistas: <b>{pistasUsadas}</b></span>

      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#f4f4f5", padding: "6px 10px", borderRadius: 10, fontSize: 13 }}>
        <Clock3 size={16} />
        <b>{tiempoRestante}s</b>
        {tiempoTotal > 0 && (
          <span style={{ width: 80, height: 6, background: "#e6e6e6", borderRadius: 6, overflow: "hidden" }}>
            <span style={{ width: `${progresoTiempo}%`, height: "100%", background: "#4f46e5", display: "block" }} />
          </span>
        )}
      </span>

      <button onClick={onPista} style={btn("white")} title="Mostrar pista"><Lightbulb size={16} /> Pista</button>
      <button onClick={onReintentar} style={btn()} title="Limpiar respuesta para reintentar"><RotateCcw size={16} /> Reintentar</button>
      {permiteBarajar && (
        <button onClick={onBarajar} style={btn()} title="Barajar opciones"><Shuffle size={16} /> Barajar</button>
      )}
      {onSaltar && (
        <button onClick={onSaltar} style={btn("#0ea5e9", "white")} title="Saltar pregunta"><SkipForward size={16} /> Saltar</button>
      )}
    </div>
  );
}
function chip() { return { background: "#f4f4f5", padding: "6px 10px", borderRadius: 10, fontSize: 13 }; }
function btn(bg = "#f4f4f5", color = "#111827") {
  return { display: "inline-flex", alignItems: "center", gap: 6, background: bg, color, padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", cursor: "pointer", fontSize: 13 };
}

function RenderMedia({ media, toAbsoluteUrlA }) {
  if (!media?.type || !media?.url) return null;
  const abs = toAbsoluteUrlA ? toAbsoluteUrlA(media.url) : toAbsoluteMediaUrl(media.url);
  console.log("[RenderMedia] URL resuelta:", { raw: media.url, abs });
  if (!abs) return null;
  if (media.type === "image") {
    return (
      <figure style={{ margin: "6px 0 12px 0" }}>
        <img src={abs} alt={media.alt || "Imagen"} style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid #e5e7eb" }} />
        {media.caption ? <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{media.caption}</figcaption> : null}
      </figure>
    );
  }
  if (media.type === "audio") {
    return (
      <figure style={{ margin: "6px 0 12px 0" }}>
        <audio controls src={abs} style={{ width: "100%" }} />
        {media.caption ? <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>{media.caption}</figcaption> : null}
      </figure>
    );
  }
  return null;
}

export default function PreguntaRenderer({ question, onResult, onSkip, toAbsoluteUrlA }) {
  const tipo = question?.tipo_pregunta || "respuesta_corta";
  const titulo = question?.pregunta || question?.nombre || "Pregunta";
  const puntos = Number(question?.puntos ?? 1) || 1;
  const explicacion = question?.explicacion || "";
  const tiempoTotal = Number(question?.tiempo_limite_segundos ?? 0) || 0;
  const media = getQuestionMedia(question);

  const [intentos, setIntentos] = useState(0);
  const [pistas, setPistas] = useState(0);
  const [mostrarPista, setMostrarPista] = useState(false);
  const [finalizado, setFinalizado] = useState(false);
  const [resetKey, setResetKey] = useState("init");
  const [shuffleKey, setShuffleKey] = useState(0); // para barajar selección múltiple

  // reset por cambio de pregunta
  useEffect(() => {
    setIntentos(0);
    setPistas(0);
    setMostrarPista(false);
    setFinalizado(false);
    setResetKey("init");
    setShuffleKey((k) => k + 1);
  }, [question?.id]);

  const tiempoRestante = useTemporizador(tiempoTotal, !finalizado, () => {
    if (!finalizado) {
      setFinalizado(true);
      const tiempo_usado = tiempoTotal ? tiempoTotal - (tiempoRestante ?? 0) : null;
      const meta = {
        explicacion,
        scoring: {
          correcto: false,
          intentos: intentos + 1,
          pistas_usadas: pistas,
          tiempo_usado,
          puntos_base: puntos,
          puntos_obtenidos: 0,
          por_tiempo: true,
        },
      };
      onResult?.({ correct: false, answer: null, meta });
    }
  });

  function pedirPista() {
    setPistas((p) => p + 1);
    setMostrarPista(true);
  }
  function reintentar() {
    if (finalizado) return;
    setIntentos((i) => i + 1);
    setMostrarPista(false);
    setResetKey(String(Date.now())); // fuerza limpiar hijos
  }
  function barajar() {
    setShuffleKey((k) => k + 1);
  }
  function handleChildResult(payload) {
    if (finalizado) return;
    setFinalizado(true);
    const correcto = !!payload?.correct;
    const tiempo_usado = tiempoTotal ? tiempoTotal - (tiempoRestante ?? 0) : null;
    const puntos_obtenidos = correcto ? calcularPuntaje(intentos + 1, pistas, puntos) : 0;

    const metaExtendida = {
      ...(payload?.meta || {}),
      explicacion,
      scoring: {
        correcto,
        intentos: intentos + 1,
        pistas_usadas: pistas,
        tiempo_usado,
        puntos_base: puntos,
        puntos_obtenidos,
        por_tiempo: false,
      },
    };
    onResult?.({ ...payload, meta: metaExtendida });
  }

  const permiteBarajar = tipo === "seleccion_multiple";

  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>{titulo}</h3>
        <div style={{ fontSize: 12, color: "#6b7280" }}>{puntos} pt</div>
      </div>

      <CabeceraControles
        intentos={intentos}
        pistasUsadas={pistas}
        tiempoRestante={tiempoRestante ?? 0}
        tiempoTotal={tiempoTotal}
        onPista={pedirPista}
        onReintentar={reintentar}
        onBarajar={permiteBarajar ? barajar : undefined}
        permiteBarajar={permiteBarajar}
        onSaltar={onSkip}
      />

      {media ? <RenderMedia media={media} toAbsoluteUrlA={toAbsoluteUrlA} /> : null}

      {tipo === "respuesta_corta" && (
        <RespuestaCorta
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
        />
      )}
      {tipo === "seleccion_multiple" && (
        <SeleccionMultiple
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
          shuffleKey={shuffleKey}
        />
      )}
      {tipo === "verdadero_falso" && (
        <VerdaderoFalso
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
        />
      )}
      {tipo === "completar" && (
        <Completar
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
        />
      )}
      {tipo === "ordenamiento" && (
        <Ordenamiento
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
        />
      )}
      {tipo === "emparejamiento" && (
        <Emparejamiento
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          onSkip={onSkip}
          titulo={titulo}
          puntos={puntos}
          explicacion={explicacion}
        />
      )}
      {!["respuesta_corta","seleccion_multiple","verdadero_falso","completar","ordenamiento","emparejamiento"].includes(tipo) && (
        <>
          <p style={{ color: "#6b7280" }}>
            Tipo no soportado: <code>{tipo}</code>
          </p>
          <button
            onClick={() => onResult?.({ correct: false, answer: null, meta: { explicacion } })}
            style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
          >
            Continuar
          </button>
        </>
      )}

      {mostrarPista && explicacion ? (
        <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 8, border: "1px solid #fde68a", background: "#fffbeb", color: "#92400e" }}>
          <b>Pista: </b>{explicacion}
        </div>
      ) : null}
    </div>
  );
}

/* =============================
   RESPUESTA CORTA
============================= */
function RespuestaCorta({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState(null); // "ok" | "bad" | null
  const [showExplanation, setShowExplanation] = useState(false);
  const correct = question?.respuesta_correcta?.respuesta ?? "";

  useEffect(() => {
    setValue("");
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = normalize(value) === normalize(correct);
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: value, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Escribe tu respuesta…"
          style={{ width: "100%", padding: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
        />
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!value.trim()}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: value.trim() ? "#2563eb" : "#93c5fd",
              color: "white",
              cursor: value.trim() ? "pointer" : "not-allowed",
            }}
          >
            Comprobar
          </button>

          {feedback === "bad" && (
            <button
              type="button"
              onClick={handleSkip}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "white",
                cursor: "pointer",
              }}
            >
              Saltar pregunta
            </button>
          )}
        </div>
      </form>
      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   SELECCIÓN MÚLTIPLE
============================= */
function SeleccionMultiple({ question, onResult, onSkip, titulo, puntos, explicacion, shuffleKey }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const opcionesBase = question?.opciones?.opciones || [];
  const correctIds = question?.respuesta_correcta?.correctas || [];
  const isSingle = correctIds.length === 1;

  const [opciones, setOpciones] = useState(opcionesBase);
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    setSelected([]);
    setFeedback(null);
    setShowExplanation(false);
    setOpciones(opcionesBase);
  }, [question?.id]); // reset al cambiar de pregunta

  useEffect(() => {
    // barajar opcional vía cabecera
    const arr = [...opcionesBase];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setOpciones(arr);
  }, [shuffleKey]); // cada cambio -> reshuffle

  const toggle = (id) => {
    if (isSingle) setSelected([id]);
    else setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const a = [...selected].sort((x, y) => String(x).localeCompare(String(y)));
    const b = [...correctIds].sort((x, y) => String(x).localeCompare(String(y)));
    const ok = JSON.stringify(a) === JSON.stringify(b);
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: selected, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {opciones.map((op) => (
            <label
              key={op.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 10,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                cursor: "pointer",
                background: selected.includes(op.id) ? "#eef2ff" : "white",
              }}
            >
              <input
                type={isSingle ? "radio" : "checkbox"}
                name="sm"
                checked={selected.includes(op.id)}
                onChange={() => toggle(op.id)}
              />
              <span>{op.texto}</span>
            </label>
          ))}
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={selected.length === 0}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: selected.length ? "#2563eb" : "#93c5fd",
              color: "white",
              cursor: selected.length ? "pointer" : "not-allowed",
            }}
          >
            Comprobar
          </button>

          {feedback === "bad" && (
            <button
              type="button"
              onClick={handleSkip}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "white",
                cursor: "pointer",
              }}
            >
              Saltar pregunta
            </button>
          )}
        </div>
      </form>

      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   VERDADERO / FALSO
============================= */
function VerdaderoFalso({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const correct = question?.respuesta_correcta?.respuesta;
  const [value, setValue] = useState(null);

  useEffect(() => {
    setValue(null);
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = value && normalize(value) === normalize(correct);
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: value, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", gap: 16 }}>
          {[
            { texto: "Verdadero", valor: "verdadero" },
            { texto: "Falso", valor: "falso" },
          ].map((o) => (
            <label
              key={o.valor}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 10,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              <input type="radio" name="vf" checked={value === o.valor} onChange={() => setValue(o.valor)} />
              <span>{o.texto}</span>
            </label>
          ))}
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!value}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: value ? "#2563eb" : "#93c5fd",
              color: "white",
              cursor: value ? "pointer" : "not-allowed",
            }}
          >
            Comprobar
          </button>

          {feedback === "bad" && (
            <button
              type="button"
              onClick={handleSkip}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "white",
                cursor: "pointer",
              }}
            >
              Saltar pregunta
            </button>
          )}
        </div>
      </form>

      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   COMPLETAR ESPACIOS
============================= */
function Completar({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const texto = question?.opciones?.texto_con_espacios || "";
  const correct = question?.respuesta_correcta?.respuestas || [];

  const blocks = useMemo(() => texto.split("_____"), [texto]);
  const blanksCount = Math.max(correct.length, blocks.length - 1, question?.opciones?.numero_espacios || 0);

  const [answers, setAnswers] = useState(Array.from({ length: blanksCount }, () => ""));

  useEffect(() => {
    setAnswers(Array.from({ length: blanksCount }, () => ""));
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id, blanksCount]);

  const handleChange = (i, v) => {
    setAnswers((prev) => prev.map((x, idx) => (idx === i ? v : x)));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const ok = answers.length === blanksCount && answers.every((ans, i) => normalize(ans) === normalize(correct[i] ?? ""));
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: answers, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  const allFilled = answers.every((a) => a.trim());

  return (
    <>
      <div style={{ marginBottom: 12, color: "#374151" }}>
        {blocks.map((chunk, i) => (
          <React.Fragment key={i}>
            <span>{chunk}</span>
            {i < blanksCount && (
              <input
                type="text"
                value={answers[i] || ""}
                onChange={(e) => handleChange(i, e.target.value)}
                style={{ minWidth: 120, padding: "4px 8px", margin: "0 6px", borderRadius: 6, border: "1px solid #e5e7eb" }}
                placeholder={`#${i + 1}`}
              />
            )}
          </React.Fragment>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!allFilled}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: allFilled ? "#2563eb" : "#93c5fd",
              color: "white",
              cursor: allFilled ? "pointer" : "not-allowed",
            }}
          >
            Comprobar
          </button>

          {feedback === "bad" && (
            <button
              type="button"
              onClick={handleSkip}
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "white",
                cursor: "pointer",
              }}
            >
              Saltar pregunta
            </button>
          )}
        </div>
      </form>

      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   ORDENAMIENTO
============================= */
function Ordenamiento({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const opciones = (question?.opciones?.opciones || []).map((o) => ({ id: o.id, texto: o.texto }));
  const correctOrder = question?.respuesta_correcta?.orden_correcto || [];

  const [items, setItems] = useState(opciones);

  useEffect(() => {
    setItems(opciones);
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]);

  const move = (idx, dir) => {
    const ni = idx + dir;
    if (ni < 0 || ni >= items.length) return;
    const copy = [...items];
    const [el] = copy.splice(idx, 1);
    copy.splice(ni, 0, el);
    setItems(copy);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const ids = items.map((i) => i.id);
    const ok = JSON.stringify(ids) === JSON.stringify(correctOrder);
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: ids, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  const shuffle = () => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setItems(copy);
  };

  const reset = () => setItems(opciones);

  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button onClick={shuffle} type="button" style={btnGhost}><Shuffle size={16} /> Mezclar</button>
        <button onClick={reset} type="button" style={btnGhost}><RotateCcw size={16} /> Reiniciar</button>
      </div>

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((it, index) => (
          <li key={it.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ background: "#eef2ff", color: "#3730a3", padding: "4px 8px", borderRadius: 6, fontSize: 12, minWidth: 28, textAlign: "center" }}>#{index + 1}</div>
            <div style={{ flex: 1, border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "white" }}>{it.texto}</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" onClick={() => move(index, -1)} style={btnGhost}><ArrowUp size={16} /></button>
              <button type="button" onClick={() => move(index, +1)} style={btnGhost}><ArrowDown size={16} /></button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer" }}>Comprobar</button>

          {feedback === "bad" && (
            <button type="button" onClick={handleSkip} style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}>
              Saltar pregunta
            </button>
          )}
        </div>
      </form>

      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   EMPAREJAMIENTO
============================= */
function Emparejamiento({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const colA = question?.opciones?.columna_a || [];
  const colB = question?.opciones?.columna_b || [];
  const correctPairs = question?.respuesta_correcta?.pares_correctos || []; // [{a, b}]

  const [bOptions, setBOptions] = useState(() => {
    const shuffled = [...colB];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  });

  const [mapping, setMapping] = useState(() => {
    const init = {};
    colA.forEach((a) => { init[a.id] = ""; });
    return init;
  });

  useEffect(() => {
    const shuffled = [...colB];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setBOptions(shuffled);

    const init = {};
    colA.forEach((a) => { init[a.id] = ""; });
    setMapping(init);

    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]);

  const handleChange = (aId, bId) => {
    setMapping((prev) => ({ ...prev, [aId]: bId }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const userPairs = Object.entries(mapping).map(([a, b]) => ({ a: Number(a), b: Number(b) }));
    const ok =
      userPairs.length === correctPairs.length &&
      userPairs.every((up) => correctPairs.some((cp) => Number(cp.a) === Number(up.a) && Number(cp.b) === Number(up.b)));
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult?.({ correct: !!ok, answer: userPairs, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  const allSelected = Object.values(mapping).every((v) => v !== "");

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "start" }}>
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna A</div>
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna B</div>

        {colA.map((a) => (
          <React.Fragment key={a.id}>
            <div style={{ padding: 10, border: "1px solid #e5e7eb", borderRadius: 8, background: "#f8fafc" }}>{a.texto}</div>
            <div>
              <select
                value={mapping[a.id] || ""}
                onChange={(e) => handleChange(a.id, e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #e5e7eb", background: "white" }}
              >
                <option value="">Selecciona…</option>
                {bOptions.map((b) => (
                  <option key={b.id} value={b.id}>{b.texto}</option>
                ))}
              </select>
            </div>
          </React.Fragment>
        ))}
      </div>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!allSelected}
            style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: allSelected ? "#2563eb" : "#93c5fd", color: "white", cursor: allSelected ? "pointer" : "not-allowed" }}
          >
            Comprobar
          </button>

          {feedback === "bad" && (
            <button
              type="button"
              onClick={handleSkip}
              style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
            >
              Saltar pregunta
            </button>
          )}
        </div>
      </form>

      <Feedback feedback={feedback} explicacion={explicacion} showExplanation={showExplanation} />
    </>
  );
}

/* =============================
   UI helpers
============================= */
function Feedback({ feedback, explicacion, showExplanation }) {
  if (!feedback) return null;
  const ok = feedback === "ok";
  return (
    <div
      style={{
        marginTop: 12,
        padding: "10px 12px",
        borderRadius: 8,
        border: `1px solid ${ok ? "#86efac" : "#fecaca"}`,
        background: ok ? "#f0fdf4" : "#fff1f2",
        color: ok ? "#166534" : "#991b1b",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      {ok ? <Check size={18} /> : <X size={18} />}
      <div style={{ fontWeight: 600 }}>{ok ? "¡Correcto!" : "Respuesta incorrecta"}</div>
      {showExplanation && explicacion && (
        <div style={{ color: "#374151", fontWeight: 400, marginLeft: 8 }}>— {explicacion}</div>
      )}
    </div>
  );
}

const btnGhost = {
  padding: "6px 10px",
  borderRadius: 6,
  border: "1px solid #e5e7eb",
  background: "white",
  cursor: "pointer",
};
