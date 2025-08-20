import React, { useMemo, useState, useEffect } from "react";
import { Check, X, ArrowUp, ArrowDown, Shuffle, RotateCcw } from "lucide-react";

// ❌ NO importes PreguntaRenderer aquí; este archivo ya exporta uno con ese nombre.

function normalize(s = "") {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export default function PreguntaRenderer({ question, onResult, onSkip }) {
  const tipo = question?.tipo_pregunta || "respuesta_corta";
  const titulo = question?.pregunta || question?.nombre || "Pregunta";
  const puntos = question?.puntos ?? 1;
  const explicacion = question?.explicacion;

  if (tipo === "respuesta_corta") {
    return (
      <RespuestaCorta
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }
  if (tipo === "seleccion_multiple") {
    return (
      <SeleccionMultiple
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }
  if (tipo === "verdadero_falso") {
    return (
      <VerdaderoFalso
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }
  if (tipo === "completar") {
    return (
      <Completar
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }
  if (tipo === "ordenamiento") {
    return (
      <Ordenamiento
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }
  if (tipo === "emparejamiento") {
    return (
      <Emparejamiento
        question={question}
        onResult={onResult}
        onSkip={onSkip}
        titulo={titulo}
        puntos={puntos}
        explicacion={explicacion}
      />
    );
  }

  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <h3>{titulo}</h3>
      <p style={{ color: "#6b7280" }}>
        Tipo no soportado: <code>{tipo}</code>
      </p>
      <button
        onClick={() => onResult(false)}
        style={{
          padding: "10px 16px",
          borderRadius: 8,
          border: "1px solid #e5e7eb",
          background: "white",
          cursor: "pointer",
        }}
      >
        Continuar
      </button>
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

  // reset si cambia la pregunta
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
    onResult({ correct: !!ok, answer: value, meta: { explicacion } });
  };

  const handleSkip = () => {
    // limpiar feedback local para que no se arrastre
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <Card titulo={titulo} puntos={puntos}>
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
    </Card>
  );
}

/* =============================
   SELECCIÓN MÚLTIPLE
============================= */
function SeleccionMultiple({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const opciones = question?.opciones?.opciones || [];
  const correctIds = question?.respuesta_correcta?.correctas || [];
  const isSingle = correctIds.length === 1;

  const [selected, setSelected] = useState([]);

    useEffect(() => {
    // reset al cambiar de pregunta
    setSelected([]);
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]);

  const toggle = (id) => {
    if (isSingle) setSelected([id]);
    else
      setSelected((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const a = [...selected].sort((x, y) => String(x).localeCompare(String(y)));
    const b = [...correctIds].sort((x, y) => String(x).localeCompare(String(y)));
    const ok = JSON.stringify(a) === JSON.stringify(b);
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult({ correct: !!ok, answer: selected, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <Card titulo={titulo} puntos={puntos}>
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

      <Feedback
        feedback={feedback}
        explicacion={explicacion}
        showExplanation={showExplanation}
      />
    </Card>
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
    onResult({ correct: !!ok, answer: value, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  return (
    <Card titulo={titulo} puntos={puntos}>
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
              <input
                type="radio"
                name="vf"
                checked={value === o.valor}
                onChange={() => setValue(o.valor)}
              />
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

      <Feedback
        feedback={feedback}
        explicacion={explicacion}
        showExplanation={showExplanation}
      />
    </Card>
  );
}

/* =============================
   COMPLETAR ESPACIOS (_____ )
============================= */
function Completar({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const texto = question?.opciones?.texto_con_espacios || "";
  const correct = question?.respuesta_correcta?.respuestas || [];

  const blocks = useMemo(() => texto.split("_____"), [texto]);
  const blanksCount = Math.max(
    correct.length,
    blocks.length - 1,
    question?.opciones?.numero_espacios || 0
  );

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
    const ok =
      answers.length === blanksCount &&
      answers.every((ans, i) => normalize(ans) === normalize(correct[i] ?? ""));
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult({ correct: !!ok, answer: answers, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  const allFilled = answers.every((a) => a.trim());

  return (
    <Card titulo={titulo} puntos={puntos}>
      <div style={{ marginBottom: 12, color: "#374151" }}>
        {blocks.map((chunk, i) => (
          <React.Fragment key={i}>
            <span>{chunk}</span>
            {i < blanksCount && (
              <input
                type="text"
                value={answers[i] || ""}
                onChange={(e) => handleChange(i, e.target.value)}
                style={{
                  minWidth: 120,
                  padding: "4px 8px",
                  margin: "0 6px",
                  borderRadius: 6,
                  border: "1px solid #e5e7eb",
                }}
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

      <Feedback
        feedback={feedback}
        explicacion={explicacion}
        showExplanation={showExplanation}
      />
    </Card>
  );
}

/* =============================
   ORDENAMIENTO
============================= */
function Ordenamiento({ question, onResult, onSkip, titulo, puntos, explicacion }) {
  const [feedback, setFeedback] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const opciones = (question?.opciones?.opciones || []).map((o) => ({
    id: o.id,
    texto: o.texto,
  }));
  const correctOrder = question?.respuesta_correcta?.orden_correcto || [];

  const [items, setItems] = useState(opciones);

  useEffect(() => {
    setItems(opciones);
    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]); // cuando cambia la pregunta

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
    onResult({ correct: !!ok, answer: ids, meta: { explicacion } });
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
    <Card titulo={titulo} puntos={puntos}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button
          onClick={shuffle}
          type="button"
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid #e5e7eb",
            background: "white",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Shuffle size={16} /> Mezclar
        </button>
        <button
          onClick={reset}
          type="button"
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid #e5e7eb",
            background: "white",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {items.map((it, index) => (
          <li key={it.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                background: "#eef2ff",
                color: "#3730a3",
                padding: "4px 8px",
                borderRadius: 6,
                fontSize: 12,
                minWidth: 28,
                textAlign: "center",
              }}
            >
              #{index + 1}
            </div>
            <div
              style={{
                flex: 1,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                padding: 10,
                background: "white",
              }}
            >
              {it.texto}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" onClick={() => move(index, -1)} style={btnGhost}>
                <ArrowUp size={16} />
              </button>
              <button type="button" onClick={() => move(index, +1)} style={btnGhost}>
                <ArrowDown size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: "#2563eb",
              color: "white",
              cursor: "pointer",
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

      <Feedback
        feedback={feedback}
        explicacion={explicacion}
        showExplanation={showExplanation}
      />
    </Card>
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
    colA.forEach((a) => {
      init[a.id] = "";
    });
    return init;
  });

  useEffect(() => {
    // reset al cambiar pregunta
    const shuffled = [...colB];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setBOptions(shuffled);

    const init = {};
    colA.forEach((a) => {
      init[a.id] = "";
    });
    setMapping(init);

    setFeedback(null);
    setShowExplanation(false);
  }, [question?.id]); // eslint-disable-line

  const handleChange = (aId, bId) => {
    setMapping((prev) => ({ ...prev, [aId]: bId }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const userPairs = Object.entries(mapping).map(([a, b]) => ({
      a: Number(a),
      b: Number(b),
    }));
    const ok =
      userPairs.length === correctPairs.length &&
      userPairs.every((up) =>
        correctPairs.some(
          (cp) => Number(cp.a) === Number(up.a) && Number(cp.b) === Number(up.b)
        )
      );
    setFeedback(ok ? "ok" : "bad");
    setShowExplanation(!ok && !!explicacion);
    onResult({ correct: !!ok, answer: userPairs, meta: { explicacion } });
  };

  const handleSkip = () => {
    setFeedback(null);
    setShowExplanation(false);
    onSkip && onSkip();
  };

  const allSelected = Object.values(mapping).every((v) => v !== "");

  return (
    <Card titulo={titulo} puntos={puntos}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          alignItems: "start",
        }}
      >
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna A</div>
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna B</div>

        {colA.map((a) => (
          <React.Fragment key={a.id}>
            <div
              style={{
                padding: 10,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                background: "#f8fafc",
              }}
            >
              {a.texto}
            </div>
            <div>
              <select
                value={mapping[a.id] || ""}
                onChange={(e) => handleChange(a.id, e.target.value)}
                style={{
                  width: "100%",
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  background: "white",
                }}
              >
                <option value="">Selecciona…</option>
                {bOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.texto}
                  </option>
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
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: allSelected ? "#2563eb" : "#93c5fd",
              color: "white",
              cursor: allSelected ? "pointer" : "not-allowed",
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

      <Feedback
        feedback={feedback}
        explicacion={explicacion}
        showExplanation={showExplanation}
      />
    </Card>
  );
}

/* =============================
   UI helpers
============================= */

function Card({ titulo, puntos, children }) {
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 8,
        }}
      >
        <h3 style={{ margin: 0 }}>{titulo}</h3>
        <div style={{ fontSize: 12, color: "#6b7280" }}>{puntos} pt</div>
      </div>
      {children}
    </div>
  );
}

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
      <div style={{ fontWeight: 600 }}>
        {ok ? "¡Correcto!" : "Respuesta incorrecta"}
      </div>
      {showExplanation && explicacion && (
        <div style={{ color: "#374151", fontWeight: 400, marginLeft: 8 }}>
          — {explicacion}
        </div>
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

   
