// src/pages/tareas/renderers/PreguntaExamTestRenderer.js
import React, { useMemo, useEffect } from "react"
import { ArrowUp, ArrowDown, RotateCcw } from "lucide-react"
import { useCourseStructure } from "../../../context/CourseStructureContext"

/** ---------------- Utils ---------------- */
const readOptions = (q) => {
  const ops = q?.opciones
  if (!ops) return []

  const normalize = (o, i) => ({
    id: String(o?.id ?? i + 1),
    texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
    media: o?.media || null,
  })

  if (Array.isArray(ops)) return ops.map(normalize)
  if (Array.isArray(ops?.opciones)) return ops.opciones.map(normalize)
  if (Array.isArray(ops?.items)) return ops.items.map(normalize)
  return []
}

const getQuestionMedia = (q) => q?.media || q?.opciones?.media || null
const getEnunciado = (q) =>
  q?.enunciado ?? q?.texto ?? q?.pregunta ?? q?.title ?? q?.titulo ?? "Pregunta"

const looksHtml = (text) => /<\/?[a-z][\s\S]*>/i.test(String(text ?? ""))

/** ---------------- Styles ---------------- */
function RendererStyles() {
  const css = `
    :root{
      --pr-border:#e5e7eb;
      --pr-text:#0f172a;
      --pr-muted:#64748b;
      --pr-bg:#ffffff;
      --pr-soft:#f8fafc;
      --pr-soft2:#f1f5f9;
      --pr-primary:#2563eb;
      --pr-ring: rgba(37,99,235,.16);
      --pr-radius:16px;
      --pr-radius-sm:12px;
    }

    .pr-wrap{
      color: var(--pr-text);
      width: 100%;
    }

    /* Contenedor tipo "tarjeta de examen" */
    .pr-card{
      border: 1px solid var(--pr-border);
      background: var(--pr-bg);
      border-radius: var(--pr-radius);
      padding: 16px;
      box-shadow: 0 10px 26px rgba(2,6,23,.06);
      max-width: 980px;
      margin: 0 auto;
    }

    .pr-head{
      display:flex;
      gap: 12px;
      align-items:flex-start;
      justify-content:space-between;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--pr-border);
    }

    .pr-title{
      font-weight: 950;
      font-size: 16px;
      line-height: 1.45;
      letter-spacing: -.2px;
      margin: 0;

      /* MUY IMPORTANTE para preguntas largas */
      overflow-wrap: anywhere;
      word-break: break-word;
      hyphens: auto;
    }

    .pr-sub{
      margin-top: 6px;
      font-size: 12.5px;
      color: var(--pr-muted);
      line-height: 1.45;
      overflow-wrap: anywhere;
    }

    .pr-muted{ color: var(--pr-muted); }

    .pr-chip{
      flex: 0 0 auto;
      display:inline-flex;
      align-items:center;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 900;
      border: 1px solid var(--pr-border);
      background: var(--pr-soft);
      color: #0f172a;
      white-space: nowrap;
    }

    .pr-body{
      display:grid;
      gap: 14px;
    }

    /* Media */
    .pr-media img{
      max-width: 100%;
      display:block;
      border-radius: 12px;
      border: 1px solid var(--pr-border);
    }
    .pr-media audio{ width: 100%; }

    /* Sección de respuesta */
    .pr-sectionTitle{
      font-size: 12.5px;
      font-weight: 950;
      color: #0f172a;
      letter-spacing: -.1px;
      display:flex;
      align-items:center;
      gap: 8px;
      margin: 0;
    }
    .pr-sectionHint{
      margin-top: 4px;
      color: var(--pr-muted);
      font-size: 12.5px;
      line-height: 1.45;
    }

    /* Opciones tipo card */
    .pr-options{
      display: grid;
      gap: 10px;
    }
    .pr-option{
      display:flex;
      gap: 12px;
      align-items:flex-start;
      padding: 12px;
      border-radius: var(--pr-radius);
      border: 1px solid var(--pr-border);
      background: var(--pr-bg);
      transition: transform .06s ease, box-shadow .12s ease, border-color .12s ease, background .12s ease;
      cursor: pointer;
      user-select: none;
    }
    .pr-option:hover{
      box-shadow: 0 12px 26px rgba(2,6,23,.08);
      border-color: rgba(37,99,235,.28);
      background: #fbfdff;
    }
    .pr-option:active{ transform: translateY(1px); }

    /* Input (radio/checkbox) alineado */
    .pr-option input{
      margin-top: 2px;
      transform: scale(1.08);
      flex: 0 0 auto;
    }

    .pr-optext{
      display:grid;
      gap: 6px;
      font-size: 14px;
      line-height: 1.5;

      overflow-wrap: anywhere;
      word-break: break-word;
      hyphens: auto;
      min-width: 0;
    }

    /* Inputs */
    .pr-input,
    .pr-textarea,
    .pr-select{
      width: 100%;
      border-radius: 12px;
      border: 1px solid var(--pr-border);
      background: #fff;
      outline: none;
      font-size: 14px;
      line-height: 1.5;
      color: var(--pr-text);
      transition: box-shadow .12s ease, border-color .12s ease;
    }

    .pr-input{ padding: 12px 12px; }
    .pr-textarea{
      padding: 12px 12px;
      min-height: 110px;
      resize: vertical;
    }

    .pr-input:focus,
    .pr-textarea:focus,
    .pr-select:focus{
      border-color: rgba(37,99,235,.55);
      box-shadow: 0 0 0 4px var(--pr-ring);
    }

    /* Completar */
    .pr-fill{
      display:grid;
      gap: 10px;
    }
    .pr-fillGrid{
      display:grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    /* Ordenamiento */
    .pr-ordHead{
      display:flex;
      justify-content:space-between;
      gap: 10px;
      align-items:center;
      margin-bottom: 10px;
    }

    .pr-btn{
      appearance:none;
      border: 1px solid var(--pr-border);
      background: #fff;
      color: var(--pr-text);
      font-weight: 950;
      padding: 8px 10px;
      border-radius: 12px;
      cursor:pointer;
      display:inline-flex;
      align-items:center;
      justify-content:center;
      gap: 8px;
      transition: box-shadow .12s ease, transform .06s ease, border-color .12s ease;
    }
    .pr-btn:hover{
      box-shadow: 0 12px 22px rgba(2,6,23,.08);
      border-color: rgba(37,99,235,.28);
    }
    .pr-btn:active{ transform: translateY(1px); }
    .pr-btn:focus-visible{
      outline:none;
      box-shadow: 0 0 0 4px var(--pr-ring);
      border-color: rgba(37,99,235,.55);
    }

    .pr-ordList{
      list-style:none;
      margin: 0;
      padding: 0;
      display:grid;
      gap: 10px;
    }
    .pr-ordItem{
      display:grid;
      grid-template-columns: 64px 1fr auto;
      gap: 10px;
      align-items:center;
      border: 1px solid var(--pr-border);
      border-radius: var(--pr-radius);
      padding: 10px;
      background: var(--pr-bg);
      min-width: 0;
    }
    .pr-rank{
      text-align:center;
      font-weight: 950;
      border: 1px solid var(--pr-border);
      border-radius: 12px;
      padding: 8px 0;
      background: var(--pr-soft2);
    }
    .pr-ordText{
      line-height: 1.5;
      font-size: 14px;
      overflow-wrap:anywhere;
      word-break:break-word;
      min-width: 0;
    }
    .pr-ordBtns{ display:flex; gap: 8px; }

    /* Emparejamiento */
    .pr-match{
      display:grid;
      gap: 10px;
    }
    .pr-matchRow{
      display:grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      align-items:center;
      border: 1px solid var(--pr-border);
      border-radius: var(--pr-radius);
      padding: 12px;
      background: var(--pr-bg);
      min-width: 0;
    }
    .pr-matchLeft{
      font-weight: 900;
      line-height: 1.4;
      overflow-wrap:anywhere;
      word-break:break-word;
      min-width: 0;
    }

    @media (max-width: 740px){
      .pr-card{ padding: 14px; }
      .pr-head{ flex-direction:column; align-items:flex-start; }
      .pr-chip{ align-self:flex-start; }
      .pr-fillGrid{ grid-template-columns: 1fr; }
    }
    @media (max-width: 560px){
      .pr-ordItem{ grid-template-columns: 1fr; }
      .pr-ordBtns{ justify-content:flex-end; }
      .pr-matchRow{ grid-template-columns: 1fr; }
      .pr-rank{ width: fit-content; padding: 8px 12px; }
    }
  `
  return <style>{css}</style>
}

