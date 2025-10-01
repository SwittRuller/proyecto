import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFuncion } from "../../context/FuncionContext";
import { BookOpen, Edit3, ListChecks, Plus, ShieldCheck, RotateCcw, Save, X as XIcon } from "lucide-react";
import LevelTestQuestionsModal from "./tests/LevelTestQuestionsModal";

const fieldWrap = () => ({ display: "grid", gap: 4 });
const fieldLabel = () => ({ fontSize: 12, fontWeight: 700, color: "#111827" });
const fieldHint = () => ({ fontSize: 12, color: "#6b7280" });
const suffixPill = () => ({
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    borderRadius: 999,
    padding: "6px 8px",
    fontSize: 12,
    color: "#374151",
});

function Field({ label, hint, suffix, children, style }) {
    return (
        <div style={{ ...fieldWrap(), ...(style || {}) }}>
            {label ? <label style={fieldLabel()}>{label}</label> : null}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {children}
                {suffix ? <span style={suffixPill()}>{suffix}</span> : null}
            </div>
            {hint ? <small style={fieldHint()}>{hint}</small> : null}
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

    // Inicializa el borrador de creación con defaults si aún no existe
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

    const onNumChange = (testId, field) => (e) => {
        const v = e.target.value; // string
        // Permitir "" mientras escribe; si no, guarda la cadena tal cual (luego casteamos al guardar)
        updateEditDraft(testId, { [field]: v === "" ? "" : v });
    };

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
        // activo ya no se expone en UI, siempre true al enviar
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

    const levelsCacheRef = useRef(new Map()); // Map<courseId, Array<{nivel,test}>>
    const levelStatusCacheRef = useRef(new Map()); // Map<nivelId, {id,..} | null>
    const testDetailsCacheRef = useRef(new Map()); // Map<testId, testFull>

    const inflightCourseRef = useRef(new Map()); // Map<courseId, Promise>
    const inflightLevelRef = useRef(new Map());  // Map<nivelId, Promise<{id,..} | null>>
    const inflightTestRef = useRef(new Map());   // Map<testId, Promise<testFull>>

    const currentReqTokenRef = useRef(null);
    const didInitCoursesRef = useRef(false);

    // ======== CURSOS (carga una vez) ========
    useEffect(() => {
        if (didInitCoursesRef.current) return;
        didInitCoursesRef.current = true;

        let alive = true;
        (async () => {
            try {
                const data = await fetchCourses({ page: 1, limit: 1000, showAll: false });
                if (!alive) return;
                const list = data?.courses || [];
                setCourses(list);
                if (list[0]) setCourseId(list[0].id);
            } catch (e) {
                console.error(e);
            }
        })();
        return () => { alive = false; };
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
                // Desempaqueta formatos comunes: {test:{...}}, {data:{...}}, array, etc.
                const t =
                    (raw && typeof raw === "object" && ("id" in raw ? raw : null)) ||
                    (raw?.test && typeof raw.test === "object" ? raw.test : null) ||
                    (raw?.data && typeof raw.data === "object" ? raw.data : null) ||
                    (Array.isArray(raw) && raw[0] && typeof raw[0] === "object" ? raw[0] : null);
                if (!t || !("id" in t)) {
                    return null; // formato inesperado: no cacheamos
                }
                const normalized = {
                    id: t.id,
                    nombre: t.nombre,
                    descripcion: t.descripcion,
                    numero_preguntas: t.numero_preguntas,
                    porcentaje_aprobacion: Number(t.porcentaje_aprobacion),
                    tiempo_limite_minutos: t.tiempo_limite_minutos,
                    intentos_maximos: t.intentos_maximos,
                    utmcoins_premio: Number(t.utmcoins_premio ?? 0),
                    // activo no se muestra, pero por seguridad, si viene undefined lo tratamos como true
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
                            if (!minimal) {
                                out[i] = base;
                                continue;
                            }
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

    const refresh = () => {
        loadLevels({ revalidate: true });
    };

    // ======== Create drafts (por nivel) =========
    const getCreateDraft = (nivelId) => {
        return createDrafts[nivelId] || baseCreateDefaults;
    };
    const updateCreateDraft = (nivelId, patch) => {
        setCreateDrafts((prev) => ({
            ...prev,
            [nivelId]: { ...(prev[nivelId] || baseCreateDefaults), ...patch },
        }));
    };
    function toEditDraft(t, nivel) {
        return {
            nombre: (t?.nombre || `Test del nivel ${nivel?.nombre ?? ""}`).trim(),
            descripcion: t?.descripcion || "",
            numero_preguntas: Number(t?.numero_preguntas ?? 25),
            porcentaje_aprobacion: Number(t?.porcentaje_aprobacion ?? 70),
            tiempo_limite_minutos: Number(t?.tiempo_limite_minutos ?? 60),
            intentos_maximos: Number(t?.intentos_maximos ?? 3),
            utmcoins_premio: Number(t?.utmcoins_premio ?? 50),
            obligatorio_para_avanzar:
                typeof t?.obligatorio_para_avanzar === "boolean"
                    ? t.obligatorio_para_avanzar
                    : true,
            liberar_siguiente_nivel_al_aprobar:
                typeof t?.liberar_siguiente_nivel_al_aprobar === "boolean"
                    ? t.liberar_siguiente_nivel_al_aprobar
                    : true,
        };
    }

    // ======== Edit drafts (por test) =========
    const startEdit = async (test, nivel) => {
        // 1) Sembrar draft inmediato (sin esperar al backend)
        const seed = toEditDraft(test, nivel);
        setEditDrafts((prev) => ({ ...prev, [test.id]: seed }));
        setEditingId(test.id);

        // 2) Si existen detalles en backend, fusiónalos (sin pisar lo que el usuario ya tecleó)
        try {
            const full = await getTestDetails(test.id);
            if (full) {
                setEditDrafts((prev) => {
                    const cur = prev[test.id] || {};
                    // Sólo completa campos que aún están vacíos / indefinidos
                    const merged = {
                        ...cur,
                        nombre: cur.nombre ?? full.nombre,
                        descripcion: cur.descripcion ?? full.descripcion,
                        numero_preguntas:
                            cur.numero_preguntas === "" || cur.numero_preguntas == null ? full.numero_preguntas : cur.numero_preguntas,
                        porcentaje_aprobacion:
                            cur.porcentaje_aprobacion === "" || cur.porcentaje_aprobacion == null ? full.porcentaje_aprobacion : cur.porcentaje_aprobacion,
                        tiempo_limite_minutos:
                            cur.tiempo_limite_minutos === "" || cur.tiempo_limite_minutos == null ? full.tiempo_limite_minutos : cur.tiempo_limite_minutos,
                        intentos_maximos:
                            cur.intentos_maximos === "" || cur.intentos_maximos == null ? full.intentos_maximos : cur.intentos_maximos,
                        utmcoins_premio:
                            cur.utmcoins_premio === "" || cur.utmcoins_premio == null ? full.utmcoins_premio : cur.utmcoins_premio,
                        obligatorio_para_avanzar:
                            typeof cur.obligatorio_para_avanzar === "boolean" ? cur.obligatorio_para_avanzar : full.obligatorio_para_avanzar,
                        liberar_siguiente_nivel_al_aprobar:
                            typeof cur.liberar_siguiente_nivel_al_aprobar === "boolean" ? cur.liberar_siguiente_nivel_al_aprobar : full.liberar_siguiente_nivel_al_aprobar,
                    };
                    return { ...prev, [test.id]: merged };
                });

                // opcional: actualizar el item visible (sin perder el modo edición)
                // setLevels((prev) =>
                //     prev.map((row) =>
                //         row.nivel.id === nivel.id ? { ...row, test: { ...row.test, ...full } } : row
                //     )
                // );
            }
        } catch (err) {
            console.error("getTestDetails error:", err);
        }
    };


    const updateEditDraft = (testId, patch) => {
        setEditDrafts((prev) => ({
            ...prev,
            [testId]: { ...(prev[testId] || {}), ...patch },
        }));
    };
    const cancelEdit = () => {
        setEditingId(null);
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

            // Invalida caches y recarga
            levelStatusCacheRef.current.delete(nivel.id);
            levelsCacheRef.current.delete(Number(courseId));
            await loadLevels({ revalidate: true });

            // Limpiar draft y cerrar formulario de creación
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
            activo: true, // <-- siempre true al guardar
        };

        try {
            await adminUpdateLevelTest(test.id, payload);

            // Invalidar todas las cachés relevantes ANTES de recargar
            testDetailsCacheRef.current.delete(test.id);
            levelStatusCacheRef.current.delete(nivel.id);
            levelsCacheRef.current.delete(Number(courseId));

            // Recarga fresca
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
            <div style={{ background: "white", padding: 16, borderRadius: 12, marginBottom: 16, border: "1px solid #e5e7eb" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                    <div>
                        <h2 style={{ margin: 0, color: "#111827", fontSize: "1.25rem" }}>Tests de nivel</h2>
                        <p style={{ color: "#6b7280", marginTop: 6 }}>
                            Crea un test por nivel del curso. Si el nivel ya tiene test, no podrás crear otro.
                        </p>
                    </div>
                    <button onClick={refresh} title="Actualizar" style={btn()}>
                        <RotateCcw size={16} /> Actualizar
                    </button>
                </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, background: "#fff", padding: 12, border: "1px solid #e5e7eb", borderRadius: 12, marginBottom: 12 }}>
                <BookOpen size={18} />
                <span style={{ fontWeight: 700 }}>Curso</span>
                <select
                    value={courseId || ""}
                    onChange={(e) => setCourseId(Number(e.target.value))}
                    style={{ padding: "8px 10px", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}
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
                <div style={{ background: "#fff", padding: 16, borderRadius: 12, border: "1px solid #e5e7eb" }}>Cargando niveles…</div>
            ) : !levels.length ? (
                <div style={{ background: "#fff", padding: 16, borderRadius: 12, border: "1px solid #e5e7eb" }}>Este curso no tiene niveles.</div>
            ) : (
                <div style={{ display: "grid", gap: 12 }}>
                    {levels.map(({ nivel, test }) => {
                        // Estado derivado USADO (evita no-unused-vars)
                        const editing = !!(test && editingId === test.id);
                        const ed = editing ? editDrafts[test.id] : null;
                        // Draft de creación estable
                        const cd = createDrafts[nivel.id] ?? baseCreateDefaults;

                        return (
                            <section key={nivel.id} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 14 }}>
                                <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                                    <span style={{ fontWeight: 800 }}>{nivel.nombre}</span>
                                    <span style={{ color: "#6b7280" }}>ID: {nivel.id}</span>
                                    <div style={{ flex: 1 }} />
                                    {test ? (
                                        <span
                                            style={{
                                                border: "1px solid #bbf7d0",
                                                background: "#ecfdf5",
                                                color: "#065f46",
                                                padding: "4px 8px",
                                                borderRadius: 999,
                                                fontSize: 12,
                                                fontWeight: 700,
                                            }}
                                        >
                                            Tiene test ✓
                                        </span>
                                    ) : (
                                        <span style={{ border: "1px dashed #e5e7eb", padding: "4px 8px", borderRadius: 999, fontSize: 12 }}>Sin test</span>
                                    )}
                                </header>

                                {nivel.descripcion ? <p style={{ margin: "4px 0 10px", color: "#6b7280" }}>{nivel.descripcion}</p> : null}

                                {test ? (
                                    // ======== HAY TEST EN ESTE NIVEL ========
                                    <div style={{ display: "grid", gap: 8 }}>
                                        {/* MODO VISTA (resumen) */}
                                        {!editing ? (
                                            // === MODO VISTA ===
                                            <>
                                                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                    <ShieldCheck size={18} /> <b>{test.nombre || `Test del nivel ${nivel.nombre}`}</b>
                                                </div>

                                                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, color: "#374151" }}>
                                                    {"numero_preguntas" in test && (
                                                        <span>Preguntas: <b>{test.numero_preguntas}</b></span>
                                                    )}
                                                    {"porcentaje_aprobacion" in test && (
                                                        <span>• Aprobación: <b>{Number(test.porcentaje_aprobacion)}%</b></span>
                                                    )}
                                                    {"tiempo_limite_minutos" in test && (
                                                        <span>• Tiempo: <b>{test.tiempo_limite_minutos} min</b></span>
                                                    )}
                                                    {"intentos_maximos" in test && (
                                                        <span>• Intentos: <b>{test.intentos_maximos}</b></span>
                                                    )}
                                                    {"utmcoins_premio" in test && (
                                                        <span>• Premio: <b>+{Number(test.utmcoins_premio)} UTMCoins</b></span>
                                                    )}
                                                </div>

                                                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                                                    <button onClick={() => startEdit(test, nivel)} style={btn()} title="Editar aquí mismo">
                                                        <Edit3 size={16} /> Editar
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setCurrentTest({ ...test, nivelId: nivel.id });
                                                            setOpenQModal(true);
                                                        }}
                                                        style={btn()}
                                                        title="Agregar/editar preguntas"
                                                    >
                                                        <ListChecks size={16} /> Gestionar preguntas
                                                    </button>
                                                </div>
                                            </>
                                        ) : ed ? (
                                            // === MODO EDICIÓN === (usa ed)
                                            <>
                                                <div
                                                    style={{
                                                        display: "grid",
                                                        gap: 12,
                                                        gridTemplateColumns: "minmax(260px, 1.2fr) repeat(5, 1fr)",
                                                        alignItems: "start",
                                                    }}
                                                >
                                                    <Field label="Nombre del test" hint="Así se mostrará al estudiante">
                                                        <input
                                                            placeholder={`Ej: "Test del nivel ${nivel.nombre}"`}
                                                            aria-label="Nombre del test"
                                                            value={ed.nombre}
                                                            onChange={(e) => updateEditDraft(test.id, { nombre: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Cantidad de preguntas" hint="Total de ítems que tendrá el intento" suffix="preg.">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={ed.numero_preguntas ?? ""}   // permite ""
                                                            onChange={onNumChange(test.id, "numero_preguntas")}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Porcentaje de aprobación" hint="Mínimo necesario para aprobar" suffix="%">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={100}
                                                            step="0.01"
                                                            value={ed.porcentaje_aprobacion ?? ""}
                                                            onChange={onNumChange(test.id, "porcentaje_aprobacion")}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Tiempo límite" hint="Duración total de cada intento" suffix="min">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={ed.tiempo_limite_minutos ?? ""}
                                                            onChange={onNumChange(test.id, "tiempo_limite_minutos")}
                                                            style={input()}
                                                        />

                                                    </Field>

                                                    <Field label="Intentos permitidos" hint="Máximo de intentos por estudiante" suffix="intentos">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={ed.intentos_maximos ?? ""}
                                                            onChange={onNumChange(test.id, "intentos_maximos")}
                                                            style={input()}
                                                        />
                                                    </Field>
                                                    <Field label="UTMCoins premio" hint="Se otorgan en el primer aprobado" suffix="coins">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={ed.utmcoins_premio ?? ""}
                                                            onChange={onNumChange(test.id, "utmcoins_premio")}
                                                            style={input()}
                                                        />
                                                    </Field>
                                                </div>

                                                <Field label="Descripción (opcional)" hint="Mensaje o instrucciones que verá el estudiante antes de iniciar" style={{ marginTop: 8 }}>
                                                    <textarea
                                                        placeholder="Ej: Este test evalúa los conceptos del Nivel 1…"
                                                        aria-label="Descripción del test"
                                                        value={ed.descripcion}
                                                        onChange={(e) => updateEditDraft(test.id, { descripcion: e.target.value })}
                                                        style={{ ...input(), minHeight: 60, width: "100%" }}
                                                    />
                                                </Field>

                                                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 6 }}>
                                                    <label style={checkLabel()}>
                                                        <input
                                                            type="checkbox"
                                                            checked={!!ed.obligatorio_para_avanzar}
                                                            onChange={(e) => updateEditDraft(test.id, { obligatorio_para_avanzar: e.target.checked })}
                                                        />
                                                        Obligatorio para avanzar
                                                    </label>
                                                    <label style={checkLabel()}>
                                                        <input
                                                            type="checkbox"
                                                            checked={!!ed.liberar_siguiente_nivel_al_aprobar}
                                                            onChange={(e) => updateEditDraft(test.id, { liberar_siguiente_nivel_al_aprobar: e.target.checked })}
                                                        />
                                                        Liberar siguiente nivel al aprobar
                                                    </label>
                                                </div>

                                                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                                                    <button onClick={() => saveEdit(test, nivel)} style={btnPrimary()}>
                                                        <Save size={16} /> Guardar
                                                    </button>
                                                    <button onClick={cancelEdit} style={btn()}>
                                                        <XIcon size={16} /> Cancelar
                                                    </button>
                                                </div>
                                            </>
                                        ) : (
                                            /* opcional: skeleton mientras llega `ed` */
                                            <div style={{ padding: 8, color: "#6b7280" }}>Cargando…</div>
                                        )}
                                    </div>
                                ) : (
                                    // ======== NO HAY TEST EN ESTE NIVEL ========
                                    <>
                                        {!isCreateOpen(nivel.id) ? (
                                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                <span style={{ color: "#374151" }}>Este nivel aún no tiene test.</span>
                                                <button
                                                    style={btnPrimary()}
                                                    onClick={() => {
                                                        ensureCreateDraft(nivel);
                                                        openCreate(nivel.id);
                                                    }}
                                                >
                                                    <Plus size={16} /> Crear test
                                                </button>
                                            </div>
                                        ) : (
                                            <div style={{ display: "grid", gap: 10 }}>
                                                <div
                                                    style={{
                                                        display: "grid",
                                                        gap: 12,
                                                        gridTemplateColumns: "minmax(260px, 1.2fr) repeat(5, 1fr)",
                                                        alignItems: "start",
                                                    }}
                                                >
                                                    <Field label="Nombre del test" hint="Como se mostrará al estudiante">
                                                        <input
                                                            placeholder={`Ej: "Test del nivel ${nivel.nombre}"`}
                                                            aria-label="Nombre del test"
                                                            value={cd.nombre}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { nombre: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Cantidad de preguntas" hint="Total de ítems que tendrá el intento" suffix="preg.">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            aria-label="Cantidad de preguntas"
                                                            value={cd.numero_preguntas}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { numero_preguntas: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Porcentaje de aprobación" hint="Mínimo necesario para aprobar" suffix="%">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={100}
                                                            step="0.01"
                                                            aria-label="Porcentaje de aprobación"
                                                            value={cd.porcentaje_aprobacion}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { porcentaje_aprobacion: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Tiempo límite" hint="Duración total de cada intento" suffix="min">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            aria-label="Tiempo límite en minutos"
                                                            value={cd.tiempo_limite_minutos}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { tiempo_limite_minutos: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>

                                                    <Field label="Intentos permitidos" hint="Máximo de intentos por estudiante" suffix="intentos">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            aria-label="Intentos permitidos"
                                                            value={cd.intentos_maximos}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { intentos_maximos: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>
                                                    <Field label="UTMCoins premio" hint="Se otorgan en el primer aprobado" suffix="coins">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            aria-label="UTMCoins premio"
                                                            value={cd.utmcoins_premio}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { utmcoins_premio: e.target.value })}
                                                            style={input()}
                                                        />
                                                    </Field>
                                                </div>

                                                <Field label="Descripción (opcional)" hint="Mensaje o instrucciones que verá el estudiante antes de iniciar" style={{ marginTop: 8 }}>
                                                    <textarea
                                                        placeholder="Ej: Este test evalúa los conceptos del nivel…"
                                                        aria-label="Descripción del test"
                                                        value={cd.descripcion}
                                                        onChange={(e) => updateCreateDraft(nivel.id, { descripcion: e.target.value })}
                                                        style={{ ...input(), minHeight: 60, width: "100%" }}
                                                    />
                                                </Field>

                                                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                                                    <label style={checkLabel()}>
                                                        <input
                                                            type="checkbox"
                                                            checked={cd.obligatorio_para_avanzar}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { obligatorio_para_avanzar: e.target.checked })}
                                                        />
                                                        Obligatorio para avanzar
                                                    </label>
                                                    <label style={checkLabel()}>
                                                        <input
                                                            type="checkbox"
                                                            checked={cd.liberar_siguiente_nivel_al_aprobar}
                                                            onChange={(e) => updateCreateDraft(nivel.id, { liberar_siguiente_nivel_al_aprobar: e.target.checked })}
                                                        />
                                                        Liberar siguiente nivel al aprobar
                                                    </label>
                                                </div>

                                                <div style={{ display: "flex", gap: 8 }}>
                                                    <button
                                                        onClick={() => createForLevel(nivel)}
                                                        style={btnPrimary()}
                                                        disabled={creating === nivel.id}
                                                        title="Crear test para este nivel"
                                                    >
                                                        <Plus size={16} /> {creating === nivel.id ? "Creando…" : "Crear test"}
                                                    </button>
                                                    <button onClick={() => closeCreate(nivel.id)} style={btn()}>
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
                    onClose={() => {
                        setOpenQModal(false);
                        setCurrentTest(null);
                    }}
                />
            )}
        </>
    );
}

const input = () => ({
    padding: "8px 10px",
    border: "1px solid #e5e7eb",
    borderRadius: 8,
    background: "#fff",
});
const checkLabel = () => ({ display: "inline-flex", alignItems: "center", gap: 8, color: "#374151" });
const btn = () => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    border: "1px solid #e5e7eb",
    background: "#fff",
    borderRadius: 8,
    padding: "8px 10px",
    cursor: "pointer",
    textDecoration: "none",
    color: "#111827",
});
const btnPrimary = () => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    border: "1px solid #2563eb",
    background: "#2563eb",
    color: "#fff",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
});
