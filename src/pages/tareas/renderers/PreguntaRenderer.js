// src/pages/tareas/renderers/PreguntaRenderer.js
import React, { useMemo, useState, useEffect } from "react";
import { Check, X, RotateCcw, Lightbulb, SkipForward, Coins } from "lucide-react";
import { useCourseStructure } from "../../../context/CourseStructureContext";
import { useFuncion } from "../../../context/FuncionContext";

/* === Estilos gamificados adaptados al tema claro del aula ===
   Cambios clave:
   - Cabecera nueva con badge "Sin UTM Coins" (pill roja, más bonito)
   - .gami-panel ya no hace overflow:hidden para no recortar modales
   - Los modales se renderizan FUERA del panel para que en móvil sean fullscreen
*/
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
    --gami-blue-main:#0f5fb8;
    --gami-radius:14px;
  }

  .gami-enter{
    animation:gami-enter .25s ease both;
  }
  @keyframes gami-enter{
    from{opacity:0; transform: translateY(6px)}
    to{opacity:1; transform:none}
  }

  /* Panel contenedor de la pregunta */
  .gami-panel{
    position:relative;
    display:flex;
    flex-direction:column;
    border:1px solid var(--gami-border);
    border-radius: var(--gami-radius);
    box-shadow: var(--gami-shadow);
    background:
      radial-gradient(500px 200px at -10% -20%, rgba(15,95,184,0.07), transparent 70%),
      var(--gami-bg-card);
    color:var(--gami-text);
    padding:16px;
    min-width:0;
    min-height:0;

    /* Antes: overflow:hidden -> cortaba modales en móvil.
       Ahora visible para que no se "meta" el modal dentro del panel */
    overflow:visible;

    max-height:70vh;
  }

  /* HEADER PREGUNTA NUEVO */
  .gami-headlineWrap{
    display:flex;
    flex-direction:column;
    gap:4px;
    margin-bottom:8px;
  }
  @media(min-width:480px){
    .gami-headlineWrap{
      flex-direction:row;
      justify-content:space-between;
      align-items:flex-start;
      flex-wrap:wrap;
    }
  }

  .gami-qTitle{
    margin:0;
    font-weight:700;
    font-size:1rem;
    line-height:1.3;
    color:var(--gami-text);
    word-break:break-word;
  }

  .gami-subRow{
    display:flex;
    flex-wrap:wrap;
    align-items:center;
    gap:8px;
    font-size:.8rem;
    font-weight:500;
    line-height:1.3;
    color:var(--gami-dim);
  }

  .gami-noCoinsBadge{
    display:inline-flex;
    align-items:center;
    gap:4px;
    border-radius:9999px;
    background:#fff1f2;
    border:1px solid #fecaca;
    color:#dc2626;
    font-size:.7rem;
    font-weight:600;
    padding:4px 8px;
    line-height:1.2;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
  }

  /* cuerpo scrolleable dentro del panel para preguntas largas */
  .gami-body{
    flex:1;
    min-height:0;
    overflow:auto;
    padding-right:4px;
  }

  /* Controles arriba (comodines / pista / reintentar / saltar) */
  .gami-header-row{
    margin-bottom:12px;
  }
  .gami-chip{
    display:inline-flex;
    align-items:center;
    gap:6px;
    padding:6px 10px;
    border-radius:10px;
    font-size:.8rem;
    font-weight:600;
    border:1px solid var(--gami-border);
    background:#f8fafc;
    color:var(--gami-text);
  }
  .gami-chip.warn{
    background:#fef3c7;
    color:#92400e;
    border-color:#fde68a;
  }
  .gami-chip.danger{
    background:#fee2e2;
    color:#dc2626;
    border-color:#fecaca;
  }

  .gami-actions-row{
    display:flex;
    flex-wrap:wrap;
    gap:8px;
    align-items:center;
  }

  .gami-btn{
    display:inline-flex;
    align-items:center;
    gap:6px;
    padding:8px 12px;
    font-size:.8rem;
    font-weight:600;
    border-radius:10px;
    border:1px solid var(--gami-border);
    background:#fff;
    color:var(--gami-text);
    cursor:pointer;
    line-height:1.2;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
    transition:transform .12s ease, box-shadow .15s ease, background .15s ease;
  }
  .gami-btn:hover{
    transform: translateY(-1px);
    box-shadow: var(--gami-shadow-hover);
    background:#f8fafc;
  }
  .gami-btn[disabled],
  .gami-btn.disabled{
    opacity:.5;
    cursor:not-allowed;
    transform:none;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
  }

  .gami-btn.solid-warn{
    background:var(--gami-warn);
    color:#fff;
    border:1px solid var(--gami-warn);
    box-shadow:0 10px 24px rgba(14,165,233,.18);
  }

  /* Alertas internas (pista, error, bloqueo) */
  .gami-alert{
    display:flex;
    flex-wrap:wrap;
    align-items:flex-start;
    gap:8px;
    padding:12px 14px;
    border-radius:12px;
    border:1px solid var(--gami-border);
    background:#fff;
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
    margin-bottom:12px;
    font-size:.85rem;
    line-height:1.4;
  }
  .gami-alert.success{
    background:#ecfdf5;
    border-color:#bbf7d0;
    color:#065f46;
  }
  .gami-alert.error{
    background:#fff1f2;
    border-color:#fecaca;
    color:#991b1b;
  }
  .gami-alert.warn{
    background:#fff7ed;
    border-color:#fed7aa;
    color:#9a3412;
  }

  /* Inputs base */
  .gami-input,
  .gami-optionRow{
    width:100%;
    border:1px solid var(--gami-border);
    border-radius:10px;
    background:#fff;
    color:var(--gami-text);
    box-shadow:0 1px 2px rgba(0,0,0,.04) inset;
    transition: box-shadow .15s ease,border-color .15s ease,background .15s ease;
    font-size:.9rem;
    line-height:1.4;
  }
  .gami-input:focus{
    outline:none;
    border-color:#4f46e5;
    box-shadow:0 0 0 3px rgba(79,70,229,.2);
    background:#fff;
  }

  .gami-optionRow{
    display:flex;
    align-items:flex-start;
    gap:8px;
    padding:10px 12px;
  }

  .gami-optionRow.selected{
    background:#eef2ff;
    border-color:#c7d2fe;
    color:#1e1e2f;
  }

  .gami-radioWrap{
    display:flex;
    align-items:center;
    gap:8px;
  }

  .vf-wrap{
    display:flex;
    flex-wrap:wrap;
    gap:12px;
  }

  /* Pequeños headers */
  .gami-block-label{
    font-weight:600;
    color:var(--gami-text);
    font-size:.8rem;
    margin-bottom:4px;
  }

  /* Feedback correcto / incorrecto */
  .gami-feedbackBox{
    margin-top:12px;
    padding:10px 12px;
    border-radius:10px;
    border:1px solid;
    display:flex;
    flex-wrap:wrap;
    align-items:center;
    gap:8px;
    font-size:.85rem;
    line-height:1.4;
    font-weight:500;
  }
  .gami-feedback-ok{
    background:#ecfdf5;
    border-color:#86efac;
    color:#166534;
  }
  .gami-feedback-bad{
    background:#fff1f2;
    border-color:#fecaca;
    color:#991b1b;
  }
  .gami-feedback-hint{
    color:#374151;
    font-weight:400;
  }

  /* Ordenamiento y emparejamiento */
  .ord-list{
    list-style:none;
    padding:0;
    margin:0;
    display:flex;
    flex-direction:column;
    gap:8px;
  }
  .ord-itemRow{
    display:flex;
    flex-wrap:wrap;
    align-items:center;
    gap:8px;
  }
  .ord-indexPill{
    background:#eef2ff;
    color:#3730a3;
    padding:4px 8px;
    border-radius:6px;
    font-size:.7rem;
    font-weight:600;
    min-width:28px;
    text-align:center;
  }
  .ord-box{
    flex:1;
    min-width:0;
    border:1px solid var(--gami-border);
    border-radius:8px;
    background:#fff;
    padding:10px;
    font-size:.9rem;
    line-height:1.4;
    color:var(--gami-text);
  }
  .ord-moveGroup{
    display:flex;
    gap:6px;
  }
  .ord-btnMove{
    padding:6px 10px;
    border-radius:8px;
    border:1px solid var(--gami-border);
    background:#fff;
    font-size:.8rem;
    line-height:1;
    cursor:pointer;
    min-width:34px;
    text-align:center;
  }
  .ord-btnMove:disabled{
    opacity:.4;
    cursor:not-allowed;
  }

  .emp-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:12px;
    align-items:start;
  }
  .emp-colA,
  .emp-colB{
    font-size:.8rem;
    font-weight:600;
    color:#1f2937;
  }
  .emp-boxA{
    padding:10px;
    border:1px solid var(--gami-border);
    border-radius:8px;
    background:#f8fafc;
    font-size:.9rem;
    line-height:1.4;
    color:#1f2937;
  }
  .emp-selectWrap select{
    width:100%;
    padding:10px;
    border-radius:8px;
    border:1px solid var(--gami-border);
    background:#fff;
    font-size:.9rem;
    line-height:1.4;
    color:#1f2937;
  }

  /* Botones de "Comprobar" */
  .gami-submitRow{
    margin-top:12px;
    display:flex;
    flex-wrap:wrap;
    gap:8px;
  }
  .gami-submitBtn{
    padding:10px 16px;
    border-radius:10px;
    border:0;
    font-size:.85rem;
    line-height:1.2;
    font-weight:600;
    cursor:pointer;
    background: linear-gradient(90deg,var(--gami-primary),var(--gami-primary-2));
    color:#fff;
    box-shadow:0 10px 24px rgba(99,102,241,.18);
  }
  .gami-submitBtn[disabled]{
    background:#93c5fd;
    cursor:not-allowed;
    filter:grayscale(.4);
    opacity:.6;
  }

  /* Bloqueos / mensajes especiales */
  .gami-locked-block{
    border:1px solid #fecaca;
    background:#fff1f2;
    border-radius:12px;
    padding:12px;
    color:#991b1b;
    font-size:.85rem;
    font-weight:500;
    line-height:1.4;
    display:flex;
    gap:8px;
    margin-bottom:12px;
  }
  .gami-locked-global{
    border:1px solid #fecaca;
    background:#fff1f2;
    border-radius:12px;
    padding:12px;
    color:#991b1b;
    font-size:.85rem;
    font-weight:500;
    line-height:1.4;
    margin-bottom:12px;
  }
  .gami-locked-global-title{
    font-weight:700;
    margin-bottom:4px;
    display:flex;
    align-items:center;
    gap:6px;
    color:#991b1b;
  }
  .gami-locked-global-sub{
    font-size:.8rem;
    color:#991b1b;
  }

  /* MODALES (re-uso tu estilo inline pero armonizamos fuentes) */
  .comodin-modal-title{
    font-size:1rem;
    font-weight:700;
    margin-bottom:8px;
    color:#dc2626;
    text-align:center;
  }
  .comodin-modal-desc{
    font-size:.9rem;
    line-height:1.5;
    color:#4b5563;
    text-align:center;
  }

  /* RESPONSIVE */
  @media (max-width: 480px){
    .gami-panel{
      max-height:none;
      border-radius:12px;
      padding:14px;
    }
    .gami-body{
      max-height:60vh;
    }
    .emp-grid{
      grid-template-columns:1fr;
    }
  }
  `}</style>
);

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
function chip() { return { background: "#f8fafc", padding: "6px 10px", borderRadius: 10, fontSize: 13, border: "1px solid #e5e7eb", fontWeight: 600, color: "#0f172a" }; }
function btn(bg = "#fff", color = "#0f172a") {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: bg,
    color,
    padding: "8px 12px",
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600,
    lineHeight: 1.2
  };
}

/* ===== media ===== */
function RenderMedia({ media, toAbsoluteUrl }) {
  if (!media?.type || !media?.url) return null;
  const abs = toAbsoluteUrl(media.url);
  if (!abs) return null;
  if (media.type === "image") {
    return (
      <figure style={{ margin: "6px 0 12px 0" }}>
        <img
          src={abs}
          alt={media.alt || "Imagen"}
          style={{
            maxWidth: "100%",
            borderRadius: 8,
            border: "1px solid #e5e7eb",
            boxShadow: "0 4px 16px rgba(0,0,0,.06)",
          }}
        />
        {media.caption ? (
          <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
            {media.caption}
          </figcaption>
        ) : null}
      </figure>
    );
  }
  if (media.type === "audio") {
    return (
      <figure style={{ margin: "6px 0 12px 0" }}>
        <audio controls src={abs} style={{ width: "100%" }} />
        {media.caption ? (
          <figcaption style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
            {media.caption}
          </figcaption>
        ) : null}
      </figure>
    );
  }
  return null;
}

/* ===== Modales ===== */
function SaltarBloqueadoModal({ open, onClose, onConfirm }) {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
    }}>
      <div style={{
        background: "white", borderRadius: 16, padding: 24,
        width: "min(480px,100%)",
        boxShadow: "0 20px 50px rgba(0,0,0,0.3)", textAlign: "center",
        maxWidth: "480px"
      }}>
        <div style={{ fontSize: 44, marginBottom: 16 }}>⚠️</div>
        <div className="comodin-modal-title">
          ¿Saltar pregunta bloqueada?
        </div>
        <p className="comodin-modal-desc" style={{ marginBottom: 20 }}>
          Si saltas esta pregunta mientras está bloqueada,
          <b> todas las preguntas de la tarea quedarán bloqueadas </b>
          hasta que uses un comodín.
        </p>
        <div style={{
          background: "#dbeafe",
          padding: "12px",
          borderRadius: 8,
          marginBottom: 20,
          border: "1px solid #3b82f6",
          fontSize: 13,
          lineHeight: 1.5,
          color: "#1e40af",
          fontWeight: 500,
          textAlign: "left"
        }}>
          💡 <b>Recomendación:</b> Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear
          esta pregunta sin afectar las demás.
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
          <button
            onClick={onClose}
            style={{
              ...btn("#fff", "#374151"),
              padding: "10px 20px",
            }}
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: "10px 20px",
              borderRadius: 10,
              background: "#dc2626",
              color: "#fff",
              fontWeight: 600,
              border: "0",
              cursor: "pointer",
              fontSize: 14,
              lineHeight: 1.2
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
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
    }}>
      <div style={{
        background: "white", borderRadius: 16, padding: 24,
        width: "min(420px,100%)",
        boxShadow: "0 12px 36px rgba(0,0,0,0.2)", textAlign: "center",
        maxWidth: "420px"
      }}>
        <div className="comodin-modal-title" style={{ color: "#dc2626", marginBottom: 12 }}>
          ⚠️ Comodines agotados
        </div>
        <p className="comodin-modal-desc" style={{ marginBottom: 16 }}>
          Has consumido tus 3 comodines para esta tarea.
          <b> Pista </b> y <b> Reintentar </b> quedan bloqueados.
        </p>

        <div style={{
          background: "#fef3c7",
          padding: "12px",
          borderRadius: 8,
          marginBottom: 16,
          border: "1px solid #f59e0b",
          color: "#92400e",
          fontSize: 14,
          fontWeight: 500,
          display: "flex",
          alignItems: "center",
          gap: 8,
          justifyContent: "center"
        }}>
          <Coins size={18} />
          <span>Sin posibilidad de ganar UTM Coins</span>
        </div>

        <button
          onClick={onClose}
          style={{
            ...btn("#111827", "#fff"),
            background: "#111827",
            border: "1px solid #111827",
            fontWeight: 600
          }}
        >
          Continuar tarea
        </button>
      </div>
    </div>
  );
}

function SinGananciasModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
    }}>
      <div style={{
        background: "white", borderRadius: 16, padding: 24,
        width: "min(480px,100%)",
        boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
        textAlign: "center",
        maxWidth: "480px"
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🪙</div>
        <div className="comodin-modal-title" style={{ color: "#dc2626" }}>
          Sin UTM Coins para esta tarea
        </div>
        <p className="comodin-modal-desc" style={{ marginBottom: 20 }}>
          Has agotado tus 3 comodines.
          Puedes continuar completando la tarea normalmente,
          pero <b>no ganarás UTM Coins</b> por las respuestas correctas.
        </p>
        <div style={{
          background: "#fef3c7",
          padding: "16px",
          borderRadius: 12,
          marginBottom: 24,
          border: "1px solid #f59e0b",
          color: "#92400e",
          fontSize: 14,
          textAlign: "left",
          lineHeight: 1.5
        }}>
          💡 <b>Consejo:</b> En tu próxima tarea tendrás 3 comodines nuevos.
        </div>
        <button
          onClick={onClose}
          style={{
            padding: "12px 24px",
            borderRadius: 12,
            background: "#dc2626",
            color: "#fff",
            cursor: "pointer",
            fontSize: 16,
            fontWeight: 600,
            border: "0",
            lineHeight: 1.2
          }}
        >
          Entendido, continuar
        </button>
      </div>
    </div>
  );
}

/* ===== cabecera controles ===== */
function CabeceraControles({ comodines, onPista, onReintentar, busy, allowHint = true }) {
  const sinComodines = comodines <= 0 || !!busy;
  const pistaDisabled = sinComodines || !allowHint;

  return (
    <div className="gami-header-row">
      <div className="gami-actions-row">
        <span
          className={
            "gami-chip " +
            (sinComodines
              ? "danger"
              : comodines === 1
                ? "warn"
                : "")
          }
        >
          Comodines: <b>{comodines}</b>
        </span>

        {/* Pista: aparece pero se deshabilita si no hay explicación */}
        <button
          onClick={onPista}
          className={`gami-btn ${pistaDisabled ? "disabled" : ""}`}
          disabled={pistaDisabled}
          title={
            pistaDisabled
              ? (!allowHint ? "Sin explicación para esta pregunta" : "No hay comodines disponibles")
              : "Mostrar pista"
          }
        >
          <Lightbulb size={16} /> Pista
        </button>

        <button
          onClick={onReintentar}
          className={`gami-btn ${sinComodines ? "disabled" : ""}`}
          disabled={sinComodines}
          title={sinComodines ? "No hay comodines disponibles" : "Limpiar respuesta para reintentar"}
        >
          <RotateCcw size={16} /> Reintentar
        </button>
      </div>
    </div>
  );
}


/* ========================= PRINCIPAL ========================= */
export default function PreguntaRenderer({ question, onResult, onSkip = () => { } }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const { getComodinesState, useComodin: callComodin, utmCoins } = useFuncion();

  const tipo = question?.tipo_pregunta || "respuesta_corta";
  const titulo = question?.pregunta || question?.nombre || "Pregunta";
  const puntos = Number(question?.puntos ?? 1) || 1;

  const hintText =
    question?.pista ||
    question?.opciones?.pista ||
    question?.explicacion ||
    question?.respuesta_correcta?.explicacion ||
    "";

  const rawExplicacion =
    question?.explicacion ??
    question?.respuesta_correcta?.explicacion ??
    question?.opciones?.explicacion ??
    "";
  const hasExplicacion = typeof rawExplicacion === "string" && rawExplicacion.trim().length > 0;

  const media = getQuestionMedia(question);

  const [intentos, setIntentos] = useState(0);
  const [pistas, setPistas] = useState(0);

  const [mostrarPista, setMostrarPista] = useState(false);
  const [resetKey, setResetKey] = useState("init");
  const [showSinGananciasModal, setShowSinGananciasModal] = useState(false);
  const [showSaltarBloqueadoModal, setShowSaltarBloqueadoModal] = useState(false);

  const COMODINES_MAX = 5;

  const tareaIdNum = useMemo(() => {
    const n = Number(
      question?.parent_id ??
      question?.tarea_id ??
      question?.estructura_id ??
      question?.componente_id ??   // <---- agregado
      question?.grupo_id ??
      question?.curso_id
    );
    return Number.isFinite(n) ? n : null;
  }, [
    question?.parent_id,
    question?.tarea_id,
    question?.estructura_id,
    question?.componente_id,        // <---- agregado
    question?.grupo_id,
    question?.curso_id,
  ]);

  const [comodines, setComodines] = useState(COMODINES_MAX);
  const [showNoComodines, setShowNoComodines] = useState(false);
  const [locked, setLocked] = useState(false);
  const [sinGanancias, setSinGanancias] = useState(false);
  const [bloqueadoGlobal, setBloqueadoGlobal] = useState(false);
  const [busy, setBusy] = useState(false);

  // consumir comodín en backend
  const consumirComodinServidor = async (kind) => {
    if (!tareaIdNum || !callComodin) {
      // fallback si no hay API válida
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
        (Number.isFinite(data?.comodines_restantes) &&
          data.comodines_restantes <= 0);

      setSinGanancias(nextSin);
      if (nextSin) setShowSinGananciasModal(true);

      // desbloquea
      setLocked(false);
      setBloqueadoGlobal(
        Boolean(data?.bloqueado_global) && !nextSin ? data.bloqueado_global : false
      );
    } catch (e) {
      console.error("Fallo al consumir comodín en servidor:", e);
      // fallback
      setComodines((prev) => Math.max(0, prev - 1));
      setLocked(false);
      setBloqueadoGlobal(false);
    } finally {
      setBusy(false);
    }
  };

  // estado inicial comodines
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
        setComodines(
          Number.isFinite(data?.comodines_restantes)
            ? data.comodines_restantes
            : COMODINES_MAX
        );
        setSinGanancias(!!data?.sin_ganancias);
        setBloqueadoGlobal(!!data?.bloqueado_global);
      } catch (e) {
        if (e?.name === "AbortError") return;
        console.error("Error cargando estado de comodines:", e);
        setComodines(COMODINES_MAX);
        setSinGanancias(false);
        setBloqueadoGlobal(false);
      }
    }

    load();
    return () => ctrl.abort();
  }, [tareaIdNum, getComodinesState, utmCoins]);

  const sinComodines = comodines <= 0;

  async function pedirPista() {
    if (!hasExplicacion) return; // <- evita consumir comodín si no hay explicación
    if (sinComodines) {
      setShowNoComodines(true);
      return;
    }
    await consumirComodinServidor("pista");
    setPistas((p) => p + 1);
    setMostrarPista(true);
    setLocked(false);
    setBloqueadoGlobal(false);
    setResetKey(`${question?.id}_pista_${Date.now()}`);
  }
  async function reintentar() {
    if (sinComodines) {
      setShowNoComodines(true);
      return;
    }
    await consumirComodinServidor("reintentar");
    setIntentos((i) => i + 1);
    setMostrarPista(false);
    setLocked(false);
    setBloqueadoGlobal(false);
    setResetKey(`${question?.id}_${Date.now()}`);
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

  function handleChildResult(payload) {
    const correcto = !!payload?.correct;
    if (!correcto && !sinComodines) {
      setLocked(true);
    }
    const puntos_obtenidos =
      correcto && !sinGanancias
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
      bloqueado_global: bloqueadoGlobal,
      tipo_pregunta: payload?.meta?.tipo_pregunta || question?.tipo_pregunta || "",
    };
    onResult?.({ ...payload, meta: metaExtendida });
  }

  return (
    <>
      {GAMI_STYLES}

      {/* PANEL PRINCIPAL DE LA PREGUNTA */}
      <div
        className="gami-panel gami-enter"
        style={{
          "--panel-h": "68vh",
        }}
      >
        {/* Header pregunta (título, puntos y badge sin coins) */}
        <div className="gami-headlineWrap">
          <h3 className="gami-qTitle">{titulo}</h3>
          <div className="gami-subRow">
            {sinGanancias && (
              <span className="gami-noCoinsBadge">
                <Coins size={14} />
                <span>Sin UTM Coins</span>
              </span>
            )}
          </div>
        </div>

        {/* BODY SCROLLEABLE */}
        <div className="gami-body">
          <CabeceraControles
            comodines={comodines}
            onPista={pedirPista}
            onReintentar={reintentar}
            busy={busy}
            allowHint={hasExplicacion}
          />

          {bloqueadoGlobal && !sinComodines && (
            <div className="gami-locked-global">
              <div className="gami-locked-global-title">
                <span role="img" aria-label="candado">
                  🔒
                </span>
                <span>Todas las preguntas están bloqueadas</span>
              </div>
              <div className="gami-locked-global-sub">
                Usa <b>Pista</b> o <b>Reintentar</b> para desbloquear toda la tarea.
              </div>
            </div>
          )}

          {mostrarPista && hintText && (
            <div className="gami-alert success">
              <Lightbulb size={16} />
              <div>
                <b>Pista:</b> {hintText}
              </div>
            </div>
          )}

          {media ? <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}

          {/* Tipos de pregunta */}
          {tipo === "respuesta_corta" && (
            <RespuestaCorta
              key={resetKey}
              question={question}
              onResult={handleChildResult}
              hintText={hintText}
              showHint={mostrarPista}
              locked={locked && !sinComodines}
              onSkip={handleSaltar}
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
              onSkip={handleSaltar}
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
              onSkip={handleSaltar}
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
              onSkip={handleSaltar}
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
              onSkip={handleSaltar}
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
              onSkip={handleSaltar}
            />
          )}
        </div>
      </div>

      {/* Modales estado comodines */}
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
    </>
  );
}

/* ===== COMPONENTES DE PREGUNTA ===== */

function RespuestaCorta({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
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
    onResult?.({
      correct: !!ok,
      answer: value,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <input
          className="gami-input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Escribe tu respuesta…"
          disabled={locked}
          style={{
            opacity: locked ? 0.5 : 1,
            cursor: locked ? "not-allowed" : "text",
          }}
        />

        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={!value.trim() || locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function SeleccionMultiple({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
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
    else
      setSelected((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const a = [...selected].sort((x, y) => String(x).localeCompare(String(y)));
    const b = [...correctIds].sort((x, y) => String(x).localeCompare(String(y)));
    const ok = JSON.stringify(a) === JSON.stringify(b);
    setFeedback(ok ? "ok" : "bad");
    onResult?.({
      correct: !!ok,
      answer: selected,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {opciones.map((op) => (
            <label
              key={op.id}
              className={
                "gami-optionRow " +
                (selected.includes(op.id) ? "selected" : "")
              }
              style={{
                opacity: locked ? 0.5 : 1,
                cursor: locked ? "not-allowed" : "pointer",
              }}
            >
              <div className="gami-radioWrap">
                <input
                  type={isSingle ? "radio" : "checkbox"}
                  name="sm"
                  checked={selected.includes(op.id)}
                  onChange={() => toggle(op.id)}
                  disabled={locked}
                />
                <span style={{ color: "#1b1a1a", fontSize: ".9rem", lineHeight: 1.4 }}>
                  {op.texto}
                </span>
              </div>
            </label>
          ))}
        </div>

        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={selected.length === 0 || locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function VerdaderoFalso({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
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
    setFeedback(ok ? "ok" : "bad");
    onResult?.({
      correct: !!ok,
      answer: value,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div className="vf-wrap">
          {[{ texto: "Verdadero", valor: "verdadero" }, { texto: "Falso", valor: "falso" }].map((o) => (
            <label
              key={o.valor}
              className={
                "gami-optionRow " +
                (value === o.valor ? "selected" : "")
              }
              style={{
                opacity: locked ? 0.5 : 1,
                cursor: locked ? "not-allowed" : "pointer",
                maxWidth: "220px",
              }}
            >
              <div className="gami-radioWrap">
                <input
                  type="radio"
                  name="vf"
                  checked={value === o.valor}
                  onChange={() => !locked && setValue(o.valor)}
                  disabled={locked}
                />
                <span style={{ color: "#1b1a1a", fontSize: ".9rem", lineHeight: 1.4 }}>
                  {o.texto}
                </span>
              </div>
            </label>
          ))}
        </div>

        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={!value || locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function Completar({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
  const [feedback, setFeedback] = useState(null);
  const texto = question?.opciones?.texto_con_espacios || "";
  const correct = question?.respuesta_correcta?.respuestas || [];
  const blocks = useMemo(() => texto.split("_____"), [texto]);
  const blanksCount = Math.max(
    correct.length,
    blocks.length - 1,
    question?.opciones?.numero_espacios || 0
  );
  const [answers, setAnswers] = useState(
    Array.from({ length: blanksCount }, () => "")
  );

  useEffect(() => {
    setAnswers(Array.from({ length: blanksCount }, () => ""));
    setFeedback(null);
  }, [question?.id, blanksCount]);

  const handleChange = (i, v) => {
    if (!locked)
      setAnswers((prev) => prev.map((x, idx) => (idx === i ? v : x)));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const ok =
      answers.length === blanksCount &&
      answers.every(
        (ans, i) => normalize(ans) === normalize(correct[i] ?? "")
      );
    setFeedback(ok ? "ok" : "bad");
    onResult?.({
      correct: !!ok,
      answer: answers,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  const allFilled = answers.every((a) => a.trim());

  return (
    <>
      <div style={{ marginBottom: 12, color: "#374151", opacity: locked ? 0.5 : 1 }}>
        {blocks.map((chunk, i) => (
          <React.Fragment key={i}>
            <span style={{ fontSize: ".9rem", lineHeight: 1.4 }}>{chunk}</span>
            {i < blanksCount && (
              <input
                className="gami-input"
                style={{
                  marginTop: 6,
                  marginBottom: 10,
                  opacity: locked ? 0.5 : 1,
                  cursor: locked ? "not-allowed" : "text",
                }}
                type="text"
                value={answers[i] || ""}
                onChange={(e) => handleChange(i, e.target.value)}
                disabled={locked}
                placeholder={`#${i + 1}`}
              />
            )}
          </React.Fragment>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={!allFilled || locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function Ordenamiento({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
  const [feedback, setFeedback] = useState(null);
  const opciones = (question?.opciones?.opciones || []).map((o) => ({
    id: o.id,
    texto: o.texto,
  }));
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
    setFeedback(ok ? "ok" : "bad");
    onResult?.({
      correct: !!ok,
      answer: ids,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  return (
    <>
      <ul className="ord-list" style={{ opacity: locked ? 0.5 : 1 }}>
        {items.map((it, index) => (
          <li key={it.id} className="ord-itemRow">
            <div className="ord-indexPill">#{index + 1}</div>
            <div className="ord-box">{it.texto}</div>
            <div className="ord-moveGroup">
              <button
                type="button"
                className="ord-btnMove"
                onClick={() => move(index, -1)}
                disabled={locked}
              >
                ↑
              </button>
              <button
                type="button"
                className="ord-btnMove"
                onClick={() => move(index, +1)}
                disabled={locked}
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function Emparejamiento({ question, onResult, hintText, showHint, locked, onSkip = () => { } }) {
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
    colA.forEach((a) => {
      init[a.id] = "";
    });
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
    colA.forEach((a) => {
      init[a.id] = "";
    });
    setMapping(init);
    setFeedback(null);
  }, [question?.id]);

  const handleChange = (aId, bId) => {
    if (!locked) {
      setMapping((prev) => ({ ...prev, [aId]: bId }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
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
    setFeedback(ok ? "ok" : null); // solo OK muestra feedback
    onResult?.({
      correct: !!ok,
      answer: userPairs,
      meta: { explicacion: hintText, tipo_pregunta: question?.tipo_pregunta },
    });
  };

  const allSelected = Object.values(mapping).every((v) => v !== "");

  return (
    <>
      <div
        className="emp-grid"
        style={{ opacity: locked ? 0.5 : 1, fontSize: ".9rem", lineHeight: 1.4 }}
      >
        <div className="emp-colA">Columna A</div>
        <div className="emp-colB">Columna B</div>

        {colA.map((a) => (
          <React.Fragment key={a.id}>
            <div className="emp-boxA">{a.texto}</div>
            <div className="emp-selectWrap">
              <select
                value={mapping[a.id] || ""}
                onChange={(e) => handleChange(a.id, e.target.value)}
                disabled={locked}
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
        <div className="gami-submitRow">
          <button
            type="submit"
            className="gami-submitBtn"
            disabled={!allSelected || locked}
          >
            Comprobar
          </button>

          <button
            type="button"
            className="gami-submitBtn"
            onClick={onSkip}
          >
            Saltar
          </button>
        </div>

      </form>

      <Feedback
        feedback={feedback}
        hintText={hintText}
        showHint={showHint}
        locked={locked}
      />
    </>
  );
}

function Feedback({ feedback, hintText, showHint, locked }) {
  if (!feedback) return null;
  const ok = feedback === "ok";

  return (
    <div
      className={
        "gami-feedbackBox " +
        (ok ? "gami-feedback-ok" : "gami-feedback-bad")
      }
    >
      {ok ? <Check size={18} /> : <X size={18} />}
      <div style={{ fontWeight: 600 }}>
        {ok ? "¡Correcto!" : "Respuesta incorrecta"}
      </div>

      {/* Si es incorrecta y además está locked, mostramos el mismo mensaje guía aquí (inline) */}
      {!ok && locked && (
        <div style={{ fontWeight: 500 }}>
          — Usa <b>Pista</b> o <b>Reintentar</b> para continuar.
        </div>
      )}

      {/* Si es correcta y hay pista visible, la incluimos aquí también */}
      {ok && showHint && hintText && (
        <div className="gami-feedback-hint">
          — {hintText}
        </div>
      )}
    </div>
  );
}

