// src/components/ChooseActivityTypeModal.jsx

import React from "react";
import { X, Cpu, Edit3 } from "lucide-react";

export default function ChooseActivityTypeModal({ isOpen, onClose, onChoose }) {
    if (!isOpen) return null;

    const handleChoose = (type, mode) => {
        onChoose({ type, mode });   // { type: 'preguntas'|'juegos', mode: 'manual'|'ia' }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h2 className="modal-title">¿Cómo deseas crear la actividad?</h2>
                    <button className="modal-close" onClick={onClose} aria-label="Cerrar">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                <div className="modal-body">
                    {/* Sección Preguntas */}
                    <div className="section">
                        <h3 className="section-title">Preguntas</h3>
                        <div className="section-actions">
                            <button
                                type="button"
                                className="btn-option"
                                onClick={() => handleChoose("preguntas", "manual")}
                            >
                                <Edit3 className="icon" />
                                Manual
                            </button>
                            <button
                                type="button"
                                className="btn-option"
                                onClick={() => handleChoose("preguntas", "ia")}
                            >
                                <Cpu className="icon" />
                                Con IA
                            </button>
                        </div>
                    </div>

                    {/* Sección Juegos */}
                    <div className="section">
                        <h3 className="section-title">Juegos</h3>
                        <div className="section-actions">
                            <button
                                type="button"
                                className="btn-option"
                                onClick={() => handleChoose("juegos", "manual")}
                            >
                                <Edit3 className="icon" />
                                Manual
                            </button>
                            <button
                                type="button"
                                className="btn-option"
                                onClick={() => handleChoose("juegos", "ia")}
                            >
                                <Cpu className="icon" />
                                Con IA
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: #fff;
          border-radius: 8px;
          width: 90%;
          max-width: 500px;
          overflow: hidden;
        }
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem;
          border-bottom: 1px solid #e5e7eb;
        }
        .modal-title {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 600;
          color: #1f2937;
        }
        .modal-close {
          background: none;
          border: none;
          padding: 0.25rem;
          cursor: pointer;
          color: #6b7280;
          transition: color 0.2s;
        }
        .modal-close:hover {
          color: #374151;
        }
        .modal-body {
          padding: 1.5rem;
        }
        .section {
          margin-bottom: 1.5rem;
        }
        .section:last-of-type {
          margin-bottom: 0;
        }
        .section-title {
          margin: 0 0 0.75rem 0;
          font-size: 1rem;
          font-weight: 600;
          color: #374151;
        }
        .section-actions {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }
        .btn-option {
          flex: 1;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          justify-content: center;
          background: #2e7d32;
          color: #fff;
          border: none;
          padding: 0.75rem;
          border-radius: 6px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s, transform 0.1s;
        }
        .btn-option:hover {
          background: #276c2c;
          transform: translateY(-1px);
        }
        .btn-option .icon {
          stroke-width: 2;
        }
      `}</style>
        </div>
    );
}
