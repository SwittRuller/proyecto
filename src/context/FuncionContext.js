// src/context/FuncionContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { funcionService } from '../services/FuncionService';

const FuncionContext = createContext();

export const FuncionProvider = ({ children }) => {

  const [allowedContentTypes, setAllowedContentTypes] = useState([]);
  const [allStructureTypes, setAllStructureTypes] = useState([]);
  const [contentTypesLoading, setContentTypesLoading] = useState(true);
  const [contentTypesError, setContentTypesError] = useState(null);
  // === FUNCIONES EXISTENTES ===

  // Admin: todos los cursos
  const fetchCourses = async (params) => {
    return await funcionService.fetchCourses(params);
  };

  // Estudiante: solo cursos inscritos
  const fetchStudentCourses = async (params) => {
    return await funcionService.fetchStudentCourses(params);
  };

  // Docente: solo cursos asignados
  const fetchTeacherCourses = async (params) => {
    return await funcionService.fetchTeacherCourses(params);
  };

  // Obtener curso específico
  const getCourse = async (id) => {
    return await funcionService.getCourse(id);
  };

  // Crear curso (admin/docente)
  const createCourse = async (courseData) => {
    return await funcionService.createCourse(courseData);
  };

  // Actualizar curso (admin/docente)
  const updateCourse = async (id, courseData) => {
    return await funcionService.updateCourse(id, courseData);
  };

  // Eliminar curso (admin)
  const deleteCourse = async (id) => {
    return await funcionService.deleteCourse(id);
  };

  // Obtener estudiantes de un curso
  const getCourseStudents = async (courseId, params) => {
    return await funcionService.getCourseStudents(courseId, params);
  };

  // Asignar docente a curso (admin)
  const assignTeacherToCourse = async (courseId, teacherData) => {
    return await funcionService.assignTeacherToCourse(courseId, teacherData);
  };

  // Obtener niveles de un curso
  const getCourseLevels = async (courseId) => {
    return await funcionService.getCourseLevels(courseId);
  };

  // === NUEVAS FUNCIONES PARA ADMIN DASHBOARD ===

  // Obtener estadísticas generales del dashboard
  const fetchDashboardStats = async () => {
    return await funcionService.fetchDashboardStats();
  };

  // Obtener todos los usuarios (admin)
  const fetchUsers = async (params) => {
    return await funcionService.fetchUsers(params);
  };

  // Obtener estadísticas de usuarios
  const fetchUserStats = async () => {
    return await funcionService.fetchUserStats();
  };

  // Obtener todos los estudiantes (admin)
  const fetchStudents = async (params) => {
    return await funcionService.fetchStudents(params);
  };

  // Obtener todos los docentes (admin)
  const fetchTeachers = async (params) => {
    return await funcionService.fetchTeachers(params);
  };

  // Obtener estadísticas de cursos
  const fetchCourseStats = async () => {
    return await funcionService.fetchCourseStats();
  };

  // Obtener actividad reciente del sistema
  const fetchRecentActivity = async (params) => {
    return await funcionService.fetchRecentActivity(params);
  };

  // Obtener registros recientes
  const fetchRecentRegistrations = async (params) => {
    return await funcionService.fetchRecentRegistrations(params);
  };

  // Crear usuario (admin)
  const createUser = async (userData) => {
    return await funcionService.createUser(userData);
  };

  // Actualizar usuario (admin)
  const updateUser = async (id, userData) => {
    return await funcionService.updateUser(id, userData);
  };

  // Eliminar usuario (admin)
  const deleteUser = async (id) => {
    return await funcionService.deleteUser(id);
  };

  // Cambiar rol de usuario (admin)
  const changeUserRole = async (userId, roleData) => {
    return await funcionService.changeUserRole(userId, roleData);
  };

  // Activar/Desactivar usuario (admin)
  const toggleUserStatus = async (userId, status) => {
    return await funcionService.toggleUserStatus(userId, status);
  };

  // Obtener reportes del sistema
  const fetchSystemReports = async (params) => {
    return await funcionService.fetchSystemReports(params);
  };

  // Generar reporte específico
  const generateReport = async (reportType, params) => {
    return await funcionService.generateReport(reportType, params);
  };

  const addUserRole = async (userId, role) => {
    return await funcionService.addUserRole(userId, role);
  };

  // Remover rol de usuario
  const removeUserRole = async (userId, role) => {
    return await funcionService.removeUserRole(userId, role);
  };

  // Obtener roles de un usuario específico
  const getUserRoles = async (userId) => {
    return await funcionService.getUserRoles(userId);
  };

  // === FUNCIONES PARA GESTIÓN DE DOCENTES ===

  // Actualizar asignación de docente
  const updateTeacherAssignment = async (assignmentId, assignmentData) => {
    return await funcionService.updateTeacherAssignment(assignmentId, assignmentData);
  };

  // Remover docente de curso
  const removeTeacherFromCourse = async (assignmentId) => {
    return await funcionService.removeTeacherFromCourse(assignmentId);
  };

  // Obtener cursos de un docente específico
  const getTeacherCourses = async (teacherId, params) => {
    return await funcionService.getTeacherCourses(teacherId, params);
  };

  // === NUEVAS FUNCIONES PARA GESTIÓN DE ESTUDIANTES ===

  // Inscribir estudiante a curso
  const enrollStudentToCourse = async (courseId, studentData) => {
    return await funcionService.enrollStudentToCourse(courseId, studentData);
  };

  // Actualizar inscripción de estudiante
  const updateStudentEnrollment = async (enrollmentId, enrollmentData) => {
    return await funcionService.updateStudentEnrollment(enrollmentId, enrollmentData);
  };

  // Remover estudiante de curso
  const removeStudentFromCourse = async (enrollmentId) => {
    return await funcionService.removeStudentFromCourse(enrollmentId);
  };

  // Obtener cursos de un estudiante específico
  const getStudentCourses = async (studentId, params) => {
    return await funcionService.getStudentCourses(studentId, params);
  };

  // === NUEVAS FUNCIONES PARA GESTIÓN DE HORARIOS DE EXAMEN ===

  // Obtener horarios de examen
  const fetchExamSchedules = async (params) => {
    return await funcionService.fetchExamSchedules(params);
  };

  // Obtener estadísticas de horarios de examen
  const fetchExamStats = async () => {
    return await funcionService.fetchExamStats();
  };

  // Crear nuevo horario de examen
  const createExamSchedule = async (scheduleData) => {
    return await funcionService.createExamSchedule(scheduleData);
  };

  // Actualizar horario de examen
  const updateExamSchedule = async (scheduleId, updateData) => {
    return await funcionService.updateExamSchedule(scheduleId, updateData);
  };

  // Eliminar horario de examen
  const deleteExamSchedule = async (scheduleId) => {
    return await funcionService.deleteExamSchedule(scheduleId);
  };

  // === FUNCIONES PARA GESTIÓN DE ESTUDIANTES EN EXÁMENES ===

  // Obtener estudiantes agendados para un horario específico
  const fetchExamStudents = async (scheduleId) => {
    return await funcionService.fetchExamStudents(scheduleId);
  };

  // Obtener estudiantes disponibles para agendar
  const fetchAvailableStudents = async (scheduleId) => {
    return await funcionService.fetchAvailableStudents(scheduleId);
  };

  // Agregar estudiante a un horario de examen
  const addStudentToExam = async (scheduleId, studentId) => {
    return await funcionService.addStudentToExam(scheduleId, studentId);
  };

  // Remover estudiante de un horario de examen
  const removeStudentFromExam = async (scheduleId, studentId) => {
    return await funcionService.removeStudentFromExam(scheduleId, studentId);
  };

  // Actualizar estado de agendamiento de un estudiante
  const updateStudentExamStatus = async (scheduleId, studentId, newStatus) => {
    return await funcionService.updateStudentExamStatus(scheduleId, studentId, newStatus);
  };

  // Cargar tipos de contenido permitidos
  const loadAllowedContentTypes = async () => {
    try {
      setContentTypesLoading(true);
      setContentTypesError(null);

      const result = await funcionService.getAllowedContentTypes();
      setAllowedContentTypes(result.tipos_permitidos || []);

      console.log('🎯 Tipos de contenido cargados:', result.tipos_permitidos);
    } catch (error) {
      console.error('❌ Error cargando tipos de contenido:', error);
      setContentTypesError(error.message);
      // Fallback a valores por defecto
      setAllowedContentTypes(['modulo']);
    } finally {
      setContentTypesLoading(false);
    }
  };

  // Cargar todos los tipos de estructura disponibles
  const loadAllStructureTypes = async () => {
    try {
      const result = await funcionService.getAllStructureTypes();
      setAllStructureTypes(result.tipos_disponibles || []);

      console.log('📋 Todos los tipos de estructura cargados:', result.tipos_disponibles);
    } catch (error) {
      console.error('❌ Error cargando tipos de estructura:', error);
    }
  };

  // Actualizar tipos de contenido permitidos
  const updateAllowedContentTypes = async (nuevos_tipos) => {
    try {
      setContentTypesLoading(true);

      const result = await funcionService.updateAllowedContentTypes(nuevos_tipos);

      // Actualizar el estado local inmediatamente
      setAllowedContentTypes(nuevos_tipos);

      console.log('✅ Tipos de contenido actualizados:', result);
      return result;
    } catch (error) {
      console.error('❌ Error actualizando tipos de contenido:', error);
      throw error;
    } finally {
      setContentTypesLoading(false);
    }
  };

  // Validar configuración actual
  const validateContentTypesConfiguration = async () => {
    try {
      const result = await funcionService.validateContentTypesConfiguration();
      console.log('🔍 Validación de configuración:', result);
      return result;
    } catch (error) {
      console.error('❌ Error validando configuración:', error);
      throw error;
    }
  };

  // Verificar si un tipo específico puede tener contenido
  const canHaveContent = (tipo) => {
    return allowedContentTypes.includes(tipo);
  };

  // Obtener información de un tipo específico
  const getStructureTypeInfo = (tipo) => {
    return allStructureTypes.find(t => t.tipo === tipo) || null;
  };

  const getSystemConfigurations = async () => {
    return await funcionService.getSystemConfigurations();
  };

  const updateSystemConfiguration = async (clave, valor) => {
    return await funcionService.updateSystemConfiguration(clave, valor);
  };

  const getCourseStructureStudent = async (courseId) => {
    return await funcionService.getCourseStructureStudent(courseId)
  }

  // === EFECTO PARA CARGAR DATOS INICIALES ===
  useEffect(() => {
    // Cargar tipos permitidos al inicializar el contexto
    loadAllowedContentTypes();
    loadAllStructureTypes();
  }, []);
  

  return (
    <FuncionContext.Provider value={{
      // Funciones existentes
      fetchCourses,
      fetchStudentCourses,
      fetchTeacherCourses,
      getCourse,
      createCourse,
      updateCourse,
      deleteCourse,
      getCourseStudents,
      assignTeacherToCourse,
      getCourseLevels,

      // Nuevas funciones para admin
      fetchDashboardStats,
      fetchUsers,
      fetchUserStats,
      fetchStudents,
      fetchTeachers,
      fetchCourseStats,
      fetchRecentActivity,
      fetchRecentRegistrations,
      createUser,
      updateUser,
      deleteUser,
      changeUserRole,
      toggleUserStatus,
      fetchSystemReports,
      generateReport,
      addUserRole,
      removeUserRole,
      getUserRoles,

      // Funciones para docentes
      updateTeacherAssignment,
      removeTeacherFromCourse,
      getTeacherCourses,

      // Funciones para estudiantes
      enrollStudentToCourse,
      updateStudentEnrollment,
      removeStudentFromCourse,
      getStudentCourses,

      // Funciones para horarios de examen
      fetchExamSchedules,
      fetchExamStats,
      createExamSchedule,
      updateExamSchedule,
      deleteExamSchedule,

      // Funciones para estudiantes en exámenes
      fetchExamStudents,
      fetchAvailableStudents,
      addStudentToExam,
      removeStudentFromExam,
      updateStudentExamStatus,
      // Funciones
      loadAllowedContentTypes,
      loadAllStructureTypes,
      updateAllowedContentTypes,
      validateContentTypesConfiguration,
      canHaveContent,
      getStructureTypeInfo,
      updateSystemConfiguration,
      getSystemConfigurations,

      // Funciones de utilidad
      isContentTypeAllowed: canHaveContent, // Alias más claro
      getCourseStructureStudent,
    }}>
      {children}
    </FuncionContext.Provider>
  );
};

export const useFuncion = () => useContext(FuncionContext);