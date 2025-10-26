import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { BookOpen, Edit3, ListChecks, Plus, ShieldCheck, RotateCcw, Save, X as XIcon } from "lucide-react";
import LevelTestQuestionsModal from "./tests/LevelTestQuestionsModal";

/* ========= CSS ÚNICO, MOBILE-FIRST Y RESPONSIVO ========= */
const CSS = `
:root{
  --ltp-border:#e5e7eb;
  --ltp-bg:#fff;
  --ltp-muted:#6b7280;
  --ltp-text:#111827;
  --ltp-brand:#2563eb;
  --ltp-success:#065f46;
  --ltp-success-bg:#ecfdf5;
  --ltp-success-border:#bbf7d0;
  --ltp-shadow: 0 6px 24px rgba(0,0,0,.06);
}

.ltp{ display:grid; gap:12px; }

/* Tarjeta genérica */
.ltp-card{
  background:var(--ltp-bg);
  border:1px solid var(--ltp-border);
  border-radius:12px;
  padding:16px;
}

/* Encabezado superior */
.ltp-header{
  display:flex; align-items:center; justify-content:space-between; gap:12px;
}
.ltp-title{ margin:0; font-size:1.25rem; color:var(--ltp-text); }
.ltp-muted{ color:var(--ltp-muted); margin-top:6px; }
.ltp-strong{ font-weight:700; }

/* Barra de curso */
.ltp-toolbar{
  display:flex; align-items:center; gap:12px; flex-wrap:wrap;
  background:#fff; padding:12px; border:1px solid var(--ltp-border); border-radius:12px; margin-bottom:12px;
}
.ltp-select, .ltp-input{
  padding:8px 10px; border:1px solid var(--ltp-border); border-radius:8px; background:#fff;
}
.ltp-textarea{ min-height:60px; width:100%; }

/* Sección nivel */
.ltp-grid{ display:grid; gap:12px; }
.ltp-level-section .ltp-level-head{
  display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:8px;
}
.ltp-push{ flex:1; }
.ltp-desc{ margin:4px 0 10px; color:var(--ltp-muted); }

/* Badges */
.ltp-badge{ padding:4px 8px; border-radius:999px; font-size:12px; font-weight:700; }
.ltp-badge-success{ border:1px solid var(--ltp-success-border); background:var(--ltp-success-bg); color:var(--ltp-success); }
.ltp-badge-muted{ border:1px dashed var(--ltp-border); color:var(--ltp-muted); }

/* Atributos y acciones */
.ltp-attrs{ display:flex; flex-wrap:wrap; gap:8px; color:#374151; }
.ltp-actions{ display:flex; gap:8px; flex-wrap:wrap; }
.ltp-mt-6{ margin-top:6px; }
.ltp-mt-8{ margin-top:8px; }

/* Field */
.ltp-field{ display:grid; gap:4px; }
.ltp-field-label{ font-size:12px; font-weight:700; color:var(--ltp-text); }
.ltp-field-hint{ font-size:12px; color:var(--ltp-muted); }
.ltp-field-content{ display:flex; align-items:center; gap:8px; }
.ltp-suffix-pill{
  border:1px solid var(--ltp-border);
  background:#f9fafb;
  border-radius:999px;
  padding:6px 8px; font-size:12px; color:#374151;
}

/* Checks */
.ltp-checklabel{ display:inline-flex; align-items:center; gap:8px; color:#374151; }

/* Botones */
.ltp-btn, .ltp-btn-primary{
  display:inline-flex; align-items:center; gap:6px; cursor:pointer; text-decoration:none;
}
.ltp-btn{
  border:1px solid var(--ltp-border); background:#fff; color:var(--ltp-text);
  border-radius:8px; padding:8px 10px;
}
.ltp-btn:hover{ box-shadow:var(--ltp-shadow); }
.ltp-btn-primary{
  border:1px solid var(--ltp-brand); background:var(--ltp-brand); color:#fff;
  border-radius:10px; padding:10px 14px; font-weight:700;
}
.ltp-btn[disabled], .ltp-btn-primary[disabled]{ opacity:.6; cursor:not-allowed; }

/* Grids de formularios (mobile-first) */
.ltp-form-grid{ display:grid; gap:12px; grid-template-columns:1fr; align-items:start; }
@media (min-width:640px){
  .ltp-form-grid{ grid-template-columns:minmax(220px,1.2fr) repeat(2,1fr); }
}
@media (min-width:820px){
  .ltp-form-grid{ grid-template-columns:minmax(240px,1.2fr) repeat(3,1fr); }
}
@media (min-width:1024px){
  .ltp-form-grid{ grid-template-columns:minmax(260px,1.2fr) repeat(5,1fr); }
}

/* Mobile refinements */
@media (max-width:480px){
  .ltp-header{ flex-direction:column; align-items:flex-start; }
  .ltp-btn, .ltp-btn-primary{ width:100%; justify-content:center; }
}
`;

