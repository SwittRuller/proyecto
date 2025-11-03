import { useState, useEffect } from "react"
import { X, Save } from "lucide-react"
import { limitAndValidate, validateTextFields } from "../utils/formFieldRules.js" 
// ⬆ ajusta el path si este archivo no está en /components

/* ========= CSS embebido (inyectado una sola vez) ========= */
const MODAL_CSS = `
:root{
  --brand:#0f5fb8;
  --text:#111827;
  --muted:#6b7280;
  --border:#e5e7eb;
  --bg:#ffffff;
}

/* Utilidades si no usas Tailwind */
.w-4{ width:1rem; } .h-4{ height:1rem; }
.w-5{ width:1.25rem; } .h-5{ height:1.25rem; }

.modal-overlay{
  position:fixed; inset:0; z-index:1000;
  background:rgba(17,24,39,.55);
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
  display:flex; align-items:center; justify-content:center;
  padding:16px;
  animation:overlayIn .16s ease-out;
}
@keyframes overlayIn{ from{opacity:0} to{opacity:1} }

.modal-content{
  background:var(--bg);
  color:var(--text);
  width:min(720px, 100%);
  max-height:85vh;
  overflow:auto;
  border:1px solid var(--border);
  border-radius:16px;
  box-shadow:0 20px 60px rgba(0,0,0,.18);
  animation:scaleIn .16s ease-out;
}
@keyframes scaleIn{
  from{ transform:translateY(6px) scale(.98); opacity:.85 }
  to{ transform:none; opacity:1 }
}

/* Sheet en móvil */
@media (max-width:640px){
  .modal-overlay{ align-items:flex-end; }
  .modal-content{
    width:100%; max-height:92vh;
    border-radius:16px 16px 0 0;
    margin:0; position:fixed; left:0; right:0; bottom:0;
  }
}

/* Header */
.modal-header{
  position:sticky; top:0; z-index:1;
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:14px 16px;
  background:#fff; border-bottom:1px solid var(--border);
  border-radius:16px 16px 0 0;
}
.modal-header h2{
  margin:0;
  font-size:clamp(18px,2vw,20px);
  font-weight:800; color:var(--brand);
}
.modal-close{
  appearance:none; border:none; background:transparent;
  padding:8px; border-radius:10px; cursor:pointer;
  transition:background .15s ease, transform .1s ease;
}
.modal-close:hover{ background:#f3f4f6; }
.modal-close:active{ transform:scale(.98); }

/* Formulario */
.structure-form{
  display:grid; gap:14px;
  padding:16px;
}
.form-group{ display:flex; flex-direction:column; gap:6px; }
.form-group label{
  font-weight:700; font-size:.95rem; color:#374151;
}
.form-group input[type="text"],
.form-group input[type="number"],
.form-group textarea{
  width:100%; box-sizing:border-box;
  border:2px solid var(--border);
  border-radius:10px;
  padding:10px 12px;
  font-size:.95rem; color:var(--text);
  transition:border-color .15s, box-shadow .15s, background .15s;
  background:#fff;
}
.form-group textarea{ resize:vertical; min-height:90px; }
.form-group input[type="text"]:focus,
.form-group input[type="number"]:focus,
.form-group textarea:focus{
  outline:none;
  border-color:var(--brand);
  box-shadow:0 0 0 3px rgba(15,95,184,.12);
}
.input-error{
  border-color:#ef4444 !important;
  box-shadow:0 0 0 3px rgba(239,68,68,.12) !important;
}
.error-text{
  color:#b91c1c; font-weight:700; font-size:.825rem;
}

/* Contador + error en una misma fila */
.field-footer-row{
  display:flex;
  justify-content:space-between;
  align-items:flex-start;
  margin-top:4px;
  min-height:18px;
  font-size:12px;
  line-height:1.2;
}
.char-count{
  margin-left:auto;
  color:#6b7280;
  font-size:12px;
  line-height:1.2;
  font-variant-numeric:tabular-nums;
}

/* Checkbox */
.checkbox-group{ margin-top:4px; }
.checkbox-label{ display:flex; align-items:center; gap:10px; user-select:none; }
.checkbox-label input{
  width:18px; height:18px; accent-color:var(--brand);
}
.checkbox-text{ font-weight:700; color:var(--text); }

/* Actions sticky */
.form-actions{
  position:sticky; bottom:0; z-index:1;
  display:flex; justify-content:flex-end; gap:10px;
  padding:12px 16px; margin-top:4px;
  background:#fff; border-top:1px solid #f3f4f6;
  border-radius:0 0 16px 16px;
}
.btn-cancel, .btn-submit{
  appearance:none; border:0; border-radius:10px;
  padding:10px 14px; font-weight:800; font-size:.95rem;
  cursor:pointer; display:inline-flex; align-items:center; gap:8px;
  transition:transform .1s ease, box-shadow .15s ease, background .15s ease, opacity .15s ease;
}
.btn-cancel{ background:#f3f4f6; color:var(--text); }
.btn-cancel:hover{ background:#e5e7eb; }
.btn-submit{ background:var(--brand); color:#fff; }
.btn-submit:hover{ background:#0d4a8f; box-shadow:0 10px 20px rgba(15,95,184,.25); transform:translateY(-1px); }
.btn-submit:disabled, .btn-cancel:disabled{ opacity:.6; cursor:not-allowed; box-shadow:none; transform:none; }

/* Spinner */
.spinner{
  width:16px; height:16px;
  border:2px solid #fff; border-right-color:transparent;
  border-radius:999px; animation:spin .8s linear infinite;
}
@keyframes spin{ to{ transform:rotate(360deg) } }

/* Scrollbar (opc) */
.modal-content::-webkit-scrollbar{ width:10px; }
.modal-content::-webkit-scrollbar-thumb{ background:#d1d5db; border-radius:999px; }
.modal-content::-webkit-scrollbar-thumb:hover{ background:#9ca3af; }

/* Reduce motion */
@media (prefers-reduced-motion:reduce){
  .modal-overlay, .modal-content{ animation:none !important; }
  .btn-submit:hover{ transform:none; box-shadow:none; }
}
`

