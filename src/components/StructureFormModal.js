import { useState, useEffect } from "react"
import { X, Save } from "lucide-react"

const StructureFormModal = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  selectedItem, 
  itemType, 
  selectedParent 
}) => {
  const [formData, setFormData] = useState({
    nombre: "",
    descripcion: "",
    activo: true,
    duracion_estimada: "",
    objetivos: "",
  })
  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // useEffect para actualizar el formulario cuando cambian selectedItem o isOpen
  useEffect(() => {
    if (isOpen) {
      setFormData({
        nombre: selectedItem?.nombre || "",
        descripcion: selectedItem?.descripcion || "",
        activo: selectedItem?.activo !== false,
        duracion_estimada: selectedItem?.duracion_estimada || "",
        objetivos: selectedItem?.objetivos || "",
      })
      setFormErrors({}) // Limpiar errores al abrir modal
    }
  }, [isOpen, selectedItem])

  const handleFormChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (formErrors[field]) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: null,
      }))
    }
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.nombre.trim()) {
      errors.nombre = "El nombre es requerido"
    }
    if (!formData.descripcion.trim()) {
      errors.descripcion = "La descripción es requerida"
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return

    setSubmitting(true)
    try {
      await onSubmit(formData)
    } catch (error) {
      console.error("Error en formulario:", error)
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            {selectedItem ? "Editar" : "Agregar"} {itemType.charAt(0).toUpperCase() + itemType.slice(1)}
          </h2>
          <button className="modal-close" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="structure-form">
          <div className="form-group">
            <label htmlFor="nombre">Nombre *</label>
            <input
              type="text"
              id="nombre"
              value={formData.nombre}
              onChange={(e) => handleFormChange("nombre", e.target.value)}
              placeholder={`Nombre del ${itemType}`}
              className={formErrors.nombre ? "input-error" : ""}
            />
            {formErrors.nombre && <div className="error-text">{formErrors.nombre}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="descripcion">Descripción *</label>
            <textarea
              id="descripcion"
              value={formData.descripcion}
              onChange={(e) => handleFormChange("descripcion", e.target.value)}
              placeholder={`Descripción del ${itemType}`}
              rows="3"
              className={formErrors.descripcion ? "input-error" : ""}
            />
            {formErrors.descripcion && <div className="error-text">{formErrors.descripcion}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="duracion_estimada">Duración Estimada</label>
            <input
              type="text"
              id="duracion_estimada"
              value={formData.duracion_estimada}
              onChange={(e) => handleFormChange("duracion_estimada", e.target.value)}
              placeholder="Ej: 2 horas, 30 minutos"
            />
          </div>

          <div className="form-group">
            <label htmlFor="objetivos">Objetivos</label>
            <textarea
              id="objetivos"
              value={formData.objetivos}
              onChange={(e) => handleFormChange("objetivos", e.target.value)}
              placeholder="Objetivos de aprendizaje"
              rows="3"
            />
          </div>

          <div className="form-group checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formData.activo}
                onChange={(e) => handleFormChange("activo", e.target.checked)}
              />
              <span className="checkbox-text">Activo</span>
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-submit" disabled={submitting}>
              {submitting ? (
                <>
                  <div className="spinner" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {selectedItem ? "Actualizar" : "Crear"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default StructureFormModal

