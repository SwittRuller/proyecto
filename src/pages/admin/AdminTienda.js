"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus, Pencil, Trash2, Eye, ToggleLeft, ToggleRight, Package, Coins, Filter,
  Lock, Check, RefreshCcw, Copy, Info
} from "lucide-react";
import LoadingSpinner from "../../components/LoadingSpinner";
import StoreItemFormModal from "../../components/StoreItemFormModal";
import { useFuncion } from "../../context/FuncionContext";

const toNumber = (v, d = 0) => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : d;
};
const pretty = (n) => new Intl.NumberFormat().format(toNumber(n, 0));

const ICON_BY_CAT = {
  comodin: Package,
  boost: Package,
  "cosmético": Package,
  skin: Package,
  pase: Package,
  proteccion: Package,
  item: Package
};

const normalizeItem = (raw = {}) => ({
  id: raw.id,
  nombre: raw.nombre || raw.name,
  descripcion: raw.descripcion || raw.description || "",
  categoria: String(raw.categoria || raw.tipo || "item").toLowerCase(),
  precio_coins: toNumber(raw.precio_coins ?? raw.price_coins ?? raw.price ?? 0),
  activo: (raw.activo ?? raw.active ?? true) === true,
  stock_infinito: raw.stock_infinito === true,
  stock_actual: toNumber(raw.stock_actual ?? raw.stock ?? 0),
  imagen_url: raw.imagen_url ?? "",
  badge: raw.badge ?? null,
  limit_per_user: raw.limit_per_user ?? null,
  ventas: raw.ventas ?? 0,
  fecha_creacion: raw.fecha_creacion,
  fecha_actualizacion: raw.fecha_actualizacion,
});

