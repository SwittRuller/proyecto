// src/pages/Ayuda.jsx
import "../CSS/Faq.css";
import React from "react";
import { useParams, Link } from "react-router-dom";

const buildFaqItems = (codigoCurso) => {
  const comunes = [
    {
      q: "¿En qué modalidad se aplica el examen EASI?",
      a: "El examen se realiza de manera presencial. Puedes seleccionar la fecha, hora y sede a través del Simulador. Las sedes disponibles son: Portoviejo, Bahía de Caráquez, Chone y Quito."
    },
    {
      q: "¿Qué sucede si no alcanzo el puntaje necesario?",
      a: "No te preocupes. Si no apruebas, se te asignará una nueva fecha para rendir el examen nuevamente."
    },
    {
      q: "¿Qué hago si estoy por egresar y no hay fechas cercanas disponibles?",
      a: "Puedes acercarte a la Dirección del Instituto de Lenguas Modernas o escribir al correo ilm@utm.edu.ec para solicitar una fecha prioritaria."
    },
    {
      q: "¿Cuándo puedo comenzar las actividades en el Simulador y rendir el examen?",
      a: "Se recomienda iniciar las actividades en el Simulador antes de finalizar tu carrera, ya que la suficiencia en inglés es un requisito de titulación."
    }
  ];

  if (!codigoCurso) return comunes;

  const curso = [
    {
      q: "¿Dónde veo el contenido y evaluaciones de este curso?",
      a: `En la página del curso ${codigoCurso} verás niveles, módulos y tareas habilitadas, así como tu progreso.`
    },
    {
      q: "Mi curso es de tipo 'examen_solo', ¿dónde rindo el examen?",
      a: (
        <>
          Si el curso <strong>{codigoCurso}</strong> es “examen_solo”, el examen se gestiona en{" "}
          <code>/curso/{codigoCurso}/examen</code>. Allí verás fecha, hora y estado de tu agendamiento.
        </>
      )
    }
  ];

  return [...curso, ...comunes];
};

export default function Ayuda() {
  const { codigoCurso } = useParams();
  const faqs = buildFaqItems(codigoCurso);

  return (
    <div className="faq-page">
      <div className="faq-container" aria-labelledby="ayuda-title">
        <h1 id="ayuda-title" className="faq-title">
          🆘 {codigoCurso ? `Ayuda del curso ${codigoCurso}` : "Página de Ayuda"}
        </h1>

        <p className="faq-sub">
          Aquí encontrarás información de ayuda
          {codigoCurso ? " específica para este curso" : ""}.
        </p>

        <div className="faq-stack" role="list">
          {faqs.map((item, i) => (
            <article key={i} className="faq-card" role="listitem">
              <h3 className="faq-q">{item.q}</h3>
              <p className="faq-a">{item.a}</p>
            </article>
          ))}
        </div>

        {codigoCurso && (
          <div className="faq-back">
            <Link to={`/curso/${codigoCurso}`} className="faq-backLink">
              ← Volver al curso
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
