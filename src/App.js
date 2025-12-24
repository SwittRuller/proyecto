"use client"

// src/App.jsx
import React, { Suspense, lazy, useEffect, useState, useRef } from "react"
import { OutageProvider } from "./context/OutageContext"
import LoadingSpinner from "./components/LoadingSpinner"
import GlobalOutageOverlay from "./components/GlobalOutageOverlay"
import MediaPermissionGate from "./components/MediaPermissionGate"
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Outlet,
  useParams,
  useLocation,
  matchPath,
  useOutletContext,
  Navigate
} from "react-router-dom"

import ScheduleManager from "./components/examenes/ScheduleManager"
import LevelTestsPanel from "./components/examenes/LevelTestsPanel"
import { AuthProvider } from "./context/AuthContext"
import { FuncionProvider, useFuncion } from "./context/FuncionContext"
import { CourseStructureProvider } from "./context/CourseStructureContext"

import ProtectedRoute from "./components/ProtectedRoute"
import AdminRoute from "./components/AdminRoute"
import CourseEnrolledRoute from "./components/CourseEnrolledRoute"

import SessionExpiryModal from "./components/SessionExpiryModal"
import Header from "./components/Header"
import Footer from "./components/Footer"

// Páginas (no-admin)
import Home from "./pages/Home"
import Login from "./pages/Login"
import VerRecurso from "./pages/verRecurso"
import CursoDetalle from "./pages/CursoDetalle"
import ComponenteTareas from "./pages/ComponenteTareas"
import Examen from "./pages/Examen"
import ResolverTarea from "./pages/tareas/ResolverTarea"
import AgendarExamen from "./pages/AgendarExamen"
import ModuloRecursos from "./pages/ModuloRecursos"
import Ayuda from "./pages/Ayuda"
import ProfileView from "./pages/profile/ProfileView"
import NivelTest from "./pages/NivelTest"
import Store from "./pages/Store"

// Admin (carga diferida para optimizar)
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"))
const AdminUsuarios = lazy(() => import("./pages/admin/AdminUsuarios"))
const AdminCursos = lazy(() => import("./pages/admin/AdminCursos"))
const GestionarCurso = lazy(() => import("./pages/admin/GestionarCurso"))
const AdminDocentes = lazy(() => import("./pages/admin/AdminDocentes"))
const AdminEstudiantes = lazy(() => import("./pages/admin/AdminEstudiantes"))
const AdminReportes = lazy(() => import("./pages/admin/AdminReportes"))
const AdminConfiguracion = lazy(() => import("./pages/admin/AdminConfiguracion"))
const AdminExamenes = lazy(() => import("./pages/admin/AdminExamenes"))
const AdminTienda = lazy(() => import("./pages/admin/AdminTienda"))

/**
 * ExamGate:
 * - Resuelve el curso por código
 * - Si hay agendamiento próximo => renderiza <Examen />
 * - Si no, muestra <AgendarExamen />
 * (Se coloca DENTRO de CourseEnrolledRoute para exigir inscripción a estudiantes)
 */
