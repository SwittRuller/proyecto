// src/pages/tareas/renderers/PreguntaRenderer.js
import React, { useEffect, useReducer, useMemo } from "react";
import { X, RotateCcw, Lightbulb, SkipForward, Coins } from "lucide-react";
import { useCourseStructure } from "../../../context/CourseStructureContext";

/* ======================= ESTILOS (layout sin scroll innecesario) ======================= */
const Q_STYLES = (
  <style>{`
  :root{
    --q-bg:#ffffff; --q-ink:#0f172a; --q-dim:#64748b; --q-border:#e5e7eb;
    --q-primary:#4f46e5; --q-primary-2:#7c3aed; --q-danger:#dc2626; --q-warn:#f59e0b;
    --q-shadow:0 6px 22px rgba(0,0,0,.06); --q-shadow-lg:0 12px 40px rgba(0,0,0,.10);
    --q-radius:16px; --q-maxw:900px; --q-measure:70ch;
    --q-head-h: clamp(60px, 12vh, 120px);
    --q-footer-h: clamp(64px, 14vh, 96px);
  }
  .q-enter{ animation:q-enter .18s ease both; }
  @keyframes q-enter{ from{opacity:.0; transform: translateY(6px)} to{opacity:1; transform:none} }

  /* Shell en columna para que el footer se pegue al fondo sin meter scroll fantasma */
  .q-shell{
    margin:0 auto;
    max-width:min(var(--q-maxw),96vw);
    background:var(--q-bg);
    border:1px solid var(--q-border);
    border-radius:var(--q-radius);
    box-shadow:var(--q-shadow);
    color:var(--q-ink);
    overflow:clip;
    display:flex;
    flex-direction:column;
    min-height:70dvh; /* evita scroll superfluo cuando hay poco contenido */
  }

  .q-head{
    padding:14px 14px 10px;
    border-bottom:1px solid var(--q-border);
    background: radial-gradient(520px 220px at -20% -30%, rgba(79,70,229,.06), transparent 70%), var(--q-bg);
  }
  .q-head-inner{ margin:0 auto; max-width:var(--q-measure); display:flex; flex-direction:column; gap:8px; }
  .q-title{ margin:0; font-weight:800; letter-spacing:.2px; font-size: clamp(1.02rem, 0.96rem + 0.6vw, 1.24rem); line-height:1.32; word-break:break-word; }
  .q-sub{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; color:var(--q-dim); font-size:.82rem; font-weight:700; }

  .q-body{ padding:12px 14px 0; flex:1 0 auto; }
  .q-inner{ margin:0 auto; max-width:var(--q-measure); display:flex; flex-direction:column; gap:12px; min-height:0; }

  /* Stage por defecto SIN scroll. Solo scroll cuando lleva la clase .scrollable */
  .q-stage{
    display:flex; flex-direction:column; gap:12px;
    min-height:auto; max-height:none;
    overflow:visible;
    padding-bottom:10px;
    flex:1 0 auto;
  }
  .q-stage.scrollable{
    overflow:auto;
    /* Altura disponible visible sin tapar el footer ni el head */
    max-height: calc(100dvh - var(--q-head-h) - var(--q-footer-h) - 40px);
    /* Evita mostrar la barra si no hace falta (en navegadores que la reservan) */
    scrollbar-gutter: stable both-edges;
  }

  .q-badge-danger{ display:inline-flex; align-items:center; gap:6px; border:1px solid; padding:4px 10px; border-radius:999px; font-weight:800; background:#fff1f2; color:#b91c1c; border-color:#fecaca; }

  .q-toolbar{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:8px; border:1px solid var(--q-border); border-radius:12px; background:#f8fafc; }
  .q-chip{ display:inline-flex; align-items:center; gap:8px; padding:6px 10px; border-radius:10px; border:1px solid var(--q-border); background:#fff; font-size:.86rem; font-weight:800; color:#0b1220; }
  .q-chip.warn{ background:#fef3c7; color:#92400e; border-color:#fde68a; }
  .q-chip.danger{ background:#fee2e2; color:#dc2626; border-color:#fecaca; }

  .q-btn{ display:inline-flex; align-items:center; gap:8px; padding:8px 12px; font-size:.9rem; font-weight:800; border-radius:10px; border:1px solid var(--q-border); background:#fff; color:#0f172a; cursor:pointer; line-height:1.2; transition:transform .12s, box-shadow .15s, background .15s; }
  .q-btn:hover{ transform: translateY(-1px); box-shadow: var(--q-shadow); background:#f8fafc; }
  .q-btn[disabled]{ opacity:.5; cursor:not-allowed; transform:none; }

  .q-media{ margin:4px 0 6px; }
  .q-media figure{ margin:0; }
  .q-media img{ width:100%; max-height:320px; object-fit:contain; border-radius:10px; border:1px solid var(--q-border); box-shadow:0 6px 18px rgba(0,0,0,.06); background:#fff; }
  .q-media figcaption{ font-size:12px; color:#6b7280; margin-top:4px; }

  /* Inputs inteligentes */
  .q-input{ 
    border:1px solid var(--q-border); border-radius:12px; background:#fff; color:var(--q-ink);
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset; transition: box-shadow .15s, border-color .15s, background .15s;
    font-size:1rem; line-height:1.5; padding:10px 12px;
  }
  /* Texto corto: ancho por contenido, sin ocupar toda la fila */
  .q-input--short{ width:auto; min-width: clamp(12ch, 35vw, 40ch); max-width: min(100%, 56ch); }
  /* Inline (completar): aún más compacto por carácter */
  .q-inline-input{ width:auto; min-width:8ch; max-width:28ch; display:inline-block; vertical-align:baseline; }

  .q-optStack{ display:flex; flex-direction:column; gap:10px; }
  .q-optRow{ width:100%; min-height:40px; display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:12px; border:1px solid var(--q-border); background:#fff; transition: background .15s, border-color .15s, transform .05s; }
  .q-optRow:hover{ background:#f8fafc; }
  .q-optRow.selected{ background:#eef2ff; border-color:#c7d2fe; }
  .q-optRow input{ accent-color: var(--q-primary); }
  .q-optLabel{ display:block; flex:1; font-size:.95rem; line-height:1.45; word-break:break-word; }

  .q-optGrid{ display:grid; grid-template-columns: repeat(auto-fit, minmax(144px, 1fr)); gap:10px; }
  .q-pill{ min-height:40px; display:flex; align-items:center; justify-content:center; text-align:center; padding:8px 10px; border-radius:12px; border:1px solid var(--q-border); background:#fff; font-weight:800; font-size:.94rem; transition: background .15s, border-color .15s, transform .05s; cursor:pointer; }
  .q-pill.selected{ background:#eef2ff; border-color:#c7d2fe; }

  .q-alert{ display:flex; flex-wrap:wrap; gap:10px; align-items:flex-start; padding:12px 14px; border:1px solid var(--q-border); border-radius:12px; background:#fff; font-size:.95rem; }
  .q-alert.success{ background:#ecfdf5; border-color:#bbf7d0; color:#065f46; }

  .q-ordList{ list-style:none; padding:0; margin:0; display:flex; flex-direction:column; gap:10px; }
  .q-ordRow{ display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
  .q-ordIndex{ background:#eef2ff; color:#3730a3; padding:4px 8px; border-radius:8px; font-size:.8rem; font-weight:800; min-width:28px; text-align:center; }
  .q-ordBox{ flex:1; min-width:0; border:1px solid var(--q-border); border-radius:10px; background:#fff; padding:12px; font-size:1rem; }
  .q-ordCtl{ display:flex; gap:8px; }
  .q-ordBtn{ padding:8px 12px; border-radius:10px; border:1px solid var(--q-border); background:#fff; font-size:.9rem; cursor:pointer; min-width:36px; }

  .q-pairGrid{ display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:start; }
  .q-pairHead{ font-size:.9rem; font-weight:800; color:#1f2937; }
  .q-pairLeft{ padding:12px; border:1px solid var(--q-border); border-radius:10px; background:#f8fafc; font-size:1rem; color:#1f2937; }
  .q-pairSelect select{ width:100%; padding:8px 10px; border-radius:10px; border:1px solid var(--q-border); background:#fff; font-size:1rem; color:#1f2937; }
  @media(max-width:560px){ .q-pairGrid{ grid-template-columns:1fr; } }

  /* Footer fijo, sin generar scroll extra */
  .q-footer{
    position: sticky; bottom:-1px; z-index:3; margin-top:14px;
    background: linear-gradient(180deg, rgba(255,255,255,.86), rgba(255,255,255,.98) 40%, rgba(255,255,255,1) 100%);
    backdrop-filter: blur(8px); border-top:1px solid var(--q-border);
    padding: 10px 8px calc(10px + env(safe-area-inset-bottom));
  }
  .q-actions{ display:flex; flex-wrap:wrap; gap:10px; justify-content:flex-end; }
  .q-primary{ padding:11px 18px; border-radius:12px; border:0; font-size:.95rem; font-weight:900; cursor:pointer; background: linear-gradient(90deg,var(--q-primary),var(--q-primary-2)); color:#fff; box-shadow:0 10px 24px rgba(99,102,241,.18); }
  .q-pad-bottom{ padding-bottom:8px; }

  .q-modalWrap{ position:fixed; inset:0; background:rgba(0,0,0,.42); display:flex; align-items:center; justify-content:center; z-index:1000; padding:16px; }
  .q-modal{ background:#fff; border-radius:16px; padding:22px; width:min(480px,100%); box-shadow:var(--q-shadow-lg); text-align:center; }
  `}</style>
);

