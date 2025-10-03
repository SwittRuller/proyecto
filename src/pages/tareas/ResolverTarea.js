import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useFuncion } from "../../context/FuncionContext";
import { ArrowLeft, Target, CheckCircle, RotateCcw } from "lucide-react";
import PreguntaRenderer from "./renderers/PreguntaRenderer";
import JuegoRenderer from "./renderers/JuegoRenderer";

export default function ResolverTarea() {
  const { codigoCurso, tareaId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    fetchCourses,
    getCourseStructureStudent,
    isElementCompleted,
    reportTaskCompletion,   // lo reutilizamos para enviar {curso_id, tarea_id, answers}
    getTaskSubmission,      // debe devolver {curso_id, tarea_id, answers: [{actividad_id, expected, respuesta, tipo_pregunta, puntos, explicacion}]}
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [curso, setCurso] = useState(null);
  const [tarea, setTarea] = useState(null);
  const [componentId, setComponentId] = useState(location.state?.componentId ?? null);

  // Estado
  // results[actividadId] = { correct, attempts, answer, expected, meta:{tipo_pregunta, puntos, explicacion} }
  const [activities, setActivities] = useState([]);
  const [queue, setQueue] = useState([]);
  const [results, setResults] = useState({});

  // Control efectos/envío
  const hasLoadedRef = useRef(false);
  const sentCompletionRef = useRef(false);
  const [startedAt] = useState(() => new Date());
  const [sending, setSending] = useState(false);

  // Modo navegación
  const navMode = location.state?.mode; // "start" | "review"
  const isReview = navMode === "review";

  /* ==================== normalizadores / comparadores ==================== */
  const toStr = (v) => {
    if (v == null) return "";
    if (typeof v === "string") return v;
    try { return JSON.stringify(v); } catch { return String(v); }
  };
  const norm = (s) => toStr(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
  const toArray = (v) => Array.isArray(v) ? v : (v == null || v === "" ? [] : [v]);
  const isPlainObject = (x) => x != null && typeof x === "object" && !Array.isArray(x);

  // Normaliza la respuesta por tipo (para el payload)
  const normalizeAnswerByType = (tipo, raw) => {
    const t = (tipo || "").toLowerCase();
    switch (t) {
      case "opcion_multiple":
        if (raw == null || raw === "") return null;
        return Number.isNaN(Number(raw)) ? String(raw) : Number(raw);
      case "seleccion_multiple":
      case "multi_seleccion": {
        const arr = Array.isArray(raw) ? raw : (raw == null ? [] : [raw]);
        const normArr = [...new Set(arr.map(v => Number.isNaN(Number(v)) ? String(v) : Number(v)))];
        normArr.sort((a, b) => (a > b ? 1 : (a < b ? -1 : 0)));
        return normArr;
      }
      case "verdadero_falso":
        return typeof raw === "boolean" ? raw : (String(raw).toLowerCase() === "true");
      case "completar":
      case "respuesta_corta":
        return (raw ?? "").toString().trim();
      default:
        return raw ?? null;
    }
  };

  // Compara cliente (para feedback) – ignora orden en multi selección
  const compareByType = (tipo_pregunta, expected, respuesta) => {
    const t = (tipo_pregunta || "").toLowerCase();

    if (t === "seleccion_multiple" || t === "multi_seleccion") {
      const exp = Array.isArray(expected?.correctas) ? expected.correctas
        : (Array.isArray(expected) ? expected : []);
      const res = Array.isArray(respuesta) ? respuesta : (respuesta == null ? [] : [respuesta]);
      const toKey = v => Number.isNaN(Number(v)) ? String(v) : Number(v);
      const A = [...new Set(exp.map(toKey))].sort();
      const B = [...new Set(res.map(toKey))].sort();
      if (A.length === 0) return null;
      if (A.length !== B.length) return false;
      for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return false;
      return true;
    }

    if (t === "opcion_multiple") {
      const exp = expected?.correcta ?? expected;
      if (exp == null || exp === "") return null;
      const left = Number.isNaN(Number(respuesta)) ? String(respuesta) : Number(respuesta);
      const right = Number.isNaN(Number(exp)) ? String(exp) : Number(exp);
      return left === right;
    }

    if (t === "verdadero_falso") {
      const exp = expected?.correcta ?? expected;
      if (typeof exp === "undefined" || exp === null) return null;
      return Boolean(respuesta) === Boolean(exp);
    }

    if (t === "completar") {
      if (isPlainObject(expected) && isPlainObject(respuesta)) {
        const keys = Object.keys(expected);
        if (keys.length === 0) return null;
        return keys.every((k) => norm(respuesta[k]) === norm(expected[k]));
      }
      const expArr = toArray(expected).map(norm).sort();
      const ansArr = toArray(respuesta).map(norm).sort();
      if (expArr.length === 0) return null;
      if (expArr.length !== ansArr.length) return false;
      return expArr.every((v, i) => v === ansArr[i]);
    }

    if (t === "respuesta_corta") {
      const opts = toArray(expected).map(norm).filter(Boolean);
      if (opts.length === 0) return null;
      return opts.includes(norm(respuesta));
    }

    // Fallback igualdad simple
    if (expected == null || expected === "") return null;
    return norm(respuesta) === norm(expected);
  };

  // Construye el payload final a enviar
  const buildSubmissionPayload = (cursoId, tareaIdNum, acts, resMap) => {
    const answers = acts.map((a) => {
      const r = resMap[a.id] || {};
      const tipo = r?.meta?.tipo_pregunta || a?.tipo_pregunta || a?.tipo || "pregunta";
      const rawAnswer = r?.answer ?? null;
      const respuesta = normalizeAnswerByType(tipo, rawAnswer);
      const rawId = a.estructura_pregunta_id ?? a.id;
      const actividad_id =
        typeof rawId === 'number' ? rawId :
          (Number.isFinite(Number(rawId)) ? Number(rawId) : String(rawId));

      return {
        actividad_id,
        tipo_pregunta: tipo,
        respuesta,
        puntos: r?.meta?.puntos ?? a?.puntos ?? 1,
        explicacion: r?.meta?.explicacion ?? a?.explicacion ?? null,
      };
    });

    return {
      curso_id: Number(cursoId),
      tarea_id: Number(tareaIdNum),
      answers,
    };
  };

  /* ========================== helpers de estructura ========================== */
  const collectTaskActivities = useCallback((tareaObj) => {
    if (!tareaObj) return [];
    const childActs = Array.isArray(tareaObj.children)
      ? tareaObj.children.filter((ch) => ch?.tipo === "actividad")
      : [];
    if (childActs.length > 0) {
      return childActs.map((a) => ({
        ...a,
        tipo: "actividad",
        tipo_actividad: a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta"),
        _label: a.tipo_actividad === "juego" ? "Juego" : "Pregunta",
      }));
    }
    const list = [];
    if (Array.isArray(tareaObj.preguntas)) {
      tareaObj.preguntas.forEach((p, idx) => {
        list.push({
          ...p,
          id: p.id ?? `pregunta-${tareaObj.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "pregunta",
          parent_id: tareaObj.id,
          _label: "Pregunta",
        });
      });
    }
    if (Array.isArray(tareaObj.juegos)) {
      tareaObj.juegos.forEach((g, idx) => {
        list.push({
          ...g,
          id: g.id ?? `juego-${tareaObj.id}-${idx}`,
          tipo: "actividad",
          tipo_actividad: "juego",
          parent_id: tareaObj.id,
          _label: "Juego",
        });
      });
    }
    return list;
  }, []);

  const findComponentIdForTask = useCallback((struct, tid) => {
    for (const n of struct) {
      for (const m of n.children || []) {
        for (const comp of m.children || []) {
          if ((comp.children || []).some((t) => String(t.id) === String(tid))) {
            return comp.id;
          }
        }
      }
    }
    return null;
  }, []);

  /* ============================== derivados ============================== */
  const total = activities.length;
  const correctCount = useMemo(
    () => Object.values(results).filter((r) => r.correct).length,
    [results]
  );
  const done = total > 0 && correctCount === total;

  /* ====================== envío (solo modo start) ====================== */
  const sendTaskCompletion = useCallback(async () => {
    if (!curso || !tarea || !reportTaskCompletion) return;

    const finishedAt = new Date();

    // 👉 Payload nuevo: {curso_id, tarea_id, answers:[...]}
    const answersPayload = buildSubmissionPayload(curso.id, tarea.id, activities, results);

    // Puedes adjuntar metadata si tu backend lo guarda
    const metaWrap = {
      ...answersPayload,
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),
      meta: { from: "ResolverTarea.jsx", user_agent: navigator?.userAgent ?? "" },
    };

    const r = await reportTaskCompletion(metaWrap);
    sentCompletionRef.current = true;
    return r;
  }, [curso, tarea, activities, results, reportTaskCompletion, startedAt]);

  // Normaliza distintas formas de "opciones" que puede traer cada actividad
  const extractOptions = (a) => {
    let op = a?.opciones;
    if (typeof op === "string") { try { op = JSON.parse(op); } catch { } }
    if (Array.isArray(op)) return op;
    if (Array.isArray(op?.opciones)) return op.opciones;
    if (Array.isArray(op?.options)) return op.options;
    if (Array.isArray(op?.items)) return op.items;
    return [];
  };

  const toId = (v) => (Number.isNaN(Number(v)) ? String(v) : Number(v));

  const optionTextMap = (a) => {
    const list = extractOptions(a);
    const map = new Map();
    list.forEach((it, idx) => {
      const id = toId(it?.id ?? idx + 1);
      const texto = it?.texto ?? it?.label ?? String(it?.value ?? "");
      map.set(id, texto);
    });
    return map;
  };

  // Convierte expected/respuesta a texto legible usando las opciones de la actividad
  const toDisplay = (tipo, value, a) => {
    const t = (tipo || "").toLowerCase();
    const map = optionTextMap(a);

    const join = (arr) => arr.filter(Boolean).join(", ");

    if (t === "verdadero_falso") {
      if (typeof value === "boolean") return value ? "Verdadero" : "Falso";
      const s = String(value).toLowerCase();
      if (s === "true") return "Verdadero";
      if (s === "false") return "Falso";
      return String(value ?? "—");
    }

    if (t === "opcion_multiple") {
      const id = toId(value?.correcta ?? value);
      return map.get(id) ?? String(value ?? "—");
    }

    if (t === "seleccion_multiple" || t === "multi_seleccion") {
      const arr = Array.isArray(value?.correctas)
        ? value.correctas
        : (Array.isArray(value) ? value : (value == null ? [] : [value]));
      const labels = arr.map((v) => map.get(toId(v)) ?? String(v));
      return labels.length ? join(labels) : "—";
    }

    if (t === "completar" || t === "respuesta_corta") {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        try { return JSON.stringify(value); } catch { return String(value); }
      }
      if (Array.isArray(value)) return join(value.map(String));
      return String(value ?? "—");
    }

    // Fallback
    return String(value ?? "—");
  };


  useEffect(() => {
    if (!done || isReview) return;
    if (sentCompletionRef.current) return;
    if (!curso || !tarea) return;
    (async () => {
      try {
        setSending(true);
        await sendTaskCompletion();
      } finally {
        setSending(false);
      }
    })();
  }, [done, curso, tarea, sendTaskCompletion, isReview]);

  /* ============================ carga inicial ============================ */
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    const pre = location.state || {};
    const preloadActs = pre.actividades;
    const preloadTarea = pre.tarea;
    const preloadCursoId = pre.cursoId;
    const preloadComponentId = pre.componentId;


    // Caso 2: pedir al backend curso + estructura (+ submission si review)
    (async () => {
      setLoading(true);
      try {
        const courseData = await fetchCourses({ search: codigoCurso });
        const foundCourse = courseData.courses.find((c) => c.codigo_curso === codigoCurso);
        if (!foundCourse) throw new Error("Curso no encontrado");

        setCurso(foundCourse);

        const structureData = await getCourseStructureStudent(foundCourse.id);
        const struct = structureData.structure || [];

        const tid = isNaN(Number(tareaId)) ? tareaId : Number(tareaId);
        const tareaNode = struct
          .flatMap((n) => n.children || [])
          .flatMap((m) => m.children || [])
          .flatMap((comp) => comp.children || [])
          .find((t) => String(t.id) === String(tid) && t.tipo === "tarea");

        if (!tareaNode) throw new Error("Tarea no encontrada");

        setTarea(tareaNode);
        const acts = collectTaskActivities(tareaNode);
        setActivities(acts);

        const compId = findComponentIdForTask(struct, tid);
        setComponentId(compId);

        if (isReview && getTaskSubmission) {
          try {
            const submission = await getTaskSubmission(foundCourse.id, Number(tareaId));
            if (Array.isArray(submission?.answers) && submission.answers.length) {
              const map = {};
              acts.forEach((a) => {
                // 👇 OJO: usa la misma clave que tengas en DB para empatar actividad
                const s = submission.answers.find(
                  x => Number(x.actividad_id) === Number(a.estructura_pregunta_id ?? a.id)
                ) || {};

                const tipo = s.tipo_pregunta ?? a.tipo_pregunta;
                const expected = s.expected ?? a.expected ?? null;     // crudo (IDs, bool, etc.)
                const respuesta = s.respuesta ?? a.respuesta ?? null;   // crudo (IDs, bool, etc.)

                // ✨ Texto legible
                const expectedText = toDisplay(tipo, expected, a);
                const answerText = toDisplay(tipo, respuesta, a);

                const correct = compareByType(tipo, expected, respuesta);

                map[a.id] = {
                  correct: !!correct,
                  attempts: 1,
                  answer: respuesta,          // crudo
                  answerText,                  // ✨ humano
                  expected,                    // crudo
                  expectedText,                // ✨ humano
                  meta: {
                    tipo_pregunta: tipo,
                    puntos: s.puntos ?? a.puntos ?? 1,
                    explicacion: s.explicacion ?? a.explicacion ?? '',
                  },
                };
              });

              setResults(map);
              setQueue([]); // en review no hay cola
              setLoading(false);
              return;
            }
          } catch (e) {
            console.error('Error cargando review:', e);
          }
        }

        // No review o sin submission
        const init = {};
        acts.forEach((a) => {
          init[a.id] = {
            correct: !!isElementCompleted?.(foundCourse.id, a.id),
            attempts: 0,
            answer: null,
          };
        });
        const initialQueue = acts
          .map((a, idx) => ({ a, idx }))
          .filter(({ a }) => !init[a.id].correct)
          .map(({ idx }) => idx);

        setResults(init);
        setQueue(initialQueue);
      } catch (e) {
        // silencioso
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoCurso, tareaId, isReview]);

  /* ============================== interacción ============================== */
  const currentIndex = queue[0] ?? null;
  const currentActivity = currentIndex != null ? activities[currentIndex] : null;

  // Avanzar/saltar (mueve cabeza al final y limpia pista)
  const goNext = useCallback(() => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      return [...rest, head];
    });
  }, []);
  const skipQuestion = goNext;

  // onResult(true|false) o onResult({correct, answer, meta})
  const handleResult = useCallback(
    (res) => {
      if (isReview) return;
      if (currentIndex == null || !currentActivity) return;

      const isObj = typeof res === "object" && res !== null;
      const isCorrect = isObj ? !!res.correct : !!res;
      const answer = isObj ? res.answer ?? null : (results[currentActivity.id]?.answer ?? null);
      const meta = isObj ? res.meta ?? null : (results[currentActivity.id]?.meta ?? null);

      setResults((prev) => ({
        ...prev,
        [currentActivity.id]: {
          correct: prev[currentActivity.id]?.correct || isCorrect,
          attempts: (prev[currentActivity.id]?.attempts ?? 0) + 1,
          answer,
          meta,
        },
      }));

      if (isCorrect) {
        // correcto -> quitar de la cola
        setQueue((prevQueue) => {
          if (prevQueue.length === 0) return prevQueue;
          const [head, ...rest] = prevQueue;
          return rest;
        });
      }
    },
    [currentIndex, currentActivity, results, isReview]
  );

  const restartAll = useCallback(() => {
    if (isReview) return;
    const init = {};
    activities.forEach((a) => {
      init[a.id] = { correct: false, attempts: 0, answer: null, meta: null };
    });
    setResults(init);
    setQueue(activities.map((_, idx) => idx));
    sentCompletionRef.current = false;
  }, [activities, isReview]);

  const handleBackToComponent = useCallback(async () => {
    if (!isReview && done && !sentCompletionRef.current && curso && tarea) {
      try {
        setSending(true);
        await sendTaskCompletion();
      } finally {
        setSending(false);
      }
    }
    if (componentId) navigate(`/curso/${codigoCurso}/tarea/${componentId}`, { replace: true });
    else navigate(-1);
  }, [navigate, codigoCurso, componentId, done, curso, tarea, sendTaskCompletion, isReview]);

  /* ================================== UI ================================== */

  // Estilos para ocupar toda la pantalla y permitir scroll interno donde toca
  const layout = {
    root: {
      // Altura total de la ventana menos el footer medido por tu Footer.js (var --footer-h)
      minHeight: "calc(100vh - var(--footer-h, 0px))",
      padding: "1rem",
      display: "flex",
      flexDirection: "column",
    },
    inner: {
      maxWidth: 900,
      width: "100%",
      margin: "0 auto",
      display: "flex",
      flexDirection: "column",
      gap: 12,
      flex: "1 1 auto",
      minHeight: 0, // 👈 vital para que el hijo pueda hacer overflow
    },
    growArea: {
      flex: "1 1 auto",
      minHeight: 0,
      display: "flex",
      flexDirection: "column",
    },
    scrollArea: {
      flex: "1 1 auto",
      minHeight: 0,
      overflow: "auto", // 👈 si el contenido se extiende, scrollea aquí
    },
  };

  if (loading) {
    return (
      <div style={{ ...layout.root, display: "flex", alignItems: "center", justifyContent: "center", color: "#666" }}>
        Cargando tarea…
      </div>
    );
  }
  if (!curso || !tarea) {
    return (
      <div style={{ ...layout.root, display: "flex", alignItems: "center", justifyContent: "center", color: "#666" }}>
        No se pudo cargar la tarea.
      </div>
    );
  }

  return (
    <div style={layout.root}>
      <div style={layout.inner}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            onClick={handleBackToComponent}
            disabled={sending}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #e5e7eb",
              background: "#f9fafb",
              cursor: "pointer",
              opacity: sending ? 0.6 : 1,
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            {sending ? "Guardando…" : "Volver"}
          </button>
          <div>
            <h2 style={{ margin: 0 }}>
              {tarea.nombre} {isReview ? "— Revisión" : ""}
            </h2>
            <div style={{ color: "#6b7280" }}>{tarea.descripcion}</div>
          </div>
        </div>

        {/* Progreso */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "8px 0" }}>
          <Target className="w-4 h-4" />
          <strong>{correctCount}/{total}</strong> {isReview ? "contestadas" : "completadas correctamente"}
        </div>
        <div style={{ background: "#eee", height: 8, borderRadius: 6, overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: total ? `${(correctCount / total) * 100}%` : "0%",
              transition: "width .3s ease",
              background: "#4CAF50",
            }}
          />
        </div>

        {/* Dots */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {activities.map((a, i) => {
            const r = results[a.id] || { correct: false };
            const isCurrent = !isReview && i === (queue[0] ?? null);
            return (
              <div
                key={a.id}
                title={`${a._label ?? "Actividad"} #${i + 1} - ${r.correct ? "Correcta" : "Pendiente"}`}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 9999,
                  background: r.correct ? "#22c55e" : "#e5e7eb",
                  outline: isCurrent ? "2px solid #2563eb" : "none",
                  boxShadow: isCurrent ? "0 0 0 2px #bfdbfe" : "none",
                }}
              />
            );
          })}
        </div>

        {/* Zona principal con scroll si crece */}
        <div style={layout.growArea}>
          <div style={layout.scrollArea}>
            {isReview ? (
              <ReviewAnswers activities={activities} results={results} />
            ) : (
              <>
                {done ? (
                  <div style={{ textAlign: "center", padding: "2rem 1rem", border: "1px solid #e5e7eb", borderRadius: 12, background: "#f0fdf4" }}>
                    <CheckCircle size={32} color="#16a34a" />
                    <h3>¡Tarea completada!</h3>
                    <p>Todas las actividades fueron respondidas correctamente.</p>
                    <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                      <button
                        onClick={handleBackToComponent}
                        style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}
                      >
                        Volver al Componente
                      </button>
                      <button
                        onClick={restartAll}
                        style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "white", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
                      >
                        <RotateCcw size={16} /> Reintentar
                      </button>
                    </div>
                  </div>
                ) : currentActivity ? (
                  <ActivityRunner
                    key={currentActivity.id}
                    activity={currentActivity}
                    onResult={handleResult}
                    onSkip={skipQuestion}
                  />
                ) : (
                  <div style={{ color: "#6b7280", textAlign: "center", padding: "2rem 1rem" }}>Cargando actividad…</div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ÚNICA definición de ActivityRunner
function ActivityRunner({ activity, onResult, onSkip }) {
  const isGame = activity?.tipo_actividad === "juego";
  const isQuestion = activity?.tipo_actividad === "pregunta";

  if (isGame) {
    return <JuegoRenderer game={activity} onResult={onResult} />;
  }

  if (isQuestion) {
    return <PreguntaRenderer question={activity} onResult={onResult} onSkip={onSkip} />;
  }

  // Fallback
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div style={{ fontSize: 14, color: "#6b7280", marginBottom: 6 }}>Actividad</div>
      <h3 style={{ marginTop: 0, marginBottom: 8 }}>{activity?.nombre || "Actividad"}</h3>
      <p style={{ color: "#6b7280" }}>Renderer pendiente de implementar.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button onClick={() => onResult(true)} style={{ padding: 10, borderRadius: 8, border: "none", background: "#22c55e", color: "#fff", cursor: "pointer" }}>
          Marcar Correcto
        </button>
        <button onClick={() => onResult(false)} style={{ padding: 10, borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", cursor: "pointer" }}>
          Marcar Incorrecto
        </button>
      </div>
    </div>
  );
}

function ReviewAnswers({ activities, results }) {
  const formatValue = (v) => {
    if (v == null || v === "") return "—";
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "object") {
      try { return JSON.stringify(v); } catch { return String(v); }
    }
    return String(v);
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {activities.map((a, idx) => {
        const r = results[a.id] || {};
        const showAnswer = r.answerText ?? formatValue(r.answer);
        const showExpected = r.expectedText ?? formatValue(r.expected);

        return (
          <div key={a.id} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <strong>Actividad {idx + 1}: {a.titulo || a.nombre || a.tipo_actividad}</strong>
            </div>
            <div style={{ color: "#374151", fontSize: 14 }}>
              <div style={{ marginTop: 4 }}><strong>Respuesta correcta:</strong> {showExpected}</div>
              {r.meta?.explicacion && (<div style={{ marginTop: 6, color: "#6b7280" }}><strong>Explicación:</strong> {r.meta.explicacion}</div>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