function ExamGate() {
  const { codigoCurso } = useParams()
  const { resolveStudentCourseByCode, fetchMyExamBookings } = useFuncion()

  const fnsRef = useRef({ resolveStudentCourseByCode, fetchMyExamBookings })
  useEffect(() => {
    fnsRef.current = { resolveStudentCourseByCode, fetchMyExamBookings }
  }, [resolveStudentCourseByCode, fetchMyExamBookings])

  const [loading, setLoading] = useState(true)
  const [canStartExam, setCanStartExam] = useState(false)
  const [hasCompleted, setHasCompleted] = useState(false)
  const [isWindowOpen, setIsWindowOpen] = useState(false)
  const [isVirtualExam, setIsVirtualExam] = useState(false)
  const [err, setErr] = useState("")

  // Helpers robustos para fecha/hora locales
  const ymd = (d) => {
    const dt = d instanceof Date ? d : new Date(d)
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, "0")
    const da = String(dt.getDate()).padStart(2, "0")
    return `${y}-${m}-${da}`
  }
  const parseHHMMSS = (t) => {
    if (!t) return null
    const [hh, mm, ss = "0"] = String(t).split(":")
    const h = Number.parseInt(hh, 10)
    const m = Number.parseInt(mm, 10)
    const s = Number.parseInt(ss, 10)
    if (Number.isNaN(h) || Number.isNaN(m) || Number.isNaN(s)) return null
    return h * 3600 + m * 60 + s
  }
  const nowSeconds = () => {
    const n = new Date()
    return n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds()
  }

  // --- Detecta si la presentación asociada al booking está "completada" ---
  const isPresentationCompleted = (b) => {
    const presObj =
      b?.presentacion ||
      b?.presentation ||
      (Array.isArray(b?.presentaciones) && b.presentaciones[0]) ||
      (Array.isArray(b?.attempts) && b.attempts[0]) ||
      null

    const estadoRaw =
      b?.presentacion_estado ??
      b?.estado_presentacion ??
      presObj?.estado ??
      presObj?.status ??
      ""
    const estado = String(estadoRaw || "").toLowerCase()

    const fechaFin =
      b?.presentacion_fecha_finalizacion ??
      b?.fecha_finalizacion ??
      presObj?.fecha_finalizacion ??
      null

    return (
      estado === "completado" ||
      estado === "completada" ||
      estado === "finalizado" ||
      estado === "finalizada" ||
      (fechaFin != null && String(fechaFin).length > 0)
    )
  }

  // --- Detecta si el booking es virtual (robusto) ---
  const bookingIsVirtual = (b) => {
    const raw =
      b?.es_virtual ??
      b?.is_virtual ??
      b?.virtual ??
      b?.proctoring ??
      b?.requiere_proctoring ??
      b?.requires_proctoring ??
      b?.modalidad ??
      b?.tipo ??
      b?.modo ??
      ""

    if (typeof raw === "boolean") return raw

    const s = String(raw || "").toLowerCase()
    // Ajusta palabras según tu backend si hace falta
    return (
      s.includes("virtual") ||
      s.includes("proctor") ||
      s.includes("online") ||
      s === "1" ||
      s === "true"
    )
  }

  useEffect(() => {
    let alive = true
    const ctrl = new AbortController()

      ; (async () => {
        try {
          setLoading(true)
          setErr("")
          setCanStartExam(false)
          setHasCompleted(false)
          setIsWindowOpen(false)
          setIsVirtualExam(false)

          const course = await fnsRef.current.resolveStudentCourseByCode?.(codigoCurso, { signal: ctrl.signal })
          const courseId = Number(course?.id)
          if (!courseId) {
            if (alive) setLoading(false)
            return
          }

          const resUpcoming = await fnsRef.current.fetchMyExamBookings?.({
            curso_id: courseId,
            upcoming: true,
            signal: ctrl.signal,
          })

          let bookings = Array.isArray(resUpcoming?.bookings) ? resUpcoming.bookings : resUpcoming?.items || []

          // 1) completados en upcoming
          let completedInUpcoming = bookings.some(isPresentationCompleted)

          // 2) si no hay completados, traemos todo para cubrir finalizados
          if (!completedInUpcoming) {
            const resAll = await fnsRef.current.fetchMyExamBookings?.({
              curso_id: courseId,
              upcoming: false,
              signal: ctrl.signal,
            })
            const allBookings = Array.isArray(resAll?.bookings) ? resAll.bookings : resAll?.items || []
            const completedInAll = allBookings.some(isPresentationCompleted)
            if (completedInAll) completedInUpcoming = true
            if (!bookings.length) bookings = allBookings
          }

          // Ventana horaria para hoy
          const today = ymd(new Date())
          const todayBookings = bookings.filter((b) => ymd(b?.fecha_examen) === today)

          const nowS = nowSeconds()
          const windowOpen = todayBookings.some((b) => {
            const start = parseHHMMSS(b?.hora_inicio)
            const end = parseHHMMSS(b?.hora_fin)
            if (start == null || end == null) return false
            return nowS >= start && nowS <= end
          })

          // Elegimos un booking "relevante" para decidir si es virtual:
          // - si hay ventana abierta => uno de hoy (el primero)
          // - si no, usa el primero disponible
          const bookingForMode = (windowOpen ? todayBookings[0] : bookings[0]) || null
          const virtual = bookingForMode ? bookingIsVirtual(bookingForMode) : false

          if (alive) {
            setHasCompleted(Boolean(completedInUpcoming))
            setIsWindowOpen(Boolean(windowOpen))
            setIsVirtualExam(Boolean(virtual))

            // Regla final que ya tenías
            setCanStartExam(Boolean(completedInUpcoming || windowOpen))
            setLoading(false)
          }
        } catch (e) {
          if (alive && e?.name !== "AbortError") {
            setErr(e?.message || "No se pudo determinar tu agendamiento.")
            setLoading(false)
          }
        }
      })()

    return () => {
      alive = false
      ctrl.abort()
    }
  }, [codigoCurso])

  if (err) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "#ef4444" }}>
        <h3>Error:</h3>
        <p>{err}</p>
        <button onClick={() => window.location.reload()}>Recargar página</button>
      </div>
    )
  }

  if (loading) return <LoadingSpinner message="Verificando tu agendamiento…" />

  // ✅ SOLO pedimos permisos cuando realmente toca:
  // - Puede iniciar por ventana abierta (no solo por "completado")
  // - Y el examen es virtual
  // - Si está completado, normalmente no hace falta pedir permisos
  const shouldAskPermissions = Boolean(canStartExam && isWindowOpen && isVirtualExam && !hasCompleted)

  if (!canStartExam) return <AgendarExamen />

  if (shouldAskPermissions) {
    return (
      <MediaPermissionGate
        requireAudio={true}
        requireVideo={true}
        title="Permisos para iniciar el examen"
        description="Para rendir tu examen virtual, necesitamos acceso al micrófono y la cámara."
      >
        <Examen />
      </MediaPermissionGate>
    )
  }

  // ✅ Entra a Examen sin pedir permisos (ej: revisión / examen presencial / completado)
  return <Examen />
}


