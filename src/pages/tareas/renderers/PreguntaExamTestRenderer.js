// src/pages/tareas/renderers/PreguntaExamTestRenderer.js
import React, { useMemo, useEffect } from "react";
import { ArrowUp, ArrowDown, RotateCcw } from "lucide-react";
import { useCourseStructure } from "../../../context/CourseStructureContext";

/** ---------------- Utils ---------------- */
const readOptions = (q) => {
  const ops = q?.opciones;
  if (!ops) return [];
  if (Array.isArray(ops)) {
    return ops.map((o, i) => ({
      id: String(o?.id ?? i + 1),
      texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
      media: o?.media || null,
    }));
  }
  if (Array.isArray(ops?.opciones)) {
    return ops.opciones.map((o, i) => ({
      id: String(o?.id ?? i + 1),
      texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
      media: o?.media || null,
    }));
  }
  if (Array.isArray(ops?.items)) {
    return ops.items.map((o, i) => ({
      id: String(o?.id ?? i + 1),
      texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
      media: o?.media || null,
    }));
  }
  return [];
};

const getQuestionMedia = (q) => q?.media || q?.opciones?.media || null; // {type:'image'|'audio', url, alt?, caption?}

/** ---------------- Media ---------------- */
function RenderMedia({ media, toAbsoluteUrl }) {
  if (!media?.type || !media?.url) return null;
  const src = toAbsoluteUrl(media.url);
  if (!src) return null;

  if (media.type === "image") {
    return (
      <figure style={{ margin: "8px 0 12px" }}>
        <img
          src={src}
          alt={media.alt || "Imagen"}
          style={{
            maxWidth: "100%",
            borderRadius: 8,
            border: "1px solid #e5e7eb",
            display: "block"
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
      <figure style={{ margin: "8px 0 12px" }}>
        <audio controls src={src} style={{ width: "100%" }} />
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

/** ---------------- Main Renderer ---------------- */
export default function PreguntaExamTestRenderer({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const tipo = String(question?.tipo || question?.tipo_pregunta || "").toLowerCase();

  if (tipo === "seleccion_multiple")
    return <SM question={question} value={value} onChange={onChange} />;

  if (tipo === "verdadero_falso")
    return <VF question={question} value={value} onChange={onChange} />;

  if (tipo === "respuesta_corta")
    return <RC question={question} value={value} onChange={onChange} />;

  if (tipo === "completar")
    return <CompletarField question={question} value={value} onChange={onChange} />;

  if (tipo === "ordenamiento")
    return <OrdenamientoField question={question} value={value} onChange={onChange} />;

  if (tipo === "emparejamiento")
    return <EmparejamientoField question={question} value={value} onChange={onChange} />;

  // fallback
  const media = getQuestionMedia(question);
  return (
    <div className="muted" style={{ fontSize: ".9rem", lineHeight: 1.4 }}>
      {media ? <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}
      Tipo no soportado: <code>{question?.tipo}</code>
    </div>
  );
}

/** ---------------- Tipos ---------------- */

// Selección múltiple (radio/checkbox), soporta media por opción y enunciado
function SM({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const ops = readOptions(question);

  // Inferencia robusta de "única" vs "múltiple"
  const raw = question?.opciones?.max_seleccion ?? question?.max_seleccion;
  let maxSel = Number(raw);
  if (!Number.isFinite(maxSel) || maxSel <= 0) {
    const multipleFlag =
      question?.opciones?.multiple === true || question?.multiple === true;
    maxSel = multipleFlag ? 2 : 1; // por defecto: única
  }
  const isUnique = maxSel === 1;

  const qName = `sel_${question?.id ?? "q"}`;
  const qMedia = getQuestionMedia(question);

  // -------- ÚNICA (radio) --------
  if (isUnique) {
    // Acepta string o array del backend pero trabaja como string
    const curr =
      typeof value === "string"
        ? value
        : Array.isArray(value)
        ? String(value[0] ?? "")
        : "";

    const choose = (sid) => onChange(sid);

    return (
      <>
        {qMedia ? <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} /> : null}
        <div className="options">
          {ops.map((op) => {
            const sid = String(op.id);
            return (
              <label
                key={sid}
                className="option"
                style={{ alignItems: "flex-start" }}
              >
                <input
                  type="radio"
                  name={qName}
                  value={sid}
                  checked={curr === sid}
                  onChange={() => choose(sid)}
                />
                <span style={{ display: "grid", gap: 6 }}>
                  <span style={{ fontSize: ".95rem", lineHeight: 1.4 }}>
                    {op.texto}
                  </span>
                  {op.media ? (
                    <div style={{ maxWidth: 360 }}>
                      <RenderMedia media={op.media} toAbsoluteUrl={toAbsoluteUrl} />
                    </div>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      </>
    );
  }

  // -------- MÚLTIPLE (checkbox) --------
  const selected = Array.isArray(value) ? value.map(String) : [];
  const toggle = (sid) => {
    const has = selected.includes(sid);
    const next = has
      ? selected.filter((x) => x !== sid)
      : [...selected, sid];
    onChange(next);
  };

  return (
    <>
      {qMedia ? <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} /> : null}
      <div className="options">
        {ops.map((op) => {
          const sid = String(op.id);
          const checked = selected.includes(sid);
          return (
            <label
              key={sid}
              className="option"
              style={{ alignItems: "flex-start" }}
            >
              <input
                type="checkbox"
                name={qName}
                value={sid}
                checked={checked}
                onChange={() => toggle(sid)}
              />
              <span style={{ display: "grid", gap: 6 }}>
                <span style={{ fontSize: ".95rem", lineHeight: 1.4 }}>
                  {op.texto}
                </span>
                {op.media ? (
                  <div style={{ maxWidth: 360 }}>
                    <RenderMedia media={op.media} toAbsoluteUrl={toAbsoluteUrl} />
                  </div>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}

// Verdadero/Falso (usa opciones del backend si vienen; si no, fallback)
function VF({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const qMedia = getQuestionMedia(question);

  const opsRaw = readOptions(question);
  const ops =
    opsRaw.length > 0
      ? opsRaw
      : [
          { id: "verdadero", texto: "Verdadero" },
          { id: "falso", texto: "Falso" },
        ];
  const curr = typeof value === "string" ? value : "";

  return (
    <>
      {qMedia ? (
        <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} />
      ) : null}
      <div className="options">
        {ops.map((op) => {
          const sid = String(op.id);
          return (
            <label key={sid} className="option">
              <input
                type="radio"
                name={`vf_${question.id}`}
                checked={curr === sid}
                onChange={() => onChange(sid)}
              />
              <span style={{ fontSize: ".95rem", lineHeight: 1.4 }}>
                {op.texto}
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}

// Respuesta corta
function RC({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const qMedia = getQuestionMedia(question);
  const curr = typeof value === "string" ? value : "";

  return (
    <>
      {qMedia ? (
        <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} />
      ) : null}
      <input
        className="open-input"
        placeholder="Escribe tu respuesta…"
        value={curr}
        onChange={(e) => onChange(e.target.value)}
      />
    </>
  );
}

// Completar (por cantidad de espacios)
function CompletarField({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const qMedia = getQuestionMedia(question);

  const espacios = Array.isArray(question?.opciones?.espacios)
    ? question.opciones.espacios
    : [];
  const n =
    Math.max(
      1,
      espacios.length,
      Number.isFinite(question?.opciones?.numero_espacios)
        ? Number(question.opciones.numero_espacios)
        : 0
    ) || 1;

  const curr = Array.isArray(value)
    ? value
    : Array.from({ length: n }, () => "");

  useEffect(() => {
    if (!Array.isArray(value) || value.length !== n) {
      onChange(Array.from({ length: n }, () => ""));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, question?.id]);

  const setSlot = (i, v) => {
    const next = curr.map((x, idx) => (idx === i ? v : x));
    onChange(next);
  };

  return (
    <>
      {qMedia ? (
        <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} />
      ) : null}

      <div className="completar-wrap">
        {Array.from({ length: n }).map((_, i) => (
          <input
            key={i}
            type="text"
            value={curr[i] || ""}
            onChange={(e) => setSlot(i, e.target.value)}
            className="completar-input"
            placeholder={`Espacio #${i + 1}`}
          />
        ))}
      </div>
    </>
  );
}

// Ordenamiento (con mover y reiniciar)
function OrdenamientoField({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const qMedia = getQuestionMedia(question);

  const opciones = (question?.opciones?.opciones || []).map((o, idx) => ({
    id: String(o?.id ?? idx + 1),
    texto: o?.texto ?? o?.label ?? String(o?.value ?? ""),
  }));

  const curr = useMemo(() => {
    if (Array.isArray(value) && value.length === opciones.length) return value;
    return opciones.map((o) => o.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id, opciones.length]);

  useEffect(() => {
    if (!Array.isArray(value) || value.length !== opciones.length) {
      onChange(opciones.map((o) => o.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const move = (idx, dir) => {
    const ni = idx + dir;
    if (ni < 0 || ni >= curr.length) return;
    const copy = [...curr];
    const [el] = copy.splice(idx, 1);
    copy.splice(ni, 0, el);
    onChange(copy);
  };

  const reset = () => onChange(opciones.map((o) => o.id));

  return (
    <>
      {qMedia ? (
        <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} />
      ) : null}

      <div className="ordenamiento-head">
        <button
          onClick={reset}
          type="button"
          className="btn ghost"
          style={{ fontSize: ".8rem" }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <ul className="ordenamiento-list">
        {curr.map((id, idx) => {
          const it = opciones.find((o) => o.id === id);
          return (
            <li key={id} className="ordenamiento-item">
              <div className="ordenamiento-rank">
                #{idx + 1}
              </div>

              <div className="ordenamiento-text">
                {it?.texto}
              </div>

              <div className="ordenamiento-buttons">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  className="btn ghost"
                  style={{ padding: "8px 10px" }}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, +1)}
                  className="btn ghost"
                  style={{ padding: "8px 10px" }}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// Emparejamiento — value como ["aId|bId", ...]
function EmparejamientoField({ question, value, onChange }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const qMedia = getQuestionMedia(question);

  const colA = (question?.opciones?.columna_a || []).map((o, i) => ({
    id: String(o?.id ?? `A${i + 1}`),
    texto: o?.texto ?? String(o?.value ?? ""),
  }));
  const colB = (question?.opciones?.columna_b || []).map((o, i) => ({
    id: String(o?.id ?? `B${i + 1}`),
    texto: o?.texto ?? String(o?.value ?? ""),
  }));

  const curr = Array.isArray(value) ? value : [];
  const mapAtoB = useMemo(() => {
    const m = new Map();
    curr.forEach((pair) => {
      const [a, b] = String(pair).split("|");
      if (a) m.set(a, b || "");
    });
    return m;
  }, [curr]);

  useEffect(() => {
    if (!Array.isArray(value)) {
      const init = colA.map((a) => `${a.id}|`);
      onChange(init);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const setPair = (aId, bId) => {
    const next = colA.map((a) => {
      if (a.id === aId) return `${a.id}|${bId || ""}`;
      const existing = mapAtoB.get(a.id) || "";
      return `${a.id}|${existing}`;
    });
    onChange(next);
  };

  return (
    <>
      {qMedia ? (
        <RenderMedia media={qMedia} toAbsoluteUrl={toAbsoluteUrl} />
      ) : null}

      <div className="match-grid">
        <div className="match-grid-colhead">Columna A</div>
        <div className="match-grid-colhead">Columna B</div>

        {colA.map((a) => (
          <React.Fragment key={a.id}>
            <div className="match-grid-leftcell">{a.texto}</div>
            <div>
              <select
                value={mapAtoB.get(a.id) || ""}
                onChange={(e) => setPair(a.id, e.target.value)}
                className="match-grid-select"
              >
                <option value="">Selecciona…</option>
                {colB.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.texto}
                  </option>
                ))}
              </select>
            </div>
          </React.Fragment>
        ))}
      </div>
    </>
  );
}
