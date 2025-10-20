// src/pages/AgendarExamen.jsx  (ruta: /curso/:codigoCurso/examen/agendar)
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import { useAuth } from "../context/AuthContext";

function formatTime(t) {
  if (!t) return "";
  try {
    return new Date(`2000-01-01T${String(t).slice(0, 5)}`).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return String(t).slice(0, 5);
  }
}
function formatDate(d) {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString("es-EC", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  } catch {
    return String(d);
  }
}

export default function AgendarExamen() {
  const { codigoCurso } = useParams();
  const [searchParams] = useSearchParams();
  const qaBypass = searchParams.get("qa") === "1";
  const { user } = useAuth();

  const {
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
    toNum,
    cancelMyExamBooking,
  } = useFuncion();

  const fnsRef = React.useRef({
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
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
      cancelMyExamBooking,
    };
  }, [
    resolveStudentCourseByCode,
    fetchCourseExamSchedules,
    selfScheduleExam,
    fetchMyExamBookings,
    fetchExamTermsCurrent,
    getCourseProgress,
    cancelMyExamBooking,
  ]);

  // ---------- Reglas nuevas ----------
  const ONE_MINUTE_MS = 60 * 1000; // ventana/cooldown de 1 minuto
  const CANCEL_CUTOFF_MINUTES = 60; // regla previa: no cancelar a menos de 60m del inicio

  function getBookedAtMs(b) {
    const candidates = [
      b?.agendado_en_ts,          // lo que ya pones en optimista
      b?.fecha_agendamiento,      // <-- viene de agendamientos_examen
      b?.fechaAgendamiento,
      b?.agendado_el,
      b?.created_at,
      b?.createdAt,
      b?.fecha_creacion,
      b?.fecha_creado,
      b?.data?.created_at,
      b?.created_ts,
    ];
    for (const c of candidates) {
      const ms = toMs(c);
      if (ms != null) return ms;
    }
    return null;
  }


  // ---------- FIX helpers: id real y normalización ----------
  const pickBookingId = (obj) => {
    const candidates = [
      obj?.booking_id,
      obj?.id,
      obj?.bookingId,
      obj?.reserva_id,
      obj?.agendamiento_id,
      obj?.data?.booking_id,
      obj?.data?.id,
      obj?.booking?.id,
    ];
    for (const v of candidates) {
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
    return null;
  };

  const normalizeBookings = (list = []) =>
    list.map((x) => {
      const real = pickBookingId(x);
      // intentar inferir "agendado_en_ts" si backend envía created_at/fecha_creacion
      const createdMs = getBookedAtMs(x);
      return {
        ...x,
        ...(real != null ? { booking_id: real } : {}),
        ...(createdMs != null ? { agendado_en_ts: createdMs } : {}),
      };
    });

  const ensureNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  // parsea timestamps variados a ms
  function toMs(any) {
    if (any == null) return null;
    if (typeof any === "number") {
      // heurística para s/ms
      return any > 1e12 ? any : any > 1e10 ? any : any * 1000;
    }
    if (typeof any === "string") {
      const n = Number(any);
      if (Number.isFinite(n)) return n > 1e12 ? n : n > 1e10 ? n : n * 1000;
      const t = Date.parse(any);
      return Number.isFinite(t) ? t : null;
    }
    return null;
  }


  // Datos del curso
  const [loadingCourse, setLoadingCourse] = useState(true);
  const [courseErr, setCourseErr] = useState("");
  const [course, setCourse] = useState(null);

  // Horarios
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [schedulesErr, setSchedulesErr] = useState("");
  const [schedules, setSchedules] = useState([]);

  // Mis agendamientos
  const [myBookings, setMyBookings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  // Tick para refrescar UI (ventanas/cooldowns)
  const [nowTs, setNowTs] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  // Cooldown de re-agendar tras cancelar (persistente)
  const cooldownKey = useMemo(
    () => `exam_book_cooldown_${user?.id || "anon"}_${codigoCurso}`,
    [user?.id, codigoCurso]
  );
  const [bookCooldownUntil, setBookCooldownUntil] = useState(() => {
    try {
      const v = Number(localStorage.getItem(`exam_book_cooldown_${user?.id || "anon"}_${codigoCurso}`));
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(cooldownKey, String(bookCooldownUntil || 0));
    } catch { }
  }, [bookCooldownUntil, cooldownKey]);
  const cooldownActive = nowTs < bookCooldownUntil;
  const cooldownSecsLeft = Math.max(0, Math.ceil((bookCooldownUntil - nowTs) / 1000));

  // Términos y condiciones (virtual)
  const [termsOpen, setTermsOpen] = useState(false);
  const [termsData, setTermsData] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [pendingSchedule, setPendingSchedule] = useState(null);

  // Cancelación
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

  // ---- Helpers robustos de fecha/hora ----
  function dateOnly(fecha) {
    if (!fecha) return null;
    const m = String(fecha).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : null;
  }
  function hhmmOnly(horaStr) {
    if (!horaStr) return null;
    const [hh, mm] = String(horaStr).split(":");
    if (hh == null || mm == null) return null;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
  function toDateTime(fechaISOorTs, horaStr) {
    const d = dateOnly(fechaISOorTs);
    const hm = hhmmOnly(horaStr);
    if (!d || !hm) return null;
    const dt = new Date(`${d}T${hm}:00`);
    return isNaN(dt.getTime()) ? null : dt;
  }

  // ⬇️ AHORA incluye la ventana de 1 minuto DESDE EL AGENDAMIENTO
  function canCancelBooking(b) {
    if (!b) return false;

    // Regla 1: no cancelar si faltan < 60 min para el inicio
    const start = toDateTime(b.fecha_examen, b.hora_inicio);
    const okByExamCutoff = start
      ? Date.now() < (start.getTime() - CANCEL_CUTOFF_MINUTES * 60 * 1000)
      : true; // si no viene fecha/hora, no bloquees por esta regla

    // Regla 2: permitir cancelar dentro del primer minuto de haber agendado (misclick)
    const createdMs = getBookedAtMs(b);
    const withinOneMinute = createdMs != null && (Date.now() - createdMs <= ONE_MINUTE_MS);

    // Puedes cancelar si cumples cualquiera de las dos
    return okByExamCutoff || withinOneMinute;
  }

  const closeTermsModal = () => {
    setTermsOpen(false);
    setPendingSchedule(null);
    setTermsData(null);
    setTermsAccepted(false);
  };

  // 1) Resolver curso por código
  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    (async () => {
      try {
        setLoadingCourse(true);
        setCourseErr("");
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
      } finally {
        if (alive) setLoadingCourse(false);
      }
    })();
    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [codigoCurso]);

  const courseCompleted = useMemo(() => {
    if (qaBypass) return true;
    if (!course?.id) return false;

    if (String(course?.tipo ?? "").toLowerCase() === "examen_solo") return true;

    const progress = Number(getCourseProgress?.(course.id) || 0);
    const min = toNum(
      course?.porcentaje_minimo_examen ??
      course?.porcentaje_minimo_aprobacion ??
      100,
      100
    );
    return Boolean(course?.completado) || progress >= min;
  }, [qaBypass, course?.id, course?.tipo, course?.completado, getCourseProgress, toNum]);

  // 2) Cargar horarios y mis agendamientos (paralelo)
  const loadData = useCallback(
    async (cursoId, signal) => {
      if (!cursoId) {
        setSchedules([]);
        setMyBookings([]);
        return;
      }
      setLoadingSchedules(true);
      setSchedulesErr("");

      try {
        const [schedulesResp, bookingsResp] = await Promise.all([
          fnsRef.current.fetchCourseExamSchedules?.(Number(cursoId), { status: "activo", upcoming: true, signal }),
          fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(cursoId), upcoming: true, user_id: user?.id, signal }),
        ]);

        const items = Array.isArray(schedulesResp?.schedules) ? schedulesResp.schedules : [];
        items.sort((a, b) => `${a.fecha_examen} ${a.hora_inicio}`.localeCompare(`${b.fecha_examen} ${b.hora_inicio}`));
        setSchedules(items);

        const raw = Array.isArray(bookingsResp?.bookings) ? bookingsResp.bookings : (bookingsResp?.items || []);
        setMyBookings(normalizeBookings(raw));
      } catch (e) {
        setSchedules([]);
        setMyBookings([]);
        setSchedulesErr(e?.message || "No se pudieron cargar los horarios");
      } finally {
        setLoadingSchedules(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    if (!course?.id) {
      setSchedules([]);
      setMyBookings([]);
      return;
    }
    const ctrl = new AbortController();
    loadData(course.id, ctrl.signal);
    return () => ctrl.abort();
  }, [course?.id, loadData]);

  const alreadyBooked = useMemo(() => (myBookings?.length || 0) > 0, [myBookings]);

  // Agendar (presencial) con UI optimista + reconciliación del id real
  const handleBook = async (schedule) => {
    if (!schedule?.id || busy) return;
    if (!courseCompleted || alreadyBooked) return;

    // bloquear por cooldown tras cancelar
    if (cooldownActive) {
      setSchedulesErr(`Debes esperar ${cooldownSecsLeft}s para volver a agendar.`);
      return;
    }

    if (!window.confirm(`¿Confirmas agendarte para el ${formatDate(schedule.fecha_examen)} ${formatTime(schedule.hora_inicio)}–${formatTime(schedule.hora_fin)}?`)) return;
    if (!user?.id) {
      setSchedulesErr("No se encontró el usuario en sesión.");
      return;
    }

    // Virtual → T&C primero
    if (schedule?.is_virtual) {
      await openTermsModal(schedule);
      return;
    }

    setBusy(true);
    setToast("");
    setSchedulesErr("");
    const tempId = `tmp-${Date.now()}`;

    // Optimista (+ timestamp de agendado)
    const bookedTs = Date.now();
    setMyBookings((prev) => [
      {
        booking_id: tempId,
        fecha_examen: schedule.fecha_examen,
        hora_inicio: schedule.hora_inicio,
        hora_fin: schedule.hora_fin,
        is_virtual: !!schedule.is_virtual,
        estado: "agendado",
        horario_examen_id: schedule.id,
        agendado_en_ts: bookedTs,
      },
      ...prev,
    ]);
    setSchedules((prev) =>
      prev.map((h) => (h.id === schedule.id ? { ...h, cupos_ocupados: Number(h.cupos_ocupados || 0) + 1 } : h))
    );

    try {
      const created = await selfScheduleExam?.(Number(schedule.id), Number(user.id), false);
      // ⬇️ RECONCILIAR id real
      const realId = pickBookingId(created);
      if (realId != null) {
        setMyBookings((prev) =>
          prev.map((x) => (x.booking_id === tempId ? { ...x, booking_id: realId } : x))
        );
      } else {
        // Fallback: sincronizar si el backend no devolvió id
        try {
          const fresh = await fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: true, user_id: user?.id });
          const list = normalizeBookings(fresh?.bookings || fresh?.items || []);
          setMyBookings((prev) => {
            const match = list.find((b) => b.horario_examen_id === schedule.id);
            if (!match) return list.length ? list : prev;
            // preservar agendado_en_ts local si backend no lo envía
            return [{ ...match, agendado_en_ts: bookedTs }, ...prev.filter((x) => x.booking_id !== tempId)];
          });
        } catch { /* ignore */ }
      }
      setToast("✅ Te agendaste con éxito");
    } catch (e) {
      // Revertir optimista si falla
      setMyBookings((prev) => prev.filter((x) => x.booking_id !== tempId));
      setSchedules((prev) =>
        prev.map((h) => (h.id === schedule.id ? { ...h, cupos_ocupados: Math.max(0, Number(h.cupos_ocupados || 0) - 1) } : h))
      );
      setSchedulesErr(e?.message || "No se pudo completar el agendamiento");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  // Confirmar T&C (virtual) con UI optimista + reconciliación del id real
  const confirmTermsAndBook = async () => {
    if (!pendingSchedule || !termsAccepted || busy) return;

    // bloquear por cooldown tras cancelar
    if (cooldownActive) {
      setSchedulesErr(`Debes esperar ${cooldownSecsLeft}s para volver a agendar.`);
      return;
    }

    setBusy(true);
    setToast("");
    setSchedulesErr("");

    const s = pendingSchedule;
    const tempId = `tmp-${Date.now()}`;
    const bookedTs = Date.now();

    // Optimista
    setMyBookings((prev) => [
      {
        booking_id: tempId,
        fecha_examen: s.fecha_examen,
        hora_inicio: s.hora_inicio,
        hora_fin: s.hora_fin,
        is_virtual: !!s.is_virtual,
        estado: "agendado",
        horario_examen_id: s.id,
        agendado_en_ts: bookedTs,
      },
      ...prev,
    ]);
    setSchedules((prev) =>
      prev.map((h) => (h.id === s.id ? { ...h, cupos_ocupados: Number(h.cupos_ocupados || 0) + 1 } : h))
    );

    try {
      const created = await selfScheduleExam?.(Number(s.id), Number(user.id), true);
      // ⬇️ RECONCILIAR id real
      const realId = pickBookingId(created);
      if (realId != null) {
        setMyBookings((prev) =>
          prev.map((x) => (x.booking_id === tempId ? { ...x, booking_id: realId } : x))
        );
      } else {
        try {
          const fresh = await fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: true, user_id: user?.id });
          const list = normalizeBookings(fresh?.bookings || fresh?.items || []);
          setMyBookings((prev) => {
            const match = list.find((b) => b.horario_examen_id === s.id);
            if (!match) return list.length ? list : prev;
            return [{ ...match, agendado_en_ts: bookedTs }, ...prev.filter((x) => x.booking_id !== tempId)];
          });
        } catch { /* ignore */ }
      }
      setToast("✅ Te agendaste con éxito");
      closeTermsModal();
    } catch (e) {
      // Revertir
      setMyBookings((prev) => prev.filter((x) => x.booking_id !== tempId));
      setSchedules((prev) =>
        prev.map((h) => (h.id === s.id ? { ...h, cupos_ocupados: Math.max(0, Number(h.cupos_ocupados || 0) - 1) } : h))
      );
      setSchedulesErr(e?.message || "No se pudo completar el agendamiento");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(""), 2500);
    }
  };

  // Cancelar con UI optimista (resuelve id real antes de llamar API) + cooldown
  const handleCancelBooking = async (b) => {
    const busyKey = String(b.booking_id ?? `hid:${b.horario_examen_id || ""}:${b.fecha_examen || ""}:${b.hora_inicio || ""}`);
    if (cancelBusy[busyKey] || busy) return;

    // Verificación extra por ventana de 1 minuto (por si llega a presionar justo en el cambio)
    if (!canCancelBooking(b)) {
      setSchedulesErr("No puedes cancelar: faltan menos de 60 minutos para el inicio y ya pasó el primer minuto tras agendar.");
      return;
    }

    if (!window.confirm(
      `¿Cancelar tu agendamiento del ${formatDate(b.fecha_examen)} de ${formatTime(b.hora_inicio)} a ${formatTime(b.hora_fin)}?`
    )) return;

    setCancelBusy((m) => ({ ...m, [busyKey]: true }));
    setToast("");
    setSchedulesErr("");

    // 1) Resolver id numérico ANTES de tocar el estado
    let bid = ensureNum(b.booking_id);
    if (bid == null) {
      const localMatch = myBookings.find((x) =>
        (x.horario_examen_id && x.horario_examen_id === b.horario_examen_id) ||
        (!x.horario_examen_id &&
          x.fecha_examen === b.fecha_examen &&
          x.hora_inicio === b.hora_inicio &&
          x.hora_fin === b.hora_fin)
      );
      if (localMatch) bid = ensureNum(localMatch.booking_id);
    }
    if (bid == null) {
      try {
        const fresh = await fnsRef.current.fetchMyExamBookings?.({ curso_id: Number(course.id), upcoming: true, user_id: user?.id });
        const list = normalizeBookings(fresh?.bookings || fresh?.items || []);
        setMyBookings(list);
        const match = list.find((x) =>
          (x.horario_examen_id && x.horario_examen_id === b.horario_examen_id) ||
          (!x.horario_examen_id &&
            x.fecha_examen === b.fecha_examen &&
            x.hora_inicio === b.hora_inicio &&
            x.hora_fin === b.hora_fin)
        );
        if (match) bid = ensureNum(match.booking_id);
      } catch { /* ignore */ }
    }
    if (bid == null) {
      setCancelBusy((m) => ({ ...m, [busyKey]: false }));
      setSchedulesErr("Aún estamos confirmando tu agendamiento. Intenta cancelar nuevamente en unos segundos.");
      return;
    }

    // 2) Optimista: quitar reserva y devolver cupo
    setMyBookings((prev) => prev.filter((x) => x !== b && ensureNum(x.booking_id) !== bid));
    setSchedules((prev) =>
      prev.map((h) => {
        const match =
          (b.horario_examen_id && h.id === b.horario_examen_id) ||
          (!b.horario_examen_id &&
            h.fecha_examen === b.fecha_examen &&
            h.hora_inicio === b.hora_inicio &&
            h.hora_fin === b.hora_fin);
        if (!match) return h;
        return { ...h, cupos_ocupados: Math.max(0, Number(h.cupos_ocupados || 0) - 1) };
      })
    );

    try {
      await fnsRef.current.cancelMyExamBooking?.(bid, Number(user.id));
      setToast("✅ Agendamiento cancelado");
      // ⬇️ Cooldown de 1 minuto para re-agendar
      setBookCooldownUntil(Date.now() + ONE_MINUTE_MS);
    } catch (e) {
      // Revertir optimista si falla
      setMyBookings((prev) => [b, ...prev]);
      setSchedules((prev) =>
        prev.map((h) => {
          const match =
            (b.horario_examen_id && h.id === b.horario_examen_id) ||
            (!b.horario_examen_id &&
              h.fecha_examen === b.fecha_examen &&
              h.hora_inicio === b.hora_inicio &&
              h.hora_fin === b.hora_fin);
          if (!match) return h;
          return { ...h, cupos_ocupados: Number(h.cupos_ocupados || 0) + 1 };
        })
      );
      setSchedulesErr(e?.message || "No se pudo cancelar el agendamiento.");
    } finally {
      setCancelBusy((m) => ({ ...m, [busyKey]: false }));
      setTimeout(() => setToast(""), 2500);
    }
  };

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "24px 16px" }}>
      <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        <h2 style={{ margin: 0 }}>🗓️ Agendar examen</h2>
        <p style={{ color: "#6b7280", marginTop: 6 }}>
          Curso: <strong>{codigoCurso}</strong>
        </p>
        {qaBypass && (
          <div
            style={{
              marginTop: 8,
              padding: "8px 12px",
              borderRadius: 8,
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#9a3412",
              fontWeight: 600,
            }}
          >
            Modo prueba activo: se permite agendar aunque el curso no esté completado.
          </div>
        )}
      </div>

      {/* Estado del curso */}
      <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
        {loadingCourse ? (
          <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando curso…</div>
        ) : courseErr ? (
          <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>
            {courseErr}
          </div>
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
              <span
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: courseCompleted ? "#ecfdf5" : "#fee2e2",
                  color: courseCompleted ? "#065f46" : "#991b1b",
                  fontWeight: 700,
                }}
              >
                {courseCompleted ? "Curso completado" : "Curso incompleto"}
                {qaBypass && !course?.completado && " (bypass)"}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Horarios del curso */}
      {course && (
        <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Horarios disponibles</h3>
            {toast && <span style={{ color: "#16a34a", fontWeight: 600 }}>{toast}</span>}
          </div>

          {loadingSchedules ? (
            <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando horarios…</div>
          ) : schedulesErr ? (
            <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>
              {schedulesErr}
            </div>
          ) : alreadyBooked ? (
            <div
              style={{
                padding: 12,
                border: "1px solid #d1fae5",
                background: "#ecfdf5",
                color: "#065f46",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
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
                    const canBook =
                      courseCompleted &&
                      !alreadyBooked &&
                      !inactivo &&
                      !lleno &&
                      !busy &&
                      !cooldownActive;

                    const bookTitle = courseCompleted
                      ? alreadyBooked
                        ? "Ya estás agendado"
                        : inactivo
                          ? "Horario inactivo"
                          : lleno
                            ? "Sin cupos"
                            : cooldownActive
                              ? `Espera ${cooldownSecsLeft}s para volver a agendar`
                              : "Agendar"
                      : "Completa el curso para agendar";

                    return (
                      <tr key={h.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
                        <td style={{ padding: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div
                              style={{
                                width: 40,
                                height: 40,
                                borderRadius: 10,
                                background: "#111827",
                                color: "white",
                                display: "grid",
                                placeItems: "center",
                                fontSize: 20,
                              }}
                            >
                              📅
                            </div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{formatDate(h.fecha_examen)}</div>
                              <div style={{ fontSize: 14, color: "#6b7280" }}>
                                {formatTime(h.hora_inicio)} – {formatTime(h.hora_fin)}
                              </div>
                            </div>
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: h.is_virtual ? "#eef2ff" : "#ecfdf5",
                                color: h.is_virtual ? "#3730a3" : "#065f46",
                                fontWeight: 700,
                                fontSize: 12,
                              }}
                            >
                              {h.is_virtual ? "Virtual" : "Presencial"}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            <div style={{ fontWeight: 600 }}>
                              {ocupados} / {cupos}
                            </div>
                            <div style={{ width: 80, height: 6, background: "#e5e7eb", borderRadius: 4 }}>
                              <div
                                style={{
                                  width: `${Math.min(100, Math.round((ocupados / Math.max(1, cupos)) * 100))}%`,
                                  height: "100%",
                                  background: lleno ? "#ef4444" : "#22c55e",
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <span
                            style={{
                              padding: "4px 10px",
                              borderRadius: 999,
                              background: inactivo ? "#fee2e2" : lleno ? "#fff7ed" : "#ecfdf5",
                              color: inactivo ? "#991b1b" : lleno ? "#b45309" : "#065f46",
                              fontWeight: 700,
                            }}
                          >
                            {inactivo ? "Inactivo" : lleno ? "Lleno" : "Disponible"}
                          </span>
                        </td>
                        <td style={{ padding: 12, textAlign: "center" }}>
                          <button
                            onClick={() => handleBook(h)}
                            disabled={!canBook}
                            title={bookTitle}
                            style={{
                              border: "1px solid #2563eb",
                              color: canBook ? "#2563eb" : "#6b7280",
                              background: canBook ? "#eff6ff" : "#e5e7eb",
                              padding: "8px 12px",
                              borderRadius: 8,
                              fontWeight: 700,
                              cursor: canBook ? "pointer" : "not-allowed",
                            }}
                          >
                            Agendarme
                          </button>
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

      {/* Mis agendamientos */}
      {course && (
        <section id="mis-agendamientos" style={{ background: "white", padding: 16, borderRadius: 12, border: "1px solid #e5e7eb" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Mis agendamientos</h3>
            {cooldownActive && (
              <span style={{ color: "#b45309", background: "#fff7ed", border: "1px solid #fed7aa", padding: "4px 8px", borderRadius: 8, fontWeight: 600 }}>
                Podrás volver a agendar en {cooldownSecsLeft}s
              </span>
            )}
          </div>

          {loadingSchedules ? (
            <div style={{ padding: 12, color: "#6b7280" }}>Cargando agendamientos…</div>
          ) : !myBookings.length ? (
            <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
              Aún no te has agendado.
            </div>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
              {myBookings.map((b) => {
                const start = toDateTime(b.fecha_examen, b.hora_inicio);
                const finished = start ? start.getTime() <= nowTs : false;

                const createdMs = getBookedAtMs(b);
                const withinOneMinute = createdMs != null && (nowTs - createdMs <= ONE_MINUTE_MS);
                const okByExamCutoff = start
                  ? nowTs < (start.getTime() - CANCEL_CUTOFF_MINUTES * 60 * 1000)
                  : true;

                // Regla efectiva: puedes cancelar si se cumple cualquiera
                const mayCancel = okByExamCutoff || withinOneMinute;

                // Solo mostramos el timer si ESTÁS dentro de la zona de no-cancelación (<60m)
                // y la única vía para cancelar es el minuto de gracia por misclick.
                const allowByMisclick = !okByExamCutoff && withinOneMinute;
                const secsLeft = allowByMisclick
                  ? Math.max(0, Math.ceil((createdMs + ONE_MINUTE_MS - nowTs) / 1000))
                  : 0;

                const busyKey = String(b.booking_id ?? `hid:${b.horario_examen_id || ""}:${b.fecha_examen || ""}:${b.hora_inicio || ""}`);
                const isCancelling = !!cancelBusy[busyKey];

                let cancelTitle;
                if (mayCancel) {
                  cancelTitle = okByExamCutoff
                    ? "Puedes cancelar hasta 60 min antes del inicio."
                    : "Puedes cancelar dentro del primer minuto tras agendar.";
                } else {
                  cancelTitle = !okByExamCutoff
                    ? "No puedes cancelar: faltan menos de 60 min y ya pasó el minuto de gracia."
                    : "No se puede cancelar por ahora.";
                }

                return (
                  <li
                    key={busyKey}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 12,
                      padding: 12,
                      display: "grid",
                      gridTemplateColumns: "1fr auto",
                      gap: 10,
                      alignItems: "center",
                    }}
                  >
                    {/* IZQ: Info */}
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 12,
                          background: "#111827",
                          color: "white",
                          display: "grid",
                          placeItems: "center",
                          fontSize: 22,
                          flexShrink: 0,
                        }}
                      >
                        🗓️
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {formatDate(b.fecha_examen)} · {formatTime(b.hora_inicio)}–{formatTime(b.hora_fin)}
                        </div>
                        <div style={{ marginTop: 4, display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <span
                            style={{
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: b.is_virtual ? "#eef2ff" : "#ecfdf5",
                              color: b.is_virtual ? "#3730a3" : "#065f46",
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            {b.is_virtual ? "Virtual" : "Presencial"}
                          </span>
                          <span
                            style={{
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: "#f3f4f6",
                              color: "#374151",
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            {String(b.estado || "agendado").toUpperCase()}
                          </span>
                          {finished && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: "#fee2e2",
                                color: "#991b1b",
                                fontWeight: 700,
                                fontSize: 12,
                              }}
                            >
                              Finalizado
                            </span>
                          )}
                          {allowByMisclick && (
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: "#fff7ed",
                                color: "#b45309",
                                fontWeight: 700,
                                fontSize: 12,
                              }}
                            >
                              Cancela en {secsLeft}s
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* DER: Acciones */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <button
                        onClick={() => handleCancelBooking(b)}
                        disabled={busy || !mayCancel || isCancelling}
                        title={cancelTitle}
                        style={{
                          border: "1px solid #ef4444",
                          background: mayCancel && !isCancelling && !busy ? "#fef2f2" : "#ececec",
                          color: mayCancel && !isCancelling && !busy ? "#b91c1c" : "#9ca3af",
                          padding: "8px 12px",
                          borderRadius: 8,
                          fontWeight: 700,
                          cursor: mayCancel && !isCancelling && !busy ? "pointer" : "not-allowed",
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
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "grid",
            placeItems: "center",
            zIndex: 50,
          }}
        >
          <div
            style={{
              width: "min(720px, 95vw)",
              maxHeight: "85vh",
              overflow: "auto",
              background: "white",
              borderRadius: 12,
              border: "1px solid #e5e7eb",
              padding: 16,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>Términos y Condiciones para examen virtual</h3>
              <button
                onClick={closeTermsModal}
                style={{ border: "1px solid #e5e7eb", background: "#f9fafb", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}
              >
                ✖
              </button>
            </div>
            <div style={{ color: "#6b7280", marginBottom: 8 }}>
              {termsData?.version ? <strong>Versión: {termsData.version}</strong> : null}
            </div>
            <div
              style={{
                padding: 12,
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                background: "#fafafa",
                whiteSpace: "pre-wrap",
              }}
            >
              {termsData?.contenido || "No hay términos configurados actualmente."}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12 }}>
              <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />
              <span>Acepto los Términos y Condiciones del examen virtual.</span>
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button
                onClick={closeTermsModal}
                style={{ border: "1px solid #d1d5db", padding: "8px 12px", borderRadius: 8, background: "#f3f4f6", cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                disabled={!termsAccepted || busy || cooldownActive}
                onClick={confirmTermsAndBook}
                title={cooldownActive ? `Espera ${cooldownSecsLeft}s para volver a agendar` : "Agendar"}
                style={{
                  border: "1px solid #2563eb",
                  color: !termsAccepted || busy || cooldownActive ? "#9ca3af" : "#2563eb",
                  background: !termsAccepted || busy || cooldownActive ? "#e5e7eb" : "#eff6ff",
                  padding: "8px 12px",
                  borderRadius: 8,
                  fontWeight: 700,
                  cursor: !termsAccepted || busy || cooldownActive ? "not-allowed" : "pointer",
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
