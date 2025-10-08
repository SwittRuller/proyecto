// src/pages/CourseList.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useFuncion } from '../context/FuncionContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CourseList.css';

const fmtTime = (t) => {
  if (!t) return '';
  try { return new Date(`2000-01-01T${String(t).slice(0, 5)}`).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" }); }
  catch { return String(t).slice(0, 5); }
};
const fmtDate = (d) => {
  if (!d) return '';
  try { return new Date(d).toLocaleDateString("es-EC", { weekday: "long", year: "numeric", month: "long", day: "numeric" }); }
  catch { return String(d); }
};

/** Bloque compacto que resuelve estado de examen por curso (estudiante) */
function ExamQuickAction({ course, examApi }) {
  const { fetchMyExamBookings, getCourseProgress, progressLoading } = examApi; // ← ahora por props
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loadingBook, setLoadingBook] = useState(true);
  const [book, setBook] = useState(null);
  const [err, setErr] = useState("");

  const isExamOnly = String(course?.tipo || '').toLowerCase() === 'examen_solo';
  const minRaw = Number(course?.minExamPercentage);
  const min = Number.isFinite(minRaw) ? minRaw : 100;

  const localProgress = Number(getCourseProgress?.(course.id) || 0);

  const completed = isExamOnly
    || course?.enrollmentStatus === 'completado'
    || (course?.finalGrade != null
      ? Number(course.finalGrade) >= min
      : localProgress >= min);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoadingBook(true); setErr('');
        const mine = await fetchMyExamBookings?.({
          curso_id: Number(course.id),
          upcoming: true,
          user_id: user?.id
        });
        const items = Array.isArray(mine?.bookings) ? mine.bookings : (mine?.items || []);
        if (!alive) return;
        setBook(items?.[0] || null);
      } catch (e) {
        if (!alive) return;
        setErr(e?.message || 'No se pudo verificar tu agendamiento.');
      } finally {
        if (alive) setLoadingBook(false);
      }
    })();
    return () => { alive = false; };
  }, [course?.id, user?.id, fetchMyExamBookings]);

  const loadingAll = progressLoading || loadingBook;

  if (loadingAll) {
    return (
      <div style={{ marginTop: 10, border: "1px dashed #e5e7eb", borderRadius: 12, padding: 10, background: "#fff" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span role="img" aria-label="exam">📝</span><span>Examen</span>
          </div>
          <div style={{
            width: 140, height: 12, borderRadius: 6,
            background: "linear-gradient(90deg,#f3f4f6 25%,#f9fafb 50%,#f3f4f6 75%)",
            backgroundSize: "400% 100%", animation: "exam-skel 1.2s infinite"
          }} />
        </div>
        <style>{`@keyframes exam-skel{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
      </div>
    );
  }

  if (!book && !completed) return null;

  return (
    <div style={{ marginTop: 10, border: "1px dashed #e5e7eb", borderRadius: 12, padding: 10, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span role="img" aria-label="exam">📝</span>
          <span>Examen</span>
          {isExamOnly && (
            <span style={{
              marginLeft: 6, padding: "2px 8px", borderRadius: 999,
              background: "#eef2ff", color: "#3730a3", fontWeight: 700, fontSize: 12
            }}>Examen único</span>
          )}
        </div>

        {err ? (
          <span style={{ color: "#b91c1c", fontWeight: 600 }}>Error: {err}</span>
        ) : book ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ padding: "4px 10px", borderRadius: 999, background: "#ecfdf5", color: "#065f46", fontWeight: 700 }}>
              Agendado
            </span>
            <button className="enroll-btn student-btn" onClick={() => navigate(`/curso/${course.code}/examen`)}>
              Ir al examen
            </button>
          </div>
        ) : (
          <button
            className="enroll-btn student-btn"
            onClick={() => navigate(`/curso/${course.code}/examen`)}
            title="Agendar examen"
          >
            Agendar examen
          </button>
        )}
      </div>

      {book && (
        <div style={{ marginTop: 6, textAlign: "right", fontSize: 12, color: "#9ca3af", lineHeight: 1.2 }}>
          <span>📅 {fmtDate(book.fecha_examen)} · ⏰ {fmtTime(book.hora_inicio)}–{fmtTime(book.hora_fin)}</span>
          {book?.is_virtual != null && <span> · {book.is_virtual ? 'Virtual' : 'Presencial'}</span>}
        </div>
      )}
    </div>
  );
}

const CourseList = () => {
  const {
    fetchCourses,
    fetchStudentCourses,
    fetchTeacherCourses,
    // para examen:
    fetchMyExamBookings,
    getCourseProgress,
    progressLoading,        // ← asegúrate de exponerlo en tu FuncionContext
  } = useFuncion();

  const { currentRole, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // Estados búsqueda/paginación
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [allCourses, setAllCourses] = useState([]);
  const coursesPerPage = 20;

  const isAdmin = currentRole === 'administrador';
  const isTeacher = currentRole === 'docente';
  const isStudent = currentRole === 'estudiante';

  const getStudentStatus = (estado) => {
    const statusMap = {
      'inscrito': { text: 'Inscrito', color: 'blue' },
      'activo': { text: 'Activo', color: 'green' },
      'completado': { text: 'Completado', color: 'success' },
      'retirado': { text: 'Retirado', color: 'red' },
      'suspendido': { text: 'Suspendido', color: 'orange' }
    };
    return statusMap[estado] || { text: 'Desconocido', color: 'gray' };
  };

  const getCourses = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      setError(null);

      let data = [];

      if (isAdmin) {
        const res = await fetchCourses({ page, limit: coursesPerPage, showAll: false });
        data = res.courses;
      } else if (isTeacher) {
        data = await fetchTeacherCourses({ page, limit: coursesPerPage });
      } else if (isStudent) {
        data = await fetchStudentCourses({ page, limit: coursesPerPage });
      } else {
        console.warn('⚠️ Rol no reconocido, usando vista de estudiante por defecto');
        data = await fetchStudentCourses({ page, limit: coursesPerPage });
      }

      const transformedCourses = data.map((course) => {
        const courseData = course.curso || course;

        const baseData = {
          id: courseData.id,
          title: courseData.nombre,
          description: courseData.descripcion,
          code: courseData.codigo_curso,
          minExamPercentage: parseFloat(
            courseData.porcentaje_minimo_examen ?? courseData.porcentaje_minimo_aprobacion ?? 100
          ),
          active: courseData.activo,
          createdById: courseData.creado_por_id,
          createdByName: courseData.creado_por_nombre, // ← nombre real
          createdAt: courseData.fecha_creacion,
          updatedAt: courseData.fecha_actualizacion,
          category: 'Curso',
          image: `https://i.postimg.cc/FKxNvvRd/cursos-online-gratuitos-seguridad-inform-tica.jpg`,
          featured: courseData.id % 5 === 0,
          tipo: courseData.tipo, // 'regular' | 'examen_solo' | 'banco_global'
          totalStudents: Number(courseData.total_estudiantes ?? 0), // ← reales
          totalTeachers: Number(courseData.total_docentes ?? 0),    // ← reales
        };

        if (isAdmin) {
          return baseData; // ya trae totales reales
        } else if (isTeacher) {
          return {
            ...baseData,
            // si quieres traer tipo_asignacion/fecha_asignacion reales,
            // deberías poblarlos en el endpoint específico de "mis cursos como docente".
            assignmentType: course.tipo_asignacion || 'titular',
            assignmentDate: course.fecha_asignacion,
            isActive: course.activo !== undefined ? course.activo : true,
            averageGrade: null, // opcional si no tienes métrica real
          };
        } else if (isStudent) {
          return {
            ...baseData,
            enrollmentStatus: course.estado || 'inscrito',
            finalGrade: course.nota_final ? parseFloat(course.nota_final) : null,
            enrollmentDate: course.fecha_inscripcion ? new Date(course.fecha_inscripcion) : null,
            statusDate: course.fecha_estado ? new Date(course.fecha_estado) : null,
            progress: course.nota_final
              ? Math.min(100, parseFloat(course.nota_final))
              : (course.progreso ?? Math.floor(Math.random() * 100)) // si tienes progreso real, úsalo
          };
        }
        return baseData;
      });


      setAllCourses(transformedCourses);
    } catch (err) {
      console.error('Error fetching courses:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    isAdmin,
    isTeacher,
    isStudent,
    coursesPerPage,
    fetchCourses,
    fetchTeacherCourses,
    fetchStudentCourses
  ]);

  useEffect(() => { getCourses(currentPage); }, [currentRole, currentPage, getCourses]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearchTerm(searchTerm), 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    if (debouncedSearchTerm !== searchTerm) setCurrentPage(1);
  }, [debouncedSearchTerm, searchTerm]);

  const filteredCourses = allCourses.filter(course => {
    if (!debouncedSearchTerm.trim()) return true;
    const s = debouncedSearchTerm.toLowerCase().trim();
    return (
      course.title.toLowerCase().includes(s) ||
      course.code.toLowerCase().includes(s) ||
      (course.description && course.description.toLowerCase().includes(s))
    );
  });

  const startIndex = (currentPage - 1) * coursesPerPage;
  const endIndex = startIndex + coursesPerPage;
  const paginatedCourses = filteredCourses.slice(startIndex, endIndex);
  const totalPages = Math.ceil(filteredCourses.length / coursesPerPage);

  const handleRetry = () => getCourses(currentPage);

  const getNoResultsMessage = () => {
    if (currentRole === 'estudiante') return 'No tienes cursos asignados en este momento. Contacta al administrador para más información.';
    if (currentRole === 'docente') return 'No tienes cursos asignados como docente.';
    if (currentRole === 'administrador') return 'No hay cursos disponibles en este momento.';
    return 'No se encontraron cursos.';
  };

  if (loading) return <LoadingSpinner message="Cargando cursos..." />;

  if (error) {
    return (
      <div className="courses-container">
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <h3>Error al cargar los cursos</h3>
          <p>{error}</p>
          <button onClick={handleRetry} className="retry-btn">Reintentar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="courses-container">
      <div className="page-header">
        <h1 className="page-title">
          {currentRole === 'administrador' ? 'Gestión de Cursos' : currentRole === 'docente' ? 'Mis Cursos' : 'Mis Cursos'}
        </h1>
        <p className="page-subtitle">
          {currentRole === 'administrador' ? 'Administra todos los cursos de la plataforma'
            : currentRole === 'docente' ? 'Gestiona tus cursos asignados'
              : 'Accede a tus cursos y revisa tu progreso'}
        </p>
      </div>

      <div className="toolbar">
        <div className="search-container">
          <div className="search-wrapper">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Buscar por nombre o código..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); if (e.target.value.trim()) setCurrentPage(1); }}
              className="search-input"
            />
          </div>
        </div>
      </div>

      {((currentRole === 'administrador') || (currentRole === 'docente')) && allCourses.length > 0 && (
        <div className="stats-bar">
          {currentRole === 'administrador' && (
            <>
              <div className="stat-item"><span className="stat-number">{filteredCourses.length}</span><span className="stat-label">Cursos {searchTerm ? 'encontrados' : ''}</span></div>
              <div className="stat-item"><span className="stat-number">{allCourses.reduce((sum, c) => sum + (c.totalStudents || 0), 0).toLocaleString()}</span><span className="stat-label">Estudiantes</span></div>
              <div className="stat-item"><span className="stat-number">{allCourses.reduce((sum, c) => sum + (c.totalTeachers || 0), 0)}</span><span className="stat-label">Docentes</span></div>
            </>
          )}
          {currentRole === 'docente' && (
            <>
              <div className="stat-item"><span className="stat-number">{filteredCourses.length}</span><span className="stat-label">Mis Cursos {searchTerm ? 'encontrados' : ''}</span></div>
              <div className="stat-item"><span className="stat-number">{allCourses.reduce((sum, c) => sum + (c.myStudents || 0), 0)}</span><span className="stat-label">Estudiantes</span></div>
              <div className="stat-item"><span className="stat-number">{allCourses.filter(c => c.averageGrade >= 80).length}</span><span className="stat-label">Exitosos</span></div>
            </>
          )}
        </div>
      )}

      <div className={`courses-grid ${paginatedCourses.length === 1 ? 'single' : ''}`}>
        {paginatedCourses.length === 0 ? (
          <div className="no-results">
            <div className="no-results-icon">📚</div>
            <h3>{searchTerm ? 'No se encontraron cursos' : 'No hay cursos disponibles'}</h3>
            <p>{searchTerm ? `No se encontraron cursos que coincidan con "${searchTerm}"` : getNoResultsMessage()}</p>
            {searchTerm && (
              <button className="no-results-action" onClick={() => { setSearchTerm(''); setCurrentPage(1); }}>
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          paginatedCourses.map((course) => {
            const isStudent = currentRole === 'estudiante';
            const studentStatus = isStudent ? ({
              'inscrito': { text: 'Inscrito', color: 'blue' },
              'activo': { text: 'Activo', color: 'green' },
              'completado': { text: 'Completado', color: 'success' },
              'retirado': { text: 'Retirado', color: 'red' },
              'suspendido': { text: 'Suspendido', color: 'orange' }
            }[course.enrollmentStatus] || { text: 'Desconocido', color: 'gray' }) : null;

            const newLocal = course.enrollmentStatus === 'completado' || course.enrollmentStatus === 'retirado';

            return (
              <div key={course.id} className={`course-card ${course.featured ? 'featured' : ''} ${!course.active ? 'inactive' : ''} ${studentStatus ? 'enrolled' : ''}`}>
                {course.featured && <div className="featured-badge">Destacado</div>}
                {!course.active && <div className="inactive-badge">Inactivo</div>}
                {studentStatus && <div className={`status-badge ${studentStatus.color}`}>{studentStatus.text}</div>}

                <div className="course-image">
                  <img src={course.image} alt={course.title} />
                  <div className="course-overlay"></div>
                </div>

                <div className="course-content">
                  <div className="course-meta">
                    <span className="course-code">{course.code}</span>
                  </div>

                  <h3 className="course-title">{course.title}</h3>
                  <p className="course-description">{course.description}</p>

                  {/* Admin */}
                  {currentRole === 'administrador' && (
                    <>
                      <div className="course-details">
                        <div className="detail-item">
                          <span className="detail-label">Porcentaje mínimo:</span>
                          <span className="detail-value">{course.minExamPercentage}%</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Creado por:</span>
                          <span className="detail-value">{course.createdByName}</span> {/* ← nombre */}
                        </div>
                      </div>

                      <div className="course-stats">
                        <div className="stat"><span className="icon">👥</span><span>{course.totalStudents} estudiantes</span></div>
                        <div className="stat"><span className="icon">👨‍🏫</span><span>{course.totalTeachers} docentes</span></div>
                        {/* <div className="stat"><span className="icon">📊</span><span>{course.averageGrade ?? '—'}% promedio</span></div> */}
                      </div>

                      <div className="course-footer">
                        <div className="course-status">
                          <span className={`status-indicator ${course.active ? 'active' : 'inactive'}`}>{course.active ? 'ACTIVO' : 'INACTIVO'}</span>
                        </div>
                        <div className="course-actions">
                          <button className="enroll-btn admin-btn" onClick={() => navigate(`/curso/${course.code}`)}>Visualizar</button>
                          <Link to="/admin"><button className="enroll-btn admin-btn">Configurar</button></Link>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Docente */}
                  {currentRole === 'docente' && (
                    <>
                      <div className="course-details">
                        <div className="detail-item"><span className="detail-label">Tipo de asignación:</span><span className="detail-value">{course.assignmentType === 'titular' ? 'Titular' : 'Asistente'}</span></div>
                        <div className="detail-item"><span className="detail-label">Porcentaje mínimo:</span><span className="detail-value">{course.minExamPercentage}%</span></div>
                      </div>

                      <div className="course-stats">
                        <div className="stat"><span className="icon">👥</span><span>{course.myStudents} estudiantes</span></div>
                        <div className="stat"><span className="icon">📊</span><span>{course.averageGrade}% promedio</span></div>
                        <div className="stat"><span className="icon">🎓</span><span>{course.assignmentType}</span></div>
                      </div>

                      <div className="course-footer">
                        <div className="course-status"><span className={`status-indicator ${course.active ? 'active' : 'inactive'}`}>{course.active ? 'Activo' : 'Inactivo'}</span></div>
                        <button className="enroll-btn teacher-btn" disabled={!course.active}>{course.active ? 'Enseñar' : 'No Disponible'}</button>
                      </div>
                    </>
                  )}

                  {/* Estudiante */}
                  {currentRole === 'estudiante' && (
                    <>
                      <div className="student-info">
                        <div className="enrollment-details">
                          <div className="detail-item"><span className="detail-label">Estado:</span><span className={`detail-value status-${studentStatus.color}`}>{studentStatus.text}</span></div>
                          <div className="detail-item"><span className="detail-label">Fecha de inscripción:</span><span className="detail-value">{course.enrollmentDate ? course.enrollmentDate.toLocaleDateString() : 'No disponible'}</span></div>
                        </div>

                        {course.enrollmentStatus === 'activo' && (
                          <div className="student-progress">
                            <div className="progress-header"><span className="progress-label">Progreso del curso</span><span className="progress-percentage">{course.progress}%</span></div>
                            <div className="progress-bar"><div className="progress-fill" style={{ width: `${course.progress}%` }}></div></div>
                          </div>
                        )}

                        {(course.finalGrade ?? null) !== null && (
                          <div className="final-grade">
                            <span className="grade-label">Nota final:</span>
                            <span className={`grade-value ${course.finalGrade >= course.minExamPercentage ? 'passed' : 'failed'}`}>{course.finalGrade}%</span>
                          </div>
                        )}
                      </div>

                      <div className="course-stats">
                        <div className="stat"><span className="icon">🎯</span><span>{course.minExamPercentage}% mínimo</span></div>
                        <div className="stat"><span className="icon">📅</span><span>{course.enrollmentDate ? course.enrollmentDate.toLocaleDateString() : 'Sin fecha'}</span></div>
                        <div className="stat"><span className="icon">📈</span><span>{course.finalGrade || course.progress || 0}% progreso</span></div>
                      </div>

                      {/* 🔹 Apartado de Examen (nuevo) */}
                      <ExamQuickAction
                        course={course}
                        examApi={{ fetchMyExamBookings, getCourseProgress, progressLoading }} // ← pasa todo
                      />

                      <div className="course-footer" style={{ marginTop: 10 }}>
                        <div className="course-status">
                          <span className={`status-indicator ${course.enrollmentStatus}`}>{studentStatus.text}</span>
                        </div>
                        <button
                          className="enroll-btn student-btn"
                          onClick={() => navigate(`/curso/${course.code}`)}
                          disabled={course.enrollmentStatus === 'completado' || course.enrollmentStatus === 'retirado'}
                        >
                          {course.enrollmentStatus === 'activo' ? 'Continuar'
                            : course.enrollmentStatus === 'completado' ? 'Completado'
                              : course.enrollmentStatus === 'retirado' ? 'Retirado' : 'Acceder'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button className="pagination-btn" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>← Anterior</button>
          <div className="pagination-info">
            <span>Página {currentPage} de {totalPages}</span>
            <span className="total-courses">
              ({filteredCourses.length} curso{filteredCourses.length !== 1 ? 's' : ''}{searchTerm ? ` encontrado${filteredCourses.length !== 1 ? 's' : ''}` : ' total'})
            </span>
          </div>
          <button className="pagination-btn" onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages}>Siguiente →</button>
        </div>
      )}
    </div>
  );
};

export default CourseList;
