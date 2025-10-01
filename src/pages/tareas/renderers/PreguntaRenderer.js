// src/pages/tareas/renderers/PreguntaRenderer.js
import React, { useMemo, useState, useEffect, useRef } from "react";
import { Check, X, RotateCcw, Lightbulb, SkipForward, Coins } from "lucide-react";
import { useCourseStructure } from "../../../context/CourseStructureContext";

/* ===== helpers ===== */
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
function getQuestionMedia(q) { return q?.media || q?.opciones?.media || null; }
function chip() { return { background: "#f4f4f5", padding: "6px 10px", borderRadius: 10, fontSize: 13 }; }
function btn(bg = "#f4f4f5", color = "#111827") {
  return { display: "inline-flex", alignItems: "center", gap: 6, background: bg, color, padding: "8px 12px", borderRadius: 10, border: "1px solid #e5e7eb", cursor: "pointer", fontSize: 13 };
}

/* ===== media ===== */
function RenderMedia({ media, toAbsoluteUrl }) {
  if (!media?.type || !media?.url) return null;
  const abs = toAbsoluteUrl(media.url);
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

/* ===== modal advertencia saltar bloqueado ===== */
function SaltarBloqueadoModal({ open, onClose, onConfirm }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 28, width: "min(480px, 92vw)", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", textAlign: "center" }}>
        <div style={{ fontSize: 44, marginBottom: 16 }}>⚠️</div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12, color: "#dc2626" }}>
          ¿Saltar pregunta bloqueada?
        </div>
        <p style={{ color: "#4b5563", marginBottom: 20, fontSize: 15, lineHeight: 1.6 }}>
          Si saltas esta pregunta mientras está bloqueada, <b>todas las preguntas de la tarea quedarán bloqueadas</b> hasta que uses un comodín.
        </p>

        <div style={{ 
          background: "#dbeafe", 
          padding: "12px", 
          borderRadius: 8, 
          marginBottom: 20, 
          border: "1px solid #3b82f6" 
        }}>
          <div style={{ color: "#1e40af", fontSize: 13, lineHeight: 1.5 }}>
            💡 <b>Recomendación:</b> Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear esta pregunta sin afectar las demás
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <button 
            onClick={onClose} 
            style={{ 
              padding: "10px 20px", 
              borderRadius: 10, 
              border: "1px solid #d1d5db", 
              background: "white", 
              color: "#374151", 
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 500
            }}
          >
            Cancelar
          </button>
          <button 
            onClick={onConfirm} 
            style={{ 
              padding: "10px 20px", 
              borderRadius: 10, 
              border: "none", 
              background: "#dc2626", 
              color: "white", 
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600
            }}
          >
            Saltar y bloquear todo
          </button>
        </div>
      </div>
    </div>
  );
}
function NoComodinesModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 24, width: "min(420px, 92vw)", boxShadow: "0 12px 36px rgba(0,0,0,0.2)", textAlign: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#dc2626" }}>⚠️ Comodines agotados</div>
        <p style={{ color: "#4b5563", marginBottom: 16 }}>
          Has consumido tus 3 comodines para esta tarea. <b>Pista</b> y <b>Reintentar</b> quedan bloqueados.
        </p>
        <div style={{ background: "#fef3c7", padding: "12px", borderRadius: 8, marginBottom: 16, border: "1px solid #f59e0b" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center", color: "#92400e" }}>
            <Coins size={18} />
            <span style={{ fontWeight: 600 }}>Sin posibilidad de ganar UTM Coins</span>
          </div>
        </div>
        <button 
          onClick={onClose} 
          style={{ 
            padding: "10px 16px", 
            borderRadius: 10, 
            border: "1px solid #e5e7eb", 
            background: "#111827", 
            color: "white", 
            cursor: "pointer" 
          }}
        >
          Continuar tarea
        </button>
      </div>
    </div>
  );
}

