// src/components/CourseEnrolledRoute.jsx
import React, { useEffect, useRef, useState } from "react";
import { useParams, Link, useOutletContext } from "react-router-dom";
import { useFuncion } from "../context/FuncionContext";
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from "../context/AuthContext";

export default function CourseEnrolledRoute({ children }) {
    const { setFooterVisible } = useOutletContext() || {};
    const { codigoCurso } = useParams();
    const { currentRole } = useAuth();
    const { resolveStudentCourseByCode, listMyCourses } = useFuncion();

    const [loading, setLoading] = useState(true);
    const [allowed, setAllowed] = useState(false);
    const [error, setError] = useState("");

    // Mantén las funciones estables vía ref (evita re-run por cambio de referencia)
    const fnsRef = useRef({ resolveStudentCourseByCode, listMyCourses });
    useEffect(() => { fnsRef.current = { resolveStudentCourseByCode, listMyCourses }; }, [resolveStudentCourseByCode, listMyCourses]);

    useEffect(() => {
        if (!setFooterVisible) return;
        // Oculta SOLO mientras valida
        if (loading) setFooterVisible(false);
        // Al desmontar, devolver visible
        return () => setFooterVisible(true);
    }, [loading, setFooterVisible]);

    useEffect(() => {
        let abort = false;
        const ctrl = new AbortController();
        (async () => {
            try {
                setLoading(true); setError("");
                console.log(currentRole)

                // Admin/Docente pasan sin requerir inscripción
                if (["administrador", "docente"].includes(String(currentRole).toLowerCase())) {
                    if (!abort) { setAllowed(true); setLoading(false); }
                    return;
                }

                const course = await fnsRef.current.resolveStudentCourseByCode(codigoCurso, { signal: ctrl.signal });
                let enrolled = !!course?.id;

                // Fallback por si tu endpoint no valida inscripción
                if (!enrolled && typeof fnsRef.current.listMyCourses === "function") {
                    const mine = await fnsRef.current.listMyCourses({ signal: ctrl.signal });
                    const arr = Array.isArray(mine?.items) ? mine.items : Array.isArray(mine) ? mine : [];
                    enrolled = arr.some(c => String(c.codigo_curso || c.codigo || c.code).toLowerCase() === String(codigoCurso).toLowerCase());
                }

                if (!abort) {
                    setAllowed(enrolled);
                    setLoading(false);
                    if (!enrolled) setError("No estás inscrito en este curso.");
                }
            } catch (e) {
                if (!abort) { setAllowed(false); setLoading(false); setError(e?.message || "No estás inscrito en este curso."); }
            }
        })();
        return () => { abort = true; ctrl.abort(); };
    }, [codigoCurso, currentRole]); // 👈 depende del código Y del rol actual

    if (loading) return <LoadingSpinner message="Cargando…" />;

    if (!allowed) {
        return (
            <div style={{ maxWidth: 720, margin: "40px auto", background: "#fff", borderRadius: 16, padding: 32, boxShadow: "0 8px 32px rgba(0,0,0,.08)" }}>
                <h2 style={{ marginBottom: 8 }}>Acceso denegado</h2>
                <p style={{ marginBottom: 16, color: "#6b7280" }}>{error}</p>
                <div style={{ display: "flex", gap: 12 }}>
                    <Link to="/" className="btn btn-primary">Ir al inicio</Link>
                    <button onClick={() => window.history.back()} className="btn">Volver</button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}