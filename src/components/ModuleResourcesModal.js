import { useState, useEffect } from "react"
import {
    X,
    Upload,
    FileText,
    Video,
    Presentation,
    Download,
    Trash2,
    AlertCircle,
    Eye,
    Users,
    Lock,
    GripVertical,
    CheckCircle2,
    XCircle
} from "lucide-react"
import { useCourseStructure } from "../context/CourseStructureContext"

const ALLOWED_FILE_TYPES = {
    "application/pdf": { ext: "pdf", icon: FileText, color: "#dc2626" },
    "video/mp4": { ext: "mp4", icon: Video, color: "#2563eb" },
    "video/avi": { ext: "avi", icon: Video, color: "#2563eb" },
    "video/mov": { ext: "mov", icon: Video, color: "#2563eb" },
    "video/wmv": { ext: "wmv", icon: Video, color: "#2563eb" },
    "application/vnd.ms-powerpoint": { ext: "ppt", icon: Presentation, color: "#ea580c" },
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
        ext: "pptx",
        icon: Presentation,
        color: "#ea580c",
    },
}

const maxFileSize = 100 * 1024 * 1024

const ModuleResourcesModal = ({
    isOpen,
    onClose,
    selectedItem,
    onUploadResources,
    onGetStructureResources,
    onDeleteResource,
    onViewResource,
}) => {
    const [selectedFiles, setSelectedFiles] = useState([])
    const [uploadingFiles, setUploadingFiles] = useState(false)
    const [moduleResources, setModuleResources] = useState([])
    const [loadingResources, setLoadingResources] = useState(false)
    const [draggedResource, setDraggedResource] = useState(null)
    const [dropZoneActive, setDropZoneActive] = useState({ public: false, private: false })
    const [uploadVisibility, setUploadVisibility] = useState(true) // true = visible, false = privado

    const { downloadModuleResource, toggleResourceActivo } = useCourseStructure()

    const handleToggleActivo = async (resourceId, newValue) => {
        try {
            await toggleResourceActivo(resourceId, newValue)
            setModuleResources((prev) =>
                prev.map((res) =>
                    res.id === resourceId ? { ...res, activo: newValue } : res
                )
            )
        } catch (err) {
            console.error("❌ Error al cambiar estado activo:", err)
            alert("No se pudo actualizar el estado del recurso.")
        }
    }

    useEffect(() => {
        if (isOpen && selectedItem) {
            loadResources()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, selectedItem])

    const loadResources = async () => {
        setLoadingResources(true)
        try {
            const resources = await onGetStructureResources(selectedItem.id)
            setModuleResources(resources)
        } catch (err) {
            console.error("❌ Error cargando recursos:", err)
        } finally {
            setLoadingResources(false)
        }
    }

    const handleFileSelect = (e) => {
        const files = Array.from(e.target.files)
        const validFiles = []
        const invalidFiles = []
        const oversizedFiles = []

        files.forEach((file) => {
            if (!ALLOWED_FILE_TYPES[file.type]) {
                invalidFiles.push(file.name)
            } else if (file.size > maxFileSize) {
                oversizedFiles.push(`${file.name} (${formatFileSize(file.size)})`)
            } else {
                validFiles.push(file)
            }
        })

        let alertMessage = ""

        if (invalidFiles.length > 0) {
            alertMessage += `Archivos con tipo no válido: ${invalidFiles.join(", ")}\n\n`
        }

        if (oversizedFiles.length > 0) {
            alertMessage += `Archivos demasiado grandes (máximo ${formatMaxSizeText()}): ${oversizedFiles.join(", ")}\n\n`
        }

        if (alertMessage) {
            alertMessage += `Solo se permiten archivos PDF, videos (MP4, AVI, MOV, WMV) y presentaciones (PPT, PPTX) de máximo ${formatMaxSizeText()} cada uno.`
            alert(alertMessage)
        }

        setSelectedFiles((prev) => [...prev, ...validFiles])
    }

    const handleUploadResources = async () => {
        if (selectedFiles.length === 0) return

        setUploadingFiles(true)
        try {
            // Pasamos la visibilidad seleccionada junto con los archivos
            await onUploadResources(selectedItem.id, selectedFiles, uploadVisibility)
            setSelectedFiles([])

            const fileInput = document.getElementById("resource-files")
            if (fileInput) fileInput.value = ""

            await loadResources()
        } catch (err) {
            console.error("❌ Error subiendo recursos:", err)
        } finally {
            setUploadingFiles(false)
        }
    }

    const handleDeleteResource = async (resourceId) => {
        if (!window.confirm("¿Estás seguro de eliminar este recurso?")) return

        try {
            await onDeleteResource(resourceId)
            await loadResources()
        } catch (err) {
            console.error("❌ Error eliminando recurso:", err)
        }
    }

    const handleDownloadResource = async (resource) => {
        try {
            await downloadModuleResource(selectedItem.id, resource.nombre_archivo, resource.nombre_original)
        } catch (err) {
            console.error("❌ Error descargando recurso:", err)
            alert("Error al descargar el archivo")
        }
    }

    const getFileIcon = (mimeType) => {
        const fileInfo = ALLOWED_FILE_TYPES[mimeType]
        if (!fileInfo) return FileText
        return fileInfo.icon
    }

    const getFileColor = (mimeType) => {
        const fileInfo = ALLOWED_FILE_TYPES[mimeType]
        if (!fileInfo) return "#6b7280"
        return fileInfo.color
    }

    const formatFileSize = (bytes) => {
        if (bytes === 0) return "0 Bytes"
        const k = 1024
        const sizes = ["Bytes", "KB", "MB", "GB"]
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
    }

    const formatMaxSizeText = () => {
        const sizeInMB = maxFileSize / (1024 * 1024)
        return `${sizeInMB}MB`
    }

    const handleClose = () => {
        setSelectedFiles([])
        setModuleResources([])
        setDraggedResource(null)
        setDropZoneActive({ public: false, private: false })
        setUploadVisibility(true) // Reset to default
        onClose()
    }

    const handleDragStart = (e, resource) => {
        setDraggedResource(resource)
        e.dataTransfer.effectAllowed = "move"
    }

    const handleDragEnd = () => {
        setDraggedResource(null)
        setDropZoneActive({ public: false, private: false })
    }

    const handleDragOver = (e, zone) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        
        if (draggedResource) {
            if (zone === 'public' && !draggedResource.activo) {
                setDropZoneActive({ public: true, private: false })
            } else if (zone === 'private' && draggedResource.activo) {
                setDropZoneActive({ public: false, private: true })
            }
        }
    }

    const handleDragLeave = () => {
        setDropZoneActive({ public: false, private: false })
    }

    const handleDrop = async (e, targetActivo) => {
        e.preventDefault()
        setDropZoneActive({ public: false, private: false })
        
        if (!draggedResource || draggedResource.activo === targetActivo) return

        await handleToggleActivo(draggedResource.id, targetActivo)
        setDraggedResource(null)
    }

    const renderResourceCard = (resource) => {
        const IconComponent = getFileIcon(resource.tipo_contenido)
        const tipo = resource.tipo_contenido || ""
        const esPDF = tipo === "pdf"
        const esVideo = tipo === "video"
        const isDragging = draggedResource?.id === resource.id

        return (
            <div
                key={resource.id}
                className={`resource-card ${isDragging ? 'dragging' : ''}`}
                draggable
                onDragStart={(e) => handleDragStart(e, resource)}
                onDragEnd={handleDragEnd}
            >
                <div className="resource-drag-handle">
                    <GripVertical className="w-5 h-5 text-gray-400" />
                </div>
                
                <div className="resource-content">
                    <div className="resource-header">
                        <div className="resource-icon-wrapper">
                            <IconComponent
                                className="w-8 h-8"
                                style={{ color: getFileColor(tipo) }}
                            />
                            <div className={`resource-status ${resource.activo ? 'active' : 'inactive'}`}>
                                {resource.activo ? 
                                    <CheckCircle2 className="w-4 h-4 text-green-500" /> : 
                                    <XCircle className="w-4 h-4 text-gray-400" />
                                }
                            </div>
                        </div>
                        
                        <div className="resource-actions">
                            {(esPDF || esVideo) && (
                                <button
                                    onClick={async () => {
                                        try {
                                            const url = await onViewResource(resource.estructura_id, resource.nombre_archivo)
                                            if (url) {
                                                const safeURL = encodeURIComponent(url)
                                                const name = encodeURIComponent(resource.nombre_original || resource.titulo)
                                                window.open(`/visualizar?nombre=${name}&url=${safeURL}`, "_blank")
                                            }
                                        } catch (err) {
                                            console.error("❌ No se pudo abrir el recurso:", err)
                                        }
                                    }}
                                    className="action-btn view-btn"
                                    title="Ver recurso"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>
                            )}
                            <button 
                                onClick={() => handleDownloadResource(resource)} 
                                className="action-btn download-btn" 
                                title="Descargar"
                            >
                                <Download className="w-4 h-4" />
                            </button>
                            <button 
                                onClick={() => handleDeleteResource(resource.id)} 
                                className="action-btn delete-btn" 
                                title="Eliminar"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className="resource-info">
                        <h4 className="resource-title">{resource.titulo}</h4>
                        <div className="resource-meta">
                            <span className="resource-size">{formatFileSize(resource.tamaño_archivo)}</span>
                            <span className="resource-date">
                                {new Date(resource.fecha_subida).toLocaleDateString()}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    if (!isOpen) return null

    const publicResources = moduleResources.filter(res => res.activo)
    const privateResources = moduleResources.filter(res => !res.activo)

    return (
        <div className="modal-overlay" onClick={handleClose}>
            <div className="modal-content resources-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title-section">
                        <h2>Recursos de: {selectedItem?.nombre}</h2>
                        <span className="module-type-badge">{selectedItem?.tipo?.toUpperCase()}</span>
                    </div>
                    <button className="modal-close" onClick={handleClose}>
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="resources-content">
                    {/* Sección de subida de archivos */}
                    <div className="upload-section">
                        <div className="section-header">
                            <Upload className="w-5 h-5" />
                            <h3>Subir Nuevos Recursos</h3>
                        </div>
                        
                        <div className="file-types-info">
                            <AlertCircle className="w-4 h-4 text-amber-500" />
                            <span>
                                Formatos permitidos: PDF, Videos (MP4, AVI, MOV, WMV), Presentaciones (PPT, PPTX). 
                                Tamaño máximo: <strong>{formatMaxSizeText()}</strong> por archivo.
                            </span>
                        </div>

                        <div className="file-input-container">
                            {/* Selector de visibilidad */}
                            <div className="visibility-selector">
                                <label className="visibility-label">
                                    <span>Los archivos se subirán como:</span>
                                </label>
                                <div className="visibility-options">
                                    <label className={`visibility-option ${uploadVisibility ? 'selected' : ''}`}>
                                        <input
                                            type="radio"
                                            name="visibility"
                                            checked={uploadVisibility === true}
                                            onChange={() => setUploadVisibility(true)}
                                            className="visibility-radio"
                                        />
                                        <Users className="w-4 h-4 text-green-600" />
                                        <span>Visible para estudiantes</span>
                                    </label>
                                    <label className={`visibility-option ${!uploadVisibility ? 'selected' : ''}`}>
                                        <input
                                            type="radio"
                                            name="visibility"
                                            checked={uploadVisibility === false}
                                            onChange={() => setUploadVisibility(false)}
                                            className="visibility-radio"
                                        />
                                        <Lock className="w-4 h-4 text-gray-600" />
                                        <span>Solo para instructores</span>
                                    </label>
                                </div>
                            </div>

                            <input
                                type="file"
                                id="resource-files"
                                multiple
                                accept=".pdf,.mp4,.avi,.mov,.wmv,.ppt,.pptx"
                                onChange={handleFileSelect}
                                className="file-input"
                            />
                            <label htmlFor="resource-files" className="file-input-label">
                                <Upload className="w-5 h-5" />
                                Seleccionar Archivos
                            </label>
                            
                            <div
                                onDrop={(e) => {
                                    e.preventDefault()
                                    const files = Array.from(e.dataTransfer.files)
                                    handleFileSelect({ target: { files } })
                                }}
                                onDragOver={(e) => e.preventDefault()}
                                className="drag-drop-zone"
                            >
                                <Upload className="w-8 h-8 text-gray-400" />
                                <p>Arrastra y suelta archivos aquí</p>
                                <p className="text-sm text-gray-500">o haz clic en "Seleccionar Archivos"</p>
                                <div className="drop-zone-visibility">
                                    {uploadVisibility ? (
                                        <div className="visibility-indicator public">
                                            <Users className="w-4 h-4" />
                                            <span>Se subirán como visibles para estudiantes</span>
                                        </div>
                                    ) : (
                                        <div className="visibility-indicator private">
                                            <Lock className="w-4 h-4" />
                                            <span>Se subirán como solo para instructores</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Archivos seleccionados */}
                        {selectedFiles.length > 0 && (
                            <div className="selected-files">
                                <h4>Archivos listos para subir ({selectedFiles.length})</h4>
                                <div className="files-list">
                                    {selectedFiles.map((file, index) => {
                                        const IconComponent = getFileIcon(file.type)
                                        return (
                                            <div key={index} className="file-item">
                                                <IconComponent 
                                                    className="w-6 h-6" 
                                                    style={{ color: getFileColor(file.type) }} 
                                                />
                                                <div className="file-info">
                                                    <span className="file-name">{file.name}</span>
                                                    <span className="file-size">{formatFileSize(file.size)}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedFiles((files) => files.filter((_, i) => i !== index))}
                                                    className="remove-file-btn"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )
                                    })}
                                </div>
                                <button 
                                    onClick={handleUploadResources} 
                                    disabled={uploadingFiles} 
                                    className="upload-btn"
                                >
                                    {uploadingFiles ? (
                                        <>
                                            <div className="spinner" />
                                            Subiendo archivos...
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-4 h-4" />
                                            Subir {selectedFiles.length} archivo{selectedFiles.length > 1 ? 's' : ''} 
                                            {uploadVisibility ? ' (visible)' : ' (privado)'}
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sección de recursos existentes */}
                    <div className="existing-resources">
                        <div className="section-header">
                            <FileText className="w-5 h-5" />
                            <h3>Gestionar Recursos Existentes</h3>
                            {moduleResources.length > 0 && (
                                <span className="resources-count">
                                    {moduleResources.length} recurso{moduleResources.length > 1 ? 's' : ''}
                                </span>
                            )}
                        </div>

                        {loadingResources ? (
                            <div className="loading-resources">
                                <div className="spinner large" />
                                <span>Cargando recursos...</span>
                            </div>
                        ) : moduleResources.length === 0 ? (
                            <div className="no-resources">
                                <FileText className="w-16 h-16 text-gray-300" />
                                <h4>No hay recursos</h4>
                                <p>Sube el primer recurso para este módulo</p>
                            </div>
                        ) : (
                            <div className="resources-management">
                                <div className="drag-drop-info">
                                    <GripVertical className="w-4 h-4 text-gray-400" />
                                    <span>Arrastra los recursos entre columnas para cambiar su visibilidad</span>
                                </div>
                                
                                <div className="resources-columns">
                                    {/* Columna de recursos públicos */}
                                    <div
                                        className={`resources-column public ${dropZoneActive.public ? 'drop-active' : ''}`}
                                        onDrop={(e) => handleDrop(e, true)}
                                        onDragOver={(e) => handleDragOver(e, 'public')}
                                        onDragLeave={handleDragLeave}
                                    >
                                        <div className="column-header">
                                            <div className="column-title">
                                                <Users className="w-5 h-5 text-green-600" />
                                                <h4>Visible para Estudiantes</h4>
                                            </div>
                                            <span className="column-count">{publicResources.length}</span>
                                        </div>
                                        
                                        <div className="resources-list">
                                            {publicResources.length === 0 ? (
                                                <div className="empty-column">
                                                    <Users className="w-12 h-12 text-gray-300" />
                                                    <p>Arrastra recursos aquí para hacerlos visibles a los estudiantes</p>
                                                </div>
                                            ) : (
                                                publicResources.map((resource) => renderResourceCard(resource))
                                            )}
                                        </div>
                                    </div>

                                    {/* Columna de recursos privados */}
                                    <div
                                        className={`resources-column private ${dropZoneActive.private ? 'drop-active' : ''}`}
                                        onDrop={(e) => handleDrop(e, false)}
                                        onDragOver={(e) => handleDragOver(e, 'private')}
                                        onDragLeave={handleDragLeave}
                                    >
                                        <div className="column-header">
                                            <div className="column-title">
                                                <Lock className="w-5 h-5 text-gray-600" />
                                                <h4>Solo para Instructores</h4>
                                            </div>
                                            <span className="column-count">{privateResources.length}</span>
                                        </div>
                                        
                                        <div className="resources-list">
                                            {privateResources.length === 0 ? (
                                                <div className="empty-column">
                                                    <Lock className="w-12 h-12 text-gray-300" />
                                                    <p>Arrastra recursos aquí para mantenerlos privados</p>
                                                </div>
                                            ) : (
                                                privateResources.map((resource) => renderResourceCard(resource))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <style >{`
                .modal-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.6);
                    backdrop-filter: blur(4px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    z-index: 1000;
                    padding: 1rem;
                }

                .modal-content {
                    background: white;
                    border-radius: 16px;
                    width: 100%;
                    max-width: 1200px;
                    max-height: 90vh;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                    display: flex;
                    flex-direction: column;
                }

                .modal-header {
                    padding: 1.5rem 2rem;
                    border-bottom: 1px solid #e5e7eb;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
                    border-radius: 16px 16px 0 0;
                }

                .modal-title-section {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                }

                .modal-title-section h2 {
                    margin: 0;
                    font-size: 1.5rem;
                    font-weight: 600;
                    color: #1f2937;
                }

                .module-type-badge {
                    background: #3b82f6;
                    color: white;
                    padding: 0.25rem 0.75rem;
                    border-radius: 9999px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    text-transform: uppercase;
                }

                .modal-close {
                    background: none;
                    border: none;
                    padding: 0.5rem;
                    border-radius: 8px;
                    color: #6b7280;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .modal-close:hover {
                    background: #f3f4f6;
                    color: #374151;
                }

                .resources-content {
                    flex: 1;
                    overflow-y: auto;
                    padding: 2rem;
                    display: flex;
                    flex-direction: column;
                    gap: 2rem;
                }

                .section-header {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    margin-bottom: 1rem;
                }

                .section-header h3 {
                    margin: 0;
                    font-size: 1.25rem;
                    font-weight: 600;
                    color: #1f2937;
                }

                .resources-count {
                    background: #e5e7eb;
                    color: #6b7280;
                    padding: 0.25rem 0.5rem;
                    border-radius: 6px;
                    font-size: 0.875rem;
                    font-weight: 500;
                    margin-left: auto;
                }

                .upload-section {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 1.5rem;
                }

                .file-types-info {
                    display: flex;
                    align-items: flex-start;
                    gap: 0.5rem;
                    background: #fef3c7;
                    border: 1px solid #f59e0b;
                    border-radius: 8px;
                    padding: 0.75rem;
                    margin-bottom: 1rem;
                    font-size: 0.875rem;
                    color: #92400e;
                    line-height: 1.4;
                }

                .file-input-container {
                    display: flex;
                    flex-direction: column;
                    gap: 1rem;
                }

                .visibility-selector {
                    background: white;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 1rem;
                }

                .visibility-label {
                    display: block;
                    margin-bottom: 0.75rem;
                    font-weight: 600;
                    color: #374151;
                    font-size: 0.875rem;
                }

                .visibility-options {
                    display: flex;
                    gap: 0.75rem;
                    flex-wrap: wrap;
                }

                .visibility-option {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.75rem 1rem;
                    border: 2px solid #e2e8f0;
                    border-radius: 8px;
                    cursor: pointer;
                    transition: all 0.2s;
                    background: #f8fafc;
                    flex: 1;
                    min-width: 180px;
                }

                .visibility-option:hover {
                    border-color: #cbd5e1;
                    background: #f1f5f9;
                }

                .visibility-option.selected {
                    border-color: #3b82f6;
                    background: #eff6ff;
                    color: #1e40af;
                }

                .visibility-radio {
                    display: none;
                }

                .drop-zone-visibility {
                    margin-top: 1rem;
                    padding-top: 1rem;
                    border-top: 1px solid #e2e8f0;
                }

                .visibility-indicator {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.5rem 1rem;
                    border-radius: 6px;
                    font-size: 0.875rem;
                    font-weight: 500;
                    justify-content: center;
                }

                .visibility-indicator.public {
                    background: #dcfce7;
                    color: #166534;
                    border: 1px solid #bbf7d0;
                }

                .visibility-indicator.private {
                    background: #f3f4f6;
                    color: #374151;
                    border: 1px solid #d1d5db;
                }

                .file-input {
                    display: none;
                }

                .file-input-label {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.5rem;
                    background: #3b82f6;
                    color: white;
                    padding: 0.75rem 1.5rem;
                    border-radius: 8px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s;
                    align-self: flex-start;
                }

                .file-input-label:hover {
                    background: #2563eb;
                    transform: translateY(-1px);
                }

                .drag-drop-zone {
                    border: 2px dashed #cbd5e1;
                    border-radius: 12px;
                    padding: 2rem;
                    text-align: center;
                    background: #f8fafc;
                    transition: all 0.3s;
                    cursor: pointer;
                }

                .drag-drop-zone:hover {
                    border-color: #3b82f6;
                    background: #eff6ff;
                }

                .drag-drop-zone p {
                    margin: 0.5rem 0;
                    color: #64748b;
                }

                .selected-files {
                    background: white;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 1rem;
                    margin-top: 1rem;
                }

                .selected-files h4 {
                    margin: 0 0 0.75rem 0;
                    font-size: 1rem;
                    font-weight: 600;
                    color: #1f2937;
                }

                .files-list {
                    display: flex;
                    flex-direction: column;
                    gap: 0.5rem;
                    margin-bottom: 1rem;
                }

                .file-item {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 0.75rem;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                }

                .file-info {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 0.25rem;
                }

                .file-name {
                    font-weight: 500;
                    color: #1f2937;
                    font-size: 0.875rem;
                }

                .file-size {
                    color: #6b7280;
                    font-size: 0.75rem;
                }

                .remove-file-btn {
                    background: none;
                    border: none;
                    color: #ef4444;
                    padding: 0.25rem;
                    border-radius: 4px;
                    cursor: pointer;
                    transition: all 0.2s;
                }

                .remove-file-btn:hover {
                    background: #fef2f2;
                }

                .upload-btn {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    background: #10b981;
                    color: white;
                    border: none;
                    padding: 0.75rem 1.5rem;
                    border-radius: 8px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s;
                    align-self: flex-start;
                }

                .upload-btn:hover:not(:disabled) {
                    background: #059669;
                    transform: translateY(-1px);
                }

                .upload-btn:disabled {
                    opacity: 0.7;
                    cursor: not-allowed;
                    transform: none;
                }

                .existing-resources {
                    background: white;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 1.5rem;
                }

                .loading-resources {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 1rem;
                    padding: 3rem;
                    color: #6b7280;
                }

                .no-resources {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 1rem;
                    padding: 3rem;
                    text-align: center;
                }

                .no-resources h4 {
                    margin: 0;
                    font-size: 1.125rem;
                    font-weight: 600;
                    color: #374151;
                }

                .no-resources p {
                    margin: 0;
                    color: #6b7280;
                }

                .drag-drop-info {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    margin-bottom: 1rem;
                    padding: 0.75rem;
                    background: #eff6ff;
                    border: 1px solid #bfdbfe;
                    border-radius: 8px;
                    font-size: 0.875rem;
                    color: #1e40af;
                }

                .resources-columns {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 1.5rem;
                    min-height: 400px;
                }

                .resources-column {
                    background: #f8fafc;
                    border: 2px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 1rem;
                    transition: all 0.3s ease;
                    min-height: 400px;
                    display: flex;
                    flex-direction: column;
                }

                .resources-column.public {
                    border-left: 4px solid #10b981;
                }

                .resources-column.private {
                    border-left: 4px solid #6b7280;
                }

                .resources-column.drop-active {
                    border-color: #3b82f6;
                    background: #eff6ff;
                    transform: scale(1.02);
                    box-shadow: 0 8px 25px -8px rgba(59, 130, 246, 0.3);
                }

                .column-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 1rem;
                    padding-bottom: 0.75rem;
                    border-bottom: 1px solid #e2e8f0;
                }

                .column-title {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                }

                .column-title h4 {
                    margin: 0;
                    font-size: 1rem;
                    font-weight: 600;
                    color: #1f2937;
                }

                .column-count {
                    background: white;
                    color: #6b7280;
                    padding: 0.25rem 0.5rem;
                    border-radius: 12px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    border: 1px solid #e2e8f0;
                }

                .resources-list {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 0.75rem;
                    overflow-y: auto;
                }

                .empty-column {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 1rem;
                    padding: 2rem;
                    text-align: center;
                    color: #6b7280;
                    height: 100%;
                    min-height: 200px;
                }

                .empty-column p {
                    margin: 0;
                    font-size: 0.875rem;
                    line-height: 1.4;
                }

                .resource-card {
                    background: white;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 1rem;
                    display: flex;
                    gap: 0.75rem;
                    transition: all 0.2s ease;
                    cursor: grab;
                    position: relative;
                }

                .resource-card:hover {
                    border-color: #cbd5e1;
                    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
                    transform: translateY(-1px);
                }

                .resource-card.dragging {
                    opacity: 0.5;
                    transform: rotate(5deg);
                    cursor: grabbing;
                }

                .resource-drag-handle {
                    display: flex;
                    align-items: flex-start;
                    padding-top: 0.25rem;
                    cursor: grab;
                }

                .resource-drag-handle:active {
                    cursor: grabbing;
                }

                .resource-content {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 0.75rem;
                }

                .resource-header {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 0.75rem;
                }

                .resource-icon-wrapper {
                    position: relative;
                    display: flex;
                    align-items: center;
                }

                .resource-status {
                    position: absolute;
                    top: -4px;
                    right: -4px;
                    background: white;
                    border-radius: 50%;
                    padding: 1px;
                }

                .resource-actions {
                    display: flex;
                    gap: 0.25rem;
                    opacity: 0;
                    transition: opacity 0.2s;
                }

                .resource-card:hover .resource-actions {
                    opacity: 1;
                }

                .action-btn {
                    background: none;
                    border: none;
                    padding: 0.5rem;
                    border-radius: 6px;
                    cursor: pointer;
                    transition: all 0.2s;
                    color: #6b7280;
                }

                .action-btn:hover {
                    background: #f3f4f6;
                }

                .view-btn:hover {
                    background: #eff6ff;
                    color: #2563eb;
                }

                .download-btn:hover {
                    background: #f0fdf4;
                    color: #16a34a;
                }

                .delete-btn:hover {
                    background: #fef2f2;
                    color: #dc2626;
                }

                .resource-info {
                    display: flex;
                    flex-direction: column;
                    gap: 0.5rem;
                }

                .resource-title {
                    margin: 0;
                    font-size: 0.875rem;
                    font-weight: 600;
                    color: #1f2937;
                    line-height: 1.3;
                    word-break: break-word;
                }

                .resource-meta {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.75rem;
                    font-size: 0.75rem;
                    color: #6b7280;
                }

                .spinner {
                    width: 16px;
                    height: 16px;
                    border: 2px solid transparent;
                    border-top: 2px solid currentColor;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                }

                .spinner.large {
                    width: 24px;
                    height: 24px;
                    border-width: 3px;
                }

                @keyframes spin {
                    to {
                        transform: rotate(360deg);
                    }
                }

                @media (max-width: 768px) {
                    .modal-content {
                        margin: 0.5rem;
                        max-height: 95vh;
                    }

                    .modal-header {
                        padding: 1rem;
                    }

                    .modal-title-section {
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 0.5rem;
                    }

                    .modal-title-section h2 {
                        font-size: 1.25rem;
                    }

                    .resources-content {
                        padding: 1rem;
                        gap: 1.5rem;
                    }

                    .resources-columns {
                        grid-template-columns: 1fr;
                        gap: 1rem;
                    }

                    .drag-drop-info {
                        font-size: 0.8rem;
                        padding: 0.5rem;
                    }

                    .resource-card {
                        padding: 0.75rem;
                    }

                    .resource-actions {
                        opacity: 1;
                    }

                    .visibility-options {
                        flex-direction: column;
                        gap: 0.5rem;
                    }

                    .visibility-option {
                        min-width: auto;
                    }
                }

                @media (max-width: 480px) {
                    .file-input-container {
                        gap: 0.75rem;
                    }

                    .drag-drop-zone {
                        padding: 1.5rem 1rem;
                    }

                    .resource-header {
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 0.5rem;
                    }

                    .resource-actions {
                        align-self: flex-end;
                    }
                }
            `}</style>
        </div>
    )
}

export default ModuleResourcesModal