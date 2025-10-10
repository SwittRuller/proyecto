// src/pages/tareas/renderers/PreguntaTestRenderer.js
import React, { useEffect, useMemo, useState } from "react";
import { ArrowUp, ArrowDown, RotateCcw } from "lucide-react";

/* ============ Helpers compartidos ============ */
const readOptions = (q) => {
  const ops = q?.opciones;
  if (!ops) return [];
  if (Array.isArray(ops)) {
    return ops.map((o, i) => ({ id: String(o?.id ?? i + 1), texto: o?.texto ?? o?.label ?? String(o?.value ?? '') }));
  }
  if (Array.isArray(ops?.opciones)) {
    return ops.opciones.map((o, i) => ({ id: String(o?.id ?? i + 1), texto: o?.texto ?? o?.label ?? String(o?.value ?? '') }));
  }
  if (Array.isArray(ops?.items)) {
    return ops.items.map((o, i) => ({ id: String(o?.id ?? i + 1), texto: o?.texto ?? o?.label ?? String(o?.value ?? '') }));
  }
  return [];
};

export default function PreguntaTestRenderer({ question, value, onChange }) {
  const t = (question?.tipo || question?.tipo_pregunta || '').toLowerCase();

  if (t === "seleccion_multiple") {
    return <SeleccionMultipleTest question={question} value={value} onChange={onChange} />;
  }
  if (t === "verdadero_falso") {
    return <VerdaderoFalsoTest question={question} value={value} onChange={onChange} />;
  }
  if (t === "respuesta_corta") {
    return <RespuestaCortaTest value={value} onChange={onChange} />;
  }
  if (t === "completar") {
    return <CompletarTest question={question} value={value} onChange={onChange} />;
  }
  if (t === "ordenamiento") {
    return <OrdenamientoTest question={question} value={value} onChange={onChange} />;
  }
  if (t === "emparejamiento") {
    return <EmparejamientoTest question={question} value={value} onChange={onChange} />;
  }

  return <div className="muted">Tipo no soportado: <code>{t || '—'}</code></div>;
}

/* ============ Selección múltiple (única o multiple) ============ */
function SeleccionMultipleTest({ question, value, onChange }) {
  const opciones = readOptions(question);

  // Inferencia robusta de "selección única" vs "múltiple"
  // Señales aceptadas:
  //  - opciones.max_seleccion o question.max_seleccion
  //  - opciones.multiple / question.multiple (booleanas)
  //  Por defecto: única (radio)
  const raw = question?.opciones?.max_seleccion ?? question?.max_seleccion;
  let maxSel = Number(raw);
  if (!Number.isFinite(maxSel) || maxSel <= 0) {
    // Si hay una bandera explícita de multiple=true, forzamos múltiple (al menos 2)
    const multipleFlag = (question?.opciones?.multiple === true) || (question?.multiple === true);
    maxSel = multipleFlag ? 2 : 1;
  }
  const unique = maxSel === 1;
  if (unique) {
    const curr = typeof value === "string" ? value : "";
    return (
      <div className="options">
        {opciones.map(op => (
          <label key={op.id} className="option">
            <input
              type="radio"
              name={`sel_${question?.id ?? 'q'}`}
              value={op.id}
              checked={curr === op.id}
              onChange={() => onChange(op.id)}
            />
            <span>{op.texto}</span>
          </label>
        ))}
      </div>
    );
  }

  const selected = Array.isArray(value) ? value : [];
  const toggle = (id) => {
    const sid = String(id);
    const has = selected.includes(sid);
    const next = has ? selected.filter(x => x !== sid) : [...selected, sid];
    onChange(next);
  };

  return (
    <div className="options">
      {opciones.map(op => (
        <label key={op.id} className="option">
          <input
            type="checkbox"
            checked={selected.includes(op.id)}
            onChange={() => toggle(op.id)}
          />
          <span>{op.texto}</span>
        </label>
      ))}
    </div>
  );
}

/* ============ Verdadero / Falso ============ */
function VerdaderoFalsoTest({ question, value, onChange }) {
  const curr = typeof value === 'string' ? value : '';
  return (
    <div className="options">
      {[
        { texto: 'Verdadero', valor: 'verdadero' },
        { texto: 'Falso', valor: 'falso' },
      ].map(op => (
        <label key={op.valor} className="option">
          <input
            type="radio"
            name={`vf_${question?.id ?? 'q'}`}
            checked={curr === op.valor}
            onChange={() => onChange(op.valor)}
          />
          <span>{op.texto}</span>
        </label>
      ))}
    </div>
  );
}

