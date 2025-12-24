// src/services/funcionService.js
import authService from './authService';
import { makeKey, getCached, setCached, isFresh, touch, singleFlight } from './cacheService';

// -------------------------
// Helpers
// -------------------------

// Manejo de respuestas (JSON / texto y 204)
const handleResponse = async (response) => {
  const status = response.status;

  if (!response.ok) {
    // Intenta extraer mensaje de error del body
    const raw = await response.text().catch(() => '');
    let data;
    try { data = raw ? JSON.parse(raw) : undefined; } catch (_) { /* no-op */ }

    const msg = data?.message || data?.error || data?.details || raw || '';
    if (status === 401) throw new Error(msg || 'Token expirado o inválido');
    if (status === 403) throw new Error(msg || 'No tienes permisos para esta acción');
    if (status === 404) throw new Error(msg || 'Recurso no encontrado');
    throw new Error(`Error en la petición. ${status}${msg ? ` - ${msg}` : ''}`);
  }

  if (status === 204) return null;

  const ct = response.headers.get('content-type') || '';
  if (ct.includes('application/json')) return response.json();
  return response.text();
};

// Wrapper local que usa el de auth y parsea con handleResponse
const authenticatedRequest = async (path, options = {}) => {
  const res = await authService.authenticatedRequest(path, options);
  return handleResponse(res);
};

