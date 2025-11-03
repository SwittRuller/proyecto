// src/pages/NivelTest.js
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useFuncion } from '../context/FuncionContext';
import { Clock, ChevronLeft, ChevronRight, Send, CheckCircle2 } from 'lucide-react';
import PreguntaExamTestRenderer from './tareas/renderers/PreguntaExamTestRenderer';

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
  id: String(raw.uid ?? raw.id ?? raw.pregunta_id ?? raw.uid ?? Math.random().toString(36).slice(2)),
  enunciado: raw.enunciado ?? raw.pregunta ?? raw.texto ?? '',
  tipo: (raw.tipo ?? raw.tipo_pregunta ?? raw.kind ?? '').toLowerCase(),
  opciones: ensureJSON(raw.opciones, ensureJSON(raw.options, ensureJSON(raw.config, {}))),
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
  const lastSavedRef = useRef('');

  const [coinInfo, setCoinInfo] = useState({ ready: false, eligible: false, premio: 0 });

  // respuestas[qId] =
  //   seleccion_multiple: string[]
  //   verdadero_falso:   string (id opción)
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

  const respuestasRef = useRef(respuestas);
  const preguntasRef = useRef(preguntas);
  const indexRef = useRef(index);

  useEffect(() => { respuestasRef.current = respuestas; }, [respuestas]);
  useEffect(() => { preguntasRef.current = preguntas; }, [preguntas]);
  useEffect(() => { indexRef.current = index; }, [index]);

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
    const porcentaje = Number(res.porcentaje_obtenido ?? res.puntaje ?? res.porcentaje ?? 0);
    return {
      porcentaje,
      aprobado: !!res.aprobado,
      puntuacion_obtenida: Number(res.puntuacion_obtenida ?? 0),
      puntuacion_maxima: Number(res.puntuacion_maxima ?? 0),
      respuestas_correctas: Number(res.respuestas_correctas ?? NaN), // 👈 nuevo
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
      setMeta(data.presentacion);

      // ▶️ Si el intento ya terminó, mostrar directamente el resultado y salir
      if (data.presentacion?.estado && data.presentacion.estado !== 'en_progreso') {
        const resultFromMeta = normalizeResult({
          // el normalizador que ya tienes espera snake_case, así que mapeamos:
          porcentaje_obtenido: data.presentacion.porcentajeObtenido,
          puntuacion_obtenida: data.presentacion.puntuacionObtenida,
          puntuacion_maxima: data.presentacion.puntuacionMaxima,
          aprobado: data.presentacion.aprobado,
          tiempo_empleado_segundos: data.presentacion.tiempoEmpleadoSeg,
          intento_ordinal: data.presentacion.intentoOrdinal,
          // opcionales (si algún día los incluye tu backend en este GET):
          eligible_coins: data.presentacion.eligibleCoins ?? false,
          utmcoins_awarded: data.presentacion.utmcoinsAwarded ?? 0,
          premio_utm: data.presentacion.premioUTM ?? data.presentacion.utmcoinsPremio ?? 0,
        });

        setResultado(resultFromMeta);
        setPreguntas([]);     // no hay preguntas que mostrar
        setRespuestas({});    // limpia cualquier draft
        setSecondsLeft(null); // evita que corra el countdown / auto-finish
        return;               // el finally de abajo hará setLoading(false)
      }

      // --- Tiempo desde servidor (NO reiniciar el contador)
      const dl = data.presentacion?.deadlineAt || data.presentacion?.fecha_limite;
      const nowSrv = data.presentacion?.serverNow;

      if (dl) {
        const serverNow = nowSrv ? new Date(nowSrv) : new Date();
        const rem = Math.max(0, Math.floor((new Date(dl) - serverNow) / 1000));
        setSecondsLeft(rem);
      } else if (Number.isFinite(data.presentacion?.secondsLeft)) {
        setSecondsLeft(Number(data.presentacion.secondsLeft));
      } else if (Number.isFinite(data.presentacion?.tiempoRestanteSeg)) {
        setSecondsLeft(Number(data.presentacion.tiempoRestanteSeg));
      } else if (data.presentacion?.tiempoLimiteMin) {
        setSecondsLeft(Number(data.presentacion.tiempoLimiteMin) * 60);
      }

      // --- UTMCoins ---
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

      // --- Lista final de preguntas
      const resolvedList = mergeResolvedQuestions(data);
      const finalQs = resolvedList.length
        ? resolvedList
        : (Array.isArray(data.preguntas) ? data.preguntas.map(toStudentQ) : []);
      setPreguntas(finalQs);

      // --- Restaurar respuestas/índice
      const rp = data.presentacion?.respuestasParciales || {};
      const restored = (rp && typeof rp === 'object' && 'draft' in rp)
        ? (rp.draft || {})
        : rp || {};
      const normalized = Object.fromEntries(
        Object.entries(restored).map(([k, v]) => [String(k), v])
      );
      setRespuestas(normalized);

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

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleFinish = async (auto = false) => {
    if (finishingRef.current) return;
    finishingRef.current = true;

    if (!preguntas.length) { finishingRef.current = false; return; }
    if (!auto) {
      const confirm = window.confirm('¿Deseas enviar tus respuestas? No podrás modificarlas después.');
      if (!confirm) { finishingRef.current = false; return; }
    }
    setSubmitting(true);
    try {
      const payload = preguntas.map(q => {
        const v = sanitizeForSchema(q, respuestas[q.id]);
        return v === null
          ? { preguntaId: String(q.id) }
          : { preguntaId: String(q.id), respuesta: v };
      });

      const res = await finishPresentation(presentacionId, payload);
      const norm = normalizeResult(res);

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
  }, [secondsLeft, handleFinish, submitting]);

  const formatTime = s => {
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  };

  const doAutosave = useCallback(async (forcedIndex = null) => {
    const preguntasNow = preguntasRef.current;
    if (!preguntasNow.length) return;

    const idxToSave = Number.isInteger(forcedIndex) ? forcedIndex : indexRef.current;
    const respuestasNow = respuestasRef.current;

    const draft = preguntasNow.reduce((acc, q) => {
      const v = sanitizeForSchema(q, respuestasNow[q.id]);
      acc[String(q.id)] = (v === null ? null : v);
      return acc;
    }, {});

    const fingerprint = JSON.stringify({ draft, index: idxToSave });
    if (fingerprint === lastSavedRef.current) return;

    try {
      const payloadArray = Object.entries(draft).map(([preguntaId, v]) =>
        v == null
          ? { preguntaId: String(preguntaId) }
          : { preguntaId: String(preguntaId), respuesta: v }
      );
      await savePresentationProgress(presentacionId, payloadArray, idxToSave);
      lastSavedRef.current = fingerprint;
    } catch (e) {
      console.error('Autosave error:', e?.message || e);
    }
  }, [presentacionId, savePresentationProgress]);

  // ====== Navegación ======
  const handlePrev = async () => {
    const next = Math.max(index - 1, 0);
    await doAutosave(next);
    setIndex(next);
  };

  const handleNext = async () => {
    const next = Math.min(index + 1, total - 1);
    await doAutosave(next);
    setIndex(next);
  };

  const goTo = async (i) => {
    const next = Math.min(Math.max(0, i), Math.max(0, total - 1));
    await doAutosave(next);
    setIndex(next);
  };

  useEffect(() => {
    return () => { doAutosave(); }; // solo al desmontar
  }, []); // eslint-disable-line

  useEffect(() => {
    const onBeforeUnload = () => { doAutosave(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [doAutosave]);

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
      const s = String(raw).trim();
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

    if (t === 'seleccion_simple' || t === 'single_choice' || t === 'multiple_choice') {
      // si el renderer guardó array (por usar el mismo componente), toma el primero
      if (Array.isArray(raw)) {
        const s = (raw[0] ?? '').toString().trim();
        return s || null;
      }
      const s = String(raw).trim();
      return s || null;
    }

    const s = String(raw).trim();
    return s || null;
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
        <div className="th-left">
          <h1>Test del Nivel</h1>
          <p className="muted">Responde y envía. No hay pistas ni retroalimentación.</p>
        </div>

        <div className="th-right">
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

          <PreguntaExamTestRenderer
            key={current.id}
            question={current}
            value={respuestas[current.id]}
            onChange={(val) => setAnswer(current.id, val)}
          />

          <div className="q-actions sticky">
            <button className="btn ghost" onClick={handlePrev} disabled={isFirst}>
              <ChevronLeft size={18} /> <span className="btn-label">Anterior</span>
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
              {isLast ? (
                <>
                  <Send size={18} /> <span className="btn-label">Enviar Test</span>
                </>
              ) : (
                <>
                  <span className="btn-label">Siguiente</span> <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <style>{css}</style>
    </div>
  );
};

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

const css = `
.test-container{
  max-width: 980px;
  margin: 0 auto;
  padding: 18px;
}
.test-header{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap:16px;
  margin-bottom: 12px;
  flex-wrap:wrap;
}
.th-left{
  min-width:0;
  flex:1 1 auto;
}
.th-right{
  min-width:0;
  flex:1 1 auto;
  display:flex;
  flex-direction:column;
  gap:10px;
}
.test-header h1{
  margin:0;
  font-size: clamp(1.1rem, 0.4vw + 1rem, 1.4rem);
  color:#0b3b7a;
  font-weight: 700;
}
.muted{
  color:#6b7280;
}
.muted.small{
  font-size:.85rem;
}
.test-meta{
  display:flex;
  flex-wrap:wrap;
  align-items:flex-start;
  gap:10px 12px;
}
.timer{
  display:flex;
  align-items:center;
  gap:6px;
  font-weight:700;
  border:1px solid #e5e7eb;
  border-radius:999px;
  padding:6px 10px;
  background:#fff;
  font-size:.9rem;
  line-height:1.2;
}
.timer.warn{
  color:#b91c1c;
  border-color:#fecaca;
  background:#fff1f2;
}
.chips{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
}
.chip{
  border:1px solid #e5e7eb;
  border-radius:999px;
  padding:6px 10px;
  font-weight:600;
  background:#fff;
  font-size:.8rem;
  line-height:1.2;
  white-space:nowrap;
}

/* progreso global */
.global-progress{
  margin-top:4px;
  display:flex;
  align-items:center;
  gap:10px;
  flex-wrap:wrap;
}
.gp-track{
  flex:1;
  background:#f2f4f7;
  border-radius:999px;
  height:10px;
  overflow:hidden;
  box-shadow: inset 0 1px 2px rgba(0,0,0,.04);
  min-width:120px;
}
.gp-fill{
  height:100%;
  width:0;
  background:#2563eb;
  transition: width .35s ease;
}
.gp-label{
  font-size:.85rem;
  color:#6b7280;
  min-width:max-content;
  text-align:right;
}

/* nav preguntas */
.nav-questions{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
  margin: 10px 0 14px;
  max-width:100%;
}
.nav-dot{
  width:36px;
  height:36px;
  border-radius:10px;
  border:1px solid #e5e7eb;
  background:#fff;
  font-weight:700;
  transition: all .2s ease;
  font-size:.9rem;
  line-height:36px;
  text-align:center;
  flex:0 0 auto;
}
.nav-dot:hover{
  transform: translateY(-2px);
  box-shadow:0 6px 18px rgba(0,0,0,.06);
}
.nav-dot.active{
  border-color:#c7d2fe;
  background:#eef2ff;
  color:#3730a3;
}
.nav-dot.done{
  border-color:#bbf7d0;
  background:#ecfdf5;
  color:#065f46;
}

/* tarjeta pregunta */
.question-card{
  background:#fff;
  border:1px solid #e5e7eb;
  border-radius:16px;
  padding:18px;
  box-shadow:0 8px 28px rgba(0,0,0,.06);
}
.q-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  color:#6b7280;
  font-size:.9rem;
  gap:10px;
  flex-wrap:wrap;
}
.q-index{
  font-weight:700;
  color:#111827;
}
.q-type{
  border:1px dashed #e5e7eb;
  padding:4px 8px;
  border-radius:999px;
  background:#fff;
  font-weight:600;
  font-size:.8rem;
  line-height:1.2;
}
.q-title{
  margin: 10px 0 14px;
  color:#0f172a;
  font-size: clamp(1rem, .3vw + .9rem, 1.05rem);
  line-height:1.4;
}
.options{
  display:grid;
  gap:10px;
}
.option{
  display:flex;
  align-items:flex-start;
  gap:10px;
  border:1px solid #e5e7eb;
  padding:12px;
  border-radius:12px;
  background:#fff;
  transition:.2s;
  line-height:1.4;
}
.option:hover{
  border-color:#c7d2fe;
  background:#f8fafc;
}
.open-input{
  width:100%;
  min-height: 120px;
  padding:12px;
  border:1px solid #e5e7eb;
  border-radius:12px;
  font-size:1rem;
  line-height:1.4;
}

/* acciones pregunta */
.q-actions{
  display:flex;
  align-items:center;
  gap:10px;
  margin-top: 16px;
}
.q-actions.sticky{
  position: sticky;
  bottom: 12px;
  background:linear-gradient(180deg, rgba(255,255,255,.65), #fff);
  padding:10px;
  border-radius:14px;
  border:1px solid #e5e7eb;
  z-index:10;
}
.q-actions-center{
  flex:1;
  display:flex;
  justify-content:center;
}

/* botones */
.btn{
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:10px 14px;
  border-radius:12px;
  border:1px solid #e5e7eb;
  background:#fff;
  cursor:pointer;
  transition:.2s;
  font-size:.9rem;
  font-weight:600;
  line-height:1.2;
}
.btn-label{
  white-space:nowrap;
}
.btn:hover{
  transform: translateY(-1px);
  box-shadow:0 10px 24px rgba(0,0,0,.06);
}
.btn.ghost{
  background:#fff;
}
.btn.primary{
  background:#2563eb;
  color:#fff;
  border-color:#2563eb;
}
.btn.primary.send{
  background:#0f766e;
  border-color:#0f766e;
}
.btn:disabled{
  opacity:.6;
  cursor:not-allowed;
}

/* resultado */
.result-card{
  text-align:center;
  background:#fff;
  border:1px solid #e5e7eb;
  border-radius:16px;
  padding: 28px;
  max-width:560px;
  margin: 40px auto;
  box-shadow:0 10px 30px rgba(0,0,0,.08);
}
.result-card h2{
  margin: 8px 0 10px;
  color:#0b3b7a;
  font-size:1.2rem;
  font-weight:700;
}
.big-score{
  font-size:48px;
  font-weight:900;
  color:#111827;
  line-height:1;
  margin: 10px 0 6px;
}
.big-score span{
  display:inline-block;
  padding:6px 12px;
  border-radius:12px;
  background:#eef2ff;
  color:#3730a3;
  border:1px solid #c7d2fe;
}
.result-grid{
  display:grid;
  grid-template-columns: repeat(4, minmax(0,1fr));
  gap:10px;
  margin-top:12px;
}
.result-grid > div{
  background:#fff;
  border:1px solid #e5e7eb;
  border-radius:12px;
  padding:10px;
}
.result-grid b{
  display:block;
  font-size:1.1rem;
}
.result-grid span{
  color:#6b7280;
  font-size:.85rem;
}
.ok{
  color:#065f46;
}
.fail{
  color:#b91c1c;
}

/* chips UTMCoins */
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

/* loader */
.skeleton{
  background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s infinite;
  border-radius: 14px;
}
.skeleton.title{ height: 28px; max-width:320px; margin-bottom:12px; }
.skeleton.row{ height: 18px; max-width:200px; margin-bottom:12px; }
.skeleton.card{ height: 200px; max-width:100%; }
@keyframes shimmer {
  0% { background-position: 200% 0 }
  100% { background-position: -200% 0 }
}

/* ==== Extras responsive específicos de los tipos de pregunta ==== */

/* Ordenamiento */
.ordenamiento-head{
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  margin-bottom:8px;
  align-items:center;
}
.ordenamiento-list{
  list-style:none;
  padding:0;
  margin:0;
  display:flex;
  flex-direction:column;
  gap:8px;
}
.ordenamiento-item{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:8px;
}
.ordenamiento-rank{
  background:#eef2ff;
  color:#3730a3;
  padding:4px 8px;
  border-radius:6px;
  font-size:12px;
  min-width:28px;
  text-align:center;
  font-weight:600;
}
.ordenamiento-text{
  flex:1;
  border:1px solid #e5e7eb;
  border-radius:8px;
  padding:10px;
  background:#fff;
  font-size:.9rem;
  line-height:1.4;
}
.ordenamiento-buttons{
  display:flex;
  gap:6px;
}

/* Completar */
.completar-wrap{
  display:grid;
  gap:8px;
}
.completar-input{
  width:100%;
  min-width:0;
  padding:6px 10px;
  border-radius:8px;
  border:1px solid #e5e7eb;
  font-size:1rem;
  line-height:1.4;
}

/* Emparejamiento */
.match-grid{
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:12px;
  align-items:start;
}
.match-grid-colhead{
  font-weight:600;
  color:#374151;
  font-size:.9rem;
  line-height:1.3;
}
.match-grid-leftcell{
  padding:10px;
  border:1px solid #e5e7eb;
  border-radius:8px;
  background:#f8fafc;
  font-size:.9rem;
  line-height:1.4;
}
.match-grid-select{
  width:100%;
  padding:10px;
  border-radius:8px;
  border:1px solid #e5e7eb;
  background:#fff;
  font-size:.9rem;
  line-height:1.3;
}

/* ================== MEDIA QUERIES ================== */

/* Tablets */
@media (max-width: 860px){
  .test-header{
    flex-direction:column;
    align-items:flex-start;
  }
  .th-right{
    width:100%;
  }
  .result-grid{
    grid-template-columns: repeat(2, minmax(0,1fr));
  }
}

/* Celulares grandes */
@media (max-width: 600px){
  .test-container{
    padding:16px 12px 80px; /* deja espacio para bottom bar fija */
  }

  .test-header{
    gap:12px;
    margin-bottom:16px;
  }

  .test-meta{
    gap:8px;
  }

  .chips{
    row-gap:6px;
  }

  .global-progress{
    gap:8px;
  }

  .gp-label{
    font-size:.75rem;
  }

  .nav-questions{
    flex-wrap:nowrap;
    overflow-x:auto;
    -webkit-overflow-scrolling:touch;
    scrollbar-width:thin;
    padding-bottom:4px;
  }
  .nav-dot{
    width:32px;
    height:32px;
    line-height:32px;
    font-size:.8rem;
    border-radius:8px;
    flex:0 0 auto;
  }

  .question-card{
    padding:14px 14px 90px; /* espacio bottom bar */
    border-radius:14px;
  }

  .q-head{
    font-size:.8rem;
    flex-direction:row;
    row-gap:4px;
  }

  .q-type{
    font-size:.7rem;
    padding:4px 8px;
  }

  .q-title{
    font-size:1rem;
  }

  /* bottom bar fija tipo dock */
  .q-actions.sticky{
    position:fixed;
    left:0;
    right:0;
    bottom:0;
    max-width:980px;
    margin:0 auto;
    border-radius:16px 16px 0 0;
    box-shadow:0 -8px 30px rgba(0,0,0,.12);
    border:1px solid #e5e7eb;
    background:#fff;
    background:linear-gradient(180deg, rgba(255,255,255,.9) 0%, #fff 40%);
    padding:12px 16px calc(12px + env(safe-area-inset-bottom));
    z-index:1000;
    gap:12px;
  }

  .btn{
    flex:1;
    justify-content:center;
    min-height:44px;
    font-size:.9rem;
  }
  .q-actions{
    flex-wrap:wrap;
  }
  .q-actions-center{
    order:3;
    flex-basis:100%;
    justify-content:center;
    font-size:.8rem;
  }

  /* Emparejamiento: 1 columna en móvil */
  .match-grid{
    grid-template-columns:1fr;
  }
  .match-grid-colhead{
    font-size:.8rem;
  }

  /* Completar: inputs full width */
  .completar-input{
    width:100%;
    min-width:0;
  }

  /* Ordenamiento: fila se apila cuando no cabe */
  .ordenamiento-item{
    align-items:flex-start;
  }
  .ordenamiento-buttons{
    flex-wrap:nowrap;
  }

  /* Oculta label larga del progreso si el espacio es MUY chico */
  .gp-label{
    flex-basis:100%;
    text-align:left;
  }
}

/* Celulares muy pequeños */
@media (max-width: 400px){
  .timer{
    font-size:.8rem;
    padding:4px 8px;
  }
  .chip{
    font-size:.7rem;
    padding:4px 8px;
  }
  .btn-label{
    font-size:.8rem;
  }
  .gp-label{
    display:none;
  }
}
`;

export default NivelTest;
