// // src/pages/AgendarExamen.js
// import React, { useEffect, useMemo, useState, useCallback } from "react";
// import { useFuncion } from "../context/FuncionContext";

// function formatTime(t) {
//   if (!t) return "";
//   try { return new Date(`2000-01-01T${String(t).slice(0,5)}`).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" }); }
//   catch { return String(t).slice(0,5); }
// }
// function formatDate(d) {
//   if (!d) return "";
//   try { return new Date(d).toLocaleDateString("es-EC", { weekday: "long", year: "numeric", month: "long", day: "numeric" }); }
//   catch { return String(d); }
// }

// export default function AgendarExamen() {
//   const {
//     // NUEVAS funciones requeridas en FuncionContext / funcionService
//     getMyEligibleCourses,               // cursos donde el estudiante está inscrito y COMPLETÓ (completado=true)
//     fetchCourseExamSchedules,           // lista de horarios activos y futuros para un curso
//     selfScheduleExam,                   // agendarse a un horario (el backend deduce estudiante por el JWT)
//     fetchMyExamBookings,                // mis agendamientos (para marcar si ya estoy en uno)
//     cancelMyExamBooking                 // cancelar mi agendamiento (si la política lo permite)
//   } = useFuncion();

//   const [loadingCourses, setLoadingCourses] = useState(true);
//   const [coursesErr, setCoursesErr] = useState("");
//   const [courses, setCourses] = useState([]); // [{id, codigo_curso, nombre, completado:true}]
//   const [selectedCourseId, setSelectedCourseId] = useState("");

//   const [loadingSchedules, setLoadingSchedules] = useState(false);
//   const [schedulesErr, setSchedulesErr] = useState("");
//   const [schedules, setSchedules] = useState([]); // [{id, curso_id, fecha_examen, hora_inicio, hora_fin, cupos_disponibles, cupos_ocupados, activo}]

//   const [myBookings, setMyBookings] = useState([]); // [{id, horario_examen_id, curso_id, estado, fecha_agendamiento}]
//   const [actionBusy, setActionBusy] = useState(false);
//   const [toast, setToast] = useState("");

//   // CARGAR CURSOS ELEGIBLES (inscrito && completado)
//   useEffect(() => {
//     let alive = true;
//     (async () => {
//       try {
//         setLoadingCourses(true); setCoursesErr("");
//         const data = await getMyEligibleCourses?.();
//         const list = Array.isArray(data) ? data : (data?.courses || []);
//         if (!alive) return;
//         setCourses(list);
//         // Autoselección si hay solo uno
//         if (list.length === 1) setSelectedCourseId(list[0].id);
//       } catch (e) {
//         if (!alive) return;
//         setCourses([]);
//         setCoursesErr(e?.message || "No se pudieron cargar tus cursos elegibles");
//       } finally { if (alive) setLoadingCourses(false); }
//     })();
//     return () => { alive = false; };
//   }, [getMyEligibleCourses]);

//   // CARGAR HORARIOS DEL CURSO + MIS AGENDAMIENTOS
//   const loadSchedules = useCallback(async (courseId) => {
//     if (!courseId) { setSchedules([]); setMyBookings([]); return; }
//     setLoadingSchedules(true); setSchedulesErr("");
//     try {
//       const data = await fetchCourseExamSchedules?.(Number(courseId), { status: "activo", upcoming: true });
//       const items = Array.isArray(data) ? data : (data?.items || []);
//       setSchedules(items);
//       const mine = await fetchMyExamBookings?.({ curso_id: Number(courseId) });
//       const my = Array.isArray(mine) ? mine : (mine?.items || []);
//       setMyBookings(my);
//     } catch (e) {
//       setSchedules([]); setMyBookings([]);
//       setSchedulesErr(e?.message || "No se pudieron cargar los horarios del curso");
//     } finally { setLoadingSchedules(false); }
//   }, [fetchCourseExamSchedules, fetchMyExamBookings]);

//   useEffect(() => { loadSchedules(selectedCourseId); }, [selectedCourseId, loadSchedules]);

//   // Mapa rápido de mis reservas por horario
//   const myBySchedule = useMemo(() => new Set(myBookings.map(b => b.horario_examen_id)), [myBookings]);

