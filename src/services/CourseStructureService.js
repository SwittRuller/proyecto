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

  // === FUNCIONES DE RECURSOS ===

  // Subir recursos a un módulo
  static async uploadModuleResources(moduleId, files) {
    try {
      console.log("📤 Subiendo recursos al módulo:", moduleId, "Archivos:", files.length)

      // Log detalles de cada archivo
      files.forEach((file, index) => {
        console.log(`Archivo ${index + 1}:`, {
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified
        })
      })

      const formData = new FormData()

      // Agregar cada archivo al FormData
      files.forEach((file, index) => {
        console.log(`Agregando archivo ${index + 1} al FormData:`, file.name)
        formData.append('files', file) // Cambiar 'resources' por 'files' si es necesario
      })

      // Para FormData no incluir Content-Type en headers
      const token = localStorage.getItem("token")
      if (!token) throw new Error("No hay token de autenticación")

      console.log("🌐 Haciendo petición a:", `${API_BASE_URL}/api/admin/modules/${moduleId}/resources`)

      const response = await fetch(`${API_BASE_URL}/api/admin/modules/${moduleId}/resources`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-api-key': API_KEY,
          // NO agregar Content-Type para FormData
        },
        body: formData,
      })

      console.log("📡 Respuesta del servidor:", {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      })

      if (!response.ok) {
        // Intentar obtener más información del error
        let errorMessage = `Error ${response.status}: ${response.statusText}`
        try {
          const errorData = await response.text()
          console.error("❌ Respuesta de error del servidor:", errorData)

          // Intentar parsear como JSON
          try {
            const jsonError = JSON.parse(errorData)
            errorMessage = jsonError.message || jsonError.error || jsonError.details || errorMessage
          } catch {
            // Si no es JSON válido, usar el texto tal como está
            errorMessage = errorData || errorMessage
          }
        } catch (e) {
          console.error("❌ No se pudo leer el error del servidor:", e)
        }

        if (response.status === 401) {
          localStorage.removeItem("token")
          localStorage.removeItem("refreshToken")
          window.location.href = "/login"
          throw new Error("Token expirado o inválido")
        }

        throw new Error(errorMessage)
      }

      const data = await response.json()
      console.log("✅ Recursos subidos exitosamente:", data)
      return data

    } catch (error) {
      console.error("❌ Error subiendo recursos:", error)
      throw error
    }
  }

  // Obtener recursos de un módulo
  static async getModuleResources(moduleId) {
    try {
      console.log("📥 Obteniendo recursos del módulo:", moduleId)

      const data = await authenticatedRequest(`/api/admin/modules/${moduleId}/resources`)

      console.log("✅ Recursos obtenidos exitosamente")
      return data.resources || data || []

    } catch (error) {
      console.error("❌ Error obteniendo recursos:", error)
      throw error
    }
  }

  // Eliminar un recurso específico
  static async deleteModuleResource(resourceId) {
    try {
      console.log("🗑️ Eliminando recurso:", resourceId)

      const data = await authenticatedRequest(`/api/admin/resources/${resourceId}`, {
        method: 'DELETE',
      })

      console.log("✅ Recurso eliminado exitosamente")
      return data

    } catch (error) {
      console.error("❌ Error eliminando recurso:", error)
      throw error
    }
  }
  static async downloadModuleResource(moduleId, filename, originalName) {
    try {
      console.log("⬇️ Descargando recurso:", filename)

      const token = localStorage.getItem("token")
      if (!token) throw new Error("No hay token de autenticación")

      const response = await fetch(`${API_BASE_URL}/api/admin/resources/${moduleId}/download/${filename}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-api-key': API_KEY,
        },
      })

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("token")
          localStorage.removeItem("refreshToken")
          window.location.href = "/login"
          throw new Error("Token expirado o inválido")
        }
        throw new Error(`Error al descargar archivo: ${response.status}`)
      }

      // Convertir la respuesta a blob
      const blob = await response.blob()

      // Crear URL temporal para la descarga
      const url = window.URL.createObjectURL(blob)

      // Crear elemento <a> temporal para forzar la descarga
      const link = document.createElement('a')
      link.href = url
      link.download = originalName || filename
      document.body.appendChild(link)
      link.click()

      // Limpiar
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      console.log("✅ Recurso descargado exitosamente")
    } catch (error) {
      console.error("❌ Error descargando recurso:", error)
      throw error
    }
  }

}

// Crear instancia del servicio
export const courseStructureService = CourseStructureService
export default CourseStructureService
