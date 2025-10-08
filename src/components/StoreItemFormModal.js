"use client";

import { useEffect, useState } from "react";

export default function StoreItemFormModal({ isOpen, onClose, onSubmit, item }) {
  const [form, setForm] = useState({
    nombre: "", descripcion: "", categoria: "item",
    precio_coins: 0, activo: true, stock_infinito: false, stock_actual: 0,
    imagen_url: "", badge: "", limit_per_user: ""
  });

  useEffect(() => {
    if (!isOpen) return;
    if (item) {
      setForm({
        nombre: item.nombre || "",
        descripcion: item.descripcion || "",
        categoria: item.categoria || "item",
        precio_coins: Number(item.precio_coins) || 0,
        activo: item.activo !== false,
        stock_infinito: item.stock_infinito === true,
        stock_actual: Number(item.stock_actual) || 0,
        imagen_url: item.imagen_url || "",
        badge: item.badge || "",
        limit_per_user: item.limit_per_user ?? ""
      });
    } else {
      setForm({
        nombre: "", descripcion: "", categoria: "item",
        precio_coins: 0, activo: true, stock_infinito: false, stock_actual: 0,
        imagen_url: "", badge: "", limit_per_user: ""
      });
    }
  }, [isOpen, item]);

  if (!isOpen) return null;

  const submit = (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      precio_coins: Number(form.precio_coins) || 0,
      stock_actual: Number(form.stock_actual) || 0,
      limit_per_user: form.limit_per_user === "" ? null : Math.max(0, Number(form.limit_per_user) || 0),
    };
    onSubmit(payload);
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <h3>{item?.id ? "Editar ítem" : "Nuevo ítem"}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <label className="label">Nombre</label>
            <input value={form.nombre} onChange={e=>setForm(f=>({...f,nombre:e.target.value}))} required />

            <label className="label">Descripción</label>
            <textarea value={form.descripcion} onChange={e=>setForm(f=>({...f,descripcion:e.target.value}))} rows={3} />

            <div className="grid2">
              <div>
                <label className="label">Categoría</label>
                <select value={form.categoria} onChange={e=>setForm(f=>({...f,categoria:e.target.value}))}>
                  <option value="item">item</option>
                  <option value="comodin">comodin</option>
                  <option value="boost">boost</option>
                  <option value="cosmético">cosmético</option>
                  <option value="skin">skin</option>
                  <option value="pase">pase</option>
                  <option value="proteccion">proteccion</option>
                </select>
              </div>
              <div>
                <label className="label">Precio (UTMCoins)</label>
                <input type="number" min={0} value={form.precio_coins} onChange={e=>setForm(f=>({...f,precio_coins:e.target.value}))} />
              </div>
            </div>

            <div className="grid2">
              <div>
                <label className="label">Límite por usuario</label>
                <input type="number" min={0} placeholder="vacío = sin límite"
                  value={form.limit_per_user ?? ""}
                  onChange={e=>setForm(f=>({...f,limit_per_user:e.target.value}))} />
              </div>
            </div>

            <div className="grid2">
              <label className="checkbox">
                <input type="checkbox" checked={form.activo} onChange={e=>setForm(f=>({...f,activo:e.target.checked}))} />
                <span>Activo</span>
              </label>

              <label className="checkbox">
                <input type="checkbox" checked={form.stock_infinito} onChange={e=>setForm(f=>({...f,stock_infinito:e.target.checked}))} />
                <span>Stock infinito</span>
              </label>
            </div>

            {!form.stock_infinito && (
              <>
                <label className="label">Stock actual</label>
                <input type="number" min={0} value={form.stock_actual} onChange={e=>setForm(f=>({...f,stock_actual:e.target.value}))} />
              </>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="primary">{item?.id ? "Guardar cambios" : "Crear ítem"}</button>
          </div>
        </form>
      </div>

      <style>{`
        .modal-overlay{ position:fixed; inset:0; background:rgba(0,0,0,.4); display:grid; place-items:center; z-index:1200; padding:12px; }
        .modal{ width:min(680px,100%); background:#fff; border:1px solid #e5e7eb; border-radius:16px; box-shadow:0 22px 60px rgba(0,0,0,.3); }
        .modal-header{ padding:14px 16px; border-bottom:1px solid #e5e7eb; display:flex; justify-content:space-between; align-items:center; }
        .modal-header h3{ margin:0; font-weight:900; }
        .icon-btn{ background:white; border:1px solid #e5e7eb; border-radius:10px; padding:6px 10px; cursor:pointer; }
        .modal-body{ padding:14px 16px; display:grid; gap:10px; }
        .label{ font-weight:800; color:#374151; }
        input, textarea, select{ width:100%; padding:10px 12px; border-radius:10px; border:1px solid #e5e7eb; }
        .grid2{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        .checkbox{ display:flex; align-items:center; gap:8px; font-weight:700; color:#374151; }
        .modal-actions{ padding:12px 16px; border-top:1px solid #e5e7eb; display:flex; justify-content:flex-end; gap:8px; }
        .ghost{ height:38px; padding:0 12px; border-radius:10px; border:1px solid #e5e7eb; background:white; }
        .primary{ height:38px; padding:0 12px; border-radius:10px; border:1px solid #2563eb; background:#2563eb; color:#fff; font-weight:900; }
        @media (max-width: 720px){ .grid2{ grid-template-columns:1fr; } }
      `}</style>
    </div>
  );
}
