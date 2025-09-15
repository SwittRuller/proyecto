// src/pages/NivelTest.js
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useFuncion } from '../context/FuncionContext';
import { Clock, ChevronLeft, ChevronRight, Send, CheckCircle2, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';


// ↓↓↓ pon esto debajo de los imports
const ensureJSON = (v, def = {}) => {
  if (v == null) return def;
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch { return def; }
  }
  return (typeof v === 'object') ? v : def;
};

// Adapta diferentes shapes a lo que espera NivelTest
const toStudentQ = (raw = {}) => ({
  id: String(raw.id ?? raw.pregunta_id ?? raw.uid ?? Math.random().toString(36).slice(2)),
  enunciado: raw.enunciado ?? raw.pregunta ?? raw.texto ?? '',
  tipo: (raw.tipo ?? raw.tipo_pregunta ?? raw.kind ?? '').toLowerCase(),
  opciones: ensureJSON(
    raw.opciones,
    ensureJSON(raw.options, ensureJSON(raw.config, {}))
  ),
  puntos: Number(raw.puntos ?? 1),
});

// Intenta obtener la lista *ya resuelta* tal como hace Examen
const mergeResolvedQuestions = (data = {}) => {
  const candidates =
    [data.questionsResolved, data.resolvedQuestions, data.resueltas, data.resultado,
    data.questions, data.preguntasResueltas, data.resolved, data.preguntas]
      .find(Array.isArray) || [];
  return candidates.map(toStudentQ);
};


/**
 * Tipos soportados (enum):
 * 'seleccion_multiple' | 'emparejamiento' | 'ordenamiento'
 * 'verdadero_falso'   | 'respuesta_corta' | 'completar'
 */

