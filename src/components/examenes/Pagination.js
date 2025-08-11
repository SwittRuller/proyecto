export default function Pagination({ currentPage, totalPages, total, pageCount, onChange }) {
  const buttons = Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
    let pageNum; const tp = totalPages;
    if (tp <= 5) pageNum = i + 1;
    else if (currentPage <= 3) pageNum = i + 1;
    else if (currentPage >= tp - 2) pageNum = tp - 4 + i;
    else pageNum = currentPage - 2 + i;
    return pageNum;
  });

  return (
    <div style={{ background: "white", padding: 20, borderRadius: 12, boxShadow: "0 4px 20px rgba(0,0,0,.1)", marginTop: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ color: "#6c757d", fontSize: 14 }}>
        Mostrando {pageCount} de {total} horarios
        <br />Página {currentPage} de {totalPages}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button disabled={currentPage <= 1} onClick={() => onChange(1)}
          style={{ padding: "8px 12px", border: "1px solid #e9ecef", borderRadius: 6, cursor: currentPage <= 1 ? "not-allowed" : "pointer", opacity: currentPage <= 1 ? .5 : 1, background: currentPage <= 1 ? "#f8f9fa" : "white", fontSize: 14 }} title="Primera página">⏮️</button>

        <button disabled={currentPage <= 1} onClick={() => onChange(currentPage - 1)}
          style={{ padding: "8px 16px", border: "1px solid #e9ecef", borderRadius: 6, cursor: currentPage <= 1 ? "not-allowed" : "pointer", opacity: currentPage <= 1 ? .5 : 1, background: currentPage <= 1 ? "#f8f9fa" : "white" }}>
          ← Anterior
        </button>

        {buttons.map((p) => (
          <button key={p} onClick={() => onChange(p)}
            style={{ padding: "8px 12px", border: "1px solid #e9ecef", borderRadius: 6, cursor: "pointer", background: p === currentPage ? "#4CAF50" : "white", color: p === currentPage ? "white" : "#333", fontWeight: p === currentPage ? 600 : "normal" }}>
            {p}
          </button>
        ))}

        <button disabled={currentPage >= totalPages} onClick={() => onChange(currentPage + 1)}
          style={{ padding: "8px 16px", border: "1px solid #e9ecef", borderRadius: 6, cursor: currentPage >= totalPages ? "not-allowed" : "pointer", opacity: currentPage >= totalPages ? .5 : 1, background: currentPage >= totalPages ? "#f8f9fa" : "white" }}>
          Siguiente →
        </button>

        <button disabled={currentPage >= totalPages} onClick={() => onChange(totalPages)}
          style={{ padding: "8px 12px", border: "1px solid #e9ecef", borderRadius: 6, cursor: currentPage >= totalPages ? "not-allowed" : "pointer", opacity: currentPage >= totalPages ? .5 : 1, background: currentPage >= totalPages ? "#f8f9fa" : "white", fontSize: 14 }} title="Última página">⏭️</button>
      </div>
    </div>
  );
}
