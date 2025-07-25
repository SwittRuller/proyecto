// pages/admin/AdminConfiguracion.jsx
"use client"

import { useState } from "react"
import { Link } from "react-router-dom"
import ContentTypeManagement from "../../components/ContentTypeManagement"
import SystemConfigManagement from "../../components/SystemConfigManagement"

const AdminConfiguracion = () => {
    const [showContentTypeModal, setShowContentTypeModal] = useState(false)

    return (
        <div style={{ padding: "40px 20px", maxWidth: "1400px", margin: "0 auto", background: "#f8f9fa", minHeight: "100vh" }}>
            {/* Header */}
            <div style={{ marginBottom: "32px" }}>
                <Link
                    to="/admin"
                    style={{
                        textDecoration: "none",
                        color: "#6c757d",
                        fontSize: "14px",
                        fontWeight: "500",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "16px",
                    }}
                >
                    ← Volver al Dashboard
                </Link>

                <div
                    style={{
                        background: "white",
                        padding: "32px",
                        borderRadius: "20px",
                        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
                        border: "1px solid rgba(0, 0, 0, 0.05)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                        <div style={{ fontSize: "3rem" }}>⚙️</div>
                        <div>
                            <h1 style={{ fontSize: "2.2rem", color: "#2E7D32", marginBottom: "8px", fontWeight: "800" }}>
                                Configuración General
                            </h1>
                            <p style={{ color: "#6c757d", margin: 0, fontSize: "1.1rem" }}>
                                Gestiona opciones administrativas y de sistema
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div
                style={{
                    background: "white",
                    padding: "32px",
                    borderRadius: "16px",
                    boxShadow: "0 4px 15px rgba(0, 0, 0, 0.05)",
                }}
            >
                <h2 style={{ marginBottom: 16 }}>Parámetros del Sistema</h2>
                <SystemConfigManagement />
            </div>

            {/* Modal para gestionar tipos de contenido */}
            <ContentTypeManagement
                isOpen={showContentTypeModal}
                onClose={() => setShowContentTypeModal(false)}
            />
        </div>
    )
}

export default AdminConfiguracion
