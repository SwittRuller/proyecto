// src/pages/tareas/ResolverTarea.jsx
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
    reportTaskCompletion,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [curso, setCurso] = useState(null);
  const [tarea, setTarea] = useState(null);
  const [componentId, setComponentId] = useState(location.state?.componentId ?? null);

  // Actividades y juego
  const [activities, setActivities] = useState([]);
  const [queue, setQueue] = useState([]);
  const [results, setResults] = useState({});

  // Evitar doble carga en StrictMode
  const hasLoadedRef = useRef(false);

  // controlar envío de “tarea completada” una sola vez
  const sentCompletionRef = useRef(false);
  const [startedAt] = useState(() => new Date()); // timestamp inicio
  const [sending, setSending] = useState(false);

  // --- Helper: recolectar actividades sin duplicados ---
  const collectTaskActivities = useCallback((tareaObj) => {
    if (!tareaObj) return [];
    // Preferir children con tipo "actividad"
    const childActs = Array.isArray(tareaObj.children)
      ? tareaObj.children.filter(ch => ch?.tipo === "actividad")
      : [];
    if (childActs.length > 0) {
      return childActs.map(a => ({
        ...a,
        tipo: "actividad",
        tipo_actividad: a.tipo_actividad ?? (a.tipo === "juego" ? "juego" : "pregunta"),
        _label: a.tipo_actividad === "juego" ? "Juego" : "Pregunta",
      }));
    }
    // Alterno: preguntas/juegos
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

  // --- Helper: encontrar el componente (padre) de una tarea ---
  const findComponentIdForTask = useCallback((struct, tid) => {
    for (const n of struct) {
      for (const m of (n.children || [])) {
        for (const comp of (m.children || [])) {
          if ((comp.children || []).some(t => String(t.id) === String(tid))) {
            return comp.id;
          }
        }
      }
    }
    return null;
  }, []);

  const total = activities.length;

  // calcular correctas ANTES de usar en `done`
  const correctCount = useMemo(
    () => Object.values(results).filter(r => r.correct).length,
    [results]
  );

  // función para reportar finalización (declarada ANTES de usarse)
  const sendTaskCompletion = useCallback(async () => {
    if (!curso || !tarea || !reportTaskCompletion) return;

    const finishedAt = new Date();
    const payload = {
      curso_id: curso.id,
      tarea_id: tarea.id,
      component_id: componentId ?? null,
      codigo_curso: curso.codigo_curso,      // opcional
      titulo_tarea: tarea.nombre,            // opcional
      completada: true,
      total_actividades: total,
      correctas: correctCount,
      actividades: activities.map(a => ({
        id: a.id,
        tipo: a.tipo_actividad,
        correct: !!results[a.id]?.correct,
        attempts: results[a.id]?.attempts ?? 0,
      })),
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),
      meta: {
        from: "ResolverTarea.jsx",
        user_agent: navigator?.userAgent ?? "",
      },
    };

    const r = await reportTaskCompletion(payload);
    sentCompletionRef.current = true; // evita reenvíos posteriores
    return r;
  }, [curso, tarea, componentId, activities, results, total, correctCount, reportTaskCompletion, startedAt]);

  const done = total > 0 && correctCount === total;

  // Enviar automáticamente cuando todo esté correcto
  useEffect(() => {
    if (!done) return;
    if (sentCompletionRef.current) return;
    if (!curso || !tarea) return;

    (async () => {
      try {
        setSending(true);
        await sendTaskCompletion();
      } catch (e) {
        console.error(e);
      } finally {
        setSending(false);
      }
    })();
  }, [done, curso, tarea, sendTaskCompletion]);

  // Carga inicial (preload o fetch)
  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    const pre = location.state || {};
    const preloadActs = pre.actividades;
    const preloadTarea = pre.tarea;
    const preloadCursoId = pre.cursoId;
    const preloadComponentId = pre.componentId;

    // Caso 1: venimos del listado con datos precargados -> sin fetchs
    if (preloadActs && preloadTarea && preloadCursoId) {
      const fakeCourse = { id: preloadCursoId, codigo_curso: codigoCurso };
      setCurso(fakeCourse);
      setTarea(preloadTarea);
      setActivities(preloadActs);
      setComponentId(preloadComponentId ?? null);

      const init = {};
      preloadActs.forEach(a => {
        init[a.id] = { correct: !!isElementCompleted?.(preloadCursoId, a.id), attempts: 0 };
      });
      const initialQueue = preloadActs
        .map((a, idx) => ({ a, idx }))
        .filter(({ a }) => !init[a.id].correct)
        .map(({ idx }) => idx);

      setResults(init);
      setQueue(initialQueue);
      setLoading(false);
      return;
    }

    // Caso 2: fallback -> necesitamos pedir curso + estructura
    (async () => {
      setLoading(true);
      try {
        const courseData = await fetchCourses({ search: codigoCurso });
        const foundCourse = courseData.courses.find(c => c.codigo_curso === codigoCurso);
        if (!foundCourse) throw new Error("Curso no encontrado");

        setCurso(foundCourse);

        const structureData = await getCourseStructureStudent(foundCourse.id);
        const struct = structureData.structure || [];

        const tid = isNaN(Number(tareaId)) ? tareaId : Number(tareaId);
        const tareaNode = struct
          .flatMap(n => n.children || [])
          .flatMap(m => m.children || [])
          .flatMap(comp => comp.children || [])
          .find(t => String(t.id) === String(tid) && t.tipo === "tarea");

        if (!tareaNode) throw new Error("Tarea no encontrada");

        setTarea(tareaNode);
        const acts = collectTaskActivities(tareaNode);
        setActivities(acts);

        // Determinar componentId si no vino en state
        const compId = findComponentIdForTask(struct, tid);
        setComponentId(compId);

        const init = {};
        acts.forEach(a => {
          init[a.id] = { correct: !!isElementCompleted?.(foundCourse.id, a.id), attempts: 0 };
        });
        const initialQueue = acts
          .map((a, idx) => ({ a, idx }))
          .filter(({ a }) => !init[a.id].correct)
          .map(({ idx }) => idx);

        setResults(init);
        setQueue(initialQueue);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoCurso, tareaId]); // deps mínimos para no disparar más de lo necesario

  const currentIndex = queue[0] ?? null;
  const currentActivity = currentIndex != null ? activities[currentIndex] : null;

  const handleResult = useCallback((isCorrect) => {
    if (currentIndex == null || !currentActivity) return;

    setResults(prev => ({
      ...prev,
      [currentActivity.id]: {
        correct: prev[currentActivity.id]?.correct || isCorrect,
        attempts: (prev[currentActivity.id]?.attempts ?? 0) + 1,
      }
    }));

    setQueue(prevQueue => {
      if (prevQueue.length === 0) return prevQueue;
      const [head, ...rest] = prevQueue;
      return isCorrect ? rest : [...rest, head];
    });
  }, [currentIndex, currentActivity]);

  const restartAll = useCallback(() => {
    const init = {};
    activities.forEach(a => { init[a.id] = { correct: false, attempts: 0 }; });
    setResults(init);
    setQueue(activities.map((_, idx) => idx));
  }, [activities]);

  const handleBackToComponent = useCallback(async () => {
    if (done && !sentCompletionRef.current && curso && tarea) {
      try {
        setSending(true);
        await sendTaskCompletion(); // evita pérdida si vuelven muy rápido
      } catch (e) {
        console.error(e);
      } finally {
        setSending(false);
      }
    }

    if (componentId) {
      navigate(`/curso/${codigoCurso}/tarea/${componentId}`, { replace: true });
    } else {
      navigate(-1);
    }
  }, [navigate, codigoCurso, componentId, done, curso, tarea, sendTaskCompletion]);

  if (loading) {
    return <div style={{ padding: "3rem", textAlign: "center", color: "#666" }}>Cargando tarea…</div>;
  }

  if (!curso || !tarea) {
    return <div style={{ padding: "3rem", textAlign: "center", color: "#666" }}>No se pudo cargar la tarea.</div>;
  }

  return (
    <div style={{ padding: "1rem", maxWidth: 900, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <button
          onClick={handleBackToComponent}
          disabled={sending}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", background: "#f9fafb", cursor: "pointer", opacity: sending ? 0.6 : 1 }}
        >
          <ArrowLeft className="w-4 h-4" />
          {sending ? "Guardando…" : "Volver"}
        </button>
        <div>
          <h2 style={{ margin: 0 }}>{tarea.nombre}</h2>
          <div style={{ color: "#6b7280" }}>{tarea.descripcion}</div>
        </div>
      </div>

      {/* Progreso global */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "12px 0" }}>
        <Target className="w-4 h-4" />
        <strong>{correctCount}/{total}</strong> completadas correctamente
      </div>
      <div style={{ background: "#eee", height: 8, borderRadius: 6, overflow: "hidden", marginBottom: 16 }}>
        <div
          style={{
            height: "100%",
            width: total ? `${(correctCount / total) * 100}%` : "0%",
            transition: "width .3s ease",
            background: "#4CAF50"
          }}
        />
      </div>

      {/* Dots por actividad */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {activities.map((a, i) => {
          const r = results[a.id] || { correct: false };
          const isCurrent = i === currentIndex;
          return (
            <div
              key={a.id}
              title={`${a._label ?? "Actividad"} #${i + 1} - ${r.correct ? "Correcta" : "Pendiente"}`}
              style={{
                width: 14, height: 14, borderRadius: 9999,
                background: r.correct ? "#22c55e" : "#e5e7eb",
                outline: isCurrent ? "2px solid #2563eb" : "none",
                boxShadow: isCurrent ? "0 0 0 2px #bfdbfe" : "none"
              }}
            />
          );
        })}
      </div>

      {/* Fin del juego */}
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
      ) : (
        <>
          {currentActivity ? (
            <ActivityRunner activity={currentActivity} onResult={handleResult} />
          ) : (
            <div style={{ color: "#6b7280", textAlign: "center", padding: "2rem 1rem" }}>
              Cargando actividad…
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ActivityRunner({ activity, onResult }) {
   const isGame = activity?.tipo_actividad === "juego";
  const isQuestion = activity?.tipo_actividad === "pregunta";

  // Para compatibilidad con payloads:
  // Los juegos deben traer: tipo_juego, configuracion, instrucciones | descripcion, tiempo_limite_segundos, puntuacion_maxima
  // Las preguntas ya las maneja PreguntaRenderer.

  if (isGame) {
    return <JuegoRenderer game={activity} onResult={onResult} />;
  }

  if (isQuestion) {
    return <PreguntaRenderer question={activity} onResult={onResult} />;
  }

  // Placeholder para juegos (lo haremos después)
  return (
    <div style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 16 }}>
      <div style={{ fontSize: 14, color: "#6b7280", marginBottom: 6 }}>Juego</div>
      <h3 style={{ marginTop: 0, marginBottom: 8 }}>{activity?.nombre || "Juego"}</h3>
      <p style={{ color: "#6b7280" }}>Renderer de juego pendiente de implementar.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button onClick={() => onResult(true)} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: "#22c55e", color: "white", cursor: "pointer" }}>Marcar Correcto</button>
        <button onClick={() => onResult(false)} style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer" }}>Marcar Incorrecto</button>
      </div>
    </div>
  );
}