export const funcionService = {
  // === FUNCIONES EXISTENTES ===

  // Admin: Obtener todos los cursos
  async fetchCourses({ page = 1, limit = 20, showAll = true }) {
    const params = new URLSearchParams({
      page,
      limit,
      showAll // ✅ enviar al backend
    });
    return authenticatedRequest(`/api/courses?${params.toString()}`);
  },

  // Estudiante: Obtener cursos inscritos
  async fetchStudentCourses({ page = 1, limit = 20, search = '' } = {}, { ttlMs = 120_000 } = {}) {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (search) params.set('search', String(search));

    const url = `/api/courses/student?${params.toString()}`;
    // Si tienes user en memoria, úsalo; si no, 'me' para particionar cache por usuario actual
    const userId = (authService.getCurrentUser && authService.getCurrentUser()?.id) ?? 'me';

    const cacheKey = makeKey({ url, userId });
    const cached = getCached(cacheKey);

    if (isFresh(cached)) return cached.data;

    return singleFlight(cacheKey, async () => {
      const extraHeaders = {};
      if (cached?.etag) extraHeaders['If-None-Match'] = cached.etag;

      const res = await authService.authenticatedRequest(url, { headers: extraHeaders });

      if (res.status === 304 && cached?.data) {
        // Nada cambió: renovar timestamp y servir desde cache
        touch(cacheKey);
        return cached.data;
      }

      if (res.status === 404) {
        const data = { items: [] };
        setCached(cacheKey, { data, etag: res.headers.get('ETag'), ttlMs });
        return data;
      }

      const data = await handleResponse(res);
      setCached(cacheKey, { data, etag: res.headers.get('ETag'), ttlMs });
      return data;
    });
  },

  // Docente: Obtener cursos asignados
  async fetchTeacherCourses({ page = 1, limit = 20, search = '' }) {
    const params = new URLSearchParams({ page, limit, search });
    return authenticatedRequest(`/api/courses/teacher?${params.toString()}`);
  },

  // Obtener curso específico
  async getCourse(id) {
    return authenticatedRequest(`/api/courses/${id}`);
  },

  // Crear curso
  async createCourse(courseData) {
    return authenticatedRequest(`/api/courses`, {
      method: 'POST',
      body: JSON.stringify(courseData),
    });
  },

  // Actualizar curso
  async updateCourse(id, courseData) {
    return authenticatedRequest(`/api/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(courseData),
    });
  },

  // Eliminar curso
  async deleteCourse(id) {
    await authService.authenticatedRequest(`/api/courses/${id}`, { method: 'DELETE' });
    return { success: true };
  },

  // Obtener estudiantes de un curso
  async getCourseStudents(courseId, { page = 1, limit = 20 }) {
    const params = new URLSearchParams({ page, limit });
    return authenticatedRequest(`/api/courses/${courseId}/students?${params.toString()}`);
  },

  // Asignar docente a curso
  async assignTeacherToCourse(courseId, teacherData) {
    return authenticatedRequest(`/api/courses/${courseId}/assign-teacher`, {
      method: 'POST',
      body: JSON.stringify(teacherData),
    });
  },

  // Obtener niveles de un curso
  async getCourseLevels(courseId) {
    return authenticatedRequest(`/api/courses/${courseId}/levels`);
  },

  // === FUNCIONES PARA ADMIN DASHBOARD ===

  async fetchDashboardStats() {
    return authenticatedRequest(`/api/admin/dashboard/stats`);
  },

  async fetchUsers({ page = 1, limit = 20, search = '', role = '', status = '' }) {
    const params = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(role && { role }),
      ...(status && { status }),
    });
    return authenticatedRequest(`/api/admin/users?${params.toString()}`);
  },

  async fetchUserStats() {
    return authenticatedRequest(`/api/admin/users/stats`);
  },

  async fetchStudents({ page = 1, limit = 20, search = '', course = '', includeEnrollments = true }) {
    const params = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(course && { course }),
      ...(includeEnrollments && { include_enrollments: 'true' }),
    });
    return authenticatedRequest(`/api/admin/students?${params.toString()}`);
  },

  async fetchCourseStats() {
    return authenticatedRequest(`/api/admin/courses/stats`);
  },

  async fetchRecentActivity({ page = 1, limit = 10, type = '' }) {
    const params = new URLSearchParams({ page, limit, ...(type && { type }) });
    return authenticatedRequest(`/api/admin/activity?${params.toString()}`);
  },

  async fetchRecentRegistrations({ days = 7, limit = 50 }) {
    const params = new URLSearchParams({ days, limit });
    return authenticatedRequest(`/api/admin/registrations/recent?${params.toString()}`);
  },

  // === GESTIÓN DE USUARIOS ===

  async createUser(userData) {
    return authenticatedRequest(`/api/admin/users`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  async updateUser(id, userData) {
    return authenticatedRequest(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  },

  async deleteUser(id) {
    return authenticatedRequest(`/api/admin/users/${id}`, { method: 'DELETE' });
  },

  async changeUserRole(userId, roleData) {
    return authenticatedRequest(`/api/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify(roleData),
    });
  },

  async toggleUserStatus(userId, status) {
    return authenticatedRequest(`/api/admin/users/${userId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ active: status }),
    });
  },

  async getUser(id) {
    return authenticatedRequest(`/api/admin/users/${id}`);
  },

  // === REPORTES Y ANÁLISIS ===

  async fetchSystemReports({ page = 1, limit = 20, type = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page, limit,
      ...(type && { type }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo }),
    });
    return authenticatedRequest(`/api/admin/reports?${params.toString()}`);
  },

  async generateReport(reportType, params = {}) {
    return authenticatedRequest(`/api/reports/generate`, {
      method: 'POST',
      body: JSON.stringify({ type: reportType, parameters: params }),
    });
  },

  async downloadReport(reportId) {
    const res = await authService.authenticatedRequest(`/api/admin/reports/${reportId}/download`, { method: 'GET' });
    if (!res.ok) throw new Error(`Error descargando reporte: ${res.status}`);
    return res.blob();
  },

  // === BACKUP Y MANTENIMIENTO ===

  async createBackup() {
    return authenticatedRequest(`/api/admin/backup`, { method: 'POST' });
  },

  async getBackups() {
    return authenticatedRequest(`/api/admin/backup`);
  },

  async restoreBackup(backupId) {
    return authenticatedRequest(`/api/admin/backup/${backupId}/restore`, { method: 'POST' });
  },

  // === LOGS Y AUDITORÍA ===

  async getSystemLogs({ page = 1, limit = 50, level = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page, limit,
      ...(level && { level }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo }),
    });
    return authenticatedRequest(`/api/admin/logs?${params.toString()}`);
  },

  async getAuditLogs({ page = 1, limit = 50, action = '', userId = '', dateFrom = '', dateTo = '' }) {
    const params = new URLSearchParams({
      page, limit,
      ...(action && { action }),
      ...(userId && { userId }),
      ...(dateFrom && { dateFrom }),
      ...(dateTo && { dateTo }),
    });
    return authenticatedRequest(`/api/admin/audit?${params.toString()}`);
  },

  // === NOTIFICACIONES ===

  async sendNotification(notificationData) {
    return authenticatedRequest(`/api/admin/notifications`, {
      method: 'POST',
      body: JSON.stringify(notificationData),
    });
  },

  async getSentNotifications({ page = 1, limit = 20 }) {
    const params = new URLSearchParams({ page, limit });
    return authenticatedRequest(`/api/admin/notifications?${params.toString()}`);
  },

  // === ESTADÍSTICAS AVANZADAS ===

  async getUsageStats({ period = '30d', type = 'all' }) {
    const params = new URLSearchParams({ period, type });
    return authenticatedRequest(`/api/admin/stats/usage?${params.toString()}`);
  },

  async getPerformanceStats({ period = '24h' }) {
    const params = new URLSearchParams({ period });
    return authenticatedRequest(`/api/admin/stats/performance?${params.toString()}`);
  },

  async getRealTimeMetrics() {
    return authenticatedRequest(`/api/admin/metrics/realtime`);
  },

  async addUserRole(userId, role) {
    try {
      return await authenticatedRequest(`/api/admin/users/${userId}/roles`, {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
    } catch (error) {
      console.error('❌ Error adding user role:', error);
      throw error;
    }
  },

  async removeUserRole(userId, role) {
    try {
      return await authenticatedRequest(`/api/admin/users/${userId}/roles/${role}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('❌ Error removing user role:', error);
      throw error;
    }
  },

  async getUserRoles(userId) {
    try {
      return await authenticatedRequest(`/api/admin/users/${userId}/roles`);
    } catch (error) {
      console.error('❌ Error getting user roles:', error);
      throw error;
    }
  },

  // === GESTIÓN DE DOCENTES ===

  async updateTeacherAssignment(assignmentId, assignmentData) {
    return authenticatedRequest(`/api/admin/teacher-assignments/${assignmentId}`, {
      method: 'PUT',
      body: JSON.stringify(assignmentData),
    });
  },

  async removeTeacherFromCourse(assignmentId) {
    await authService.authenticatedRequest(`/api/admin/teacher-assignments/${assignmentId}`, { method: 'DELETE' });
    return { success: true };
  },

  async getTeacherCourses(teacherId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ page, limit });
    return authenticatedRequest(`/api/admin/teachers/${teacherId}/courses?${params.toString()}`);
  },

  async fetchTeachers({ page = 1, limit = 20, search = '', department = '', includeAssignments = true }) {
    const params = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(department && { department }),
      ...(includeAssignments && { include_assignments: 'true' }),
    });
    return authenticatedRequest(`/api/admin/teachers?${params.toString()}`);
  },

  // === GESTIÓN DE ESTUDIANTES ===

  async enrollStudentToCourse(courseId, studentData) {
    return authenticatedRequest(`/api/courses/${courseId}/enroll-student`, {
      method: 'POST',
      body: JSON.stringify(studentData),
    });
  },

  async updateStudentEnrollment(enrollmentId, enrollmentData) {
    return authenticatedRequest(`/api/admin/student-enrollments/${enrollmentId}`, {
      method: 'PUT',
      body: JSON.stringify(enrollmentData),
    });
  },

  async removeStudentFromCourse(enrollmentId) {
    await authService.authenticatedRequest(`/api/admin/student-enrollments/${enrollmentId}`, { method: 'DELETE' });
    return { success: true };
  },

  async getStudentCourses(studentId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ page, limit });
    return authenticatedRequest(`/api/admin/students/${studentId}/courses?${params.toString()}`);
  },

  // === HORARIOS DE EXAMEN ===

  async fetchExamSchedules(params = {}) {
    try {
      const qp = new URLSearchParams();
      qp.set('page', String(params.page ?? 1));
      qp.set('limit', String(params.limit ?? 10));

      const appendIf = (k, v) => {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          qp.append(k, String(v).trim());
        }
      };

      appendIf('search', params.search);
      appendIf('status', params.status);

      if (!params.fecha_desde && !params.fecha_hasta) appendIf('fecha', params.fecha);
      appendIf('curso_id', params.curso_id);
      appendIf('codigo_curso', params.codigo_curso);
      appendIf('fecha_desde', params.fecha_desde);
      appendIf('fecha_hasta', params.fecha_hasta);

      return authenticatedRequest(`/api/admin/exam-schedules?${qp.toString()}`);
    } catch (error) {
      console.error('Error en fetchExamSchedules:', error);
      throw error;
    }
  }
  ,

  async setStudentExamEnabled(examId, studentId, habilitado, userid) {
    return authenticatedRequest(`/api/admin/exam-schedules/${examId}/students/${studentId}/habilitar`, {
      method: 'POST',
      body: JSON.stringify({ habilitado, userid }),
    });
  },

  async getTaskSubmission(courseId, tareaId) {
    return authenticatedRequest(`/api/users/courses/${courseId}/tareas/${tareaId}/submission`);
  },

  async fetchExamStats() {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/stats`);
    } catch (error) {
      console.error('Error en fetchExamStats:', error);
      throw error;
    }
  },

  async createExamSchedule(scheduleData) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules`, {
        method: 'POST',
        body: JSON.stringify(scheduleData),
      });
    } catch (error) {
      console.error('Error en createExamSchedule:', error);
      throw error;
    }
  },

  async updateExamSchedule(scheduleId, updateData) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}`, {
        method: 'PUT',
        body: JSON.stringify(updateData),
      });
    } catch (error) {
      console.error('Error en updateExamSchedule:', error);
      throw error;
    }
  },

  async deleteExamSchedule(scheduleId) {
    try {
      await authService.authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}`, { method: 'DELETE' });
      return { success: true };
    } catch (error) {
      console.error('Error en deleteExamSchedule:', error);
      throw error;
    }
  },


  async fetchCourseExamSchedules(cursoId, opts = {}) {
    const params = new URLSearchParams();
    params.set('curso_id', cursoId);
    if (opts.status) params.set('status', opts.status);
    if (opts.upcoming) params.set('upcoming', '1');

    return authenticatedRequest(
      `/api/users/exam-schedules?${params.toString()}`,
      { method: 'GET' }
    );
  },


  async fetchMyExamBookings(params = {}) {
    const qp = new URLSearchParams();
    if (params.curso_id != null) qp.set('curso_id', String(params.curso_id));
    if (params.upcoming != null) qp.set('upcoming', params.upcoming ? '1' : '0');
    if (params.status) qp.set('status', String(params.status));
    if (params.page) qp.set('page', String(params.page));
    if (params.limit) qp.set('limit', String(params.limit));
    if (params.user_id != null) qp.set('user_id', String(params.user_id));

    const basePath = `/api/users/student/exam-bookings`;
    const url = qp.toString() ? `${basePath}?${qp.toString()}` : basePath;

    return authenticatedRequest(url, { method: 'GET' });
  },

  // Llama a esto después de crear/cancelar agendamientos para no servir datos viejos
  invalidateExamBookingsCache(/* userId */) {
    // no-op (sin caché para bookings de examen)
  },


  async selfScheduleExam(horarioId, userId, acceptTerms = false) {
    const payload = { horario_examen_id: Number(horarioId) };
    if (userId != null) payload.user_id = Number(userId);
    if (acceptTerms === true) payload.acceptTerms = true;

    return authenticatedRequest(`/api/users/student/exam-bookings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getExamTermsCurrent() {
    return authenticatedRequest(`/api/exams/terms/current`, {
      method: 'GET',
    });
  },

  async cancelMyExamBooking(bookingId, userID) {
    return authenticatedRequest(`/api/users/student/exam-bookings/${Number(bookingId)}/${Number(userID)}`, {
      method: 'DELETE',
    });
  },

  // === GESTIÓN DE ESTUDIANTES EN EXÁMENES ===

  async fetchExamStudents(scheduleId) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}/students`);
    } catch (error) {
      console.error('Error en fetchExamStudents:', error);
      throw error;
    }
  },

  async fetchAvailableStudents(scheduleId) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}/available-students`);
    } catch (error) {
      console.error('Error en fetchAvailableStudents:', error);
      throw error;
    }
  },

  async addStudentToExam(scheduleId, studentId) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}/students`, {
        method: 'POST',
        body: JSON.stringify({ estudiante_id: studentId }),
      });
    } catch (error) {
      console.error('Error en addStudentToExam:', error);
      throw error;
    }
  },

  async removeStudentFromExam(scheduleId, studentId) {
    try {
      await authService.authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}/students/${studentId}`, {
        method: 'DELETE',
      });
      return { success: true };
    } catch (error) {
      console.error('Error en removeStudentFromExam:', error);
      throw error;
    }
  },

  async updateStudentExamStatus(scheduleId, studentId, newStatus) {
    try {
      return await authenticatedRequest(`/api/admin/exam-schedules/${scheduleId}/students/${studentId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ estado: newStatus }),
      });
    } catch (error) {
      console.error('Error en updateStudentExamStatus:', error);
      throw error;
    }
  },

  async resolveStudentCourseByCode(codigoCurso) {
    const res = await authService.authenticatedRequest(`/api/courses/student?page=1&limit=200`);
    const data = await handleResponse(res);
    const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : (data?.courses || []));
    if (!items || !items.length) return null;

    const found = items.find(c =>
      String(c.codigo_curso || c.codigo || c.code || '').toLowerCase() === String(codigoCurso).toLowerCase()
    );
    if (!found) return null;
    return {
      id: found.id ?? found.curso_id ?? found.courseId,
      codigo_curso: found.codigo_curso ?? found.codigo ?? found.code ?? String(codigoCurso).toUpperCase(),
      nombre: found.nombre ?? found.curso_nombre ?? found.title ?? 'Curso',
      completado:
        (typeof found.estado === 'string' && found.estado.toLowerCase() === 'aprobado') ||
        found.completado === true,
      tipo: found.tipo,
    };
  },

  // === TIPOS DE CONTENIDO ===

  async getAllowedContentTypes() {
    return authenticatedRequest(`/api/admin/content-types/allowed`);
  },

  async updateAllowedContentTypes(tipos_permitidos) {
    return authenticatedRequest(`/api/admin/content-types/allowed`, {
      method: 'PUT',
      body: JSON.stringify({ tipos_permitidos }),
    });
  },

  async getAllStructureTypes() {
    return authenticatedRequest(`/api/admin/content-types/all`);
  },

  async validateContentTypesConfiguration() {
    return authenticatedRequest(`/api/admin/content-types/validate`);
  },

  // === CONFIGURACIÓN DEL SISTEMA ===

  async getSystemConfigurations() {
    return authenticatedRequest(`/api/admin/configuracion`);
  },

  async updateSystemConfiguration(clave, valor) {
    return authenticatedRequest(`/api/admin/configuracion/${clave}`, {
      method: 'PUT',
      body: JSON.stringify({ valor }),
    });
  },

  // Estructura (student)
  async getCourseStructureStudent(courseId) {
    try {
      return await authenticatedRequest(`/api/courses/${courseId}/structure`);
    } catch (error) {
      console.error('Error obteniendo estructura del curso:', error);
      throw error;
    }
  },

  async getStudentProgress(courseId, studentId = null) {
    try {
      const url = studentId
        ? `/api/courses/${courseId}/progress/student/${studentId}`
        : `/api/courses/${courseId}/progress`;
      return await authenticatedRequest(url);
    } catch (error) {
      console.error('Error obteniendo progreso del estudiante:', error);
      throw error;
    }
  },

  async updateElementProgress(estructuraId, progressData) {
    try {
      return await authenticatedRequest(`/api/progress/element/${estructuraId}`, {
        method: 'PUT',
        body: JSON.stringify(progressData),
      });
    } catch (error) {
      console.error('Error actualizando progreso del elemento:', error);
      throw error;
    }
  },

  async completeElement(estructuraId, completionData = {}) {
    try {
      return await authenticatedRequest(`/api/progress/element/${estructuraId}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          puntuacion: completionData.puntuacion || 100,
          tiempo_empleado_segundos: completionData.tiempo_empleado || 0,
          datos_adicionales: completionData.datos_adicionales || {},
        }),
      });
    } catch (error) {
      console.error('Error completando elemento:', error);
      throw error;
    }
  },

  async unlockElement(estudianteId, estructuraId) {
    try {
      return await authenticatedRequest(`/api/progress/unlock`, {
        method: 'POST',
        body: JSON.stringify({
          estudiante_id: estudianteId,
          estructura_id: estructuraId,
        }),
      });
    } catch (error) {
      console.error('Error desbloqueando elemento:', error);
      throw error;
    }
  },

  async getUnlockedElements(courseId, studentId = null) {
    try {
      const url = studentId
        ? `/api/courses/${courseId}/unlocked/student/${studentId}`
        : `/api/courses/${courseId}/unlocked`;
      return await authenticatedRequest(url);
    } catch (error) {
      console.error('Error obteniendo elementos desbloqueados:', error);
      throw error;
    }
  },

  async resetStudentProgress(courseId, studentId) {
    try {
      return await authenticatedRequest(`/api/admin/courses/${courseId}/students/${studentId}/reset-progress`, {
        method: 'POST',
      });
    } catch (error) {
      console.error('Error reiniciando progreso:', error);
      throw error;
    }
  },

  async getCourseProgressStats(courseId) {
    try {
      return await authenticatedRequest(`/api/admin/courses/${courseId}/progress-stats`);
    } catch (error) {
      console.error('Error obteniendo estadísticas de progreso:', error);
      throw error;
    }
  },

  // === ACTIVIDADES Y TAREAS ===

  async submitActivityAnswer(actividadId, answerData) {
    try {
      return await authenticatedRequest(`/api/activities/${actividadId}/answer`, {
        method: 'POST',
        body: JSON.stringify(answerData),
      });
    } catch (error) {
      console.error('Error enviando respuesta de actividad:', error);
      throw error;
    }
  },

  async getActivityQuestions(actividadId) {
    try {
      return await authenticatedRequest(`/api/activities/${actividadId}/questions`);
    } catch (error) {
      console.error('Error obteniendo preguntas de actividad:', error);
      throw error;
    }
  },

  async completeActivityGame(actividadId, gameData) {
    try {
      return await authenticatedRequest(`/api/activities/${actividadId}/game/complete`, {
        method: 'POST',
        body: JSON.stringify(gameData),
      });
    } catch (error) {
      console.error('Error completando juego de actividad:', error);
      throw error;
    }
  },

  async getActivityGameConfig(actividadId) {
    try {
      return await authenticatedRequest(`/api/activities/${actividadId}/game`);
    } catch (error) {
      console.error('Error obteniendo configuración de juego:', error);
      throw error;
    }
  },

  // Crear juego dentro de una estructura (admin)
  async adminCreateStructureGame(estructuraId, payload) {
    const hasFile = payload && payload.media_file; // File o Blob

    if (hasFile) {
      const fd = new FormData();
      fd.append("tipo_juego", payload.tipo_juego);
      fd.append("instrucciones", payload.instrucciones || "");
      fd.append("puntuacion_maxima", payload.puntuacion_maxima ?? 100);
      if (payload.tiempo_limite_segundos != null) {
        fd.append("tiempo_limite_segundos", payload.tiempo_limite_segundos);
      }
      fd.append("activo", String(payload.activo ?? true));
      fd.append("ia", String(payload.ia ?? false));
      fd.append("configuracion", JSON.stringify(payload.configuracion || {}));

      // Campos del adjunto
      if (payload.media_type) fd.append("media_type", payload.media_type);
      if (payload.media_alt) fd.append("media_alt", payload.media_alt);
      if (payload.media_caption) fd.append("media_caption", payload.media_caption);
      fd.append("media_file", payload.media_file);
      if (payload.remove_media) fd.append("remove_media", String(payload.remove_media));

      return authenticatedRequest(
        `/api/admin/structure/${encodeURIComponent(estructuraId)}/games`,
        { method: "POST", body: fd }
      );
    }

    // JSON normal (sin archivo)
    return authenticatedRequest(
      `/api/admin/structure/${encodeURIComponent(estructuraId)}/games`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
  },

  // Actualizar juego (admin)
  async adminUpdateGame(gameId, payload) {
    const hasFile = payload && payload.media_file;

    if (hasFile) {
      const fd = new FormData();
      fd.append("tipo_juego", payload.tipo_juego);
      fd.append("instrucciones", payload.instrucciones || "");
      if (payload.puntuacion_maxima != null) fd.append("puntuacion_maxima", payload.puntuacion_maxima);
      if (payload.tiempo_limite_segundos != null) fd.append("tiempo_limite_segundos", payload.tiempo_limite_segundos);
      if (payload.activo != null) fd.append("activo", String(payload.activo));
      if (payload.ia != null) fd.append("ia", String(payload.ia));
      fd.append("configuracion", JSON.stringify(payload.configuracion || {}));

      if (payload.media_type) fd.append("media_type", payload.media_type);
      if (payload.media_alt) fd.append("media_alt", payload.media_alt);
      if (payload.media_caption) fd.append("media_caption", payload.media_caption);
      fd.append("media_file", payload.media_file);
      if (payload.remove_media) fd.append("remove_media", String(payload.remove_media));

      return authenticatedRequest(`/api/admin/games/${encodeURIComponent(gameId)}`, {
        method: "PUT",
        body: fd,
      });
    }

    // JSON normal
    return authenticatedRequest(`/api/admin/games/${encodeURIComponent(gameId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  },



  // === TESTS DE NIVEL ===

  async getEnabledTests(courseId) {
    try {
      return await authenticatedRequest(`/api/courses/${courseId}/tests/enabled`);
    } catch (error) {
      console.error('Error obteniendo tests habilitados:', error);
      throw error;
    }
  },

  async startTestPresentation(testId) {
    try {
      return await authenticatedRequest(`/api/tests/${testId}/start`, { method: 'POST' });
    } catch (error) {
      console.error('Error iniciando test:', error);
      throw error;
    }
  },

  async submitTestAnswers(presentacionId, answers) {
    try {
      return await authenticatedRequest(`/api/test-presentations/${presentacionId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ respuestas: answers }),
      });
    } catch (error) {
      console.error('Error enviando respuestas de test:', error);
      throw error;
    }
  },

  async getTestResults(presentacionId) {
    try {
      return await authenticatedRequest(`/api/test-presentations/${presentacionId}/results`);
    } catch (error) {
      console.error('Error obteniendo resultados de test:', error);
      throw error;
    }
  },

  // === GAMIFICACIÓN ===

  async getStudentUTMCoins() {
    try {
      return await authenticatedRequest(`/api/gamification/utmcoins`);
    } catch (error) {
      console.error('Error obteniendo UTMCoins:', error);
      throw error;
    }
  },

  async getUTMCoinsHistory(page = 1, limit = 10) {
    try {
      const params = new URLSearchParams({ page, limit });
      return await authenticatedRequest(`/api/gamification/utmcoins/history?${params}`);
    } catch (error) {
      console.error('Error obteniendo historial de UTMCoins:', error);
      throw error;
    }
  },

  async getStudentStreak() {
    try {
      return await authenticatedRequest(`/api/gamification/streak`);
    } catch (error) {
      console.error('Error obteniendo racha del estudiante:', error);
      throw error;
    }
  },

  async registerDailyConnection() {
    // Si activas el endpoint, cambia por authenticatedRequest con POST
    return 1;
  },

  // === ADMINISTRACIÓN DE PROGRESO ===

  async getProgressReport(courseId, filters = {}) {
    try {
      const params = new URLSearchParams({
        ...(filters.studentId && { studentId: filters.studentId }),
        ...(filters.structureType && { structureType: filters.structureType }),
        ...(filters.dateFrom && { dateFrom: filters.dateFrom }),
        ...(filters.dateTo && { dateTo: filters.dateTo }),
        page: filters.page || 1,
        limit: filters.limit || 20,
      });
      return await authenticatedRequest(`/api/admin/courses/${courseId}/progress-report?${params}`);
    } catch (error) {
      console.error('Error obteniendo reporte de progreso:', error);
      throw error;
    }
  },

  async exportProgressData(courseId, format = 'xlsx') {
    try {
      const res = await authService.authenticatedRequest(
        `/api/admin/courses/${courseId}/progress-export?format=${format}`,
        { method: 'GET' }
      );
      if (!res.ok) throw new Error(`Error exportando datos: ${res.status}`);
      return res.blob();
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
      ...(activo !== '' && { activo }),
    });
    return authenticatedRequest(`/api/exams?${params.toString()}`);
  },

  async createExam(examData) {
    return authenticatedRequest(`/api/exams`, {
      method: 'POST',
      body: JSON.stringify(examData),
    });
  },

  async updateExam(id, examData) {
    return authenticatedRequest(`/api/exams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(examData),
    });
  },

  async deleteExam(id) {
    const res = await authService.authenticatedRequest(`/api/exams/${id}`, { method: 'DELETE' });
    if (res.status === 404) throw new Error('Examen no encontrado');
    if (!res.ok) throw new Error(`Error al eliminar examen: ${res.status}`);
    return { success: true };
  },

  // === PREGUNTAS DEL EXAMEN ===
  async fetchExamQuestions(examId) {
    return authenticatedRequest(`/api/exams/${examId}/questions`); // devuelve []
  },

  async addCustomExamQuestion(examId, payload) {
    return authenticatedRequest(`/api/exams/${examId}/questions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async cloneExamQuestion(examId, payload) {
    return authenticatedRequest(`/api/exams/${examId}/questions/clone`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteExamRef(examId, refId) {
    console.log(examId);
    console.log(refId);
    return authenticatedRequest(`/api/exams/${examId}/question-refs/${refId}`, {
      method: 'DELETE',
    });
  },

  async fetchExamSchedulesByCourse(cursoId, { soloActivos = true } = {}) {
    return authenticatedRequest(`/api/exams/schedules?curso_id=${cursoId}&solo_activos=${soloActivos}`);
  },

  // Permite pools desde estructura O desde banco
  async createExamQuestionPool(examId, payload) {
    // payload puede traer:
    //  - fuente: 'estructura_preguntas' | 'banco_preguntas'
    //  - estructura_id (si fuente=estructura_preguntas)
    //  - bank_id (si fuente=banco_preguntas)
    //  - include_subtree (true en estructura, false en banco)
    //  - cantidad
    //  - criterios (obj)
    //  - scope (opcional: 'modulo'|'componente'|'banco')

    const body = {
      fuente: payload.fuente ?? 'estructura_preguntas',
      cantidad: Number(payload.cantidad),
      criterios: payload.criterios ?? null,
      // en banco no aplica subtree; en estructura respeta lo que venga
      include_subtree:
        (payload.fuente === 'banco_preguntas') ? false : !!payload.include_subtree,
      ...(payload.estructura_id != null ? { estructura_id: Number(payload.estructura_id) } : {}),
      ...(payload.bank_id != null ? { bank_id: Number(payload.bank_id) } : {}),
      ...(payload.scope ? { scope: payload.scope } : {}),
    };

    return authenticatedRequest(`/api/exams/${examId}/question-pools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  },

  async updateExamQuestion(examId, questionId, payload) {
    return authenticatedRequest(`/api/exams/${examId}/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },


  async uploadProctorSnapshot({ blob, presentacionId, examId, courseId }) {
    const fd = new FormData();
    fd.append("photo", blob, `snapshot-${Date.now()}.jpg`);
    if (presentacionId != null) fd.append("presentacion_id", String(presentacionId));
    if (examId != null) fd.append("exam_id", String(examId));
    if (courseId != null) fd.append("course_id", String(courseId));

    return authenticatedRequest("/api/exams/snapshots", {
      method: "POST",
      body: fd,
    });
  },

  async deleteExamQuestion(examId, questionId) {
    const res = await authService.authenticatedRequest(`/api/exams/${examId}/questions/${questionId}`, {
      method: 'DELETE',
    });
    if (res.status === 404) throw new Error('Pregunta no encontrada');
    if (!res.ok) throw new Error(`Error al eliminar pregunta: ${res.status}`);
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
    const res = await authService.authenticatedRequest(`/api/exams/sources/estructura_preguntas?${qs.toString()}`);
    return handleResponse(res);
  },

  async browseStructureMeta(cursoId) {
    const qs = cursoId ? `?cursoId=${encodeURIComponent(cursoId)}` : '';
    const res = await authService.authenticatedRequest(`/api/exams/sources/estructura_meta${qs}`);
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
    return authenticatedRequest(`/api/exams/sources/juego_items?${params.toString()}`);
  },

  // FuncionService.js
  async reportTaskCompletion(data = {}) {
    const { curso_id, tarea_id } = data;
    if (!curso_id) throw new Error("Falta curso_id");
    if (!tarea_id) throw new Error("Falta tarea_id");

    const url = `/api/activities/courses/${Number(curso_id)}/tasks/${Number(tarea_id)}/complete`;
    const pick = (...xs) => xs.find(v => v !== undefined && v !== null);

    const toAnswer = (a = {}) => {
      const rawId = a.actividad_id ?? a.id ?? a.actividadId ?? a.estructura_pregunta_id;
      if (rawId === '' || rawId == null) return null;

      const actividad_id = Number.isFinite(Number(rawId)) ? Number(rawId) : String(rawId);
      const tipo = String(a.tipo_pregunta ?? a.tipo ?? 'respuesta_corta').toLowerCase();

      let respuesta = null;
      switch (tipo) {
        case 'respuesta_corta': {
          const val = pick(a.respuesta_usuario, a.userAnswer, a.respuesta, a.value, a.text, '');
          respuesta = String(val).trim();
          break;
        }
        case 'verdadero_falso': {
          const val = pick(a.respuesta_usuario, a.userAnswer, a.respuesta, a.valor, a.value, false);
          const bool = (typeof val === 'boolean') ? val : String(val).toLowerCase().startsWith('v');
          // Si tu API espera booleanos, usa: respuesta = bool;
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

    const answers = Array.isArray(data.answers)
      ? data.answers.map(toAnswer).filter(Boolean)
      : Array.isArray(data.respuestas)
        ? data.respuestas.map(toAnswer).filter(Boolean)
        : [];

    const started_at = data.started_at ?? new Date().toISOString();
    const finished_at = data.finished_at ?? new Date().toISOString();
    const meta = data.meta ?? undefined;
    const component_id = data.component_id ?? data.componentId ?? undefined;

    // ===== FLUJO PREGUNTAS (answers) =====
    if (answers.length > 0) {
      const total = data.total_actividades ?? answers.length;
      const payload = {
        answers,
        completada: data.completada ?? true,                 // <— OBLIGATORIO
        correctas: data.correctas ?? answers.length,        // opcional
        total_actividades: total,                            // opcional
        started_at,
        finished_at,
        meta,
        component_id
      };
      const res = await authService.authenticatedRequest(url, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return handleResponse(res);
    }

    // ===== FLUJO JUEGOS (sin answers) =====
    const acts = Array.isArray(data.actividades) ? data.actividades.map(a => ({
      id: a.id ?? a.actividad_id ?? a.id_actividad ?? a.key,
      tipo: a.tipo ?? 'juego',
      correct: !!a.correct,
      attempts: Number(a.attempts ?? 1),
    })) : [];

    if (acts.length > 0) {
      const payload = {
        completada: acts.every(x => x.correct),
        total_actividades: acts.length,
        correctas: acts.filter(x => x.correct).length,
        actividades: acts,
        started_at,
        finished_at,
        meta,
        component_id
      };
      const res = await authService.authenticatedRequest(url, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      return handleResponse(res);
    }

    throw new Error('No hay respuestas ni actividades válidas para enviar');
  }
  ,

  // === EXÁMENES (alumno/docente) ===

  async fetchStudentExams({ status = 'all', page = 1, limit = 20, strictTime = false, includeFinished = false } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 100));
    const params = new URLSearchParams({
      status,
      page: String(page),
      limit: String(safeLimit),
      strictTime: String(!!strictTime),
      includeFinished: String(!!includeFinished),
    });
    return authenticatedRequest(`/api/exams/student/exams?${params.toString()}`);
  },

  async fetchCourseExams(courseId) {
    return authenticatedRequest(`/api/exams/course/${courseId}/exams`);
  },

  async getExamWithQuestions(examId, opts = {}) {
    const {
      shuffle = false,
      limit,
      revealAnswers = false,
      strictTime = true,
      qa = false,              // <- NUEVO
    } = opts;

    const qs = new URLSearchParams();
    if (shuffle) qs.set('shuffle', 'true');
    if (revealAnswers) qs.set('revealAnswers', 'true');
    if (strictTime === false) qs.set('strictTime', 'false');
    if (limit) qs.set('limit', String(limit));
    if (qa) qs.set('qa', '1'); // <- NUEVO: activa bypass en no-producción

    const url = `/api/exams/${examId}/with-questions${qs.toString() ? `?${qs.toString()}` : ''}`;
    return authenticatedRequest(url);
  },

  async startExam(examId, { horario_examen_id, horario_id, codigo, strictTime = true, qa } = {}) {
    const payload = {
      horario_id: Number(horario_id ?? horario_examen_id),
      codigo: String(codigo || '').trim(),
      strictTime: qa ? false : true, // ⬅️ fuerza ventana salvo QA
    };
    const qs = qa ? '?qa=1' : '';
    return authenticatedRequest(`/api/exams/${Number(examId)}/start${qs}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async scheduleExamPresentations(examId, { horario_examen_id }) {
    return authenticatedRequest(`/api/exams/${examId}/presentations/schedule`, {
      method: 'POST',
      body: JSON.stringify({ horario_examen_id }),
    });
  },

  async getCourseExamsWithQuestions(cursoId, { limitPerExam, revealAnswers = false } = {}) {
    const params = new URLSearchParams({ revealAnswers: String(!!revealAnswers) });
    if (Number(limitPerExam)) params.set('limitPerExam', String(Number(limitPerExam)));
    return authenticatedRequest(`/api/exams/by-course/${cursoId}/with-questions?${params.toString()}`);
  },

  async getModuleResources(estructuraId, { search = '', type = '' } = {}) {
    const qp = new URLSearchParams();
    if (search) qp.set('search', search);
    if (type) qp.set('type', type);
    const res = await authService.authenticatedRequest(
      `/api/users/structure/${estructuraId}/resources?${qp.toString()}`,
      { method: 'GET' }
    );
    return handleResponse(res);
  },

  async resumeRunningAttempt(examId, horario_id) {
    const hid = Number(horario_id.horario_id);
    const url = `/api/exams/${Number(examId)}/running?horario_id=${hid}`;
    const res = await authService.authenticatedRequest(url, { method: 'GET' });
    if (res.status === 404) return null;
    return handleResponse(res);
  },

  async saveExamProgress(presentacionId, { answers, lockedIds, currentIndex }) {
    return authenticatedRequest(`/api/exams/presentations/${presentacionId}/save-progress`, {
      method: 'POST',
      body: JSON.stringify({ answers, lockedIds, currentIndex }),
    });
  },

  async finishExam(presentacionId, payload) {
    return authenticatedRequest(`/api/exams/presentations/${presentacionId}/finish`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async fetchProctorPresentations(params = {}) {
    const qs = new URLSearchParams(params).toString();
    const url = `/api/admin/presentations${qs ? `?${qs}` : ''}`;
    return authenticatedRequest(url);
  },

  async fetchProctorSnapshots(presentacionId) {
    const url = `/api/admin/presentations/${encodeURIComponent(presentacionId)}/snapshots`;
    return authenticatedRequest(url);
  },

  async reviewProctorPresentation(presentacionId, body) {
    return authenticatedRequest(
      `/api/admin/presentations/${encodeURIComponent(presentacionId)}/review`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
  },

  async fetchProctorStats() {
    return authenticatedRequest(`/api/admin/stats`);
  },

  async getLevelTestStatus(nivelId) {
    return authenticatedRequest(`/api/courses/levels/${nivelId}/test-status`);
  },

  async getPresentationQuestions(presentacionId) {
    return authenticatedRequest(`/api/exams/tests/presentations/${presentacionId}/questions`);
  },

  async finishPresentation(presentacionId, respuestasPayloadArray, regrade = false) {
    const body = {
      respuestas: respuestasPayloadArray,
      regrade: regrade  // 👈 nuevo parámetro opcional
    };
    return authenticatedRequest(`/api/exams/tests/presentations/${presentacionId}/finish`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  async savePresentationProgress(presentacionId, respuestasPayloadArray, indice) {
    const body = { respuestas: respuestasPayloadArray, indice };
    return authenticatedRequest(`/api/exams/tests/presentations/${presentacionId}/save`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  async startLevelTest(testId) {
    return authenticatedRequest(`/api/courses/tests/${testId}/presentations/start`, {
      method: 'POST',
      body: JSON.stringify({}), // siempre algo
    });
  },

  async adminListLevelsWithTests(cursoId) {
    const res = await authService.authenticatedRequest(`/api/admin/courses/${cursoId}/levels-with-tests`);
    if (!res.ok) throw new Error('No se pudo listar niveles');
    return res.json();
  },

  async adminCreateLevelTest(payload) {
    const res = await authService.authenticatedRequest(`/api/admin/tests`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
    if (res.status === 409) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j?.error || 'El nivel ya tiene un test');
    }
    if (!res.ok) throw new Error('No se pudo crear el test');
    return res.json();
  },

  async fetchLevelTestQuestions(testId, options = {}) {
    const withRefs = options.withRefs ? true : false;
    const r = await authService.authenticatedRequest(
      `/api/admin/tests/${testId}/questions?withRefs=${withRefs}`
    );
    if (!r.ok) throw new Error("No se pudieron cargar las preguntas");
    const data = await r.json();

    // Compatibilidad:
    // - Antes: devolvía un array simple de preguntas.
    // - Ahora (opcional): { questions:[...], refs:[...] }
    if (options.withRefs) {
      return {
        questions: Array.isArray(data) ? data : (data.questions || data.items || []),
        refs: Array.isArray(data) ? [] : (data.refs || []),
      };
    }
    // Modo legacy
    return Array.isArray(data) ? data : (data.questions || data.items || []);
  },
  async deleteLevelTestRef(testId, refId) {
    return authService.authenticatedRequest(`/api/admin/tests/${testId}/refs/${refId}`, {
      method: 'DELETE',
    });
  },

  async addCustomLevelTestQuestion(testId, question) {
    return authenticatedRequest(`/api/admin/tests/${testId}/questions`, {
      method: 'POST',
      body: JSON.stringify(question),
    });
  },

  async updateLevelTestQuestion(testId, questionId, question) {
    return authenticatedRequest(`/api/admin/tests/${testId}/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify(question),
    });
  },

  async deleteLevelTestQuestion(testId, questionId) {
    const resp = await authService.authenticatedRequest(`/api/admin/tests/${testId}/questions/${questionId}`, {
      method: 'DELETE',
    });
    return handleResponse(resp);
  },

  async cloneLevelTestQuestion(testId, { fuente, fuente_id }) {
    return authenticatedRequest(`/api/admin/tests/${testId}/questions/clone`, {
      method: 'POST',
      body: JSON.stringify({ fuente, fuente_id }),
    });
  },

  async createLevelTestRef(testId, {
    fuente,                 // 'estructura_preguntas' (recomendado para tests de nivel)
    modo = 'pool',          // por ahora sólo soportamos 'pool'
    estructura_id = null,   // módulo/componente (opcional si usas solo criterios)
    include_subtree = true, // considerar descendencia
    cantidad,               // N aleatorias (requerido)
    criterios = null,       // { tipo:[], nivel:[], sin_multimedia:true } (opcional)
    orden = null,           // opcional
  }) {
    return authenticatedRequest(`/api/admin/tests/${testId}/refs`, {
      method: 'POST',
      body: JSON.stringify({
        fuente,
        modo,
        estructura_id,
        include_subtree,
        cantidad,
        criterios,
        orden,
      }),
    });
  },

  async adminUpdateLevelTest(id, payload) {
    const url = `/api/admin/level-tests/${id}`;
    return authenticatedRequest(url, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async adminGetLevelTest(id) {
    const url = `/api/admin/level-tests/${id}`;
    return authenticatedRequest(url);
  },

  // ----- VER PERFIL ----

  async getMyProfileOverview(include = "") {
    const qs = include ? `?include=${encodeURIComponent(include)}` : "";
    return authenticatedRequest(`/api/users/profile/overview${qs}`);
  },

  // === REPORTES  ===
  async getOverview() {
    return authenticatedRequest(`/api/reports/overview`);
  },
  async getCoursesSummary(courseIds = []) {
    const qs = courseIds.map(id => 'curso_id=' + encodeURIComponent(id)).join('&');
    return authenticatedRequest(`/api/reports/courses${qs ? `?${qs}` : ''}`);
  },
  async getCourseStudentsReport(cursoId) {
    return authenticatedRequest(`/api/reports/course/${cursoId}/students`);
  },
  async getStudentReport(usuarioId) {
    return authenticatedRequest(`/api/reports/students/${usuarioId}`);
  },
  async getTeacherReport(usuarioId) {
    return authenticatedRequest(`/api/reports/teachers/${usuarioId}`);
  },
  async getCoinsByCourse(cursoId) {
    return authenticatedRequest(`/api/reports/coins/course/${encodeURIComponent(cursoId)}`);
  },
  async getCoinsByStudent(usuarioId) {
    return authenticatedRequest(`/api/reports/coins/student/${encodeURIComponent(usuarioId)}`);
  },
  async getStreaksByCourse(cursoId) {
    return authenticatedRequest(`/api/reports/streaks/course/${encodeURIComponent(cursoId)}`);
  },
  async getStreaksByStudent(usuarioId) {
    return authenticatedRequest(`/api/reports/streaks/student/${encodeURIComponent(usuarioId)}`);
  },
  async getExamSchedulesReport({ curso_id = '', from = '', to = '' } = {}) {
    const qs = new URLSearchParams();
    if (curso_id) qs.set('curso_id', String(curso_id));
    if (from) qs.set('from', String(from));
    if (to) qs.set('to', String(to));
    const url = `/api/reports/exams/schedules${qs.toString() ? `?${qs.toString()}` : ''}`;
    return authenticatedRequest(url);
  },
  async getExamCodes({ curso_id = '', from = '', to = '' } = {}) {
    const qs = new URLSearchParams();
    if (curso_id) qs.set('curso_id', String(curso_id));
    if (from) qs.set('from', String(from));
    if (to) qs.set('to', String(to));
    const url = `/api/reports/exams/codes${qs.toString() ? `?${qs.toString()}` : ''}`;
    return authenticatedRequest(url);
  },
  async getFunnelsCourses({ curso_id = '', from = '', to = '' } = {}) {
    const qs = new URLSearchParams();
    if (curso_id) qs.set('curso_id', String(curso_id));
    if (from) qs.set('from', String(from));
    if (to) qs.set('to', String(to));
    const url = `/api/reports/funnels/courses${qs.toString() ? `?${qs.toString()}` : ''}`;
    return authenticatedRequest(url);
  },
  async getProgressMap(cursoId) {
    return authenticatedRequest(`/api/reports/progressmap/course/${encodeURIComponent(cursoId)}`);
  },
  async getBottlenecks(cursoId, { limit = 25 } = {}) {
    const qs = new URLSearchParams({ limit: String(limit) });
    return authenticatedRequest(`/api/reports/bottlenecks/course/${encodeURIComponent(cursoId)}?${qs.toString()}`);
  },
  async getQuestionBankHealth(cursoId) {
    return authenticatedRequest(`/api/reports/questionbank/course/${encodeURIComponent(cursoId)}`);
  },
  async getBlueprintCoverage(cursoId, { test_id = '' } = {}) {
    const qs = new URLSearchParams();
    if (test_id) qs.set('test_id', String(test_id));
    const url = `/api/reports/blueprint/course/${encodeURIComponent(cursoId)}${qs.toString() ? `?${qs.toString()}` : ''}`;
    return authenticatedRequest(url);
  },
  async getWildcardsCourse(cursoId) {
    return authenticatedRequest(`/api/reports/wildcards/course/${encodeURIComponent(cursoId)}`);
  },
  async getWildcardsStudent(usuarioId) {
    return authenticatedRequest(`/api/reports/wildcards/student/${encodeURIComponent(usuarioId)}`);
  },

  // === HELPERS DE BÚSQUEDA RÁPIDA (redirigen a lookups nuevos) ================
  async searchStudents(term, { limit = 10 } = {}) {
    const res = await this.quickSearchStudents({ page: 1, limit, search: term }).catch(() => ({ items: [] }));
    const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
    return (items || []).map(s => ({
      id: s.id ?? s.user_id ?? s.estudiante_id,
      label: s.nombre ||
        ((((s.apellidos ?? '') + ' ' + (s.nombres ?? '')).trim()) || s.displayName || 'Estudiante'),
      email: s.email || s.correo || ''
    }));
  },

  async searchTeachers(term, { limit = 10 } = {}) {
    const res = await this.quickSearchTeachers({ page: 1, limit, search: term }).catch(() => ({ items: [] }));
    const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
    return (items || []).map(t => ({
      id: t.id ?? t.user_id ?? t.docente_id,
      label: t.nombre ||
        ((((t.apellidos ?? '') + ' ' + (t.nombres ?? '')).trim()) || t.displayName || 'Docente'),
      email: t.email || t.correo || ''
    }));
  },


  // Cursos a los que está inscrito un estudiante (normalizado)
  async getStudentEnrolledCourses(studentId) {
    const res = await this.getStudentCourses(studentId, { page: 1, limit: 200 }).catch(() => ({ items: [] }));
    const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
    return (items || []).map(c => ({
      id: c.curso_id ?? c.id ?? c.courseId,
      codigo_curso: c.codigo_curso ?? c.codigo ?? c.code ?? '',
      nombre: c.curso_nombre ?? c.nombre ?? c.title ?? 'Curso'
    }));
  },

  // === NUEVOS LOOKUPS RÁPIDOS (no rompen lo demás) ============================
  async quickSearchStudents({ page = 1, limit = 10, search = '' } = {}) {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (search) params.set('search', search);
    return authenticatedRequest(`/api/admin/lookups/students?${params.toString()}`);
  },

  async quickSearchTeachers({ page = 1, limit = 10, search = '' } = {}) {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (search) params.set('search', search);
    return authenticatedRequest(`/api/admin/lookups/teachers?${params.toString()}`);
  },

  async getBankQuestions(cursoId, bankId, { page = 1, limit = 50, search = '', tipo = '', nivel = '', activo = '' } = {}) {
    const qs = new URLSearchParams({ page, limit, search, tipo, nivel, activo });
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}/questions?${qs.toString()}`;
    const res = await authService.authenticatedRequest(url, { method: "GET" });
    return handleResponse(res); // espera { items|questions, pagination }
  },

  async createBankQuestion(cursoId, bankId, data = {}) {
    const {
      media_file, media_type, media_alt, media_caption, ...payload
    } = data;
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}/questions`;

    try {
      if (media_file && typeof window !== "undefined") {
        const form = new FormData();
        form.append("pregunta", payload.pregunta || "");
        form.append("tipo_pregunta", payload.tipo_pregunta || "respuesta_corta");
        form.append("opciones", JSON.stringify(payload.opciones || {}));
        form.append("respuesta_correcta", JSON.stringify(payload.respuesta_correcta || {}));
        form.append("explicacion", payload.explicacion ?? "");
        form.append("nivel_dificultad", payload.nivel_dificultad || "medio");
        form.append("puntos", String(payload.puntos ?? 1));
        form.append("tiempo_limite_segundos", payload.tiempo_limite_segundos != null ? String(payload.tiempo_limite_segundos) : "");
        form.append("activo", String(payload.activo ?? true));
        if (media_type) form.append("media_type", media_type);
        if (media_alt != null) form.append("media_alt", media_alt);
        if (media_caption != null) form.append("media_caption", media_caption);
        form.append("media_file", media_file, media_file.name);

        const res = await authService.authenticatedRequest(url, { method: "POST", body: form });
        return handleResponse(res);
      }

      const res = await authService.authenticatedRequest(url, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      return handleResponse(res);
    } catch (error) {
      console.error("Error en createBankQuestion:", error);
      throw error;
    }
  },
  // Banco de preguntas por curso (usa tus enums del backend)
  async getCourseBankQuestions(cursoId, { page = 1, limit = 50, search = '', tipo = '', nivel = '', activo = '' } = {}) {
    const qs = new URLSearchParams({ page, limit, search, tipo, nivel, activo });
    return authenticatedRequest(`/api/admin/${cursoId}/bank/questions?${qs.toString()}`);
  },
  async updateBankQuestion(cursoId, bankId, questionId, data = {}) {
    const {
      media_file, media_type, media_alt, media_caption, remove_media, ...payload
    } = data;
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}/questions/${encodeURIComponent(questionId)}`;

    if (media_file && typeof window !== "undefined") {
      const form = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v === undefined || v === null) return;
        if (k === "opciones" || k === "respuesta_correcta") form.append(k, JSON.stringify(v));
        else form.append(k, String(v));
      });
      if (media_type) form.append("media_type", media_type);
      if (media_alt != null) form.append("media_alt", media_alt);
      if (media_caption != null) form.append("media_caption", media_caption);
      if (remove_media != null) form.append("remove_media", String(remove_media));
      form.append("media_file", media_file, media_file.name);

      const res = await authService.authenticatedRequest(url, { method: "PUT", body: form });
      return handleResponse(res);
    }

    const res = await authService.authenticatedRequest(url, {
      method: "PUT",
      body: JSON.stringify({ ...payload, remove_media }),
    });
    return handleResponse(res);
  },

  async deleteBankQuestion(cursoId, bankId, questionId) {
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}/questions/${encodeURIComponent(questionId)}`;
    const res = await authService.authenticatedRequest(url, { method: 'DELETE' });
    return handleResponse(res);
  },

  async getCourseBanks(cursoId, { include_counts = true, activo = '' } = {}) {
    const qs = new URLSearchParams();
    if (include_counts) qs.set('include_counts', 'true');
    if (activo !== '') qs.set('activo', String(activo));
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks?${qs.toString()}`;
    const res = await authService.authenticatedRequest(url, { method: 'GET' });
    return handleResponse(res); // ← importante
  },

  async createCourseBank(cursoId, data) {
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks`;
    const res = await authService.authenticatedRequest(url, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async updateCourseBank(cursoId, bankId, data) {
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}`;
    const res = await authService.authenticatedRequest(url, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteCourseBank(cursoId, bankId) {
    const url = `/api/admin/${encodeURIComponent(cursoId)}/banks/${encodeURIComponent(bankId)}`;
    const res = await authService.authenticatedRequest(url, { method: 'DELETE' });
    return handleResponse(res);
  },

  // ===== TIENDA =====
  async getStoreItems({ page = 1, limit = 20, search = '', category = '', sort = 'popular', onlyActive = true } = {}) {
    const qs = new URLSearchParams({
      page, limit,
      ...(search && { search }),
      ...(category && { category }),
      ...(sort && { sort }),
      ...(onlyActive ? { activo: '1' } : {})
    });
    return authenticatedRequest(`/api/store/items?${qs.toString()}`);
  },

  async getStoreItem(itemId) {
    return authenticatedRequest(`/api/store/items/${encodeURIComponent(itemId)}`);
  },

  // (opcional pero útil) Previsualiza la compra: total, impuestos, si alcanza saldo, etc.
  async previewStorePurchase({ item_id, quantity = 1 }) {
    return authenticatedRequest(`/api/store/checkout/preview`, {
      method: 'POST',
      body: JSON.stringify({ item_id: Number(item_id), quantity: Number(quantity) })
    });
  },

  // Comprar con UTMCoins (el backend descuenta el saldo)
  async buyStoreItem({ item_id, quantity = 1 }) {
    return authenticatedRequest(`/api/store/purchase`, {
      method: 'POST',
      body: JSON.stringify({ item_id: Number(item_id), quantity: Number(quantity) })
    });
  },

  // Mis compras (historial)
  async getMyStorePurchases({ page = 1, limit = 20, status = '' } = {}) {
    const qs = new URLSearchParams({
      page, limit,
      ...(status && { status })
    });
    return authenticatedRequest(`/api/store/me/purchases?${qs.toString()}`);
  },

  // (opcional) detalle de una compra
  async getStorePurchase(purchaseId) {
    return authenticatedRequest(`/api/store/me/purchases/${encodeURIComponent(purchaseId)}`);
  },

  // (opcional) canje de códigos / cupones de la tienda
  async redeemStoreCode(code) {
    return authenticatedRequest(`/api/store/redeem`, {
      method: 'POST',
      body: JSON.stringify({ code: String(code || '').trim() })
    });
  },

  // === ADMIN TIENDA ===
  async adminListStoreItems({ page = 1, limit = 20, search = '', category = '', sort = 'popular', activo = '' }) {
    const params = new URLSearchParams();
    params.set('page', page); params.set('limit', limit);
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    if (activo !== '') params.set('activo', String(activo));
    return authenticatedRequest(`/api/store/admin/items?${params.toString()}`, { method: 'GET' });
  },

  async adminCreateStoreItem(payload) {
    return authenticatedRequest(`/api/store/admin/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  async adminUpdateStoreItem(itemId, payload) {
    return authenticatedRequest(`/api/store/admin/items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  async adminDeleteStoreItem(itemId) {
    return authenticatedRequest(`/api/store/admin/items/${itemId}`, { method: 'DELETE' });
  },

  async adminRestockItem(itemId, { delta }) {
    return authenticatedRequest(`/api/store/admin/items/${itemId}/restock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta })
    });
  },

  async adminToggleItemActive(itemId, active) {
    return authenticatedRequest(`/api/store/admin/items/${itemId}/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active })
    });
  },

  // Inicializar comodines si no existen
  async initComodinIfAbsent(componenteId) {
    return authenticatedRequest(
      `/api/courses/componentes/${encodeURIComponent(componenteId)}/comodines/init`,
      {
        method: 'POST',
        body: JSON.stringify({}) // podemos mandar vacío; el backend usa default=3
      }
    );
  },


  async getComodinesState(target) {
    const params = new URLSearchParams();

    if (target && typeof target === 'object') {
      const hasTarea = target.tareaId != null;
      const hasComp = target.componenteId != null;

      if (!hasTarea && !hasComp) {
        throw new Error('getComodinesState: Debes enviar { tareaId } o { componenteId }');
      }
      if (hasTarea) params.set('tarea_id', String(Number(target.tareaId)));
      if (hasComp) params.set('componente_id', String(Number(target.componenteId)));
    } else if (target != null) {
      // Compatibilidad antigua: número suelto = tareaId
      params.set('tarea_id', String(Number(target)));
    } else {
      throw new Error('getComodinesState: target requerido');
    }

    return authenticatedRequest(
      `/api/gamification/comodines/state?${params.toString()}`,
      { method: 'GET' }
    );
  },

  /**
   * Consumir comodín/vida/reset_vidas
   * Firma flexible:
   *   useComodin(tareaOrNull, { kind, componenteId, tareaId })
   * Prioridad:
   *   - Si llega componenteId => se manda componente_id
   *   - Si no, se usa tareaId || tareaOrNull como tarea_id
   */
  async useComodin(tareaOrNull, { kind = 'reintentar', componenteId, tareaId } = {}) {
    const body = { kind };

    if (componenteId != null) {
      body.componente_id = Number(componenteId);
    } else {
      const tid = (tareaId != null) ? Number(tareaId) : Number(tareaOrNull);
      if (!Number.isFinite(tid)) {
        throw new Error('useComodin: requiere componenteId o tareaId/tareaOrNull numérico');
      }
      body.tarea_id = tid;
    }

    return authenticatedRequest(`/api/gamification/comodines/use`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  },
  async claimStudentStreak() {
    try {
      const resp = await authenticatedRequest(`/api/gamification/streak/claim`, {
        method: 'POST',
        body: JSON.stringify({}), // evita FST_ERR_CTP_EMPTY_JSON_BODY
        dedupe: false,            // por si acaso, evita compartir la misma Response entre listeners
      });

      // Soporta ambas cosas: Response nativa o JSON ya parseado
      const data = (resp && typeof resp.json === 'function') ? await resp.json() : resp;

      console.log('[streak] status/payload', resp?.status ?? 'data', data);
      return data; // { ok, current, best, lastClaimYMD, claimedToday, awarded }
    } catch (error) {
      console.error('[streak] fetch error:', error);
      throw error;
    }
  },

  async getTimeNow() {
    return authenticatedRequest(`/api/users/time/now`);
  },

};