/* ===== modal aviso sin ganancias (una sola vez) ===== */
function SinGananciasModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
      <div style={{ background: "white", borderRadius: 16, padding: 32, width: "min(480px, 92vw)", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🪙</div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 12, color: "#dc2626" }}>
          Sin UTM Coins para esta tarea
        </div>
        <p style={{ color: "#4b5563", marginBottom: 20, fontSize: 16, lineHeight: 1.5 }}>
          Has agotado tus 3 comodines. Puedes continuar completando la tarea normalmente, 
          pero <b>no ganarás UTM Coins</b> por las respuestas correctas.
        </p>
        <div style={{ 
          background: "#fef3c7", 
          padding: "16px", 
          borderRadius: 12, 
          marginBottom: 24, 
          border: "1px solid #f59e0b" 
        }}>
          <div style={{ color: "#92400e", fontSize: 14 }}>
            💡 <b>Consejo:</b> En tu próxima tarea tendrás 3 comodines nuevos
          </div>
        </div>
        <button 
          onClick={onClose} 
          style={{ 
            padding: "12px 24px", 
            borderRadius: 12, 
            border: "none", 
            background: "#dc2626", 
            color: "white", 
            cursor: "pointer",
            fontSize: 16,
            fontWeight: 600
          }}
        >
          Entendido, continuar
        </button>
      </div>
    </div>
  );
}

/* ===== cabecera ===== */
function CabeceraControles({ comodines, onPista, onReintentar, onSaltar }) {
  const sinComodines = comodines <= 0;
  
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{
          ...chip(),
          background: sinComodines ? "#fee2e2" : comodines === 1 ? "#fef3c7" : "#f4f4f5",
          color: sinComodines ? "#dc2626" : comodines === 1 ? "#92400e" : "#111827"
        }}>
          Comodines: <b>{comodines}</b>
        </span>
        
        <button 
          onClick={onPista} 
          style={{
            ...btn(sinComodines ? "#f3f4f6" : "white"),
            opacity: sinComodines ? 0.5 : 1,
            cursor: sinComodines ? "not-allowed" : "pointer"
          }} 
          title={sinComodines ? "No hay comodines disponibles" : "Mostrar pista"} 
          disabled={sinComodines}
        >
          <Lightbulb size={16} /> Pista
        </button>
        
        <button 
          onClick={onReintentar} 
          style={{
            ...btn(sinComodines ? "#f3f4f6" : "#f4f4f5"),
            opacity: sinComodines ? 0.5 : 1,
            cursor: sinComodines ? "not-allowed" : "pointer"
          }} 
          title={sinComodines ? "No hay comodines disponibles" : "Limpiar respuesta para reintentar"} 
          disabled={sinComodines}
        >
          <RotateCcw size={16} /> Reintentar
        </button>
        
        <button 
          onClick={onSaltar} 
          style={btn("#0ea5e9", "white")} 
          title="Saltar pregunta (no consume comodines)"
        >
          <SkipForward size={16} /> Saltar
        </button>
      </div>
    </div>
  );
}

