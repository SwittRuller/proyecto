import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { useAuth } from "../context/AuthContext";

const fmtDate = (d) => { try { const [y, m, da] = String(d).split("-"); return `${da}/${m}/${y}`; } catch { return d; } };
const fmtTime = (t) => String(t).slice(0, 5);

export default function Examen() {
  const { codigoCurso } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qaMode = searchParams.get('qa') === '1' || searchParams.get('qa') === 'true';
  const { user } = useAuth();
  const {
    resolveStudentCourseByCode,
    fetchMyExamBookings,
    fetchStudentExams,
    fetchCourseExams,
    startExam,
    getExamWithQuestions,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [course, setCourse] = useState(null);
  const [mySchedule, setMySchedule] = useState(null);
  const [examId, setExamId] = useState(null);

  // Acceso + ejecución
  const [codigo, setCodigo] = useState("");
  const [accesoConcedido, setAccesoConcedido] = useState(false);
  const [presentacion, setPresentacion] = useState(null);
  const [examen, setExamen] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [locked, setLocked] = useState(new Set());
  const [enviado, setEnviado] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const timerRef = useRef(null);

  // 1) Cargar curso y mi horario agendado
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true); setError("");

        const c = await resolveStudentCourseByCode?.(codigoCurso);
        if (!alive) return;
        if (!c?.id) { setError("Curso no encontrado o no estás inscrito."); setCourse(null); return; }
        setCourse(c);

        const mine = await fetchMyExamBookings?.({ curso_id: Number(c.id), upcoming: true, user_id: user?.id });
        const list = Array.isArray(mine?.bookings) ? mine.bookings : (mine?.items || []);
        const b = list[0] || null;
        if (!alive) return;
        if (!b) { setError("No tienes un horario agendado para este curso."); setMySchedule(null); return; }

        console.log(b);
        setMySchedule({
          horario_id: b.horario_id ?? b.horario_examen_id ?? b.horario_id,
          fecha_examen: b.fecha_examen,
          hora_inicio: b.hora_inicio,
          hora_fin: b.hora_fin,
        });
      } catch (e) {
        if (!alive) return;
        setError(e?.message || "No se pudo cargar tu horario."); setMySchedule(null);
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [codigoCurso, resolveStudentCourseByCode, fetchMyExamBookings, user?.id]);

  // 2) Seleccionar un examen al azar del curso
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!course?.id) { setExamId(null); return; }
      try {
        const data = await fetchCourseExams?.(Number(course.id));
        const items = Array.isArray(data?.items) ? data.items : [];
        if (!alive) return;

        const uniqueExamIds = [...new Set(items
          .map(item => item?.exam?.id)
          .filter(id => id !== null && id !== undefined)
        )];

        if (uniqueExamIds.length === 0) {
          setExamId(null);
          console.log("⚠️ No se encontraron exámenes disponibles para este curso");
          return;
        }

        const randomIndex = Math.floor(Math.random() * uniqueExamIds.length);
        const randomExamId = uniqueExamIds[randomIndex];

        console.log(`🎲 Examen seleccionado al azar: ${randomExamId} de ${uniqueExamIds.length} disponibles para el curso ${course.codigo || course.codigo_curso}`);
        setExamId(randomExamId);
      } catch (err) {
        if (!alive) return;
        console.error("Error al obtener exámenes del curso:", err);
        setExamId(null);
      }
    })();
    return () => { alive = false; };
  }, [course?.id, fetchCourseExams]);

  // Timer
  useEffect(() => {
    if (!accesoConcedido || enviado) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); handleSubmit(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [accesoConcedido, enviado]);

  const minutosSegundos = useMemo(() => {
    const m = String(Math.floor(timeLeft / 60)).padStart(2, "0");
    const s = String(timeLeft % 60).padStart(2, "0");
    return `${m}:${s}`;
  }, [timeLeft]);

  const handleSubmit = (auto = false) => {
    if (enviado) return;
    const allLocked = new Set(locked);
    for (const p of examen.preguntas) allLocked.add(p.id);
    setLocked(allLocked);
    const r = calificar();
    setResultado(r);
    setEnviado(true);
    clearInterval(timerRef.current);
    if (!auto) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const calificar = () => {
    let puntosTotal = 0, puntosGanados = 0, autoGradables = 0;
    const detalle = [];
    (examen.preguntas || []).forEach((p) => {
      const puntos = p.puntos ?? 1;
      const ans = answers[p.id];
      let correcto = null;
      let comentario = "";
      const hasKey = typeof p.respuesta_correcta !== "undefined" && p.respuesta_correcta !== null;
      if (hasKey) { puntosTotal += puntos; autoGradables++; }

      switch (p.tipo_pregunta) {
        case "opcion_multiple": if (hasKey) correcto = ans && ans === p.respuesta_correcta; break;
        case "multi_seleccion":
        case "seleccion_multiple":
          if (hasKey) {
            const esperado = new Set(Array.isArray(p.respuesta_correcta) ? p.respuesta_correcta : p.respuesta_correcta?.correctas || []);
            const dado = new Set(ans || []);
            correcto = esperado.size === dado.size && [...esperado].every((x) => dado.has(x));
          }
          break;
        case "verdadero_falso": if (hasKey) correcto = typeof ans === "boolean" && ans === p.respuesta_correcta; break;
        case "completar":
        case "respuesta_corta":
          if (hasKey) {
            const norm = (s) => (s || "").toString().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
            const esperados = Array.isArray(p.respuesta_correcta) ? p.respuesta_correcta.map(norm) : [];
            correcto = ans ? esperados.includes(norm(ans)) : false;
          }
          break;
        default: correcto = null; comentario = "Calificación automática no disponible.";
      }
      if (correcto === true) puntosGanados += puntos;
      detalle.push({ preguntaId: p.id, puntos: hasKey ? puntos : 0, respuesta: ans ?? null, correcto, explicacion: p.explicacion || comentario });
    });

    const porcentaje = puntosTotal > 0 ? Math.round((puntosGanados / puntosTotal) * 10000) / 100 : null;
    const aprobado = porcentaje !== null ? porcentaje >= (examen.porcentaje_aprobacion || 70) : null;
    return { puntosGanados, puntosTotal, porcentaje, aprobado, autoGradables, detalle };
  };

  const setAnswer = (preguntaId, value) => {
    if (locked.has(preguntaId)) return;
    setAnswers((prev) => ({ ...prev, [preguntaId]: value }));
  };

  const nextQuestion = () => {
    const p = examen.preguntas[currentIndex];
    if (!p) return;
    setLocked((prev) => new Set(prev).add(p.id));

    if (currentIndex < examen.preguntas.length - 1) {
      setCurrentIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      handleSubmit(false);
    }
  };

  // ——– Iniciar: usa examId + horario_examen_id + código ——–
  const handleAcceso = async (e) => {
    e.preventDefault();
    if (!mySchedule?.horario_id) { setError("No tienes horario válido."); return; }
    if (!qaMode && !codigo?.trim()) { setError("Ingresa el código/contraseña."); return; }
    if (!examId) { setError("No hay exámenes disponibles para este curso."); return; }

    try {
      setLoading(true); setError("");

      console.log('📋 Estado del horario:', mySchedule);
      console.log('👤 Usuario actual:', user);
      console.log('🚀 Iniciando examen con:', {
        examId: Number(examId),
        horario_examen_id: Number(mySchedule.horario_id),
        codigo: String(codigo).trim(),
        strictTime: false,
        qaMode
      });

      const codeToSend = (qaMode && !codigo?.trim()) ? 'QA-BYPASS' : String(codigo).trim();

      const started = await startExam(Number(examId), {
        horario_id: Number(mySchedule.horario_id),
        horario_examen_id: Number(mySchedule.horario_id),
        codigo: codeToSend,
        strictTime: false,
        qa: qaMode, // 👈 importante para que el service agregue ?qa=1
      });

      if (!started?.presentacion_id && !qaMode) {
        throw new Error("No se recibió información válida de la presentación");
      }

      console.log('✅ Presentación creada:', started);
      setPresentacion(started?.presentacion_id ? started : {
        presentacion_id: -1,
        estado: 'en_progreso',
        fecha_inicio: new Date().toISOString(),
        qa_bypass: qaMode
      });

      const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
      if (!data?.exam || !data?.questions) {
        throw new Error("No se pudieron cargar las preguntas del examen");
      }

      const examMerged = { ...(data.exam || {}), preguntas: data.questions || [] };
      setExamen(examMerged);

      const limitMin = Number(examMerged.tiempo_limite_minutos || 10);
      const secs = limitMin * 60;
      setTimeLeft(secs); setTotalSeconds(secs);

      setAccesoConcedido(true);
      setCurrentIndex(0);
      setAnswers({}); setLocked(new Set());
      setEnviado(false); setResultado(null);

      console.log(`✅ Examen iniciado exitosamente: ${examId}, Presentación: ${started.presentacion_id}`);
    } catch (err) {
      console.error("❌ Error completo al iniciar examen:", err);

      let errorMessage = "No se pudo iniciar el examen.";
      const errorCode = err?.code || err?.response?.data?.code;
      const errorMsg = err?.message || err?.response?.data?.error || err?.response?.data?.message;

      console.log('🔍 Detalles del error:', { errorCode, errorMsg, fullError: err });

      if (qaMode && (errorCode === 'INVALID_CODE' || errorMsg?.includes('INVALID_CODE') || err?.status === 400)) {
        console.warn('QA BYPASS: ignorando error de código y continuando.');
        try {
          const startedFake = {
            presentacion_id: -1,
            estado: 'en_progreso',
            fecha_inicio: new Date().toISOString(),
            qa_bypass: true
          };
          setPresentacion(startedFake);
          const data = await getExamWithQuestions(Number(examId), { shuffle: false, strictTime: false });
          if (!data?.exam || !data?.questions) {
            throw new Error("No se pudieron cargar las preguntas del examen");
          }
          const examMerged = { ...(data.exam || {}), preguntas: data.questions || [] };
          setExamen(examMerged);
          const limitMin = Number(examMerged.tiempo_limite_minutos || 10);
          const secs = limitMin * 60;
          setTimeLeft(secs); setTotalSeconds(secs);
          setAccesoConcedido(true);
          setCurrentIndex(0);
          setAnswers({}); setLocked(new Set());
          setEnviado(false); setResultado(null);
          return;
        } catch (inner) {
          console.error('QA BYPASS falló al cargar preguntas:', inner);
          errorMessage = inner?.message || 'No se pudo cargar el examen en modo QA.';
        }
      } else if (errorCode === 'OUT_OF_WINDOW' || errorMsg?.includes('OUT_OF_WINDOW')) {
        errorMessage = "Fuera del horario del examen. Verifica la fecha y hora.";
      } else if (errorCode === 'ALREADY_FINISHED' || errorMsg?.includes('ALREADY_FINISHED')) {
        errorMessage = "Este examen ya fue completado anteriormente.";
      } else if (errorCode === 'NO_SCHEDULE' || errorMsg?.includes('NO_SCHEDULE')) {
        errorMessage = "No tienes un agendamiento válido para este horario.";
      } else if (errorCode === 'EXAM_COURSE_MISMATCH' || errorMsg?.includes('EXAM_COURSE_MISMATCH')) {
        errorMessage = "El examen no pertenece al curso de este horario.";
      } else if (errorCode === 'STUDENT_ONLY' || errorMsg?.includes('STUDENT_ONLY')) {
        errorMessage = "Solo estudiantes pueden iniciar exámenes.";
      } else if (errorCode === 'MISSING_STUDENT_ID' || errorMsg?.includes('MISSING_STUDENT_ID')) {
        errorMessage = "Error de autenticación de estudiante. Intenta cerrar sesión y volver a entrar.";
      } else if (err?.status === 403 || errorMsg?.includes('403')) {
        errorMessage = "No tienes permisos para acceder a este examen. Verifica tu agendamiento.";
      } else if (err?.status === 400 || errorMsg?.includes('400')) {
        errorMessage = "Datos inválidos. Verifica el código y el horario.";
      } else if (errorMsg) {
        errorMessage = errorMsg;
      }

      setError(errorMessage);
      setTimeout(() => setError(""), 8000);
    } finally {
      setLoading(false);
    }
  };

  // ———— UI ————
  const timePct = totalSeconds > 0 ? Math.max(0, Math.min(100, Math.round((timeLeft / totalSeconds) * 100))) : 0;
  const questionPct = examen?.preguntas?.length ? Math.round(((currentIndex + 1) / examen.preguntas.length) * 100) : 0;

  if (loading && !accesoConcedido) {
    return <div style={{ padding: 32, textAlign: "center" }}>Cargando…</div>;
  }

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 16px" }}>
      {/* Encabezado */}
      <div style={{ padding: "18px 20px", borderRadius: 14, background: "linear-gradient(135deg, rgba(37,99,235,0.12), rgba(16,185,129,0.12))", border: "1px solid #e5e7eb", marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>📝 Examen de Práctica — {codigoCurso}</h1>
        <p style={{ margin: "4px 0 0 0", color: "#6b7280", fontSize: 14 }}>
          🎲 Se asignará un examen aleatorio de los disponibles en este curso
        </p>
      </div>

      {/* Panel de acceso */}
      {!accesoConcedido ? (
        <form onSubmit={handleAcceso} style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 20, background: "#fff" }}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>Tu horario de examen</div>
            <div style={{ color: "#6b7280", fontSize: 14 }}>Se muestra tu horario agendado. El examen se selecciona aleatoriamente de los disponibles en el curso.</div>
          </div>

          <div style={{ padding: "12px 14px", borderRadius: 10, background: "#ecfeff", border: "1px solid #a5f3fc", marginBottom: 14 }}>
            {mySchedule ? (
              <>
                <strong>Fecha y hora:</strong>{" "}
                {fmtDate(mySchedule.fecha_examen)} {fmtTime(mySchedule.hora_inicio)}–{fmtTime(mySchedule.hora_fin)}
                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>
                  Horario ID: {mySchedule.horario_id}
                  {examId && <span> • Examen ID: {examId}</span>}
                </div>
              </>
            ) : (
              <strong>No tienes un horario de examen agendado para este curso.</strong>
            )}
          </div>

          {qaMode && (
            <div style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 10, background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412" }}>
              ⚠️ Modo QA activo: la contraseña se ignora para iniciar el examen.
            </div>
          )}

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input
              type="password"
              placeholder={qaMode ? "Contraseña (omitida en QA)" : "Contraseña / código del examen"}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              required={!qaMode}
              style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: "1px solid #d1d5db" }}
            />
            <button
              type="submit"
              disabled={loading || !mySchedule?.horario_id || !examId}
              style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: loading ? "#9ca3af" : "#2563eb", color: "white", cursor: loading ? "not-allowed" : "pointer" }}
            >
              {loading ? "Validando…" : "Iniciar Examen"}
            </button>
          </div>

          {error && <p style={{ marginTop: 12, color: "crimson", fontWeight: 600 }}>{error}</p>}
        </form>
      ) : !examen ? (
        <div style={{ padding: 24, textAlign: "center" }}><h2>Cargando examen…</h2></div>
      ) : (
        <>
          {/* Barra estado */}
          <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", margin: "16px 0", padding: "12px 16px", border: "1px solid #e5e7eb", borderRadius: 12, background: "#f8fafc" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong>Tiempo:</strong>
              <span style={{ fontVariantNumeric: "tabular-nums", padding: "4px 8px", borderRadius: 8, background: timeLeft <= 60 ? "#fee2e2" : "#e0f2fe" }}>
                {minutosSegundos}
              </span>
            </div>
            <div style={{ flex: 1, margin: "0 16px" }}>
              <div style={{ height: 8, width: "100%", background: "#e5e7eb", borderRadius: 999, overflow: "hidden" }}>
                <div style={{ width: `${timePct}%`, height: "100%", background: "#10b981", transition: "width .5s ease" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#6b7280", marginTop: 6 }}>
                <span>Progreso del tiempo</span>
              </div>
            </div>
            <div>
              <button onClick={() => handleSubmit(false)} disabled={enviado} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: enviado ? "#9ca3af" : "#16a34a", color: "white" }}>
                {enviado ? "Enviado" : "Enviar ahora"}
              </button>
            </div>
          </div>

          {/* Preguntas */}
          {!enviado && examen.preguntas?.length > 0 && (
            <PreguntaActual
              pregunta={examen.preguntas[currentIndex]}
              valor={answers[examen.preguntas[currentIndex]?.id]}
              locked={locked}
              setAnswer={setAnswer}
              nextQuestion={nextQuestion}
              isLast={currentIndex >= examen.preguntas.length - 1}
            />
          )}

          {/* Resumen */}
          {enviado && resultado && (
            <div style={{ padding: 16, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fafafa" }}>
              <h3 style={{ marginTop: 0 }}>Resumen del Examen de Práctica</h3>
              {resultado.porcentaje !== null && (
                <p><strong>Puntaje:</strong> {resultado.puntosGanados}/{resultado.puntosTotal} ({resultado.porcentaje}%)</p>
              )}
              <p><strong>Estado:</strong> {resultado.aprobado === null ? "En revisión" : resultado.aprobado ? "Aprobado ✅" : "Reprobado ❌"}</p>
              {presentacion?.presentacion_id && <p style={{ color: "#6b7280" }}>Presentación #{presentacion.presentacion_id}</p>}
              <p style={{ color: "#6b7280", fontSize: 14 }}>
                💡 Este fue un examen seleccionado aleatoriamente del curso {codigoCurso}
              </p>
              <button onClick={() => navigate("/")} style={{ marginTop: 8, padding: "8px 12px", borderRadius: 10, border: "none", background: "#111827", color: "white" }}>
                Volver al inicio
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ----------------------------- Pregunta actual ----------------------------- */
function PreguntaActual({ pregunta, valor, locked, setAnswer, nextQuestion, isLast }) {
  if (!pregunta) return null;
  const opciones = (() => {
    let op = pregunta.opciones;
    if (typeof op === "string") { try { op = JSON.parse(op); } catch { } }
    const norm = (it, idx) => {
      if (it && typeof it === "object") return { id: Number(it.id ?? idx + 1), texto: it.texto ?? it.label ?? String(it.value ?? "") };
      return { id: idx + 1, texto: String(it ?? "") };
    };
    if (Array.isArray(op)) return op.map(norm);
    if (Array.isArray(op?.opciones)) return op.opciones.map(norm);
    if (Array.isArray(op?.options)) return op.options.map(norm);
    if (Array.isArray(op?.items)) return op.items.map(norm);
    return [];
  })();

  const tipo = pregunta.tipo_pregunta;

  return (
    <div style={{ padding: 18, border: "1px solid #e5e7eb", borderRadius: 12, marginBottom: 12, background: "#fff" }}>
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{pregunta.pregunta}</div>
        <div style={{ color: "#6b7280", fontSize: 12 }}>{pregunta.puntos ?? 1} punto(s)</div>
      </div>

      {tipo === "opcion_multiple" && (
        opciones.length ? (
          <div style={{ display: "grid", gap: 8 }}>
            {opciones.map((op, idx) => {
              const id = Number(op.id ?? idx + 1);
              const checked = Number(valor) === id;
              return (
                <label key={id} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${checked ? "#2563eb" : "#e5e7eb"}`, background: checked ? "#eff6ff" : "#fff" }}>
                  <input type="radio" name={`p_${pregunta.id}`} disabled={locked.has(pregunta.id)} checked={checked} onChange={() => setAnswer(pregunta.id, id)} />
                  <span>{op.texto}</span>
                </label>
              );
            })}
          </div>
        ) : <div style={{ color: "#6b7280" }}>Esta pregunta no tiene opciones.</div>
      )}

      {(tipo === "multi_seleccion" || tipo === "seleccion_multiple") && (
        opciones.length ? (
          <div style={{ display: "grid", gap: 8 }}>
            {opciones.map((op, idx) => {
              const id = Number(op.id ?? idx + 1);
              const checked = Array.isArray(valor) ? valor.includes(id) : false;
              return (
                <label key={id} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${checked ? "#2563eb" : "#e5e7eb"}`, background: checked ? "#eff6ff" : "#fff" }}>
                  <input
                    type="checkbox"
                    disabled={locked.has(pregunta.id)}
                    checked={checked}
                    onChange={() => {
                      const current = Array.isArray(valor) ? valor : [];
                      const newValue = checked
                        ? current.filter(v => v !== id)
                        : [...current, id];
                      setAnswer(pregunta.id, newValue);
                    }}
                  />
                  <span>{op.texto}</span>
                </label>
              );
            })}
          </div>
        ) : <div style={{ color: "#6b7280" }}>Esta pregunta no tiene opciones.</div>
      )}

      {tipo === "verdadero_falso" && (
        <div style={{ display: "grid", gap: 8 }}>
          <label style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${valor === true ? "#2563eb" : "#e5e7eb"}`, background: valor === true ? "#eff6ff" : "#fff" }}>
            <input type="radio" name={`p_${pregunta.id}`} disabled={locked.has(pregunta.id)} checked={valor === true} onChange={() => setAnswer(pregunta.id, true)} />
            <span>Verdadero</span>
          </label>
          <label style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${valor === false ? "#2563eb" : "#e5e7eb"}`, background: valor === false ? "#eff6ff" : "#fff" }}>
            <input type="radio" name={`p_${pregunta.id}`} disabled={locked.has(pregunta.id)} checked={valor === false} onChange={() => setAnswer(pregunta.id, false)} />
            <span>Falso</span>
          </label>
        </div>
      )}

      {(tipo === "completar" || tipo === "respuesta_corta") && (
        <div>
          <input
            type="text"
            placeholder="Escribe tu respuesta..."
            value={valor || ""}
            disabled={locked.has(pregunta.id)}
            onChange={(e) => setAnswer(pregunta.id, e.target.value)}
            style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid #d1d5db" }}
          />
        </div>
      )}

      {!["opcion_multiple", "multi_seleccion", "seleccion_multiple", "verdadero_falso", "completar", "respuesta_corta"].includes(tipo) && (
        <div style={{ color: "#6b7280", fontStyle: "italic" }}>
          Tipo de pregunta no soportado: {tipo}
        </div>
      )}

      <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
        <button onClick={nextQuestion} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff" }}>
          {isLast ? "Enviar examen" : "Siguiente"}
        </button>
      </div>
    </div>
  );
}
