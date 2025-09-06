// src/services/funcionService.js
const API_BASE = process.env.REACT_APP_API_URL;
const API_KEY = process.env.REACT_APP_API_KEY;

// Función helper para headers
const getHeaders = () => {
  const token = localStorage.getItem('token');
  if (!token) throw new Error('No hay token de autenticación');

  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'x-api-key': API_KEY,
  };
};

// Función helper para manejar respuestas
const handleResponse = async (response) => {
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : undefined; } catch (_) { /* no-op */ }

  if (!response.ok) {
    const msg = data?.message || data?.error || data?.details || raw || '';
    if (response.status === 401) throw new Error(msg || 'Token expirado o inválido');
    if (response.status === 403) throw new Error(msg || 'No tienes permisos para esta acción');
    if (response.status === 404) throw new Error(msg || 'Recurso no encontrado');
    throw new Error(`Error en la petición. ${response.status}${msg ? ` - ${msg}` : ''}`);
  }
  return data;
};

export const funcionService = {
  // === FUNCIONES EXISTENTES ===

  // Admin: Obtener todos los cursos
  async fetchCourses({ page = 1, limit = 20, search = '' }) {
    const params = new URLSearchParams({ page, limit, search });
    const response = await fetch(`${API_BASE}/api/courses?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Estudiante: Obtener cursos inscritos
  async fetchStudentCourses({ page = 1, limit = 20, search = '' }) {
    const params = new URLSearchParams({ page, limit, search });
    const response = await fetch(`${API_BASE}/api/courses/student?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Docente: Obtener cursos asignados
  async fetchTeacherCourses({ page = 1, limit = 20, search = '' }) {
    const params = new URLSearchParams({ page, limit, search });
    const response = await fetch(`${API_BASE}/api/courses/teacher?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener curso específico
  async getCourse(id) {
    const response = await fetch(`${API_BASE}/api/courses/${id}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Crear curso
  async createCourse(courseData) {
    const response = await fetch(`${API_BASE}/api/courses`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(courseData)
    });
    return await handleResponse(response);
  },

  // Actualizar curso
  async updateCourse(id, courseData) {
    const response = await fetch(`${API_BASE}/api/courses/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(courseData)
    });
    return await handleResponse(response);
  },

  // Eliminar curso
  async deleteCourse(id) {
    const response = await fetch(`${API_BASE}/api/courses/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error('Token expirado o inválido');
      if (response.status === 403) throw new Error('No tienes permisos para esta acción');
      if (response.status === 404) throw new Error('Curso no encontrado');
      throw new Error(`Error al eliminar curso: ${response.status}`);
    }

    return { success: true };
  },

  // Obtener estudiantes de un curso
  async getCourseStudents(courseId, { page = 1, limit = 20 }) {
    const params = new URLSearchParams({ page, limit });
    const response = await fetch(`${API_BASE}/api/courses/${courseId}/students?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Asignar docente a curso
  async assignTeacherToCourse(courseId, teacherData) {
    const response = await fetch(`${API_BASE}/api/courses/${courseId}/assign-teacher`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(teacherData)
    });
    return await handleResponse(response);
  },

  // Obtener niveles de un curso
  async getCourseLevels(courseId) {
    const response = await fetch(`${API_BASE}/api/courses/${courseId}/levels`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === FUNCIONES PARA ADMIN DASHBOARD ===

  // Obtener estadísticas generales del dashboard
  async fetchDashboardStats() {
    const response = await fetch(`${API_BASE}/api/admin/dashboard/stats`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener todos los usuarios
  async fetchUsers({ page = 1, limit = 20, search = '', role = '', status = '' }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(search && { search }),
      ...(role && { role }),
      ...(status && { status })
    });
    const response = await fetch(`${API_BASE}/api/admin/users?${params.toString()}`, {
      headers: getHeaders()
    });

    return await handleResponse(response);
  },

  // Obtener estadísticas de usuarios
  async fetchUserStats() {
    const response = await fetch(`${API_BASE}/api/admin/users/stats`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener todos los estudiantes
  async fetchStudents({ page = 1, limit = 20, search = '', course = '', includeEnrollments = true }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(search && { search }),
      ...(course && { course }),
      ...(includeEnrollments && { include_enrollments: 'true' })
    });
    const response = await fetch(`${API_BASE}/api/admin/students?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener estadísticas de cursos
  async fetchCourseStats() {
    const response = await fetch(`${API_BASE}/api/admin/courses/stats`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener actividad reciente del sistema
  async fetchRecentActivity({ page = 1, limit = 10, type = '' }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(type && { type })
    });
    const response = await fetch(`${API_BASE}/api/admin/activity?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener registros recientes
  async fetchRecentRegistrations({ days = 7, limit = 50 }) {
    const params = new URLSearchParams({ days, limit });
    const response = await fetch(`${API_BASE}/api/admin/registrations/recent?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === GESTIÓN DE USUARIOS ===

  // Crear usuario
  async createUser(userData) {
    const response = await fetch(`${API_BASE}/api/admin/users`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(userData)
    });
    return await handleResponse(response);
  },

  // Actualizar usuario
  async updateUser(id, userData) {
    const response = await fetch(`${API_BASE}/api/admin/users/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(userData)
    });
    return await handleResponse(response);
  },

  // Eliminar usuario
  async deleteUser(id) {
    const response = await fetch(`${API_BASE}/api/admin/users/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Cambiar rol de usuario
  async changeUserRole(userId, roleData) {
    const response = await fetch(`${API_BASE}/api/admin/users/${userId}/role`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(roleData)
    });
    return await handleResponse(response);
  },

  // Activar/Desactivar usuario
  async toggleUserStatus(userId, status) {
    const response = await fetch(`${API_BASE}/api/admin/users/${userId}/status`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ active: status })
    });
    return await handleResponse(response);
  },

  // Obtener usuario específico
  async getUser(id) {
    const response = await fetch(`${API_BASE}/api/admin/users/${id}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === REPORTES Y ANÁLISIS ===

  // Obtener reportes del sistema
  async fetchSystemReports({ page = 1, limit = 20, type = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(type && { type }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo })
    });
    const response = await fetch(`${API_BASE}/api/admin/reports?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Generar reporte específico
  async generateReport(reportType, params = {}) {
    const response = await fetch(`${API_BASE}/api/admin/reports/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        type: reportType,
        parameters: params
      })
    });
    return await handleResponse(response);
  },

  // Descargar reporte
  async downloadReport(reportId) {
    const response = await fetch(`${API_BASE}/api/admin/reports/${reportId}/download`, {
      headers: getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Error descargando reporte: ${response.status}`);
    }

    return response.blob();
  },

  // === BACKUP Y MANTENIMIENTO ===

  // Crear backup del sistema
  async createBackup() {
    const response = await fetch(`${API_BASE}/api/admin/backup`, {
      method: 'POST',
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener lista de backups
  async getBackups() {
    const response = await fetch(`${API_BASE}/api/admin/backup`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Restaurar backup
  async restoreBackup(backupId) {
    const response = await fetch(`${API_BASE}/api/admin/backup/${backupId}/restore`, {
      method: 'POST',
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === LOGS Y AUDITORÍA ===

  // Obtener logs del sistema
  async getSystemLogs({ page = 1, limit = 50, level = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(level && { level }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo })
    });
    const response = await fetch(`${API_BASE}/api/admin/logs?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener logs de auditoría
  async getAuditLogs({ page = 1, limit = 50, action = '', userId = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(action && { action }),
      ...(userId && { userId }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo })
    });
    const response = await fetch(`${API_BASE}/api/admin/audit?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === NOTIFICACIONES ===

  // Enviar notificación a usuarios
  async sendNotification(notificationData) {
    const response = await fetch(`${API_BASE}/api/admin/notifications`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(notificationData)
    });
    return await handleResponse(response);
  },

  // Obtener notificaciones enviadas
  async getSentNotifications({ page = 1, limit = 20 }) {
    const params = new URLSearchParams({ page, limit });
    const response = await fetch(`${API_BASE}/api/admin/notifications?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === ESTADÍSTICAS AVANZADAS ===

  // Obtener estadísticas de uso
  async getUsageStats({ period = '30d', type = 'all' }) {
    const params = new URLSearchParams({ period, type });
    const response = await fetch(`${API_BASE}/api/admin/stats/usage?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener estadísticas de performance
  async getPerformanceStats({ period = '24h' }) {
    const params = new URLSearchParams({ period });
    const response = await fetch(`${API_BASE}/api/admin/stats/performance?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener métricas en tiempo real
  async getRealTimeMetrics() {
    const response = await fetch(`${API_BASE}/api/admin/metrics/realtime`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  async addUserRole(userId, role) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${userId}/roles`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ role })
      });

      return await handleResponse(response);
    } catch (error) {
      console.error('❌ Error adding user role:', error);
      throw error;
    }
  },

  // Remover rol de usuario
  async removeUserRole(userId, role) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${userId}/roles/${role}`, {
        method: 'DELETE',
        headers: getHeaders()
      });

      return await handleResponse(response);
    } catch (error) {
      console.error('❌ Error removing user role:', error);
      throw error;
    }
  },

  // Obtener roles de un usuario
  async getUserRoles(userId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${userId}/roles`, {
        headers: getHeaders()
      });

      return await handleResponse(response);
    } catch (error) {
      console.error('❌ Error getting user roles:', error);
      throw error;
    }
  },

  // === GESTIÓN DE DOCENTES ===

  // Actualizar asignación de docente a curso
  async updateTeacherAssignment(assignmentId, assignmentData) {
    const response = await fetch(`${API_BASE}/api/admin/teacher-assignments/${assignmentId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(assignmentData)
    });
    return await handleResponse(response);
  },

  // Remover docente de curso
  async removeTeacherFromCourse(assignmentId) {
    const response = await fetch(`${API_BASE}/api/admin/teacher-assignments/${assignmentId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error('Token expirado o inválido');
      if (response.status === 403) throw new Error('No tienes permisos para esta acción');
      if (response.status === 404) throw new Error('Asignación no encontrada');
      throw new Error(`Error al remover asignación: ${response.status}`);
    }

    return { success: true };
  },

  // Obtener cursos de un docente específico
  async getTeacherCourses(teacherId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ page, limit });
    const response = await fetch(`${API_BASE}/api/admin/teachers/${teacherId}/courses?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Obtener todos los docentes con asignaciones
  async fetchTeachers({ page = 1, limit = 20, search = '', department = '', includeAssignments = true }) {
    const params = new URLSearchParams({
      page,
      limit,
      ...(search && { search }),
      ...(department && { department }),
      ...(includeAssignments && { include_assignments: 'true' })
    });
    const response = await fetch(`${API_BASE}/api/admin/teachers?${params.toString()}`, {
      headers: getHeaders()
    });

    return await handleResponse(response);
  },

  // === NUEVAS FUNCIONES PARA GESTIÓN DE ESTUDIANTES ===

  // Inscribir estudiante a curso
  async enrollStudentToCourse(courseId, studentData) {
    const response = await fetch(`${API_BASE}/api/courses/${courseId}/enroll-student`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(studentData)
    });
    return await handleResponse(response);
  },

  // Actualizar inscripción de estudiante
  async updateStudentEnrollment(enrollmentId, enrollmentData) {
    const response = await fetch(`${API_BASE}/api/admin/student-enrollments/${enrollmentId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(enrollmentData)
    });
    return await handleResponse(response);
  },

  // Remover estudiante de curso
  async removeStudentFromCourse(enrollmentId) {
    const response = await fetch(`${API_BASE}/api/admin/student-enrollments/${enrollmentId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error('Token expirado o inválido');
      if (response.status === 403) throw new Error('No tienes permisos para esta acción');
      if (response.status === 404) throw new Error('Inscripción no encontrada');
      throw new Error(`Error al remover inscripción: ${response.status}`);
    }

    return { success: true };
  },

  // Obtener cursos de un estudiante específico
  async getStudentCourses(studentId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ page, limit });
    const response = await fetch(`${API_BASE}/api/admin/students/${studentId}/courses?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === NUEVAS FUNCIONES PARA GESTIÓN DE HORARIOS DE EXAMEN ===

  // Obtener horarios de examen con paginación
  async fetchExamSchedules(params = {}) {
    try {
      const qp = new URLSearchParams();

      // paginación
      qp.set('page', String(params.page ?? 1));
      qp.set('limit', String(params.limit ?? 10));

      // helper para evitar vacíos
      const appendIf = (k, v) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          qp.append(k, String(v).trim());
        }
      };

      // filtros existentes
      appendIf('search', params.search);
      appendIf('status', params.status);

      // evita mandar 'fecha' exacta si hay rango
      if (!params.fecha_desde && !params.fecha_hasta) {
        appendIf('fecha', params.fecha);
      }

      // NUEVOS filtros
      // (desde tu ScheduleManager ya pasas curso_id o codigo_curso)
      appendIf('curso_id', params.curso_id);
      appendIf('codigo_curso', params.codigo_curso);
      appendIf('fecha_desde', params.fecha_desde); // YYYY-MM-DD
      appendIf('fecha_hasta', params.fecha_hasta); // YYYY-MM-DD

      const url = `${API_BASE}/api/admin/exam-schedules?${qp.toString()}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: getHeaders(),
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error en fetchExamSchedules:', error);
      throw error;
    }
  },

  async setStudentExamEnabled(examId, studentId, habilitado) {
    const res = await fetch(
      `${API_BASE}/api/admin/exam-schedules/${examId}/students/${studentId}/habilitar`,
      {
        method: 'PATCH',
        headers: { ...getHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ habilitado })
      }
    );

    return handleResponse(res); // que lance si !ok
  },

  async getTaskSubmission(courseId, tareaId) {
    const res = await fetch(
      `${API_BASE}/api/users/courses/${courseId}/tareas/${tareaId}/submission`,
      { method: 'GET', headers: getHeaders() }
    );
    return handleResponse(res); // lanza si !ok
  },

  // Obtener estadísticas de horarios de examen
  async fetchExamStats() {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/stats`, {
        method: 'GET',
        headers: getHeaders()
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en fetchExamStats:', error)
      throw error
    }
  },

  // Crear nuevo horario de examen
  async createExamSchedule(scheduleData) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(scheduleData)
      })


      return await handleResponse(response);
    } catch (error) {
      console.error('Error en createExamSchedule:', error)
      throw error
    }
  },

  // Actualizar horario de examen
  async updateExamSchedule(scheduleId, updateData) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(updateData)
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en updateExamSchedule:', error)
      throw error
    }
  },

  // Eliminar horario de examen
  async deleteExamSchedule(scheduleId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}`, {
        method: 'DELETE',
        headers: getHeaders()
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en deleteExamSchedule:', error)
      throw error
    }
  },

  // Usa la ruta que SÍ existe: /api/courses/student
  async getMyEligibleCourses() {
    const res = await fetch(`${API_BASE}/api/courses/student?page=1&limit=200`, {
      headers: getHeaders()
    });
    const data = await handleResponse(res);

    // El payload de /api/courses/student suele venir como { items: [...] } o similar.
    const raw = Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data)
        ? data
        : (data?.courses || []);

    // Normaliza a { id, codigo_curso, nombre, completado }
    // "completado" lo inferimos por estado === 'aprobado' si viene.
    const normalized = (raw || []).map(c => ({
      id: c.id ?? c.curso_id ?? c.courseId,
      codigo_curso: c.codigo_curso ?? c.codigo ?? c.code ?? '',
      nombre: c.nombre ?? c.curso_nombre ?? c.title ?? '',
      completado: (typeof c.estado === 'string' && c.estado.toLowerCase() === 'aprobado')
        || c.completado === true
    }));

    return normalized;
  },

  async fetchCourseExamSchedules(cursoId, opts = {}) {
    const params = new URLSearchParams();
    params.set("curso_id", cursoId);
    if (opts.status) params.set("status", opts.status);
    if (opts.upcoming) params.set("upcoming", "1");
    const res = await fetch(`${API_BASE}/api/users/exam-schedules?${params.toString()}`, { headers: getHeaders() });
    if (res.status === 404) return { items: [] }; // permitir probar aunque el endpoint no exista aún
    return handleResponse(res); // tu helper habitual
  },

  async fetchMyExamBookings(params = {}) {
    const qp = new URLSearchParams();

    if (params.curso_id != null) qp.set("curso_id", String(params.curso_id));
    if (params.upcoming != null) qp.set("upcoming", params.upcoming ? "1" : "0");
    if (params.status) qp.set("status", String(params.status));
    if (params.page) qp.set("page", String(params.page));
    if (params.limit) qp.set("limit", String(params.limit));
    if (params.user_id != null) qp.set("user_id", String(params.user_id)); // 👈 aquí

    const basePath = `${API_BASE}/api/users/student/exam-bookings`; // asegúrate que coincide con tu backend
    const url = qp.toString() ? `${basePath}?${qp.toString()}` : basePath;

    const res = await fetch(url, { headers: getHeaders() });
    if (res.status === 404) return { items: [] };
    return handleResponse(res);
  },

  async selfScheduleExam(horarioId, userId, acceptTerms = false) {
    const payload = { horario_examen_id: Number(horarioId) };
    if (userId != null) payload.user_id = Number(userId);
    if (acceptTerms === true) payload.acceptTerms = true; // ⬅️

    const res = await fetch(`${API_BASE}/api/users/student/exam-bookings`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse(res); // { booking, schedule }
  },

  async getExamTermsCurrent() {
    const res = await fetch(`${API_BASE}/api/exams/terms/current`, {
      method: "GET",
      headers: getHeaders(),
    });
    return handleResponse(res);
  },


  async cancelMyExamBooking(bookingId) {
    const res = await fetch(`${API_BASE}/api/student/exam-bookings/${bookingId}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  // === FUNCIONES PARA GESTIÓN DE ESTUDIANTES EN EXÁMENES ===

  // Obtener estudiantes agendados para un horario específico
  async fetchExamStudents(scheduleId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}/students`, {
        method: 'GET',
        headers: getHeaders()
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en fetchExamStudents:', error)
      throw error
    }
  },

  // Obtener estudiantes disponibles para agendar en un horario
  async fetchAvailableStudents(scheduleId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}/available-students`, {
        method: 'GET',
        headers: getHeaders()
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en fetchAvailableStudents:', error)
      throw error
    }
  },

  // Agregar estudiante a un horario de examen
  async addStudentToExam(scheduleId, studentId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}/students`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ estudiante_id: studentId })
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en addStudentToExam:', error)
      throw error
    }
  },

  // Remover estudiante de un horario de examen
  async removeStudentFromExam(scheduleId, studentId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}/students/${studentId}`, {
        method: 'DELETE',
        headers: getHeaders()
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en removeStudentFromExam:', error)
      throw error
    }
  },

  // Actualizar estado de agendamiento de un estudiante
  async updateStudentExamStatus(scheduleId, studentId, newStatus) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/exam-schedules/${scheduleId}/students/${studentId}/status`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ estado: newStatus })
      })

      return await handleResponse(response);
    } catch (error) {
      console.error('Error en updateStudentExamStatus:', error)
      throw error
    }
  },

  async resolveStudentCourseByCode(codigoCurso) {
    // Busca entre los cursos del estudiante y hace match exacto por código (case-insensitive)
    const res = await fetch(`${API_BASE}/api/courses/student?page=1&limit=200`, { headers: getHeaders() });
    const data = await handleResponse(res);
    const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : (data?.courses || []));
    if (!items || !items.length) return null;
    const found = items.find(c => String(c.codigo_curso || c.codigo || c.code || "").toLowerCase() === String(codigoCurso).toLowerCase());
    if (!found) return null;
    return {
      id: found.id ?? found.curso_id ?? found.courseId,
      codigo_curso: found.codigo_curso ?? found.codigo ?? found.code ?? String(codigoCurso).toUpperCase(),
      nombre: found.nombre ?? found.curso_nombre ?? found.title ?? "Curso",
      // Considera completado si estado === 'aprobado' o flag completado=true
      completado: (typeof found.estado === 'string' && found.estado.toLowerCase() === 'aprobado') || found.completado === true
    };
  },

  // === NUEVAS FUNCIONES PARA GESTIÓN DE TIPOS DE CONTENIDO ===

  // Obtener tipos de contenido permitidos actualmente
  async getAllowedContentTypes() {
    const response = await fetch(`${API_BASE}/api/admin/content-types/allowed`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Actualizar tipos de contenido permitidos
  async updateAllowedContentTypes(tipos_permitidos) {
    const response = await fetch(`${API_BASE}/api/admin/content-types/allowed`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ tipos_permitidos })
    });
    return await handleResponse(response);
  },

  // Obtener todos los tipos de estructura disponibles
  async getAllStructureTypes() {
    const response = await fetch(`${API_BASE}/api/admin/content-types/all`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Validar configuración actual de tipos de contenido
  async validateContentTypesConfiguration() {
    const response = await fetch(`${API_BASE}/api/admin/content-types/validate`, {
      method: 'GET',
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // === FUNCIONES ADICIONALES SI NECESITAS MÁS CONTEXTO ===

  // Obtener configuración específica del sistema
  async getSystemConfigurations() {
    const response = await fetch(`${API_BASE}/api/admin/configuracion`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Actualizar una configuración individual por clave
  async updateSystemConfiguration(clave, valor) {
    const response = await fetch(`${API_BASE}/api/admin/configuracion/${clave}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ valor })
    });
    return await handleResponse(response);
  },

  // Modificar getCourseStructureStudent para incluir progreso
  async getCourseStructureStudent(courseId) {
    try {
      // Llamada sin params: el backend siempre devolverá el progreso
      const response = await fetch(
        `${API_BASE}/api/courses/${courseId}/structure`,
        {
          method: 'GET',
          headers: getHeaders()
        }
      );
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo estructura del curso:', error);
      throw error;
    }
  },
  // Obtener progreso completo del estudiante en un curso
  async getStudentProgress(courseId, studentId = null) {
    try {
      const url = studentId
        ? `${API_BASE}/api/courses/${courseId}/progress/student/${studentId}`
        : `${API_BASE}/api/courses/${courseId}/progress`;

      const response = await fetch(url, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo progreso del estudiante:', error);
      throw error;
    }
  },

  // Actualizar progreso de un elemento específico
  async updateElementProgress(estructuraId, progressData) {
    try {
      const response = await fetch(`${API_BASE}/api/progress/element/${estructuraId}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(progressData)
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error actualizando progreso del elemento:', error);
      throw error;
    }
  },

  // Marcar elemento como completado
  async completeElement(estructuraId, completionData = {}) {
    try {
      const response = await fetch(`${API_BASE}/api/progress/element/${estructuraId}/complete`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          puntuacion: completionData.puntuacion || 100,
          tiempo_empleado_segundos: completionData.tiempo_empleado || 0,
          datos_adicionales: completionData.datos_adicionales || {}
        })
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error completando elemento:', error);
      throw error;
    }
  },

  // Desbloquear elemento manualmente (para admin/docente)
  async unlockElement(estudianteId, estructuraId) {
    try {
      const response = await fetch(`${API_BASE}/api/progress/unlock`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          estudiante_id: estudianteId,
          estructura_id: estructuraId
        })
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error desbloqueando elemento:', error);
      throw error;
    }
  },

  // Obtener elementos desbloqueados para un estudiante
  async getUnlockedElements(courseId, studentId = null) {
    try {
      const url = studentId
        ? `${API_BASE}/api/courses/${courseId}/unlocked/student/${studentId}`
        : `${API_BASE}/api/courses/${courseId}/unlocked`;

      const response = await fetch(url, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo elementos desbloqueados:', error);
      throw error;
    }
  },

  // Reiniciar progreso de un estudiante en un curso (admin)
  async resetStudentProgress(courseId, studentId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/courses/${courseId}/students/${studentId}/reset-progress`, {
        method: 'POST',
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error reiniciando progreso:', error);
      throw error;
    }
  },

  // Obtener estadísticas de progreso de un curso
  async getCourseProgressStats(courseId) {
    try {
      const response = await fetch(`${API_BASE}/api/admin/courses/${courseId}/progress-stats`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo estadísticas de progreso:', error);
      throw error;
    }
  },

  // === FUNCIONES PARA ACTIVIDADES Y TAREAS ===

  // Responder pregunta de actividad
  async submitActivityAnswer(actividadId, answerData) {
    try {
      const response = await fetch(`${API_BASE}/api/activities/${actividadId}/answer`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(answerData)
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error enviando respuesta de actividad:', error);
      throw error;
    }
  },

  // Obtener preguntas de una actividad
  async getActivityQuestions(actividadId) {
    try {
      const response = await fetch(`${API_BASE}/api/activities/${actividadId}/questions`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo preguntas de actividad:', error);
      throw error;
    }
  },

  // Completar juego de actividad
  async completeActivityGame(actividadId, gameData) {
    try {
      const response = await fetch(`${API_BASE}/api/activities/${actividadId}/game/complete`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(gameData)
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error completando juego de actividad:', error);
      throw error;
    }
  },

  // Obtener configuración de juego de actividad
  async getActivityGameConfig(actividadId) {
    try {
      const response = await fetch(`${API_BASE}/api/activities/${actividadId}/game`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo configuración de juego:', error);
      throw error;
    }
  },

  // === FUNCIONES PARA TESTS DE NIVEL ===

  // Obtener test habilitados para el estudiante
  async getEnabledTests(courseId) {
    try {
      const response = await fetch(`${API_BASE}/api/courses/${courseId}/tests/enabled`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo tests habilitados:', error);
      throw error;
    }
  },

  // Iniciar presentación de test
  async startTestPresentation(testId) {
    try {
      const response = await fetch(`${API_BASE}/api/tests/${testId}/start`, {
        method: 'POST',
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error iniciando test:', error);
      throw error;
    }
  },

  // Enviar respuestas de test
  async submitTestAnswers(presentacionId, answers) {
    try {
      const response = await fetch(`${API_BASE}/api/test-presentations/${presentacionId}/submit`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ respuestas: answers })
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error enviando respuestas de test:', error);
      throw error;
    }
  },

  // Obtener resultados de presentación de test
  async getTestResults(presentacionId) {
    try {
      const response = await fetch(`${API_BASE}/api/test-presentations/${presentacionId}/results`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo resultados de test:', error);
      throw error;
    }
  },



  // === FUNCIONES PARA GAMIFICACIÓN ===

  // Obtener UTMCoins del estudiante
  async getStudentUTMCoins() {
    try {
      const response = await fetch(`${API_BASE}/api/gamification/utmcoins`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo UTMCoins:', error);
      throw error;
    }
  },

  // Obtener historial de transacciones UTMCoins
  async getUTMCoinsHistory(page = 1, limit = 10) {
    try {
      const params = new URLSearchParams({ page, limit });
      const response = await fetch(`${API_BASE}/api/gamification/utmcoins/history?${params}`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo historial de UTMCoins:', error);
      throw error;
    }
  },

  // Obtener racha actual del estudiante
  async getStudentStreak() {
    try {
      const response = await fetch(`${API_BASE}/api/gamification/streak`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo racha del estudiante:', error);
      throw error;
    }
  },

  // Registrar conexión diaria (para mantener racha)
  async registerDailyConnection() {
    try {
      // const response = await fetch(`${API_BASE}/api/gamification/daily-connection`, {
      //   method: 'POST',
      //   headers: getHeaders()
      // });
      // return await handleResponse(response);
      return 1;
    } catch (error) {
      console.error('Error registrando conexión diaria:', error);
      throw error;
    }
  },

  // === FUNCIONES PARA ADMINISTRACIÓN DE PROGRESO ===

  // Obtener reporte de progreso general (admin/docente)
  async getProgressReport(courseId, filters = {}) {
    try {
      const params = new URLSearchParams({
        ...(filters.studentId && { studentId: filters.studentId }),
        ...(filters.structureType && { structureType: filters.structureType }),
        ...(filters.dateFrom && { dateFrom: filters.dateFrom }),
        ...(filters.dateTo && { dateTo: filters.dateTo }),
        page: filters.page || 1,
        limit: filters.limit || 20
      });

      const response = await fetch(`${API_BASE}/api/admin/courses/${courseId}/progress-report?${params}`, {
        headers: getHeaders()
      });
      return await handleResponse(response);
    } catch (error) {
      console.error('Error obteniendo reporte de progreso:', error);
      throw error;
    }
  },

  // Exportar datos de progreso
  async exportProgressData(courseId, format = 'xlsx') {
    try {
      const response = await fetch(`${API_BASE}/api/admin/courses/${courseId}/progress-export?format=${format}`, {
        headers: getHeaders()
      });

      if (!response.ok) {
        throw new Error(`Error exportando datos: ${response.status}`);
      }

      return response.blob();
    } catch (error) {
      console.error('Error exportando datos de progreso:', error);
      throw error;
    }
  },

  // === EXÁMENES ===
  async fetchExams({ page = 1, limit = 20, search = '', curso_id = '', activo = '' } = {}) {
    const params = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(curso_id && { curso_id }),
      ...(activo !== '' && { activo })
    });
    const response = await fetch(`${API_BASE}/api/exams?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  async createExam(examData) {
    const response = await fetch(`${API_BASE}/api/exams`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(examData)
    });
    return await handleResponse(response);
  },

  async updateExam(id, examData) {
    const response = await fetch(`${API_BASE}/api/exams/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(examData)
    });
    return await handleResponse(response);
  },

  async deleteExam(id) {
    const response = await fetch(`${API_BASE}/api/exams/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) throw new Error('Token expirado o inválido');
      if (response.status === 403) throw new Error('No tienes permisos para esta acción');
      if (response.status === 404) throw new Error('Examen no encontrado');
      throw new Error(`Error al eliminar examen: ${response.status}`);
    }
    return { success: true };
  },

  // === PREGUNTAS DEL EXAMEN ===
  async fetchExamQuestions(examId) {
    const response = await fetch(`${API_BASE}/api/exams/${examId}/questions`, {
      headers: getHeaders()
    });
    return await handleResponse(response); // devuelve []
  },

  async addCustomExamQuestion(examId, payload) {
    // payload: { pregunta, tipo_pregunta, opciones, respuesta_correcta, explicacion, nivel_dificultad, puntos, orden? }
    const response = await fetch(`${API_BASE}/api/exams/${examId}/questions`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    return await handleResponse(response);
  },

  async cloneExamQuestion(examId, payload) {
    // payload: { fuente: 'estructura_preguntas'|'juego_item', fuente_id, puntos?, orden? }
    const response = await fetch(`${API_BASE}/api/exams/${examId}/questions/clone`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    return await handleResponse(response);
  },
  // ⬅️ NUEVO: actualizar pregunta del examen
  async updateExamQuestion(examId, questionId, payload) {
    const r = await fetch(`${API_BASE}/api/exams/${examId}/questions/${questionId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    return handleResponse(r);
  },

  async deleteExamQuestion(examId, questionId) {
    const response = await fetch(`${API_BASE}/api/exams/${examId}/questions/${questionId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!response.ok) {
      if (response.status === 404) throw new Error('Pregunta no encontrada');
      throw new Error(`Error al eliminar pregunta: ${response.status}`);
    }
    return { success: true };
  },
  // === BÚSQUEDA DE PREGUNTAS FUENTE PARA CLONAR ===
  async browseStructureQuestions(params = {}) {
    const qs = new URLSearchParams(
      Object.entries(params).reduce((acc, [k, v]) => {
        if (v !== undefined && v !== null && v !== '') acc[k] = v;
        return acc;
      }, {})
    );
    const res = await fetch(`${API_BASE}/api/exams/sources/estructura_preguntas?` + qs.toString(), {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  // Meta para selects de Nivel/Módulo
  async browseStructureMeta() {
    const res = await fetch(`${API_BASE}/api/exams/sources/estructura_meta`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async browseGameItemQuestions({ page = 1, limit = 10, search = '', tipo = '', nivel = '', juegoId = '' }) {
    const params = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(tipo && { tipo }),
      ...(nivel && { nivel }),
      ...(juegoId && { juegoId }),
    });
    const response = await fetch(`${API_BASE}/api/exams/sources/juego_items?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  async reportTaskCompletion(data = {}) {
    const { curso_id, tarea_id } = data;
    if (!curso_id) throw new Error("Falta curso_id");
    if (!tarea_id) throw new Error("Falta tarea_id");

    // Normalizador (toma SIEMPRE la respuesta del usuario)
    const toAnswer = (a = {}) => {
      const actividad_id = Number(a.actividad_id ?? a.id ?? a.actividadId);
      const tipo = String(a.tipo_pregunta ?? a.tipo ?? 'respuesta_corta').toLowerCase();

      const pick = (...xs) => xs.find(v => v !== undefined && v !== null);

      let respuesta = null;
      switch (tipo) {
        case 'respuesta_corta': {
          const val = pick(a.respuesta_usuario, a.userAnswer, a.respuesta, a.value, a.text, '');
          respuesta = String(val).trim();
          break;
        }
        case 'verdadero_falso': {
          const val = pick(a.respuesta_usuario, a.userAnswer, a.respuesta, a.valor, a.value, false);
          const bool = typeof val === 'boolean' ? val : String(val).toLowerCase().startsWith('v');
          respuesta = bool ? 'verdadero' : 'falso';
          break;
        }
        case 'opcion_multiple':
        case 'seleccion_simple': {
          const opt = pick(a.opcion_id, a.selectedOptionId, a.respuesta, a.userAnswer, a.valor, a.value);
          respuesta = Number.isFinite(Number(opt)) ? { opcion_id: Number(opt) } : { valor: String(opt ?? '') };
          break;
        }
        case 'seleccion_multiple': {
          const arr = pick(a.selectedOptionIds, a.respuesta, a.userAnswer, a.valores, a.values, []);
          const list = Array.isArray(arr) ? arr : [arr];
          respuesta = list.map(x => Number.isFinite(Number(x)) ? { opcion_id: Number(x) } : { valor: String(x ?? '') });
          break;
        }
        case 'completar': {
          const huecos = pick(a.huecos, a.respuesta, a.userAnswer, []);
          const list = Array.isArray(huecos) ? huecos : [];
          respuesta = {
            huecos: list.map(h => ({
              indice: Number(h.indice ?? h.index ?? h.hueco ?? 0),
              valor: String(h.valor ?? h.value ?? '').trim()
            }))
          };
          break;
        }
        case 'relacionar': {
          const pares = pick(a.pares, a.respuesta, a.userAnswer, []);
          const list = Array.isArray(pares) ? pares : [];
          respuesta = {
            pares: list.map(p => {
              const izq = p.izq ?? p.left ?? p.leftId ?? p.id_izq;
              const der = p.der ?? p.right ?? p.rightId ?? p.id_der;
              const L = Number.isFinite(Number(izq)) ? { id: Number(izq) } : { valor: String(izq ?? '') };
              const R = Number.isFinite(Number(der)) ? { id: Number(der) } : { valor: String(der ?? '') };
              return { izq: L, der: R };
            })
          };
          break;
        }
        case 'ordenar': {
          const orden = pick(a.orden, a.respuesta, a.userAnswer, []);
          const list = Array.isArray(orden) ? orden : [orden];
          respuesta = { orden: list.map(x => Number.isFinite(Number(x)) ? { id: Number(x) } : { valor: String(x ?? '') }) };
          break;
        }
        default: {
          respuesta = pick(a.respuesta_usuario, a.userAnswer, a.respuesta, a.value, a.text, null);
        }
      }

      return { actividad_id, tipo_pregunta: tipo, respuesta };
    };

    // Admite data.answers (UI) o data.respuestas (legacy) y lo pasa a "answers"
    const answers =
      Array.isArray(data.answers) ? data.answers.map(toAnswer).filter(x => !!x.actividad_id) :
        Array.isArray(data.respuestas) ? data.respuestas.map(toAnswer).filter(x => !!x.actividad_id) :
          [];

    if (!answers.length) throw new Error('No hay respuestas válidas para enviar');

    const total = answers.length;
    // IMPORTANTE: Para cumplir el oneOf, NO mandes campos de otro esquema.
    const payload = {
      answers,
      completada: true,
      correctas: total,
      total_actividades: total,
      meta: data.meta ?? undefined
    };

    const res = await fetch(
      `${API_BASE}/api/activities/courses/${Number(curso_id)}/tasks/${Number(tarea_id)}/complete`,
      {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(payload),
      }
    );

    return handleResponse(res);
  }
  ,

  // === EXÁMENES ===

  // Estudiante: listar exámenes visibles (agendado + presentación)
  async fetchStudentExams({ status = 'all', page = 1, limit = 20, strictTime = false, includeFinished = false } = {}) {
    // clamp del límite a [1, 100] para cumplir con el backend
    const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 100));

    const params = new URLSearchParams({
      status,
      page: String(page),
      limit: String(safeLimit),
      strictTime: String(!!strictTime),
      includeFinished: String(!!includeFinished),
    });

    const response = await fetch(`${API_BASE}/api/exams/student/exams?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  async fetchCourseExams(courseId) {
    const response = await fetch(`${API_BASE}/api/exams/course/${courseId}/exams`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },
  // Obtener examen con preguntas (el backend aplica gateo por presentación/tiempo)
  async getExamWithQuestions(examId, { shuffle = false, limit, revealAnswers = false, strictTime = true } = {}) {
    const params = new URLSearchParams({
      shuffle: String(!!shuffle),
      revealAnswers: String(!!revealAnswers),
      strictTime: String(!!strictTime),
    });
    if (Number(limit)) params.set('limit', String(Number(limit)));

    const response = await fetch(`${API_BASE}/api/exams/${examId}/with-questions?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  // Estudiante: iniciar examen con código (valida agendamiento, horario, código)
  async startExam(examId, { horario_examen_id, horario_id, codigo, strictTime = true, qa } = {}) {
    const payload = {
      // usa el que venga; convierte a número
      horario_id: Number(horario_id ?? horario_examen_id),
      codigo: String(codigo || "").trim(),
      strictTime: !!strictTime,
    };
    const qs = qa ? '?qa=1' : '';
    const response = await fetch(`${API_BASE}/api/exams/${Number(examId)}/start${qs}`, {
      method: 'POST',
      headers: getHeaders(), // asegúrate de incluir 'Content-Type': 'application/json'
      body: JSON.stringify(payload),
    });
    return await handleResponse(response);
  },

  // ===== Opcionales para staff (docente/admin) =====

  // Staff: crear presentaciones para todos los agendados de un horario
  async scheduleExamPresentations(examId, { horario_examen_id }) {
    const response = await fetch(`${API_BASE}/api/exams/${examId}/presentations/schedule`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ horario_examen_id }),
    });
    return await handleResponse(response);
  },

  // Staff: exámenes de un curso con preguntas
  async getCourseExamsWithQuestions(cursoId, { limitPerExam, revealAnswers = false } = {}) {
    const params = new URLSearchParams({
      revealAnswers: String(!!revealAnswers),
    });
    if (Number(limitPerExam)) params.set('limitPerExam', String(Number(limitPerExam)));

    const response = await fetch(`${API_BASE}/api/exams/by-course/${cursoId}/with-questions?${params.toString()}`, {
      headers: getHeaders()
    });
    return await handleResponse(response);
  },

  async getModuleResources(estructuraId, { search = "", type = "" } = {}) {
    const qp = new URLSearchParams();
    if (search) qp.set("search", search);
    if (type) qp.set("type", type);
    const res = await fetch(`${API_BASE}/api/users/structure/${estructuraId}/resources?${qp.toString()}`, {
      method: "GET",
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  async resumeRunningAttempt(examId, horario_id) {
    const hid = Number(horario_id.horario_id);
    const url = `${API_BASE}/api/exams/${Number(examId)}/running?horario_id=${hid}`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });

    // 👉 Si no hay intento corriendo, el backend responde 404 { code: "NO_RUNNING" }.
    //    Aquí devolvemos null en vez de lanzar error para que el UI siga normal.
    if (res.status === 404) return null;

    return handleResponse(res); // { presentacion_id, remaining_seconds, progress, ... }
  },

  async saveExamProgress(presentacionId, { answers, lockedIds, currentIndex }) {
    const res = await fetch(`${API_BASE}/api/exams/presentations/${Number(presentacionId)}/save-progress`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ answers, lockedIds, currentIndex })
    });
    return handleResponse(res); // { ok, remaining_seconds, savedAt }
  },


  async finishExam(presentacionId, payload) {
    const res = await fetch(`${API_BASE}/api/exams/presentations/${presentacionId}/finish`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    return handleResponse(res); // { ok, remaining_seconds, savedAt }
  },

  async getLevelTestStatus(nivelId) {
    const response = await fetch(`${API_BASE}/api/courses/levels/${nivelId}/test-status`, {
      headers: getHeaders()
    })
    return await handleResponse(response)
  },

  async getPresentationQuestions(presentacionId) {
    const response = await fetch(`${API_BASE}/api/exams/tests/presentations/${presentacionId}/questions`, {
      headers: getHeaders()
    });
    return await handleResponse(response); // -> { presentacion, preguntas }
  },

  // Finalizar una presentación con respuestas
  async finishPresentation(presentacionId, respuestasPayloadArray) {
    // respuestasPayloadArray: [{preguntaId: string, respuesta: string | string[] | null}, ...]
    const body = { respuestas: respuestasPayloadArray };
    const response = await fetch(`${API_BASE}/api/exams/tests/presentations/${presentacionId}/finish`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    return await handleResponse(response); // -> { puntaje, aprobado }
  },

  // (opcional, si usas el gate de estado) iniciar test (crea presentacion)
  async startLevelTest(testId) {
    const res = await fetch(`${API_BASE}/api/courses/tests/${testId}/start`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({}) // <--- IMPORTANTE
    });
    return handleResponse(res);
  },

  async adminListLevelsWithTests(cursoId) {
    const res = await fetch(`${API_BASE}/api/admin/courses/${cursoId}/levels-with-tests`, {
      headers: getHeaders(),
    })
    if (!res.ok) throw new Error('No se pudo listar niveles')
    return res.json()
  },
  async adminCreateLevelTest(payload) {
    const res = await fetch(`${API_BASE}/api/admin/tests`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload || {}) // siempre algo
    })
    if (res.status === 409) {
      const j = await res.json().catch(() => ({}))
      throw new Error(j?.error || 'El nivel ya tiene un test')
    }
    if (!res.ok) throw new Error('No se pudo crear el test')
    return res.json()
  },

  async fetchLevelTestQuestions(testId) {
    const r = await fetch(`${API_BASE}/api/admin/tests/${testId}/questions`, { headers: getHeaders(), });
    if (!r.ok) throw new Error("No se pudieron cargar las preguntas");
    return r.json();
  }


  , async addCustomLevelTestQuestion(testId, question) {
    const resp = await fetch(`${API_BASE}/api/admin/tests/${testId}/questions`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(question) // ⚠️ evita body vacío
    });
    return await handleResponse(resp);
  }

  , async updateLevelTestQuestion(testId, questionId, question) {
    const resp = await fetch(`${API_BASE}/api/admin/tests/${testId}/questions/${questionId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(question) // ⚠️ evita body vacío
    });
    return await handleResponse(resp);
  }

  , async deleteLevelTestQuestion(testId, questionId) {
    const resp = await fetch(`${API_BASE}/api/admin/tests/${testId}/questions/${questionId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return await handleResponse(resp);
  },

  async cloneLevelTestQuestion(testId, { fuente, fuente_id }) {
    const resp = await fetch(`${API_BASE}/api/admin/tests/${testId}/questions/clone`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ fuente, fuente_id }) // ⚠️ evita body vacío
    });
    return await handleResponse(resp);
  },

  async adminUpdateLevelTest(id, payload) {
    const url = `${API_BASE}/api/admin/level-tests/${id}`;
    const resp = await fetch(url, {
      method: "PUT",
      headers: getHeaders(), // Debe incluir Content-Type: application/json
      body: JSON.stringify(payload),
    });
    return await handleResponse(resp);
  },

  async adminGetLevelTest(id) {
    const url = `${API_BASE}/api/admin/level-tests/${id}`;
    const resp = await fetch(url, {
      method: "GET",
      headers: getHeaders(), // debe incluir Content-Type: application/json y auth
    });
    return await handleResponse(resp); // ya lo usas en otros métodos
  }

};