/* ========================= PRINCIPAL ========================= */
export default function PreguntaRenderer({ question, onResult, onSkip }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const tipo = question?.tipo_pregunta || "respuesta_corta";
  const titulo = question?.pregunta || question?.nombre || "Pregunta";
  const puntos = Number(question?.puntos ?? 1) || 1;

  // Pista de varias fuentes
  const hintText =
    question?.pista ||
    question?.opciones?.pista ||
    question?.explicacion ||
    question?.respuesta_correcta?.explicacion ||
    "";

  const media = getQuestionMedia(question);

  // scoring interno (solo para cálculo de puntos)
  const [intentos, setIntentos] = useState(0);
  const [pistas, setPistas] = useState(0);

  // UI
  const [mostrarPista, setMostrarPista] = useState(false);
  const [resetKey, setResetKey] = useState("init");
  const [showSinGananciasModal, setShowSinGananciasModal] = useState(false);
  const [showSaltarBloqueadoModal, setShowSaltarBloqueadoModal] = useState(false);

  // ====== Comodines (CON PERSISTENCIA DE SESIÓN) ======
  const COMODINES_MAX = 3;
  
  // Identificar la tarea actual para metadata y para el bloqueo global
  const tareaId =
    question?.parent_id ??
    question?.tarea_id ??
    question?.estructura_id ??
    question?.grupo_id ??
    question?.curso_id ??
    "global";

  const bloqueoGlobalKey = `bloqueo_global_${tareaId}`;
  const comodinesKey = `comodines_${tareaId}`;
  const sinGananciasKey = `sin_ganancias_${tareaId}`;

  const [comodines, setComodines] = useState(COMODINES_MAX);
  const [showNoComodines, setShowNoComodines] = useState(false);
  const [locked, setLocked] = useState(false);
  const [sinGanancias, setSinGanancias] = useState(false);
  const [bloqueadoGlobal, setBloqueadoGlobal] = useState(false);

  // Inicializar comodines y estado (con persistencia en sesión)
  useEffect(() => {
    try {
      // Recuperar comodines guardados
      const comodinesGuardados = sessionStorage.getItem(comodinesKey);
      const sinGananciasGuardado = sessionStorage.getItem(sinGananciasKey);
      
      if (comodinesGuardados !== null) {
        const numComodines = parseInt(comodinesGuardados, 10);
        setComodines(numComodines);
        setSinGanancias(sinGananciasGuardado === "1");
      } else {
        // Primera vez en esta tarea
        setComodines(COMODINES_MAX);
        setSinGanancias(false);
        sessionStorage.setItem(comodinesKey, String(COMODINES_MAX));
      }
      
      // Verificar bloqueo global
      const bloqueado = sessionStorage.getItem(bloqueoGlobalKey) === "1";
      setBloqueadoGlobal(bloqueado);
    } catch {
      setComodines(COMODINES_MAX);
      setSinGanancias(false);
      setBloqueadoGlobal(false);
    }
  }, [tareaId, bloqueoGlobalKey, comodinesKey, sinGananciasKey]);

  // Al cambiar de pregunta, aplicar bloqueo si hay bloqueo global activo
  useEffect(() => {
    if (!question?.id) return;

    // Verificar bloqueo global desde sessionStorage
    try {
      const bloqueado = sessionStorage.getItem(bloqueoGlobalKey) === "1";
      if (bloqueado) {
        setBloqueadoGlobal(true);
        setLocked(true);
      } else {
        setLocked(false);
      }
    } catch {
      setLocked(bloqueadoGlobal);
    }
    
    setMostrarPista(false);
    setIntentos(0);
    setPistas(0);
    setResetKey(`${question.id}_${Date.now()}`);
  }, [question?.id, bloqueoGlobalKey]);

  // Consumir comodín (con persistencia en sessionStorage)
  const consumirComodin = () => {
    setComodines((prev) => {
      const next = Math.max(0, prev - 1);
      
      // Guardar en sessionStorage
      try {
        sessionStorage.setItem(comodinesKey, String(next));
      } catch {}
      
      // Si se acabaron los comodines, marcar sin ganancias y mostrar modal
      if (next === 0) {
        setSinGanancias(true);
        setShowSinGananciasModal(true);
        try {
          sessionStorage.setItem(sinGananciasKey, "1");
        } catch {}
      }
      
      return next;
    });
  };

  const sinComodines = comodines <= 0;

  /* ===== BOTONES ===== */
  function pedirPista() {
    if (sinComodines) {
      setShowNoComodines(true);
      return;
    }
    
    consumirComodin();
    setPistas((p) => p + 1);
    setMostrarPista(true);
    
    // Desbloquear pregunta y desactivar bloqueo global al usar comodín
    setLocked(false);
    setBloqueadoGlobal(false);
    
    // Limpiar cualquier feedback de error anterior
    setResetKey(`${question?.id}_pista_${Date.now()}`);
    
    try {
      sessionStorage.removeItem(bloqueoGlobalKey);
    } catch {}
  }

  function reintentar() {
    if (sinComodines) {
      setShowNoComodines(true);
      return;
    }
    
    consumirComodin();
    setIntentos((i) => i + 1);
    setMostrarPista(false);
    setResetKey(`${question?.id}_${Date.now()}`);
    
    // Desbloquear pregunta y desactivar bloqueo global al usar comodín
    setLocked(false);
    setBloqueadoGlobal(false);
    try {
      sessionStorage.removeItem(bloqueoGlobalKey);
    } catch {}
  }

  function handleSaltar() {
    // Si está bloqueado (localmente o globalmente) y tiene comodines, mostrar advertencia
    if ((locked || bloqueadoGlobal) && !sinComodines) {
      setShowSaltarBloqueadoModal(true);
      return;
    }
    
    // Si NO está bloqueado o ya no hay comodines, saltar normalmente (sin consumir)
    onSkip?.();
  }

  function confirmarSaltar() {
    // Cerrar modal
    setShowSaltarBloqueadoModal(false);
    
    // Activar el bloqueo global y guardarlo en sessionStorage
    setBloqueadoGlobal(true);
    try {
      sessionStorage.setItem(bloqueoGlobalKey, "1");
    } catch {}
    
    // Proceder con el salto
    onSkip?.();
  }

  function handleChildResult(payload) {
    const correcto = !!payload?.correct;
    
    // Si la respuesta es incorrecta Y hay comodines disponibles, bloquear localmente
    // Si ya hay bloqueo global, mantenerlo
    if (!correcto && !sinComodines) {
      setLocked(true);
    }

    // Calcular puntos (0 si sin ganancias)
    const puntos_obtenidos = correcto && !sinGanancias 
      ? calcularPuntaje(intentos + 1, pistas, puntos) 
      : 0;

    const metaExtendida = {
      ...(payload?.meta || {}),
      explicacion: hintText,
      scoring: {
        correcto,
        intentos: intentos + 1,
        pistas_usadas: pistas,
        tiempo_usado: null,
        puntos_base: puntos,
        puntos_obtenidos,
        por_tiempo: false,
        sin_ganancias: sinGanancias,
      },
      comodines_restantes: comodines,
      sin_comodines: sinComodines,
      puede_ganar_coins: !sinGanancias && correcto,
      bloqueado_global: bloqueadoGlobal
    };

    onResult?.({ ...payload, meta: metaExtendida });
  }

  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>{titulo}</h3>
        <div style={{ fontSize: 12, color: "#6b7280" }}>
          {puntos} pt
          {sinGanancias && (
            <span style={{ marginLeft: 8, color: "#dc2626" }}>
              (Sin UTM Coins)
            </span>
          )}
        </div>
      </div>

      <CabeceraControles
        comodines={comodines}
        onPista={pedirPista}
        onReintentar={reintentar}
        onSaltar={handleSaltar}
      />

      {/* Aviso de bloqueo local (por respuesta incorrecta en esta pregunta) */}
      {locked && !bloqueadoGlobal && !sinComodines && (
        <div style={{ 
          marginBottom: 12, 
          padding: "10px 12px", 
          borderRadius: 8, 
          border: "1px solid #fde68a", 
          background: "#fffbeb", 
          color: "#92400e",
          display: "flex",
          alignItems: "center",
          gap: 8
        }}>
          <X size={16} />
          <div>
            <b>Respuesta incorrecta.</b> Usa <b>Pista</b> o <b>Reintentar</b> para continuar.
          </div>
        </div>
      )}

      {/* Aviso de bloqueo global (por saltar pregunta bloqueada) */}
      {bloqueadoGlobal && !sinComodines && (
        <div style={{ 
          marginBottom: 12, 
          padding: "12px 14px", 
          borderRadius: 8, 
          border: "2px solid #dc2626", 
          background: "#fef2f2", 
          color: "#991b1b",
          display: "flex",
          alignItems: "center",
          gap: 10
        }}>
          <div style={{ fontSize: 20 }}>🔒</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, marginBottom: 2 }}>Todas las preguntas están bloqueadas</div>
            <div style={{ fontSize: 13 }}>Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.</div>
          </div>
        </div>
      )}

      {/* Banner de PISTA */}
      {mostrarPista && hintText && (
        <div style={{ 
          marginBottom: 12, 
          padding: "10px 12px", 
          borderRadius: 8, 
          border: "1px solid #93c5fd", 
          background: "#eff6ff", 
          color: "#1e40af",
          display: "flex", 
          alignItems: "center", 
          gap: 8 
        }}>
          <Lightbulb size={16} /> 
          <div><b>Pista:</b> {hintText}</div>
        </div>
      )}

      {media ? <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}

      {tipo === "respuesta_corta" && (
        <RespuestaCorta
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}
      {tipo === "seleccion_multiple" && (
        <SeleccionMultiple
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}
      {tipo === "verdadero_falso" && (
        <VerdaderoFalso
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}
      {tipo === "completar" && (
        <Completar
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}
      {tipo === "ordenamiento" && (
        <Ordenamiento
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}
      {tipo === "emparejamiento" && (
        <Emparejamiento
          key={resetKey}
          question={question}
          onResult={handleChildResult}
          hintText={hintText}
          showHint={mostrarPista}
          locked={locked && !sinComodines}
        />
      )}

      <SaltarBloqueadoModal
        open={showSaltarBloqueadoModal}
        onClose={() => setShowSaltarBloqueadoModal(false)}
        onConfirm={confirmarSaltar}
      />

      <NoComodinesModal 
        open={showNoComodines} 
        onClose={() => setShowNoComodines(false)} 
      />

      <SinGananciasModal
        open={showSinGananciasModal}
        onClose={() => setShowSinGananciasModal(false)}
      />
    </div>
  );
}

/* ===== COMPONENTES DE PREGUNTA (sin cambios significativos) ===== */

function RespuestaCorta({ question, onResult, hintText, showHint, locked }) {
  const [value, setValue] = useState("");
  const [feedback, setFeedback] = useState(null);
  const correct = question?.respuesta_correcta?.respuesta ?? "";

  useEffect(() => { 
    setValue(""); 
    setFeedback(null); 
  }, [question?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ok = normalize(value) === normalize(correct);
    setFeedback(ok ? "ok" : "bad");
    onResult?.({ correct: !!ok, answer: value, meta: { explicacion: hintText } });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Escribe tu respuesta…"
          disabled={locked}
          style={{ 
            width: "100%", 
            padding: 12, 
            borderRadius: 8, 
            border: "1px solid #e5e7eb", 
            opacity: locked ? 0.5 : 1,
            cursor: locked ? "not-allowed" : "text"
          }}
        />
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!value.trim() || locked}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: (!value.trim() || locked) ? "#93c5fd" : "#2563eb",
              color: "white",
              cursor: (!value.trim() || locked) ? "not-allowed" : "pointer",
            }}
          >
            Comprobar
          </button>
        </div>
      </form>
      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} locked={locked} />
    </>
  );
}

