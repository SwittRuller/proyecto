// src/services/CourseStructureService.js

const API_BASE_URL = process.env.REACT_APP_API_URL
const API_KEY = process.env.REACT_APP_API_KEY

// Función helper para headers
const getHeaders = () => {
  const token = localStorage.getItem("token")
  if (!token) throw new Error("No hay token de autenticación")
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "x-api-key": API_KEY,
  }
}

// Función helper para manejar respuestas
const handleResponse = async (response) => {
  if (!response.ok) {
    if (response.status === 401) {
      // Token expirado, redirigir al login
      localStorage.removeItem("token")
      localStorage.removeItem("refreshToken")
      window.location.href = "/login"
      throw new Error("Token expirado o inválido")
    }
    if (response.status === 403) throw new Error("No tienes permisos para esta acción")
    if (response.status === 404) throw new Error("Recurso no encontrado")

    // Intentar obtener mensaje de error del servidor
    try {
      const errorData = await response.json()
      throw new Error(errorData.error || `Error en la petición: ${response.status}`)
    } catch {
      throw new Error(`Error en la petición: ${response.status}`)
    }
  }
  return await response.json()
}

// Función helper para peticiones autenticadas
const authenticatedRequest = async (url, options = {}) => {
  const config = {
    ...options,
    headers: {
      ...getHeaders(),
      ...options.headers,
    },
  }

  try {
    const response = await fetch(`${API_BASE_URL}${url}`, config)
    return await handleResponse(response)
  } catch (error) {
    console.error(`Error en petición a ${url}:`, error)
    throw error
  }
}

class CourseStructureService {
  // === FUNCIONES BÁSICAS ===

  // Obtener información básica del curso
  static async getCourse(courseId) {
    try {
      console.log("📚 Obteniendo curso:", courseId)
      const data = await authenticatedRequest(`/api/admin/courses/${courseId}`)
      console.log("✅ Curso obtenido exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error obteniendo curso:", error)
      throw error
    }
  }

  // Obtener estructura completa de un curso
  static async getCourseStructure(courseId) {
    try {
      console.log("🌳 Obteniendo estructura del curso:", courseId)
      const data = await authenticatedRequest(`/api/admin/courses/${courseId}/structure`)
      console.log("✅ Estructura obtenida exitosamente")
      return data.structure || []
    } catch (error) {
      console.error("❌ Error obteniendo estructura:", error)
      throw error
    }
  }

  // Crear elemento de estructura
  static async createStructureItem(itemData) {
    try {
      console.log("➕ Creando elemento de estructura:", itemData)
      const data = await authenticatedRequest(`/api/admin/courses/${itemData.curso_id}/structure`, {
        method: "POST",
        body: JSON.stringify(itemData),
      })
      console.log("✅ Elemento creado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error creando elemento:", error)
      throw error
    }
  }

  // Actualizar elemento de estructura
  static async updateStructureItem(itemId, itemData) {
    try {
      console.log("🔄 Actualizando elemento:", { itemId, itemData })
      const data = await authenticatedRequest(`/api/admin/courses/structure/${itemId}`, {
        method: "PUT",
        body: JSON.stringify(itemData),
      })
      console.log("✅ Elemento actualizado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error actualizando elemento:", error)
      throw error
    }
  }

  // Eliminar elemento de estructura
  static async deleteStructureItem(itemId) {
    try {
      console.log("🗑️ Eliminando elemento:", itemId)
      const data = await authenticatedRequest(`/api/admin/courses/structure/${itemId}`, {
        method: "DELETE",
      })
      console.log("✅ Elemento eliminado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error eliminando elemento:", error)
      throw error
    }
  }

  // Reordenar elementos de estructura
  static async reorderStructureItems(draggedItemId, targetItemId) {
    try {
      console.log("🔄 Reordenando elementos:", { draggedItemId, targetItemId })
      const data = await authenticatedRequest("/api/admin/courses/structure/reorder", {
        method: "POST",
        body: JSON.stringify({ draggedItemId, targetItemId }),
      })
      console.log("✅ Elementos reordenados exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error reordenando elementos:", error)
      throw error
    }
  }