/** ---------------- Media ---------------- */
function RenderMedia({ media, toAbsoluteUrl }) {
  if (!media?.type || !media?.url) return null
  const src = toAbsoluteUrl(media.url)
  if (!src) return null

  if (media.type === "image") {
    return (
      <figure className="pr-media" style={{ margin: "10px 0 12px" }}>
        <img src={src} alt={media.alt || "Imagen"} />
        {media.caption ? (
          <figcaption className="pr-muted" style={{ fontSize: 12, marginTop: 6 }}>
            {media.caption}
          </figcaption>
        ) : null}
      </figure>
    )
  }

  if (media.type === "audio") {
    return (
      <figure className="pr-media" style={{ margin: "10px 0 12px" }}>
        <audio controls src={src} />
        {media.caption ? (
          <figcaption className="pr-muted" style={{ fontSize: 12, marginTop: 6 }}>
            {media.caption}
          </figcaption>
        ) : null}
      </figure>
    )
  }

  return null
}

/** ---------------- Enunciado ---------------- */
function Enunciado({ q }) {
  const { toAbsoluteUrl } = useCourseStructure()
  const media = getQuestionMedia(q)
  const text = getEnunciado(q)
  const html = looksHtml(text)

  return (
    <div>
      <h3 className="pr-title">
        {html ? <span dangerouslySetInnerHTML={{ __html: String(text) }} /> : String(text)}
      </h3>

      {/* Si quieres una “nota” o metadata, úsala aquí */}
      {q?.hint ? <div className="pr-sub">{q.hint}</div> : null}

      {media ? <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}
    </div>
  )
}

