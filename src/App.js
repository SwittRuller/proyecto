// src/App.jsx
import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { FuncionProvider, useFuncion } from './context/FuncionContext';
import { CourseStructureProvider } from './context/CourseStructureContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import SessionExpiryModal from './components/SessionExpiryModal';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import Login from './pages/Login';
import VerRecurso from './pages/verRecurso';
import CursoDetalle from './pages/CursoDetalle';
import ComponenteTareas from './pages/ComponenteTareas';
import Examen from './pages/Examen';                 // ✅ Examen dentro de curso
import ResolverTarea from "./pages/tareas/ResolverTarea";
import AgendarExamen from "./pages/AgendarExamen";   // ✅ Agendar dentro de curso
import ModuloRecursos from "./pages/ModuloRecursos";
import Ayuda from './pages/Ayuda';
import ProfileView from "./pages/profile/ProfileView"; // VER PERFIL

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsuarios from './pages/admin/AdminUsuarios';
import AdminCursos from './pages/admin/AdminCursos';
import AdminDocentes from './pages/admin/AdminDocentes';
import AdminEstudiantes from './pages/admin/AdminEstudiantes';
import AdminReportes from './pages/admin/AdminReportes';
import AdminConfiguracion from './pages/admin/AdminConfiguracion';
import AdminExamenes from './pages/admin/AdminExamenes';
import GestionarCurso from './pages/admin/GestionarCurso';
import NivelTest from './pages/NivelTest';

import './App.css';

function ExamGate() {
  const { codigoCurso } = useParams();
  const { resolveStudentCourseByCode, fetchMyExamBookings } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [isAgendado, setIsAgendado] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true); setErr("");

        // 1) Resolver curso por código
        const course = await resolveStudentCourseByCode?.(codigoCurso);
        console.log("Course resolved:", course); // 🔍 Debug

        const courseId = Number(course?.id);
        if (!courseId) {
          if (alive) { setIsAgendado(false); setLoading(false); }
          return;
        }

        // 2) Buscar mis agendamientos próximos para este curso
        console.log("Fetching bookings for courseId:", courseId); // 🔍 Debug
        const res = await fetchMyExamBookings?.({ curso_id: courseId, upcoming: true });
        console.log("Bookings response:", res); // 🔍 Debug

        const bookings = Array.isArray(res?.bookings) ? res.bookings : (res?.items || []);
        const hasBooking = bookings && bookings.length > 0;

        if (alive) {
          setIsAgendado(!!hasBooking);
          setLoading(false);
        }
      } catch (e) {
        console.error("❌ Error in ExamGate:", e); // 🔍 Debug detallado
        if (alive) {
          setErr(e?.message || "No se pudo determinar tu agendamiento.");
          setIsAgendado(false);
          setLoading(false);
        }
      }
    })();
    return () => { alive = false; };
  }, [codigoCurso, resolveStudentCourseByCode, fetchMyExamBookings]);

  // 🔍 Mostrar el error si existe
  if (err) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "#ef4444" }}>
        <h3>Error:</h3>
        <p>{err}</p>
        <button onClick={() => window.location.reload()}>
          Recargar página
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "#6b7280" }}>
        Verificando tu agendamiento…
      </div>
    );
  }

  return isAgendado ? <Examen /> : <AgendarExamen />;
}
const App = () => {
  return (
    <Router>
      <AuthProvider>
        <FuncionProvider>
          <CourseStructureProvider>
            <div className="app">
              <div id="chrome-header"><Header /></div>      {/* <-- agregar envoltorio */}
              <Routes>
                <Route path="/login" element={<Login />} />

                <Route
                  path="/"
                  element={<ProtectedRoute><Home /></ProtectedRoute>}
                />

                {/* VER PERFIL*/}
                <Route
                  path="/perfil"
                  element={<ProtectedRoute><ProfileView /></ProtectedRoute>}
                />

                {/* Ayuda global */}
                <Route
                  path="/ayuda"
                  element={<Ayuda />}
                />


                {/* Ayuda dentro del curso */}
                <Route
                  path="/curso/:codigoCurso/ayuda"
                  element={<ProtectedRoute><Ayuda /></ProtectedRoute>}
                />
                <Route
                  path="/visualizar"
                  element={<ProtectedRoute><VerRecurso /></ProtectedRoute>}
                />

                {/* Curso overview */}
                <Route
                  path="/curso/:codigoCurso"
                  element={<ProtectedRoute><CursoDetalle /></ProtectedRoute>}
                />

                {/* ✅ Examen solo dentro de un curso */}
                <Route
                  path="/curso/:codigoCurso/examen"
                  element={<ProtectedRoute><ExamGate /></ProtectedRoute>}
                />

                {/* ✅ Agendar examen solo dentro de un curso */}
                <Route
                  path="/curso/:codigoCurso/agendar-examen"
                  element={<ProtectedRoute><AgendarExamen /></ProtectedRoute>}
                />

                {/* Tareas de un componente */}
                <Route
                  path="/curso/:codigoCurso/tarea/:structureId"
                  element={<ProtectedRoute><ComponenteTareas /></ProtectedRoute>}
                />

                {/* Resolver Tareas */}
                <Route
                  path="/curso/:codigoCurso/tarea/:tareaId/resolver"
                  element={<ProtectedRoute><ResolverTarea /></ProtectedRoute>}
                />

                <Route
                  path="/curso/:codigoCurso/modulo/:moduloId/recursos"
                  element={<ProtectedRoute><ModuloRecursos /></ProtectedRoute>}
                />

                <Route
                  path="/curso/:codigoCurso/nivel/:nivelId/test/:presentacionId"
                  element={<ProtectedRoute><NivelTest /></ProtectedRoute>}
                />

                {/* Admin */}
                <Route
                  path="/admin"
                  element={<ProtectedRoute><AdminRoute><AdminDashboard /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/usuarios"
                  element={<ProtectedRoute><AdminRoute><AdminUsuarios /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/cursos"
                  element={<ProtectedRoute><AdminRoute><AdminCursos /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/cursos/:cursoId/gestionar"
                  element={<ProtectedRoute><AdminRoute><GestionarCurso /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/docentes"
                  element={<ProtectedRoute><AdminRoute><AdminDocentes /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/estudiantes"
                  element={<ProtectedRoute><AdminRoute><AdminEstudiantes /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/reportes"
                  element={<ProtectedRoute><AdminRoute><AdminReportes /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/configuracion"
                  element={<ProtectedRoute><AdminRoute><AdminConfiguracion /></AdminRoute></ProtectedRoute>}
                />
                <Route
                  path="/admin/examenes"
                  element={<ProtectedRoute><AdminRoute><AdminExamenes /></AdminRoute></ProtectedRoute>}
                />

                {/* 404 */}
                <Route
                  path="*"
                  element={
                    <ProtectedRoute>
                      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', flexDirection: 'column' }}>
                        <h1>404 - Página no encontrada</h1>
                        <p>La página que buscas no existe.</p>
                      </div>
                    </ProtectedRoute>
                  }
                />
              </Routes>
              <div id="chrome-footer"><Footer /></div>      {/* <-- agregar envoltorio */}
              <SessionExpiryModal />
            </div>
          </CourseStructureProvider>
        </FuncionProvider>
      </AuthProvider>
    </Router>
  )
}

export default App;