function SeleccionMultiple({ question, onResult, hintText, showHint, locked }) {
  const [feedback, setFeedback] = useState(null);
  const opcionesBase = question?.opciones?.opciones || [];
  const correctIds = question?.respuesta_correcta?.correctas || [];
  const isSingle = correctIds.length === 1;
  const [opciones, setOpciones] = useState(opcionesBase);
  const [selected, setSelected] = useState([]);

  useEffect(() => { 
    setSelected([]); 
    setFeedback(null); 
    setOpciones(opcionesBase); 
  }, [question?.id]);

  const toggle = (id) => {
    if (locked) return;
    if (isSingle) setSelected([id]);
    else setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const a = [...selected].sort((x, y) => String(x).localeCompare(String(y)));
    const b = [...correctIds].sort((x, y) => String(x).localeCompare(String(y)));
    const ok = JSON.stringify(a) === JSON.stringify(b);
    setFeedback(ok ? "ok" : "bad"); // Mostrar feedback correcto o incorrecto
    onResult?.({ correct: !!ok, answer: selected, meta: { explicacion: hintText } });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {opciones.map((op) => (
            <label key={op.id} style={{
              display: "flex", 
              alignItems: "center", 
              gap: 8, 
              padding: 10,
              border: "1px solid #e5e7eb", 
              borderRadius: 8, 
              cursor: locked ? "not-allowed" : "pointer",
              background: selected.includes(op.id) ? "#eef2ff" : "white", 
              opacity: locked ? 0.5 : 1
            }}>
              <input
                type={isSingle ? "radio" : "checkbox"}
                name="sm"
                checked={selected.includes(op.id)}
                onChange={() => toggle(op.id)}
                disabled={locked}
              />
              <span>{op.texto}</span>
            </label>
          ))}
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={selected.length === 0 || locked}
            style={{
              padding: "10px 16px", 
              borderRadius: 8, 
              border: "none",
              background: (selected.length === 0 || locked) ? "#93c5fd" : "#2563eb",
              color: "white", 
              cursor: (selected.length === 0 || locked) ? "not-allowed" : "pointer",
            }}
          >
            Comprobar
          </button>
        </div>
      </form>

      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} locked={locked} />
    </>
  );
}

