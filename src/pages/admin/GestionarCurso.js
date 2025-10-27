// pages/admin/GestionarCurso.jsx
"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { useParams, Link } from "react-router-dom"
import { useCourseStructure } from "../../context/CourseStructureContext"
import LoadingSpinner from "../../components/LoadingSpinner"
import CourseStructurePreviewModal from "../../components/CourseStructurePreviewModal"
import StructureFormModal from "../../components/StructureFormModal"
import ModuleResourcesModal from "../../components/ModuleResourcesModal"
import StructureItem from "../../components/StructureItem"
import ActivityQuestionsModal from "../../components/ActivityQuestionsModal"
import ActivityGamesModal from "../../components/ActivityGamesModal"
import AIActivityQuestionsModal from "../../components/AIActivityQuestionsModal"
import AIActivityGamesModal from "../../components/AIActivityGamesModal"
import { Plus, Eye, Info, FolderOpen, HelpCircle, Gamepad2, Pencil, Trash2, FileBarChart2 } from "lucide-react"
import { useFuncion } from "../../context/FuncionContext"
import CourseReportModal from "../../components/CourseReportModal";


function useIsMobile(breakpoint = 900) {
  const query = `(max-width: ${breakpoint}px)`
  const get = () =>
    typeof window !== "undefined"
      ? window.matchMedia(query).matches
      : false
  const [isMobile, setIsMobile] = useState(get())

  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia(query)
    const handler = (e) => setIsMobile(e.matches)
    if (mq.addEventListener) mq.addEventListener("change", handler)
    else mq.addListener(handler)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", handler)
      else mq.removeListener(handler)
    }
  }, [query])

  return isMobile
}

// Buscar por id
function findById(items, id) {
  if (!id) return null
  const stack = [...(items || [])]
  while (stack.length) {
    const node = stack.pop()
    if (node.id === id) return node
    if (node.children?.length) stack.push(...node.children)
  }
  return null
}

// Obtener el camino de IDs (ancestros + el propio id)
function findPathIds(items, targetId) {
  const dfs = (nodes, curr) => {
    for (const n of nodes || []) {
      curr.push(n.id)
      if (n.id === targetId) return true
      if (n.children?.length && dfs(n.children, curr)) return true
      curr.pop()
    }
    return false
  }
  const tmp = []
  if (dfs(items, tmp)) return tmp
  return []
}