/* ======================= HELPERS ======================= */
const normalize = (s = "") => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const arraysEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function calcularPuntaje(intentosEfectivos, pistas, puntosBase) {
  const factorIntento = intentosEfectivos <= 1 ? 1 : intentosEfectivos === 2 ? 0.7 : 0.5;
  const penalizacionPistas = pistas * 0.2;
  const factor = clamp(factorIntento - penalizacionPistas, 0, 1);
  return Math.round((puntosBase * factor) * 100) / 100;
}

/* ======================= Evaluación ======================= */
function evaluateAnswer(tipo, question, answer) {
  switch (tipo) {
    case "respuesta_corta": {
      const correct = question?.respuesta_correcta?.respuesta ?? "";
      return normalize(answer) === normalize(correct);
    }
    case "seleccion_multiple": {
      const correctIds = (question?.respuesta_correcta?.correctas || []).map(String).sort();
      const chosen = (answer || []).map(String).sort();
      return arraysEqual(correctIds, chosen);
    }
    case "verdadero_falso": {
      const correct = String(question?.respuesta_correcta?.respuesta || "").toLowerCase();
      const chosen = String((answer && answer[0]) || "").toLowerCase();
      return chosen === correct;
    }
    case "completar": {
      const correct = question?.respuesta_correcta?.respuestas || [];
      const user = answer || [];
      if (user.length !== correct.length) return false;
      return user.every((v, i) => normalize(v) === normalize(correct[i] ?? ""));
    }
    case "ordenamiento": {
      const correctOrder = (question?.respuesta_correcta?.orden_correcto || []).map(String);
      const userOrder = (answer || []).map(String);
      return arraysEqual(correctOrder, userOrder);
    }
    case "emparejamiento": {
      const correctPairs = (question?.respuesta_correcta?.pares_correctos || [])
        .map(p => ({ a: String(p.a), b: String(p.b) }));
      const userPairs = Array.isArray(answer)
        ? answer.map(p => ({ a: String(p.a), b: String(p.b) }))
        : Object.entries(answer || {}).map(([a, b]) => ({ a: String(a), b: String(b) }));
      if (userPairs.length !== correctPairs.length) return false;
      const key = (p) => `${p.a}->${p.b}`;
      const setA = new Set(userPairs.map(key));
      const setB = new Set(correctPairs.map(key));
      if (setA.size !== setB.size) return false;
      for (const k of setA) if (!setB.has(k)) return false;
      return true;
    }
    default:
      return false;
  }
}

