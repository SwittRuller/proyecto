import { useEffect, useMemo, useState } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { useCourseStructure } from "../../context/CourseStructureContext";
import "../../CSS/Proctoring.css";

// ✔️ Normaliza porcentaje: si viene como 0–1, multiplica por 100; si ya es 0–100, respeta.
function normalizeNota(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  if (num <= 1) return +(num * 100).toFixed(2);
  return +num.toFixed(2);
}

function ResultBadge({ aprobado }) {
  if (aprobado === null || aprobado === undefined) {
    return <span className="sm-state">—</span>;
  }
  return (
    <span className={`sm-state ${aprobado ? "state--success" : "state--danger"}`}>
      {aprobado ? "Aprobado" : "No aprobado"}
    </span>
  );
}

export default function ProctorReviewModal({ presentation = null, onClose = () => {} }) {
  const funcion = useFuncion();
  const courseStruct = useCourseStructure();

  const {
    fetchProctorSnapshots = async () => ({ snapshots: [] }),
    reviewProctorPresentation = async () => {},
  } = funcion ?? {};

  const { toAbsoluteUrl = (u) => u } = courseStruct ?? {};

  const [loading, setLoading] = useState(true);
  const [shots, setShots] = useState([]);
  const [motivo, setMotivo] = useState("");

  // Nueva UX: decisión seleccionada + guardado
  const [decision, setDecision] = useState(""); // "aprobado" | "no_aprobado" | "sospechoso" | "cancelado"
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // reset cuando cambia la presentación
    setMotivo("");
    setDecision("");
    setSaving(false);
  }, [presentation?.id]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!presentation?.id || typeof fetchProctorSnapshots !== "function") {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await fetchProctorSnapshots(presentation.id);
        if (!cancelled) setShots(Array.isArray(data?.snapshots) ? data.snapshots : []);
      } catch {
        if (!cancelled) setShots([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [presentation?.id, fetchProctorSnapshots]);

  const normalizedShots = useMemo(() => {
    return (shots || []).map((s) => {
      const rel = String(s?.file_url ?? s?.url ?? "").trim();
      const abs = rel ? toAbsoluteUrl(rel) : "";
      return {
        created_at: s?.created_at ?? null,
        file_name: s?.file_name ?? null,
        file_url: rel,
        abs_url: abs,
      };
    });
  }, [shots, toAbsoluteUrl]);

  const startedAt = presentation?.fecha_inicio
    ? new Date(presentation.fecha_inicio).toLocaleString("es-EC")
    : "—";

  const estado = String(presentation?.proctor_estado || "pendiente").toLowerCase();
  const nota = normalizeNota(presentation?.porcentaje_obtenido);
  const aprobado = presentation?.aprobado;

  const canSave = !!presentation?.id && !!decision && !saving;

  const saveDecision = async () => {
    if (!presentation?.id || typeof reviewProctorPresentation !== "function") return;
    if (!decision) return;

    if (decision === "cancelado") {
      const ok = window.confirm("¿Seguro que quieres marcar esta presentación como CANCELADA? Esta acción es para anular la presentación.");
      if (!ok) return;
    }

    setSaving(true);
    try {
      await reviewProctorPresentation(presentation.id, {
        decision,
        motivo: motivo?.trim() || null,
      });
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  if (!presentation) return null;

  return (
    <div className="sm-overlay" role="dialog" aria-modal="true">
      <div className="sm-modal w980">
        <div className="sm-modal-header">
          <h2 className="sm-modal-title">
            <span aria-hidden>📷</span>
            Revisión — Presentación #{presentation?.id ?? "—"} — {presentation?.nombres ?? ""} {presentation?.apellidos ?? ""}
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">✖</button>
        </div>

        <div className="info-grid">
          <Info label="Examen">{presentation?.examen_id ?? "—"}</Info>
          <Info label="Curso">{presentation?.curso_id ?? "—"}</Info>
          <Info label="Inicio">{startedAt}</Info>

          <Info label="Estado actual">
            <span className={`sm-state state--${estado}`}>
              {presentation?.proctor_estado ?? "pendiente"}
            </span>
          </Info>

          <Info label="Nota (%)">{nota === null ? "—" : `${nota}%`}</Info>
          <Info label="Resultado">
            <ResultBadge aprobado={aprobado} />
          </Info>
        </div>

        <div className="gallery-card">
          {loading ? (
            <div className="gallery-empty">Cargando capturas…</div>
          ) : normalizedShots.length === 0 ? (
            <div className="gallery-empty">No hay capturas para esta presentación.</div>
          ) : (
            <div className="gallery-grid">
              {normalizedShots.map((s, i) => (
                <figure key={i} className="shot">
                  <img
                    src={s.abs_url}
                    alt={`snapshot-${i}`}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.alt = "No se pudo cargar la imagen";
                      e.currentTarget.classList.add("img-error");
                    }}
                    className="shot-img"
                  />
                  <figcaption className="shot-meta">
                    <span>{s.created_at ? new Date(s.created_at).toLocaleString("es-EC") : "—"}</span>
                    {s.abs_url ? (
                      <a href={s.abs_url} target="_blank" rel="noreferrer" className="link">
                        Abrir
                      </a>
                    ) : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>

        {/* Decisión (más intuitivo) */}
        <div className="sm-decisionCard">
          <div className="sm-decisionHead">
            <div>
              <div className="sm-decisionTitle">Decisión</div>
              <div className="sm-decisionHint">Selecciona una decisión y luego pulsa “Guardar decisión”.</div>
            </div>
            <div className={`sm-decisionPreview ${decision || "none"}`}>
              {decision ? `Seleccionado: ${decision.replace("_", " ")}` : "Sin decisión"}
            </div>
          </div>

          <div className="sm-radioGrid" role="radiogroup" aria-label="Decisión de proctoring">
            <label className={`sm-radioOption ${decision === "aprobado" ? "active success" : ""}`}>
              <input type="radio" name="decision" value="aprobado" checked={decision === "aprobado"} onChange={() => setDecision("aprobado")} />
              <div>
                <div className="sm-radioTitle">✅ Aprobar</div>
                <div className="sm-radioDesc">No se detectan irregularidades relevantes.</div>
              </div>
            </label>

            <label className={`sm-radioOption ${decision === "no_aprobado" ? "active danger" : ""}`}>
              <input type="radio" name="decision" value="no_aprobado" checked={decision === "no_aprobado"} onChange={() => setDecision("no_aprobado")} />
              <div>
                <div className="sm-radioTitle">⛔ No aprobar</div>
                <div className="sm-radioDesc">Se detectan irregularidades que invalidan la presentación.</div>
              </div>
            </label>

            <label className={`sm-radioOption ${decision === "sospechoso" ? "active warn" : ""}`}>
              <input type="radio" name="decision" value="sospechoso" checked={decision === "sospechoso"} onChange={() => setDecision("sospechoso")} />
              <div>
                <div className="sm-radioTitle">⚠️ Sospechoso</div>
                <div className="sm-radioDesc">Requiere revisión adicional o evidencia complementaria.</div>
              </div>
            </label>

            <label className={`sm-radioOption ${decision === "cancelado" ? "active neutral" : ""}`}>
              <input type="radio" name="decision" value="cancelado" checked={decision === "cancelado"} onChange={() => setDecision("cancelado")} />
              <div>
                <div className="sm-radioTitle">🗑️ Marcar como cancelado</div>
                <div className="sm-radioDesc">Anula la presentación (no es “cerrar el modal”).</div>
              </div>
            </label>
          </div>
        </div>

        <div className="fieldset">
          <label className="label">Motivo (opcional)</label>
          <textarea
            className="sm-textarea"
            rows={3}
            placeholder="Notas de revisión…"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>

        <div className="modal-actions">
          <button className="sm-btn sm-btn--ghost" onClick={onClose} disabled={saving}>
            Cerrar sin guardar
          </button>

          <div className="actions-right">
            <button
              className="sm-btn sm-btn--primary"
              onClick={saveDecision}
              disabled={!canSave}
              title={!decision ? "Selecciona una decisión" : ""}
            >
              {saving ? "Guardando..." : "Guardar decisión"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, children }) {
  return (
    <div className="info-card">
      <div className="info-label">{label}</div>
      <div className="info-value">{children}</div>
    </div>
  );
}
