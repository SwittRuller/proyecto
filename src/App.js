// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { FuncionProvider } from './context/FuncionContext';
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
import Examen from './pages/Examen'; // 👈 NUEVO 
import ResolverTarea from "./pages/tareas/ResolverTarea";// 👈 NUEVO
import AgendarExamen from "./pages/AgendarExamen";// 👈 NUEVO
import ModuloRecursos from "./pages/ModuloRecursos"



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

import './App.css';

const App = () => {
  return (
    <Router>
      <AuthProvider>
        <FuncionProvider>
          <CourseStructureProvider>
            <div className="app">
              <Header />
              <Routes>
                <Route path="/login" element={<Login />} />

                <Route
                  path="/"
                  element={<ProtectedRoute><Home /></ProtectedRoute>}
                />

                <Route
                  path="/ayuda"
                  element={<ProtectedRoute>
                    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
                      <h1>🆘 Página de Ayuda</h1>
                      <p>Aquí encontrarás información de ayuda...</p>
                    </div>
                  </ProtectedRoute>}
                />

                <Route
                  path="/niveles"
                  element={<ProtectedRoute>
                    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
                      <h1>📈 Niveles</h1>
                      <p>Información sobre niveles...</p>
                    </div>
                  </ProtectedRoute>}
                />

                <Route
                  path="/progreso"
                  element={<ProtectedRoute>
                    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
                      <h1>📊 Progreso</h1>
                      <p>Tu progreso académico...</p>
                    </div>
                  </ProtectedRoute>}
                />

                <Route
                  path="/Examen"
                  element={<ProtectedRoute> <AgendarExamen /></ProtectedRoute>}
                />

                <Route
                  path="/examen"
                  element={<ProtectedRoute>
                    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
                      <h1>📝 Examen</h1>
                      <p>Aquí podrás rendir tus exámenes.</p>
                    </div>
                  </ProtectedRoute>}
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

                {/* Tareas de un componente */}
                <Route
                  path="/curso/:codigoCurso/tarea/:structureId"
                  element={<ProtectedRoute><ComponenteTareas /></ProtectedRoute>}
                />
                {/* Resolver Tareas*/}
                <Route
                  path="/curso/:codigoCurso/tarea/:tareaId/resolver"
                  element={<ProtectedRoute><ResolverTarea /></ProtectedRoute>}
                />

                <Route
                  path="/curso/:codigoCurso/modulo/:moduloId/recursos"
                  element={<ProtectedRoute><ModuloRecursos /></ProtectedRoute>}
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
                <Route path="/agendar-examen" 
                element={<ProtectedRoute><AgendarExamen/></ProtectedRoute>} />

                {/* 404 */}
                <Route
                  path="*"
                  element={<ProtectedRoute>
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', flexDirection: 'column' }}>
                      <h1>404 - Página no encontrada</h1>
                      <p>La página que buscas no existe.</p>
                    </div>
                  </ProtectedRoute>}
                />
              </Routes>

              <Footer />
              <SessionExpiryModal />
            </div>
          </CourseStructureProvider>
        </FuncionProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