// Panel de detalle
function InspectorPanel({
  course,
  selectedItem,
  onAdd,
  onEdit,
  onDelete,
  onManageResources,
  onAddQuestion,
  onAddGame,
  onSelectChild,
  canHaveContent,
  contentTypesLoading,
  resourcesPreview,
  resourcesLoading,
  onOpenResourcesModal,
  onEditQuestion,
  onDeleteQuestion,
  onEditGame,
  onDeleteGame,
  parentNode,
  onGoToParent,
  onOpenReport,
  // 👇 nuevas
  inMobile = false,
  onMobileBack
}) {
  if (!selectedItem) {
    return (
      <div className="inspector-empty">
        <div className="inspector-empty-emoji">👈</div>
        <h3>Selecciona un elemento</h3>
        <p>El panel de la derecha mostrará sus detalles, acciones rápidas y vista de contenido.</p>
      </div>
    )
  }

  const isTask = selectedItem.tipo === "tarea"
  const canShowResources = !contentTypesLoading && canHaveContent(selectedItem.tipo)

  // Resumen hijos (no se mostrará en tareas)
  const childSummary = (() => {
    if (!selectedItem.children?.length) return "Sin elementos hijos."
    const counts = selectedItem.children.reduce((acc, ch) => {
      acc[ch.tipo] = (acc[ch.tipo] || 0) + 1
      return acc
    }, {})
    return Object.entries(counts).map(([k, v]) => `${v} ${k}${v > 1 ? "s" : ""}`).join(" • ")
  })()

  const activityCounts = (() => {
    if (isTask) {
      const p = selectedItem.preguntas?.length || 0
      const j = selectedItem.juegos?.length || 0
      return { p, j }
    }
    return { p: 0, j: 0 }
  })()

  // 🆕 builders: crear “actividad virtual” con id consistente
  const toPreguntaActivity = (q) => {
    const realId = q.estructura_pregunta_id ?? q.id ?? q.pregunta_id
    return {
      ...q,
      id: `pregunta-${realId}`,
      tipo: "actividad",
      tipo_actividad: "pregunta",
      parent_id: selectedItem.id,
    }
  }
  const toJuegoActivity = (g) => {
    const realId = g.estructura_juego_id ?? g.id ?? g.juego_id
    return {
      ...g,
      id: `juego-${realId}`,
      tipo: "actividad",
      tipo_actividad: "juego",
      parent_id: selectedItem.id,
    }
  }

  return (
    <div className={`inspector ${inMobile ? "inspector--mobile" : ""}`}>
      <div className="inspector-header">

        {inMobile && (
          <div style={{ marginBottom: 8 }}>
            <button
              className="btn ghost back-btn"
              onClick={onMobileBack}
              title="Volver a estructura"
            >
              ← Volver a estructura
            </button>
          </div>
        )}
        <div>
          {/* 🆕 Botón volver al padre */}
          {parentNode && (
            <div style={{ marginBottom: 8 }}>
              <button
                className="btn ghost back-btn"
                onClick={onGoToParent}
                title={`Ir a ${parentNode.tipo}`}
              >
                ← Volver a {parentNode.tipo}
              </button>
            </div>
          )}
          {console.log(selectedItem)}
          <h2 className="inspector-title">{selectedItem.nombre}</h2>
          <div className="inspector-subtitle">
            <span className={`badge badge-type badge-${selectedItem.tipo}`}>{selectedItem.tipo.toUpperCase()}</span>
            <span className={`badge ${selectedItem.activo ? "badge-active" : "badge-inactive"}`}>
              {selectedItem.activo ? "Activo" : "Inactivo"}
            </span>
            {selectedItem.duracion_estimada && <span className="meta-chip">⏱️ {selectedItem.duracion_estimada}</span>}
            <span className="meta-chip">ID: {selectedItem.id}</span>
            {course?.codigo_curso && <span className="meta-chip">Curso: {course.codigo_curso}</span>}
            {selectedItem.tipo === "tarea" && (
              <span className="meta-chip">🪙 {Number(selectedItem.utmcoins_recompensa ?? 20)} UTMCoins</span>
            )}
          </div>
        </div>
        <div className="inspector-actions">
          {canShowResources && (
            <button className="btn ghost" onClick={() => onManageResources(selectedItem)} title="Gestionar recursos">
              <FolderOpen className="w-4 h-4" /><span>Recursos</span>
            </button>
          )}
          {/* NUEVO: Reporte del nodo */}
          <button
            className="btn info ghost"
            onClick={() => onOpenReport && onOpenReport(selectedItem)}
            title="Generar reporte de este nodo"
          >
            <Eye className="w-4 h-4" /><span>Reporte</span>
          </button>

          <button className="btn ghost" onClick={() => onEdit(selectedItem)}>✏️ Editar</button>
          <button className="btn danger ghost" onClick={() => onDelete(selectedItem)}>🗑️ Eliminar</button>
        </div>
      </div>

      {selectedItem.descripcion && (
        <div className="inspector-section">
          <h4><Info className="w-4 h-4" /> Descripción</h4>
          <p className="desc">{selectedItem.descripcion}</p>
        </div>
      )}

      {/* Acciones contextuales */}
      <div className="inspector-section">
        <h4>Acciones rápidas</h4>
        <div className="quick-actions">
          {/* <button className="btn" onClick={() => (typeof onOpenReport === 'function') && onOpenReport()}>
           <FileBarChart2 className="w-4 h-4" /> Hacer reporte
         </button> */}
          {selectedItem.tipo === "nivel" && (
            <button className="btn" onClick={() => onAdd("modulo", selectedItem)}><Plus className="w-4 h-4" /> Módulo</button>
          )}
          {selectedItem.tipo === "modulo" && (
            <button className="btn" onClick={() => onAdd("componente", selectedItem)}><Plus className="w-4 h-4" /> Componente</button>
          )}
          {selectedItem.tipo === "componente" && (
            <button className="btn" onClick={() => onAdd("tarea", selectedItem)}><Plus className="w-4 h-4" /> Tarea</button>
          )}
          {selectedItem.tipo === "tarea" && (
            <>
              <button className="btn" onClick={() => onAddQuestion(selectedItem)}><HelpCircle className="w-4 h-4" /> Pregunta</button>
              <button className="btn" onClick={() => onAddGame(selectedItem)}><Gamepad2 className="w-4 h-4" /> Juego</button>
            </>
          )}
        </div>
      </div>

      {/* 🔕 Oculto en tareas: Estructura interna */}
      {!isTask && (
        <div className="inspector-section">
          <h4>Estructura interna</h4>
          <p className="muted">{childSummary}</p>
          {!!selectedItem.children?.length && (
            <ul className="child-list">
              {selectedItem.children.map((ch) => (
                <li key={ch.id}>
                  <button className="child-item" onClick={() => onSelectChild(ch.id)}>
                    <span className={`dot dot-${ch.tipo}`} />
                    <span className="child-name">{ch.nombre}</span>
                    <span className="child-type">{ch.tipo}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Actividades para tareas */}
      {isTask && (
        <div className="inspector-section">
          <h4>Actividades</h4>
          <div className="activities-counters">
            <span className="counter"><HelpCircle className="w-4 h-4" /> {activityCounts.p} preguntas</span>
            <span className="counter"><Gamepad2 className="w-4 h-4" /> {activityCounts.j} juegos</span>
          </div>

          {(selectedItem.preguntas?.length || 0) > 0 && (
            <>
              <h5 className="activities-subtitle">Preguntas</h5>
              <ul className="activity-list">
                {selectedItem.preguntas.map((q, idx) => {
                  const aq = toPreguntaActivity(q)
                  return (
                    <li key={`q-${idx}`} className="activity-row">
                      <span className="activity-pill">Pregunta</span>
                      <span className="activity-name">{q.titulo || q.enunciado || `Pregunta ${idx + 1}`}</span>
                      {q.nivel_dificultad && <span className="meta-chip">📊 {q.nivel_dificultad}</span>}
                      <span className="row-actions">
                        <button className="mini-btn" title="Editar" onClick={() => onEditQuestion(aq)}><Pencil className="w-4 h-4" /></button>
                        <button className="mini-btn danger" title="Eliminar" onClick={() => onDeleteQuestion(aq)}><Trash2 className="w-4 h-4" /></button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          {(selectedItem.juegos?.length || 0) > 0 && (
            <>
              <h5 className="activities-subtitle">Juegos</h5>
              <ul className="activity-list">
                {selectedItem.juegos.map((g, idx) => {
                  const ag = toJuegoActivity(g)
                  return (
                    <li key={`g-${idx}`} className="activity-row">
                      <span className="activity-pill purple">Juego</span>
                      <span className="activity-name">{g.nombre || `Juego ${idx + 1}`}</span>
                      {g.tipo_juego && <span className="meta-chip">🎮 {g.tipo_juego}</span>}
                      <span className="row-actions">
                        <button className="mini-btn" title="Editar" onClick={() => onEditGame(ag)}><Pencil className="w-4 h-4" /></button>
                        <button className="mini-btn danger" title="Eliminar" onClick={() => onDeleteGame(ag)}><Trash2 className="w-4 h-4" /></button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}

      {/* Recursos */}
      {canShowResources && (
        <div className="inspector-section">
          <h4>Recursos</h4>
          {resourcesLoading ? (
            <div className="muted">Cargando vista previa…</div>
          ) : resourcesPreview?.length ? (
            <>
              <ul className="resources-list">
                {resourcesPreview.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    {console.log(r)}
                    <span className="resource-dot" /> {r.titulo || r.nombre_original || `Recurso ${r.id}`}
                  </li>
                ))}
              </ul>
              <button className="btn ghost" onClick={onOpenResourcesModal}>
                <FolderOpen className="w-4 h-4" /> Gestionar todos los recursos
              </button>
            </>
          ) : (
            <div className="muted">Sin recursos. Puedes añadir desde “Recursos”.</div>
          )}
        </div>
      )}

      <style>{`
        .row-actions{ display:inline-flex; gap:6px; margin-left:auto; }
        .mini-btn{ background:white; border:1px solid #e5e7eb; padding:4px; border-radius:6px; cursor:pointer; color:#6b7280 }
        .mini-btn:hover{ background:#f3f4f6 }
        .mini-btn.danger:hover{ background:#fef2f2; color:#dc2626; border-color:#ef4444 }
      `}</style>
    </div>
  )
}

const GestionarCurso = () => {
  const { cursoId: courseId } = useParams()
  const [course, setCourse] = useState(null)
  const [structure, setStructure] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [expandedItems, setExpandedItems] = useState(new Set())

  // selección + recursos
  const [selectedId, setSelectedId] = useState(null)
  const [resourcesPreview, setResourcesPreview] = useState([])
  const [resourcesLoading, setResourcesLoading] = useState(false)

  const [pendingScrollId, setPendingScrollId] = useState(null)
  const [filterType, setFilterType] = useState("");          // ej: "opcion_multiple", "verdadero_falso", etc.
  const [filterDiff, setFilterDiff] = useState("");

  // ancho del panel izquierdo
  const [sidebarWidth, setSidebarWidth] = useState(360)
  const isResizingRef = useRef(false)
  const isMobile = useIsMobile(900)
  const [mobileView, setMobileView] = useState("tree") // 'tree' | 'inspector'

  // Modales
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showPreviewModal, setShowPreviewModal] = useState(false)
  const [showResourcesModal, setShowResourcesModal] = useState(false)
  const [showChooseActivityType, setShowChooseActivityType] = useState(false)
  const [showQuestionsModal, setShowQuestionsModal] = useState(false)
  const [showGamesModal, setShowGamesModal] = useState(false)
  const [showAIQuestionsModal, setShowAIQuestionsModal] = useState(false)
  const [showAIGamesModal, setShowAIGamesModal] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCtx, setReportCtx] = useState({ scope: "curso", node: null }) // { scope: 'curso'|'elemento', node?: selectedNode }

  // Form
  const [selectedItem, setSelectedItem] = useState(null)
  const [selectedParent, setSelectedParent] = useState(null)
  const [itemType, setItemType] = useState("nivel")
  const [preserveScrollPosition, setPreserveScrollPosition] = useState(false)

  // Drag & drop
  const [draggedItem, setDraggedItem] = useState(null)
  const [dragOverItem, setDragOverItem] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const layoutRef = useRef(null)
  const [bankLoading, setBankLoading] = useState(false)
  const [bankError, setBankError] = useState(null)
  const [bankQuestions, setBankQuestions] = useState([])
  const [bankSearch, setBankSearch] = useState("")
  const [showBankQuestionsModal, setShowBankQuestionsModal] = useState(false)
  const [showBankAIQuestionsModal, setShowBankAIQuestionsModal] = useState(false)
  const [selectedBankQuestion, setSelectedBankQuestion] = useState(null)

  const [banks, setBanks] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState(null);
  const [bankForm, setBankForm] = useState({ id: null, nombre: '', descripcion: '' });
  const [showBankForm, setShowBankForm] = useState(false);




  const {
    getCourseStructure,
    createStructureItem,
    updateStructureItem,
    deleteStructureItem,
    reorderStructureItems,
    getCourse,
    uploadStructureResources,
    getStructureResources,
    deleteModuleResource,
    viewModuleResource,
    createQuestion,
    createGame,
    updateQuestion,
    updateGame,
    deleteQuestion,
    deleteGame,
    toAbsoluteUrl,

  } = useCourseStructure()

  const {
    // estructura / tipos
    canHaveContent, contentTypesLoading,

    // bancos
    getCourseBanks, createCourseBank, updateCourseBank, deleteCourseBank,

    // preguntas por banco
    getBankQuestions, createBankQuestion, updateBankQuestion, deleteBankQuestion,
  } = useFuncion()

  // Cargar curso + estructura
  useEffect(() => {
    loadCourseData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId])

  useEffect(() => {
    if (!isMobile) setMobileView("tree") // en desktop siempre split
  }, [isMobile])


  const openCreateBankQuestion = () => {
    if (!selectedBankId) { alert("Crea o selecciona un banco primero"); return; }
    setSelectedBankQuestion(null);
    setShowBankQuestionsModal(true);
  };
  const openEditBankQuestion = (q) => { setSelectedBankQuestion(q); setShowBankQuestionsModal(true); };

  const openCreateBank = () => {
    setBankForm({ id: null, nombre: '', descripcion: '' });
    setShowBankForm(true);
  };
  const openEditBank = (b) => {
    setBankForm({ id: b.id, nombre: b.nombre || '', descripcion: b.descripcion || '' });
    setShowBankForm(true);
  };

  const saveBank = async () => {
    try {
      if (bankForm.id) {
        await updateCourseBank(courseId, bankForm.id, {
          nombre: bankForm.nombre, descripcion: bankForm.descripcion
        });
      } else {
        await createCourseBank(courseId, {
          nombre: bankForm.nombre, descripcion: bankForm.descripcion
        });
      }
      setShowBankForm(false);
      const list = await getCourseBanks(courseId);
      setBanks(list || []);
      if (!bankForm.id && list?.length) setSelectedBankId(list[list.length - 1].id);
    } catch (e) {
      setBankError(e.message);
    }
  };

  useEffect(() => {
    const run = async () => {
      if (course?.tipo !== "examen_solo") return;
      try {
        setBankError(null);
        const list = await getCourseBanks(courseId); // ← NUEVA RUTA
        setBanks(list || []);
        if (!selectedBankId && list?.length) setSelectedBankId(list[0].id);
      } catch (e) {
        setBankError(e.message);
        setBanks([]);
        setSelectedBankId(null);
      }
    };
    run();
  }, [course?.tipo, courseId, getCourseBanks]);  // ← dependencias

  const removeBank = async (b) => {
    console.log(b)
    if (!window.confirm(`¿Eliminar el banco "${b.nombre}"? (se desactivará)`)) return;
    try {
      await deleteCourseBank(courseId, b.id);
      const list = await getCourseBanks(courseId);
      setBanks(list || []);
      if (selectedBankId === b.id) setSelectedBankId(list?.[0]?.id ?? null);
    } catch (e) { setBankError(e.message); }
  };

  const toBankPayload = (q) => ({
    pregunta: q.enunciado ?? q.pregunta,
    tipo_pregunta: q.tipo_pregunta,
    opciones: q.opciones ?? null,
    respuesta_correcta: q.respuesta ?? q.respuesta_correcta ?? null,
    explicacion: q.explicacion ?? null,
    nivel_dificultad: q.nivel_dificultad ?? 'medio',
    puntos: q.puntos ?? 1,
    tiempo_limite_segundos: q.tiempo_limite_segundos ?? null,
    activo: q.activo ?? true,
  });


  const handleSaveBankQuestion = async (data) => {
    try {
      if (!selectedBankId) throw new Error("Selecciona un banco.");
      if (selectedBankQuestion?.id) {
        await updateBankQuestion(courseId, selectedBankId, selectedBankQuestion.id, data);
      } else {
        await createBankQuestion(courseId, selectedBankId, data);
      }
      setShowBankQuestionsModal(false); setSelectedBankQuestion(null);
      const res = await getBankQuestions(courseId, selectedBankId, {});
      setBankQuestions(res?.items || res?.questions || []);
    } catch (err) { setBankError(err.message); }
  };
  const handleSaveBankQuestionAI = async (aiConfig) => {
    try {
      if (!selectedBankId) throw new Error("Selecciona un banco.");
      await createBankQuestion(courseId, selectedBankId, aiConfig);
      setShowBankAIQuestionsModal(false);
      const res = await getBankQuestions(courseId, selectedBankId, {});
      setBankQuestions(res?.items || res?.questions || []);
    } catch (err) { setBankError(err.message); }
  };
  const removeBankQuestion = async (q) => {
    if (!window.confirm("¿Eliminar esta pregunta del banco?")) return;
    try {
      if (!selectedBankId) throw new Error("Selecciona un banco.");
      await deleteBankQuestion(courseId, selectedBankId, q.id);
      const res = await getBankQuestions(courseId, selectedBankId, {});
      setBankQuestions(res?.items || res?.questions || []);
    } catch (err) { setBankError(err.message); }
  };

  const filteredBank = useMemo(() => {
    const q = (bankSearch || "").trim().toLowerCase();
    const bySearch = (p) => {
      const enun = (p.pregunta || p.enunciado || p.titulo || "").toLowerCase();
      const tip = (p.tipo_pregunta || "").toLowerCase();
      const dif = (p.nivel_dificultad || "medio").toLowerCase();
      return !q || enun.includes(q) || tip.includes(q) || dif.includes(q);
    };
    const byType = (p) => !filterType || String(p.tipo_pregunta || "").toLowerCase() === filterType;
    const byDiff = (p) => !filterDiff || String(p.nivel_dificultad || "medio").toLowerCase() === filterDiff;
    return (bankQuestions || []).filter(p => bySearch(p) && byType(p) && byDiff(p));
  }, [bankQuestions, bankSearch, filterType, filterDiff]);


  const loadCourseData = async () => {
    const shouldPreserveScroll = preserveScrollPosition
    const scrollElement = document.documentElement || document.body
    const scrollY = shouldPreserveScroll ? scrollElement.scrollTop : 0
    const scrollX = shouldPreserveScroll ? scrollElement.scrollLeft : 0

    try {
      setLoading(!shouldPreserveScroll)
      setError(null)

      const [courseData, structureResponse] = await Promise.all([
        getCourse(courseId),
        getCourseStructure(courseId)
      ])

      setCourse(courseData)

      let structureData = []
      if (structureResponse) {
        if (structureResponse.structure) structureData = structureResponse.structure
        else if (Array.isArray(structureResponse)) structureData = structureResponse
      }
      setStructure(structureData)

      if (!shouldPreserveScroll && structureData.length > 0) {
        const newExpanded = new Set()
        structureData.forEach((item) => {
          newExpanded.add(item.id)
          item.children?.forEach((child) => newExpanded.add(child.id))
        })
        setExpandedItems(newExpanded)
      }

      setSelectedId(prev => prev ?? structureData[0]?.id ?? null)

      if (shouldPreserveScroll) {
        requestAnimationFrame(() => {
          scrollElement.scrollTo(scrollX, scrollY)
        })
      }
    } catch (err) {
      console.error("❌ Error cargando datos del curso:", err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Actualiza solo una tarea tras CRUD de actividades
  const updateTaskActivities = async (taskId) => {
    try {
      const structureResponse = await getCourseStructure(courseId)
      let newStructureData = []
      if (structureResponse) {
        if (structureResponse.structure) newStructureData = structureResponse.structure
        else if (Array.isArray(structureResponse)) newStructureData = structureResponse
      }
      setStructure(newStructureData)
    } catch (err) {
      console.error("❌ Error actualizando actividades:", err)
      setError(err.message)
    }
  }

  // Cargar vista previa de recursos al cambiar selección
  const selectedNode = useMemo(() => findById(structure, selectedId), [structure, selectedId])

  // 🆕 calcular padre del seleccionado usando la ruta
  const parentId = useMemo(() => {
    if (!selectedId) return null;
    const path = findPathIds(structure, selectedId);
    return path.length >= 2 ? path[path.length - 2] : null;
  }, [structure, selectedId]);

  const parentNode = useMemo(() => {
    return parentId ? findById(structure, parentId) : null;
  }, [structure, parentId]);

  useEffect(() => {
    const loadResources = async () => {
      if (!selectedNode) return
      if (!canHaveContent(selectedNode.tipo)) { setResourcesPreview([]); return }
      try {
        setResourcesLoading(true)
        const res = await getStructureResources(selectedNode.id)
        const list = Array.isArray(res) ? res : (res?.recursos || [])
        setResourcesPreview(list || [])
      } catch {
        setResourcesPreview([])
      } finally {
        setResourcesLoading(false)
      }
    }
    loadResources()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNode?.id])

  useEffect(() => {
    const load = async () => {
      if (course?.tipo !== "examen_solo") return;
      if (!selectedBankId) { setBankQuestions([]); return; }
      try {
        setBankLoading(true); setBankError(null);
        const res = await getBankQuestions(courseId, selectedBankId, {});
        const list = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : res?.questions || []);
        setBankQuestions(list || []);
      } catch (err) {
        setBankError(err.message); setBankQuestions([]);
      } finally { setBankLoading(false); }
    };
    load();
  }, [course?.tipo, courseId, selectedBankId, getBankQuestions]);

  // Expand/Collapse manual
  const toggleExpanded = (itemId) => {
    const next = new Set(expandedItems)
    next.has(itemId) ? next.delete(itemId) : next.add(itemId)
    setExpandedItems(next)
  }

  // 🆕 Auto-expandir ancestros y hacer scroll al seleccionar un nodo
  useEffect(() => {
    if (!selectedId || !structure?.length) return
    const path = findPathIds(structure, selectedId)
    if (!path.length) return
    setExpandedItems(prev => {
      const next = new Set(prev)
      path.forEach(id => next.add(id)) // expandimos toda la ruta
      return next
    })
    setPendingScrollId(selectedId)
  }, [selectedId, structure])

  useEffect(() => {
    if (!pendingScrollId) return
    const tryScroll = () => {
      const el = document.querySelector(`.structure-tree [data-node-id="${pendingScrollId}"]`)
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" })
        setPendingScrollId(null)
      } else {
        setTimeout(tryScroll, 80)
      }
    }
    tryScroll()
  }, [pendingScrollId, expandedItems])

  const getNextAvailableOrder = (parentItem = null) => {
    const getItemsAtLevel = (items, targetParentId) => {
      let result = []
      items.forEach((item) => {
        if (item.parent_id === targetParentId) result.push(item)
        if (item.children?.length) result = result.concat(getItemsAtLevel(item.children, targetParentId))
      })
      return result
    }
    const targetParentId = parentItem?.id || null
    const itemsAtSameLevel = getItemsAtLevel(structure, targetParentId)
    const maxOrder = itemsAtSameLevel.reduce((max, item) => Math.max(max, item.orden || 0), 0)
    return maxOrder + 1
  }

  const handleFormSubmit = async (formData) => {
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft

    const itemData = {
      ...formData,
      curso_id: courseId,
      parent_id: selectedParent?.id || null,
      tipo: itemType,
    }
    if (!selectedItem) itemData.orden = getNextAvailableOrder(selectedParent)

    if (selectedItem) await updateStructureItem(selectedItem.id, itemData)
    else await createStructureItem(itemData)

    setShowAddModal(false)
    setShowEditModal(false)
    resetForm()

    setPreserveScrollPosition(true)
    await loadCourseData()

    setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 50)
  }

  const resetForm = () => {
    setSelectedItem(null)
    setSelectedParent(null)
    setItemType("nivel")
  }

  // ====== Actividades
  const handleChooseActivity = ({ type, mode }) => {
    setShowChooseActivityType(false)
    if (type === "preguntas") {
      mode === "ia" ? setShowAIQuestionsModal(true) : setShowQuestionsModal(true)
    } else {
      mode === "ia" ? setShowAIGamesModal(true) : setShowGamesModal(true)
    }
  }

  const handleAddQuestion = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null)
    setShowQuestionsModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleAddGame = (parentTask) => {
    setSelectedParent(parentTask)
    setSelectedItem(null)
    setShowGamesModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleEditQuestion = (question) => {
    const parentTask = findById(structure, question.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(question)
    setShowQuestionsModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleEditGame = (game) => {
    const parentTask = findById(structure, game.parent_id)
    setSelectedParent(parentTask)
    setSelectedItem(game)
    setShowGamesModal(true)
    setSelectedId(parentTask?.id)
  }

  const handleDeleteQuestion = async (question) => {
    if (!window.confirm(`¿Eliminar la pregunta "${question.nombre || question.titulo || ""}"?`)) return
    try {
      const realId = parseInt(String(question.id).replace('pregunta-', ''))
      await deleteQuestion(realId)
      await updateTaskActivities(question.parent_id)
    } catch (err) { setError(err.message) }
  }

  const handleDeleteGame = async (game) => {
    if (!window.confirm(`¿Eliminar el juego "${game.nombre || ""}"?`)) return
    try {
      const realId = parseInt(String(game.id).replace('juego-', ''))
      await deleteGame(realId)
      await updateTaskActivities(game.parent_id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveQuestion = async (questionData) => {
    try {
      if (selectedItem?.estructura_pregunta_id) {
        await updateQuestion(selectedItem.estructura_pregunta_id, questionData)
      } else {
        await createQuestion(questionData)
      }
      setShowQuestionsModal(false)
      setSelectedItem(null); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveQuestionAI = async (aiConfig) => {
    try {
      await createQuestion({ estructura_id: selectedParent.id, ...aiConfig })
      setShowAIQuestionsModal(false); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveGame = async (gameData) => {
    try {
      if (selectedItem?.estructura_juego_id) {
        await updateGame(selectedItem.estructura_juego_id, gameData)
      } else {
        await createGame({ estructura_id: selectedParent.id, ...gameData })
      }
      setShowGamesModal(false)
      setSelectedItem(null); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  const handleSaveGameAI = async (aiConfig) => {
    try {
      await createGame({ estructura_id: selectedParent.id, ...aiConfig })
      setShowAIGamesModal(false); setSelectedParent(null)
      await updateTaskActivities(selectedParent.id)
    } catch (err) { setError(err.message) }
  }

  // ====== Estructura principal
  const handleAdd = (type, parent) => {
    setItemType(type)
    setSelectedParent(parent || null)
    setSelectedItem(null)
    setShowAddModal(true)
    if (parent?.id) setSelectedId(parent.id)
  }

  const handleEdit = (item) => {
    setSelectedItem(item)
    setItemType(item.tipo)
    setSelectedParent(item.parent_id ? { id: item.parent_id } : null)
    setShowEditModal(true)
    setSelectedId(item.id)
  }

  const onResizerDown = (e) => {
    e.preventDefault()
    isResizingRef.current = true
    document.body.classList.add('resizing') // cursor + bloquear selección
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.nombre}" y todo su contenido?"`)) return
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft
    try {
      await deleteStructureItem(item.id)
      setPreserveScrollPosition(true)
      await loadCourseData()
      if (selectedId === item.id) setSelectedId(null)
      setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 50)
    } catch (err) { setError(err.message) }
  }

  // Recursos
  const handleManageResources = (node) => {
    setSelectedItem(node)
    setShowResourcesModal(true)
    setSelectedId(node?.id)
  }
  // Abrir modal para reporte del curso
  const openCourseReport = () => {
    setReportCtx({ scope: "curso", node: null });
    setShowReportModal(true);
  };

  // Abrir modal para reporte del nodo
  const openNodeReport = (node) => {
    setReportCtx({ scope: "elemento", node });
    setShowReportModal(true);
  };


  // Drag & Drop (sin cambios funcionales)
  const handleDragStart = (e, item) => {
    setDraggedItem(item); setIsDragging(true)
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", item.id)
  }
  const handleDragEnd = () => { setDraggedItem(null); setDragOverItem(null); setIsDragging(false) }
  const handleDragOver = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move" }
  const handleDragEnter = (e, item) => { e.preventDefault(); if (draggedItem && draggedItem.id !== item.id && canDropOn(item)) setDragOverItem(item) }
  const handleDragLeave = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const { clientX: x, clientY: y } = e
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) setDragOverItem(null)
  }
  const canDropOn = (item) => draggedItem && draggedItem.id !== item.id && draggedItem.parent_id === item.parent_id

  const handleDrop = async (e, targetItem) => {
    e.preventDefault(); e.stopPropagation()
    if (!draggedItem || draggedItem.id === targetItem.id) { setDragOverItem(null); return }
    if (draggedItem.parent_id !== targetItem.parent_id) {
      setError("Solo se pueden reordenar elementos del mismo nivel")
      setDragOverItem(null); return
    }
    const scrollElement = document.documentElement || document.body
    const scrollY = scrollElement.scrollTop
    const scrollX = scrollElement.scrollLeft
    try {
      updateLocalStructureOrder(draggedItem, targetItem)
      await reorderStructureItems(draggedItem.id, targetItem.id)
      setError(null)
    } catch (err) {
      setError(`Error al reordenar: ${err.message}`)
      setPreserveScrollPosition(true)
      await loadCourseData()
      setTimeout(() => { scrollElement.scrollTo(scrollX, scrollY) }, 100)
    } finally {
      setDragOverItem(null)
      setPreserveScrollPosition(false)
      requestAnimationFrame(() => { scrollElement.scrollTo(scrollX, scrollY) })
    }
  }

  const updateLocalStructureOrder = (draggedItem, targetItem) => {
    setStructure((prev) => {
      const clone = JSON.parse(JSON.stringify(prev))
      const reorderInLevel = (items) => {
        const draggedParentId = draggedItem.parent_id
        const sameLevel = items.filter((it) => it.parent_id === draggedParentId)
        const otherLevels = items.filter((it) => it.parent_id !== draggedParentId)
        if (sameLevel.length < 2) {
          return items.map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        }
        const draggedExists = sameLevel.some((it) => it.id === draggedItem.id)
        const targetExists = sameLevel.some((it) => it.id === targetItem.id)
        if (!draggedExists || !targetExists) {
          return items.map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        }
        const draggedElement = sameLevel.find((it) => it.id === draggedItem.id)
        const withoutDragged = sameLevel.filter((it) => it.id !== draggedItem.id)
        const targetIndex = withoutDragged.findIndex((it) => it.id === targetItem.id)
        const originalDraggedIndex = sameLevel.findIndex((it) => it.id === draggedItem.id)
        const originalTargetIndex = sameLevel.findIndex((it) => it.id === targetItem.id)
        const insertIndex = originalDraggedIndex < originalTargetIndex ? targetIndex + 1 : targetIndex
        withoutDragged.splice(insertIndex, 0, { ...draggedElement, parent_id: draggedParentId })
        withoutDragged.forEach((it, idx) => { it.orden = idx + 1 })
        const result = [...otherLevels, ...withoutDragged].map((i) => ({ ...i, children: i.children ? reorderInLevel(i.children) : [] }))
        return result
      }
      return reorderInLevel(clone)
    })
  }

  // Resizer
  useEffect(() => {
    const onMove = (e) => {
      if (!isResizingRef.current) return
      setSidebarWidth(() => {
        const min = 260, max = 520
        return Math.min(max, Math.max(min, e.clientX - 16))
      })
    }
    const onUp = () => { isResizingRef.current = false }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
  }, [])

  useEffect(() => {
    const move = (e) => {
      if (!isResizingRef.current || !layoutRef.current) return
      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const rect = layoutRef.current.getBoundingClientRect()
      const left = rect.left
      const total = rect.width

      const MIN = 260
      // deja al menos 320px para el panel derecho + 8px del resizer
      const MAX_BY_LAYOUT = Math.min(520, total - 328)

      const next = Math.max(MIN, Math.min(MAX_BY_LAYOUT, clientX - left))
      setSidebarWidth(next)
      e.preventDefault()
    }

    const up = () => {
      if (!isResizingRef.current) return
      isResizingRef.current = false
      document.body.classList.remove('resizing')
    }

    window.addEventListener('mousemove', move, { passive: false })
    window.addEventListener('mouseup', up)
    window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up)

    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
    }
  }, [])

  // Render
  if (loading) return <LoadingSpinner message="Cargando estructura del curso..." />

  if (error && !course) {
    return (
      <div className="error-container">
        <div className="error-content">
          <div className="error-icon">⚠️</div>
          <h2>Error al cargar el curso</h2>
          <p>{error}</p>
          <button onClick={loadCourseData} className="retry-button">Reintentar</button>
        </div>
      </div>
    )
  }
  if (course?.tipo === "examen_solo") {
    return (
      <div className="course-management examSolo">
        {/* Header */}
        <div className="page-header">
          <Link to="/admin/cursos" className="back-link">← Volver a Cursos</Link>
          <div className="course-info">
            <div className="course-icon">🧠</div>
            <div>
              <h1>Banco de preguntas del curso</h1>
              <div className="course-details">
                <h2>{course?.nombre}</h2>
                <p>{course?.codigo_curso} • {course?.descripcion}</p>
              </div>
            </div>
          </div>
          {(error || bankError) && <div className="error-banner">{error || bankError}</div>}
          <div style={{ marginTop: 12 }}>
            <button
              className="btn info"
              onClick={() => { setReportCtx({ scope: "curso", node: null }); setShowReportModal(true); }}
            >
              <FileBarChart2 className="w-4 h-4" /> Reporte
            </button>
          </div>
        </div>

        {/* Bank bar (sticky) */}
        <div className="bankbar" role="region" aria-label="Banco de preguntas">
          <div className="bankbar-left">
            <label className="sr-only" htmlFor="bankSelect">Banco de preguntas</label>
            <select
              id="bankSelect"
              value={selectedBankId || ""}
              onChange={e => setSelectedBankId(e.target.value ? Number(e.target.value) : null)}
              className="bank-select"
              title="Banco de preguntas"
            >
              {banks.length === 0
                ? <option value="" disabled>— Sin bancos —</option>
                : banks.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.nombre} ({b.preguntas_count ?? 0})
                  </option>
                ))
              }
            </select>

            <div className="metrics">
              <span className="pill">Total: <strong>{bankQuestions.length}</strong></span>
              <span className="pill success">Creadas hoy: <strong>{bankQuestions.filter(x => {
                const d = (x.creado_en || x.created_at || "").slice(0, 10);
                const hoy = new Date().toISOString().slice(0, 10);
                return d === hoy;
              }).length}</strong></span>
            </div>
          </div>

          <div className="bankbar-right">
            <button className="btn ghost" onClick={openCreateBank} title="Crear nuevo banco">
              <Plus className="w-4 h-4" /> Nuevo banco
            </button>
            <button className="btn ghost" onClick={() => {
              const b = banks.find(x => x.id === selectedBankId);
              if (!b) { alert("Selecciona un banco"); return; }
              openEditBank(b);
            }} title="Editar banco seleccionado">
              <Pencil className="w-4 h-4" /> Editar banco
            </button>
            <button className="btn danger ghost" onClick={() => {
              const b = banks.find(x => x.id === selectedBankId);
              if (!b) { alert("Selecciona un banco"); return; }
              removeBank(b);
            }} title="Eliminar banco">
              <Trash2 className="w-4 h-4" /> Eliminar banco
            </button>
            <div className="bankbar-divider" />
            <button onClick={openCreateBankQuestion} className="btn primary" title="Crear nueva pregunta">
              <Plus className="w-4 h-4" /> Nueva pregunta
            </button>
            <button onClick={() => setShowBankAIQuestionsModal(true)} className="btn info" title="Generar con IA">
              <Eye className="w-4 h-4" /> Generar con IA
            </button>
          </div>
        </div>

        {/* Filtros + búsqueda (sin estado todas/activas/inactivas) */}
        <div className="filters-card">
          <div className="filters-grid">
            <div className="searchbox">
              <input
                type="text"
                placeholder="Buscar enunciado, tipo o dificultad…"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                aria-label="Buscar preguntas"
              />
            </div>

            {/* Tipo (dinámico) */}
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="select"
              title="Filtrar por tipo"
            >
              <option value="">Tipo: Todos</option>
              {[...new Set(bankQuestions.map(p => (p.tipo_pregunta || "").toLowerCase()).filter(Boolean))]
                .map(t => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}
            </select>

            {/* Dificultad */}
            <select
              value={filterDiff}
              onChange={e => setFilterDiff(e.target.value)}
              className="select"
              title="Filtrar por dificultad"
            >
              <option value="">Dificultad: Todas</option>
              <option value="facil">Fácil</option>
              <option value="medio">Medio</option>
              <option value="dificil">Difícil</option>
            </select>

            {(filterType || filterDiff || bankSearch) && (
              <button
                className="btn ghost clear-btn"
                onClick={() => { setFilterType(""); setFilterDiff(""); setBankSearch(""); }}
                title="Limpiar filtros"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Grid / contenido */}
        <div className="layout" style={{ gridTemplateColumns: "1fr" }}>
          <div className="content" style={{ minHeight: 420 }}>
            {bankLoading ? (
              <LoadingSpinner message="Cargando banco de preguntas..." />
            ) : filteredBank.length ? (
              <div className="bank-grid">
                {filteredBank.map((p) => {
                  const diff = String(p.nivel_dificultad || "medio").toLowerCase();
                  const tipo = String(p.tipo_pregunta || "").toLowerCase();
                  return (
                    <article className="qcard" key={p.id} aria-label={`Pregunta ${p.id}`}>
                      <header className="qcard-head">
                        <span className={`chip diff ${diff}`}>{diff}</span>
                        <span className="chip type">{tipo || "tipo"}</span>
                        <span className="id-chip">ID: {p.id}</span>
                      </header>

                      <h4 className="qtitle" title={p.pregunta || p.enunciado || p.titulo || `Pregunta #${p.id}`}>
                        {p.pregunta || p.enunciado || p.titulo || `Pregunta #${p.id}`}
                      </h4>

                      {p.explicacion && <p className="qhint">💡 {p.explicacion}</p>}

                      <footer className="qcard-actions">
                        <button className="mini-btn" title="Editar" onClick={() => openEditBankQuestion(p)}>
                          <Pencil className="w-4 h-4" /><span>Editar</span>
                        </button>
                        <button className="mini-btn danger" title="Eliminar" onClick={() => removeBankQuestion(p)}>
                          <Trash2 className="w-4 h-4" /><span>Eliminar</span>
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-structure card">
                <div className="empty-icon">📝</div>
                <h3>No hay preguntas en el banco</h3>
                <p>Comienza creando tu primera pregunta o genera un conjunto con IA.</p>
                <div className="empty-actions">
                  <button onClick={openCreateBankQuestion} className="add-first-level">
                    <Plus className="w-4 h-4" /> Nueva pregunta
                  </button>
                  <button onClick={() => setShowBankAIQuestionsModal(true)} className="btn info ghost">
                    <Eye className="w-4 h-4" /> Generar con IA
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* === Modal Crear/Editar Banco (con estilo) === */}
        {showBankForm && (
          <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="bankModalTitle">
            <div className="modal modal-bank">
              <div className="modal-header">
                <h3 id="bankModalTitle">{bankForm.id ? "Editar banco" : "Nuevo banco"}</h3>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowBankForm(false)}
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveBank();
                }}
              >
                <div className="modal-body">
                  <label className="label" htmlFor="bankName">Nombre del banco</label>
                  <input
                    id="bankName"
                    autoFocus
                    value={bankForm.nombre ?? ""}
                    onChange={(e) => setBankForm((f) => ({ ...f, nombre: e.target.value }))}
                    placeholder="Ej: Banco Unidad 1"
                    className="input"
                  />

                  <label className="label" htmlFor="bankDesc">Descripción (opcional)</label>
                  <textarea
                    id="bankDesc"
                    value={bankForm.descripcion ?? ""}
                    onChange={(e) => setBankForm((f) => ({ ...f, descripcion: e.target.value }))}
                    placeholder="Contexto del banco, alcance, temas…"
                    rows={4}
                    className="textarea"
                  />

                  <div className="hint-row">
                    <span className="muted">Puedes editar estos datos más adelante.</span>
                    <span className="counter">{(bankForm.descripcion?.length || 0)} caracteres</span>
                  </div>
                </div>

                <div className="modal-actions">
                  <button type="button" className="btn ghost" onClick={() => setShowBankForm(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn primary">
                    Guardar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}


        {/* Modales de preguntas */}
        <CourseReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          courseId={courseId}
          course={course}
          node={reportCtx.node}
          structure={structure}
        />
        <ActivityQuestionsModal
          isOpen={showBankQuestionsModal}
          onClose={() => { setShowBankQuestionsModal(false); setSelectedBankQuestion(null) }}
          onSubmit={handleSaveBankQuestion}
          selectedQuestion={selectedBankQuestion}
          parentId={selectedParent?.id}
          onSwitchToAI={() => { setShowBankQuestionsModal(false); setShowBankAIQuestionsModal(true) }}
          toAbsoluteUrlA={toAbsoluteUrl}
        />
        <AIActivityQuestionsModal
          isOpen={showBankAIQuestionsModal}
          onClose={() => setShowBankAIQuestionsModal(false)}
          onSubmit={handleSaveBankQuestionAI}
          parentId={null}
          onSwitchToManual={() => { setShowBankAIQuestionsModal(false); setShowBankQuestionsModal(true) }}
        />

        {/* ==== ESTILOS SCOPEADOS SOLO A .examSolo ==== */}
        <style>{`
        .examSolo.course-management { padding: 20px; max-width: 1200px; margin: 0 auto; background: #f8f9fa; }
        .examSolo .w-4{ width:16px } .examSolo .h-4{ height:16px }

        /* ===== Modal Nuevo/Editar Banco - tamaño y estética mejorados ===== */
.examSolo .modal-bank{
  width: 100%;
  max-width: 720px;               /* antes 480px */
  border-radius: 16px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  box-shadow: 0 16px 44px rgba(0,0,0,.22);
  background: #fff;
  transform: translateZ(0);
}

/* Barra superior de acento */
.examSolo .modal-bank::before{
  content:"";
  display:block;
  height: 4px;
  background: linear-gradient(90deg,#2E7D32,#1976D2);
}

.examSolo .modal-bank .modal-header{
  padding: 16px 20px;
  background: linear-gradient(180deg,#ffffff,#fafafa);
  display:flex; align-items:center; justify-content:space-between; gap:12px;
}
.examSolo .modal-bank .modal-header h3{
  margin:0;
  font-size: 1.25rem;
  font-weight: 900;
  letter-spacing: -.01em;
  color:#111827;
}
.examSolo .modal-bank .icon-btn{
  background:white;
  border:1.5px solid #e5e7eb;
  border-radius:10px;
  padding:8px 12px;
  cursor:pointer;
}
.examSolo .modal-bank .icon-btn:hover{ background:#f9fafb; }

.examSolo .modal-bank .modal-body{
  padding: 18px 20px;
  display: grid;
  gap: 12px;
}
.examSolo .modal-bank .label{
  font-size: .98rem;
  font-weight: 800;
  color:#374151;
}
.examSolo .modal-bank .input,
.examSolo .modal-bank .textarea{
  width:100%;
  font-size: 1rem;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  background: linear-gradient(180deg,#fff,#fdfdfd);
  box-shadow: inset 0 1px 0 rgba(0,0,0,.02);
}
.examSolo .modal-bank .input{ min-height: 46px; }
.examSolo .modal-bank .textarea{ min-height: 120px; resize: vertical; }

.examSolo .modal-bank .hint-row{
  display:flex; align-items:center; justify-content:space-between;
  gap:10px; margin-top: 2px;
}
.examSolo .modal-bank .hint-row .counter{
  font-size: .85rem; color:#6b7280;
}

/* Footer */
.examSolo .modal-bank .modal-actions{
  padding: 12px 20px;
  border-top: 1px solid #e5e7eb;
  display:flex; justify-content:flex-end; gap:10px; background:#fff;
}
.examSolo .modal-bank .modal-actions .btn{
  min-height: 46px;
  padding: 10px 16px;
  font-weight: 900;
  border-radius: 12px;
}

/* Por si no tienes .muted definido en este scope */
.examSolo .muted{ color:#6b7280; }

/* Responsive */
@media (max-width: 640px){
  .examSolo .modal-overlay{ padding: 12px; }
  .examSolo .modal-bank{ max-width: 100%; }
  .examSolo .modal-bank .modal-header{ padding: 14px 16px; }
  .examSolo .modal-bank .modal-body{ padding: 14px 16px; }
  .examSolo .modal-bank .modal-actions{ padding: 12px 16px; }
}

        /* Header */
        .examSolo .page-header { margin-bottom: 20px; }
        .examSolo .back-link {
          display:inline-flex; align-items:center; gap:8px; width:auto;
          color:#4b5563; text-decoration:none; font-size:14px; font-weight:700;
          padding:6px 10px; border-radius:8px; border:1px solid transparent;
        }
        .examSolo .back-link:hover { color:#2E7D32; background:#f3f4f6; border-color:#e5e7eb; }
        .examSolo .course-info {
          background:white; padding:18px; border-radius:14px; border:1px solid #e5e7eb;
          box-shadow:0 4px 18px rgba(0,0,0,.06); display:flex; align-items:center; gap:16px;
          margin-top:10px;
        }
        .examSolo .course-icon { font-size:2.2rem; }
        .examSolo .course-info h1 { font-size:1.5rem; color:#2E7D32; margin:0 0 6px 0; font-weight:800; letter-spacing:-.02em; }
        .examSolo .course-details h2 { font-size:1.05rem; color:#1f2937; margin:0 0 2px 0; font-weight:700; }
        .examSolo .course-details p { margin:0; color:#6b7280; font-size:.95rem; }
        .examSolo .error-banner{ background:#ffebee; border:1px solid #ef5350; color:#b71c1c; padding:10px 12px; border-radius:10px; margin-top:12px; }

        /* Bank bar */
        .examSolo .bankbar{
  display: flex;
  flex-wrap: wrap;            /* <- CLAVE */
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  overflow-x: hidden;         /* por si algún botón insiste en crecer */
  box-sizing: border-box;
}
        .examSolo .bankbar-left { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
        .examSolo .bankbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
        .examSolo .bankbar-divider { width: 1px; height: 28px; background: #e5e7eb; margin: 0 4px; }
        .examSolo .bank-select {
          padding: 10px 12px; min-width: 220px; max-width: 100%;
          border-radius: 10px; border: 1px solid #e5e7eb; background: #fff; font-weight: 600;
        }
        .examSolo .metrics { display: inline-flex; gap: 8px; flex-wrap: wrap; }
        .examSolo .pill {
          background: #f3f4f6; border: 1px solid #e5e7eb; padding: 4px 10px;
          border-radius: 999px; font-size: 12px; color: #374151;
        }
        .examSolo .pill.success { background: #dcfce7; border-color: #bbf7d0; color: #166534; }

        /* Botonera base */
        .examSolo .btn {
          display:inline-flex; align-items:center; gap:8px; width:auto;
          font-weight:800; border-radius:10px; padding:10px 14px;
          border:1px solid transparent; background:#2E7D32; color:white; cursor:pointer;
          box-shadow:0 2px 8px rgba(46,125,50,.2);
          transition: transform .12s ease, box-shadow .12s ease, background .12s ease;
        }
        .examSolo .btn:hover { transform: translateY(-1px); box-shadow:0 6px 14px rgba(46,125,50,.25); }
        .examSolo .btn:focus-visible { outline:3px solid rgba(46,125,50,.35); outline-offset:2px; }
        .examSolo .btn.ghost { background:white; color:#374151; border-color:#e5e7eb; box-shadow:none; }
        .examSolo .btn.ghost:hover { background:#f9fafb; }
        .examSolo .btn.danger { background:#dc2626; box-shadow:0 2px 8px rgba(220,38,38,.25); }
        .examSolo .btn.danger:hover { box-shadow:0 6px 14px rgba(220,38,38,.3); }
        .examSolo .btn.danger.ghost { background:white; color:#dc2626; border-color:#fecaca; }
        .examSolo .btn.danger.ghost:hover { background:#fef2f2; border-color:#ef4444; }
        .examSolo .btn.primary { background: linear-gradient(135deg,#2E7D32,#1B5E20); }
        .examSolo .btn.info { background: linear-gradient(135deg,#1976D2,#1565C0); }
        .examSolo .btn.info.ghost { background:white; color:#1565C0; border-color:#cfe3ff; }
        .examSolo .btn.info.ghost:hover { background:#f0f7ff; border-color:#90caf9; }

        /* Filtros */
        .examSolo .filters-card {
          background: white; border: 1px solid #e5e7eb; border-radius: 12px;
          padding: 12px; margin-bottom: 14px; box-shadow: 0 2px 10px rgba(0,0,0,.05);
        }
        .examSolo .filters-grid{
          display:grid; grid-template-columns: 1fr auto auto auto; gap:10px; align-items:center;
        }
        .examSolo .searchbox { position: relative; width:100%; }
        .examSolo .searchbox input {
          width: 80%; max-width: 80%; padding: 10px 12px 10px 36px;
          border-radius: 10px; border: 1px solid #e5e7eb; background: #fff;
        }
        .examSolo .searchbox::before {
          content: "🔎"; position: absolute; left: 12px; top: 50%; transform: translateY(-50%);
          pointer-events: none; opacity: .7;
        }
        .examSolo .select {
          padding: 10px 12px; border-radius: 10px; border: 1px solid #e5e7eb; background: #fff; min-width: 180px;
        }
        .examSolo .clear-btn { justify-self: end; }

        /* Grid tarjetas */
        .examSolo .bank-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 14px;
        }
        .examSolo .qcard {
          background: white; border: 1px solid #e5e7eb; border-radius: 14px; padding: 14px;
          box-shadow: 0 4px 16px rgba(0,0,0,.06);
          display: flex; flex-direction: column; gap: 10px;
          transition: transform .12s ease, box-shadow .12s ease;
        }
        .examSolo .qcard:hover { transform: translateY(-1px); box-shadow: 0 8px 18px rgba(0,0,0,.08); }
        .examSolo .qcard-head { display: flex; align-items: center; gap: 8px; }
        .examSolo .chip {
          font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; border: 1px solid #e5e7eb;
          text-transform: uppercase; letter-spacing: .02em;
        }
        .examSolo .chip.type { background: #eef2ff; color: #3730a3; border-color: #c7d2fe; }
        .examSolo .chip.diff { background: #f3f4f6; color: #374151; }
        .examSolo .chip.diff.facil  { background: #dcfce7; color: #166534; border-color: #bbf7d0; }
        .examSolo .chip.diff.medio  { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
        .examSolo .chip.diff.dificil{ background: #fee2e2; color: #991b1b; border-color: #fecaca; }
        .examSolo .id-chip { margin-left:auto; font-size:12px; color:#6b7280; }

        .examSolo .qtitle {
          margin: 0; font-size: 1rem; font-weight: 800; color: #111827;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
        .examSolo .qhint { margin: 0; color: #6b7280; font-size: .92rem; }

        .examSolo .qcard-actions {
          display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px;
        }
        .examSolo .mini-btn {
          background: white; border: 1px solid #e5e7eb; padding: 6px 10px; border-radius: 8px; cursor: pointer; color: #374151;
          display: inline-flex; align-items: center; gap: 6px; font-weight: 700;
        }
        .examSolo .mini-btn:hover { background: #f9fafb; }
        .examSolo .mini-btn.danger:hover { background: #fef2f2; color: #dc2626; border-color: #ef4444; }

        /* Empty state */
        .examSolo .card{
          background:white; border:1px solid #e5e7eb; border-radius:14px; padding:32px;
          box-shadow:0 2px 10px rgba(0,0,0,.05);
        }
        .examSolo .empty-structure { text-align:center; color:#6b7280; }
        .examSolo .empty-icon { font-size:3rem; margin-bottom: 10px; }
        .examSolo .empty-actions { margin-top: 12px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap; }
        .examSolo .add-first-level{
          background: linear-gradient(135deg,#2E7D32,#1B5E20); color:white; border:none; padding:12px 20px;
          border-radius:10px; font-weight:800; display:inline-flex; align-items:center; gap:8px; cursor:pointer;
          box-shadow: 0 6px 16px rgba(46,125,50,.25); transition: transform .12s ease, box-shadow .12s ease;
        }
        .examSolo .add-first-level:hover{ transform: translateY(-1px); box-shadow: 0 10px 18px rgba(46,125,50,.28); }

        /* Modal banco */
        .examSolo .modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,.45);
          display: grid; place-items: center; z-index: 1200; padding: 16px;
        }
        .examSolo .modal {
          background: #fff; border-radius: 14px; border: 1px solid #e5e7eb;
          width: 100%; max-width: 480px; box-shadow: 0 14px 40px rgba(0,0,0,.22);
          overflow: hidden;
        }
        .examSolo .modal-header{
          display:flex; align-items:center; justify-content:space-between; gap:8px;
          padding: 14px 16px; border-bottom:1px solid #e5e7eb;
        }
        .examSolo .modal-header h3{ margin:0; font-size:1.05rem; font-weight:800; color:#111827; }
        .examSolo .icon-btn{
          background:white; border:1px solid #e5e7eb; border-radius:8px; padding:6px 10px; cursor:pointer; color:#374151;
        }
        .examSolo .icon-btn:hover{ background:#f9fafb; }
        .examSolo .modal-body{ padding: 14px 16px; display:grid; gap:8px; }
        .examSolo .label{ font-size:.9rem; color:#374151; font-weight:700; }
        .examSolo .input, .examSolo .textarea{
          width:100%; padding:10px 12px; border-radius:10px; border:1px solid #e5e7eb; background:white;
        }
        .examSolo .textarea{ resize: vertical; }
        .examSolo .modal-actions{
          padding: 12px 16px; border-top:1px solid #e5e7eb; display:flex; justify-content:flex-end; gap:8px;
        }

        /* Responsive */
        @media (max-width: 900px) {
          .examSolo.course-management { padding: 14px; }
          .examSolo .bankbar { top: 8px; padding:10px 12px; gap:10px; }
          .examSolo .bank-select { min-width: 180px; }
          .examSolo .filters-grid{ grid-template-columns: 1fr; }
          .examSolo .select, .examSolo .clear-btn { width:100%; }
          .examSolo .bank-grid { grid-template-columns: 1fr; }
          .examSolo .course-info{ padding:14px; }
          .examSolo .modal{ max-width: 100%; }
        }
      `}</style>
      </div>
    )
  }



  return (
    <div className="course-management">
      {/* Header */}
      <div className="page-header">
        <Link to="/admin/cursos" className="back-link">← Volver a Cursos</Link>
        <div className="course-info">
          <div className="course-icon">🏗️</div>
          <div>
            <h1>Gestionar Estructura del Curso</h1>
            {course && (
              <div className="course-details">
                <h2>{course.nombre}</h2>
                <p>{course.codigo_curso} • {course.descripcion}</p>
              </div>
            )}
          </div>
        </div>
        {error && <div className="error-banner">{error}</div>}
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-info">
          <span>Estructura: NIVEL → MÓDULO → COMPONENTE → TAREA → ACTIVIDAD</span>
          {isDragging && <span className="drag-hint">Arrastrando elemento…</span>}
        </div>
        <div className="toolbar-actions">
          <button onClick={() => setShowPreviewModal(true)} className="preview-button" disabled={structure.length === 0}>
            <Eye className="w-4 h-4" /> Vista Previa
          </button>
          <button
            onClick={openCourseReport}
            className="add-level-button"
            title="Reportes del curso"
          >
            <FileBarChart2 className="w-4 h-4" /> Reporte
          </button>
          <button onClick={() => handleAdd("nivel")} className="add-level-button">
            <Plus className="w-4 h-4" /> Agregar Nivel
          </button>
        </div>
      </div>

      {/* Layout maestro–detalle */}
      {!isMobile ? (
        // ===== Desktop (split) =====
        <div
          className="layout"
          ref={layoutRef}
          style={{ gridTemplateColumns: `${sidebarWidth}px 8px 1fr` }}
        >
          <div className="sidebar">
            <div className="structure-tree">
              {structure.length === 0 ? (
                <div className="empty-structure">
                  <div className="empty-icon">📚</div>
                  <h3>No hay estructura definida</h3>
                  <p>Comienza agregando el primer nivel de tu curso</p>
                  <button onClick={() => handleAdd("nivel")} className="add-first-level">
                    <Plus className="w-4 h-4" /> Crear Primer Nivel
                  </button>
                </div>
              ) : (
                structure.map((item) => (
                  <StructureItem
                    key={item.id}
                    item={item}
                    level={0}
                    expandedItems={expandedItems}
                    onToggleExpanded={toggleExpanded}
                    onAdd={handleAdd}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onManageResources={handleManageResources}
                    draggedItem={draggedItem}
                    dragOverItem={dragOverItem}
                    isDragging={isDragging}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onDragOver={handleDragOver}
                    onDragEnter={handleDragEnter}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    canDropOn={canDropOn}
                    onAddQuestion={handleAddQuestion}
                    onAddGame={handleAddGame}
                    onEditQuestion={handleEditQuestion}
                    onEditGame={handleEditGame}
                    onDeleteQuestion={handleDeleteQuestion}
                    onDeleteGame={handleDeleteGame}
                    onSelect={(node) => {
                      setSelectedId(node.id)
                    }}
                    selectedId={selectedId}
                    isMobile={false}
                  />
                ))
              )}
            </div>
          </div>

          <div
            className="resizer"
            onMouseDown={onResizerDown}
            onTouchStart={onResizerDown}
            title="Arrastra para ajustar el ancho"
          />
          <div className="content">
            <InspectorPanel
              course={course}
              selectedItem={selectedNode}
              onAdd={handleAdd}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onManageResources={handleManageResources}
              onAddQuestion={handleAddQuestion}
              onAddGame={handleAddGame}
              onSelectChild={(childId) => setSelectedId(childId)}
              canHaveContent={canHaveContent}
              contentTypesLoading={contentTypesLoading}
              resourcesPreview={resourcesPreview}
              resourcesLoading={resourcesLoading}
              onOpenResourcesModal={() => selectedNode && handleManageResources(selectedNode)}
              onEditQuestion={handleEditQuestion}
              onDeleteQuestion={handleDeleteQuestion}
              onEditGame={handleEditGame}
              onDeleteGame={handleDeleteGame}
              parentNode={parentNode}
              onGoToParent={() => parentId && setSelectedId(parentId)}
              onOpenReport={openNodeReport}
              inMobile={false}
              onMobileBack={() => { }}
            />
          </div>
        </div>
      ) : (
        // ===== Móvil (maestro o detalle) =====
        <div className="layout layout--mobile">
          {mobileView === "tree" && (
            <div className="sidebar sidebar--mobile">
              <div className="structure-tree">
                {structure.length === 0 ? (
                  <div className="empty-structure">
                    <div className="empty-icon">📚</div>
                    <h3>No hay estructura definida</h3>
                    <p>Comienza agregando el primer nivel de tu curso</p>
                    <button onClick={() => handleAdd("nivel")} className="add-first-level">
                      <Plus className="w-4 h-4" /> Crear Primer Nivel
                    </button>
                  </div>
                ) : (
                  structure.map((item) => (
                    <StructureItem
                      key={item.id}
                      item={item}
                      level={0}
                      expandedItems={expandedItems}
                      onToggleExpanded={toggleExpanded}
                      onAdd={handleAdd}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                      onManageResources={handleManageResources}
                      draggedItem={draggedItem}
                      dragOverItem={dragOverItem}
                      isDragging={isDragging}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onDragOver={handleDragOver}
                      onDragEnter={handleDragEnter}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      canDropOn={canDropOn}
                      onAddQuestion={handleAddQuestion}
                      onAddGame={handleAddGame}
                      onEditQuestion={handleEditQuestion}
                      onEditGame={handleEditGame}
                      onDeleteQuestion={handleDeleteQuestion}
                      onDeleteGame={handleDeleteGame}
                      onSelect={(node) => { setSelectedId(node.id); setMobileView("inspector") }}
                      selectedId={selectedId}
                      isMobile={true}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {mobileView === "inspector" && (
            <div className="content content--mobile">
              <InspectorPanel
                course={course}
                selectedItem={selectedNode}
                onAdd={handleAdd}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onManageResources={handleManageResources}
                onAddQuestion={handleAddQuestion}
                onAddGame={handleAddGame}
                onSelectChild={(childId) => setSelectedId(childId)}
                canHaveContent={canHaveContent}
                contentTypesLoading={contentTypesLoading}
                resourcesPreview={resourcesPreview}
                resourcesLoading={resourcesLoading}
                onOpenResourcesModal={() => selectedNode && handleManageResources(selectedNode)}
                onEditQuestion={handleEditQuestion}
                onDeleteQuestion={handleDeleteQuestion}
                onEditGame={handleEditGame}
                onDeleteGame={handleDeleteGame}
                parentNode={parentNode}
                onGoToParent={() => parentId && setSelectedId(parentId)}
                onOpenReport={openNodeReport}
                inMobile={true}
                onMobileBack={() => setMobileView("tree")}
              />
            </div>
          )}
        </div>
      )}

      {/* Modales */}
      <CourseReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        courseId={courseId}
        course={course}
        node={reportCtx.node}
        structure={structure}
      />
      <StructureFormModal
        isOpen={showAddModal || showEditModal}
        onClose={() => { setShowAddModal(false); setShowEditModal(false); resetForm() }}
        onSubmit={handleFormSubmit}
        selectedItem={selectedItem}
        itemType={itemType}
        selectedParent={selectedParent}
      />

      <ActivityQuestionsModal
        isOpen={showQuestionsModal}
        onClose={() => { setShowQuestionsModal(false); setSelectedItem(null); setSelectedParent(null) }}
        onSubmit={handleSaveQuestion}
        selectedQuestion={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => { setShowQuestionsModal(false); setShowAIQuestionsModal(true) }}
        toAbsoluteUrlA={toAbsoluteUrl}
      />

      <AIActivityQuestionsModal
        isOpen={showAIQuestionsModal}
        onClose={() => { setShowAIQuestionsModal(false); setSelectedParent(null) }}
        onSubmit={handleSaveQuestionAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => { setShowAIQuestionsModal(false); setShowQuestionsModal(true) }}
      />

      <ActivityGamesModal
        isOpen={showGamesModal}
        onClose={() => { setShowGamesModal(false); setSelectedItem(null); setSelectedParent(null) }}
        onSubmit={handleSaveGame}
        selectedGame={selectedItem}
        parentId={selectedParent?.id}
        onSwitchToAI={() => { setShowGamesModal(false); setShowAIGamesModal(true) }}
      />

      <AIActivityGamesModal
        isOpen={showAIGamesModal}
        onClose={() => { setShowAIGamesModal(false); setSelectedParent(null) }}
        onSubmit={handleSaveGameAI}
        parentId={selectedParent?.id}
        onSwitchToManual={() => { setShowAIGamesModal(false); setShowGamesModal(true) }}
      />

      <ModuleResourcesModal
        isOpen={showResourcesModal}
        onClose={() => setShowResourcesModal(false)}
        selectedItem={selectedItem}
        onUploadResources={uploadStructureResources}
        onGetStructureResources={getStructureResources}
        onDeleteResource={deleteModuleResource}
        onViewResource={viewModuleResource}
      />

      <CourseStructurePreviewModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        course={course}
        structure={structure}
      />


      {/* Estilos (igual que tu versión previa) */}
      <style>{`
/* ===========================
   Base / layout
   =========================== */
.course-management{
  padding:20px; max-width:1400px; margin:0 auto; min-height:100vh;
  background:#f8f9fa; position:relative;
}
*,
*::before,
*::after{ box-sizing: border-box; }
.drag-hint{ color:#666; font-weight:500; margin-left:16px; font-size:14px; }
.page-header{ margin-bottom:24px; }
.back-link{ display:inline-flex; align-items:center; color:#6c757d; text-decoration:none; font-size:14px; font-weight:600; margin-bottom:16px; gap:8px; padding:6px 10px; border-radius:8px; }
.back-link:hover{ color:#2E7D32; background:#f3f4f6; }
.course-info{ background:white; padding:24px; border-radius:16px; box-shadow:0 4px 20px rgba(0,0,0,.08); display:flex; align-items:center; gap:16px; }
.course-icon{ font-size:clamp(2rem, 3.2vw, 3rem); }
.course-info h1{ font-size:clamp(1.2rem, 3.2vw, 1.8rem); color:#2E7D32; margin:0 0 8px 0; font-weight:800; letter-spacing:-.02em; }
.course-details h2{ font-size:clamp(1rem, 2.5vw, 1.3rem); color:#2c3e50; margin:0 0 4px 0; font-weight:700; }
.course-details p{ color:#6c757d; margin:0; font-size:clamp(.9rem, 2.3vw, .95rem); }
.error-banner{ background:#ffebee; border:1px solid #f44336; color:#d32f2f; padding:12px 16px; border-radius:10px; margin-top:16px; }

/* ===========================
   Toolbar
   =========================== */
.toolbar{
  background:white; padding:12px 14px; border-radius:12px; box-shadow:0 2px 10px rgba(0,0,0,0.06);
  margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;
}
.toolbar-info{ color:#6c757d; font-size:clamp(.85rem, 2.4vw, .95rem); font-weight:600; display:flex; align-items:center; gap:8px; }
.toolbar-actions{ display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.preview-button, .add-level-button{
  background:linear-gradient(135deg,#1976D2,#1565C0); color:white; border:none; padding:10px 14px; border-radius:10px; font-weight:800;
  cursor:pointer; display:flex; align-items:center; gap:8px; transition:.15s;
}
.add-level-button{ background:linear-gradient(135deg,#2E7D32,#1B5E20); }
.preview-button:hover:not(:disabled), .add-level-button:hover{ transform:translateY(-1px); box-shadow:0 6px 14px rgba(0,0,0,.18); }
.preview-button:disabled{ opacity:.6; cursor:not-allowed; }

/* ===========================
   Master–Detail layout
   =========================== */
.layout{
  display:grid; grid-template-columns:360px 8px 1fr;
  background:white; border-radius:16px; box-shadow:0 4px 20px rgba(0,0,0,0.08); overflow:hidden;
}
.sidebar{
  min-width:260px; max-width:520px; overflow:auto; height:calc(100vh - 280px);
}
.content{
  padding:16px; overflow:auto; height:calc(100vh - 280px); background:#fafafa; min-width:0;  /* min-width:0 evita overflow */
}
.resizer{ background:#eef2f7; cursor:col-resize; position:relative; }
.resizer:hover{ background:#dbe4ee; }
.resizer::after{ content:""; position:absolute; top:0; bottom:0; left:-6px; right:-6px; cursor:col-resize; }
.resizing, .resizing *{ cursor:col-resize !important; user-select:none !important; }

/* ===========================
   Árbol / estructura
   =========================== */
.structure-tree{ padding:12px; scroll-snap-type:y proximity; }
.structure-tree [data-node-id]{ scroll-snap-align:start; }
.child-list{ list-style:none; margin:8px 0 0; padding:0; display:grid; gap:6px; }
.child-item{
  width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; padding:10px 12px;
  background:white; border:1px solid #e5e7eb; border-radius:10px; cursor:pointer; min-width:0; /* no overflow horizontal */
}
.child-item:hover{ background:#f9fafb; }
.child-name{ flex:1; text-align:left; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.child-type{ font-size:12px; color:#6b7280; }
.dot{ width:10px; height:10px; border-radius:999px; display:inline-block; flex-shrink:0; }
.dot-nivel{ background:#2E7D32; } .dot-modulo{ background:#1976D2; } .dot-componente{ background:#7B1FA2; } .dot-tarea{ background:#F57C00; } .dot-actividad{ background:#D32F2F; }

/* ===========================
   Inspector
   =========================== */
.inspector{ display:flex; flex-direction:column; gap:14px; min-width:0; }
.inspector-header{
  display:flex; align-items:flex-start; justify-content:space-between; gap:10px; flex-wrap:wrap;
}
.inspector-title{
  margin:0 0 2px 0; font-size:clamp(1.05rem, 3vw, 1.35rem); font-weight:800; color:#111827; letter-spacing:-.01em;
  max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
.inspector-subtitle{ display:flex; gap:6px; flex-wrap:wrap; align-items:center; max-width:100%; }
.badge{ font-size:11px; font-weight:800; padding:2px 8px; border-radius:999px; border:1px solid transparent; white-space:nowrap; }
.badge-type{ background:#eef2ff; color:#3730a3; border-color:#c7d2fe; }
.badge-nivel{ background:#e8f5e9; color:#1b5e20; border-color:#c8e6c9; }
.badge-modulo{ background:#e3f2fd; color:#0d47a1; border-color:#bbdefb; }
.badge-componente{ background:#f3e5f5; color:#4a148c; border-color:#e1bee7; }
.badge-tarea{ background:#fff3e0; color:#e65100; border-color:#ffe0b2; }
.badge-actividad{ background:#ffebee; color:#b71c1c; border-color:#ffcdd2; }
.badge-active{ background:#dcfce7; color:#166534; border-color:#bbf7d0; }
.badge-inactive{ background:#fee2e2; color:#991b1b; border-color:#fecaca; }
.meta-chip{ font-size:12px; padding:2px 8px; background:#f3f4f6; border:1px solid #e5e7eb; border-radius:999px; white-space:nowrap; }
.inspector-actions{ display:flex; gap:8px; flex-wrap:wrap; }
.btn{
  background:#2E7D32; color:white; border:none; padding:8px 12px; border-radius:10px; font-weight:800;
  cursor:pointer; display:inline-flex; align-items:center; gap:8px; min-width:0;
}
.btn.ghost{ background:white; color:#374151; border:1px solid #e5e7eb; }
.btn.danger{ background:#dc2626; }
.btn.ghost:hover{ background:#f9fafb; }
.inspector-section h4{ margin:0 0 8px 0; font-size:clamp(.95rem, 2.6vw, 1rem); color:#111827; display:flex; gap:8px; align-items:center; }
.inspector-section .desc{ margin:0; color:#4b5563; }
.muted{ color:#6b7280; }

/* Actividades / recursos */
.activities-counters{ display:flex; gap:8px; margin-bottom:6px; flex-wrap:wrap; }
.counter{ background:#f3f4f6; border:1px solid #e5e7eb; padding:4px 8px; border-radius:999px; font-size:12px; display:inline-flex; align-items:center; gap:6px; }
.activities-subtitle{ margin:10px 0 4px; color:#374151; font-size:.95rem; }
.activity-list{ list-style:none; margin:0; padding:0; display:grid; gap:6px; }
.activity-row{
  display:flex; gap:8px; align-items:center; background:white; border:1px solid #e5e7eb; border-radius:10px; padding:8px 10px;
  min-width:0; overflow:hidden;
}
.activity-name{ flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.activity-pill{ font-size:11px; font-weight:800; padding:2px 8px; border-radius:999px; border:1px solid #f59e0b; background:#fffbeb; color:#92400e; white-space:nowrap; }
.activity-pill.purple{ border-color:#8b5cf6; background:#faf5ff; color:#5b21b6; }
.resources-list{ list-style:none; margin:6px 0 10px; padding:0; display:grid; gap:6px; }
.resources-list li{
  max-width:100%; overflow:hidden; white-space:nowrap; text-overflow:ellipsis;
}
.resource-dot{ width:6px; height:6px; background:#111827; border-radius:999px; display:inline-block; margin-right:6px; flex-shrink:0; }
.inspector-empty{ min-height:220px; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#6b7280; gap:8px; padding:20px; }
.inspector-empty-emoji{ font-size:48px; }

/* ===========================
   Empty / error cards
   =========================== */
.empty-structure{ padding:42px 16px; text-align:center; color:#6c757d; }
.empty-icon{ font-size:clamp(2.5rem, 7vw, 4rem); margin-bottom:12px; }
.add-first-level{
  background:linear-gradient(135deg,#2E7D32,#1B5E20); color:white; border:none; padding:12px 20px; border-radius:10px; font-weight:800;
  cursor:pointer; display:inline-flex; align-items:center; gap:8px; transition:.15s;
}
.add-first-level:hover{ transform:translateY(-1px); box-shadow:0 8px 16px rgba(46,125,50,.26); }
.error-container{ padding:40px 20px; text-align:center; }
.error-content{ background:white; padding:36px; border-radius:18px; box-shadow:0 8px 32px rgba(0,0,0,0.08); border:2px solid #f44336; max-width:520px; margin:0 auto; }
.error-icon{ font-size:4rem; margin-bottom:20px; }
.retry-button{ background:#f44336; color:white; border:none; padding:12px 24px; border-radius:10px; cursor:pointer; font-weight:800; }

/* ===========================
   Mobile single pane
   =========================== */
.layout--mobile{
  display:block; background:white; border-radius:14px; box-shadow:0 4px 20px rgba(0,0,0,.08); overflow:hidden;
}
.sidebar--mobile{ max-height:none; border-bottom:1px solid #e5e7eb; }
.content--mobile{
  padding:12px; background:#fafafa; width:100%;
  max-height:calc(100vh - 220px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y:auto; overflow-x:hidden;
}
/* botón volver */
.btn.back-btn{ font-weight:800; border-radius:10px; }

/* ===========================
   Inspector: modo móvil
   =========================== */
.inspector--mobile{ width:100%; max-width:100%; overflow-x:hidden; padding-bottom:72px; }
.inspector--mobile .inspector-header{
  position:sticky; top:0; z-index:5; background:#ffffffee; backdrop-filter:blur(4px);
  padding-top:8px; padding-bottom:10px; border-bottom:1px solid #e5e7eb;
}
.inspector--mobile .inspector-actions{
  display:grid; grid-template-columns:1fr 1fr; gap:8px; width:100%;
}
@media (max-width:420px){
  .inspector--mobile .inspector-actions{ grid-template-columns:1fr; }
}
.inspector--mobile .inspector-actions .btn{ width:100%; justify-content:center; min-height:42px; }
.inspector--mobile .inspector-section .desc{
  overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical;
}
.inspector--mobile .activity-name,
.inspector--mobile .child-name{
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
}
.inspector--mobile svg{ flex-shrink:0; }
/* acciones sticky al fondo */
@media (max-width:900px){
  .inspector--mobile .inspector-actions{
    position:sticky; bottom:0; background:#fffffff2; backdrop-filter:blur(3px);
    padding:10px; border:1px solid #e5e7eb; border-radius:12px; box-shadow:0 6px 24px rgba(0,0,0,.06);
  }
}

/* ===========================
   Responsive breakpoints
   =========================== */
@media (max-width:1100px){
  .layout{ border-radius:12px; }
}

@media (max-width:900px){
  /* evita cualquier scroll-x en móvil */
  .course-management{ overflow-x:hidden; }
  .layout{ grid-template-columns:1fr; }
  .resizer{ display:none; }
  .sidebar{ height:auto; max-height:48vh; border-bottom:1px solid #e5e7eb; }
  .content{ height:auto; padding:12px; }
  .toolbar{ padding:10px 12px; }
  .toolbar-actions{ width:100%; }
  .toolbar-actions .preview-button, .toolbar-actions .add-level-button{ width:100%; justify-content:center; }
  .inspector-header{ position:relative; }
  .inspector-actions{ margin-top:6px; }
}

@media (max-width:768px){
  .course-management{ padding:14px; }
  .course-info{ padding:16px; gap:12px; }
  .toolbar{ gap:8px; }
  .sidebar{ max-height:50vh; }
}

@media (max-width:480px){
  .page-header{ margin-bottom:16px; }
  .toolbar{ padding:8px; }
  .child-item, .activity-row{ padding:10px; }
  .btn, .preview-button, .add-level-button{ width:100%; justify-content:center; }
  .inspector-section h4{ gap:6px; }
  .meta-chip{ font-size:11px; }
}

/* ==== FIX DURO DE OVERFLOW EN MÓVIL (añadir al FINAL) ==== */

/* 1) Nunca scroll horizontal global */
html, body {
  max-width: 100%;
  overflow-x: hidden;
}

/* 2) Todo el contenedor respeta el ancho de la pantalla */
#root, .App, .course-management, .layout, .layout--mobile,
.sidebar, .sidebar--mobile, .content, .content--mobile {
  width: 100%;
  max-width: 100vw;
}

/* 3) En grid/flex: permitir encogerse y cortar correctamente */
.layout, .content, .sidebar,
.structure-tree, .inspector,
.inspector *, .child-item, .activity-row {
  min-width: 0 !important;
}

/* 4) Palabras/URLs súper largas no rompen el ancho */
.course-management * {
  overflow-wrap: anywhere;     /* preferible a break-word en móviles modernos */
  word-break: break-word;      /* respaldo */
  hyphens: auto;
}

/* 5) Filas con acciones: que los botones no empujen */
.row-actions { flex-shrink: 0; max-width: 50%; }
.row-actions .mini-btn { white-space: nowrap; }

/* 6) Nombres de hijos/actividades: elipsis sin desbordar */
.child-name, .activity-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 7) Listas de recursos: mismas reglas */
.resources-list li {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 8) Layout móvil: jamás permita scroll-x aunque algo intente crecer */
@media (max-width: 900px) {
  .course-management { overflow-x: hidden; }
  .layout { grid-template-columns: 1fr !important; }
  .resizer { display: none !important; }
}

/* 9) Examen solo: filtros y barra no se salen en pantallas chicas */
@media (max-width: 900px) {
  .examSolo .filters-grid { grid-template-columns: 1fr !important; }
  .examSolo .searchbox input { width: 100% !important; max-width: 100% !important; }
  .examSolo .bankbar { flex-wrap: wrap; }
  .examSolo .bankbar-right { width: 100%; display: flex; flex-wrap: wrap; gap: 8px; }
  .examSolo .bankbar-right .btn { flex: 1 1 160px; min-width: 0; }
  .examSolo .bank-select { min-width: 0; width: 100%; }
}

/* 10) Seguridad extra: nada dentro del inspector provoca scroll-x */
.inspector--mobile, .inspector--mobile * {
  overflow-x: hidden !important;
}

`}</style>

    </div>
  )
}

export default GestionarCurso