/**
 * Layout con Header/Footer y el modal de sesión
 */
function ChromeLayout() {
  const [footerVisible, setFooterVisible] = React.useState(true)
  const [headerVisible, setHeaderVisible] = React.useState(true)

  // Rutas donde NO debe existir footer
  const HIDE_FOOTER_PATTERNS = [
    "/login"
  ]

  const HIDE_HEADER_FOOTER = [
    "/curso/:codigoCurso/tarea/:tareaId/resolver",
    "/curso/:codigoCurso/tarea/:tareaId/resolver/*",
  ]

  const { pathname } = useLocation()

  // Verificamos si el path actual coincide con alguno
  const hideFooterByRoute = HIDE_FOOTER_PATTERNS.some((p) => matchPath({ path: p, end: false }, pathname))
  const hideFooterHeaderByRoute = HIDE_HEADER_FOOTER.some((p) => matchPath({ path: p, end: false }, pathname))

  const showFooter = footerVisible && !hideFooterByRoute
  const showHeader = headerVisible && !hideFooterHeaderByRoute

  return (
    <div className="app" style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {showHeader && (
        <div id="chrome-header">
          <Header />
        </div>
      )}

      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <Outlet context={{ footerVisible, setFooterVisible, headerVisible, setHeaderVisible }} />
      </main>

      {showFooter && (
        <div id="chrome-footer">
          <Footer />
        </div>
      )}

      <SessionExpiryModal />
    </div>
  )
}

/**
 * Agrupa rutas que requieren:
 * - Sesión activa (ProtectedRoute)
 * - Estar inscrito en el curso (CourseEnrolledRoute) excepto admin/docente (permitidos)
 */
function CourseLayout() {
  // ⬇️ tomamos el contexto del layout superior (ChromeLayout)
  const parentCtx = useOutletContext?.() || {}
  return (
    <ProtectedRoute>
      <CourseEnrolledRoute>
        {/* ⬇️ lo reenviamos al Outlet de este layout */}
        <Outlet context={parentCtx} />
      </CourseEnrolledRoute>
    </ProtectedRoute>
  )
}

/**
 * Agrupa rutas de administración con protección y rol admin
 */
