// src/components/AIActivityQuestionsModal.jsx
import React, { useState } from "react";
import { X } from "lucide-react";

export default function AIActivityQuestionsModal({
  isOpen,
  onClose,
  onSubmit,
  parentId,
  onSwitchToManual
}) {
  const [prompt, setPrompt] = useState("");
  const [count, setCount] = useState(3);

  if (!isOpen) return null;

  const handleGenerate = () => {
    onSubmit({
      estructura_id: parentId,
      prompt,    // texto que usará tu IA
      count,     // cuántas preguntas
      ia: true,  // flag para generación IA
    });
    setPrompt("");
    setCount(3);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Generar Preguntas con IA</h2>
          <div className="header-actions">
            <button
              type="button"
              className="btn-switch"
              onClick={onSwitchToManual}
            >
              Modo Manual
            </button>
            <button className="modal-close" onClick={onClose} aria-label="Cerrar">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label>Prompt para la IA</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Describe el tema o tipo de preguntas…"
            />
          </div>
          <div className="form-group">
            <label>Cantidad de preguntas</label>
            <input
              type="number"
              min={1}
              max={10}
              value={count}
              onChange={e => setCount(Number(e.target.value))}
            />
          </div>
          <div className="form-actions">
            <button onClick={onClose} className="btn-cancel">Cancelar</button>
            <button onClick={handleGenerate} className="btn-submit" disabled={!prompt.trim()}>
              Generar
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .modal-overlay {
          position: fixed; inset: 0;
          background: rgba(0,0,0,0.5);
          display: flex; align-items: center; justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: white; border-radius: 8px;
          width: 90%; max-width: 400px; overflow: hidden;
        }
        .modal-header {
          display: flex; align-items: center; justify-content: space-between;
          padding: 1rem; border-bottom: 1px solid #e5e7eb;
        }
          .header-actions {
           display: flex;
           align-items: center;
           gap: 0.5rem;
         }
         .btn-switch {
           background: #10b981;
           color: white;
           border: none;
           padding: 0.5rem 1rem;
           border-radius: 6px;
           font-size: 0.875rem;
           cursor: pointer;
          transition: background 0.2s;
         }
         .btn-switch:hover {
           background: #059669;
         }
        .modal-title { margin: 0; font-size: 1.25rem; font-weight: 600; }
        .modal-close {
          background: none; border: none; cursor: pointer; color: #6b7280;
        }
        .modal-body { padding: 1.5rem; }
        .form-group { margin-bottom: 1rem; }
        .form-group label { display: block; margin-bottom: 0.5rem; font-weight: 600; }
        .form-group textarea,
        .form-group input {
          width: 100%; padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px;
        }
        .form-actions {
          display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem;
        }
        .btn-cancel {
          background: white; border: 1px solid #d1d5db; padding: 0.5rem 1rem; border-radius: 4px;
        }
        .btn-submit {
          background: #2e7d32; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px;
          cursor: pointer;
        }
        .btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
      `}</style>
    </div>
  );
}
