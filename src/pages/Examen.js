import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";

/** MOCK: Simula obtener examen desde API */
async function getExamFromApiMock(examenId) {
  const mock = {
    id: examenId || 1,
    curso_id: 101,
    nombre: "Examen Final - Unidad 2",
    descripcion: "Responde todas las preguntas. Tiempo limitado.",
    numero_preguntas: 6,
    porcentaje_aprobacion: 70.0,
    tiempo_limite_minutos: 10,
    activo: true,
    password: "SECRETA123", // DEMO. En producción, validar en backend.
    preguntas: [
      {
        id: 1,
        tipo_pregunta: "opcion_multiple",
        pregunta: "¿Cuál es un algoritmo de aprendizaje supervisado?",
        opciones: [
          { id: "A", texto: "K-Means" },
          { id: "B", texto: "Regresión logística" },
          { id: "C", texto: "DBSCAN" },
          { id: "D", texto: "Apriori" }
        ],
        respuesta_correcta: "B",
        puntos: 2,
        explicacion: "La regresión logística es supervisada."
      },
      {
        id: 2,
        tipo_pregunta: "multi_seleccion",
        pregunta: "Selecciona todas las técnicas de regularización.",
        opciones: [
          { id: "A", texto: "Dropout" },
          { id: "B", texto: "Batch Normalization" },
          { id: "C", texto: "L1" },
          { id: "D", texto: "L2" }
        ],
        respuesta_correcta: ["A", "C", "D"],
        puntos: 3
      },
      {
        id: 3,
        tipo_pregunta: "verdadero_falso",
        pregunta: "En aprendizaje supervisado siempre hay etiquetas.",
        respuesta_correcta: true,
        puntos: 1
      },
      {
        id: 4,
        tipo_pregunta: "completar",
        pregunta: "El algoritmo _______ se usa comúnmente para clasificación binaria.",
        respuesta_correcta: ["regresión logística", "logistic regression"],
        puntos: 2
      },
      {
        id: 5,
        tipo_pregunta: "opcion_multiple",
        pregunta: "¿Qué técnica ayuda a evitar el sobreajuste?",
        opciones: [
          { id: "A", texto: "Aumentar complejidad sin control" },
          { id: "B", texto: "Dropout" },
          { id: "C", texto: "Menos datos" },
          { id: "D", texto: "Eliminar validación" }
        ],
        respuesta_correcta: "B",
        puntos: 2
      },
      {
        id: 6,
        tipo_pregunta: "ensayo",
        pregunta: "Describe dos estrategias para reducir el sobreajuste en redes neuronales.",
        puntos: 4,
        evaluacion_manual: true
      }
    ]
  };
  await new Promise((r) => setTimeout(r, 300));
  return mock;
}

const normalize = (s) =>
  (s || "")
    .toString()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