//   const handleBook = async (schedule) => {
//     if (!schedule?.id || actionBusy) return;
//     setActionBusy(true); setToast(""); setSchedulesErr("");
//     try {
//       await selfScheduleExam?.(Number(schedule.id));
//       setToast("✅ Te agendaste con éxito");
//       await loadSchedules(selectedCourseId);
//     } catch (e) {
//       setSchedulesErr(e?.message || "No se pudo completar el agendamiento");
//     } finally {
//       setActionBusy(false);
//       setTimeout(() => setToast(""), 2500);
//     }
//   };

//   const handleCancelBooking = async (booking) => {
//     if (!booking?.id || actionBusy) return;
//     if (!window.confirm("¿Cancelar tu agendamiento?")) return;
//     setActionBusy(true); setToast(""); setSchedulesErr("");
//     try {
//       await cancelMyExamBooking?.(Number(booking.id));
//       setToast("✅ Agendamiento cancelado");
//       await loadSchedules(selectedCourseId);
//     } catch (e) {
//       setSchedulesErr(e?.message || "No se pudo cancelar el agendamiento");
//     } finally {
//       setActionBusy(false);
//       setTimeout(() => setToast(""), 2200);
//     }
//   };

//   return (
//     <div style={{ maxWidth: 980, margin: "0 auto", padding: "24px 16px" }}>
//       <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
//         <h2 style={{ margin: 0 }}>🗓️ Agendar examen</h2>
//         <p style={{ color: "#6b7280", marginTop: 6 }}>Selecciona un curso completado y elige un horario disponible.</p>
//       </div>

//       {/* Selección de CURSO */}
//       <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
//         <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>Curso</label>
//         {loadingCourses ? (
//           <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando tus cursos…</div>
//         ) : coursesErr ? (
//           <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>{coursesErr}</div>
//         ) : !courses.length ? (
//           <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
//             No tienes cursos elegibles por ahora.
//           </div>
//         ) : (
//           <select
//             value={selectedCourseId}
//             onChange={(e) => setSelectedCourseId(e.target.value)}
//             style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #ccc", outline: "none" }}
//           >
//             <option value="" disabled>Elige un curso…</option>
//             {courses.map(c => (
//               <option key={c.id} value={c.id} disabled={c.completado !== true} title={c.completado ? "Curso completado" : "Completa el curso para habilitar el examen"}>
//                 {c.codigo_curso ? `${c.codigo_curso} — ${c.nombre}` : c.nombre}{c.completado ? "" : " (incompleto)"}
//               </option>
//             ))}
//           </select>
//         )}
//       </section>

//       {/* LISTA DE HORARIOS */}
//       {selectedCourseId && (
//         <section style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
//           <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
//             <h3 style={{ margin: 0 }}>Horarios disponibles</h3>
//             {toast && <span style={{ color: "#16a34a", fontWeight: 600 }}>{toast}</span>}
//           </div>

