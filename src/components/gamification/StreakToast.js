// src/components/gamification/StreakToast.jsx
import React, { useEffect, useState } from 'react';
import { Coins } from 'lucide-react';

/**
 * Toast unificado para celebración de racha
 * Props:
 * - show: boolean
 * - message: string (frase motivacional)
 * - onComplete: callback cuando termina la animación (opcional)
 * - duration: ms que dura visible (default: 6000)
 */
export default function StreakToast({
  show = false,
  message = "¡+5 y a compilar! Cada commit suma 🚀",
  onComplete,
  duration = 6000,
  variant = "default", // <-- Añade esto
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!show) return;
    setVisible(true);
    const t = setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, duration);
    return () => clearTimeout(t);
  }, [show, duration, onComplete]);

  if (!visible) return null;

  // Colores según variante
  const isStore = variant === "store";
  const bgStyle = isStore
    ? "linear-gradient(135deg, #0f4c3a 0%, #1e3a5f 50%, #2d1b4e 100%)"
    : `radial-gradient(900px 260px at 10% -10%, rgba(34,197,94,.18), transparent 60%),
       radial-gradient(900px 260px at 100% 0%, rgba(124,58,237,.18), transparent 55%),
       linear-gradient(180deg, #0e162a, #111827)`;

  return (
    <div className="streak-toast-overlay" role="status" aria-live="polite">
      <div className="streak-toast-card" style={{ background: bgStyle }}>
        {/* Moneda animada */}
        <div className="toast-coin">
          <Coins className="toast-coin-icon" />
        </div>

        {/* Textos */}
        <div className="toast-texts">
          <div className="toast-title">¡Recompensa diaria!</div>
          <div className="toast-amount">+5 UTMCoins</div>
          <div className="toast-message">{message}</div>
        </div>

        {/* Confetti simple */}
        <div className="confetti">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} className="confetti-piece" />
          ))}
        </div>
      </div>

      <style>{`
/* ===== OVERLAY ===== */
.streak-toast-overlay{
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  pointer-events: none; /* No bloquea clicks */
  animation: fadeIn .25s ease-out;
}
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* ===== TARJETA OSCURA (igual estilo que CursoDetalle) ===== */
.streak-toast-card{
  position: relative;
  width: min(560px, 92vw);
  border-radius: 18px;
  padding: 18px 18px 16px;
  color: #e6edf6;
  background:
    radial-gradient(900px 260px at 10% -10%, rgba(34,197,94,.18), transparent 60%),
    radial-gradient(900px 260px at 100% 0%, rgba(124,58,237,.18), transparent 55%),
    linear-gradient(180deg, #0e162a, #111827);
  border: 1px solid rgba(255,255,255,.14);
  box-shadow: 0 30px 80px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.06);
  transform: translateY(-8px) scale(.98);
  animation: toastPop .25s ease-out forwards;
}
@keyframes toastPop{
  to { transform: translateY(0) scale(1); }
}

/* Moneda */
.toast-coin{
  position:absolute; left:16px; top:16px;
  width:56px; height:56px; border-radius:999px;
  display:flex; align-items:center; justify-content:center;
  background: radial-gradient(circle at 40% 35%, #fef9c3, #fde047);
  box-shadow: 0 12px 28px rgba(234,179,8,.35);
  transform: rotate(-8deg);
  animation: coinFloat 1.8s ease-in-out infinite;
}
.toast-coin-icon{ width:30px; height:30px; color:#92400e; }
@keyframes coinFloat{
  0%,100% { transform: translateY(0) rotate(-8deg); }
  50%{ transform: translateY(-6px) rotate(-8deg); }
}

/* Textos */
.toast-texts{
  margin-left: 88px;
  display:flex; flex-direction:column; gap:4px;
}
.toast-title{
  font-weight: 900; letter-spacing:.2px; font-size:1rem; color:#c7d2fe;
}
.toast-amount{
  font-weight: 900; font-size: 1.6rem; line-height:1.1;
  color:#22c55e;
  text-shadow: 0 6px 18px rgba(34,197,94,.35);
}
.toast-message{
  color:#cfe0ff; font-size: .98rem;
}

/* Confetti */
.confetti{
  position:absolute; inset:-10px; pointer-events:none; overflow:visible;
}
.confetti-piece{
  position:absolute; width:8px; height:14px; background:#60a5fa; border-radius:2px;
  animation: confettiFall 1.6s ease-in forwards; left:50%; top:35%;
}
.confetti-piece:nth-child(odd){ background:#34d399; }
.confetti-piece:nth-child(3n){ background:#f472b6; }
.confetti-piece:nth-child(5n){ background:#f59e0b; }

@keyframes confettiFall{
  0%{ transform: translate(0,0) rotate(0) }
  100%{ transform: translate(calc(-180px + 360px * var(--rx, .5)), 220px) rotate(520deg) }
}
.confetti-piece { --rx: .1; }
.confetti-piece:nth-child(2){ --rx: .2 }
.confetti-piece:nth-child(3){ --rx: .3 }
.confetti-piece:nth-child(4){ --rx: .4 }
.confetti-piece:nth-child(5){ --rx: .5 }
.confetti-piece:nth-child(6){ --rx: .6 }
.confetti-piece:nth-child(7){ --rx: .7 }
.confetti-piece:nth-child(8){ --rx: .8 }
.confetti-piece:nth-child(9){ --rx: .9 }

/* Responsive */
@media (max-width: 520px){
  .toast-coin{ width:46px; height:46px; left:12px; top:12px; }
  .toast-coin-icon{ width:26px; height:26px; }
  .toast-texts{ margin-left: 72px; }
  .toast-amount{ font-size: 1.35rem; }
  .toast-message{ font-size: .9rem; }
}
      `}</style>
    </div>
  );
}