const Examen = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const examenId = params.get("examenId") || 1;

  const [loading, setLoading] = useState(true);
  const [examen, setExamen] = useState(null);
  const [error, setError] = useState("");

  // Acceso por contraseña
  const [passwordInput, setPasswordInput] = useState("");
  const [accesoConcedido, setAccesoConcedido] = useState(false);

  // Estado del examen
  const [currentIndex, setCurrentIndex] = useState(0); // pregunta actual
  const [answers, setAnswers] = useState({});          // respuestas dadas
  const [locked, setLocked] = useState(new Set());     // preguntas bloqueadas (no se pueden cambiar)
  const [enviado, setEnviado] = useState(false);
  const [resultado, setResultado] = useState(null);

  // Tiempo
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef(null);

  // Cargar examen (mock)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const data = await getExamFromApiMock(examenId);
        if (!mounted) return;
        setExamen(data);
        setTimeLeft((data.tiempo_limite_minutos || 10) * 60);
        // sanity: numero_preguntas desde el JSON
        if (!data.numero_preguntas && data.preguntas) {
          data.numero_preguntas = data.preguntas.length;
        }
      } catch (e) {
        setError("No se pudo cargar el examen.");
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [examenId]);

  // Temporizador con auto-envío
  useEffect(() => {
    if (!accesoConcedido || enviado) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          handleSubmit(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [accesoConcedido, enviado]);

  const minutosSegundos = useMemo(() => {
    const m = Math.floor(timeLeft / 60).toString().padStart(2, "0");
    const s = (timeLeft % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }, [timeLeft]);

  // Bloquea retro-navegación visual: no mostramos botón "Anterior" ni listado
  // (Si el usuario toca el botón "atrás" del navegador, saldrá de la página; no se renderiza pregunta anterior).

  // Guardar respuesta de la pregunta actual
  const setAnswer = (preguntaId, value) => {
    // Si la pregunta ya está bloqueada, no permitir cambios
    if (locked.has(preguntaId)) return;
    setAnswers((prev) => ({ ...prev, [preguntaId]: value }));
  };

  // Pasar a la siguiente y bloquear la actual
  const nextQuestion = () => {
    const p = examen.preguntas[currentIndex];
    if (!p) return;
    setLocked((prev) => new Set(prev).add(p.id));

    if (currentIndex < examen.preguntas.length - 1) {
      setCurrentIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      // última: enviar
      handleSubmit(false);
    }
  };

  // Evaluación automática de tipos objetivos
  const calificar = () => {
    let puntosTotal = 0;
    let puntosGanados = 0;

    const detalle = [];

    (examen.preguntas || []).forEach((p) => {
      const puntos = p.puntos ?? 1;
      puntosTotal += puntos;
      const ans = answers[p.id];

      let correcto = null;
      let comentario = "";

      switch (p.tipo_pregunta) {
        case "opcion_multiple":
          correcto = ans && ans === p.respuesta_correcta;
          break;
        case "multi_seleccion": {
          const esperado = new Set(p.respuesta_correcta || []);
          const dado = new Set(ans || []);
          const sameSize = esperado.size === dado.size;
          const allIn = [...esperado].every((x) => dado.has(x));
          correcto = sameSize && allIn;
          break;
        }
        case "verdadero_falso":
          correcto = typeof ans === "boolean" && ans === p.respuesta_correcta;
          break;
        case "completar": {
          const esperados = (p.respuesta_correcta || []).map(normalize);
          correcto = ans ? esperados.includes(normalize(ans)) : false;
          break;
        }
        case "ensayo":
          correcto = null;
          comentario = "Revisión manual pendiente.";
          break;
        default:
          correcto = null;
          comentario = "Tipo no automatizado.";
      }

      if (correcto === true) puntosGanados += puntos;

      detalle.push({
        preguntaId: p.id,
        tipo: p.tipo_pregunta,
        puntos,
        respuesta: ans ?? null,
        correcto,
        explicacion: p.explicacion || comentario
      });
    });

    const porcentaje = Math.round((puntosGanados / puntosTotal) * 10000) / 100;
    const aprobado = porcentaje >= (examen.porcentaje_aprobacion || 70);

    return { puntosGanados, puntosTotal, porcentaje, aprobado, detalle };
  };

  const handleSubmit = (auto = false) => {
    if (enviado) return;

    // Bloquea todas las preguntas al enviar
    const allLocked = new Set(locked);
    for (const p of examen.preguntas) allLocked.add(p.id);
    setLocked(allLocked);

    const r = calificar();
    setResultado(r);
    setEnviado(true);
    clearInterval(timerRef.current);

    // Aquí podrías POSTear a tu API con r + answers

    if (!auto) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAcceso = (e) => {
    e.preventDefault();
    if (!examen) return;
    if (passwordInput.trim() === examen.password) {
      setAccesoConcedido(true);
    } else {
      setError("Contraseña incorrecta.");
      setTimeout(() => setError(""), 1800);
    }
  };

  // UI ------------------------------------------------------------------------------------

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: "center" }}>
        <h2>Cargando examen…</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "crimson" }}>
        <h3>{error}</h3>
      </div>
    );
  }

  if (!examen || !examen.activo) {
    return (
      <div style={{ padding: 24, textAlign: "center" }}>
        <h2>Examen no disponible</h2>
      </div>
    );
  }

  const total = examen.preguntas.length;
  const preguntaActual = examen.preguntas[currentIndex];
  const valor = answers[preguntaActual?.id];

  return (
    <div style={{ maxWidth: 880, margin: "0 auto", padding: "32px 16px" }}>
      <header style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>📝 {examen.nombre}</h1>
        <p style={{ margin: "8px 0", color: "#555" }}>{examen.descripcion}</p>
      </header>

      {/* Acceso por contraseña */}
      {!accesoConcedido ? (
        <form
          onSubmit={handleAcceso}
          style={{
            border: "1px solid #ddd",
            borderRadius: 12,
            padding: 24,
            background: "#fafafa"
          }}
        >
          <h3 style={{ marginTop: 0 }}>Acceso al examen</h3>
          <p style={{ marginTop: 0 }}>
            Ingresa la contraseña para comenzar. (Demo: <code>SECRETA123</code>)
          </p>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <input
              type="password"
              placeholder="Contraseña del examen"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              style={{
                flex: 1,
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #ccc",
                outline: "none"
              }}
              required
            />
            <button
              type="submit"
              style={{
                padding: "10px 16px",
                borderRadius: 8,
                border: "none",
                background: "#2563eb",
                color: "white",
                cursor: "pointer"
              }}
            >
              Ingresar
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Barra superior con tiempo y progreso */}
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              justifyContent: "space-between",
              margin: "16px 0",
              padding: "12px 16px",
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              background: "#f8fafc"
            }}
          >
            <div>
              <strong>Tiempo:</strong>{" "}
              <span
                style={{
                  fontVariantNumeric: "tabular-nums",
                  padding: "4px 8px",
                  borderRadius: 6,
                  background: timeLeft <= 60 ? "#fee2e2" : "#e5f3ff"
                }}
              >
                {minutosSegundos}
              </span>
            </div>
            <div>
              <strong>Pregunta:</strong> {currentIndex + 1}/{total} |{" "}
              <strong>Aprobación:</strong> {examen.porcentaje_aprobacion}%
            </div>
            <div>
              <button
                onClick={() => handleSubmit(false)}
                disabled={enviado}
                style={{
                  padding: "10px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: enviado ? "#9ca3af" : "#16a34a",
                  color: "white",
                  cursor: enviado ? "not-allowed" : "pointer"
                }}
              >
                {enviado ? "Enviado" : "Enviar ahora"}
              </button>
            </div>
          </div>

          {/* Resultado global (tras envío) */}
          {resultado && (
            <div
              style={{
                margin: "16px 0",
                padding: "12px 16px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: resultado.aprobado ? "#ecfdf5" : "#fef2f2"
              }}
            >
              <strong>
                {resultado.aprobado ? "✅ ¡Aprobado!" : "❌ Reprobado"}
              </strong>{" "}
              — Puntaje: {resultado.puntosGanados}/{resultado.puntosTotal} (
              {resultado.porcentaje}%)
            </div>
          )}

          {/* Render SOLO la pregunta actual */}
          {!enviado && preguntaActual && (
            <div
              style={{
                padding: 16,
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                marginBottom: 12
              }}
            >
              <div style={{ marginBottom: 8 }}>
                <strong>
                  {currentIndex + 1}. {preguntaActual.pregunta}
                </strong>{" "}
                <span style={{ color: "#6b7280" }}>
                  ({preguntaActual.puntos ?? 1} pt)
                </span>
              </div>

              {/* Tipos */}
              {preguntaActual.tipo_pregunta === "opcion_multiple" && (
                <div style={{ display: "grid", gap: 6 }}>
                  {preguntaActual.opciones?.map((op) => (
                    <label
                      key={op.id}
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        cursor: "pointer"
                      }}
                    >
                      <input
                        type="radio"
                        name={`p_${preguntaActual.id}`}
                        disabled={locked.has(preguntaActual.id)}
                        checked={valor === op.id}
                        onChange={() => setAnswer(preguntaActual.id, op.id)}
                      />
                      <span>{op.texto}</span>
                    </label>
                  ))}
                </div>
              )}

              {preguntaActual.tipo_pregunta === "multi_seleccion" && (
                <div style={{ display: "grid", gap: 6 }}>
                  {preguntaActual.opciones?.map((op) => {
                    const set = new Set(valor || []);
                    const checked = set.has(op.id);
                    return (
                      <label
                        key={op.id}
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          cursor: "pointer"
                        }}
                      >
                        <input
                          type="checkbox"
                          disabled={locked.has(preguntaActual.id)}
                          checked={checked}
                          onChange={(e) => {
                            const next = new Set(valor || []);
                            if (e.target.checked) next.add(op.id);
                            else next.delete(op.id);
                            setAnswer(preguntaActual.id, [...next]);
                          }}
                        />
                        <span>{op.texto}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {preguntaActual.tipo_pregunta === "verdadero_falso" && (
                <div style={{ display: "flex", gap: 12 }}>
                  <label style={{ display: "flex", gap: 6, cursor: "pointer" }}>
                    <input
                      type="radio"
                      name={`p_${preguntaActual.id}`}
                      disabled={locked.has(preguntaActual.id)}
                      checked={valor === true}
                      onChange={() => setAnswer(preguntaActual.id, true)}
                    />
                    Verdadero
                  </label>
                  <label style={{ display: "flex", gap: 6, cursor: "pointer" }}>
                    <input
                      type="radio"
                      name={`p_${preguntaActual.id}`}
                      disabled={locked.has(preguntaActual.id)}
                      checked={valor === false}
                      onChange={() => setAnswer(preguntaActual.id, false)}
                    />
                    Falso
                  </label>
                </div>
              )}

              {preguntaActual.tipo_pregunta === "completar" && (
                <input
                  type="text"
                  disabled={locked.has(preguntaActual.id)}
                  placeholder="Escribe tu respuesta…"
                  value={valor || ""}
                  onChange={(e) => setAnswer(preguntaActual.id, e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    outline: "none"
                  }}
                />
              )}

              {preguntaActual.tipo_pregunta === "ensayo" && (
                <textarea
                  rows={5}
                  disabled={locked.has(preguntaActual.id)}
                  placeholder="Redacta tu respuesta…"
                  value={valor || ""}
                  onChange={(e) => setAnswer(preguntaActual.id, e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    outline: "none",
                    resize: "vertical"
                  }}
                />
              )}

              {/* Botón SOLO siguiente (o Enviar en la última) */}
              <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
                <button
                  onClick={nextQuestion}
                  style={{
                    padding: "10px 16px",
                    borderRadius: 8,
                    border: "none",
                    background: "#2563eb",
                    color: "white",
                    cursor: "pointer"
                  }}
                >
                  {currentIndex < total - 1 ? "Siguiente" : "Enviar examen"}
                </button>
              </div>
            </div>
          )}

          {/* Tras envío, muestra detalle global (sin permitir cambio) */}
          {enviado && resultado && (
            <div
              style={{
                padding: 16,
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                background: "#fafafa"
              }}
            >
              <h3 style={{ marginTop: 0 }}>Resumen</h3>
              <p>
                <strong>Puntaje:</strong> {resultado.puntosGanados}/
                {resultado.puntosTotal} ({resultado.porcentaje}%)
              </p>
              <p>
                <strong>Estado:</strong>{" "}
                {resultado.aprobado ? "Aprobado ✅" : "Reprobado ❌"}
              </p>
              <button
                onClick={() => navigate("/")}
                style={{
                  marginTop: 8,
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "none",
                  background: "#111827",
                  color: "white",
                  cursor: "pointer"
                }}
              >
                Volver al inicio
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Examen;
