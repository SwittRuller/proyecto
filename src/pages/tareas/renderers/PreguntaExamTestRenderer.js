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
const getEnunciado = (q) =>
  q?.enunciado ?? q?.texto ?? q?.pregunta ?? q?.title ?? q?.titulo ?? "Pregunta";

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

/** ---------------- Enunciado ---------------- */
function Enunciado({ q }) {
  const { toAbsoluteUrl } = useCourseStructure();
  const media = getQuestionMedia(q);
  const text = getEnunciado(q);
  const looksHtml = /<\/?[a-z][\s\S]*>/i.test(String(text));

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontWeight: 800, fontSize: "1rem", lineHeight: 1.35, marginBottom: 6 }}>
        {looksHtml ? (
          <div dangerouslySetInnerHTML={{ __html: text }} />
        ) : (
          text
        )}
      </div>
      {media ? <RenderMedia media={media} toAbsoluteUrl={toAbsoluteUrl} /> : null}
    </div>
  );
}

/** ---------------- Main Renderer ---------------- */
export default function PreguntaExamTestRenderer({ question, value, onChange }) {
  const tipo = String(question?.tipo || question?.tipo_pregunta || "").toLowerCase();

  return (
    <div>
      <Enunciado q={question} />

      {tipo === "seleccion_multiple" && (
        <SM question={question} value={value} onChange={onChange} />
      )}

      {tipo === "verdadero_falso" && (
        <VF question={question} value={value} onChange={onChange} />
      )}

      {tipo === "respuesta_corta" && (
        <RC question={question} value={value} onChange={onChange} />
      )}

      {tipo === "completar" && (
        <CompletarField question={question} value={value} onChange={onChange} />
      )}

      {tipo === "ordenamiento" && (
        <OrdenamientoField question={question} value={value} onChange={onChange} />
      )}

      {tipo === "emparejamiento" && (
        <EmparejamientoField question={question} value={value} onChange={onChange} />
      )}

      {!["seleccion_multiple","verdadero_falso","respuesta_corta","completar","ordenamiento","emparejamiento"].includes(tipo) && (
        <div className="muted" style={{ fontSize: ".9rem", lineHeight: 1.4 }}>
          Tipo no soportado: <code>{question?.tipo}</code>
        </div>
      )}
    </div>
  );
}

/** ---------------- Tipos ---------------- */

// Selección múltiple (radio/checkbox), soporta media por opción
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

  // -------- ÚNICA (radio) --------
  if (isUnique) {
    const curr =
      typeof value === "string"
        ? value
        : Array.isArray(value)
        ? String(value[0] ?? "")
        : "";

    const choose = (sid) => onChange(sid);

    return (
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
  );
}

// Verdadero/Falso (usa opciones del backend si vienen; si no, fallback)
function VF({ question, value, onChange }) {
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
  );
}

// Respuesta corta
function RC({ question, value, onChange }) {
  const curr = typeof value === "string" ? value : "";

  return (
    <input
      className="open-input"
      placeholder="Escribe tu respuesta…"
      value={curr}
      onChange={(e) => onChange(e.target.value)}
      style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #e5e7eb" }}
    />
  );
}

// Completar (por cantidad de espacios)
function CompletarField({ question, value, onChange }) {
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
    <div className="completar-wrap" style={{ display: "grid", gap: 8 }}>
      {Array.from({ length: n }).map((_, i) => (
        <input
          key={i}
          type="text"
          value={curr[i] || ""}
          onChange={(e) => setSlot(i, e.target.value)}
          className="completar-input"
          placeholder={`Espacio #${i + 1}`}
          style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #e5e7eb" }}
        />
      ))}
    </div>
  );
}

// Ordenamiento (con mover y reiniciar)
function OrdenamientoField({ question, value, onChange }) {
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
      <div className="ordenamiento-head" style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <button
          onClick={reset}
          type="button"
          className="btn ghost"
          style={{ fontSize: ".8rem", padding: "6px 10px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff" }}
        >
          <RotateCcw size={16} /> Reiniciar
        </button>
      </div>

      <ul className="ordenamiento-list" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {curr.map((id, idx) => {
          const it = opciones.find((o) => o.id === id);
          return (
            <li key={id} className="ordenamiento-item" style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: 8, alignItems: "center", border: "1px solid #e5e7eb", borderRadius: 10, padding: 8 }}>
              <div className="ordenamiento-rank" style={{ fontWeight: 800, textAlign: "center" }}>
                #{idx + 1}
              </div>

              <div className="ordenamiento-text" style={{ lineHeight: 1.4 }}>
                {it?.texto}
              </div>

              <div className="ordenamiento-buttons" style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  className="btn ghost"
                  style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff" }}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, +1)}
                  className="btn ghost"
                  style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff" }}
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
    <div className="match-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "center" }}>
      <div className="match-grid-colhead" style={{ fontWeight: 800 }}>Columna A</div>
      <div className="match-grid-colhead" style={{ fontWeight: 800 }}>Columna B</div>

      {colA.map((a) => (
        <React.Fragment key={a.id}>
          <div className="match-grid-leftcell" style={{ lineHeight: 1.4 }}>{a.texto}</div>
          <div>
            <select
              value={mapAtoB.get(a.id) || ""}
              onChange={(e) => setPair(a.id, e.target.value)}
              className="match-grid-select"
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb" }}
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
  );
}
