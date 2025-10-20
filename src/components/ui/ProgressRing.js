"use client";

import React from "react";

/* ===== easing ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/* ===== estilos embebidos (inyectados una sola vez) ===== */
const CSS = `
.pr-wrap{ position:relative; display:inline-block; }
.pr-svg{ display:block; }
.pr-center{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; flex-direction:column; pointer-events:none; }
.pr-title{ font-size:.8rem; color:#6b7280; }
.pr-value{ font-size:1.4rem; font-weight:800; }
.pr-glow::after{
  content:"";
  position:absolute; inset:-6px; border-radius:9999px;
  box-shadow: 0 0 0 3px rgba(165,180,252,.35), 0 0 35px #a5b4fc;
  pointer-events:none; opacity:.6;
  animation: prPulseGlow 2.2s ease-in-out infinite;
}
@keyframes prPulseGlow{
  0%,100%{ opacity:.55 }
  50%{ opacity:.85 }
}
`;
function injectStylesOnce() {
  if (typeof document === "undefined") return;
  if (document.getElementById("pr-styles")) return;
  const s = document.createElement("style");
  s.id = "pr-styles";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/* ===== Helper: color por progreso (si no pasas color) ===== */
function defaultProgressColor(p) {
  const v = Number.isFinite(p) ? p : 0;
  if (v >= 80) return "#24a148";
  if (v >= 50) return "#ff8a00";
  if (v >= 20) return "#f1c21b";
  return "#c6c6c6";
}

/* ===== Componente ===== */
export default function ProgressRing({
  value = 0,               // 0..100
  size = 140,              // px
  stroke = 12,             // px
  track = "#eef2f7",
  color,                   // si no viene, se calcula con defaultProgressColor
  start = "top",           // "top" | "right" | "bottom" | "left"
  label,                   // string opcional (ej. "Progreso")
  showPercent = true,      // muestra % en el centro si no hay children
  animate = true,          // anima el valor
  duration = 700,          // ms
  glow = false,            // halo exterior
  ariaLabel,               // aria-label personalizado
  className = "",
  children,                // si lo pasas, reemplaza el centro
  // Si quieres controlar el color por fuera:
  getColor = defaultProgressColor,
}) {
  React.useEffect(injectStylesOnce, []);

  // animación del valor
  const [display, setDisplay] = React.useState(0);
  const prev = React.useRef(0);
  React.useEffect(() => {
    const end = Number(value) || 0;
    if (!animate) {
      setDisplay(Math.round(end));
      prev.current = end;
      return;
    }
    const startV = prev.current;
    const t0 = performance.now();
    let raf;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      setDisplay(Math.round(startV + (end - startV) * easeOutCubic(p)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(step);
    prev.current = end;
    return () => { if (raf) cancelAnimationFrame(raf); };
  }, [value, animate, duration]);

  const val = Math.max(0, Math.min(100, Number(display) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const startAngle =
    start === "right" ? 0 :
    start === "bottom" ? 90 :
    start === "left" ? 180 :
    -90; // top

  const strokeColor = color || getColor(val);

  return (
    <div
      className={`pr-wrap ${glow ? "pr-glow" : ""} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `${label ?? "Progreso"} ${val}%`}
      title={ariaLabel ?? `${label ?? "Progreso"} ${val}%`}
    >
      <svg width={size} height={size} className="pr-svg">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size/2}
          cy={size/2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - val / 100)}
          transform={`rotate(${startAngle} ${size/2} ${size/2})`}
          style={{ transition: "stroke-dashoffset .45s ease" }}
        />
      </svg>

      <div className="pr-center">
        {children ? children : (
          <>
            {label ? <span className="pr-title">{label}</span> : null}
            {showPercent ? <span className="pr-value" style={{ color: strokeColor }}>{val}%</span> : null}
          </>
        )}
      </div>
    </div>
  );
}