/* ======================= Respuestas iniciales ======================= */
function blanksCountFor(question) {
  const texto = question?.opciones?.texto_con_espacios || "";
  const blocks = texto.split("_____");
  const provided = question?.opciones?.numero_espacios || 0;
  const desdeTexto = Math.max(0, blocks.length - 1);
  const desdeRespuesta = (question?.respuesta_correcta?.respuestas || []).length;
  return Math.max(provided, desdeTexto, desdeRespuesta);
}
function initialAnswerFor(tipo, question) {
  switch (tipo) {
    case "respuesta_corta": return "";
    case "seleccion_multiple": return [];
    case "verdadero_falso": return [];
    case "completar": return Array.from({ length: blanksCountFor(question) }, () => "");
    case "ordenamiento": {
      const opciones = (question?.opciones?.opciones || []).map(o => String(o.id));
      return opciones;
    }
    case "emparejamiento": {
      const colA = question?.opciones?.columna_a || [];
      return Object.fromEntries(colA.map(a => [String(a.id), ""]));
    }
    default: return null;
  }
}
function isComplete(tipo, question, answer) {
  switch (tipo) {
    case "respuesta_corta": return Boolean(String(answer || "").trim());
    case "seleccion_multiple": return Array.isArray(answer) && answer.length > 0;
    case "verdadero_falso": return Array.isArray(answer) && answer.length === 1;
    case "completar": return Array.isArray(answer) && answer.length === blanksCountFor(question) && answer.every(a => String(a).trim());
    case "ordenamiento": return Array.isArray(answer) && answer.length >= 1;
    case "emparejamiento": {
      const values = Array.isArray(answer) ? answer.map(p => p.b) : Object.values(answer || {});
      return values.length > 0 && values.every(v => v !== "" && v != null);
    }
    default: return false;
  }
}

