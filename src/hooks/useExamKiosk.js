// src/hooks/useExamKiosk.js
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Kiosk/anti-trampas para exámenes:
 * - Cuenta "strikes" al perder foco, tab, o salir de fullscreen.
 * - Persiste en sessionStorage (no se reinicia al re-mount).
 * - Anti-rebote por debounceMs.
 * - Heartbeat: si sigues fuera de foco/FS, seguirá sumando strikes cada heartbeatMs.
 * - Resiliencia fullscreen: mejores fallbacks y reintentos controlados.
 */
export default function useExamKiosk(opts = {}) {
    const {
        maxViolations = 6,
        storageKey = "exam:kiosk:default",
        debounceMs = 1200,
        heartbeatMs = 5000,         // << NUEVO: re-cuenta si sigues fuera
        onViolation,                // ({ count, remaining, reason })
        onTooManyViolations,        // () => void
        onAttentionRequired,        // () => void
        countPageHide = true,
        preventDefaultOnHotkeys = true,
    } = opts;

    const [blocked, setBlocked] = useState(false);
    const [reason, setReason] = useState("");
    const runningRef = useRef(false);

    const graceUntilRef = useRef(0);
    const grantGrace = useCallback((ms = 1500) => {
        graceUntilRef.current = Date.now() + Math.max(0, ms);
    }, []);

    // ------- Persistencia por sessionStorage -------
    const loadCount = useCallback(() => {
        try {
            const raw = sessionStorage.getItem(`${storageKey}:violations`);
            const n = Number(raw);
            return Number.isFinite(n) && n >= 0 ? n : 0;
        } catch { return 0; }
    }, [storageKey]);

    const saveCount = useCallback((n) => {
        try { sessionStorage.setItem(`${storageKey}:violations`, String(Math.max(0, n))); } catch { }
    }, [storageKey]);

    const countRef = useRef(0);
    const lastStrikeRef = useRef(0);

    // Re-carga el contador si cambia el storageKey
    useEffect(() => {
        countRef.current = loadCount();
    }, [loadCount]);

    // ------- Helpers de estado -------
    const isFullscreen = () => {
        // Fullscreen "DOM API"
        const domFS = !!(
            document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.mozFullScreenElement ||
            document.msFullscreenElement
        );

        // Fullscreen "navegador" (F11). Comparamos viewport vs. pantalla
        const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;
        const vpW = window.innerWidth || 0;
        const vpH = window.innerHeight || 0;
        const sW = (window.screen && (window.screen.availWidth || window.screen.width)) || 0;
        const sH = (window.screen && (window.screen.availHeight || window.screen.height)) || 0;
        const browserFS = vpW && vpH && sW && sH && near(vpW, sW) && near(vpH, sH);

        // Algunos navegadores también exponen display-mode
        let displayModeFS = false;
        try {
            displayModeFS =
                (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches) ||
                (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches); // por si la PWA se abre sin UI
        } catch { }

        return domFS || browserFS || displayModeFS;
    };

    const computeBlocked = () => {
        const noFocus = !document.hasFocus?.() || document.hidden === true;
        const noFs = !isFullscreen();     // ← ahora evalúa también fullscreen por F11
        return noFocus || noFs;
    };

    const applyBlocked = useCallback((why = "") => {
        const b = computeBlocked();
        setBlocked(b);
        setReason(b ? (why || "Fuera de foco/Fullscreen") : "");
    }, []);

    // ------- Núcleo de strike -------
    const strike = useCallback((why = "focus_lost") => {
        const now = Date.now();

        // gracia: no sumar, pero refrescar UI
        if (now < graceUntilRef.current) {
            applyBlocked(why);
            return countRef.current;
        }

        // anti-rebote
        if (now - lastStrikeRef.current < debounceMs) {
            return countRef.current;
        }
        lastStrikeRef.current = now;

        // solo suma si hay condición real de bloqueo
        const b = computeBlocked();
        setBlocked(b);
        setReason(b ? why : "");

        let next = countRef.current + 1;
        countRef.current = next;
        saveCount(next);

        const remaining = Math.max(0, maxViolations - next);

        try { onViolation?.({ count: next, remaining, reason: why }); } catch { }

        if (next >= maxViolations) {
            try { onTooManyViolations?.(); } catch { }
        } else {
            try { onAttentionRequired?.(); } catch { }
        }
        return next;
    }, [debounceMs, maxViolations, onViolation, onTooManyViolations, onAttentionRequired, saveCount, applyBlocked]);

    const forgive = useCallback((n = 1) => {
        if (!Number.isFinite(n) || n <= 0) return countRef.current;
        let next = Math.max(0, countRef.current - n);
        countRef.current = next;
        saveCount(next);
        return next;
    }, [saveCount]);

    const getCount = useCallback(() => countRef.current, []);

    const reset = useCallback(() => {
        countRef.current = 0;
        saveCount(0);
        lastStrikeRef.current = 0;
    }, [saveCount]);

    // ------- Fullscreen robusto -------
    const _rawRequestFullscreen = async (el) => {
        // Añadimos opciones si el navegador las soporta (algunos ignoran el objeto)
        const opts = { navigationUI: "hide" };
        if (el.requestFullscreen) return el.requestFullscreen(opts).catch(() => el.requestFullscreen());
        if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
        if (el.mozRequestFullScreen) return el.mozRequestFullScreen();
        if (el.msRequestFullscreen) return el.msRequestFullscreen();
    };

    const requestFullscreen = useCallback(async () => {
        // Usamos el mejor elemento posible: raíz del documento
        const el = document.documentElement || document.body;
        try {
            await _rawRequestFullscreen(el);
        } catch {
            // Reintento con body como fallback
            try { await _rawRequestFullscreen(document.body); } catch { /* último intento fallido */ }
        }
        applyBlocked("request_fullscreen");
        // Evita strikes electrónicos pegados
        grantGrace(1600);
    }, [applyBlocked, grantGrace]);

    // ------- Listeners de eventos -------
    const handleVisibility = useCallback(() => {
        if (!runningRef.current) return;
        if (document.hidden) strike("visibility_hidden");
        else applyBlocked("visibility_change");
    }, [strike, applyBlocked]);

    const handleFocus = useCallback(() => {
        if (!runningRef.current) return;
        applyBlocked("focus");
    }, [applyBlocked]);

    const handleBlur = useCallback(() => {
        if (!runningRef.current) return;
        strike("window_blur");
    }, [strike]);

    const handleFullscreen = useCallback(() => {
        if (!runningRef.current) return;
        if (!isFullscreen()) strike("fullscreen_exit");
        else applyBlocked("fullscreen_enter");
    }, [strike, applyBlocked]);

    const handlePageHide = useCallback(() => {
        if (!runningRef.current) return;
        // iOS/Safari móviles reportan pagehide al ir al home/app.
        // Permite desactivarlo si no quieres strikes al cerrar la pestaña/ventana.
        if (countPageHide) strike("page_hide");
    }, [strike]);

    const keydownGuard = useCallback((e) => {
        if (!runningRef.current) return;
        const ctrlOrMeta = e.ctrlKey || e.metaKey;
        const k = (e.key || "").toLowerCase();
        // Navegación/Dev/Impresión/Guardar/Select All/etc.
        const navDev = ["t", "n", "w", "l", "p", "s", "u"]; // pestaña nueva, ventana, cerrar, login, print, save, view-source
        const devTools = (ctrlOrMeta && (e.shiftKey && ["i", "j"].includes(k))) || k === "f12";
        const clipboardOps = ctrlOrMeta && ["c", "x", "v", "a"].includes(k);
        if ((ctrlOrMeta && navDev.includes(k)) || devTools || clipboardOps) {
            if (preventDefaultOnHotkeys) {
                try { e.preventDefault(); e.stopPropagation(); } catch { }
            }
            strike("hotkey_navigation");
        }
    }, [strike]);

    // ------- Heartbeat para “sigo fuera” -------
    const heartbeatRef = useRef(null);
    const startHeartbeat = useCallback(() => {
        if (heartbeatRef.current) return;
        heartbeatRef.current = setInterval(() => {
            if (!runningRef.current) return;
            const now = Date.now();
            if (now < graceUntilRef.current) return;
            // si sigues bloqueado por más de heartbeatMs, suma otro
            if (computeBlocked()) {
                strike("still_blocked");
            }
        }, Math.max(2000, heartbeatMs)); // mínimo 2s
    }, [heartbeatMs, strike]);

    const stopHeartbeat = useCallback(() => {
        if (heartbeatRef.current) {
            clearInterval(heartbeatRef.current);
            heartbeatRef.current = null;
        }
    }, []);

    const handleResizeLikeFS = () => {
        if (!runningRef.current) return;
        // No sumamos strike en cada resize; solo re-evaluamos el estado
        applyBlocked("resize_sync");
    };

    // ------- Ciclo de vida -------
    const start = useCallback(async () => {
        if (runningRef.current) return;
        runningRef.current = true;

        applyBlocked("start");

        window.addEventListener("resize", handleResizeLikeFS);
        window.addEventListener("orientationchange", handleResizeLikeFS);

        document.addEventListener("visibilitychange", handleVisibility);
        window.addEventListener("focus", handleFocus);
        window.addEventListener("blur", handleBlur);

        document.addEventListener("fullscreenchange", handleFullscreen);
        document.addEventListener("webkitfullscreenchange", handleFullscreen);
        document.addEventListener("mozfullscreenchange", handleFullscreen);
        document.addEventListener("MSFullscreenChange", handleFullscreen);

        // iOS/Safari: al ir al home dispara "pagehide"
        window.addEventListener("pagehide", handlePageHide);

        document.addEventListener("keydown", keydownGuard, true);

        startHeartbeat();
    }, [applyBlocked, handleVisibility, handleFocus, handleBlur, handleFullscreen, handlePageHide, keydownGuard, startHeartbeat]);

    const stop = useCallback(async (clear = false) => {
        if (!runningRef.current) return;
        runningRef.current = false;

        window.removeEventListener("resize", handleResizeLikeFS);
        window.removeEventListener("orientationchange", handleResizeLikeFS);

        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("focus", handleFocus);
        window.removeEventListener("blur", handleBlur);

        document.removeEventListener("fullscreenchange", handleFullscreen);
        document.removeEventListener("webkitfullscreenchange", handleFullscreen);
        document.removeEventListener("mozfullscreenchange", handleFullscreen);
        document.removeEventListener("MSFullscreenChange", handleFullscreen);

        window.removeEventListener("pagehide", handlePageHide);

        document.removeEventListener("keydown", keydownGuard, true);

        stopHeartbeat();
        if (clear) reset();
    }, [handleVisibility, handleFocus, handleBlur, handleFullscreen, handlePageHide, keydownGuard, stopHeartbeat, reset]);

    // Re-sincroniza “blocked” en renders importantes
    useEffect(() => { applyBlocked("sync"); }, [applyBlocked]);

    return useMemo(() => ({
        // estado
        blocked,
        reason,
        // control
        start,
        stop,
        strike,
        forgive,
        requestFullscreen,
        grantGrace,
        // info
        getCount,
        maxViolations,
        storageKey,
    }), [blocked, reason, start, stop, strike, forgive, requestFullscreen, getCount, maxViolations, storageKey, grantGrace]);
}