function VerdaderoFalso({ question, onResult, hintText, showHint, locked }) {
  const [feedback, setFeedback] = useState(null);
  const correct = question?.respuesta_correcta?.respuesta;
  const [value, setValue] = useState(null);

  useEffect(() => { 
    setValue(null); 
    setFeedback(null); 
  }, [question?.id]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ok = value && normalize(value) === normalize(correct);
    setFeedback(ok ? "ok" : "bad"); // Mostrar feedback correcto o incorrecto
    onResult?.({ correct: !!ok, answer: value, meta: { explicacion: hintText } });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", gap: 16 }}>
          {[{ texto: "Verdadero", valor: "verdadero" }, { texto: "Falso", valor: "falso" }].map((o) => (
            <label key={o.valor} style={{
              display: "flex", 
              alignItems: "center", 
              gap: 8, 
              padding: 10,
              border: "1px solid #e5e7eb", 
              borderRadius: 8, 
              cursor: locked ? "not-allowed" : "pointer", 
              opacity: locked ? 0.5 : 1,
              background: value === o.valor ? "#eef2ff" : "white"
            }}>
              <input 
                type="radio" 
                name="vf" 
                checked={value === o.valor} 
                onChange={() => !locked && setValue(o.valor)} 
                disabled={locked} 
              />
              <span>{o.texto}</span>
            </label>
          ))}
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={!value || locked}
            style={{
              padding: "10px 16px", 
              borderRadius: 8, 
              border: "none",
              background: (!value || locked) ? "#93c5fd" : "#2563eb",
              color: "white", 
              cursor: (!value || locked) ? "not-allowed" : "pointer",
            }}
          >
            Comprobar
          </button>
        </div>
      </form>

      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} />
    </>
  );
}