function SectionHeader({ title, hint }) {
  return (
    <div>
      <div className="pr-sectionTitle">{title}</div>
      {hint ? <div className="pr-sectionHint">{hint}</div> : null}
    </div>
  )
}

/** ---------------- Main Renderer ---------------- */
export default function PreguntaExamTestRenderer({ question, value, onChange }) {
  const tipo = String(question?.tipo || question?.tipo_pregunta || "").toLowerCase()

  const tipoLabel = useMemo(() => {
    const map = {
      seleccion_multiple: "Selección",
      verdadero_falso: "Verdadero / Falso",
      respuesta_corta: "Respuesta corta",
      completar: "Completar",
      ordenamiento: "Ordenamiento",
      emparejamiento: "Emparejamiento",
    }
    return map[tipo] || (tipo ? tipo : "Pregunta")
  }, [tipo])

  return (
    <div className="pr-wrap">
      <RendererStyles />

      <div className="pr-card">
        <div className="pr-head">
          <div style={{ minWidth: 0 }}>
            <Enunciado q={question} />
          </div>
          <div className="pr-chip">{tipoLabel}</div>
        </div>

        <div className="pr-body">
          {tipo === "seleccion_multiple" && (
            <>
              <SectionHeader title="Selecciona tu respuesta" hint="Toca una opción para marcarla." />
              <SM question={question} value={value} onChange={onChange} />
            </>
          )}

          {tipo === "verdadero_falso" && (
            <>
              <SectionHeader title="Selecciona una opción" />
              <VF question={question} value={value} onChange={onChange} />
            </>
          )}

          {tipo === "respuesta_corta" && (
            <>
              <SectionHeader title="Escribe tu respuesta" hint="Procura ser claro y directo." />
              <RC value={value} onChange={onChange} />
            </>
          )}

          {tipo === "completar" && (
            <>
              <SectionHeader title="Completa los espacios" hint="Rellena cada campo con la información correcta." />
              <CompletarField question={question} value={value} onChange={onChange} />
            </>
          )}

          {tipo === "ordenamiento" && (
            <>
              <SectionHeader title="Ordena los elementos" hint="Usa las flechas para cambiar el orden." />
              <OrdenamientoField question={question} value={value} onChange={onChange} />
            </>
          )}

          {tipo === "emparejamiento" && (
            <>
              <SectionHeader title="Empareja los elementos" hint="Selecciona la correspondencia en cada fila." />
              <EmparejamientoField question={question} value={value} onChange={onChange} />
            </>
          )}

          {![
            "seleccion_multiple",
            "verdadero_falso",
            "respuesta_corta",
            "completar",
            "ordenamiento",
            "emparejamiento",
          ].includes(tipo) && (
            <div className="pr-muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
              Tipo no soportado: <code>{String(question?.tipo ?? tipo)}</code>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** ---------------- Tipos ---------------- */

// Selección múltiple (radio/checkbox), soporta media por opción
function SM({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure()
  const ops = readOptions(question)

  // Inferencia robusta de "única" vs "múltiple"
  const raw = question?.opciones?.max_seleccion ?? question?.max_seleccion
  let maxSel = Number(raw)
  if (!Number.isFinite(maxSel) || maxSel <= 0) {
    const multipleFlag = question?.opciones?.multiple === true || question?.multiple === true
    maxSel = multipleFlag ? 2 : 1
  }
  const isUnique = maxSel === 1
  const qName = `sel_${question?.id ?? "q"}`

  const renderText = (t) => {
    const html = looksHtml(t)
    return html ? <span dangerouslySetInnerHTML={{ __html: String(t) }} /> : <span>{String(t)}</span>
  }

  // -------- ÚNICA (radio) --------
  if (isUnique) {
    const curr =
      typeof value === "string"
        ? value
        : Array.isArray(value)
          ? String(value[0] ?? "")
          : ""

    const choose = (sid) => onChange(sid)

    return (
      <div className="pr-options">
        {ops.map((op) => {
          const sid = String(op.id)
          const checked = curr === sid

          return (
            <label key={sid} className="pr-option">
              <input type="radio" name={qName} value={sid} checked={checked} onChange={() => choose(sid)} />
              <span className="pr-optext">
                {renderText(op.texto)}
                {op.media ? (
                  <div style={{ maxWidth: 520 }}>
                    <RenderMedia media={op.media} toAbsoluteUrl={toAbsoluteUrl} />
                  </div>
                ) : null}
              </span>
            </label>
          )
        })}
      </div>
    )
  }

  // -------- MÚLTIPLE (checkbox) --------
  const selected = Array.isArray(value) ? value.map(String) : []
  const toggle = (sid) => {
    const has = selected.includes(sid)
    const next = has ? selected.filter((x) => x !== sid) : [...selected, sid]
    onChange(next)
  }

  return (
    <div className="pr-options">
      {ops.map((op) => {
        const sid = String(op.id)
        const checked = selected.includes(sid)

        return (
          <label key={sid} className="pr-option">
            <input type="checkbox" name={qName} value={sid} checked={checked} onChange={() => toggle(sid)} />
            <span className="pr-optext">
              {renderText(op.texto)}
              {op.media ? (
                <div style={{ maxWidth: 520 }}>
                  <RenderMedia media={op.media} toAbsoluteUrl={toAbsoluteUrl} />
                </div>
              ) : null}
            </span>
          </label>
        )
      })}
    </div>
  )
}

// Verdadero/Falso
function VF({ question, value, onChange }) {
  const opsRaw = readOptions(question)
  const ops =
    opsRaw.length > 0
      ? opsRaw
      : [
          { id: "verdadero", texto: "Verdadero" },
          { id: "falso", texto: "Falso" },
        ]

  const curr = typeof value === "string" ? value : ""

  return (
    <div className="pr-options">
      {ops.map((op) => {
        const sid = String(op.id)
        return (
          <label key={sid} className="pr-option">
            <input
              type="radio"
              name={`vf_${question?.id ?? "q"}`}
              checked={curr === sid}
              onChange={() => onChange(sid)}
            />
            <span className="pr-optext">
              <span>{op.texto}</span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

// Respuesta corta (mejor como textarea para que preguntas largas no “aprieten” la UI)
function RC({ value, onChange }) {
  const curr = typeof value === "string" ? value : ""
  return (
    <textarea
      className="pr-textarea"
      placeholder="Escribe tu respuesta…"
      value={curr}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

// Completar
function CompletarField({ question, value, onChange }) {
  const espacios = Array.isArray(question?.opciones?.espacios) ? question.opciones.espacios : []
  const n =
    Math.max(
      1,
      espacios.length,
      Number.isFinite(question?.opciones?.numero_espacios) ? Number(question.opciones.numero_espacios) : 0
    ) || 1

  const curr = Array.isArray(value) ? value : Array.from({ length: n }, () => "")

  useEffect(() => {
    // inicializa solo si no coincide tamaño
    if (!Array.isArray(value) || value.length !== n) {
      onChange(Array.from({ length: n }, () => ""))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, question?.id])

  const setSlot = (i, v) => {
    const next = curr.map((x, idx) => (idx === i ? v : x))
    onChange(next)
  }

  return (
    <div className="pr-fill">
      <div className="pr-fillGrid">
        {Array.from({ length: n }).map((_, i) => (
          <input
            key={i}
            type="text"
            value={curr[i] || ""}
            onChange={(e) => setSlot(i, e.target.value)}
            className="pr-input"
            placeholder={`Espacio #${i + 1}`}
          />
        ))}
      </div>
    </div>
  )
}

// Ordenamiento
function OrdenamientoField({ question, value, onChange }) {
  const opciones = useMemo(() => {
    const base = question?.opciones?.opciones || []
    return base.map((o, idx) => ({
      id: String(o?.id ?? idx + 1),
      texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
    }))
  }, [question?.id])

  const curr =
    Array.isArray(value) && value.length === opciones.length ? value.map(String) : opciones.map((o) => o.id)

  useEffect(() => {
    // inicializa cuando cambie la pregunta o cambie el tamaño
    if (!Array.isArray(value) || value.length !== opciones.length) {
      onChange(opciones.map((o) => o.id))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id, opciones.length])

  const move = (idx, dir) => {
    const ni = idx + dir
    if (ni < 0 || ni >= curr.length) return
    const copy = [...curr]
    const [el] = copy.splice(idx, 1)
    copy.splice(ni, 0, el)
    onChange(copy)
  }

  const reset = () => onChange(opciones.map((o) => o.id))

  return (
    <>
      <div className="pr-ordHead">
        <div className="pr-muted" style={{ fontSize: 12.5 }}>
          Orden actual guardado automáticamente
        </div>

        <button onClick={reset} type="button" className="pr-btn" style={{ fontSize: 13 }}>
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <ul className="pr-ordList">
        {curr.map((id, idx) => {
          const it = opciones.find((o) => o.id === id)
          return (
            <li key={id} className="pr-ordItem">
              <div className="pr-rank">#{idx + 1}</div>
              <div className="pr-ordText">{it?.texto}</div>
              <div className="pr-ordBtns">
                <button type="button" onClick={() => move(idx, -1)} className="pr-btn" aria-label="Subir">
                  <ArrowUp size={16} />
                </button>
                <button type="button" onClick={() => move(idx, +1)} className="pr-btn" aria-label="Bajar">
                  <ArrowDown size={16} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

// Emparejamiento — value como ["aId|bId", ...]
function EmparejamientoField({ question, value, onChange }) {
  const colA = useMemo(() => {
    const base = question?.opciones?.columna_a || []
    return base.map((o, i) => ({
      id: String(o?.id ?? `A${i + 1}`),
      texto: o?.texto ?? String(o?.value ?? ""),
    }))
  }, [question?.id])

  const colB = useMemo(() => {
    const base = question?.opciones?.columna_b || []
    return base.map((o, i) => ({
      id: String(o?.id ?? `B${i + 1}`),
      texto: o?.texto ?? String(o?.value ?? ""),
    }))
  }, [question?.id])

  const curr = Array.isArray(value) ? value : []

  const mapAtoB = useMemo(() => {
    const m = new Map()
    curr.forEach((pair) => {
      const [a, b] = String(pair).split("|")
      if (a) m.set(a, b || "")
    })
    return m
  }, [curr])

  useEffect(() => {
    // Inicializa si no es array o si el tamaño no coincide con colA
    if (!Array.isArray(value) || value.length !== colA.length) {
      const next = colA.map((a) => {
        const prev = mapAtoB.get(a.id) || ""
        return `${a.id}|${prev}`
      })
      onChange(next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id, colA.length])

  const setPair = (aId, bId) => {
    const next = colA.map((a) => {
      if (a.id === aId) return `${a.id}|${bId || ""}`
      const existing = mapAtoB.get(a.id) || ""
      return `${a.id}|${existing}`
    })
    onChange(next)
  }

  return (
    <div className="pr-match">
      {colA.map((a) => (
        <div className="pr-matchRow" key={a.id}>
          <div className="pr-matchLeft">{a.texto}</div>
          <div>
            <select
              value={mapAtoB.get(a.id) || ""}
              onChange={(e) => setPair(a.id, e.target.value)}
              className="pr-select"
            >
              <option value="">Selecciona…</option>
              {colB.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.texto}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}

      <div className="pr-muted" style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.45 }}>
        Consejo: completa todas las filas de la columna A para que el emparejamiento quede guardado.
      </div>
    </div>
  )
}
