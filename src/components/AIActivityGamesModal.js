// src/components/AIActivityGamesModal.jsx
import { useState, useEffect } from "react";
import { X, Bot, Gamepad2, Sparkles, Timer, Target, Users, Brain } from "lucide-react";

export default function AIActivityGamesModal({
  isOpen,
  onClose,
  onSubmit,
  parentId,
  onSwitchToManual
}) {
  const [tipoJuego, setTipoJuego] = useState("memorama");
  const [tema, setTema] = useState("");
  const [prompt, setPrompt] = useState("");
  const [nivel, setNivel] = useState("medio");
  const [cantidadElementos, setCantidadElementos] = useState(6);
  const [puntuacionMax, setPuntuacionMax] = useState(100);
  const [tiempoLimite, setTiempoLimite] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Configuraciones específicas por tipo de juego
  const [configMemoramas, setConfigMemoramas] = useState({
    numerosPares: 6,
    incluirImagenes: false,
    categoria: "general"
  });

  const [configCrucigrama, setConfigCrucigrama] = useState({
    tamañoTablero: "medio",
    numeroPalabras: 8,
    dificultadPistas: "media"
  });

  const [configSopaLetras, setConfigSopaLetras] = useState({
    tamañoTablero: "medio",
    numeroPalabras: 10,
    direcciones: ["horizontal", "vertical", "diagonal"]
  });

  const [configTrivia, setConfigTrivia] = useState({
    numeroPreguntas: 5,
    opcionesPorPregunta: 4,
    incluirExplicaciones: true
  });

  const [configAhorcado, setConfigAhorcado] = useState({
    numeroPalabras: 5,
    incluirPistas: true,
    categoria: "general"
  });

  const [configRompecabezas, setConfigRompecabezas] = useState({
    numeroPiezas: 16,
    tipoImagen: "educativa",
    mostrarReferencia: true
  });

  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  useEffect(() => {
    updatePromptSuggestion();
  }, [tipoJuego, tema, nivel, cantidadElementos]);

  const resetForm = () => {
    setTipoJuego("memorama");
    setTema("");
    setPrompt("");
    setNivel("medio");
    setCantidadElementos(6);
    setPuntuacionMax(100);
    setTiempoLimite("");
    setIsGenerating(false);
  };

  const updatePromptSuggestion = () => {
    if (!tema.trim()) return;

    const suggestions = {
      memorama: `Crea un juego de memorama sobre "${tema}" con ${configMemoramas.numerosPares} pares de cartas. Nivel de dificultad: ${nivel}. Incluye conceptos clave y sus definiciones relacionadas.`,

      crucigrama: `Genera un crucigrama sobre "${tema}" con ${configCrucigrama.numeroPalabras} palabras. Nivel: ${nivel}. Incluye pistas claras y precisas para cada palabra.`,

      sopa_letras: `Crea una sopa de letras sobre "${tema}" con ${configSopaLetras.numeroPalabras} palabras ocultas. Nivel: ${nivel}. Incluye términos relevantes y educativos.`,

      trivia: `Diseña un juego de trivia sobre "${tema}" con ${configTrivia.numeroPreguntas} preguntas de nivel ${nivel}. Cada pregunta debe tener ${configTrivia.opcionesPorPregunta} opciones de respuesta.`,

      ahorcado: `Crea un juego de ahorcado sobre "${tema}" con ${configAhorcado.numeroPalabras} palabras. Nivel: ${nivel}. ${configAhorcado.incluirPistas ? 'Incluye pistas útiles para cada palabra.' : ''}`,

      rompecabezas: `Genera un rompecabezas educativo sobre "${tema}" con ${configRompecabezas.numeroPiezas} piezas. Nivel: ${nivel}. Describe la imagen que debe ser armada.`
    };

    setPrompt(suggestions[tipoJuego] || "");
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);

    try {
      // Construir configuración específica según el tipo de juego
      let configuracionIA = {};

      switch (tipoJuego) {
        case "memorama":
          configuracionIA = {
            ...configMemoramas,
            tema,
            nivel,
            cantidad_pares: cantidadElementos
          };
          break;
        case "crucigrama":
          configuracionIA = {
            ...configCrucigrama,
            tema,
            nivel,
            numero_palabras: cantidadElementos
          };
          break;
        case "sopa_letras":
          configuracionIA = {
            ...configSopaLetras,
            tema,
            nivel,
            numero_palabras: cantidadElementos
          };
          break;
        case "trivia":
          configuracionIA = {
            ...configTrivia,
            tema,
            nivel,
            numero_preguntas: cantidadElementos
          };
          break;
        case "ahorcado":
          configuracionIA = {
            ...configAhorcado,
            tema,
            nivel,
            numero_palabras: cantidadElementos
          };
          break;
        case "rompecabezas":
          configuracionIA = {
            ...configRompecabezas,
            tema,
            nivel,
            numero_piezas: cantidadElementos
          };
          break;
      }

      const gameData = {
        estructura_id: parentId,
        tipo_juego: tipoJuego,
        tema,
        prompt: prompt.trim(),
        configuracion_ia: configuracionIA,
        nivel_dificultad: nivel,
        puntuacion_maxima: puntuacionMax,
        tiempo_limite_segundos: tiempoLimite ? Number(tiempoLimite) : null,
        generado_por_ia: true,
        activo: true
      };

      console.log("🤖 Generando juego con IA:", gameData);
      await onSubmit(gameData);

      resetForm();
      onClose();
    } catch (error) {
      console.error("❌ Error generando juego con IA:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const renderConfiguracionEspecifica = () => {
    switch (tipoJuego) {
      case "memorama":
        return (
          <div className="config-section">
            <h4>🧠 Configuración del Memorama</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Número de pares</label>
                <select
                  value={configMemoramas.numerosPares}
                  onChange={e => setConfigMemoramas({ ...configMemoramas, numerosPares: Number(e.target.value) })}
                >
                  <option value={4}>4 pares (Fácil)</option>
                  <option value={6}>6 pares (Medio)</option>
                  <option value={8}>8 pares (Difícil)</option>
                  <option value={10}>10 pares (Experto)</option>
                </select>
              </div>
              <div className="config-item">
                <label>Categoría</label>
                <select
                  value={configMemoramas.categoria}
                  onChange={e => setConfigMemoramas({ ...configMemoramas, categoria: e.target.value })}
                >
                  <option value="general">General</option>
                  <option value="ciencias">Ciencias</option>
                  <option value="historia">Historia</option>
                  <option value="matematicas">Matemáticas</option>
                  <option value="idiomas">Idiomas</option>
                </select>
              </div>
            </div>
            <div className="config-checkbox">
              <label>
                <input
                  type="checkbox"
                  checked={configMemoramas.incluirImagenes}
                  onChange={e => setConfigMemoramas({ ...configMemoramas, incluirImagenes: e.target.checked })}
                />
                <span>Incluir descripciones de imágenes</span>
              </label>
            </div>
          </div>
        );

      case "crucigrama":
        return (
          <div className="config-section">
            <h4>📝 Configuración del Crucigrama</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Tamaño del tablero</label>
                <select
                  value={configCrucigrama.tamañoTablero}
                  onChange={e => setConfigCrucigrama({ ...configCrucigrama, tamañoTablero: e.target.value })}
                >
                  <option value="pequeño">Pequeño (8x8)</option>
                  <option value="medio">Medio (12x12)</option>
                  <option value="grande">Grande (16x16)</option>
                </select>
              </div>
              <div className="config-item">
                <label>Número de palabras</label>
                <select
                  value={configCrucigrama.numeroPalabras}
                  onChange={e => setConfigCrucigrama({ ...configCrucigrama, numeroPalabras: Number(e.target.value) })}
                >
                  <option value={5}>5 palabras</option>
                  <option value={8}>8 palabras</option>
                  <option value={12}>12 palabras</option>
                  <option value={15}>15 palabras</option>
                </select>
              </div>
            </div>
            <div className="config-item">
              <label>Dificultad de las pistas</label>
              <select
                value={configCrucigrama.dificultadPistas}
                onChange={e => setConfigCrucigrama({ ...configCrucigrama, dificultadPistas: e.target.value })}
              >
                <option value="facil">Pistas directas</option>
                <option value="media">Pistas con pistas</option>
                <option value="dificil">Pistas crípticas</option>
              </select>
            </div>
          </div>
        );

      case "sopa_letras":
        return (
          <div className="config-section">
            <h4>🔤 Configuración de Sopa de Letras</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Tamaño del tablero</label>
                <select
                  value={configSopaLetras.tamañoTablero}
                  onChange={e => setConfigSopaLetras({ ...configSopaLetras, tamañoTablero: e.target.value })}
                >
                  <option value="pequeño">Pequeño (12x12)</option>
                  <option value="medio">Medio (16x16)</option>
                  <option value="grande">Grande (20x20)</option>
                </select>
              </div>
              <div className="config-item">
                <label>Número de palabras</label>
                <select
                  value={configSopaLetras.numeroPalabras}
                  onChange={e => setConfigSopaLetras({ ...configSopaLetras, numeroPalabras: Number(e.target.value) })}
                >
                  <option value={8}>8 palabras</option>
                  <option value={10}>10 palabras</option>
                  <option value={12}>12 palabras</option>
                  <option value={15}>15 palabras</option>
                </select>
              </div>
            </div>
            <div className="config-directions">
              <label>Direcciones permitidas:</label>
              <div className="direction-options">
                {["horizontal", "vertical", "diagonal"].map(dir => (
                  <label key={dir} className="direction-option">
                    <input
                      type="checkbox"
                      checked={configSopaLetras.direcciones.includes(dir)}
                      onChange={e => {
                        if (e.target.checked) {
                          setConfigSopaLetras({
                            ...configSopaLetras,
                            direcciones: [...configSopaLetras.direcciones, dir]
                          });
                        } else {
                          setConfigSopaLetras({
                            ...configSopaLetras,
                            direcciones: configSopaLetras.direcciones.filter(d => d !== dir)
                          });
                        }
                      }}
                    />
                    <span>{dir.charAt(0).toUpperCase() + dir.slice(1)}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        );

      case "trivia":
        return (
          <div className="config-section">
            <h4>❓ Configuración de Trivia</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Número de preguntas</label>
                <select
                  value={configTrivia.numeroPreguntas}
                  onChange={e => setConfigTrivia({ ...configTrivia, numeroPreguntas: Number(e.target.value) })}
                >
                  <option value={3}>3 preguntas</option>
                  <option value={5}>5 preguntas</option>
                  <option value={8}>8 preguntas</option>
                  <option value={10}>10 preguntas</option>
                </select>
              </div>
              <div className="config-item">
                <label>Opciones por pregunta</label>
                <select
                  value={configTrivia.opcionesPorPregunta}
                  onChange={e => setConfigTrivia({ ...configTrivia, opcionesPorPregunta: Number(e.target.value) })}
                >
                  <option value={3}>3 opciones</option>
                  <option value={4}>4 opciones</option>
                  <option value={5}>5 opciones</option>
                </select>
              </div>
            </div>
            <div className="config-checkbox">
              <label>
                <input
                  type="checkbox"
                  checked={configTrivia.incluirExplicaciones}
                  onChange={e => setConfigTrivia({ ...configTrivia, incluirExplicaciones: e.target.checked })}
                />
                <span>Incluir explicaciones de respuestas</span>
              </label>
            </div>
          </div>
        );

      case "ahorcado":
        return (
          <div className="config-section">
            <h4>🎯 Configuración del Ahorcado</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Número de palabras</label>
                <select
                  value={configAhorcado.numeroPalabras}
                  onChange={e => setConfigAhorcado({ ...configAhorcado, numeroPalabras: Number(e.target.value) })}
                >
                  <option value={3}>3 palabras</option>
                  <option value={5}>5 palabras</option>
                  <option value={8}>8 palabras</option>
                  <option value={10}>10 palabras</option>
                </select>
              </div>
              <div className="config-item">
                <label>Categoría</label>
                <select
                  value={configAhorcado.categoria}
                  onChange={e => setConfigAhorcado({ ...configAhorcado, categoria: e.target.value })}
                >
                  <option value="general">General</option>
                  <option value="animales">Animales</option>
                  <option value="paises">Países</option>
                  <option value="ciencias">Ciencias</option>
                  <option value="profesiones">Profesiones</option>
                </select>
              </div>
            </div>
            <div className="config-checkbox">
              <label>
                <input
                  type="checkbox"
                  checked={configAhorcado.incluirPistas}
                  onChange={e => setConfigAhorcado({ ...configAhorcado, incluirPistas: e.target.checked })}
                />
                <span>Incluir pistas para cada palabra</span>
              </label>
            </div>
          </div>
        );

      case "rompecabezas":
        return (
          <div className="config-section">
            <h4>🧩 Configuración del Rompecabezas</h4>
            <div className="config-grid">
              <div className="config-item">
                <label>Número de piezas</label>
                <select
                  value={configRompecabezas.numeroPiezas}
                  onChange={e => setConfigRompecabezas({ ...configRompecabezas, numeroPiezas: Number(e.target.value) })}
                >
                  <option value={9}>9 piezas (3x3)</option>
                  <option value={16}>16 piezas (4x4)</option>
                  <option value={25}>25 piezas (5x5)</option>
                  <option value={36}>36 piezas (6x6)</option>
                </select>
              </div>
              <div className="config-item">
                <label>Tipo de imagen</label>
                <select
                  value={configRompecabezas.tipoImagen}
                  onChange={e => setConfigRompecabezas({ ...configRompecabezas, tipoImagen: e.target.value })}
                >
                  <option value="educativa">Educativa</option>
                  <option value="historica">Histórica</option>
                  <option value="cientifica">Científica</option>
                  <option value="geografica">Geográfica</option>
                </select>
              </div>
            </div>
            <div className="config-checkbox">
              <label>
                <input
                  type="checkbox"
                  checked={configRompecabezas.mostrarReferencia}
                  onChange={e => setConfigRompecabezas({ ...configRompecabezas, mostrarReferencia: e.target.checked })}
                />
                <span>Mostrar imagen de referencia</span>
              </label>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!isOpen) return null;

  const tiposDeJuego = [
    { value: "memorama", label: "Memorama", icon: "🧠", desc: "Emparejar conceptos" },
    { value: "crucigrama", label: "Crucigrama", icon: "📝", desc: "Completar palabras cruzadas" },
    { value: "sopa_letras", label: "Sopa de Letras", icon: "🔤", desc: "Encontrar palabras ocultas" },
    { value: "trivia", label: "Trivia", icon: "❓", desc: "Preguntas y respuestas" },
    { value: "rompecabezas", label: "Rompecabezas", icon: "🧩", desc: "Armar imágenes" },
    { value: "ahorcado", label: "Ahorcado", icon: "🎯", desc: "Adivinar palabras" }
  ];

  return (
    <div className="ai-games-overlay" onClick={onClose}>
      <div className="ai-games-content" onClick={e => e.stopPropagation()}>
        <div className="ai-games-header">
          <div className="header-title">
            <Bot className="header-icon" />
            <h2>Generar Juego con IA</h2>
            <Sparkles className="sparkle-icon" />
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn-switch"
              onClick={onSwitchToManual}
            >
              Modo Manual
            </button>
            <button className="ai-games-close" onClick={onClose}>
              <X />
            </button>
          </div>
        </div>

        <div className="ai-games-body">
          {/* Selector de tipo de juego */}
          <div className="form-section">
            <label className="section-title">
              <Gamepad2 size={16} />
              Tipo de juego
            </label>
            <div className="game-selector">
              {tiposDeJuego.map((juego) => (
                <div
                  key={juego.value}
                  className={`game-option ${tipoJuego === juego.value ? 'selected' : ''}`}
                  onClick={() => setTipoJuego(juego.value)}
                >
                  <div className="game-icon">{juego.icon}</div>
                  <div className="game-info">
                    <span className="game-name">{juego.label}</span>
                    <span className="game-desc">{juego.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tema principal */}
          <div className="form-section">
            <label className="section-title">
              <Brain size={16} />
              Tema del juego
            </label>
            <input
              type="text"
              value={tema}
              onChange={e => setTema(e.target.value)}
              placeholder="Ej: Anatomía humana, Historia de México, Matemáticas básicas..."
              className="tema-input"
            />
          </div>

          {/* Configuración específica */}
          {renderConfiguracionEspecifica()}

          {/* Configuración general */}
          <div className="form-section">
            <label className="section-title">Configuración general</label>
            <div className="config-grid">
              <div className="config-item">
                <label>
                  <Users size={14} />
                  Nivel de dificultad
                </label>
                <select value={nivel} onChange={e => setNivel(e.target.value)}>
                  <option value="facil">Fácil (Principiante)</option>
                  <option value="medio">Medio (Intermedio)</option>
                  <option value="dificil">Difícil (Avanzado)</option>
                </select>
              </div>
              <div className="config-item">
                <label>
                  <Target size={14} />
                  Puntuación máxima
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={puntuacionMax}
                  onChange={e => setPuntuacionMax(Number(e.target.value))}
                />
              </div>
              <div className="config-item">
                <label>
                  <Timer size={14} />
                  Tiempo límite (opcional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={tiempoLimite}
                  onChange={e => setTiempoLimite(e.target.value)}
                  placeholder="Segundos"
                />
              </div>
            </div>
          </div>

          {/* Prompt personalizado */}
          <div className="form-section">
            <label className="section-title">
              <Sparkles size={16} />
              Instrucciones para la IA
            </label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe específicamente qué quieres que genere la IA..."
              className="prompt-textarea"
            />
            <div className="prompt-hint">
              💡 Sé específico sobre el contenido, dificultad y estilo que deseas para el juego.
            </div>
          </div>
        </div>

        <div className="ai-games-footer">
          <button className="btn-cancel" onClick={onClose} disabled={isGenerating}>
            Cancelar
          </button>
          <button
            className="btn-generate"
            onClick={handleGenerate}
            disabled={!prompt.trim() || !tema.trim() || isGenerating}
          >
            {isGenerating ? (
              <>
                <div className="loading-spinner"></div>
                Generando...
              </>
            ) : (
              <>
                <Bot size={16} />
                Generar Juego
              </>
            )}
          </button>
        </div>

        <style>{`
          .ai-games-overlay {
            position: fixed; inset: 0;
            background: rgba(0,0,0,0.8);
            display: flex; align-items: center; justify-content: center;
            z-index: 1000;
            padding: 1rem;
          }
          .ai-games-content {
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            border-radius: 20px;
            width: 100%; max-width: 900px; max-height: 90vh;
            box-shadow: 0 25px 50px rgba(0,0,0,0.3);
            display: flex; flex-direction: column;
            overflow: hidden;
            border: 1px solid rgba(59, 130, 246, 0.2);
          }
          .ai-games-header {
            padding: 1.5rem 2rem; border-bottom: 1px solid rgba(59, 130, 246, 0.2);
            display: flex; justify-content: space-between; align-items: center;
            background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
            color: white;
          }
          .header-title {
            display: flex; align-items: center; gap: 0.75rem;
          }
          .header-icon {
            width: 1.75rem; height: 1.75rem;
            color: #dbeafe;
          }
          .sparkle-icon {
            width: 1.25rem; height: 1.25rem;
            color: #fbbf24;
            animation: sparkle 2s infinite;
          }
          @keyframes sparkle {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.5; transform: scale(1.1); }
          }
          .ai-games-header h2 {
            margin: 0; font-size: 1.5rem; font-weight: 700;
          }
          .ai-games-close {
            background: rgba(255,255,255,0.2); border: none; cursor: pointer; 
            padding: 0.5rem; border-radius: 8px;
            color: white; transition: all 0.2s;
          }
          .ai-games-close:hover {
            background: rgba(255,255,255,0.3);
          }
          .ai-games-body {
            padding: 1.5rem 2rem; 
            display: flex; flex-direction: column; gap: 1.5rem;
            overflow-y: auto; flex: 1;
          }
          
          /* Secciones del formulario */
          .form-section {
            background: white;
            border-radius: 12px;
            padding: 1.25rem;
            box-shadow: 0 2px 8px rgba(0,0,0,0.05);
            border: 1px solid #e2e8f0;
          }
          .section-title {
            font-weight: 600; color: #1e293b; font-size: 0.95rem;
            display: flex; align-items: center; gap: 0.5rem;
            margin-bottom: 1rem;
            padding-bottom: 0.5rem;
            border-bottom: 1px solid #f1f5f9;
          }
          
          /* Selector de juegos */
          .game-selector {
            display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
            gap: 0.75rem;
          }
          .game-option {
            display: flex; align-items: center; gap: 0.75rem;
            padding: 1rem; border: 2px solid #e2e8f0; border-radius: 10px;
            cursor: pointer; transition: all 0.2s;
            background: #f8fafc;
          }
          .game-option:hover {
            border-color: #cbd5e1; background: #f1f5f9;
          }
          .game-option.selected {
            border-color: #3b82f6; background: #eff6ff;
            color: #1d4ed8; font-weight: 600;
          }
          .game-icon {
            font-size: 1.5rem; flex-shrink: 0;
          }
          .game-info {
            display: flex; flex-direction: column;
          }
          .game-name {
            font-weight: 600; font-size: 0.875rem;
          }
          .game-desc {
            font-size: 0.75rem; color: #64748b;
          }
          
          /* Configuraciones específicas */
          .config-section {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 1.25rem;
            margin-top: 1rem;
          }
          .config-section h4 {
            margin: 0 0 1rem 0; font-size: 1rem; font-weight: 600;
            color: #374151; display: flex; align-items: center; gap: 0.5rem;
          }
          .config-grid {
            display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
          }
          .config-item {
            display: flex; flex-direction: column; gap: 0.5rem;
          }
          .config-item label {
            font-weight: 500; color: #475569; font-size: 0.875rem;
            display: flex; align-items: center; gap: 0.5rem;
          }
          .config-item select,
          .config-item input {
            padding: 0.5rem;
            border: 1px solid #d1d5db; border-radius: 6px;
            font-size: 0.875rem; transition: all 0.2s;
          }
          .config-item select:focus,
          .config-item input:focus {
            outline: none; border-color: #3b82f6;
            box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
          }
          .config-checkbox {
            margin-top: 0.75rem;
          }
          .config-checkbox label {
            display: flex; align-items: center; gap: 0.5rem;
            font-size: 0.875rem; cursor: pointer;
          }
          .config-directions {
            margin-top: 0.75rem;
          }
          .config-directions > label {
            display: block; margin-bottom: 0.5rem;
            font-weight: 500; color: #475569; font-size: 0.875rem;
          }
          .direction-options {
            display: flex; gap: 1rem; flex-wrap: wrap;
          }
          .direction-option {
            display: flex; align-items: center; gap: 0.5rem;
            font-size: 0.875rem; cursor: pointer;
          }
          
          /* Campos principales */
          .tema-input {
            width: 100%; padding: 0.75rem;
            border: 2px solid #e2e8f0; border-radius: 8px;
            font-size: 0.875rem; transition: all 0.2s;
          }
          .tema-input:focus {
            outline: none; border-color: #3b82f6;
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
          }
          .prompt-textarea {
            width: 100%; padding: 0.75rem;
            border: 2px solid #e2e8f0; border-radius: 8px;
            font-size: 0.875rem; transition: all 0.2s;
            resize: vertical; min-height: 100px;
            font-family: inherit;
          }
          .prompt-textarea:focus {
            outline: none; border-color: #3b82f6;
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
          }
          .prompt-hint {
            font-size: 0.75rem; color: #64748b;
            margin-top: 0.5rem; font-style: italic;
          }
          
          /* Footer */
          .ai-games-footer {
            padding: 1.5rem 2rem; border-top: 1px solid rgba(59, 130, 246, 0.2);
            display: flex; justify-content: flex-end; gap: 0.75rem;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          }
          .btn-cancel {
            background: #f3f4f6; color: #374151;
            border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; 
            border-radius: 8px; cursor: pointer; font-weight: 500;
            transition: all 0.2s;
          }
          .btn-cancel:hover:not(:disabled) {
            background: #e5e7eb;
          }
          .btn-cancel:disabled {
            opacity: 0.5; cursor: not-allowed;
          }
          .btn-generate {
            background: linear-gradient(135deg, #3b82f6, #1d4ed8);
            color: white; border: none; padding: 0.75rem 1.5rem;
            border-radius: 8px; cursor: pointer; font-weight: 600;
            transition: all 0.2s;
            display: flex; align-items: center; gap: 0.5rem;
            position: relative;
          }
          .btn-generate:hover:not(:disabled) {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
          }
          .btn-generate:disabled {
            opacity: 0.6; cursor: not-allowed;
            transform: none;
          }

          .header-actions {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .btn-switch {
          background: #10b981;
          color: white;
          border: none;
          padding: 0.5rem 1rem;
          border-radius: 6px;
          font-size: 0.875rem;
          cursor: pointer;
          transition: background 0.2s;
        }
        .btn-switch:hover {
          background: #059669;
        }
          
          /* Loading spinner */
          .loading-spinner {
            width: 16px; height: 16px;
            border: 2px solid transparent;
            border-top: 2px solid currentColor;
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          /* Responsive */
          @media (max-width: 768px) {
            .ai-games-content {
              margin: 0.5rem; max-width: calc(100% - 1rem);
            }
            .ai-games-header {
              padding: 1rem;
            }
            .ai-games-body {
              padding: 1rem;
            }
            .config-grid {
              grid-template-columns: 1fr;
            }
            .game-selector {
              grid-template-columns: 1fr;
            }
            .game-option {
              justify-content: flex-start;
            }
            .direction-options {
              flex-direction: column;
            }
          }
          
          /* Mejoras visuales adicionales */
          .config-section {
            position: relative;
            overflow: hidden;
          }
          .config-section::before {
            content: '';
            position: absolute;
            top: 0; left: 0;
            width: 100%; height: 3px;
            background: linear-gradient(90deg, #3b82f6, #1d4ed8);
            border-radius: 10px 10px 0 0;
          }
          
          /* Estados de validación */
          .tema-input:invalid,
          .prompt-textarea:invalid {
            border-color: #ef4444;
          }
          .tema-input:valid,
          .prompt-textarea:valid {
            border-color: #10b981;
          }
          
          /* Tooltips y ayudas */
          .config-item[title] {
            position: relative;
          }
          .config-item[title]:hover::after {
            content: attr(title);
            position: absolute;
            bottom: 100%;
            left: 50%;
            transform: translateX(-50%);
            background: #1f2937;
            color: white;
            padding: 0.5rem;
            border-radius: 4px;
            font-size: 0.75rem;
            white-space: nowrap;
            z-index: 10;
          }
        `}
        </style>
      </div>
    </div>
  );
}