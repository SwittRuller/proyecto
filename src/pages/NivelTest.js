// src/pages/NivelTest.js
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useFuncion } from '../context/FuncionContext';
import { Clock, ChevronLeft, ChevronRight, Send, CheckCircle2, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';

/**
 * Tipos soportados (enum):
 * 'seleccion_multiple' | 'emparejamiento' | 'ordenamiento'
 * 'verdadero_falso'   | 'respuesta_corta' | 'completar'
 */

const NivelTest = () => {
  const { codigoCurso, presentacionId } = useParams();// renombrado para evitar warning no-used
  const navigate = useNavigate();
  const { getPresentationQuestions, finishPresentation } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState(null);        // { id, testId, tiempoLimiteMin, porcentajeAprobacion }
  const [preguntas, setPreguntas] = useState([]); // [{ id, enunciado, tipo, opciones: {...} }]
  const [index, setIndex] = useState(0);

  // respuestas[qId] =
  //   seleccion_multiple: string[]
  //   verdadero_falso:   'verdadero'|'falso'
  //   respuesta_corta:   string
  //   completar:         string[]
  //   ordenamiento:      string[] (ids)
  //   emparejamiento:    string[] (["aId|bId", ...])
  const [respuestas, setRespuestas] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [resultado, setResultado] = useState(null);  // { puntaje, aprobado }

  // Timer
  const [secondsLeft, setSecondsLeft] = useState(null);
  const timerRef = useRef(null);

  const total = preguntas.length;
  const current = preguntas[index];

  // ====== Carga de preguntas ======
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPresentationQuestions(presentacionId);
      setMeta(data.presentacion);
      const qs = Array.isArray(data.preguntas) ? data.preguntas : [];

      // Normaliza ids a string
      const norm = qs.map(q => ({ ...q, id: String(q.id) }));
      setPreguntas(norm);

      // Timer
      if (data.presentacion?.tiempoLimiteMin) {
        setSecondsLeft(data.presentacion.tiempoLimiteMin * 60);
      }
    } catch (e) {
      console.error(e);
      alert(e.message || 'No se pudieron cargar las preguntas');
      navigate(`/curso/${codigoCurso}`);
    } finally {
      setLoading(false);
    }
  }, [presentacionId, getPresentationQuestions, navigate, codigoCurso]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ====== Countdown ======
  useEffect(() => {
    if (secondsLeft == null) return;
    if (secondsLeft <= 0) {
      handleFinish(true); // auto-submit
      return;
    }
    timerRef.current = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [secondsLeft]); // eslint-disable-line

  const formatTime = s => {
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  };

  // ====== Navegación ======
  const handlePrev = () => setIndex(i => Math.max(i - 1, 0));
  const handleNext = () => setIndex(i => Math.min(i + 1, total - 1));
  const goTo = (i) => setIndex(i);

  // ====== Responder (sin feedback) ======
  const setAnswer = (qId, value) => {
    setRespuestas(prev => ({ ...prev, [qId]: value }));
  };

  const answeredCount = useMemo(() => {
    return preguntas.reduce((acc, q) => {
      const v = respuestas[q.id];
      if (v == null) return acc;
      if (Array.isArray(v)) return acc + (v.length > 0 ? 1 : 0);
      return acc + (String(v).trim() ? 1 : 0);
    }, 0);
  }, [respuestas, preguntas]);

  // ====== Sanitizador de payload ======
  const sanitizeForSchema = (q, raw) => {
    const t = (q?.tipo || '').toLowerCase();
    if (raw == null) return null;

    // Devuelve string | string[] | null (nunca objetos)
    if (t === 'seleccion_multiple') {
      const arr = Array.isArray(raw) ? raw : [raw];
      const clean = arr.map(v => String(v).trim()).filter(Boolean);
      return clean.length ? clean : null;
    }

    if (t === 'verdadero_falso') {
      const s = String(raw).trim(); // esperamos "1" o "2" (IDs)
      return s || null;
    }

    if (t === 'respuesta_corta') {
      const s = String(raw).trim();
      return s || null;
    }

    if (t === 'completar') {
      const arr = Array.isArray(raw) ? raw : [raw];
      const clean = arr.map(v => String(v).trim()).filter(Boolean);
      return clean.length ? clean : null;
    }

    if (t === 'ordenamiento') {
      const arr = Array.isArray(raw) ? raw : [raw];
      const clean = arr.map(v => String(v).trim()).filter(Boolean);
      return clean.length ? clean : null;
    }

    if (t === 'emparejamiento') {
      // Esperamos ["aId|bId", ...]
      const arr = Array.isArray(raw) ? raw : [raw];
      const clean = arr
        .map(v => String(v).trim())
        .filter(s => !!s && s.includes('|'));
      return clean.length ? clean : null;
    }

    const s = String(raw).trim();
    return s || null;
  };

  // ====== Finalizar ======
  const handleFinish = async (auto = false) => {
    if (!preguntas.length) return;
    if (!auto) {
      const confirm = window.confirm('¿Deseas enviar tus respuestas? No podrás modificarlas después.');
      if (!confirm) return;
    }
    setSubmitting(true);
    try {
      const payload = preguntas.map(q => {
        const v = sanitizeForSchema(q, respuestas[q.id]);
        console.log(v)
        // Si no hay respuesta, omite "respuesta" para pasar el oneOf
        return v === null
          ? { preguntaId: String(q.id) }
          : { preguntaId: String(q.id), respuesta: v };
      });

      const res = await finishPresentation(presentacionId, payload);
      setResultado(res);
      clearTimeout(timerRef.current);
      setSecondsLeft(0);
    } catch (e) {
      console.error(e);
      alert(e.message || 'No se pudo finalizar el test');
    } finally {
      setSubmitting(false);
    }
  };

  // ====== UI ======
  if (loading) {
    return (
      <div className="test-wrap">
        <div className="skeleton title" />
        <div className="skeleton row" />
        <div className="skeleton card" />
        <style>{css}</style>
      </div>
    );
  }

  if (resultado) {
    return (
      <div className="test-container">
        <div className="result-card">
          <CheckCircle2 size={40} />
          <h2>Resultado</h2>
          <p>Puntaje: <strong>{resultado.puntaje}%</strong></p>
          <p>Estado: {resultado.aprobado ? <b className="ok">APROBADO</b> : <b className="fail">NO APROBADO</b>}</p>
          <button className="btn" onClick={() => navigate(`/curso/${codigoCurso}`)}>Volver al curso</button>
        </div>
        <style>{css}</style>
      </div>
    );
  }

  return (
    <div className="test-container">
      <header className="test-header">
        <div>
          <h1>Test del Nivel</h1>
          <p className="muted">Responde y envía. No hay pistas ni retroalimentación.</p>
        </div>
        <div className="test-meta">
          {meta?.tiempoLimiteMin ? (
            <div className={`timer ${secondsLeft <= 30 ? 'warn' : ''}`}>
              <Clock size={18} /> <span>{formatTime(secondsLeft)}</span>
            </div>
          ) : null}
          <div className="chips">
            <span className="chip">{answeredCount}/{total} respondidas</span>
            {meta?.porcentajeAprobacion ? (
              <span className="chip">Aprobación: {meta.porcentajeAprobacion}%</span>
            ) : null}
          </div>
        </div>
      </header>

      {/* Navegación por preguntas */}
      <div className="nav-questions">
        {preguntas.map((q, i) => {
          const v = respuestas[q.id];
          const done = Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim());
          return (
            <button
              key={q.id}
              className={`nav-dot ${i === index ? 'active' : ''} ${done ? 'done' : ''}`}
              onClick={() => goTo(i)}
              title={`Ir a pregunta ${i + 1}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Cuerpo de pregunta */}
      {current && (
        <div className="question-card">
          <div className="q-head">
            <span className="q-index">Pregunta {index + 1} de {total}</span>
            <span className="q-type">{labelTipo(current.tipo)}</span>
          </div>
          <h3 className="q-title">{current.enunciado}</h3>
          <ExamQuestion
            key={current.id}
            question={current}
            value={respuestas[current.id]}
            onChange={(val) => setAnswer(current.id, val)}
          />

          <div className="q-actions">
            <button className="btn ghost" onClick={handlePrev} disabled={index === 0}>
              <ChevronLeft size={18} /> Anterior
            </button>
            <button className="btn ghost" onClick={handleNext} disabled={index === total - 1}>
              Siguiente <ChevronRight size={18} />
            </button>
            <div style={{ flex: 1 }} />
            <button className="btn primary" onClick={() => handleFinish(false)} disabled={submitting}>
              <Send size={18} /> Enviar Test
            </button>
          </div>
        </div>
      )}

      <style>{css}</style>
    </div>
  );
};

/* ===============================
 *  RENDERERS MODO EXAMEN (sin feedback)
 * =============================== */

function ExamQuestion({ question, value, onChange }) {
  const t = (question?.tipo || '').toLowerCase();

  if (t === 'seleccion_multiple') {
    const ops = readOptions(question);
    const selected = Array.isArray(value) ? value : [];
    const toggle = (id) => {
      const sid = String(id);
      const has = selected.includes(sid);
      const next = has ? selected.filter(x => x !== sid) : [...selected, sid];
      onChange(next);
    };
    const unique = Number(question?.opciones?.max_seleccion ?? 0) === 1;

    return (
      <div className="options">
        {ops.map(op => {
          const sid = String(op.id);
          const checked = selected.includes(sid);
          return (
            <label key={sid} className="option">
              <input
                type={unique ? 'radio' : 'checkbox'}
                name={`sel_${question.id}`}
                value={sid}
                checked={checked}
                onChange={() => toggle(sid)}
              />
              <span>{op.texto}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (t === 'verdadero_falso') {
    const ops = readOptions(question); // [{id,texto},{id,texto}]
    const curr = typeof value === 'string' ? value : '';
    return (
      <div className="options">
        {ops.map(op => {
          const sid = String(op.id);
          return (
            <label key={sid} className="option">
              <input
                type="radio"
                name={`vf_${question.id}`}
                checked={curr === sid}
                onChange={() => onChange(sid)}
              />
              <span>{op.texto}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (t === 'respuesta_corta') {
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

  if (t === 'completar') {
    return (
      <CompletarField question={question} value={value} onChange={onChange} />
    );
  }

  if (t === 'ordenamiento') {
    return (
      <OrdenamientoField question={question} value={value} onChange={onChange} />
    );
  }

  if (t === 'emparejamiento') {
    return (
      <EmparejamientoField question={question} value={value} onChange={onChange} />
    );
  }

  // Fallback
  return <div className="muted">Tipo no soportado: <code>{question?.tipo}</code></div>;
}

/* -------- Subcomponentes con hooks internos (evitan hooks condicionales) -------- */

function CompletarField({ question, value, onChange }) {
  // DB: opciones = { espacios: [{id,posicion}, ...] }
  const espacios = Array.isArray(question?.opciones?.espacios)
    ? question.opciones.espacios
    : [];

  const n = Math.max(1, espacios.length);
  const curr = Array.isArray(value) ? value : Array.from({ length: n }, () => '');

  const set = (i, v) => {
    const next = curr.map((x, idx) => (idx === i ? v : x));
    onChange(next);
  };

  React.useEffect(() => {
    if (!Array.isArray(value) || value.length !== n) {
      onChange(Array.from({ length: n }, () => ''));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, question?.id]);

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {Array.from({ length: n }).map((_, i) => (
        <input
          key={i}
          type="text"
          value={curr[i] || ''}
          onChange={(e) => set(i, e.target.value)}
          style={{ minWidth: 120, padding: "6px 10px", borderRadius: 8, border: "1px solid #e5e7eb" }}
          placeholder={`Espacio #${i + 1}`}
        />
      ))}
    </div>
  );
}

function OrdenamientoField({ question, value, onChange }) {
  const opciones = (question?.opciones?.opciones || []).map((o, idx) => ({
    id: String(o?.id ?? idx + 1),
    texto: o?.texto ?? o?.label ?? String(o?.value ?? ''),
  }));

  const curr = Array.isArray(value) && value.length === opciones.length
    ? value
    : opciones.map(o => o.id);

  useEffect(() => {
    if (!Array.isArray(value) || value.length !== opciones.length) {
      onChange(opciones.map(o => o.id));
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

  const reset = () => onChange(opciones.map(o => o.id));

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

function EmparejamientoField({ question, value, onChange }) {
  const colA = (question?.opciones?.columna_a || []).map((o, i) => ({ id: String(o?.id ?? `A${i + 1}`), texto: o?.texto ?? String(o?.value ?? '') }));
  const colB = (question?.opciones?.columna_b || []).map((o, i) => ({ id: String(o?.id ?? `B${i + 1}`), texto: o?.texto ?? String(o?.value ?? '') }));

  // valor como ["aId|bId", ...]
  const curr = Array.isArray(value) ? value : [];
  const mapAtoB = useMemo(() => {
    const m = new Map();
    curr.forEach(pair => {
      const [a, b] = String(pair).split('|');
      if (a) m.set(a, b || '');
    });
    return m;
  }, [curr]);

  useEffect(() => {
    if (!Array.isArray(value)) {
      const init = colA.map(a => `${a.id}|`);
      onChange(init);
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

/* ----------------- Helpers ----------------- */

const labelTipo = (t) => {
  switch ((t || '').toLowerCase()) {
    case 'seleccion_multiple': return 'Selección múltiple';
    case 'verdadero_falso': return 'Verdadero / Falso';
    case 'respuesta_corta': return 'Respuesta corta';
    case 'completar': return 'Completar espacios';
    case 'ordenamiento': return 'Ordenamiento';
    case 'emparejamiento': return 'Emparejamiento';
    default: return t || 'Pregunta';
  }
};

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

const css = `
.test-container{ max-width: 900px; margin: 0 auto; padding: 18px; }
.test-header{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom: 10px; }
.muted{ color:#6b7280; }
.test-meta{ display:flex; align-items:center; gap:12px; }
.timer{ display:flex; align-items:center; gap:6px; font-weight:700; border:1px solid #e5e7eb; border-radius:999px; padding:6px 10px; }
.timer.warn{ color:#b91c1c; border-color:#fecaca; background:#fff1f2; }
.chips{ display:flex; gap:8px; }
.chip{ border:1px solid #e5e7eb; border-radius:999px; padding:6px 10px; font-weight:600; background:#fff; }

.nav-questions{ display:flex; flex-wrap:wrap; gap:6px; margin: 8px 0 12px; }
.nav-dot{ width:36px; height:36px; border-radius:10px; border:1px solid #e5e7eb; background:#fff; font-weight:700; }
.nav-dot.active{ border-color:#c7d2fe; background:#eef2ff; color:#3730a3; }
.nav-dot.done{ border-color:#bbf7d0; background:#ecfdf5; color:#065f46; }

.question-card{ background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:16px; }
.q-head{ display:flex; align-items:center; justify-content:space-between; color:#6b7280; font-size:.9rem; }
.q-title{ margin: 8px 0 12px; }
.options{ display:grid; gap:10px; }
.option{ display:flex; align-items:center; gap:10px; border:1px solid #e5e7eb; padding:10px; border-radius:12px; background:#fff; }
.open-input{ width:100%; min-height: 120px; padding:10px; border:1px solid #e5e7eb; border-radius:12px; }

.q-actions{ display:flex; align-items:center; gap:8px; margin-top: 14px; }
.btn{ display:inline-flex; align-items:center; gap:8px; padding:10px 14px; border-radius:12px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; }
.btn.ghost{ background:#fff; }
.btn.primary{ background:#2563eb; color:#fff; border-color:#2563eb; }
.btn:disabled{ opacity:.6; cursor:not-allowed; }

.result-card{ text-align:center; background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding: 26px; max-width:520px; margin: 40px auto; }
.result-card h2{ margin: 8px 0 6px; }
.ok{ color:#065f46; }
.fail{ color:#b91c1c; }

.skeleton{ background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%); background-size: 400% 100%; animation: shimmer 1.4s infinite; border-radius: 14px; }
.skeleton.title{ height: 28px; }
.skeleton.row{ height: 18px; }
.skeleton.card{ height: 200px; }
@keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }
`;

export default NivelTest;