/* ======================= REDUCER ======================= */
const INIT = "INIT", ANSWER_CHANGE = "ANSWER_CHANGE", SHOW_HINT = "SHOW_HINT", LOCK = "LOCK", MODAL = "MODAL", ATTEMPT = "ATTEMPT";
function reducer(state, action) {
  switch (action.type) {
    case INIT:
      return {
        ...state,
        questionKey: action.questionKey,
        tipo: action.tipo,
        puntos: action.puntos,
        hintText: action.hintText,
        hasExplicacion: action.hasExplicacion,
        media: action.media,
        intentos: 0,
        pistas: 0,
        mostrarPista: false,
        locked: false,
        showRetry: false,
        answer: action.initialAnswer,
        complete: isComplete(action.tipo, action.question, action.initialAnswer),
        modals: { saltarBloqueado: false, incorrect: false },
      };
    case ANSWER_CHANGE: {
      const newComplete = isComplete(state.tipo, action.question, action.value);
      const changed = JSON.stringify(action.value) !== JSON.stringify(state.answer);
      return {
        ...state,
        answer: action.value,
        complete: newComplete,
        locked: changed ? false : state.locked,
        showRetry: changed ? false : state.showRetry,
        modals: changed ? { ...state.modals, incorrect: false } : state.modals,
      };
    }
    case SHOW_HINT: return { ...state, mostrarPista: true, pistas: state.pistas + 1, locked: false, showRetry: false };
    case LOCK: return { ...state, locked: true, showRetry: true };
    case MODAL: return { ...state, modals: { ...state.modals, [action.name]: action.open } };
    case ATTEMPT: return { ...state, intentos: (state.intentos || 0) + 1 };
    default: return state;
  }
}
function usePreguntaReducer(seed) { return useReducer(reducer, { ...seed, modals: { saltarBloqueado: false, incorrect: false } }); }

/* ======================= UI ======================= */
const FooterActions = ({ onPrimary, primaryDisabled, onSkip, primaryLabel = "Comprobar", tip }) => (
  <div className="q-footer">
    <div className="q-actions">
      <button type="button" className="q-btn" onClick={onSkip} title="Saltar esta actividad">
        <SkipForward size={16} /> Saltar
      </button>
      <button type="button" className="q-primary" disabled={primaryDisabled} onClick={onPrimary}>
        {primaryLabel}
      </button>
    </div>
    {tip ? <div style={{ marginTop: 6, fontSize: '.82rem', color: '#6b7280' }}>{tip}</div> : null}
  </div>
);

function Media({ media, toAbsoluteUrl }) {
  if (!media?.type || !media?.url) return null;
  const abs = toAbsoluteUrl(media.url);
  if (!abs) return null;
  if (media.type === "image") {
    return (
      <div className="q-media">
        <figure>
          <img src={abs} alt={media.alt || "Imagen"} />
          {media.caption ? <figcaption>{media.caption}</figcaption> : null}
        </figure>
      </div>
    );
  }
  if (media.type === "audio") {
    return (
      <div className="q-media">
        <figure>
          <audio controls src={abs} style={{ width: "100%" }} />
          {media.caption ? <figcaption>{media.caption}</figcaption> : null}
        </figure>
      </div>
    );
  }
  return null;
}
const BaseModal = ({ open, children }) => !open ? null : (
  <div className="q-modalWrap"><div className="q-modal">{children}</div></div>
);