/* ========= Field (sin estilos inline) ========= */
function Field({ label, hint, suffix, children, className }) {
  return (
    <div className={`ltp-field ${className || ""}`}>
      {label ? <label className="ltp-field-label">{label}</label> : null}
      <div className="ltp-field-content">
        {children}
        {suffix ? <span className="ltp-suffix-pill">{suffix}</span> : null}
      </div>
      {hint ? <small className="ltp-field-hint">{hint}</small> : null}
    </div>
  );
}

export default function LevelTestsPanel() {
  const f = useFuncion();
  const {
    fetchCourses,
    getCourseStructureStudent,
    getLevelTestStatus,
    adminCreateLevelTest,
    adminGetLevelTest, // opcional
    adminUpdateLevelTest, // puede no existir
  } = f;

  // ======== STATE ========
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(null);

  // [{ nivel: {id,nombre,descripcion}, test: null | {id, ...opt} }]
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(null);
  const [creatingOpen, setCreatingOpen] = useState({}); // { [nivelId]: true }

  // Formularios de creación por nivel
  const [createDrafts, setCreateDrafts] = useState({});

  // Edición inline por test
  const [editDrafts, setEditDrafts] = useState({});
  const [editingId, setEditingId] = useState(null);

  // modal preguntas
  const [openQModal, setOpenQModal] = useState(false);
  const [currentTest, setCurrentTest] = useState(null);

  const isCreateOpen = (nivelId) => !!creatingOpen[nivelId];
  const openCreate = (nivelId) => setCreatingOpen((p) => ({ ...p, [nivelId]: true }));
  const closeCreate = (nivelId) =>
    setCreatingOpen((p) => {
      const c = { ...p };
      delete c[nivelId];
      return c;
    });

  const baseCreateDefaults = {
    nombre: "",
    descripcion: "",
    numero_preguntas: 25,
    porcentaje_aprobacion: 70,
    tiempo_limite_minutos: 60,
    intentos_maximos: 3,
    obligatorio_para_avanzar: true,
    liberar_siguiente_nivel_al_aprobar: true,
    utmcoins_premio: 50,
  };

  // ======== OPTIMIZACIÓN: refs y cachés ========
  const fnRef = useRef({
    getCourseStructureStudent,
    getLevelTestStatus,
    adminGetLevelTest,
  });
  useEffect(() => {
    fnRef.current = { getCourseStructureStudent, getLevelTestStatus, adminGetLevelTest };
  }, [getCourseStructureStudent, getLevelTestStatus, adminGetLevelTest]);

  const levelsCacheRef = useRef(new Map());
  const levelStatusCacheRef = useRef(new Map());
  const testDetailsCacheRef = useRef(new Map());

  const inflightCourseRef = useRef(new Map());
  const inflightLevelRef = useRef(new Map());
  const inflightTestRef = useRef(new Map());

  const currentReqTokenRef = useRef(null);
  const didInitCoursesRef = useRef(false);

  // ======== CURSOS (carga una vez) ========
  useEffect(() => {
    if (didInitCoursesRef.current) return;
    didInitCoursesRef.current = true;

    (async () => {
      try {
        const data = await fetchCourses({ page: 1, limit: 1000, showAll: false });
        const list = data?.courses || [];
        setCourses(list);
        if (list[0]) setCourseId(list[0].id);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [fetchCourses]);

  // ======== HELPERS CACHED ========
  const getStatusForLevel = async (nivelId) => {
    if (levelStatusCacheRef.current.has(nivelId)) {
      return levelStatusCacheRef.current.get(nivelId);
    }
    if (inflightLevelRef.current.has(nivelId)) {
      return inflightLevelRef.current.get(nivelId);
    }
    const p = (async () => {
      try {
        const { getLevelTestStatus } = fnRef.current;
        const st = await getLevelTestStatus(nivelId);
        if (!st || st.status === "no_test") {
          levelStatusCacheRef.current.set(nivelId, null);
          return null;
        }
        const test = { id: st.testId };
        levelStatusCacheRef.current.set(nivelId, test);
        return test;
      } finally {
        inflightLevelRef.current.delete(nivelId);
      }
    })();
    inflightLevelRef.current.set(nivelId, p);
    return p;
  };

  const getTestDetails = async (testId) => {
    if (!fnRef.current.adminGetLevelTest) return null;
    if (testDetailsCacheRef.current.has(testId)) {
      return testDetailsCacheRef.current.get(testId);
    }
    if (inflightTestRef.current.has(testId)) {
      return inflightTestRef.current.get(testId);
    }
    const p = (async () => {
      try {
        const raw = await fnRef.current.adminGetLevelTest(testId);
        const t =
          (raw && typeof raw === "object" && ("id" in raw ? raw : null)) ||
          (raw?.test && typeof raw.test === "object" ? raw.test : null) ||
          (raw?.data && typeof raw.data === "object" ? raw.data : null) ||
          (Array.isArray(raw) && raw[0] && typeof raw[0] === "object" ? raw[0] : null);
        if (!t || !("id" in t)) return null;

        const normalized = {
          id: t.id,
          nombre: t.nombre,
          descripcion: t.descripcion,
          numero_preguntas: t.numero_preguntas,
          porcentaje_aprobacion: Number(t.porcentaje_aprobacion),
          tiempo_limite_minutos: t.tiempo_limite_minutos,
          intentos_maximos: t.intentos_maximos,
          utmcoins_premio: Number(t.utmcoins_premio ?? 0),
          activo: typeof t.activo === "boolean" ? t.activo : true,
          obligatorio_para_avanzar:
            typeof t.obligatorio_para_avanzar === "boolean" ? t.obligatorio_para_avanzar : true,
          liberar_siguiente_nivel_al_aprobar:
            typeof t.liberar_siguiente_nivel_al_aprobar === "boolean" ? t.liberar_siguiente_nivel_al_aprobar : true,
        };
        testDetailsCacheRef.current.set(testId, normalized);
        return normalized;
      } catch {
        return null;
      } finally {
        inflightTestRef.current.delete(testId);
      }
    })();
    inflightTestRef.current.set(testId, p);
    return p;
  };

  // ======== CARGA NIVELES ========
  const loadLevels = useCallback(async (opts = { revalidate: false }) => {
    const cid = Number(courseId);
    if (!cid) return;

    if (!opts.revalidate && levelsCacheRef.current.has(cid)) {
      setLevels(levelsCacheRef.current.get(cid));
      setLoading(false);
      return;
    }

    setLoading(true);

    if (inflightCourseRef.current.has(cid)) {
      const data = await inflightCourseRef.current.get(cid);
      if (Array.isArray(data)) {
        setLevels(data);
        setLoading(false);
      }
      return;
    }

    const reqToken = Symbol("levels-load");
    currentReqTokenRef.current = reqToken;

    const p = (async () => {
      try {
        const { getCourseStructureStudent } = fnRef.current;
        const data = await getCourseStructureStudent(cid);
        const estructura = data?.structure || [];

        const niveles = estructura.map((niv) => ({
          id: niv.id,
          nombre: niv.nombre,
          descripcion: niv.descripcion,
          tipo: niv.tipo || "nivel",
        }));

        const CONCURRENCY = 4;
        const out = new Array(niveles.length);
        let idx = 0;

        const worker = async () => {
          while (idx < niveles.length) {
            const i = idx++;
            const niv = niveles[i];
            const base = { nivel: niv, test: null };

            try {
              const minimal = await getStatusForLevel(niv.id);
              if (!minimal) { out[i] = base; continue; }
              const details = await getTestDetails(minimal.id);
              out[i] = { nivel: niv, test: details || minimal };
            } catch {
              out[i] = base;
            }
          }
        };

        const workers = Array.from({ length: Math.min(CONCURRENCY, niveles.length) }, () => worker());
        await Promise.all(workers);

        return out;
      } catch (e) {
        console.error(e);
        return [];
      } finally {
        inflightCourseRef.current.delete(cid);
      }
    })();

    inflightCourseRef.current.set(cid, p);
    const result = await p;

    if (currentReqTokenRef.current !== reqToken) return;

    levelsCacheRef.current.set(cid, result);
    setLevels(result);
    setLoading(false);
  }, [courseId]);

  useEffect(() => {
    loadLevels();
  }, [loadLevels]);

  // ======== Helpers =========
  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === Number(courseId)) || null,
    [courses, courseId]
  );

  const refresh = () => { loadLevels({ revalidate: true }); };

  // ======== Create drafts (por nivel) =========
  const ensureCreateDraft = (nivel) => {
    setCreateDrafts((prev) => {
      if (prev[nivel.id]) return prev;
      return {
        ...prev,
        [nivel.id]: {
          ...baseCreateDefaults,
          nombre: `Test del nivel ${nivel.nombre}`,
        },
      };
    });
  };
  const getCreateDraft = (nivelId) => createDrafts[nivelId] || baseCreateDefaults;
  const updateCreateDraft = (nivelId, patch) => {
    setCreateDrafts((prev) => ({
      ...prev,
      [nivelId]: { ...(prev[nivelId] || baseCreateDefaults), ...patch },
    }));
  };

  // ======== Edit drafts (por test) =========
  function toEditDraft(t, nivel) {
    return {
      nombre: (t?.nombre || `Test del nivel ${nivel?.nombre ?? ""}`).trim(),
      descripcion: t?.descripcion || "",
      numero_preguntas: Number(t?.numero_preguntas ?? 25),
      porcentaje_aprobacion: Number(t?.porcentaje_aprobacion ?? 70),
      tiempo_limite_minutos: Number(t?.tiempo_limite_minutos ?? 60),
      intentos_maximos: Number(t?.intentos_maximos ?? 3),
      utmcoins_premio: Number(t?.utmcoins_premio ?? 50),
      obligatorio_para_avanzar: typeof t?.obligatorio_para_avanzar === "boolean" ? t.obligatorio_para_avanzar : true,
      liberar_siguiente_nivel_al_aprobar: typeof t?.liberar_siguiente_nivel_al_aprobar === "boolean" ? t.liberar_siguiente_nivel_al_aprobar : true,
    };
  }
  const startEdit = async (test, nivel) => {
    const seed = toEditDraft(test, nivel);
    setEditDrafts((prev) => ({ ...prev, [test.id]: seed }));
    setEditingId(test.id);

    try {
      const full = await getTestDetails(test.id);
      if (full) {
        setEditDrafts((prev) => {
          const cur = prev[test.id] || {};
          const merged = {
            ...cur,
            nombre: cur.nombre ?? full.nombre,
            descripcion: cur.descripcion ?? full.descripcion,
            numero_preguntas: (cur.numero_preguntas === "" || cur.numero_preguntas == null) ? full.numero_preguntas : cur.numero_preguntas,
            porcentaje_aprobacion: (cur.porcentaje_aprobacion === "" || cur.porcentaje_aprobacion == null) ? full.porcentaje_aprobacion : cur.porcentaje_aprobacion,
            tiempo_limite_minutos: (cur.tiempo_limite_minutos === "" || cur.tiempo_limite_minutos == null) ? full.tiempo_limite_minutos : cur.tiempo_limite_minutos,
            intentos_maximos: (cur.intentos_maximos === "" || cur.intentos_maximos == null) ? full.intentos_maximos : cur.intentos_maximos,
            utmcoins_premio: (cur.utmcoins_premio === "" || cur.utmcoins_premio == null) ? full.utmcoins_premio : cur.utmcoins_premio,
            obligatorio_para_avanzar: typeof cur.obligatorio_para_avanzar === "boolean" ? cur.obligatorio_para_avanzar : full.obligatorio_para_avanzar,
            liberar_siguiente_nivel_al_aprobar: typeof cur.liberar_siguiente_nivel_al_aprobar === "boolean" ? cur.liberar_siguiente_nivel_al_aprobar : full.liberar_siguiente_nivel_al_aprobar,
          };
          return { ...prev, [test.id]: merged };
        });
      }
    } catch (err) {
      console.error("getTestDetails error:", err);
    }
  };
  const updateEditDraft = (testId, patch) => {
    setEditDrafts((prev) => ({ ...prev, [testId]: { ...(prev[testId] || {}), ...patch } }));
  };
  const cancelEdit = () => setEditingId(null);

  // Numeric handler que permite "" mientras escribe
  const onNumChange = (testId, field) => (e) => {
    const v = e.target.value;
    updateEditDraft(testId, { [field]: v === "" ? "" : v });
  };

  // ======== Crear test para un nivel ========
  const createForLevel = async (nivel) => {
    if (!selectedCourse) return;
    const draft = getCreateDraft(nivel.id);
    setCreating(nivel.id);
    try {
      await adminCreateLevelTest({
        estructura_id: nivel.id,
        nombre: draft.nombre?.trim() || `Test del nivel ${nivel.nombre}`,
        descripcion: draft.descripcion?.trim() || null,
        numero_preguntas: Number(draft.numero_preguntas || 25),
        porcentaje_aprobacion: Number(draft.porcentaje_aprobacion || 70),
        tiempo_limite_minutos: Number(draft.tiempo_limite_minutos || 60),
        intentos_maximos: Number(draft.intentos_maximos || 3),
        obligatorio_para_avanzar: !!draft.obligatorio_para_avanzar,
        liberar_siguiente_nivel_al_aprobar: !!draft.liberar_siguiente_nivel_al_aprobar,
        utmcoins_premio: Number(draft.utmcoins_premio ?? 0),
        activo: true,
      });

      levelStatusCacheRef.current.delete(nivel.id);
      levelsCacheRef.current.delete(Number(courseId));
      await loadLevels({ revalidate: true });

      setCreateDrafts((prev) => {
        const { [nivel.id]: _omit, ...rest } = prev;
        return rest;
      });
      closeCreate(nivel.id);
    } catch (e) {
      alert(e.message || "No se pudo crear el test (¿ya existe?).");
    } finally {
      setCreating(null);
    }
  };

  const toNum = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  // ======== Guardar edición inline ========
  const saveEdit = async (test, nivel) => {
    if (!adminUpdateLevelTest) {
      alert("Falta implementar adminUpdateLevelTest en FuncionContext/funcionService.");
      return;
    }
    const draft = editDrafts[test.id];
    if (!draft) return;

    const payload = {
      nombre: (draft.nombre ?? "").trim(),
      descripcion: (draft.descripcion ?? "").trim(),
      numero_preguntas: toNum(draft.numero_preguntas ?? 25),
      porcentaje_aprobacion: toNum(draft.porcentaje_aprobacion ?? 70),
      tiempo_limite_minutos: toNum(draft.tiempo_limite_minutos ?? 60),
      intentos_maximos: toNum(draft.intentos_maximos ?? 3),
      utmcoins_premio: toNum(draft.utmcoins_premio ?? 0),
      obligatorio_para_avanzar: !!draft.obligatorio_para_avanzar,
      liberar_siguiente_nivel_al_aprobar: !!draft.liberar_siguiente_nivel_al_aprobar,
      activo: true,
    };

    try {
      await adminUpdateLevelTest(test.id, payload);
      testDetailsCacheRef.current.delete(test.id);
      levelStatusCacheRef.current.delete(nivel.id);
      levelsCacheRef.current.delete(Number(courseId));
      await loadLevels({ revalidate: true });
      setEditingId(null);
    } catch (e) {
      console.error(e);
      alert(e.message || "No se pudo actualizar el test.");
    }
  };

  // ======== UI ========
  return (
    <>
      <style>{CSS}</style>

      <div className="ltp">
        <div className="ltp-card">
          <div className="ltp-header">
            <div>
              <h2 className="ltp-title">Tests de nivel</h2>
              <p className="ltp-muted">Crea un test por nivel del curso. Si el nivel ya tiene test, no podrás crear otro.</p>
            </div>
            <button onClick={refresh} title="Actualizar" className="ltp-btn">
              <RotateCcw size={16} /> Actualizar
            </button>
          </div>
        </div>

        <div className="ltp-toolbar">
          <BookOpen size={18} />
          <span className="ltp-strong">Curso</span>
          <select
            value={courseId || ""}
            onChange={(e) => setCourseId(Number(e.target.value))}
            className="ltp-select"
          >
            {courses
              .filter((c) => c.tipo !== "examen_solo")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.codigo_curso})
                </option>
              ))}
          </select>
        </div>

        {loading ? (
          <div className="ltp-card">Cargando niveles…</div>
        ) : !levels.length ? (
          <div className="ltp-card">Este curso no tiene niveles.</div>
        ) : (
          <div className="ltp-grid">
            {levels.map(({ nivel, test }) => {
              const editing = !!(test && editingId === test.id);
              const ed = editing ? editDrafts[test.id] : null;
              const cd = createDrafts[nivel.id] ?? baseCreateDefaults;

              return (
                <section key={nivel.id} className="ltp-card ltp-level-section">
                  <header className="ltp-level-head">
                    <span className="ltp-strong">{nivel.nombre}</span>
                    <span className="ltp-muted">ID: {nivel.id}</span>
                    <div className="ltp-push" />
                    {test ? (
                      <span className="ltp-badge ltp-badge-success">Tiene test ✓</span>
                    ) : (
                      <span className="ltp-badge ltp-badge-muted">Sin test</span>
                    )}
                  </header>

                  {nivel.descripcion ? <p className="ltp-desc">{nivel.descripcion}</p> : null}

                  {test ? (
                    <div className="ltp-grid">
                      {!editing ? (
                        <>
                          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                            <ShieldCheck size={18} /> <b>{test.nombre || `Test del nivel ${nivel.nombre}`}</b>
                          </div>

                          <div className="ltp-attrs">
                            {"numero_preguntas" in test && (<span>Preguntas: <b>{test.numero_preguntas}</b></span>)}
                            {"porcentaje_aprobacion" in test && (<span>• Aprobación: <b>{Number(test.porcentaje_aprobacion)}%</b></span>)}
                            {"tiempo_limite_minutos" in test && (<span>• Tiempo: <b>{test.tiempo_limite_minutos} min</b></span>)}
                            {"intentos_maximos" in test && (<span>• Intentos: <b>{test.intentos_maximos}</b></span>)}
                            {"utmcoins_premio" in test && (<span>• Premio: <b>+{Number(test.utmcoins_premio)} UTMCoins</b></span>)}
                          </div>

                          <div className="ltp-actions ltp-mt-6">
                            <button onClick={() => startEdit(test, nivel)} className="ltp-btn" title="Editar aquí mismo">
                              <Edit3 size={16} /> Editar
                            </button>
                            <button
                              onClick={() => { setCurrentTest({ ...test, nivelId: nivel.id }); setOpenQModal(true); }}
                              className="ltp-btn"
                              title="Agregar/editar preguntas"
                            >
                              <ListChecks size={16} /> Gestionar preguntas
                            </button>
                          </div>
                        </>
                      ) : ed ? (
                        <>
                          <div className="ltp-form-grid">
                            <Field label="Nombre del test" hint="Así se mostrará al estudiante">
                              <input
                                placeholder={`Ej: "Test del nivel ${nivel.nombre}"`}
                                aria-label="Nombre del test"
                                value={ed.nombre}
                                onChange={(e) => updateEditDraft(test.id, { nombre: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Cantidad de preguntas" hint="Total de ítems que tendrá el intento" suffix="preg.">
                              <input
                                type="number" min={1}
                                value={ed.numero_preguntas ?? ""}
                                onChange={onNumChange(test.id, "numero_preguntas")}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Porcentaje de aprobación" hint="Mínimo necesario para aprobar" suffix="%">
                              <input
                                type="number" min={0} max={100} step="0.01"
                                value={ed.porcentaje_aprobacion ?? ""}
                                onChange={onNumChange(test.id, "porcentaje_aprobacion")}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Tiempo límite" hint="Duración total de cada intento" suffix="min">
                              <input
                                type="number" min={1}
                                value={ed.tiempo_limite_minutos ?? ""}
                                onChange={onNumChange(test.id, "tiempo_limite_minutos")}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Intentos permitidos" hint="Máximo de intentos por estudiante" suffix="intentos">
                              <input
                                type="number" min={1}
                                value={ed.intentos_maximos ?? ""}
                                onChange={onNumChange(test.id, "intentos_maximos")}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="UTMCoins premio" hint="Se otorgan en el primer aprobado" suffix="coins">
                              <input
                                type="number" min={0}
                                value={ed.utmcoins_premio ?? ""}
                                onChange={onNumChange(test.id, "utmcoins_premio")}
                                className="ltp-input"
                              />
                            </Field>
                          </div>

                          <Field label="Descripción (opcional)" hint="Mensaje o instrucciones que verá el estudiante antes de iniciar" className="ltp-mt-8">
                            <textarea
                              placeholder="Ej: Este test evalúa los conceptos del Nivel 1…"
                              aria-label="Descripción del test"
                              value={ed.descripcion}
                              onChange={(e) => updateEditDraft(test.id, { descripcion: e.target.value })}
                              className="ltp-input ltp-textarea"
                            />
                          </Field>

                          <div className="ltp-actions ltp-mt-6">
                            <label className="ltp-checklabel">
                              <input
                                type="checkbox"
                                checked={!!ed.obligatorio_para_avanzar}
                                onChange={(e) => updateEditDraft(test.id, { obligatorio_para_avanzar: e.target.checked })}
                              />
                              Obligatorio para avanzar
                            </label>
                            <label className="ltp-checklabel">
                              <input
                                type="checkbox"
                                checked={!!ed.liberar_siguiente_nivel_al_aprobar}
                                onChange={(e) => updateEditDraft(test.id, { liberar_siguiente_nivel_al_aprobar: e.target.checked })}
                              />
                              Liberar siguiente nivel al aprobar
                            </label>
                          </div>

                          <div className="ltp-actions ltp-mt-8">
                            <button onClick={() => saveEdit(test, nivel)} className="ltp-btn-primary">
                              <Save size={16} /> Guardar
                            </button>
                            <button onClick={cancelEdit} className="ltp-btn">
                              <XIcon size={16} /> Cancelar
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="ltp-muted">Cargando…</div>
                      )}
                    </div>
                  ) : (
                    <>
                      {!isCreateOpen(nivel.id) ? (
                        <div className="ltp-actions">
                          <span style={{ color:"#374151" }}>Este nivel aún no tiene test.</span>
                          <button
                            className="ltp-btn-primary"
                            onClick={() => { ensureCreateDraft(nivel); openCreate(nivel.id); }}
                          >
                            <Plus size={16} /> Crear test
                          </button>
                        </div>
                      ) : (
                        <div className="ltp-grid">
                          <div className="ltp-form-grid">
                            <Field label="Nombre del test" hint="Como se mostrará al estudiante">
                              <input
                                placeholder={`Ej: "Test del nivel ${nivel.nombre}"`}
                                aria-label="Nombre del test"
                                value={cd.nombre}
                                onChange={(e) => updateCreateDraft(nivel.id, { nombre: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Cantidad de preguntas" hint="Total de ítems que tendrá el intento" suffix="preg.">
                              <input
                                type="number" min={1}
                                aria-label="Cantidad de preguntas"
                                value={cd.numero_preguntas}
                                onChange={(e) => updateCreateDraft(nivel.id, { numero_preguntas: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Porcentaje de aprobación" hint="Mínimo necesario para aprobar" suffix="%">
                              <input
                                type="number" min={0} max={100} step="0.01"
                                aria-label="Porcentaje de aprobación"
                                value={cd.porcentaje_aprobacion}
                                onChange={(e) => updateCreateDraft(nivel.id, { porcentaje_aprobacion: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Tiempo límite" hint="Duración total de cada intento" suffix="min">
                              <input
                                type="number" min={1}
                                aria-label="Tiempo límite en minutos"
                                value={cd.tiempo_limite_minutos}
                                onChange={(e) => updateCreateDraft(nivel.id, { tiempo_limite_minutos: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="Intentos permitidos" hint="Máximo de intentos por estudiante" suffix="intentos">
                              <input
                                type="number" min={1}
                                aria-label="Intentos permitidos"
                                value={cd.intentos_maximos}
                                onChange={(e) => updateCreateDraft(nivel.id, { intentos_maximos: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>

                            <Field label="UTMCoins premio" hint="Se otorgan en el primer aprobado" suffix="coins">
                              <input
                                type="number" min={0}
                                aria-label="UTMCoins premio"
                                value={cd.utmcoins_premio}
                                onChange={(e) => updateCreateDraft(nivel.id, { utmcoins_premio: e.target.value })}
                                className="ltp-input"
                              />
                            </Field>
                          </div>

                          <Field label="Descripción (opcional)" hint="Mensaje o instrucciones que verá el estudiante antes de iniciar" className="ltp-mt-8">
                            <textarea
                              placeholder="Ej: Este test evalúa los conceptos del nivel…"
                              aria-label="Descripción del test"
                              value={cd.descripcion}
                              onChange={(e) => updateCreateDraft(nivel.id, { descripcion: e.target.value })}
                              className="ltp-input ltp-textarea"
                            />
                          </Field>

                          <div className="ltp-actions">
                            <label className="ltp-checklabel">
                              <input
                                type="checkbox"
                                checked={cd.obligatorio_para_avanzar}
                                onChange={(e) => updateCreateDraft(nivel.id, { obligatorio_para_avanzar: e.target.checked })}
                              />
                              Obligatorio para avanzar
                            </label>
                            <label className="ltp-checklabel">
                              <input
                                type="checkbox"
                                checked={cd.liberar_siguiente_nivel_al_aprobar}
                                onChange={(e) => updateCreateDraft(nivel.id, { liberar_siguiente_nivel_al_aprobar: e.target.checked })}
                              />
                              Liberar siguiente nivel al aprobar
                            </label>
                          </div>

                          <div className="ltp-actions">
                            <button
                              onClick={() => createForLevel(nivel)}
                              className="ltp-btn-primary"
                              disabled={creating === nivel.id}
                              title="Crear test para este nivel"
                            >
                              <Plus size={16} /> {creating === nivel.id ? "Creando…" : "Crear test"}
                            </button>
                            <button onClick={() => closeCreate(nivel.id)} className="ltp-btn">
                              <XIcon size={16} /> Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {openQModal && currentTest && (
          <LevelTestQuestionsModal
            test={currentTest}
            onClose={() => { setOpenQModal(false); setCurrentTest(null); }}
          />
        )}
      </div>
    </>
  );
}