  // === FUNCIONES AVANZADAS ===

  // Duplicar elemento de estructura
  static async duplicateStructureItem(itemId) {
    try {
      console.log("📋 Duplicando elemento:", itemId)
      const data = await authenticatedRequest(`/api/admin/courses/structure/${itemId}/duplicate`, {
        method: "POST",
      })
      console.log("✅ Elemento duplicado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error duplicando elemento:", error)
      throw error
    }
  }

  // Mover elemento a otro padre
  static async moveStructureItem(itemId, newParentId) {
    try {
      console.log("📦 Moviendo elemento:", { itemId, newParentId })
      const data = await authenticatedRequest(`/api/admin/courses/structure/${itemId}/move`, {
        method: "PUT",
        body: JSON.stringify({ newParentId }),
      })
      console.log("✅ Elemento movido exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error moviendo elemento:", error)
      throw error
    }
  }

  // Obtener estadísticas de la estructura
  static async getStructureStats(courseId) {
    try {
      console.log("📊 Obteniendo estadísticas:", courseId)
      const data = await authenticatedRequest(`/api/admin/courses/${courseId}/structure/stats`)
      console.log("✅ Estadísticas obtenidas exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error obteniendo estadísticas:", error)
      throw error
    }
  }

  // Exportar estructura
  static async exportStructure(courseId, format = "json") {
    try {
      console.log("📤 Exportando estructura:", { courseId, format })

      if (format === "json") {
        const data = await authenticatedRequest(`/api/admin/courses/${courseId}/structure/export?format=${format}`)
        console.log("✅ Estructura exportada exitosamente")
        return data
      } else {
        // Para CSV y Excel, manejar como descarga de archivo
        const token = localStorage.getItem("token")
        const response = await fetch(
          `${API_BASE_URL}/api/admin/courses/${courseId}/structure/export?format=${format}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "x-api-key": API_KEY,
            },
          },
        )

        if (!response.ok) {
          throw new Error(`Error exportando: ${response.status}`)
        }

        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `course-${courseId}-structure.${format}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)

        console.log("✅ Archivo descargado exitosamente")
        return { message: "Archivo descargado exitosamente" }
      }
    } catch (error) {
      console.error("❌ Error exportando estructura:", error)
      throw error
    }
  }

  // Importar estructura
  static async importStructure(courseId, structureData, replaceExisting = false) {
    try {
      console.log("📥 Importando estructura:", { courseId, replaceExisting })
      const data = await authenticatedRequest(`/api/admin/courses/${courseId}/structure/import`, {
        method: "POST",
        body: JSON.stringify({ structure: structureData, replaceExisting }),
      })
      console.log("✅ Estructura importada exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error importando estructura:", error)
      throw error
    }
  }

  // Validar estructura
  static async validateStructure(courseId) {
    try {
      console.log("✅ Validando estructura:", courseId)
      const data = await authenticatedRequest(`/api/admin/courses/${courseId}/structure/validate`, {
        method: "POST",
      })
      console.log("✅ Validación completada")
      return data
    } catch (error) {
      console.error("❌ Error validando estructura:", error)
      throw error
    }
  }

  // === FUNCIONES ADICIONALES (PLACEHOLDERS) ===
  // Estas funciones pueden implementarse más adelante según necesidades