export default function AdminTienda() {
  const {
    // listado público (ya lo usas en Store)
    fetchStoreItems,
    // admin endpoints (añádelos en tu FuncionService: ver sección 3)
    adminListStoreItems,
    adminCreateStoreItem,
    adminUpdateStoreItem,
    adminDeleteStoreItem,
    adminRestockItem,
    adminToggleItemActive,
  } = useFuncion();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [activo, setActivo] = useState("all"); // all|true|false
  const [sort, setSort] = useState("popular"); // popular|new|price_asc|price_desc

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const [busyId, setBusyId] = useState(0);
  const [banner, setBanner] = useState({ type: "", msg: "" });

  const triggerBanner = (type, msg) => { setBanner({ type, msg }); setTimeout(()=>setBanner({type:"",msg:""}), 3000); };

  const load = async ({ keepPage=false } = {}) => {
    try {
      setLoading(true); setErr("");
      const query = {
        page: keepPage ? page : 1,
        limit: 20,
        search: search.trim(),
        category: category.trim(),
        sort,
        activo: activo === "all" ? "" : String(activo) // backend lo interpreta
      };
      const res = await (adminListStoreItems?.(query) || fetchStoreItems?.(query));
      const rawList = Array.isArray(res?.items) ? res.items : (res?.products || []);
      setItems(rawList.map(normalizeItem));
      const pag = res?.pagination || {};
      setPage(pag.page || 1);
      setTotalPages(pag.totalPages || 1);
    } catch (e) {
      setErr(e?.message || "No se pudo cargar la tienda.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [sort]);
  // búsqueda/filtros con submit explícito:
  const applyFilters = () => load({ keepPage:false });

  const categories = useMemo(() => {
    const set = new Set(items.map(i => i.categoria).filter(Boolean));
    return Array.from(set);
  }, [items]);

  const onCreate = () => { setEditingItem(null); setShowForm(true); };
  const onEdit = (it) => { setEditingItem(it); setShowForm(true); };
  const onDuplicate = (it) => {
    const clone = { ...it, id: undefined, nombre: `${it.nombre} (copia)`, activo: false };
    setEditingItem(clone);
    setShowForm(true);
  };

  const onSaveForm = async (payload) => {
    try {
      setBusyId(editingItem?.id || -1);
      if (editingItem?.id) {
        await adminUpdateStoreItem(editingItem.id, payload);
        triggerBanner("ok", "Ítem actualizado.");
      } else {
        await adminCreateStoreItem(payload);
        triggerBanner("ok", "Ítem creado.");
      }
      setShowForm(false); setEditingItem(null);
      await load({ keepPage:true });
    } catch (e) {
      triggerBanner("err", e?.message || "No se pudo guardar.");
    } finally {
      setBusyId(0);
    }
  };

  const onDelete = async (it) => {
    if (!window.confirm(`¿Eliminar “${it.nombre}”?`)) return;
    try {
      setBusyId(it.id);
      await adminDeleteStoreItem(it.id);
      triggerBanner("ok", "Ítem eliminado.");
      await load({ keepPage:true });
    } catch (e) {
      triggerBanner("err", e?.message || "No se pudo eliminar (puede tener compras).");
    } finally {
      setBusyId(0);
    }
  };

  const onToggleActive = async (it) => {
    try {
      setBusyId(it.id);
      await adminToggleItemActive(it.id, !it.activo);
      triggerBanner("ok", `Ítem ${it.activo ? "desactivado" : "activado"}.`);
      await load({ keepPage:true });
    } catch (e) {
      triggerBanner("err", e?.message || "No se pudo cambiar el estado.");
    } finally {
      setBusyId(0);
    }
  };

  const openRestock = (it) => { setRestockTarget(it);};
  const doRestock = async ({ delta }) => {
    try {
      setBusyId(restockTarget.id);
      await adminRestockItem(restockTarget.id, { delta });
      triggerBanner("ok", "Stock actualizado.");
     setRestockTarget(null);
      await load({ keepPage:true });
    } catch (e) {
      triggerBanner("err", e?.message || "No se pudo actualizar stock.");
    } finally {
      setBusyId(0);
    }
  };

  if (loading && !items.length) return <LoadingSpinner message="Cargando ítems de tienda..." />;

  return (
    <div className="store-admin">
      {/* Header */}
      <div className="page-header">
        <Link to="/admin" className="back-link">← Volver a Administración</Link>
        <div className="course-info">
          <div className="course-icon">🛒</div>
          <div>
            <h1>Gestionar Tienda</h1>
            <div className="course-details">
              <h2>Ítems canjeables por UTMCoins</h2>
              <p>Activa, edita, duplica o ajusta stock. Mantén tu catálogo impecable.</p>
            </div>
          </div>
        </div>
        {(err || banner.msg) && (
          <div className={`banner ${err ? "err" : banner.type}`}>{err || banner.msg}</div>
        )}
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-info">
          <Info size={16} className="muted" />
          <span className="muted">Los cosméticos no afectan rendimiento académico.</span>
        </div>
        <div className="toolbar-actions">
          <button className="btn primary" onClick={onCreate}><Plus className="w-4 h-4" /> Nuevo ítem</button>
        </div>
      </div>

      {/* Filtros */}
      <div className="filters-card">
        <div className="filters-grid">
          <div className="searchbox">
            <input
              placeholder="Buscar por nombre o descripción…"
              value={search}
              onChange={e=>setSearch(e.target.value)}
            />
          </div>

          <select value={category} onChange={e=>setCategory(e.target.value)}>
            <option value="">Categoría: Todas</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select value={activo} onChange={e=>setActivo(e.target.value)}>
            <option value="all">Estado: Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>

          <select value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="popular">Orden: Popular</option>
            <option value="new">Más nuevo</option>
            <option value="price_asc">Precio ↑</option>
            <option value="price_desc">Precio ↓</option>
          </select>

          <button className="btn ghost" onClick={applyFilters}><Filter className="w-4 h-4" /> Aplicar</button>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="skeletons"><div className="sk" /><div className="sk" /><div className="sk" /></div>
      ) : items.length ? (
        <div className="grid">
          {items.map((it) => {
            const Icon = ICON_BY_CAT[it.categoria] || Package;
            const locked = it.activo === false;
            return (
              <article className={`card ${locked ? "locked": ""}`} key={it.id}>
                <div className="icon"><Icon size={20} /></div>
                <div className="body">
                  <header className="head">
                    <h4 title={it.nombre}>{it.nombre}</h4>
                    <div className="price"><Coins size={14} /> {pretty(it.precio_coins)}</div>
                  </header>
                  <p className="desc">{it.descripcion || "—"}</p>
                  <div className="tags">
                    {it.categoria && <span className="pill">{it.categoria}</span>}
                    {it.badge && <span className="pill">{it.badge}</span>}
                    {typeof it.limit_per_user === "number" && <span className="pill">Límite usuario: {it.limit_per_user}</span>}
                    {it.stock_infinito ? <span className="pill">Stock: ∞</span> : <span className="pill">Stock: {it.stock_actual}</span>}
                    {locked ? <span className="pill warn"><Lock size={12} /> Inactivo</span> : <span className="pill ok"><Check size={12} /> Activo</span>}
                  </div>
                </div>

                <div className="actions">
                  <button className="mini" onClick={()=>onEdit(it)} title="Editar"><Pencil className="w-4 h-4" /></button>
                  <button className="mini" onClick={()=>onDuplicate(it)} title="Duplicar"><Copy className="w-4 h-4" /></button>
                  <button
                    className="mini"
                    onClick={()=>onToggleActive(it)}
                    disabled={busyId===it.id}
                    title={it.activo ? "Desactivar" : "Activar"}
                  >
                    {it.activo ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                  </button>
                  <button className="mini danger" onClick={()=>onDelete(it)} disabled={busyId===it.id} title="Eliminar">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty card">
          <div className="empty-icon">🧺</div>
          <h3>No hay ítems</h3>
          <p>Crea tu primer artículo para la tienda.</p>
          <button className="btn primary" onClick={onCreate}><Plus className="w-4 h-4" /> Nuevo ítem</button>
        </div>
      )}

      {/* Paginación simple */}
      {totalPages > 1 && (
        <div className="pager">
          <button className="btn ghost" disabled={page<=1} onClick={()=>{ setPage(p=>p-1); load({keepPage:true}); }}>Anterior</button>
          <span>Página {page} / {totalPages}</span>
          <button className="btn ghost" disabled={page>=totalPages} onClick={()=>{ setPage(p=>p+1); load({keepPage:true}); }}>Siguiente</button>
        </div>
      )}

      {/* Modales */}
      {showForm && (
        <StoreItemFormModal
          isOpen={showForm}
          onClose={()=>{ setShowForm(false); setEditingItem(null); }}
          onSubmit={onSaveForm}
          item={editingItem}
        />
      )}


      <style>{`
        .store-admin { padding:20px; max-width:1200px; margin:0 auto; }
        .page-header{ margin-bottom: 16px; }
        .back-link{ color:#6b7280; text-decoration:none; font-size:14px; font-weight:700; }
        .back-link:hover{ color:#2E7D32; }
        .course-info{ background:white; padding:18px; border-radius:14px; border:1px solid #e5e7eb; display:flex; gap:16px; align-items:center; box-shadow:0 4px 18px rgba(0,0,0,.06); margin-top:8px; }
        .course-icon{ font-size:2rem; }
        .course-info h1{ margin:0 0 6px; color:#2E7D32; font-weight:900; }
        .course-details h2{ margin:0; font-weight:800; font-size:1.05rem; }
        .course-details p{ margin:2px 0 0; color:#6b7280; }
        .banner{ margin-top:10px; padding:10px 12px; border-radius:12px; border:1px solid; }
        .banner.ok{ background:#ecfdf5; border-color:#a7f3d0; color:#065f46; }
        .banner.err{ background:#fef2f2; border-color:#fecaca; color:#991b1b; }

        .toolbar{ background:white; padding:12px 14px; border-radius:12px; border:1px solid #e5e7eb; margin:14px 0; display:flex; justify-content:space-between; align-items:center; }
        .toolbar-info{ display:flex; gap:8px; align-items:center; }
        .muted{ color:#6b7280; }
        .btn{ display:inline-flex; align-items:center; gap:8px; border-radius:10px; padding:10px 14px; font-weight:800; border:1px solid #e5e7eb; background:white; cursor:pointer; }
        .btn.primary{ background:linear-gradient(135deg,#2E7D32,#1B5E20); color:white; border-color:#2E7D32; }
        .btn.ghost{ background:white; color:#374151; }
        .btn:disabled{ opacity:.6; cursor:not-allowed; }

        .filters-card{ background:white; padding:12px; border-radius:12px; border:1px solid #e5e7eb; }
        .filters-grid{ display:grid; grid-template-columns: 1fr auto auto auto auto; gap:10px; }
        .searchbox input{ width:100%; padding:10px 12px; border-radius:10px; border:1px solid #e5e7eb; }
        select{ padding:10px 12px; border-radius:10px; border:1px solid #e5e7eb; }

        .grid{ display:grid; gap:12px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); margin-top:12px; }
        .card{ background:white; border:1px solid #e5e7eb; border-radius:14px; padding:12px; display:grid; grid-template-columns: 40px 1fr auto; gap:12px; align-items:flex-start; box-shadow:0 4px 12px rgba(0,0,0,.05); }
        .card.locked{ opacity:.8; }
        .icon{ width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:#f3f4f6;border:1px solid #e5e7eb; }
        .head{ display:flex; align-items:center; justify-content:space-between; gap:8px; }
        .head h4{ margin:0; font-size:1rem; color:#0b3b7a; }
        .price{ display:inline-flex; gap:6px; align-items:center; color:#047857; font-weight:900; }
        .desc{ margin:6px 0 8px; color:#4b5563; font-size:.92rem; }
        .tags{ display:flex; gap:6px; flex-wrap:wrap; }
        .pill{ border:1px solid #e5e7eb; border-radius:999px; padding:2px 8px; font-size:.75rem; color:#4b5563; }
        .pill.ok{ background:#dcfce7; border-color:#bbf7d0; color:#166534; }
        .pill.warn{ background:#fee2e2; border-color:#fecaca; color:#991b1b; }
        .actions{ display:flex; gap:6px; }
        .mini{ background:white; border:1px solid #e5e7eb; padding:6px 10px; border-radius:8px; cursor:pointer; color:#374151; }
        .mini:hover{ background:#f9fafb; }
        .mini.danger:hover{ background:#fef2f2; color:#dc2626; border-color:#ef4444; }

        .empty.card{ text-align:center; padding:28px; }
        .empty-icon{ font-size:2.4rem; margin-bottom:6px; }

        .skeletons{ display:grid; gap:12px; grid-template-columns: repeat(auto-fit,minmax(300px,1fr)); }
        .sk{ height:100px; background: linear-gradient(90deg,#f2f3f5 25%, #f6f7f9 37%, #f2f3f5 63%); background-size: 400% 100%; animation: shimmer 1.2s infinite; border-radius:12px; border:1px solid #e5e7eb; }
        @keyframes shimmer { 0% { background-position: 200% 0 } 100% { background-position: -200% 0 } }

        .pager{ display:flex; gap:10px; align-items:center; justify-content:center; margin:14px 0; }
        @media (max-width: 900px){ .filters-grid{ grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
