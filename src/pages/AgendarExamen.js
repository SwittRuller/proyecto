// src/pages/AgendarExamen.jsx (actualizado para ruta /curso/:codigoCurso/examen/agendar)
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { useAuth } from "../context/AuthContext";

function formatTime(t) {
  if (!t) return "";
  try { return new Date(`2000-01-01T${String(t).slice(0, 5)}`).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" }); }
  catch { return String(t).slice(0, 5); }
}
function formatDate(d) {
  if (!d) return "";
  try { return new Date(d).toLocaleDateString("es-EC", { weekday: "long", year: "numeric", month: "long", day: "numeric" }); }
  catch { return String(d); }
}

export default function AgendarExamen() {
  const { codigoCurso } = useParams();
  const [searchParams] = useSearchParams();
  const qaBypass = searchParams.get("qa") === "1"; // habilita agendar aunque el curso no esté completado
  const { user } = useAuth();

  // dentro de AgendarExamen()
  const {
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
    toNum,
    // 👇 NUEVO
    cancelMyExamBooking,   // ← cancela un agendamiento del estudiante
  } = useFuncion();

  const fnsRef = React.useRef({
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
    // 👇 NUEVO
    cancelMyExamBooking,
  });
  useEffect(() => {
    fnsRef.current = {
      resolveStudentCourseByCode,
      fetchCourseExamSchedules,
      selfScheduleExam,
      fetchMyExamBookings,
      fetchExamTermsCurrent,
      getCourseProgress,
      // 👇 NUEVO
      cancelMyExamBooking,
    };
  }, [
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
    // 👇 NUEVO
    cancelMyExamBooking,
  ]);
  // Datos del curso
  const [loadingCourse, setLoadingCourse] = useState(true);
  const [courseErr, setCourseErr] = useState("");
  const [course, setCourse] = useState(null); // {id, codigo_curso, nombre, completado}

  // Horarios
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [schedulesErr, setSchedulesErr] = useState("");
  const [schedules, setSchedules] = useState([]);

  // Mis agendamientos
  const [myBookings, setMyBookings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const [termsOpen, setTermsOpen] = useState(false);
  const [termsData, setTermsData] = useState(null); // {version, contenido,...}
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [pendingSchedule, setPendingSchedule] = useState(null);
  const [cancelBusy, setCancelBusy] = useState({});

  const openTermsModal = async (schedule) => {
    try {
      setPendingSchedule(schedule);
      setTermsAccepted(false);
      const t = await fetchExamTermsCurrent?.();
      setTermsData(t);
      setTermsOpen(true);
    } catch (e) {
      setSchedulesErr(e?.message || "No se pudieron cargar los Términos y Condiciones.");
    }
  };


  const CANCEL_CUTOFF_MINUTES = 60;

  // ---- Helpers robustos de fecha/hora ----
  function dateOnly(fecha) {
    if (!fecha) return null;
    // acepta: "YYYY-MM-DD" o "YYYY-MM-DDTHH:mm:ss(.sss)Z"
    const m = String(fecha).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  }

  function hhmmOnly(horaStr) {
    if (!horaStr) return null;
    const [hh, mm] = String(horaStr).split(':');
    if (hh == null || mm == null) return null;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }


  function toDateTime(fechaISOorTs, horaStr) {
    const d = dateOnly(fechaISOorTs);
    const hm = hhmmOnly(horaStr);
    if (!d || !hm) return null;
    const dt = new Date(`${d}T${hm}:00`);
    return isNaN(dt.getTime()) ? null : dt; // local time
  }

  function canCancelBooking(b) {
    const start = toDateTime(b.fecha_examen, b.hora_inicio);
    if (!start) return false; // ⬅️ endurecer: si no podemos parsear, NO permitir cancelar
    const cutoffTs = start.getTime() - CANCEL_CUTOFF_MINUTES * 60 * 1000;
    return Date.now() < cutoffTs;
  }
  const handleCancelBooking = async (b) => {
    if (!b?.booking_id || cancelBusy[b.booking_id] || busy) return;

    if (!window.confirm(
      `¿Cancelar tu agendamiento del ${formatDate(b.fecha_examen)} de ${formatTime(b.hora_inicio)} a ${formatTime(b.hora_fin)}?`
    )) return;

    setCancelBusy((m) => ({ ...m, [b.booking_id]: true }));
    setToast("");
    setSchedulesErr("");

    try {
      // Llamada a backend
      await fnsRef.current.cancelMyExamBooking?.(Number(b.booking_id), Number(user.id));

      setToast("✅ Agendamiento cancelado");
      await loadData(course.id); // recargar horarios y mis agendamientos
    } catch (e) {
      setSchedulesErr(e?.message || "No se pudo cancelar el agendamiento.");
    } finally {
      setCancelBusy((m) => ({ ...m, [b.booking_id]: false }));
      setTimeout(() => setToast(""), 2500);
    }
  };


  const closeTermsModal = () => {
    setTermsOpen(false);
    setPendingSchedule(null);
    setTermsData(null);
    setTermsAccepted(false);
  };

  const confirmTermsAndBook = async () => {
    if (!pendingSchedule || !termsAccepted) return;
    setBusy(true); setToast(""); setSchedulesErr("");
    try {
      await selfScheduleExam?.(Number(pendingSchedule.id), Number(user.id), termsAccepted); // ⬅️ acceptTerms=true
      setToast("✅ Te agendaste con éxito");
      closeTermsModal();
      await loadData(course.id);
    } catch (e) {
      // fallback: si el backend devuelve TERMS_REQUIRED con el snapshot, muéstralo
      if (e?.error === "TERMS_REQUIRED" && e?.terms) {
        setTermsData(e.terms);
        setTermsOpen(true);
      } else {
        setSchedulesErr(e?.message || "No se pudo completar el agendamiento");
      }
    } finally {
      setBusy(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  // 1) Resolver curso por código para el estudiante actual
  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    (async () => {
      try {
        setLoadingCourse(true); setCourseErr("");
        const resolved = await fnsRef.current.resolveStudentCourseByCode?.(codigoCurso, { signal: ctrl.signal });
        if (!alive) return;
        if (!resolved) {
          setCourseErr("Curso no encontrado o no estás inscrito");
          setCourse(null);
          return;
        }
        setCourse(resolved);
      } catch (e) {
        if (!alive) return;
        setCourseErr(e?.message || "No se pudo cargar el curso");
      } finally { if (alive) setLoadingCourse(false); }
    })();
    return () => { alive = false; ctrl.abort(); };
  }, [codigoCurso]);


  const courseCompleted = useMemo(() => {
    if (qaBypass) return true;
    if (!course?.id) return false;

    // ✅ Cursos de solo examen se consideran completados
    if (String(course?.tipo ?? "").toLowerCase() === "examen_solo") return true;

    const progress = Number(getCourseProgress?.(course.id) || 0);
    const min = toNum(
      course?.porcentaje_minimo_examen ??
      course?.porcentaje_minimo_aprobacion ??
      100, 100
    );

    return Boolean(course?.completado) || progress >= min;
  }, [qaBypass, course?.id, course?.tipo, course?.completado, getCourseProgress, toNum]);

  // 2) Cargar horarios y mis agendamientos cuando ya tengo el curso
  const loadData = useCallback(async (cursoId, signal) => {
    if (!cursoId) {
      setSchedules([]);
      setMyBookings([]);
      return;
    }

    setLoadingSchedules(true);
    setSchedulesErr("");

    try {
      // Llamada API
      const data = await fnsRef.current.fetchCourseExamSchedules?.(Number(cursoId), { status: "activo", upcoming: true, signal });
      console.log("📦 Schedules API:", data);

      // Extraer de la respuesta { schedules, pagination }
      const items = Array.isArray(data?.schedules)
        ? data.schedules
        : [];

      // Ordenar por fecha + hora
      items.sort((a, b) =>
        `${a.fecha_examen} ${a.hora_inicio}`.localeCompare(
          `${b.fecha_examen} ${b.hora_inicio}`
        )
      );

      setSchedules(items);
      // Obtener mis reservas
      const mine = await fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(cursoId), upcoming: true, user_id: user?.id, signal });
      const my = Array.isArray(mine?.bookings) ? mine.bookings : (mine?.items || []);
      setMyBookings(my);

    } catch (e) {
      setSchedules([]);
      setMyBookings([]);
      setSchedulesErr(e?.message || "No se pudieron cargar los horarios");
    } finally {
      setLoadingSchedules(false);
    }
  }, [user?.id]);


  useEffect(() => { if (course?.id) loadData(course.id); }, [course?.id, loadData]); useEffect(() => {
    if (!course?.id) { setSchedules([]); setMyBookings([]); return; }
    const ctrl = new AbortController();
    loadData(course.id, ctrl.signal);
    return () => ctrl.abort();
  }, [course?.id, loadData]);
  const alreadyBooked = useMemo(() => (myBookings?.length || 0) > 0, [myBookings]);

  const handleBook = async (schedule) => {
    if (!schedule?.id || busy) return;
    if (!courseCompleted) return;
    if (alreadyBooked) return;

    // Confirmación general
    if (!window.confirm(`¿Confirmas agendarte para el ${formatDate(schedule.fecha_examen)} ${formatTime(schedule.hora_inicio)}–${formatTime(schedule.hora_fin)}?`)) return;

    if (!user?.id) { setSchedulesErr("No se encontró el usuario en sesión."); return; }

    // Si es VIRTUAL → abrir modal de T&C primero
    if (schedule?.is_virtual) {
      await openTermsModal(schedule);
      return;
    }

    // Presencial → agenda directo
    setBusy(true); setToast(""); setSchedulesErr("");
    try {
      await selfScheduleExam?.(Number(schedule.id), Number(user.id), false); // ⬅️ acceptTerms=false
      setToast("✅ Te agendaste con éxito");
      await loadData(course.id);
    } catch (e) {
      // fallback por si el backend detecta virtual y exige T&C
      if (e?.error === "TERMS_REQUIRED" && e?.terms) {
        setTermsData(e.terms);
        setPendingSchedule(schedule);
        setTermsOpen(true);
      } else {
        setSchedulesErr(e?.message || "No se pudo completar el agendamiento");
      }
    } finally {
      setBusy(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "24px 16px" }}>
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0 }}>🗓️ Agendar examen</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>Curso: <strong>{codigoCurso}</strong></p>
        {qaBypass && (
          <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 8, background: "#fff7ed", border: "1px solid #fed7aa", color: "#9a3412", fontWeight: 600 }}>
            Modo prueba activo: se permite agendar aunque el curso no esté completado.
          </div>
        )}
      </div>

      {/* Estado del curso */}
      <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        {loadingCourse ? (
          <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando curso…</div>
        ) : courseErr ? (
          <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>{courseErr}</div>
        ) : !course ? (
          <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
            Curso no encontrado.
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 18 }}>{course.nombre}</div>
              <div style={{ color: "#6b7280" }}>Código: {course.codigo_curso}</div>
            </div>
            <div>
              <span style={{ padding: "6px 12px", borderRadius: 999, background: courseCompleted ? "#ecfdf5" : "#fee2e2", color: courseCompleted ? "#065f46" : "#991b1b", fontWeight: 700 }}>
                {courseCompleted ? "Curso completado" : "Curso incompleto"}
                {qaBypass && !course?.completado && " (bypass)"}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* HORARIOS del curso */}
      {course && (
        <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
          {console.log(schedules)}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Horarios disponibles</h3>
            {toast && <span style={{ color: "#16a34a", fontWeight: 600 }}>{toast}</span>}
          </div>

          {loadingSchedules ? (
            <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando horarios…</div>
          ) : schedulesErr ? (
            <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>{schedulesErr}</div>
          ) : alreadyBooked ? (
            <div style={{
              padding: 12,
              border: "1px solid #d1fae5",
              background: "#ecfdf5",
              color: "#065f46",
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap"
            }}>
              <span>Ya tienes un agendamiento para este curso.</span>
            </div>
          ) : !schedules.length ? (
            <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
              No hay horarios activos para este curso.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f8f9fa" }}>
                    <th style={{ padding: 12, textAlign: "left" }}>Fecha y hora</th>
                    <th style={{ padding: 12, textAlign: "center" }}>Cupos</th>
                    <th style={{ padding: 12, textAlign: "center" }}>Estado</th>
                    <th style={{ padding: 12, textAlign: "center" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((h) => {
                    const ocupados = Number(h.cupos_ocupados || 0);
                    const cupos = Number(h.cupos_disponibles || 0);
                    const lleno = cupos > 0 && ocupados >= cupos;
                    const inactivo = h.activo === false;
                    const canBook = courseCompleted && !alreadyBooked && !inactivo && !lleno && !busy;
                    return (
                      <tr key={h.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                        <td style={{ padding: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 40, height: 40, borderRadius: 10, background: "#111827", color: "white", display: "grid", placeItems: "center", fontSize: 20 }}>📅</div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{formatDate(h.fecha_examen)}</div>
                              <div style={{ fontSize: 14, color: "#6b7280" }}>{formatTime(h.hora_inicio)} – {formatTime(h.hora_fin)}</div>
                            </div>
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <span style={{
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: h.is_virtual ? "#eef2ff" : "#ecfdf5",
                              color: h.is_virtual ? "#3730a3" : "#065f46",
                              fontWeight: 700,
                              fontSize: 12
                            }}>
                              {console.log(h)}
                              {h.is_virtual ? "Virtual" : "Presencial"}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            <div style={{ fontWeight: 600 }}>{ocupados} / {cupos}</div>
                            <div style={{ width: 80, height: 6, background: "#e5e7eb", borderRadius: 4 }}>
                              <div style={{ width: `${Math.min(100, Math.round((ocupados / Math.max(1, cupos)) * 100))}%`, height: "100%", background: lleno ? "#ef4444" : "#22c55e" }} />
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <span style={{ padding: "4px 10px", borderRadius: 999, background: inactivo ? "#fee2e2" : (lleno ? "#fff7ed" : "#ecfdf5"), color: inactivo ? "#991b1b" : (lleno ? "#b45309" : "#065f46"), fontWeight: 700 }}>
                            {inactivo ? "Inactivo" : (lleno ? "Lleno" : "Disponible")}
                          </span>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <button
                            onClick={() => handleBook(h)}
                            disabled={!canBook}
                            title={courseCompleted ? (alreadyBooked ? "Ya estás agendado" : (inactivo ? "Horario inactivo" : (lleno ? "Sin cupos" : "Agendar"))) : "Completa el curso para agendar"}
                            style={{ border: "1px solid #2563eb", color: canBook ? "#2563eb" : "#6b7280", background: canBook ? "#eff6ff" : "#e5e7eb", padding: "8px 12px", borderRadius: 8, fontWeight: 700, cursor: canBook ? "pointer" : "not-allowed" }}
                          >Agendarme</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}


      {/* MIS AGENDAMIENTOS */}
      {course && (
        <section id="mis-agendamientos" style={{ background: "white", padding: 16, borderRadius: 12, border: "1px solid #e5e7eb" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Mis agendamientos</h3>
          </div>

          {loadingSchedules ? (
            <div style={{ padding: 12, color: "#6b7280" }}>Cargando agendamientos…</div>
          ) : !myBookings.length ? (
            <div style={{
              padding: 12, border: "1px solid #e5e7eb", background: "#fafafa",
              color: "#6b7280", borderRadius: 8
            }}>
              Aún no te has agendado.
            </div>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
              {myBookings.map((b) => {
                const start = toDateTime(b.fecha_examen, b.hora_inicio);
                const finished = start ? start.getTime() <= Date.now() : false;

                // ✅ solo por tiempo
                const mayCancel = canCancelBooking(b);
                const isCancelling = !!cancelBusy[b.booking_id];

                return (
                  <li key={b.booking_id} style={{
                    border: "1px solid #e5e7eb", borderRadius: 12, padding: 12,
                    display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center"
                  }}>
                    {/* IZQ: Info */}
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                      <div style={{
                        width: 44, height: 44, borderRadius: 12, background: "#111827",
                        color: "white", display: "grid", placeItems: "center", fontSize: 22, flexShrink: 0
                      }}>🗓️</div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {formatDate(b.fecha_examen)} · {formatTime(b.hora_inicio)}–{formatTime(b.hora_fin)}
                        </div>
                        <div style={{ marginTop: 4, display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <span style={{
                            padding: "2px 8px", borderRadius: 999,
                            background: b.is_virtual ? "#eef2ff" : "#ecfdf5",
                            color: b.is_virtual ? "#3730a3" : "#065f46",
                            fontWeight: 700, fontSize: 12
                          }}>
                            {b.is_virtual ? "Virtual" : "Presencial"}
                          </span>
                          <span style={{
                            padding: "2px 8px", borderRadius: 999,
                            background: "#f3f4f6", color: "#374151",
                            fontWeight: 700, fontSize: 12
                          }}>
                            {String(b.estado || "agendado").toUpperCase()}
                          </span>
                          {finished && (
                            <span style={{
                              padding: "2px 8px", borderRadius: 999,
                              background: "#fee2e2", color: "#991b1b",
                              fontWeight: 700, fontSize: 12
                            }}>
                              Finalizado
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* DER: Acciones */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <button
                        onClick={() => handleCancelBooking(b)}
                        disabled={!mayCancel || isCancelling}
                        title={
                          mayCancel
                            ? "Cancelar agendamiento"
                            : `Se puede cancelar hasta ${CANCEL_CUTOFF_MINUTES} min antes del inicio`
                        }
                        style={{
                          border: "1px solid #ef4444",
                          background: mayCancel && !isCancelling ? "#fef2f2" : "#ececec",
                          color: mayCancel && !isCancelling ? "#b91c1c" : "#9ca3af",
                          padding: "8px 12px",
                          borderRadius: 8,
                          fontWeight: 700,
                          cursor: mayCancel && !isCancelling ? "pointer" : "not-allowed"
                        }}
                      >
                        {isCancelling ? "Cancelando…" : "Cancelar"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}


      {termsOpen && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          display: "grid", placeItems: "center", zIndex: 50
        }}>
          <div style={{
            width: "min(720px, 95vw)", maxHeight: "85vh", overflow: "auto",
            background: "white", borderRadius: 12, border: "1px solid #e5e7eb", padding: 16
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>Términos y Condiciones para examen virtual</h3>
              <button onClick={closeTermsModal} style={{ border: "1px solid #e5e7eb", background: "#f9fafb", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}>✖</button>
            </div>
            <div style={{ color: "#6b7280", marginBottom: 8 }}>
              {termsData?.version ? <strong>Versión: {termsData.version}</strong> : null}
            </div>
            <div style={{
              padding: 12, border: "1px solid #e5e7eb", borderRadius: 8,
              background: "#fafafa", whiteSpace: "pre-wrap"
            }}>
              {termsData?.contenido || "No hay términos configurados actualmente."}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
              />
              <span>Acepto los Términos y Condiciones del examen virtual.</span>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button onClick={closeTermsModal} style={{ border: "1px solid #d1d5db", padding: "8px 12px", borderRadius: 8, background: "#f3f4f6", cursor: "pointer" }}>
                Cancelar
              </button>
              <button
                disabled={!termsAccepted || busy}
                onClick={confirmTermsAndBook}
                style={{
                  border: "1px solid #2563eb",
                  color: (!termsAccepted || busy) ? "#9ca3af" : "#2563eb",
                  background: (!termsAccepted || busy) ? "#e5e7eb" : "#eff6ff",
                  padding: "8px 12px", borderRadius: 8, fontWeight: 700, cursor: (!termsAccepted || busy) ? "not-allowed" : "pointer"
                }}
              >
                Acepto y agendar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
