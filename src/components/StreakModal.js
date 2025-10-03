// src/components/StreakModal.jsx
import React, { useState } from "react";
import { X, Coins, ArrowLeft, ArrowRight } from "lucide-react";

const motivaciones = [
  "El éxito es la suma de pequeños esfuerzos diarios.",
  "Cada bug corregido es una victoria en tu camino.",
  "La constancia vence al talento cuando el talento no persevera.",
  "Hoy un commit, mañana un avance.",
  "El código limpio también es motivación.",
  "Aprender un poco cada día es progreso infinito.",
  "Divide y vencerás, también en programación.",
  "Cada día es una oportunidad para depurar tu vida y tu código.",
  "El esfuerzo de hoy es el conocimiento de mañana.",
  "La disciplina tarde o temprano vencerá a la motivación.",
];

export default function StreakModal({ open, onClose }) {
  if (!open) return null;

  const TOTAL_DIAS = 100;
  const DIAS_POR_PAGINA = 15;
  const totalPaginas = Math.ceil(TOTAL_DIAS / DIAS_POR_PAGINA);

  const [pagina, setPagina] = useState(1);
  const start = (pagina - 1) * DIAS_POR_PAGINA + 1;
  const end = Math.min(start + DIAS_POR_PAGINA - 1, TOTAL_DIAS);

  // Simulación de progreso
  const [diasReclamados, setDiasReclamados] = useState([]);

  const reclamarDia = (dia) => {
    if (!diasReclamados.includes(dia)) {
      setDiasReclamados([...diasReclamados, dia]);
      alert(
        `¡Día ${dia} reclamado! Has ganado 5 UTMCoins.\n💡 ${
          motivaciones[Math.floor(Math.random() * motivaciones.length)]
        }`
      );
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>🔥 Tu Racha de 100 Días</h3>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="days-row">
            {Array.from({ length: end - start + 1 }, (_, i) => {
              const dia = start + i;
              const activo = diasReclamados.includes(dia);
              return (
                <button
                  key={dia}
                  className={`day ${activo ? "claimed" : ""}`}
                  onClick={() => reclamarDia(dia)}
                >
                  Día {dia}
                  {activo && <Coins size={14} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-footer">
          <button
            disabled={pagina === 1}
            onClick={() => setPagina(pagina - 1)}
          >
            <ArrowLeft size={16} /> Anterior
          </button>
          <div className="pages">
            {Array.from({ length: totalPaginas }, (_, i) => (
              <span
                key={i}
                className={`dot ${pagina === i + 1 ? "active" : ""}`}
                onClick={() => setPagina(i + 1)}
              />
            ))}
          </div>
          <button
            disabled={pagina === totalPaginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Estilos */}
      <style jsx>{`
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .modal {
          background: #fff;
          border-radius: 16px;
          padding: 20px;
          width: min(800px, 95vw);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
          display: flex;
          flex-direction: column;
        }
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        .modal-header h3 {
          margin: 0;
          color: #0f5fb8;
        }
        .close-btn {
          border: none;
          background: transparent;
          cursor: pointer;
          color: #555;
        }
        .days-row {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          justify-content: center;
        }
        .day {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 10px 14px;
          cursor: pointer;
          background: #f9fafb;
          transition: all 0.2s;
        }
        .day:hover {
          background: #eef2ff;
          border-color: #0f5fb8;
        }
        .day.claimed {
          background: #dcfce7;
          border-color: #22c55e;
          font-weight: bold;
          color: #166534;
        }
        .modal-footer {
          margin-top: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .pages {
          display: flex;
          gap: 6px;
        }
        .dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #ccc;
          cursor: pointer;
        }
        .dot.active {
          background: #0f5fb8;
        }
      `}</style>
    </div>
  );
}