function Toolbar({ comodines, allowHint, showRetry, onPista, onReintentar }) {
  const sinComodines = comodines <= 0;
  return (
    <div className="q-toolbar">
      <span className={`q-chip ${sinComodines ? "danger" : comodines === 1 ? "warn" : ""}`}>
        Comodines: <b>{comodines}</b>
      </span>
      {allowHint && (
        <button onClick={onPista} className="q-btn" disabled={sinComodines} title={sinComodines ? "No hay comodines" : "Mostrar pista"}>
          <Lightbulb size={16} /> Pista
        </button>
      )}
      {showRetry && (
        <button onClick={onReintentar} className="q-btn" disabled={sinComodines} title={sinComodines ? "No hay comodines" : "Reintentar"}>
          <RotateCcw size={16} /> Reintentar
        </button>
      )}
    </div>
  );
}

/* ======================= COMPONENTE ======================= */
export default function PreguntaRenderer({ question, onResult, controls }) {
  const { toAbsoluteUrl } = useCourseStructure();

  const tipo = question?.tipo_pregunta || "respuesta_corta";
  const titulo = question?.pregunta || question?.nombre || "Pregunta";
  const puntos = Number(question?.puntos ?? 1) || 1;
  const hintText = question?.pista || question?.opciones?.pista || question?.explicacion || question?.respuesta_correcta?.explicacion || "";
  const hasExplicacion = Boolean(String(hintText || "").trim());
  const media = question?.media || question?.opciones?.media || null;
  const questionKey = `${question?.id || "q"}::${tipo}`;

  const { estado, consume } = controls;
  const comodines = estado.comodines;
  const sinGanancias = estado.sinGanancias;
  const bloqueadoGlobal = estado.bloqueadoGlobal;

  const [state, dispatch] = usePreguntaReducer({});
  useEffect(() => {
    dispatch({
      type: INIT,
      questionKey, tipo, puntos, hintText, hasExplicacion, media, question,
      initialAnswer: initialAnswerFor(tipo, question),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionKey]);

  /* === Heurística: solo activar scroll del stage si hace falta === */
  const needsScroll = useMemo(() => {
    const optsLen = question?.opciones?.opciones?.length || 0;
    const colALen = question?.opciones?.columna_a?.length || 0;
    const colBLen = question?.opciones?.columna_b?.length || 0;
    const textoLen = (question?.opciones?.texto_con_espacios || "").length;
    const hasMedia = !!media;

    if (tipo === "seleccion_multiple" && optsLen > 8) return true;
    if (tipo === "emparejamiento" && (colALen > 6 || colBLen > 6)) return true;
    if (tipo === "ordenamiento" && optsLen > 7) return true;
    if (tipo === "completar" && (textoLen > 500)) return true;
    if (hasMedia) return true; // imágenes grandes pueden empujar el layout
    return false;
  }, [tipo, question, media]);

  async function pedirPista() {
    if (!hasExplicacion) return;
    await consume("pista");
    dispatch({ type: SHOW_HINT });
  }
  async function reintentar() {
    const res = await controls.retry();
    if (res?.ok) {
      // (opcional) cerrar modal de incorrecto si seguía abierto
      dispatch({ type: MODAL, name: "incorrect", open: false });
      // Reinicio de la pregunta (ya lo haces) con nueva "seed"
      dispatch({
        type: INIT,
        questionKey: `${questionKey}::retry::${Date.now()}`,
        tipo, puntos, hintText, hasExplicacion, media, question,
        initialAnswer: initialAnswerFor(tipo, question),
      });
    }
  }

  function handleSaltar() {
    if (state.locked && comodines > 0) {
      dispatch({ type: MODAL, name: "saltarBloqueado", open: true });
      return;
    }
    controls.skip({ locked: state.locked });
  }
  function confirmarSaltar() {
    dispatch({ type: MODAL, name: "saltarBloqueado", open: false });
    controls.skip({ locked: true, confirmed: true });
  }

  function handleCheck() {
    if (!state.complete) return;
    if (state.locked) { // sigue bloqueado hasta que cambie algo
      dispatch({ type: MODAL, name: "incorrect", open: true });
      return;
    }
    const correcto = evaluateAnswer(tipo, question, state.answer);
    dispatch({ type: ATTEMPT });

    if (!correcto) {
      // vidas actuales antes de consumir por el fallo
      const vidasActuales = Number(controls?.estado?.vidas ?? 0);
      // tras este fallo, perderás una vida (lo hace controls.loseLife() en el padre)
      const vidasLuegoDelFallo = vidasActuales - 1;

      // Solo bloquea si te quedas sin vidas después del fallo,
      // o si ya existe un bloqueo global
      const debeBloquear =
        (vidasLuegoDelFallo <= 0) || Boolean(bloqueadoGlobal);

      if (debeBloquear) {
        dispatch({ type: LOCK });
      }
      dispatch({ type: MODAL, name: "incorrect", open: true });
    }

    const intentos = (state.intentos || 0) + 1;
    const puntos_obtenidos = correcto && !sinGanancias
      ? calcularPuntaje(intentos, state.pistas, puntos)
      : 0;

    const meta = {
      explicacion: hasExplicacion ? hintText : "",
      scoring: {
        correcto, intentos, pistas_usadas: state.pistas, tiempo_usado: null,
        puntos_base: puntos, puntos_obtenidos, por_tiempo: false, sin_ganancias: sinGanancias,
      },
      comodines_restantes: comodines,
      sin_comodines: comodines <= 0,
      puede_ganar_coins: !sinGanancias && correcto,
      bloqueado_global: bloqueadoGlobal,
      tipo_pregunta: question?.tipo_pregunta || "",
    };

    onResult?.({ correct: correcto, answer: state.answer, meta });
  }

  return (
    <>
      {Q_STYLES}
      <div className="q-shell q-enter">
        <div className="q-head">
          <div className="q-head-inner">
            <h3 className="q-title">{titulo}</h3>
            <div className="q-sub">
              {sinGanancias && <span className="q-badge-danger"><Coins size={14} /> Sin UTM Coins</span>}
            </div>
          </div>
        </div>

        <div className="q-body">
          <div className="q-inner">
            <div className={`q-stage ${needsScroll ? "scrollable" : ""}`}>
              <Toolbar
                comodines={comodines}
                allowHint={hasExplicacion}
                showRetry={state.showRetry}
                onPista={pedirPista}
                onReintentar={reintentar}
              />

              {bloqueadoGlobal && comodines > 0 && (
                <div className="q-alert" style={{ background: "#fff1f2", borderColor: "#fecaca", color: "#991b1b" }}>
                  <b>🔒 Todas las preguntas están bloqueadas.</b>&nbsp;Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear la tarea.
                </div>
              )}

              {state.mostrarPista && hasExplicacion && (
                <div className="q-alert success">
                  <Lightbulb size={16} /> <div><b>Pista:</b> {hintText}</div>
                </div>
              )}

              {media ? <Media media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}
              <QuestionBody
                tipo={tipo}
                question={question}
                value={state.answer}
                onChange={(val) => dispatch({ type: ANSWER_CHANGE, value: val, question })}
                disabled={state.locked || bloqueadoGlobal}
                showHint={state.mostrarPista}
                hintText={hintText}
              />
            </div>

            <FooterActions
              onPrimary={handleCheck}
              primaryDisabled={!state.complete || state.locked}
              onSkip={handleSaltar}
            />
            <div className="q-pad-bottom" />
          </div>
        </div>
      </div>

      {/* ===== Modales ===== */}
      <BaseModal open={state.modals?.saltarBloqueado}>
        <div style={{ fontSize: 44, marginBottom: 10 }}>⚠️</div>
        <div style={{ fontSize: "1.05rem", fontWeight: 900, marginBottom: 8, color: "#b91c1c" }}>¿Saltar pregunta bloqueada?</div>
        <p style={{ marginBottom: 16, color: "#374151" }}>
          Si saltas esta pregunta mientras está bloqueada, <b>todas las preguntas</b> quedarán bloqueadas hasta que uses un comodín.
        </p>
        <div style={{ background: "#dbeafe", padding: 12, borderRadius: 8, marginBottom: 18, border: "1px solid #3b82f6", fontSize: 13, lineHeight: 1.5, color: "#1e40af" }}>
          💡 <b>Tip:</b> Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear sin afectar el resto.
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <button onClick={() => dispatch({ type: MODAL, name: "saltarBloqueado", open: false })} className="q-btn">Cancelar</button>
          <button onClick={confirmarSaltar} className="q-primary" style={{ background: "#dc2626", boxShadow: "none" }}>
            Saltar y bloquear todo
          </button>
        </div>
      </BaseModal>

      <BaseModal open={state.modals?.incorrect}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", width: 64, height: 64, borderRadius: "999px", background: "#fee2e2", color: "#b91c1c", margin: "0 auto 12px" }}>
          <X size={34} />
        </div>
        <div style={{ fontWeight: 900, fontSize: "1.05rem", color: "#b91c1c", marginBottom: 6 }}>
          Respuesta incorrecta
        </div>
        <p style={{ color: "#374151", marginBottom: 14 }}>
          Tu intento no es correcto. Puedes <b>revisar la pista</b> o <b>reintentar</b> usando un comodín. Si cambias tu respuesta, se <b>desbloqueará</b> y podrás comprobar de nuevo.
        </p>
        {state.mostrarPista && (
          <div className="q-alert success" style={{ marginBottom: 12 }}>
            <Lightbulb size={16} /> <div><b>Pista:</b> {hintText}</div>
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
          <button onClick={() => dispatch({ type: MODAL, name: "incorrect", open: false })} className="q-btn">
            Entendido
          </button>
        </div>
      </BaseModal>
    </>
  );
}

/* ======================= QuestionBody y tipos ======================= */
function QuestionBody({ tipo, question, value, onChange, disabled, showHint, hintText }) {
  switch (tipo) {
    case "respuesta_corta":
      return <RespuestaCorta value={value} onChange={onChange} disabled={disabled} onEnterCheckHint={showHint ? hintText : ""} />;
    case "seleccion_multiple":
      return <SeleccionOpciones question={question} value={value} onChange={onChange} disabled={disabled} />;
    case "verdadero_falso": {
      const vfQ = { ...question, opciones: { opciones: [{ id: "verdadero", texto: "Verdadero" }, { id: "falso", texto: "Falso" }] } };
      return <SeleccionOpciones question={vfQ} value={value} onChange={onChange} disabled={disabled} forceSingle />;
    }
    case "completar":
      return <Completar question={question} value={value} onChange={onChange} disabled={disabled} showHint={showHint} hintText={hintText} />;
    case "ordenamiento":
      return <Ordenamiento question={question} value={value} onChange={onChange} disabled={disabled} />;
    case "emparejamiento":
      return <Emparejamiento question={question} value={value} onChange={onChange} disabled={disabled} />;
    default:
      return null;
  }
}

/* === Presentacionales === */
function RespuestaCorta({ value, onChange, disabled, onEnterCheckHint }) {
  return (
    <>
      <input
        className="q-input q-input--short"
        type="text"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Escribe tu respuesta…"
        disabled={disabled}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      />
      {onEnterCheckHint ? <div className="q-alert success" style={{ marginTop: 8 }}><Lightbulb size={16} /> <b>Tip:</b> {onEnterCheckHint}</div> : null}
    </>
  );
}

function SeleccionOpciones({ question, value, onChange, disabled, forceSingle = false }) {
  const opciones = question?.opciones?.opciones || [];
  const isSingle = forceSingle || (question?.respuesta_correcta?.correctas || []).length === 1;
  const compact = opciones.length <= 4 && Math.max(0, ...opciones.map(o => String(o.texto ?? "").length)) <= 12;
  const name = `opts-${question?.id || "q"}`;

  const toggle = (id) => {
    if (isSingle) onChange([id]);
    else {
      const has = (value || []).includes(id);
      onChange(has ? (value || []).filter(x => x !== id) : [...(value || []), id]);
    }
  };

  return (
    <div className="q-optStack" style={{ opacity: disabled ? .55 : 1 }}>
      {compact ? (
        <div className="q-optGrid">
          {opciones.map(op => (
            <button
              key={op.id}
              type="button"
              className={`q-pill ${(value || []).includes(op.id) ? "selected" : ""}`}
              aria-pressed={(value || []).includes(op.id)}
              onClick={() => !disabled && toggle(op.id)}
              disabled={disabled}
            >
              <input type={isSingle ? "radio" : "checkbox"} name={name} checked={(value || []).includes(op.id)} readOnly hidden />
              <span className="q-optLabel">{op.texto}</span>
            </button>
          ))}
        </div>
      ) : (
        opciones.map(op => (
          <label key={op.id} className={`q-optRow ${(value || []).includes(op.id) ? "selected" : ""}`} style={{ cursor: disabled ? "not-allowed" : "pointer" }}>
            <input
              type={isSingle ? "radio" : "checkbox"}
              name={name}
              checked={(value || []).includes(op.id)}
              onChange={() => !disabled && toggle(op.id)}
              disabled={disabled}
            />
            <span className="q-optLabel">{op.texto}</span>
          </label>
        ))
      )}
    </div>
  );
}

function Completar({ question, value, onChange, disabled, showHint, hintText }) {
  const texto = question?.opciones?.texto_con_espacios || "";
  const correct = question?.respuesta_correcta?.respuestas || [];
  const blocks = useMemo(() => texto.split("_____"), [texto]);
  const blanks = value?.length || 0;

  return (
    <>
      <div style={{ marginBottom: 4, color: "#374151", opacity: disabled ? 0.55 : 1, lineHeight: 1.7 }}>
        {blocks.map((chunk, i) => (
          <React.Fragment key={i}>
            <span style={{ fontSize: ".95rem" }}>{chunk}</span>
            {i < blanks && (
              <input
                className="q-input q-inline-input"
                style={{ margin: "0 6px 8px" }}
                type="text"
                value={value[i] || ""}
                size={Math.max(6, Math.min(24, (correct[i]?.length || 10)))}  /* ancho por caracteres */
                onChange={(e) => !disabled && onChange(value.map((x, idx) => idx === i ? e.target.value : x))}
                disabled={disabled}
                placeholder={`#${i + 1}`}
              />
            )}
          </React.Fragment>
        ))}
      </div>
      {showHint && hintText ? (
        <div className="q-alert success"><Lightbulb size={16} /> <div><b>Pista:</b> {hintText}</div></div>
      ) : null}
    </>
  );
}

function Ordenamiento({ question, value, onChange, disabled }) {
  const mapTexto = useMemo(() => {
    const opciones = (question?.opciones?.opciones || []);
    return Object.fromEntries(opciones.map(o => [String(o.id), o.texto]));
  }, [question]);
  const move = (idx, dir) => {
    if (disabled) return;
    const ni = idx + dir;
    if (ni < 0 || ni >= value.length) return;
    const arr = [...value];
    const [el] = arr.splice(idx, 1);
    arr.splice(ni, 0, el);
    onChange(arr);
  };
  return (
    <ul className="q-ordList" style={{ opacity: disabled ? .55 : 1 }}>
      {value.map((id, index) => (
        <li key={id} className="q-ordRow">
          <div className="q-ordIndex">#{index + 1}</div>
          <div className="q-ordBox">{mapTexto[String(id)]}</div>
          <div className="q-ordCtl">
            <button type="button" className="q-ordBtn" onClick={() => move(index, -1)} disabled={disabled}>↑</button>
            <button type="button" className="q-ordBtn" onClick={() => move(index, +1)} disabled={disabled}>↓</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Emparejamiento({ question, value, onChange, disabled }) {
  const colA = question?.opciones?.columna_a || [];
  const colB = question?.opciones?.columna_b || [];
  const [bOptions, setBOptions] = React.useState(() => shuffle(colB));
  useEffect(() => { setBOptions(shuffle(colB)); }, [colB]);
  return (
    <div className="q-pairGrid" style={{ opacity: disabled ? .55 : 1 }}>
      <div className="q-pairHead">Columna A</div>
      <div className="q-pairHead">Columna B</div>
      {colA.map(a => (
        <React.Fragment key={a.id}>
          <div className="q-pairLeft">{a.texto}</div>
          <div className="q-pairSelect">
            <select
              value={value[String(a.id)] || ""}
              onChange={(e) => !disabled && onChange({ ...value, [String(a.id)]: e.target.value })}
              disabled={disabled}
            >
              <option value="">Selecciona…</option>
              {bOptions.map(b => <option key={b.id} value={b.id}>{b.texto}</option>)}
            </select>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
function shuffle(arr) { const s = [...arr]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[s[i], s[j]] = [s[j], s[i]] } return s; }
