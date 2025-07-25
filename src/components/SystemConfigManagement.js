import { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import { useFuncion } from "../context/FuncionContext";

const SystemConfigManagement = () => {
    const {
        getSystemConfigurations,
        updateSystemConfiguration,
        updateAllowedContentTypes
    } = useFuncion();
    const [configurations, setConfigurations] = useState([]);
    const [originals, setOriginals] = useState({});
    const [saving, setSaving] = useState(false);
    const opcionesDisponibles = ["nivel", "modulo", "componente", "tarea"];

    useEffect(() => {
        getSystemConfigurations()
            .then(data => {
                setConfigurations(data.configuraciones);
                setOriginals(
                    data.configuraciones.reduce((acc, c) => {
                        acc[c.clave] = c.valor;
                        return acc;
                    }, {})
                );
            })
            .catch(err => console.error("Error al obtener configuraciones:", err));
    }, [getSystemConfigurations]);

    const handleChange = (clave, valor) => {
        setConfigurations(prev =>
            prev.map(c => (c.clave === clave ? { ...c, valor } : c))
        );
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            for (let conf of configurations) {
                const original = originals[conf.clave];

                // Si no ha cambiado, ignorar
                if (conf.valor === original) continue;

                // Si es tipos_contenido_permitidos, usar función especial
                if (conf.clave === "tipos_contenido_permitidos") {
                    const nuevosTipos = JSON.parse(conf.valor);
                    await updateAllowedContentTypes(nuevosTipos);
                } else {
                    await updateSystemConfiguration(conf.clave, conf.valor);
                }
            }

            alert("Cambios guardados correctamente");
        } catch (err) {
            console.error("Error al guardar configuración:", err);
            alert("Ocurrió un error al guardar los cambios.");
        } finally {
            setSaving(false);
        }
    };
    const parseTiposContenido = () => {
        const config = configurations.find(c => c.clave === "tipos_contenido_permitidos");
        if (!config) return [];

        try {
            const parsed = JSON.parse(config.valor);
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            // Fallback para cuando llega como string plano "modulo, componente"
            return config.valor
                .split(",")
                .map(t => t.trim())
                .filter(Boolean);
        }
    };
    const handleAddTipoFromPreset = (tipo) => {
        const current = parseTiposContenido();
        if (!current.includes(tipo)) {
            const nuevos = [...current, tipo];
            handleChange("tipos_contenido_permitidos", JSON.stringify(nuevos));
        }
    };

    const handleRemoveTipo = (tipo) => {
        const current = parseTiposContenido();
        const nuevos = current.filter(t => t !== tipo);
        handleChange("tipos_contenido_permitidos", JSON.stringify(nuevos));
    };

    const grouped = configurations.reduce((acc, c) => {
        acc[c.categoria] = acc[c.categoria] || [];
        acc[c.categoria].push(c);
        return acc;
    }, {});

    return (
        <div style={{ marginTop: 40, maxWidth: 800, marginInline: "auto", fontFamily: "sans-serif" }}>
            {Object.entries(grouped).map(([categoria, items]) => (
                <div key={categoria} style={{ marginBottom: 32 }}>
                    <h3 style={{ borderBottom: "2px solid #ccc", paddingBottom: 8, fontSize: 20, color: "#2e7d32" }}>
                        {categoria.toUpperCase()}
                    </h3>
                    {items.map(c => (
                        <div key={c.clave} style={{ marginBottom: 20 }}>
                            <label style={{ fontWeight: "bold", display: "block", marginBottom: 6 }}>{c.descripcion}</label>
                            {c.clave === 'tipos_contenido_permitidos' ? (
                                <>
                                    {/* Chips de tipos ya seleccionados */}
                                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                                        {parseTiposContenido().map((tipo, index) => (
                                            <div
                                                key={index}
                                                style={{
                                                    background: "#e0f2f1",
                                                    padding: "4px 10px",
                                                    borderRadius: "16px",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    fontSize: 14,
                                                    color: "#00695c",
                                                    gap: 6,
                                                }}
                                            >
                                                {tipo}
                                                <X
                                                    size={14}
                                                    onClick={() => handleRemoveTipo(tipo)}
                                                    style={{ cursor: "pointer" }}
                                                />
                                            </div>
                                        ))}
                                    </div>

                                    {/* Botones de selección tipo roles */}
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                                        {opcionesDisponibles
                                            .filter((tipo) => !parseTiposContenido().includes(tipo))
                                            .map((tipo) => (
                                                <button
                                                    key={tipo}
                                                    onClick={() => handleAddTipoFromPreset(tipo)}
                                                    style={{
                                                        background: "#f1f8e9",
                                                        color: "#33691e",
                                                        border: "2px solid #c5e1a5",
                                                        padding: "6px 14px",
                                                        borderRadius: "16px",
                                                        fontSize: "14px",
                                                        fontWeight: "600",
                                                        cursor: "pointer",
                                                        textTransform: "capitalize",
                                                    }}
                                                    onMouseOver={(e) => {
                                                        e.target.style.background = "#dcedc8"
                                                    }}
                                                    onMouseOut={(e) => {
                                                        e.target.style.background = "#f1f8e9"
                                                    }}
                                                >
                                                    + {tipo}
                                                </button>
                                            ))}
                                    </div>

                                    <small style={{ color: "#6c757d", fontStyle: "italic", display: "block", marginTop: 4 }}>
                                        Selecciona entre nivel, módulo, componente o tarea. Puedes remover los que ya no apliquen.
                                    </small>
                                </>
                            ) : (
                                <input
                                    type="text"
                                    value={c.valor}
                                    onChange={e => handleChange(c.clave, e.target.value)}
                                    style={{
                                        width: "100%",
                                        padding: 8,
                                        border: "1px solid #ccc",
                                        borderRadius: "8px"
                                    }}
                                />
                            )}
                        </div>
                    ))}
                </div>
            ))}

            <button
                onClick={handleSave}
                disabled={saving}
                style={{
                    backgroundColor: "#2e7d32",
                    color: "white",
                    padding: "10px 20px",
                    border: "none",
                    borderRadius: "8px",
                    fontWeight: "bold",
                    fontSize: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    cursor: "pointer"
                }}
            >
                {saving ? "Guardando..." : <><Save size={16} /> Guardar cambios</>}
            </button>
        </div>
    );
};

export default SystemConfigManagement;