function injectModalStylesOnce(){
  if (typeof document === "undefined") return
  if (document.getElementById("structure-form-modal-styles")) return
  const s = document.createElement("style")
  s.id = "structure-form-modal-styles"
  s.textContent = MODAL_CSS
  document.head.appendChild(s)
}
/* ========================================================= */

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
    objetivos: "",
    utmcoins_recompensa: 20, // solo para tarea
  })

  const [formErrors, setFormErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { injectModalStylesOnce() }, [])

  // Al abrir el modal, popular datos existentes
  useEffect(() => {
    if (isOpen) {
      setFormData((prev) => ({
        ...prev,
        nombre: selectedItem?.nombre || "",
        descripcion: selectedItem?.descripcion || "",
        activo: selectedItem?.activo !== false,
        objetivos: selectedItem?.objetivos || "",
        utmcoins_recompensa:
          itemType === "tarea"
            ? (
                Number.isFinite(Number(selectedItem?.utmcoins_recompensa))
                  ? Number(selectedItem.utmcoins_recompensa)
                  : 20
              )
            : 20,
      }))
      setFormErrors({})
    }
  }, [isOpen, selectedItem, itemType])

  // Manejo de cambios con límites centralizados
  const handleFormChange = (field, rawValue) => {
    // Campos de texto limitados: nombre y descripcion
    if (field === "nombre" || field === "descripcion") {
      const { value, error } = limitAndValidate(field, rawValue)
      setFormData((prev) => ({ ...prev, [field]: value }))
      setFormErrors((prev) => ({ ...prev, [field]: error || "" }))
      return
    }

    // Recompensa UTMCoins (sólo tarea)
    if (field === "utmcoins_recompensa") {
      setFormData((prev) => ({ ...prev, [field]: rawValue }))
      // validación básica en vivo
      const v = Number(rawValue)
      setFormErrors((prev) => ({
        ...prev,
        utmcoins_recompensa:
          !Number.isFinite(v) || v < 0
            ? "La recompensa debe ser un número mayor o igual a 0"
            : "",
      }))
      return
    }

    // Checkbox activo + objetivos libre
    setFormData((prev) => ({ ...prev, [field]: rawValue }))
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: "" }))
    }
  }

  // Validación completa al enviar
  const validateForm = () => {
    // 1. usar helper global para nombre/descripcion
    const baseErrors = validateTextFields({
      nombre: formData.nombre,
      descripcion: formData.descripcion,
    })

    // 2. validar recompensa solo si es tarea
    if (itemType === "tarea") {
      const v = Number(formData.utmcoins_recompensa)
      if (!Number.isFinite(v) || v < 0) {
        baseErrors.utmcoins_recompensa = "La recompensa debe ser un número mayor o igual a 0"
      }
    }

    setFormErrors(baseErrors)
    return Object.keys(baseErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validateForm()) return
    setSubmitting(true)
    try {
      // armar payload limpio
      const payload = { ...formData }

      if (itemType === "tarea") {
        payload.utmcoins_recompensa = Math.max(
          0,
          parseInt(formData.utmcoins_recompensa ?? 0, 10) || 0
        )
      } else {
        delete payload.utmcoins_recompensa
      }

      await onSubmit(payload)
    } catch (error) {
      console.error("Error en formulario:", error)
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  const title =
    (selectedItem ? "Editar " : "Agregar ") +
    itemType.charAt(0).toUpperCase() +
    itemType.slice(1)

  return (
    <div className="modal-overlay" onClick={onClose} aria-hidden>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sfm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="sfm-title">{title}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="structure-form">
          {/* ===== NOMBRE ===== */}
          <div className="form-group">
            <label htmlFor="nombre">Nombre *</label>
            <input
              type="text"
              id="nombre"
              value={formData.nombre}
              onChange={(e) => handleFormChange("nombre", e.target.value)}
              placeholder={`Nombre del ${itemType}`}
              className={formErrors.nombre ? "input-error" : ""}
              maxLength={40}
              autoFocus
            />
            <div className="field-footer-row">
              {formErrors.nombre && <div className="error-text">{formErrors.nombre}</div>}
              <small className="char-count">
                {(formData.nombre?.length || 0)}/40
              </small>
            </div>
          </div>

          {/* ===== DESCRIPCIÓN ===== */}
          <div className="form-group">
            <label htmlFor="descripcion">Descripción *</label>
            <textarea
              id="descripcion"
              value={formData.descripcion}
              onChange={(e) => handleFormChange("descripcion", e.target.value)}
              placeholder={`Descripción del ${itemType}`}
              rows={3}
              className={formErrors.descripcion ? "input-error" : ""}
              maxLength={100}
            />
            <div className="field-footer-row">
              {formErrors.descripcion && (
                <div className="error-text">{formErrors.descripcion}</div>
              )}
              <small className="char-count">
                {(formData.descripcion?.length || 0)}/100
              </small>
            </div>
          </div>

          {/* ===== OBJETIVOS (libre, sin contador) ===== */}
          <div className="form-group">
            <label htmlFor="objetivos">Objetivos</label>
            <textarea
              id="objetivos"
              value={formData.objetivos}
              onChange={(e) => handleFormChange("objetivos", e.target.value)}
              placeholder="Objetivos de aprendizaje"
              rows={3}
            />
          </div>

          {/* ===== UTMCOINS SOLO SI ES TAREA ===== */}
          {itemType === "tarea" && (
            <div className="form-group">
              <label htmlFor="utmcoins_recompensa">UTMCoins por completarla</label>
              <input
                type="number"
                id="utmcoins_recompensa"
                min={0}
                step={1}
                value={formData.utmcoins_recompensa}
                onChange={(e) => handleFormChange("utmcoins_recompensa", e.target.value)}
                className={formErrors.utmcoins_recompensa ? "input-error" : ""}
                placeholder="Ej: 20"
              />
              {formErrors.utmcoins_recompensa && (
                <div className="error-text">{formErrors.utmcoins_recompensa}</div>
              )}
            </div>
          )}

          {/* ===== ACTIVO ===== */}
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

          {/* ===== ACCIONES ===== */}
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