const NivelTest = () => {
  const { codigoCurso, presentacionId } = useParams();// renombrado para evitar warning no-used
  const navigate = useNavigate();
  const { getPresentationQuestions, finishPresentation, getStudentUTMCoins, savePresentationProgress, getLevelTestStatus } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState(null);        // { id, testId, tiempoLimiteMin, porcentajeAprobacion }
  const [preguntas, setPreguntas] = useState([]); // [{ id, enunciado, tipo, opciones: {...} }]
  const [index, setIndex] = useState(0);
  const finishingRef = useRef(false);

  const [coinInfo, setCoinInfo] = useState({ ready: false, eligible: false, premio: 0 });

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


  const answeredCount = useMemo(() => {
    return preguntas.reduce((acc, q) => {
      const v = respuestas[q.id];
      if (v == null) return acc;
      if (Array.isArray(v)) return acc + (v.length > 0 ? 1 : 0);
      return acc + (String(v).trim() ? 1 : 0);
    }, 0);
  }, [respuestas, preguntas]);

  const isFirst = index === 0;
  const isLast = index === total - 1;

  const progressPct = total ? Math.round((answeredCount / total) * 100) : 0;

  const normalizeResult = (res = {}) => {
    const porcentaje = Number(
      res.porcentaje_obtenido ?? res.puntaje ?? res.porcentaje ?? 0
    );
    return {
      porcentaje,
      aprobado: !!res.aprobado,
      puntuacion_obtenida: Number(res.puntuacion_obtenida ?? 0),
      puntuacion_maxima: Number(res.puntuacion_maxima ?? 0),
      tiempo_empleado_segundos: Number(res.tiempo_empleado_segundos ?? 0),
      intento_ordinal: Number(res.intento_ordinal ?? 1),
      eligible_coins: !!(res.eligible_coins ?? false),
      utmcoins_awarded: Number(res.utmcoins_awarded ?? 0),
      premio_utm: Number(res.premio_utm ?? 0),
    };
  };



  // ====== Carga de preguntas ======
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getPresentationQuestions(presentacionId);
      console.log(data)
      setMeta(data.presentacion);

      // --- UTMCoins (igual que antes) ---
      const prem = Number(
        data.presentacion?.premioUTM ??
        data.presentacion?.utmcoinsPremio ?? 0
      );

      if (typeof data.presentacion?.eligibleCoins === 'boolean') {
        setCoinInfo({ ready: true, eligible: !!data.presentacion.eligibleCoins, premio: prem });
      } else if (data.presentacion?.nivelId) {
        try {
          const st = await getLevelTestStatus(data.presentacion.nivelId);
          setCoinInfo({
            ready: true,
            eligible: !!st?.eligibleCoins,
            premio: Number(st?.premioUTM ?? prem)
          });
        } catch {
          setCoinInfo({ ready: false, eligible: false, premio: prem || 0 });
        }
      } else {
        setCoinInfo({ ready: false, eligible: false, premio: prem || 0 });
      }

      // --- Lista final de preguntas (custom + pools resueltos si el backend ya los manda)
      const resolvedList = mergeResolvedQuestions(data);
      const finalQs = resolvedList.length
        ? resolvedList
        : (Array.isArray(data.preguntas) ? data.preguntas.map(toStudentQ) : []);
      setPreguntas(finalQs);

      // --- Restaurar respuestas/índice desde servidor (solo server)
      const rp = data.presentacion?.respuestasParciales || {};
      const restored = (rp && typeof rp === 'object' && 'draft' in rp)
        ? (rp.draft || {})
        : rp || {};
      const normalized = Object.fromEntries(
        Object.entries(restored).map(([k, v]) => [String(k), v])
      );
      setRespuestas(normalized);

      // Índice persistido seguro
      const idxFromDraft = Number(rp?.index);
      if (Number.isFinite(idxFromDraft)) {
        const safe = Math.min(Math.max(0, idxFromDraft), Math.max(0, finalQs.length - 1));
        setIndex(safe);
      } else if (Number.isInteger(data.presentacion?.posicionActual)) {
        const idx = Math.min(
          Math.max(0, data.presentacion.posicionActual),
          Math.max(0, finalQs.length - 1)
        );
        setIndex(idx);
      }
    } catch (e) {
      console.error(e);
      alert(e.message || 'No se pudieron cargar las preguntas');
      navigate(`/curso/${codigoCurso}`);
    } finally {
      setLoading(false);
    }
  }, [presentacionId, getPresentationQuestions, getLevelTestStatus, navigate, codigoCurso]);

  useEffect(() => {
    if (meta?.tiempoLimiteMin) {
      setSecondsLeft(Number(meta.tiempoLimiteMin) * 60);
    }
  }, [meta?.tiempoLimiteMin]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleFinish = async (auto = false) => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    clearTimeout(autosaveTimerRef.current);

    if (!preguntas.length) { finishingRef.current = false; return; }
    if (!auto) {
      const confirm = window.confirm('¿Deseas enviar tus respuestas? No podrás modificarlas después.');
      if (!confirm) { finishingRef.current = false; return; }
    }
    setSubmitting(true);
    try {
      const payload = preguntas.map(q => {
        const v = sanitizeForSchema(q, respuestas[q.id]);
        // Si no hay respuesta, omite "respuesta" para pasar el oneOf
        return v === null
          ? { preguntaId: String(q.id) }
          : { preguntaId: String(q.id), respuesta: v };
      });

      const res = await finishPresentation(presentacionId, payload);
      const norm = normalizeResult(res);

      // Fallback: si aprobó y el server no reporta pago pero sabemos que este intento era elegible,
      // refleja en UI la elegibilidad y el premio esperado.
      let merged = { ...norm };
      if (
        norm.aprobado &&
        Number(norm.utmcoins_awarded) === 0 &&
        coinInfo.ready && coinInfo.eligible && Number(coinInfo.premio) > 0
      ) {
        merged = {
          ...merged,
          eligible_coins: true,
          utmcoins_awarded: Number(coinInfo.premio),
          premio_utm: Number(coinInfo.premio)
        };
      }
      setResultado(merged);
      try { await getStudentUTMCoins(); } catch { }
      clearTimeout(timerRef.current);
      setSecondsLeft(0);
    } catch (e) {
      console.error(e);
      alert(e.message || 'No se pudo finalizar el test');
    } finally {
      setSubmitting(false);
      finishingRef.current = false;
    }
  };

  // ====== Countdown ======
  useEffect(() => {
    if (secondsLeft == null) return;
    if (secondsLeft <= 0) {
      if (!finishingRef.current && !submitting) handleFinish(true);
      return;
    }
    timerRef.current = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [secondsLeft, handleFinish, submitting]); // ← añade 'submitting'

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


  // === AUTOSAVE (debounce a BD) ===
  const lastSavedRef = React.useRef('');
  const autosaveTimerRef = React.useRef(null);

  const doAutosave = React.useCallback(async () => {
    if (!preguntas.length) return;

    // Mapa { preguntaId: valor|null }
    const draft = preguntas.reduce((acc, q) => {
      const v = sanitizeForSchema(q, respuestas[q.id]);
      acc[String(q.id)] = (v === null ? null : v);
      return acc;
    }, {});
    const payload = { draft, index };
    const fingerprint = JSON.stringify(payload);
    if (fingerprint === lastSavedRef.current) return;

    try {
      const payloadArray = Object.entries(draft).map(([preguntaId, v]) => {
        if (v == null) return { preguntaId: String(preguntaId) };
        return { preguntaId: String(preguntaId), respuesta: v };
      });

      // Llama igual que antes:
      await savePresentationProgress(presentacionId, payloadArray, index);
      lastSavedRef.current = fingerprint;
    } catch (e) {
      console.error('Autosave error:', e?.message || e);
    }
  }, [preguntas, respuestas, index, presentacionId, savePresentationProgress]);

  useEffect(() => {
    if (!preguntas.length) return;
    if (submitting || finishingRef.current) return; // ⬅️ evita programar durante finish
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => { doAutosave(); }, 1200);
    return () => clearTimeout(autosaveTimerRef.current);
  }, [respuestas, index, preguntas.length, doAutosave, submitting]);
  // ====== Finalizar =====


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
          <p className="muted">Tu resultado</p>
          <div className="big-score">
            <span>{resultado.porcentaje}%</span>
          </div>
          <div className="result-grid">
            <div><b>{resultado.puntuacion_obtenida}</b><span>Acertadas</span></div>
            <div><b>{resultado.puntuacion_maxima}</b><span>Puntos máx.</span></div>
            <div><b>{Math.floor((resultado.tiempo_empleado_segundos || 0) / 60)}m {Math.floor((resultado.tiempo_empleado_segundos || 0) % 60)}s</b><span>Tiempo</span></div>
            <div><b className={resultado.aprobado ? "ok" : "fail"}>{resultado.aprobado ? "Aprobado" : "No aprobado"}</b><span>Estado</span></div>
            <div><b>{resultado.intento_ordinal}</b><span>Intento</span></div>
            <div>
              <b>{(resultado.eligible_coins || (resultado.utmcoins_awarded > 0)) ? 'Sí' : 'No'}</b>
              <span>Elegible UTMCoins</span>
            </div>
            <div><b>{resultado.utmcoins_awarded}</b><span>UTMCoins ganadas</span></div>
          </div>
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
            {coinInfo.ready && (
              <span
                className={`chip ${coinInfo.eligible ? 'chip-win' : 'chip-lock'}`}
                title={
                  coinInfo.eligible
                    ? (coinInfo.premio > 0
                      ? `Si apruebas, ganas ${coinInfo.premio} UTMCoins`
                      : 'Si apruebas, ganas UTMCoins')
                    : 'Este intento no otorga UTMCoins'
                }
              >
                {coinInfo.eligible
                  ? (coinInfo.premio > 0 ? `Con UTMCoins (+${coinInfo.premio})` : 'Con UTMCoins')
                  : 'Sin UTMCoins'}
              </span>
            )}
          </div>
        </div>

        <div className="global-progress">
          <div className="gp-track">
            <div className="gp-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="gp-label">{progressPct}% completado</span>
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

          <div className="q-actions sticky">
            <button className="btn ghost" onClick={handlePrev} disabled={isFirst}>
              <ChevronLeft size={18} /> Anterior
            </button>

            <div className="q-actions-center">
              <span className="muted small">
                {answeredCount}/{total} respondidas
              </span>
            </div>

            <button
              className={`btn primary ${isLast ? "send" : ""}`}
              onClick={() => (isLast ? handleFinish(false) : handleNext())}
              disabled={submitting}
            >
              {isLast ? (<><Send size={18} /> Enviar Test</>) : (<>Siguiente <ChevronRight size={18} /></>)}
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
    const choose = (id) => {
      const sid = String(id);
      if (unique) {
        onChange([sid]);       // ← siempre exactamente 1
      } else {
        const has = selected.includes(sid);
        const next = has ? selected.filter(x => x !== sid) : [...selected, sid];
        onChange(next);
      }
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
                onChange={() => choose(sid)}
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
.test-container{ max-width: 980px; margin: 0 auto; padding: 18px; }
.test-header{ display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom: 12px; }
.test-header h1{ margin:0; font-size: 1.4rem; color:#0b3b7a; }
.muted{ color:#6b7280; }
.muted.small{ font-size:.85rem; }
.test-meta{ display:flex; align-items:center; gap:10px; }
.timer{ display:flex; align-items:center; gap:6px; font-weight:700; border:1px solid #e5e7eb; border-radius:999px; padding:6px 10px; background:#fff; }
.timer.warn{ color:#b91c1c; border-color:#fecaca; background:#fff1f2; }
.chips{ display:flex; gap:8px; }
.chip{ border:1px solid #e5e7eb; border-radius:999px; padding:6px 10px; font-weight:600; background:#fff; }

.global-progress{ margin-top:10px; display:flex; align-items:center; gap:10px; }
.gp-track{ flex:1; background:#f2f4f7; border-radius:999px; height:10px; overflow:hidden; box-shadow: inset 0 1px 2px rgba(0,0,0,.04); }
.gp-fill{ height:100%; width:0; background:#2563eb; transition: width .35s ease; }
.gp-label{ font-size:.85rem; color:#6b7280; min-width:110px; text-align:right; }

.nav-questions{ display:flex; flex-wrap:wrap; gap:6px; margin: 10px 0 14px; }
.nav-dot{ width:36px; height:36px; border-radius:10px; border:1px solid #e5e7eb; background:#fff; font-weight:700; transition: all .2s ease; }
.nav-dot:hover{ transform: translateY(-2px); box-shadow:0 6px 18px rgba(0,0,0,.06); }
.nav-dot.active{ border-color:#c7d2fe; background:#eef2ff; color:#3730a3; }
.nav-dot.done{ border-color:#bbf7d0; background:#ecfdf5; color:#065f46; }

.question-card{ background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:18px; box-shadow:0 8px 28px rgba(0,0,0,.06); }
.q-head{ display:flex; align-items:center; justify-content:space-between; color:#6b7280; font-size:.9rem; gap:10px; }
.q-index{ font-weight:700; color:#111827; }
.q-type{ border:1px dashed #e5e7eb; padding:4px 8px; border-radius:999px; background:#fff; font-weight:600; }
.q-title{ margin: 10px 0 14px; color:#0f172a; }

.options{ display:grid; gap:10px; }
.option{ display:flex; align-items:center; gap:10px; border:1px solid #e5e7eb; padding:12px; border-radius:12px; background:#fff; transition:.2s; }
.option:hover{ border-color:#c7d2fe; background:#f8fafc; }
.open-input{ width:100%; min-height: 120px; padding:12px; border:1px solid #e5e7eb; border-radius:12px; }

.q-actions{ display:flex; align-items:center; gap:10px; margin-top: 16px; }
.q-actions.sticky{ position: sticky; bottom: 12px; background:linear-gradient(180deg, rgba(255,255,255,.65), #fff); padding:10px; border-radius:14px; border:1px solid #e5e7eb; }
.q-actions-center{ flex:1; display:flex; justify-content:center; }

.btn{ display:inline-flex; align-items:center; gap:8px; padding:10px 14px; border-radius:12px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; transition:.2s; }
.btn:hover{ transform: translateY(-1px); box-shadow:0 10px 24px rgba(0,0,0,.06); }
.btn.ghost{ background:#fff; }
.btn.primary{ background:#2563eb; color:#fff; border-color:#2563eb; }
.btn.primary.send{ background:#0f766e; border-color:#0f766e; } /* verde al enviar */
.btn:disabled{ opacity:.6; cursor:not-allowed; }

.result-card{ text-align:center; background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding: 28px; max-width:560px; margin: 40px auto; box-shadow:0 10px 30px rgba(0,0,0,.08); }
.result-card h2{ margin: 8px 0 10px; color:#0b3b7a; }
.big-score{ font-size:48px; font-weight:900; color:#111827; line-height:1; margin: 10px 0 6px; }
.big-score span{ display:inline-block; padding:6px 12px; border-radius:12px; background:#eef2ff; color:#3730a3; border:1px solid #c7d2fe; }
.result-grid{ display:grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap:10px; margin-top:12px; }
.result-grid > div{ background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:10px; }
.result-grid b{ display:block; font-size:1.1rem; }
.result-grid span{ color:#6b7280; font-size:.85rem; }
.ok{ color:#065f46; }
.fail{ color:#b91c1c; }
.chip-win{
  border-color:#b7e4c7;
  background:#ecfdf5;
  color:#047857;
  font-weight:700;
}
.chip-lock{
  border-color:#fde68a;
  background:#fffbeb;
  color:#92400e;
  font-weight:700;
}

.skeleton{ background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%); background-size: 400% 100%; animation: shimmer 1.4s infinite; border-radius: 14px; }
.skeleton.title{ height: 28px; }
.skeleton.row{ height: 18px; }
.skeleton.card{ height: 200px; }
@keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }

@media (max-width: 860px){
  .test-header{ flex-direction:column; }
  .result-grid{ grid-template-columns: repeat(2, minmax(0,1fr)); }
}
`;

export default NivelTest;