function AdminLayout() {
  const parentCtx = useOutletContext?.() || {}
  return (
    <ProtectedRoute>
      <AdminRoute>
        <Outlet context={parentCtx} />
      </AdminRoute>
    </ProtectedRoute>
  )
}

const App = () => {
  const AdminProctoring = lazy(() => import("./pages/admin/AdminProctoring"))

  return (
    <Router>
      <AuthProvider>
        <OutageProvider>
          <FuncionProvider>
            <CourseStructureProvider>
              <Suspense fallback={<div style={{ padding: 24, textAlign: "center", color: "#6b7280" }}>Cargando…</div>}>
                {/* 👇 Overlay global */}
                <GlobalOutageOverlay />
                <Routes>
                  {/* Layout principal con header/footer */}
                  <Route element={<ChromeLayout />}>
                    {/* Públicas */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/ayuda" element={<Ayuda />} />

                    {/* Inicio y vistas generales protegidas */}
                    <Route
                      path="/"
                      element={
                        <ProtectedRoute>
                          <Home />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/perfil"
                      element={
                        <ProtectedRoute>
                          <ProfileView />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/visualizar"
                      element={
                        <ProtectedRoute>
                          <VerRecurso />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/store"
                      element={
                        <ProtectedRoute>
                          <Store />
                        </ProtectedRoute>
                      }
                    />
                    {/* ===== Grupo de rutas del curso (aplica CourseEnrolledRoute) ===== */}
                    <Route path="/curso/:codigoCurso" element={<CourseLayout />}>
                      {/* Overview del curso */}
                      <Route index element={<CursoDetalle />} />

                      {/* Ayuda dentro del curso */}
                      <Route path="ayuda" element={<Ayuda />} />

                      {/* Examen (gatea por agendamiento) */}
                      <Route path="examen" element={<ExamGate />} />

                      {/* Agendar examen */}
                      <Route path="agendar-examen" element={<AgendarExamen />} />

                      {/* Tareas */}
                      <Route path="tarea/:structureId" element={<ComponenteTareas />} />
                      <Route path="tarea/:tareaId/resolver" element={<ResolverTarea />} />

                      {/* Recursos de módulo */}
                      <Route path="modulo/:moduloId/recursos" element={<ModuloRecursos />} />

                      {/* Test de nivel */}
                      <Route path="nivel/:nivelId/test/:presentacionId" element={<NivelTest />} />

                      {/* 👇 NUEVO: Tienda dentro del curso */}
                      <Route path="store" element={<Store />} />
                    </Route>

                    {/* ===== Grupo de rutas Admin ===== */}
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminDashboard />} />
                      <Route path="usuarios" element={<AdminUsuarios />} />
                      <Route path="cursos" element={<AdminCursos />} />
                      <Route path="cursos/:cursoId/gestionar" element={<GestionarCurso />} />
                      <Route path="docentes" element={<AdminDocentes />} />
                      <Route path="estudiantes" element={<AdminEstudiantes />} />
                      <Route path="reportes" element={<AdminReportes />} />
                      <Route path="configuracion" element={<AdminConfiguracion />} />
                      <Route path="examenes" element={<AdminExamenes />}>
                        {/* Default: redirige a horarios-examenes */}
                        <Route index element={<Navigate to="horarios-examenes" replace />} />
                        <Route path="horarios-examenes" element={<ScheduleManager />} />
                        <Route path="test-nivel" element={<LevelTestsPanel />} />
                        <Route path="proctoring" element={<AdminProctoring />} />
                      </Route>
                      <Route path="tienda" element={<AdminTienda />} />
                    </Route>

                    {/* 404 */}
                    <Route
                      path="*"
                      element={
                        <ProtectedRoute>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "center",
                              alignItems: "center",
                              minHeight: "60vh",
                              flexDirection: "column",
                            }}
                          >
                            <h1>404 - Página no encontrada</h1>
                            <p>La página que buscas no existe.</p>
                          </div>
                        </ProtectedRoute>
                      }
                    />
                  </Route>
                </Routes>
              </Suspense>
            </CourseStructureProvider>
          </FuncionProvider>
        </OutageProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