  // Obtener plantillas de estructura
  static async getStructureTemplates() {
    try {
      console.log("📋 Obteniendo plantillas de estructura...")
      // Por ahora devolvemos plantillas mock
      const templates = [
        {
          id: 1,
          name: "Curso Básico",
          description: "Estructura básica para cursos introductorios",
          structure: [
            {
              tipo: "nivel",
              nombre: "Introducción",
              descripcion: "Nivel introductorio del curso",
              orden: 1,
              children: [
                {
                  tipo: "modulo",
                  nombre: "Conceptos Básicos",
                  descripcion: "Módulo de conceptos fundamentales",
                  orden: 1,
                },
              ],
            },
          ],
        },
        {
          id: 2,
          name: "Curso Avanzado",
          description: "Estructura completa para cursos avanzados",
          structure: [
            {
              tipo: "nivel",
              nombre: "Fundamentos",
              descripcion: "Nivel de fundamentos",
              orden: 1,
            },
            {
              tipo: "nivel",
              nombre: "Práctica",
              descripcion: "Nivel práctico",
              orden: 2,
            },
          ],
        },
      ]
      console.log("✅ Plantillas obtenidas")
      return templates
    } catch (error) {
      console.error("❌ Error obteniendo plantillas:", error)
      throw error
    }
  }

  // Aplicar plantilla de estructura
  static async applyStructureTemplate(courseId, templateId) {
    try {
      console.log("📋 Aplicando plantilla:", { courseId, templateId })
      const templates = await this.getStructureTemplates()
      const template = templates.find((t) => t.id === templateId)

      if (!template) {
        throw new Error("Plantilla no encontrada")
      }

      const data = await this.importStructure(courseId, template.structure, false)
      console.log("✅ Plantilla aplicada exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error aplicando plantilla:", error)
      throw error
    }
  }

  // Buscar en estructura
  static async searchInStructure(courseId, searchTerm) {
    try {
      console.log("🔍 Buscando en estructura:", { courseId, searchTerm })
      const structure = await this.getCourseStructure(courseId)

      const searchResults = []
      const searchRecursive = (items, path = []) => {
        items.forEach((item) => {
          const currentPath = [...path, item.nombre]
          if (
            item.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.descripcion && item.descripcion.toLowerCase().includes(searchTerm.toLowerCase()))
          ) {
            searchResults.push({
              ...item,
              path: currentPath.join(" > "),
              level: currentPath.length - 1,
            })
          }
          if (item.children && item.children.length > 0) {
            searchRecursive(item.children, currentPath)
          }
        })
      }

      searchRecursive(structure)
      console.log("✅ Búsqueda completada:", searchResults.length, "resultados")
      return searchResults
    } catch (error) {
      console.error("❌ Error en búsqueda:", error)
      throw error
    }
  }

  // Obtener historial de cambios (mock)
  static async getStructureHistory(courseId, { page = 1, limit = 20 } = {}) {
    try {
      console.log("📜 Obteniendo historial:", { courseId, page, limit })
      // Mock data - en una implementación real esto vendría del backend
      const history = [
        {
          id: 1,
          action: "create",
          element: "Nivel 1",
          user: "Admin",
          timestamp: new Date().toISOString(),
          details: "Creado nuevo nivel",
        },
        {
          id: 2,
          action: "update",
          element: "Módulo A",
          user: "Admin",
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          details: "Actualizada descripción",
        },
      ]

      console.log("✅ Historial obtenido")
      return {
        history: history.slice((page - 1) * limit, page * limit),
        pagination: {
          page,
          limit,
          total: history.length,
          totalPages: Math.ceil(history.length / limit),
        },
      }
    } catch (error) {
      console.error("❌ Error obteniendo historial:", error)
      throw error
    }
  }

  // Restaurar versión anterior (mock)
  static async restoreStructureVersion(courseId, versionId) {
    try {
      console.log("🔄 Restaurando versión:", { courseId, versionId })
      // Mock implementation
      console.log("✅ Versión restaurada exitosamente")
      return { message: "Versión restaurada exitosamente" }
    } catch (error) {
      console.error("❌ Error restaurando versión:", error)
      throw error
    }
  }
}

// Crear instancia del servicio
export const courseStructureService = CourseStructureService
export default CourseStructureService