//           {loadingSchedules ? (
//             <div style={{ padding: 16, textAlign: "center", color: "#6b7280" }}>Cargando horarios…</div>
//           ) : schedulesErr ? (
//             <div style={{ padding: 12, border: "1px solid #fca5a5", background: "#fef2f2", color: "#b91c1c", borderRadius: 8 }}>{schedulesErr}</div>
//           ) : !schedules.length ? (
//             <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
//               No hay horarios activos para este curso.
//             </div>
//           ) : (
//             <div style={{ overflowX: "auto" }}>
//               <table style={{ width: "100%", borderCollapse: "collapse" }}>
//                 <thead>
//                   <tr style={{ background: "#f8f9fa" }}>
//                     <th style={{ padding: 12, textAlign: "left" }}>Fecha y hora</th>
//                     <th style={{ padding: 12, textAlign: "center" }}>Cupos</th>
//                     <th style={{ padding: 12, textAlign: "center" }}>Estado</th>
//                     <th style={{ padding: 12, textAlign: "center" }}>Acción</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {schedules.map((h) => {
//                     const ocupados = Number(h.cupos_ocupados || 0);
//                     const cupos = Number(h.cupos_disponibles || 0);
//                     const lleno = ocupados >= cupos && cupos > 0;
//                     const yaEstoy = myBySchedule.has(h.id);
//                     const inactivo = h.activo === false;
//                     return (
//                       <tr key={h.id} style={{ borderBottom: "1px solid #f1f3f4" }}>
//                         <td style={{ padding: 12 }}>
//                           <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
//                             <div style={{ width: 40, height: 40, borderRadius: 10, background: "#111827", color: "white", display: "grid", placeItems: "center", fontSize: 20 }}>📅</div>
//                             <div>
//                               <div style={{ fontWeight: 600 }}>{formatDate(h.fecha_examen)}</div>
//                               <div style={{ fontSize: 14, color: "#6b7280" }}>{formatTime(h.hora_inicio)} – {formatTime(h.hora_fin)}</div>
//                             </div>
//                           </div>
//                         </td>
//                         <td style={{ padding: 12, textAlign: "center" }}>
//                           <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
//                             <div style={{ fontWeight: 600 }}>{ocupados} / {cupos}</div>
//                             <div style={{ width: 80, height: 6, background: "#e5e7eb", borderRadius: 4 }}>
//                               <div style={{ width: `${Math.min(100, Math.round((ocupados / Math.max(1, cupos)) * 100))}%`, height: "100%", background: lleno ? "#ef4444" : "#22c55e" }} />
//                             </div>
//                           </div>
//                         </td>
//                         <td style={{ padding: 12, textAlign: "center" }}>
//                           <span style={{ padding: "4px 10px", borderRadius: 999, background: inactivo ? "#fee2e2" : (lleno ? "#fff7ed" : "#ecfdf5"), color: inactivo ? "#991b1b" : (lleno ? "#b45309" : "#065f46"), fontWeight: 700 }}>
//                             {inactivo ? "Inactivo" : (lleno ? "Lleno" : (yaEstoy ? "Agendado" : "Disponible"))}
//                           </span>
//                         </td>
//                         <td style={{ padding: 12, textAlign: "center" }}>
//                           {yaEstoy ? (
//                             // Botón para cancelar: buscamos mi booking correspondiente
//                             (() => {
//                               const booking = myBookings.find(b => b.horario_examen_id === h.id);
//                               const disabled = actionBusy;
//                               return (
//                                 <button
//                                   onClick={() => handleCancelBooking(booking)}
//                                   disabled={disabled}
//                                   style={{ border: "1px solid #ef4444", color: "#ef4444", background: disabled ? "#fee2e2" : "#fef2f2", padding: "8px 12px", borderRadius: 8, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer" }}
//                                 >Cancelar</button>
//                               );
//                             })()
//                           ) : (
//                             <button
//                               onClick={() => handleBook(h)}
//                               disabled={actionBusy || inactivo || lleno}
//                               style={{ border: "1px solid #2563eb", color: "#2563eb", background: actionBusy || inactivo || lleno ? "#e5e7eb" : "#eff6ff", padding: "8px 12px", borderRadius: 8, fontWeight: 700, cursor: actionBusy || inactivo || lleno ? "not-allowed" : "pointer" }}
//                             >Agendarme</button>
//                           )}
//                         </td>
//                       </tr>
//                     );
//                   })}
//                 </tbody>
//               </table>
//             </div>
//           )}
//         </section>
//       )}

//       {/* MIS AGENDAMIENTOS DEL CURSO SELECCIONADO */}
//       {selectedCourseId && (
//         <section style={{ background: "white", padding: 16, borderRadius: 12, border: "1px solid #e5e7eb" }}>
//           <h3 style={{ marginTop: 0 }}>Mis agendamientos</h3>
//           {!myBookings.length ? (
//             <div style={{ padding: 12, border: "1px solid #e5e7eb", background: "#fafafa", color: "#6b7280", borderRadius: 8 }}>
//               Aún no te has agendado.
//             </div>
//           ) : (
//             <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
//               {myBookings.map(b => (
//                 <li key={b.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
//                   <div>
//                     <div style={{ fontWeight: 600 }}>{formatDate(b.fecha_examen)} — {formatTime(b.hora_inicio)}–{formatTime(b.hora_fin)}</div>
//                     <div style={{ fontSize: 12, color: "#6b7280" }}>Estado: {String(b.estado || "agendado").toUpperCase()}</div>
//                   </div>
//                   <div style={{ display: "flex", gap: 8 }}>
//                     <button
//                       onClick={() => handleCancelBooking(b)}
//                       disabled={actionBusy}
//                       style={{ border: "1px solid #ef4444", color: "#ef4444", background: actionBusy ? "#fee2e2" : "#fef2f2", padding: "8px 12px", borderRadius: 8, fontWeight: 700, cursor: actionBusy ? "not-allowed" : "pointer" }}
//                     >Cancelar</button>
//                   </div>
//                 </li>
//               ))}
//             </ul>
//           )}
//         </section>
//       )}
//     </div>
//   );
// }