function Completar({ question, onResult, hintText, showHint, locked }) {
  const [feedback, setFeedback] = useState(null);
  const texto = question?.opciones?.texto_con_espacios || "";
  const correct = question?.respuesta_correcta?.respuestas || [];
  const blocks = useMemo(() => texto.split("_____"), [texto]);
  const blanksCount = Math.max(correct.length, blocks.length - 1, question?.opciones?.numero_espacios || 0);
  const [answers, setAnswers] = useState(Array.from({ length: blanksCount }, () => ""));

  useEffect(() => { 
    setAnswers(Array.from({ length: blanksCount }, () => "")); 
    setFeedback(null); 
  }, [question?.id, blanksCount]);

  const handleChange = (i, v) => { 
    if (!locked) setAnswers((prev) => prev.map((x, idx) => (idx === i ? v : x))); 
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ok = answers.length === blanksCount && answers.every((ans, i) => normalize(ans) === normalize(correct[i] ?? ""));
    setFeedback(ok ? "ok" : "bad"); // Mostrar feedback correcto o incorrecto
    onResult?.({ correct: !!ok, answer: answers, meta: { explicacion: hintText } });
  };

  const allFilled = answers.every((a) => a.trim());

  return (
    <>
      <div style={{ marginBottom: 12, color: "#374151", opacity: locked ? 0.5 : 1 }}>
        {blocks.map((chunk, i) => (
          <React.Fragment key={i}>
            <span>{chunk}</span>
            {i < blanksCount && (
              <input
                type="text"
                value={answers[i] || ""}
                onChange={(e) => handleChange(i, e.target.value)}
                disabled={locked}
                style={{ 
                  minWidth: 120, 
                  padding: "4px 8px", 
                  margin: "0 6px", 
                  borderRadius: 6, 
                  border: "1px solid #e5e7eb",
                  cursor: locked ? "not-allowed" : "text"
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
            disabled={!allFilled || locked}
            style={{
              padding: "10px 16px", 
              borderRadius: 8, 
              border: "none",
              background: (!allFilled || locked) ? "#93c5fd" : "#2563eb",
              color: "white", 
              cursor: (!allFilled || locked) ? "not-allowed" : "pointer",
            }}
          >
            Comprobar
          </button>
        </div>
      </form>

      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} />
    </>
  );
}

function Ordenamiento({ question, onResult, hintText, showHint, locked }) {
  const [feedback, setFeedback] = useState(null);
  const opciones = (question?.opciones?.opciones || []).map((o) => ({ id: o.id, texto: o.texto }));
  const correctOrder = question?.respuesta_correcta?.orden_correcto || [];
  const [items, setItems] = useState(opciones);

  useEffect(() => { 
    setItems(opciones); 
    setFeedback(null); 
  }, [question?.id]);

  const move = (idx, dir) => {
    if (locked) return;
    const ni = idx + dir;
    if (ni < 0 || ni >= items.length) return;
    const copy = [...items];
    const [el] = copy.splice(idx, 1);
    copy.splice(ni, 0, el);
    setItems(copy);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ids = items.map((i) => i.id);
    const ok = JSON.stringify(ids) === JSON.stringify(correctOrder);
    setFeedback(ok ? "ok" : "bad"); // Mostrar feedback correcto o incorrecto
    onResult?.({ correct: !!ok, answer: ids, meta: { explicacion: hintText } });
  };

  return (
    <>
      <ul style={{ 
        listStyle: "none", 
        padding: 0, 
        margin: 0, 
        display: "flex", 
        flexDirection: "column", 
        gap: 8, 
        opacity: locked ? 0.5 : 1 
      }}>
        {items.map((it, index) => (
          <li key={it.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ 
              background: "#eef2ff", 
              color: "#3730a3", 
              padding: "4px 8px", 
              borderRadius: 6, 
              fontSize: 12, 
              minWidth: 28, 
              textAlign: "center" 
            }}>
              #{index + 1}
            </div>
            <div style={{ 
              flex: 1, 
              border: "1px solid #e5e7eb", 
              borderRadius: 8, 
              padding: 10, 
              background: "white" 
            }}>
              {it.texto}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button 
                type="button" 
                onClick={() => move(index, -1)} 
                disabled={locked} 
                style={{ 
                  padding: "6px 10px", 
                  borderRadius: 6, 
                  border: "1px solid #e5e7eb", 
                  background: "white", 
                  cursor: locked ? "not-allowed" : "pointer" 
                }}
              >
                ↑
              </button>
              <button 
                type="button" 
                onClick={() => move(index, +1)} 
                disabled={locked} 
                style={{ 
                  padding: "6px 10px", 
                  borderRadius: 6, 
                  border: "1px solid #e5e7eb", 
                  background: "white", 
                  cursor: locked ? "not-allowed" : "pointer" 
                }}
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button 
            type="submit" 
            disabled={locked} 
            style={{ 
              padding: "10px 16px", 
              borderRadius: 8, 
              border: "none", 
              background: locked ? "#93c5fd" : "#2563eb", 
              color: "white", 
              cursor: locked ? "not-allowed" : "pointer" 
            }}
          >
            Comprobar
          </button>
        </div>
      </form>

      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} />
    </>
  );
}

function Emparejamiento({ question, onResult, hintText, showHint, locked }) {
  const [feedback, setFeedback] = useState(null);
  const colA = question?.opciones?.columna_a || [];
  const colB = question?.opciones?.columna_b || [];
  const correctPairs = question?.respuesta_correcta?.pares_correctos || [];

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
  }, [question?.id]);

  const handleChange = (aId, bId) => { 
    if (!locked) setMapping((prev) => ({ ...prev, [aId]: bId })); 
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const userPairs = Object.entries(mapping).map(([a, b]) => ({ a: Number(a), b: Number(b) }));
    const ok =
      userPairs.length === correctPairs.length &&
      userPairs.every((up) => correctPairs.some((cp) => Number(cp.a) === Number(up.a) && Number(cp.b) === Number(up.b)));
    setFeedback(ok ? "ok" : null); // Solo mostrar feedback si es correcto
    onResult?.({ correct: !!ok, answer: userPairs, meta: { explicacion: hintText } });
  };

  const allSelected = Object.values(mapping).every((v) => v !== "");

  return (
    <>
      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "1fr 1fr", 
        gap: 12, 
        alignItems: "start", 
        opacity: locked ? 0.5 : 1 
      }}>
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna A</div>
        <div style={{ fontWeight: 600, color: "#374151" }}>Columna B</div>

        {colA.map((a) => (
          <React.Fragment key={a.id}>
            <div style={{ 
              padding: 10, 
              border: "1px solid #e5e7eb", 
              borderRadius: 8, 
              background: "#f8fafc" 
            }}>
              {a.texto}
            </div>
            <div>
              <select
                value={mapping[a.id] || ""}
                onChange={(e) => handleChange(a.id, e.target.value)}
                disabled={locked}
                style={{ 
                  width: "100%", 
                  padding: 10, 
                  borderRadius: 8, 
                  border: "1px solid #e5e7eb", 
                  background: "white",
                  cursor: locked ? "not-allowed" : "pointer"
                }}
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
            disabled={!allSelected || locked}
            style={{ 
              padding: "10px 16px", 
              borderRadius: 8, 
              border: "none", 
              background: (!allSelected || locked) ? "#93c5fd" : "#2563eb", 
              color: "white", 
              cursor: (!allSelected || locked) ? "not-allowed" : "pointer" 
            }}
          >
            Comprobar
          </button>
        </div>
      </form>

      <Feedback feedback={feedback} hintText={hintText} showHint={showHint} />
    </>
  );
}

function Feedback({ feedback, hintText, showHint, locked }) {
  if (!feedback) return null;
  const ok = feedback === "ok";
  
  // Si está bloqueado (tiene comodines), no mostrar feedback de error (se maneja arriba)
  if (feedback === "bad" && locked) return null;
  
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
        flexWrap: "wrap",
      }}
    >
      {ok ? <Check size={18} /> : <X size={18} />}
      <div style={{ fontWeight: 600 }}>
        {ok ? "¡Correcto!" : "Respuesta incorrecta"}
      </div>
      {/* Solo mostrar pista en feedback si es correcto y hay pista activa */}
      {ok && showHint && hintText && (
        <div style={{ color: "#374151", fontWeight: 400, marginLeft: 8 }}>
          — {hintText}
        </div>
      )}
    </div>
  );
}