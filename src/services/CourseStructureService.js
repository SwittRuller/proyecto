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

  static toAbsoluteUrl = (url) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) return url;
    // si viene como "/uploads/...", anteponer API_BASE_URL
    return `${API_BASE_URL}${url}`;
  };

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
  static async uploadStructureResources(estructuraId, files, isActive = true) {
    try {
      console.log("📤 Subiendo recursos al módulo:", estructuraId, "Archivos:", files.length)

      const formData = new FormData()

      // Agregar archivos
      files.forEach((file, index) => {
        formData.append("files", file)
      })

      // ✅ Agregar campo 'activo' al formData
      formData.append("activo", isActive ? "true" : "false")

      const token = localStorage.getItem("token")
      if (!token) throw new Error("No hay token de autenticación")

      const response = await fetch(`${API_BASE_URL}/api/admin/estructura/${estructuraId}/resources`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": API_KEY
        },
        body: formData,
      })

      if (!response.ok) {
        let errorMessage = `Error ${response.status}: ${response.statusText}`
        try {
          const errorText = await response.text()
          try {
            const json = JSON.parse(errorText)
            errorMessage = json.message || json.error || errorMessage
          } catch {
            errorMessage = errorText || errorMessage
          }
        } catch (e) {
          console.error("❌ No se pudo leer el error:", e)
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

  static async toggleResourceActivo(resourceId, isActive) {
    try {
      console.log(`🔄 Actualizando estado 'activo' de recurso ${resourceId} a ${isActive}`)
      const data = await authenticatedRequest(`/api/admin/resources/${resourceId}/activo`, {
        method: 'PUT',
        body: JSON.stringify({ activo: isActive }),
      })
      console.log("✅ Estado actualizado")
      return data
    } catch (error) {
      console.error("❌ Error actualizando estado activo:", error)
      throw error
    }
  }

  // Obtener recursos de un módulo
  static async getStructureResources(estructuraId) {
    try {
      console.log("📥 Obteniendo recursos del elemento:", estructuraId)

      const data = await authenticatedRequest(`/api/admin/estructura/${estructuraId}/resources`)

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

  static async viewModuleResource(estructuraId, filename) {
    try {
      const url = `${API_BASE_URL}/api/admin/resources/${estructuraId}/view/${filename}`
      return url;
    } catch (error) {
      console.error("❌ Error visualizando recurso:", error)
      throw error
    }
  }

  //Funciones para preguntas test

  /** Crear una pregunta (manual o IA) */
  static async createQuestion(questionData) {
    const {
      estructura_id,
      media_file,
      media_type,
      media_alt,
      media_caption,
      ...payload
    } = questionData;

    const token = localStorage.getItem("token");
    const url = `${API_BASE_URL}/api/admin/structure/${estructura_id}/questions`;

    // Logs útiles
    console.log("[Service.createQuestion] hasFile:", !!media_file, "media_type:", media_type);

    try {
      // === Con archivo → multipart/form-data (NO poner Content-Type)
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
        form.append("ia", String(payload.ia ?? false));

        if (media_type) form.append("media_type", media_type);
        if (media_alt != null) form.append("media_alt", media_alt);
        if (media_caption != null) form.append("media_caption", media_caption);
        // importante: incluir nombre explícito
        form.append("media_file", media_file, media_file.name);

        console.log("[Service.createQuestion] Enviando multipart con archivo:", {
          name: media_file.name, type: media_file.type, size: media_file.size
        });

        const response = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "x-api-key": API_KEY
            // ⛔ NO Content-Type aquí, el navegador lo setea con boundary
          },
          body: form
        });

        if (!response.ok) {
          const txt = await response.text().catch(() => "");
          throw new Error(`HTTP ${response.status}${txt ? ` - ${txt}` : ""}`);
        }
        const ct = response.headers.get("content-type") || "";
        return ct.includes("application/json") ? response.json() : response.text();
      }

      // === Sin archivo → JSON
      console.log("[Service.createQuestion] Enviando JSON (sin archivo).");
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const txt = await response.text().catch(() => "");
        throw new Error(`HTTP ${response.status}${txt ? ` - ${txt}` : ""}`);
      }
      const ct = response.headers.get("content-type") || "";
      return ct.includes("application/json") ? response.json() : response.text();
    } catch (error) {
      console.error("Error en CourseStructureService.createQuestion:", error);
      throw error;
    }
  }

  /** Crear un juego (manual o IA) */
  static async createGame(gameData) {
    const { estructura_id, ...payload } = gameData
    try {
      console.log("➕ Creando juego en estructura:", estructura_id, payload)
      const data = await authenticatedRequest(
        `/api/admin/structure/${estructura_id}/games`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      )
      console.log("✅ Juego creado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error creando juego:", error)
      throw error
    }
  }

  // Eliminar pregunta
  static async deleteQuestion(questionId) {
    try {
      console.log("🗑️ Eliminando pregunta:", questionId)
      const data = await authenticatedRequest(`/api/admin/questions/${questionId}`, {
        method: "DELETE",
      })
      console.log("✅ Pregunta eliminada exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error eliminando pregunta:", error)
      throw error
    }
  }

  // Eliminar juego
  static async deleteGame(gameId) {
    try {
      console.log("🗑️ Eliminando juego:", gameId)
      const data = await authenticatedRequest(`/api/admin/games/${gameId}`, {
        method: "DELETE",
      })
      console.log("✅ Juego eliminado exitosamente")
      return data
    } catch (error) {
      console.error("❌ Error eliminando juego:", error)
      throw error
    }
  }

  // === NUEVOS MÉTODOS PARA PREGUNTAS ===

  static async updateQuestion(questionId, data) {
    const {
      media_file,
      media_type,
      media_alt,
      media_caption,
      remove_media,
      ...payload
    } = data;

    const token = localStorage.getItem("token");
    const url = `${API_BASE_URL}/api/admin/questions/${questionId}`;

    // Con archivo nuevo → multipart
    if (media_file && typeof window !== "undefined") {
      const form = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v === undefined || v === null) return;
        if (k === "opciones" || k === "respuesta_correcta") {
          form.append(k, JSON.stringify(v));
        } else {
          form.append(k, String(v));
        }
      });
      if (media_type) form.append("media_type", media_type);
      if (media_alt != null) form.append("media_alt", media_alt);
      if (media_caption != null) form.append("media_caption", media_caption);
      if (remove_media != null) form.append("remove_media", String(remove_media));
      form.append("media_file", media_file, media_file.name);

      const resp = await fetch(url, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "x-api-key": API_KEY,
        },
        body: form
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return resp.json();
    }

    // Sin archivo → JSON (puede traer remove_media: true)
    const resp = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ...payload, remove_media })
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  // === NUEVOS MÉTODOS PARA JUEGOS ===

  static async updateGame(gameId, gameData) {
    console.log("🔄 Actualizando juego:", gameId, gameData)
    const data = await authenticatedRequest(`/api/admin/games/${gameId}`, {
      method: "PUT",
      body: JSON.stringify(gameData),
    })
    console.log("✅ Juego actualizado exitosamente")
    return data
  }

}

// Crear instancia del servicio
export const courseStructureService = CourseStructureService
export default CourseStructureService