/* ============================================================
   UTILS COMPARTIDOS (export nombrado): frases + selección sin repetición
   ============================================================ */
export const MOTIVATION_PHRASES = [
  "Cada línea cuenta. ¡Sigue iterando! 💻",
  "Refactoriza tu camino al éxito. ✨",
  "Un commit hoy, menos bugs mañana. 🐛➡️✅",
  "Divide y conquistarás: funciones pequeñas, ideas grandes.",
  "Los tests son tus mejores amigos. 🧪🤝",
  "Primero hazlo funcionar, luego hazlo bonito, después hazlo rápido.",
  "Aprender es depurar tu mente. 🧠🔧",
  "Tu lógica es tu superpoder. 🦸‍♂️",
  "Hoy compilas, mañana conquistas. 🚀",
  "Un día más, un bug menos.",
  "Cada error es una pista, no un obstáculo.",
  "Pequeños pasos, grandes sistemas.",
  "El mejor código es el que entiendes mañana.",
  "Lee el error. El error te habla. 📜",
  "¡Los logs también son poesía!",
  "Menos mutaciones, más claridad.",
  "Diseña pensando en el tú del futuro. ⏳",
  "El tiempo invertido en nombrar bien se multiplica.",
  "Rendirse no compila. 😉",
  "Deja el código más limpio de como lo encontraste.",
  "Un commit a la vez, sin prisa pero sin pausa.",
  "Los mejores devs también preguntan. 🗣️",
  "Tú controlas el stacktrace, no al revés.",
  "Documenta lo obvio: mañana no lo será.",
  "¡La solución simple suele ser la correcta!",
  "La curiosidad es tu framework principal.",
  "Si no puedes testearlo, quizá sea muy grande.",
  "Automatiza lo repetitivo; piensa lo creativo.",
  "La arquitectura se construye con decisiones pequeñas.",
  "Los detalles importan. Mucho.",
  "Probar es creer. ✅",
  "Primero la legibilidad; luego la magia.",
  "Revisa tupos… digo, typos. 😅",
  "Tu yo de mañana te dará las gracias.",
  "Diseña APIs que te dé gusto usar.",
  "Versiona tus ideas y tus dudas.",
  "El progreso perfecto no existe; el constante sí.",
  "Entiende el problema antes de codear la solución.",
  "Menos ifs, más composiciones.",
  "Un buen nombre vale por tres comentarios.",
  "La paciencia compila. 🧘",
  "Cuando dudes, escribe un test.",
  "Loguea con cariño, depura con felicidad.",
  "KISS: Keep It Simple, Student.",
  "YAGNI: You Ain’t Gonna Need It.",
  "DRY: Don’t Repeat Yourself (salvo la pizza). 🍕",
  "El rendimiento viene después de la claridad.",
  "Hoy es buen día para aprender un patrón nuevo.",
  "Tu stack no te define; tu curiosidad sí.",
  "¡Otra función pura y a dormir! 😴",
];

let _usedMotivation = new Set();

/** Devuelve una frase aleatoria sin repetir hasta agotar el set. */
export function pickRandomMotivation() {
  if (_usedMotivation.size >= MOTIVATION_PHRASES.length) {
    _usedMotivation.clear();
  }
  let idx;
  do { idx = Math.floor(Math.random() * MOTIVATION_PHRASES.length); }
  while (_usedMotivation.has(idx));
  _usedMotivation.add(idx);
  return MOTIVATION_PHRASES[idx];
}
