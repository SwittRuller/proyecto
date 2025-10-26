"use client";

import React from "react";

/* ===== easing ===== */
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/* ===== estilos embebidos (inyectados una sola vez) ===== */
const CSS = `
.pr-wrap{ position:relative; display:inline-block; box-sizing:border-box; }
.pr-svg{ display:block; width:100%; height:100%; }                  /* SVG siempre rellena el wrapper */
.pr-center{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; flex-direction:column; pointer-events:none; }
.pr-title{ font-size: clamp(.68rem, calc(12px + 0.3vw), .8rem); }
.pr-value{ font-size: clamp(1rem, calc(18px + 0.8vw), 1.4rem); }

.pr-glow::after{
  content:""; position:absolute; inset:-6px; border-radius:9999px;
  box-shadow: 0 0 0 3px rgba(165,180,252,.35), 0 0 35px #a5b4fc;
  pointer-events:none; opacity:.6; animation: prPulseGlow 2.2s ease-in-out infinite;
}
@keyframes prPulseGlow{ 0%,100%{opacity:.55} 50%{opacity:.85} }

@media (max-width:640px){
  .pr-glow::after{ inset:-4px; box-shadow: 0 0 0 2px rgba(165,180,252,.35), 0 0 22px #a5b4fc; }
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

  // ⬇⬇⬇ Ajuste con tolerancia (evita que la barra se "salga" al escalar)
  const PAD = 1.5;                          // 1–2px de aire evita clipping en móvil
  const r = (size - stroke - PAD * 2) / 2;    // <-- antes: (size - stroke) / 2
  const c = 2 * Math.PI * r;

  const startAngle =
    start === "right" ? 0 :
      start === "bottom" ? 90 :
        start === "left" ? 180 : -90; // top

  const strokeColor = color || getColor(val);

  return (
    <div
      className={`pr-wrap ${glow ? "pr-glow" : ""} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `${label ?? "Progreso"} ${val}%`}
      title={ariaLabel ?? `${label ?? "Progreso"} ${val}%`}
    >
      <svg
        className="pr-svg"
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
      >
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={track} strokeWidth={stroke}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={strokeColor} strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - val / 100)}
          strokeLinecap="round"              
          transform={`rotate(${startAngle} ${size / 2} ${size / 2})`}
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
