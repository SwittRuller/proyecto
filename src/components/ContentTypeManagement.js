import React, { useState, useEffect } from 'react'
import { useFuncion } from '../context/FuncionContext'
import { Settings, Save, AlertTriangle, CheckCircle } from 'lucide-react'

const ContentTypeManagement = ({ isOpen, onClose }) => {
    const {
        allowedContentTypes,
        allStructureTypes,
        updateAllowedContentTypes,
        validateContentTypesConfiguration,
        contentTypesLoading
    } = useFuncion()

    const [selectedTypes, setSelectedTypes] = useState([])
    const [loading, setLoading] = useState(false)
    const [validationResult, setValidationResult] = useState(null)
    const [error, setError] = useState(null)

    useEffect(() => {
        if (isOpen) {
            setSelectedTypes(Array.isArray(allowedContentTypes) ? [...allowedContentTypes] : [])
            handleValidation()
        }
    }, [isOpen, allowedContentTypes])

    const handleValidation = async () => {
        try {
            const result = await validateContentTypesConfiguration()
            setValidationResult(result)
        } catch (err) {
            console.error('Error validando configuración:', err)
        }
    }

    const handleTypeToggle = (tipo) => {
        setSelectedTypes(prev => {
            if (prev.includes(tipo)) {
                return prev.filter(t => t !== tipo)
            } else {
                return [...prev, tipo]
            }
        })
    }

    const handleSave = async () => {
        if (selectedTypes.length === 0) {
            setError('Debe seleccionar al menos un tipo')
            return
        }

        try {
            setLoading(true)
            setError(null)

            await updateAllowedContentTypes(selectedTypes)
            await handleValidation()

            // Mostrar éxito y cerrar después de un momento
            setTimeout(() => {
                onClose()
            }, 1500)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: '600px' }}>
                <div className="modal-header">
                    <h2>
                        <Settings className="w-5 h-5 inline mr-2" />
                        Gestionar Tipos de Contenido
                    </h2>
                    <button onClick={onClose} className="modal-close">×</button>
                </div>

                <div className="modal-body" style={{ padding: '24px' }}>
                    <div className="section">
                        <h3>Configuración Actual</h3>
                        {validationResult && (
                            <div className={`validation-status ${validationResult.es_valida ? 'valid' : 'invalid'}`}>
                                {validationResult.es_valida ? (
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                ) : (
                                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                                )}
                                <span>{validationResult.mensaje}</span>
                            </div>
                        )}
                    </div>

                    <div className="section">
                        <h3>Seleccionar tipos que pueden tener contenido:</h3>
                        <div className="types-grid">
                            {Array.isArray(allStructureTypes) && allStructureTypes.length > 0 ? (
                                allStructureTypes.map((typeInfo) => (
                                    <div key={typeInfo.tipo} className="type-card">
                                        <label className="type-checkbox">
                                            <input
                                                type="checkbox"
                                                checked={selectedTypes.includes(typeInfo.tipo)}
                                                onChange={() => handleTypeToggle(typeInfo.tipo)}
                                            />
                                            <div className="type-info">
                                                <span className="type-name">{typeInfo.tipo.toUpperCase()}</span>
                                                <span className="type-description">{typeInfo.descripcion}</span>
                                                <div className="type-stats">
                                                    <span>Elementos: {typeInfo.elementos_existentes}</span>
                                                    <span>Contenidos: {typeInfo.contenidos_existentes}</span>
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                ))
                            ) : (
                                <p style={{ color: "#6c757d", fontStyle: "italic" }}>
                                    Cargando tipos de estructura o no disponibles.
                                </p>
                            )}
                        </div>

                    </div>

                    {error && (
                        <div className="error-message">
                            <AlertTriangle className="w-4 h-4" />
                            {error}
                        </div>
                    )}

                    <div className="modal-actions">
                        <button onClick={onClose} className="btn-cancel">
                            Cancelar
                        </button>
                        <button
                            onClick={handleSave}
                            className="btn-submit"
                            disabled={loading || contentTypesLoading}
                        >
                            {loading ? (
                                <>
                                    <div className="spinner" />
                                    Guardando...
                                </>
                            ) : (
                                <>
                                    <Save className="w-4 h-4" />
                                    Guardar Cambios
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ContentTypeManagement