/* ============ Respuesta corta ============ */
function RespuestaCortaTest({ value, onChange }) {
  const curr = typeof value === 'string' ? value : '';
  return (
    <input
      className="open-input"
      placeholder="Escribe tu respuesta…"
      value={curr}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/* ============ Completar ============ */
function CompletarTest({ question, value, onChange }) {
  const texto = question?.opciones?.texto_con_espacios || '';
  const blocks = useMemo(() => String(texto).split('_____'), [texto]);
  const n = Math.max(Number(question?.opciones?.numero_espacios ?? 0), blocks.length - 1);
  const curr = useMemo(() => (Array.isArray(value) ? value : Array.from({ length: n }, () => '')), [value, n]);

  useEffect(() => {
    if (!Array.isArray(value) || value.length !== n) {
      onChange(Array.from({ length: n }, () => ''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, question?.id]);

  const set = (i, v) => {
    const next = curr.map((x, idx) => (idx === i ? v : x));
    onChange(next);
  };

  return (
    <div style={{ marginBottom: 12, color: "#374151" }}>
      {blocks.map((chunk, i) => (
        <React.Fragment key={i}>
          <span>{chunk}</span>
          {i < n && (
            <input
              type="text"
              value={curr[i] || ''}
              onChange={(e) => set(i, e.target.value)}
              style={{ minWidth: 120, padding: "4px 8px", margin: "0 6px", borderRadius: 6, border: "1px solid #e5e7eb" }}
              placeholder={`#${i + 1}`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ============ Ordenamiento ============ */
function OrdenamientoTest({ question, value, onChange }) {
  const opciones = (question?.opciones?.opciones || []).map((o, idx) => ({
    id: String(o?.id ?? idx + 1),
    texto: o?.texto ?? o?.label ?? String(o?.value ?? ''),
  }));

  const initial = useMemo(() => {
    return Array.isArray(value) && value.length === opciones.length
      ? value
      : opciones.map(o => o.id);
  }, [value, opciones]);

  const [curr, setCurr] = useState(initial);

  // sync cuando cambie pregunta/valor externo
  useEffect(() => { setCurr(initial); }, [initial]);

  // propaga cambios
  useEffect(() => { onChange(curr); }, [curr]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (idx, dir) => {
    const ni = idx + dir;
    if (ni < 0 || ni >= curr.length) return;
    const copy = [...curr];
    const [el] = copy.splice(idx, 1);
    copy.splice(ni, 0, el);
    setCurr(copy);
  };

  const reset = () => setCurr(opciones.map(o => o.id));

  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button onClick={reset} type="button" className="btn ghost"><RotateCcw size={16} /> Reiniciar</button>
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {curr.map((id, idx) => {
          const it = opciones.find(o => o.id === id);
          return (
            <li key={id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ background: "#eef2ff", color: "#3730a3", padding: "4px 8px", borderRadius: 6, fontSize: 12, minWidth: 28, textAlign: "center" }}>#{idx + 1}</div>
              <div style={{ flex: 1, border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, background: "white" }}>{it?.texto}</div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" onClick={() => move(idx, -1)} className="btn ghost"><ArrowUp size={16} /></button>
                <button type="button" onClick={() => move(idx, +1)} className="btn ghost"><ArrowDown size={16} /></button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ============ Emparejamiento ============ */
function EmparejamientoTest({ question, value, onChange }) {
  const colA = (question?.opciones?.columna_a || []).map((o, i) => ({ id: String(o?.id ?? `A${i + 1}`), texto: o?.texto ?? String(o?.value ?? '') }));
  const colB = (question?.opciones?.columna_b || []).map((o, i) => ({ id: String(o?.id ?? `B${i + 1}`), texto: o?.texto ?? String(o?.value ?? '') }));

  // value esperado: ["aId|bId", ...]
  const pairs = useMemo(() => (Array.isArray(value) ? value : colA.map(a => `${a.id}|`)), [value, colA]);

  // Mapa A -> B derivado de pairs (evita warning: dependemos de value/colA)
  const mapAtoB = useMemo(() => {
    const m = new Map();
    (Array.isArray(pairs) ? pairs : []).forEach(pair => {
      const [a, b] = String(pair).split('|');
      if (a) m.set(a, b || '');
    });
    return m;
  }, [pairs]);

  // Inicializar si viene vacío
  useEffect(() => {
    if (!Array.isArray(value)) {
      onChange(colA.map(a => `${a.id}|`));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const setPair = (aId, bId) => {
    const next = colA.map(a => {
      if (a.id === aId) return `${a.id}|${bId || ''}`;
      const existing = mapAtoB.get(a.id) || '';
      return `${a.id}|${existing}`;
    });
    onChange(next);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "start" }}>
      <div style={{ fontWeight: 600, color: "#374151" }}>Columna A</div>
      <div style={{ fontWeight: 600, color: "#374151" }}>Columna B</div>

      {colA.map((a) => (
        <React.Fragment key={a.id}>
          <div style={{ padding: 10, border: "1px solid #e5e7eb", borderRadius: 8, background: "#f8fafc" }}>{a.texto}</div>
          <div>
            <select
              value={mapAtoB.get(a.id) || ''}
              onChange={(e) => setPair(a.id, e.target.value)}
              style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #e5e7eb", background: "white" }}
            >
              <option value="">Selecciona…</option>
              {colB.map((b) => (
                <option key={b.id} value={b.id}>{b.texto}</option>
              ))}
            </select>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
