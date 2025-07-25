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
    Eye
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
    selectedModule,
    onUploadResources,
    onGetModuleResources,
    onDeleteResource,
    onViewResource,
}) => {
    const [selectedFiles, setSelectedFiles] = useState([])
    const [uploadingFiles, setUploadingFiles] = useState(false)
    const [moduleResources, setModuleResources] = useState([])
    const [loadingResources, setLoadingResources] = useState(false)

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
        if (isOpen && selectedModule) {
            loadResources()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, selectedModule])

    const loadResources = async () => {
        setLoadingResources(true)
        try {
            const resources = await onGetModuleResources(selectedModule.id)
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

        // 🔁 Acumular nuevos archivos al estado actual
        setSelectedFiles((prev) => [...prev, ...validFiles])
    }

    const handleUploadResources = async () => {
        if (selectedFiles.length === 0) return

        setUploadingFiles(true)
        try {
            await onUploadResources(selectedModule.id, selectedFiles)
            setSelectedFiles([])

            // Limpiar input de archivos
            const fileInput = document.getElementById("resource-files")
            if (fileInput) fileInput.value = ""

            // Recargar recursos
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
            await downloadModuleResource(selectedModule.id, resource.nombre_archivo, resource.nombre_original)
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
        onClose()
    }

    if (!isOpen) return null

    return (
        <div className="modal-overlay" onClick={handleClose}>
            <div className="modal-content resources-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Recursos del Módulo: {selectedModule?.nombre}</h2>
                    <button className="modal-close" onClick={handleClose}>
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="resources-content">
                    {/* Sección de subida de archivos */}
                    <div className="upload-section">
                        <h3>Subir Recursos</h3>
                        <div className="file-types-info">
                            <AlertCircle className="w-4 h-4" />
                            <span>
                                Solo se permiten archivos PDF, videos (MP4, AVI, MOV, WMV) y presentaciones (PPT, PPTX). Tamaño máximo: {formatMaxSizeText()} por archivo.
                            </span>
                        </div>

                        <div className="file-input-container">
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
                                style={{
                                    border: "2px dashed #ccc",
                                    padding: "20px",
                                    marginTop: "10px",
                                    textAlign: "center",
                                    borderRadius: "8px",
                                    color: "#666",
                                    cursor: "pointer"
                                }}
                            >
                                O arrastra y suelta archivos aquí
                            </div>
                        </div>

                        {/* Archivos seleccionados */}
                        {selectedFiles.length > 0 && (
                            <div className="selected-files">
                                <h4>Archivos seleccionados:</h4>
                                <div className="files-list">
                                    {selectedFiles.map((file, index) => {
                                        const IconComponent = getFileIcon(file.type)
                                        return (
                                            <div key={index} className="file-item">
                                                <IconComponent className="w-5 h-5" style={{ color: getFileColor(file.type) }} />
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
                                <button onClick={handleUploadResources} disabled={uploadingFiles} className="upload-btn">
                                    {uploadingFiles ? (
                                        <>
                                            <div className="spinner" />
                                            Subiendo...
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-4 h-4" />
                                            Subir Recursos
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sección de recursos existentes */}
                    <div className="existing-resources">
                        <h3>Recursos Existentes</h3>
                        {loadingResources ? (
                            <div className="loading-resources">
                                <div className="spinner" />
                                <span>Cargando recursos...</span>
                            </div>
                        ) : moduleResources.length === 0 ? (
                            <div className="no-resources">
                                <FileText className="w-12 h-12 text-gray-400" />
                                <p>No hay recursos subidos para este módulo</p>
                            </div>
                        ) : (
                            <div className="resources-grid">
                                {moduleResources.map((resource) => {
                                    const IconComponent = getFileIcon(resource.tipo_contenido)
                                    const tipo = resource.tipo_contenido || "" // Por seguridad

                                    const esPDF = tipo === "pdf"
                                    const esVideo = tipo === "video"

                                    return (
                                        <div key={resource.id} className="resource-card">
                                            <div className="resource-header">
                                                <IconComponent
                                                    className="w-6 h-6"
                                                    style={{ color: getFileColor(tipo) }}
                                                />
                                                <div className="resource-actions">
                                                    {/* Solo mostrar botón Ver si es PDF o Video */}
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
                                                            className="view-btn"
                                                            title="Ver"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                    )}

                                                    {/* Botón descargar */}
                                                    <button
                                                        onClick={() => handleDownloadResource(resource)}
                                                        className="download-btn"
                                                        title="Descargar"
                                                    >
                                                        <Download className="w-4 h-4" />
                                                    </button>

                                                    {/* Botón eliminar */}
                                                    <button
                                                        onClick={() => handleDeleteResource(resource.id)}
                                                        className="delete-resource-btn"
                                                        title="Eliminar"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="resource-info">
                                                <h4 className="resource-name">{resource.titulo}</h4>
                                                <p className="resource-size">{formatFileSize(resource.tamaño_archivo)}</p>
                                                <p className="resource-date">
                                                    Subido: {new Date(resource.fecha_subida).toLocaleDateString()}
                                                </p>
                                                <div className="resource-settings">
                                                    <label>
                                                        <input
                                                            type="checkbox"
                                                            checked={resource.activo}
                                                            onChange={() => handleToggleActivo(resource.id, !resource.activo)}
                                                        />
                                                        Activo
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ModuleResourcesModal