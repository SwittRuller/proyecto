import "../CSS/Faq.css";
import React, { useMemo, useState, useEffect } from "react";
import { useParams, Link, useLocation } from "react-router-dom";

/* ========= utils ========= */
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Extrae texto plano de strings o nodos React (para búsqueda) */
function toPlainText(node) {
  if (node == null) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(toPlainText).join(" ");
  if (typeof node === "object" && node.props) {
    return toPlainText(node.props.children);
  }
  return "";
}

/* ========= dataset: MISMAS PREGUNTAS DEL USUARIO ========= */
const buildFaqItemsRaw = (codigoCurso) => {
  const comunes = [
    {
      q: "¿En qué modalidad se aplica el examen EASI?",
      a: "El examen se realiza de manera presencial. Puedes seleccionar la fecha, hora y sede a través del Simulador. Las sedes disponibles son: Portoviejo, Bahía de Caráquez, Chone y Quito.",
    },
    {
      q: "¿Qué sucede si no alcanzo el puntaje necesario?",
      a: "No te preocupes. Si no apruebas, se te asignará una nueva fecha para rendir el examen nuevamente.",
    },
    {
      q: "¿Qué hago si estoy por egresar y no hay fechas cercanas disponibles?",
      a: "Puedes acercarte a la Dirección del Instituto de Lenguas Modernas o escribir al correo ilm@utm.edu.ec para solicitar una fecha prioritaria.",
    },
    {
      q: "¿Cuándo puedo comenzar las actividades en el Simulador y rendir el examen?",
      a: "Se recomienda iniciar las actividades en el Simulador antes de finalizar tu carrera, ya que la suficiencia en inglés es un requisito de titulación.",
    },
  ];

  if (!codigoCurso) return comunes;

  const curso = [
    {
      q: "¿Dónde veo el contenido y evaluaciones de este curso?",
      a: `En la página del curso ${codigoCurso} verás niveles, módulos y tareas habilitadas, así como tu progreso.`,
    },
    {
      q: "Mi curso es de tipo 'examen_solo', ¿dónde rindo el examen?",
      a: (
        <>
          Si el curso <strong>{codigoCurso}</strong> es “examen_solo”, el examen se gestiona en{" "}
          <code>/curso/{codigoCurso}/examen</code>. Allí verás fecha, hora y estado de tu agendamiento.
        </>
      ),
    },
  ];

  return [...curso, ...comunes];
};

/* ========= componente ========= */
export default function Ayuda() {
  const { codigoCurso } = useParams();
  const location = useLocation();

  // Construimos items con id estable (desde la pregunta)
  const items = useMemo(() => {
    const raw = buildFaqItemsRaw(codigoCurso);
    return raw.map((it) => ({
      ...it,
      id: slugify(it.q),
      qText: String(it.q || ""),
      aText: toPlainText(it.a),
    }));
  }, [codigoCurso]);

  // Búsqueda
  const [query, setQuery] = useState("");
  const qLower = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!qLower) return items;
    return items.filter((it) => {
      return (
        it.qText.toLowerCase().includes(qLower) ||
        it.aText.toLowerCase().includes(qLower)
      );
    });
  }, [items, qLower]);

  // Estado de acordeones (por id)
  const [openMap, setOpenMap] = useState({});

  // Abrir por hash o abrir el primero por defecto
  useEffect(() => {
    const hash = location.hash?.replace("#", "");
    if (hash) {
      setOpenMap((prev) => ({ ...prev, [hash]: true }));
      const el = document.getElementById(hash);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } else if (items[0]) {
      setOpenMap({ [items[0].id]: true });
    }
  }, [location.hash, items]);

  const toggle = (id) => setOpenMap((p) => ({ ...p, [id]: !p[id] }));
  const expandAll = () => setOpenMap(Object.fromEntries(filtered.map((f) => [f.id, true])));
  const collapseAll = () => setOpenMap(Object.fromEntries(filtered.map((f) => [f.id, false])));

  const copyLink = async (id) => {
    const url = `${window.location.origin}${location.pathname}#${id}`;
    try {
      await navigator.clipboard.writeText(url);
      // feedback mínimo sin librerías
      alert("Enlace copiado");
    } catch {
      prompt("Copia el enlace:", url);
    }
  };

  return (
    <div className="faq-page">
      <div className="faq-container" aria-labelledby="ayuda-title">
        <header className="faq-hero">
          <h1 id="ayuda-title" className="faq-title">
            {codigoCurso ? `Ayuda del curso ${codigoCurso}` : "Centro de Ayuda"}
          </h1>

          <p className="faq-sub">
            Aquí encontrarás información de ayuda
            {codigoCurso ? " específica para este curso" : ""}.
          </p>

          <div className="faq-toolbar" role="region" aria-label="Herramientas de búsqueda">
            <div className="faq-search">
              <span className="faq-search-icon" aria-hidden>🔎</span>
              <input
                type="search"
                placeholder="Buscar (ej. examen, sede, módulos)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Buscar preguntas frecuentes"
              />
              {query && (
                <button className="faq-clear" onClick={() => setQuery("")} aria-label="Limpiar">✕</button>
              )}
            </div>

            <div className="faq-bulk">
              <button className="ghost" onClick={expandAll}>Expandir todo</button>
              <button className="ghost" onClick={collapseAll}>Contraer todo</button>
            </div>

            <div className="faq-results">
              {filtered.length} resultado{filtered.length !== 1 ? "s" : ""}
            </div>
          </div>
        </header>

        <div className="faq-list" role="list">
          {filtered.map((it) => {
            const isOpen = !!openMap[it.id];
            return (
              <article
                key={it.id}
                id={it.id}
                className={`faq-item ${isOpen ? "open" : ""}`}
                role="listitem"
                aria-labelledby={`${it.id}-q`}
              >
                <button
                  className="faq-toggle"
                  onClick={() => toggle(it.id)}
                  aria-expanded={isOpen}
                  aria-controls={`${it.id}-panel`}
                  id={`${it.id}-q`}
                >
                  <span className="faq-q">{it.q}</span>
                  <span className="faq-chevron" aria-hidden>▾</span>
                </button>

                <div
                  className="faq-panel"
                  id={`${it.id}-panel`}
                  role="region"
                  aria-hidden={!isOpen}
                >
                  <div className="faq-a">
                    {it.a /* respeta JSX o string, tal cual lo definiste */}
                  </div>

                  <div className="faq-actions">
                    <button className="mini" onClick={() => copyLink(it.id)}>Copiar enlace</button>
                    {/* Si la respuesta incluye una ruta /curso/... la detectamos en texto plano */}
                    {/\b\/curso\/[^\s]+/i.test(it.aText) && (
                      <Link className="mini link" to={it.aText.match(/\b\/curso\/[^\s]+/i)?.[0] || "#"}>
                        Ir a la sección →
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {codigoCurso && (
          <div className="faq-footer-cta">
            <Link to={`/curso/${codigoCurso}`} className="btn-primary">
              ← Volver al curso
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
