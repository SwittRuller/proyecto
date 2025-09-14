// src/components/ActivityGamesModal.jsx
import { useState, useEffect } from "react";
import { X, Plus, Trash2, Gamepad2, Timer, Target, HelpCircle } from "lucide-react";

export default function ActivityGamesModal({
  isOpen,
  onClose,
  onSubmit,
  parentId,
  selectedGame, // ← Agregamos la prop para edición
  onSwitchToAI
}) {
  const [tipoJuego, setTipoJuego] = useState("memorama");
  const [configuracion, setConfiguracion] = useState({});
  const [instrucciones, setInstrucciones] = useState("");
  const [puntuacionMax, setPuntuacionMax] = useState(100);
  const [tiempoLimite, setTiempoLimite] = useState("");
  const SOPA_BASE_MIN = 5;   // tu min visual actual
  const SOPA_MAX = 100;        // tu max visual actual
  const [sopaWarning, setSopaWarning] = useState("");

  const longestSopaLen = (arr = []) =>
  Math.max(0, ...arr.filter(Boolean).map(s => String(s).replace(/\s+/g, "").length));
  // Estados específicos para cada tipo de juego
  const [configMemorama, setConfigMemorama] = useState({
    pares: [
      { id: 1, pregunta: "", respuesta: "" },
      { id: 2, pregunta: "", respuesta: "" }
    ],
    intentos_maximos: 20,
    mostrar_tiempo: true
  });

  const [configCrucigrama, setConfigCrucigrama] = useState({
    palabras: [
      { id: 1, palabra: "", pista: "", direccion: "horizontal", fila: 1, columna: 1 }
    ],
    tamaño_tablero: { filas: 10, columnas: 10 },
    mostrar_pistas: true
  });

  const [configSopaLetras, setConfigSopaLetras] = useState({
    palabras: [""],
    preguntas: [""],
    tamaño_tablero: { filas: 15, columnas: 15 },
    direcciones: ["horizontal", "vertical", "diagonal"],
    mostrar_lista_palabras: true
  });

  const [configTrivia, setConfigTrivia] = useState({
    preguntas: [
      { id: 1, pregunta: "", opciones: ["", "", "", ""], respuesta_correcta: 0 }
    ],
    tiempo_por_pregunta: 30,
    orden_aleatorio: true
  });

  const [configRompecabezas, setConfigRompecabezas] = useState({
    imagen_url: "",
    piezas: 16,
    mostrar_imagen_referencia: true,
    tipo_corte: "cuadrado"
  });

  const [configAhorcado, setConfigAhorcado] = useState({
    palabras_con_pistas: [
      { id: 1, palabra: "", pista: "" }
    ],
    intentos_maximos: 6,
    mostrar_categoria: true
  });

  // Determinar si estamos en modo edición
  const isEditing = Boolean(selectedGame);

  useEffect(() => {
    if (!isOpen) {
      resetForm();
      return;
    }

    if (selectedGame) {
      // Modo edición: cargar datos existentes
      loadGameData(selectedGame);
    } else {
      // Modo agregar: resetear form
      resetForm();
    }
  }, [isOpen, selectedGame]);

  const loadGameData = (game) => {
    console.log("🎮 Cargando datos de juego para edición:", game);

    // Campos básicos
    setTipoJuego(game.tipo_juego || "memorama");
    setInstrucciones(game.descripcion || "");
    setPuntuacionMax(game.puntuacion_maxima || 100);
    setTiempoLimite(
      game.tiempo_limite_segundos != null
        ? String(game.tiempo_limite_segundos)
        : ""
    );

    // Cargar configuración específica según el tipo
    setTimeout(() => {
      loadGameSpecificData(game.tipo_juego || "memorama", game);
    }, 0);
  };

  useEffect(() => {
  const longest = longestSopaLen(configSopaLetras.palabras);
  const required = Math.max(SOPA_BASE_MIN, longest);

  const { filas, columnas } = configSopaLetras.tamaño_tablero || { filas: SOPA_BASE_MIN, columnas: SOPA_BASE_MIN };
  if (filas < required || columnas < required) {
    setConfigSopaLetras(prev => ({
      ...prev,
      tamaño_tablero: { filas: Math.max(required, filas), columnas: Math.max(required, columnas) }
    }));
    setSopaWarning(`El tablero se ajustó automáticamente a ${required} × ${required} para acomodar la palabra más larga (${longest} letras).`);
  } else {
    // si no hay ajuste, limpiamos aviso
    setSopaWarning("");
  }
}, [configSopaLetras.palabras]);

  const loadGameSpecificData = (tipoDetectado, game) => {
    console.log("🎯 Cargando configuración específica para tipo:", tipoDetectado);

    const config = game.configuracion || {};

    switch (tipoDetectado) {
      case "memorama":
        if (config.pares && Array.isArray(config.pares)) {
          const paresConIds = config.pares.map((par, index) => ({
            id: par.id || index + 1,
            pregunta: par.pregunta || "",
            respuesta: par.respuesta || ""
          }));

          // Asegurar mínimo 2 pares
          if (paresConIds.length < 2) {
            while (paresConIds.length < 2) {
              paresConIds.push({
                id: Math.max(...paresConIds.map(p => p.id), 0) + 1,
                pregunta: "",
                respuesta: ""
              });
            }
          }

          setConfigMemorama({
            pares: paresConIds,
            intentos_maximos: config.intentos_maximos || 20,
            mostrar_tiempo: config.mostrar_tiempo !== false
          });
          console.log("✅ Memorama cargado:", paresConIds);
        }
        break;

      case "crucigrama":
        if (config.palabras && Array.isArray(config.palabras)) {
          const palabrasConIds = config.palabras.map((palabra, index) => ({
            id: palabra.id || index + 1,
            palabra: palabra.palabra || "",
            pista: palabra.pista || "",
            direccion: palabra.direccion || "horizontal",
            fila: palabra.fila || 1,
            columna: palabra.columna || 1
          }));

          setConfigCrucigrama({
            palabras: palabrasConIds.length > 0 ? palabrasConIds : [
              { id: 1, palabra: "", pista: "", direccion: "horizontal", fila: 1, columna: 1 }
            ],
            tamaño_tablero: config.tamaño_tablero || { filas: 10, columnas: 10 },
            mostrar_pistas: config.mostrar_pistas !== false
          });
          console.log("✅ Crucigrama cargado:", palabrasConIds);
        }
        break;

      case "sopa_letras": {
  const cfg = config || {};
  const palabras = Array.isArray(cfg.palabras) && cfg.palabras.length ? cfg.palabras : [""];
  let preguntas = Array.isArray(cfg.preguntas) ? cfg.preguntas.slice(0) : [];
  // sincronizar longitudes (si no hay preguntas, rellenar)
  if (preguntas.length < palabras.length) {
    preguntas = [...preguntas, ...Array(palabras.length - preguntas.length).fill("")];
  }
  setConfigSopaLetras({
    palabras,
    preguntas: preguntas.length ? preguntas : Array(palabras.length).fill(""),
    tamaño_tablero: cfg.tamaño_tablero || { filas: 15, columnas: 15 },
    direcciones: cfg.direcciones || ["horizontal", "vertical", "diagonal"],
    // aunque venga true desde contenido antiguo, por nueva regla lo dejamos false
    mostrar_lista_palabras: cfg.mostrar_lista_palabras === true ? false : false
  });
  console.log("✅ Sopa de letras cargada (preguntas + palabras):", { preguntas, palabras });
  break;
}

      case "trivia":
        if (config.preguntas && Array.isArray(config.preguntas)) {
          const preguntasConIds = config.preguntas.map((pregunta, index) => ({
            id: pregunta.id || index + 1,
            pregunta: pregunta.pregunta || "",
            opciones: Array.isArray(pregunta.opciones) && pregunta.opciones.length === 4
              ? pregunta.opciones
              : ["", "", "", ""],
            respuesta_correcta: pregunta.respuesta_correcta || 0
          }));

          setConfigTrivia({
            preguntas: preguntasConIds.length > 0 ? preguntasConIds : [
              { id: 1, pregunta: "", opciones: ["", "", "", ""], respuesta_correcta: 0 }
            ],
            tiempo_por_pregunta: config.tiempo_por_pregunta || 30,
            orden_aleatorio: config.orden_aleatorio !== false
          });
          console.log("✅ Trivia cargada:", preguntasConIds);
        }
        break;

      case "rompecabezas":
        setConfigRompecabezas({
          imagen_url: config.imagen_url || "",
          piezas: config.piezas || 16,
          mostrar_imagen_referencia: config.mostrar_imagen_referencia !== false,
          tipo_corte: config.tipo_corte || "cuadrado"
        });
        console.log("✅ Rompecabezas cargado:", config);
        break;

      case "ahorcado":
        if (config.palabras_con_pistas && Array.isArray(config.palabras_con_pistas)) {
          const palabrasConIds = config.palabras_con_pistas.map((item, index) => ({
            id: item.id || index + 1,
            palabra: item.palabra || "",
            pista: item.pista || ""
          }));

          setConfigAhorcado({
            palabras_con_pistas: palabrasConIds.length > 0 ? palabrasConIds : [
              { id: 1, palabra: "", pista: "" }
            ],
            intentos_maximos: config.intentos_maximos || 6,
            mostrar_categoria: config.mostrar_categoria !== false
          });
          console.log("✅ Ahorcado cargado:", palabrasConIds);
        }
        break;

      default:
        console.log("⚠️ Tipo de juego no reconocido:", tipoDetectado);
        break;
    }
  };

  useEffect(() => {
    // Solo resetear y actualizar instrucciones cuando cambia el tipo Y no estamos cargando datos existentes
    if (!selectedGame) {
      resetGameSpecificFields();
      updateInstrucciones();
    }
  }, [tipoJuego]);

  const resetForm = () => {
    setTipoJuego("memorama");
    setConfiguracion({});
    setInstrucciones("");
    setPuntuacionMax(100);
    setTiempoLimite("");
    resetGameSpecificFields();
  };

  const resetGameSpecificFields = () => {
    setConfigMemorama({
      pares: [
        { id: 1, pregunta: "", respuesta: "" },
        { id: 2, pregunta: "", respuesta: "" }
      ],
      intentos_maximos: 20,
      mostrar_tiempo: true
    });

    setConfigCrucigrama({
      palabras: [
        { id: 1, palabra: "", pista: "", direccion: "horizontal", fila: 1, columna: 1 }
      ],
      tamaño_tablero: { filas: 10, columnas: 10 },
      mostrar_pistas: true
    });

    setConfigSopaLetras({
      palabras: [""],
      preguntas: [""],
      tamaño_tablero: { filas: 15, columnas: 15 },
      direcciones: ["horizontal", "vertical", "diagonal"],
      mostrar_lista_palabras: true
    });

    setConfigTrivia({
      preguntas: [
        { id: 1, pregunta: "", opciones: ["", "", "", ""], respuesta_correcta: 0 }
      ],
      tiempo_por_pregunta: 30,
      orden_aleatorio: true
    });

    setConfigRompecabezas({
      imagen_url: "",
      piezas: 16,
      mostrar_imagen_referencia: true,
      tipo_corte: "cuadrado"
    });

    setConfigAhorcado({
      palabras_con_pistas: [
        { id: 1, palabra: "", pista: "" }
      ],
      intentos_maximos: 6,
      mostrar_categoria: true
    });
  };

  const updateInstrucciones = () => {
    const instruccionesPorTipo = {
      memorama: "Encuentra todos los pares de cartas relacionadas. Haz clic en dos cartas para voltearlas y buscar coincidencias.",
      crucigrama: "Completa el crucigrama usando las pistas proporcionadas. Las palabras se cruzan en algunas letras.",
      sopa_letras: "Lee las preguntas y encuentra sus respuestas ocultas en la sopa de letras. Pueden estar en cualquier dirección.",
      trivia: "Responde correctamente todas las preguntas de trivia. Solo hay una respuesta correcta por pregunta.",
      rompecabezas: "Arrastra las piezas para completar la imagen. Puedes usar la imagen de referencia como guía.",
      ahorcado: "Adivina la palabra letra por letra. Tienes un número limitado de intentos fallidos."
    };

    setInstrucciones(instruccionesPorTipo[tipoJuego] || "");
  };

  // Funciones para Memorama
  const agregarParMemorama = () => {
    const nuevaId = Math.max(...configMemorama.pares.map(p => p.id)) + 1;
    setConfigMemorama({
      ...configMemorama,
      pares: [...configMemorama.pares, { id: nuevaId, pregunta: "", respuesta: "" }]
    });
  };

  const eliminarParMemorama = (id) => {
    if (configMemorama.pares.length > 2) {
      setConfigMemorama({
        ...configMemorama,
        pares: configMemorama.pares.filter(p => p.id !== id)
      });
    }
  };

  const actualizarParMemorama = (id, campo, valor) => {
    setConfigMemorama({
      ...configMemorama,
      pares: configMemorama.pares.map(p =>
        p.id === id ? { ...p, [campo]: valor } : p
      )
    });
  };

  // Funciones para Crucigrama
  const agregarPalabraCrucigrama = () => {
    const nuevaId = Math.max(...configCrucigrama.palabras.map(p => p.id)) + 1;
    setConfigCrucigrama({
      ...configCrucigrama,
      palabras: [...configCrucigrama.palabras, {
        id: nuevaId, palabra: "", pista: "", direccion: "horizontal", fila: 1, columna: 1
      }]
    });
  };

  const eliminarPalabraCrucigrama = (id) => {
    if (configCrucigrama.palabras.length > 1) {
      setConfigCrucigrama({
        ...configCrucigrama,
        palabras: configCrucigrama.palabras.filter(p => p.id !== id)
      });
    }
  };

  const actualizarPalabraCrucigrama = (id, campo, valor) => {
    setConfigCrucigrama({
      ...configCrucigrama,
      palabras: configCrucigrama.palabras.map(p =>
        p.id === id ? { ...p, [campo]: valor } : p
      )
    });
  };

  // Funciones para Sopa de Letras
const agregarParSopa = () => {
  setConfigSopaLetras((prev) => ({
    ...prev,
    preguntas: [...prev.preguntas, ""],
    palabras:   [...prev.palabras,   ""]
  }));
};

const eliminarParSopa = (index) => {
  if (configSopaLetras.palabras.length > 1) {
    setConfigSopaLetras((prev) => ({
      ...prev,
      preguntas: prev.preguntas.filter((_, i) => i !== index),
      palabras:   prev.palabras.filter((_, i) => i !== index)
    }));
  }
};

const actualizarPreguntaSopa = (index, valor) => {
  setConfigSopaLetras((prev) => ({
    ...prev,
    preguntas: prev.preguntas.map((q, i) => (i === index ? valor : q))
  }));
};

const actualizarRespuestaSopa = (index, valor) => {
  // Normaliza: sin espacios internos y en mayúsculas (ajústalo si no quieres forzar mayúsculas)
  const limpio = String(valor).toUpperCase().replace(/\s+/g, "");
  setConfigSopaLetras(prev => ({
    ...prev,
    palabras: prev.palabras.map((p, i) => (i === index ? limpio : p))
  }));

};
  // Funciones para Trivia
  const agregarPreguntaTrivia = () => {
    const nuevaId = Math.max(...configTrivia.preguntas.map(p => p.id)) + 1;
    setConfigTrivia({
      ...configTrivia,
      preguntas: [...configTrivia.preguntas, {
        id: nuevaId, pregunta: "", opciones: ["", "", "", ""], respuesta_correcta: 0
      }]
    });
  };

  const eliminarPreguntaTrivia = (id) => {
    if (configTrivia.preguntas.length > 1) {
      setConfigTrivia({
        ...configTrivia,
        preguntas: configTrivia.preguntas.filter(p => p.id !== id)
      });
    }
  };

  const actualizarPreguntaTrivia = (id, campo, valor) => {
    setConfigTrivia({
      ...configTrivia,
      preguntas: configTrivia.preguntas.map(p =>
        p.id === id ? { ...p, [campo]: valor } : p
      )
    });
  };

  const actualizarOpcionTrivia = (preguntaId, opcionIndex, valor) => {
    setConfigTrivia({
      ...configTrivia,
      preguntas: configTrivia.preguntas.map(p =>
        p.id === preguntaId ? {
          ...p,
          opciones: p.opciones.map((op, i) => i === opcionIndex ? valor : op)
        } : p
      )
    });
  };

  // Funciones para Ahorcado
  const agregarPalabraAhorcado = () => {
    const nuevaId = Math.max(...configAhorcado.palabras_con_pistas.map(p => p.id)) + 1;
    setConfigAhorcado({
      ...configAhorcado,
      palabras_con_pistas: [...configAhorcado.palabras_con_pistas, { id: nuevaId, palabra: "", pista: "" }]
    });
  };

  const eliminarPalabraAhorcado = (id) => {
    if (configAhorcado.palabras_con_pistas.length > 1) {
      setConfigAhorcado({
        ...configAhorcado,
        palabras_con_pistas: configAhorcado.palabras_con_pistas.filter(p => p.id !== id)
      });
    }
  };

  const actualizarPalabraAhorcado = (id, campo, valor) => {
    setConfigAhorcado({
      ...configAhorcado,
      palabras_con_pistas: configAhorcado.palabras_con_pistas.map(p =>
        p.id === id ? { ...p, [campo]: valor } : p
      )
    });
  };

  const handleSave = () => {
    let configuracionFinal = {};

    switch (tipoJuego) {
      case "memorama":
        configuracionFinal = configMemorama;
        break;
      case "crucigrama":
        configuracionFinal = configCrucigrama;
        break;
      case "sopa_letras":
        configuracionFinal = configSopaLetras;
        break;
      case "trivia":
        configuracionFinal = configTrivia;
        break;
      case "rompecabezas":
        configuracionFinal = configRompecabezas;
        break;
      case "ahorcado":
        configuracionFinal = configAhorcado;
        break;
      default:
        configuracionFinal = {};
    }

    // Construir el payload, incluyendo el ID si estamos en modo edición
    const payload = {
      ...(selectedGame && { id: selectedGame.id }),
      estructura_id: parentId,
      tipo_juego: tipoJuego,
      configuracion: configuracionFinal,
      puntuacion_maxima: puntuacionMax,
      tiempo_limite_segundos: tiempoLimite ? Number(tiempoLimite) : null,
      instrucciones,
      activo: true,
    };

    console.log("🎮 Guardando juego:", payload);
    onSubmit(payload);
    onClose();
  };

  const renderGameSpecificFields = () => {
    switch (tipoJuego) {
      case "memorama":
        return (
          <div className="game-config">
            <h4>Configuración del Memorama</h4>
            <div className="form-group">
              <label>Pares de cartas</label>
              <div className="pares-container">
                {configMemorama.pares.map((par, index) => (
                  <div key={par.id} className="par-item">
                    <div className="par-numero">Par {index + 1}</div>
                    <input
                      type="text"
                      placeholder="Concepto/Pregunta"
                      value={par.pregunta}
                      onChange={(e) => actualizarParMemorama(par.id, 'pregunta', e.target.value)}
                      className="par-input"
                    />
                    <input
                      type="text"
                      placeholder="Respuesta/Definición"
                      value={par.respuesta}
                      onChange={(e) => actualizarParMemorama(par.id, 'respuesta', e.target.value)}
                      className="par-input"
                    />
                    {configMemorama.pares.length > 2 && (
                      <button
                        type="button"
                        onClick={() => eliminarParMemorama(par.id)}
                        className="btn-eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={agregarParMemorama} className="btn-agregar">
                  <Plus size={16} /> Agregar par
                </button>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Intentos máximos</label>
                <input
                  type="number"
                  min={10}
                  value={configMemorama.intentos_maximos}
                  onChange={(e) => setConfigMemorama({ ...configMemorama, intentos_maximos: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={configMemorama.mostrar_tiempo}
                    onChange={(e) => setConfigMemorama({ ...configMemorama, mostrar_tiempo: e.target.checked })}
                  />
                  <span>Mostrar cronómetro</span>
                </label>
              </div>
            </div>
          </div>
        );

      case "crucigrama":
        return (
          <div className="game-config">
            <h4>Configuración del Crucigrama</h4>
            <div className="form-group">
              <label>Palabras y pistas</label>
              <div className="palabras-container">
                {configCrucigrama.palabras.map((palabra, index) => (
                  <div key={palabra.id} className="palabra-item">
                    <div className="palabra-numero">{index + 1}</div>
                    <input
                      type="text"
                      placeholder="Palabra"
                      value={palabra.palabra}
                      onChange={(e) => actualizarPalabraCrucigrama(palabra.id, 'palabra', e.target.value)}
                      className="palabra-input"
                    />
                    <input
                      type="text"
                      placeholder="Pista"
                      value={palabra.pista}
                      onChange={(e) => actualizarPalabraCrucigrama(palabra.id, 'pista', e.target.value)}
                      className="pista-input"
                    />
                    <select
                      value={palabra.direccion}
                      onChange={(e) => actualizarPalabraCrucigrama(palabra.id, 'direccion', e.target.value)}
                      className="direccion-select"
                    >
                      <option value="horizontal">Horizontal</option>
                      <option value="vertical">Vertical</option>
                    </select>
                    {configCrucigrama.palabras.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarPalabraCrucigrama(palabra.id)}
                        className="btn-eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={agregarPalabraCrucigrama} className="btn-agregar">
                  <Plus size={16} /> Agregar palabra
                </button>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Tamaño del tablero</label>
                <div className="size-inputs">
                  <input
                    type="number"
                    min={5}
                    max={20}
                    placeholder="Filas"
                    value={configCrucigrama.tamaño_tablero.filas}
                    onChange={(e) => setConfigCrucigrama({
                      ...configCrucigrama,
                      tamaño_tablero: { ...configCrucigrama.tamaño_tablero, filas: Number(e.target.value) }
                    })}
                  />
                  <span>×</span>
                  <input
                    type="number"
                    min={5}
                    max={20}
                    placeholder="Columnas"
                    value={configCrucigrama.tamaño_tablero.columnas}
                    onChange={(e) => setConfigCrucigrama({
                      ...configCrucigrama,
                      tamaño_tablero: { ...configCrucigrama.tamaño_tablero, columnas: Number(e.target.value) }
                    })}
                  />
                </div>
              </div>
            </div>
          </div>
        );

      case "sopa_letras":
  return (
    <div className="game-config">
      <h4>Configuración de Sopa de Letras</h4>

      <div className="form-group">
        <label>Pares Pregunta / Respuesta (la respuesta es la palabra oculta)</label>
        <div className="palabras-sopa-container">
          {configSopaLetras.palabras.map((palabra, index) => (
            <div key={index} className="palabra-sopa-item">
              <div className="palabra-numero">{index + 1}</div>

              <input
                type="text"
                placeholder="Pregunta (ej: ¿Qué componente procesa los gráficos?)"
                value={configSopaLetras.preguntas[index] || ""}
                onChange={(e) => actualizarPreguntaSopa(index, e.target.value)}
                className="palabra-sopa-input"
              />

              <input
                type="text"
                placeholder="Respuesta (ej: GPU)"
                value={palabra}
                onChange={(e) => actualizarRespuestaSopa(index, e.target.value)}
                className="palabra-sopa-input"
              />

              {configSopaLetras.palabras.length > 1 && (
                <button
                  type="button"
                  onClick={() => eliminarParSopa(index)}
                  className="btn-eliminar"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}

          <button type="button" onClick={agregarParSopa} className="btn-agregar">
            <Plus size={16} /> Agregar pregunta
          </button>
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Tamaño del tablero</label>
          <div className="size-inputs">
            <input
  type="number"
  min={Math.max(SOPA_BASE_MIN, longestSopaLen(configSopaLetras.palabras))}
  max={SOPA_MAX}
  value={configSopaLetras.tamaño_tablero.filas}
  onChange={(e) => {
    const val = Number(e.target.value) || 0;
    const required = Math.max(SOPA_BASE_MIN, longestSopaLen(configSopaLetras.palabras));
    const clamped = Math.max(required, Math.min(SOPA_MAX, val));
    if (clamped !== val) {
      setSopaWarning(`No puedes bajar de ${required} porque existe una palabra de ${required} letras.`);
    } else {
      setSopaWarning("");
    }
    setConfigSopaLetras(prev => ({
      ...prev,
      tamaño_tablero: { ...prev.tamaño_tablero, filas: clamped }
    }));
  }}
/>
<span>×</span>
<input
  type="number"
  min={Math.max(SOPA_BASE_MIN, longestSopaLen(configSopaLetras.palabras))}
  max={SOPA_MAX}
  value={configSopaLetras.tamaño_tablero.columnas}
  onChange={(e) => {
    const val = Number(e.target.value) || 0;
    const required = Math.max(SOPA_BASE_MIN, longestSopaLen(configSopaLetras.palabras));
    const clamped = Math.max(required, Math.min(SOPA_MAX, val));
    if (clamped !== val) {
      setSopaWarning(`No puedes bajar de ${required} porque existe una palabra de ${required} letras.`);
    } else {
      setSopaWarning("");
    }
    setConfigSopaLetras(prev => ({
      ...prev,
      tamaño_tablero: { ...prev.tamaño_tablero, columnas: clamped }
    }));
  }}
/>
{sopaWarning && (
  <div style={{
    marginTop: 8,
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #facc15',
    background: '#fef9c3',
    color: '#854d0e',
    fontSize: 12
  }}>
    {sopaWarning}
  </div>
)}
          </div>
        </div>

        {/* Mantengo el flag por compatibilidad, pero lo dejamos desactivado */}
        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={false}
              onChange={() => {}}
              disabled
            />
            <span>Mostrar lista de palabras (deshabilitado)</span>
          </label>
        </div>
      </div>
    </div>
  );


      case "trivia":
        return (
          <div className="game-config">
            <h4>Configuración de Trivia</h4>
            <div className="form-group">
              <label>Preguntas</label>
              <div className="preguntas-container">
                {configTrivia.preguntas.map((pregunta, index) => (
                  <div key={pregunta.id} className="pregunta-item">
                    <div className="pregunta-header">
                      <div className="pregunta-numero">Pregunta {index + 1}</div>
                      {configTrivia.preguntas.length > 1 && (
                        <button
                          type="button"
                          onClick={() => eliminarPreguntaTrivia(pregunta.id)}
                          className="btn-eliminar"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Pregunta"
                      value={pregunta.pregunta}
                      onChange={(e) => actualizarPreguntaTrivia(pregunta.id, 'pregunta', e.target.value)}
                      className="pregunta-input"
                    />
                    <div className="opciones-trivia">
                      {pregunta.opciones.map((opcion, opcionIndex) => (
                        <div key={opcionIndex} className="opcion-trivia">
                          <input
                            type="radio"
                            name={`correcta_${pregunta.id}`}
                            checked={pregunta.respuesta_correcta === opcionIndex}
                            onChange={() => actualizarPreguntaTrivia(pregunta.id, 'respuesta_correcta', opcionIndex)}
                          />
                          <input
                            type="text"
                            placeholder={`Opción ${opcionIndex + 1}`}
                            value={opcion}
                            onChange={(e) => actualizarOpcionTrivia(pregunta.id, opcionIndex, e.target.value)}
                            className="opcion-input"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <button type="button" onClick={agregarPreguntaTrivia} className="btn-agregar">
                  <Plus size={16} /> Agregar pregunta
                </button>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Tiempo por pregunta (s)</label>
                <input
                  type="number"
                  min={10}
                  value={configTrivia.tiempo_por_pregunta}
                  onChange={(e) => setConfigTrivia({ ...configTrivia, tiempo_por_pregunta: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={configTrivia.orden_aleatorio}
                    onChange={(e) => setConfigTrivia({ ...configTrivia, orden_aleatorio: e.target.checked })}
                  />
                  <span>Orden aleatorio</span>
                </label>
              </div>
            </div>
          </div>
        );

      case "rompecabezas":
        return (
          <div className="game-config">
            <h4>Configuración del Rompecabezas</h4>
            <div className="form-group">
              <label>URL de la imagen</label>
              <input
                type="url"
                placeholder="https://ejemplo.com/imagen.jpg"
                value={configRompecabezas.imagen_url}
                onChange={(e) => setConfigRompecabezas({ ...configRompecabezas, imagen_url: e.target.value })}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Número de piezas</label>
                <select
                  value={configRompecabezas.piezas}
                  onChange={(e) => setConfigRompecabezas({ ...configRompecabezas, piezas: Number(e.target.value) })}
                >
                  <option value={9}>9 piezas (3×3)</option>
                  <option value={16}>16 piezas (4×4)</option>
                  <option value={25}>25 piezas (5×5)</option>
                  <option value={36}>36 piezas (6×6)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Tipo de corte</label>
                <select
                  value={configRompecabezas.tipo_corte}
                  onChange={(e) => setConfigRompecabezas({ ...configRompecabezas, tipo_corte: e.target.value })}
                >
                  <option value="cuadrado">Cuadrado</option>
                  <option value="irregular">Irregular</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={configRompecabezas.mostrar_imagen_referencia}
                  onChange={(e) => setConfigRompecabezas({ ...configRompecabezas, mostrar_imagen_referencia: e.target.checked })}
                />
                <span>Mostrar imagen de referencia</span>
              </label>
            </div>
          </div>
        );

      case "ahorcado":
        return (
          <div className="game-config">
            <h4>Configuración del Ahorcado</h4>
            <div className="form-group">
              <label>Palabras con pistas</label>
              <div className="ahorcado-container">
                {configAhorcado.palabras_con_pistas.map((item, index) => (
                  <div key={item.id} className="ahorcado-item">
                    <div className="ahorcado-numero">{index + 1}</div>
                    <input
                      type="text"
                      placeholder="Palabra"
                      value={item.palabra}
                      onChange={(e) => actualizarPalabraAhorcado(item.id, 'palabra', e.target.value)}
                      className="ahorcado-palabra"
                    />
                    <input
                      type="text"
                      placeholder="Pista"
                      value={item.pista}
                      onChange={(e) => actualizarPalabraAhorcado(item.id, 'pista', e.target.value)}
                      className="ahorcado-pista"
                    />
                    {configAhorcado.palabras_con_pistas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarPalabraAhorcado(item.id)}
                        className="btn-eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" onClick={agregarPalabraAhorcado} className="btn-agregar">
                  <Plus size={16} /> Agregar palabra
                </button>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Intentos máximos</label>
                <input
                  type="number"
                  min={4}
                  max={10}
                  value={configAhorcado.intentos_maximos}
                  onChange={(e) => setConfigAhorcado({ ...configAhorcado, intentos_maximos: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={configAhorcado.mostrar_categoria}
                    onChange={(e) => setConfigAhorcado({ ...configAhorcado, mostrar_categoria: e.target.checked })}
                  />
                  <span>Mostrar categoría</span>
                </label>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!isOpen) return null;

  const tiposDeJuego = [
    { value: "memorama", label: "Memorama", icon: "🧠" },
    { value: "crucigrama", label: "Crucigrama", icon: "📝" },
    { value: "sopa_letras", label: "Sopa de Letras", icon: "🔤" },
    { value: "trivia", label: "Trivia", icon: "❓" },
    { value: "rompecabezas", label: "Rompecabezas", icon: "🧩" },
    { value: "ahorcado", label: "Ahorcado", icon: "🎯" }
  ];

  return (
    <div className="agm-overlay" onClick={onClose}>
      <div className="agm-content" onClick={e => e.stopPropagation()}>
        <div className="agm-header">
          <div className="header-title">
            <Gamepad2 className="header-icon" />
            <h2>{isEditing ? 'Editar Juego Educativo' : 'Configurar Juego Educativo'}</h2>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn-switch"
              onClick={onSwitchToAI}
            >
              Generar con IA
            </button>
            <button className="agm-close" onClick={onClose}>
              <X />
            </button>
          </div>
        </div>

        <div className="agm-body">
          <div className="form-group">
            <label>Tipo de juego</label>
            <div className="game-selector">
              {tiposDeJuego.map((juego) => (
                <div
                  key={juego.value}
                  className={`game-option ${tipoJuego === juego.value ? 'selected' : ''}`}
                  onClick={() => setTipoJuego(juego.value)}
                >
                  <div className="game-icon">{juego.icon}</div>
                  <span>{juego.label}</span>
                </div>
              ))}
            </div>
          </div>

          {renderGameSpecificFields()}

          <div className="form-group">
            <label>
              <HelpCircle size={16} className="inline-icon" />
              Instrucciones del juego
            </label>
            <textarea
              value={instrucciones}
              onChange={e => setInstrucciones(e.target.value)}
              rows={3}
              placeholder="Instrucciones para los estudiantes..."
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                <Target size={16} className="inline-icon" />
                Puntuación máxima
              </label>
              <input
                type="number"
                min={1}
                value={puntuacionMax}
                onChange={e => setPuntuacionMax(Number(e.target.value))}
              />
            </div>

            <div className="form-group">
              <label>
                <Timer size={16} className="inline-icon" />
                Tiempo límite (s)
              </label>
              <input
                type="number"
                min={0}
                value={tiempoLimite}
                onChange={e => setTiempoLimite(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>
        </div>

        <div className="agm-footer">
          <button className="btn-cancel" onClick={onClose}>Cancelar</button>
          <button className="btn-submit" onClick={handleSave}>
            <Gamepad2 size={16} />
            {isEditing ? 'Actualizar Juego' : 'Crear Juego'}
          </button>
        </div>

        <style>{`
          .agm-overlay {
            position: fixed; inset: 0;
            background: rgba(0,0,0,0.7);
            display: flex; align-items: center; justify-content: center;
            z-index: 1000;
            padding: 1rem;
          }
          .agm-content {
            background: #fff; border-radius: 16px;
            width: 100%; max-width: 800px; max-height: 90vh;
            box-shadow: 0 25px 50px rgba(0,0,0,0.3);
            display: flex; flex-direction: column;
            overflow: hidden;
          }
          .agm-header {
            padding: 1.5rem 2rem; border-bottom: 1px solid #e5e7eb;
            display: flex; justify-content: space-between; align-items: center;
            background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
          }
          .header-title {
            display: flex; align-items: center; gap: 0.75rem;
          }
            .header-actions {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .btn-switch {
          background: #fbbf24;
          color: white;
          border: none;
          padding: 0.5rem 1rem;
          border-radius: 6px;
          font-size: 0.875rem;
          cursor: pointer;
          transition: background 0.2s;
        }
        .btn-switch:hover {
          background: #f59e0b;
        }
          .header-icon {
            color: #0ea5e9; width: 1.5rem; height: 1.5rem;
          }
          .agm-header h2 {
            margin: 0; font-size: 1.5rem; font-weight: 600; color: #0c4a6e;
          }
          .agm-close {
            background: none; border: none; cursor: pointer; 
            padding: 0.5rem; border-radius: 8px;
            color: #64748b; transition: all 0.2s;
          }
          .agm-close:hover {
            background: rgba(255,255,255,0.8); color: #334155;
          }
          .agm-body {
            padding: 1.5rem 2rem; 
            display: flex; flex-direction: column; gap: 1.5rem;
            overflow-y: auto; flex: 1;
          }
          
          /* Selector de tipo de juego */
          .game-selector {
            display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
            gap: 0.75rem; margin-top: 0.5rem;
          }
          .game-option {
            display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
            padding: 1rem; border: 2px solid #e2e8f0; border-radius: 12px;
            cursor: pointer; transition: all 0.2s;
            background: #f8fafc;
          }
          .game-option:hover {
            border-color: #cbd5e1; background: #f1f5f9;
          }
          .game-option.selected {
            border-color: #0ea5e9; background: #f0f9ff;
            color: #0c4a6e; font-weight: 600;
          }
          .game-icon {
            font-size: 1.5rem;
          }
          
          /* Configuraciones específicas de juegos */
          .game-config {
            background: #f8fafc; border: 1px solid #e2e8f0;
            border-radius: 12px; padding: 1.5rem;
          }
          .game-config h4 {
            margin: 0 0 1rem 0; font-size: 1.125rem; font-weight: 600;
            color: #374151; display: flex; align-items: center; gap: 0.5rem;
          }
          
          /* Formularios */
          .form-group {
            display: flex; flex-direction: column; gap: 0.5rem;
          }
          .form-row {
            display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;
          }
          .form-group label {
            font-weight: 600; color: #374151; font-size: 0.875rem;
            display: flex; align-items: center; gap: 0.5rem;
          }
          .inline-icon {
            color: #64748b;
          }
          .form-group textarea,
          .form-group input,
          .form-group select {
            width: 100%; padding: 0.75rem;
            border: 2px solid #e5e7eb; border-radius: 8px;
            font-size: 0.875rem; transition: all 0.2s;
          }
          .form-group textarea:focus,
          .form-group input:focus,
          .form-group select:focus {
            outline: none; border-color: #0ea5e9;
            box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.1);
          }
          
          /* Contenedores específicos */
          .pares-container,
          .palabras-container,
          .palabras-sopa-container,
          .preguntas-container,
          .ahorcado-container {
            display: flex; flex-direction: column; gap: 0.75rem;
          }
          
          /* Items de listas */
          .par-item,
          .palabra-item,
          .palabra-sopa-item,
          .ahorcado-item {
            display: flex; align-items: center; gap: 0.75rem;
            padding: 1rem; border: 1px solid #e5e7eb; border-radius: 8px;
            background: white;
          }
          .par-numero,
          .palabra-numero,
          .ahorcado-numero {
            background: #0ea5e9; color: white;
            width: 32px; height: 32px; border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            font-size: 0.875rem; font-weight: 600; flex-shrink: 0;
          }
          .par-input,
          .palabra-input,
          .pista-input,
          .palabra-sopa-input,
          .ahorcado-palabra,
          .ahorcado-pista {
            flex: 1; padding: 0.5rem;
            border: 1px solid #d1d5db; border-radius: 6px;
            font-size: 0.875rem;
          }
          .direccion-select {
            min-width: 120px; padding: 0.5rem;
            border: 1px solid #d1d5db; border-radius: 6px;
            font-size: 0.875rem;
          }
          
          /* Trivia específico */
          .pregunta-item {
            padding: 1rem; border: 1px solid #e5e7eb; border-radius: 8px;
            background: white;
          }
          .pregunta-header {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 0.75rem;
          }
          .pregunta-numero {
            background: #10b981; color: white;
            padding: 0.25rem 0.75rem; border-radius: 12px;
            font-size: 0.875rem; font-weight: 600;
          }
          .pregunta-input {
            width: 100%; padding: 0.5rem;
            border: 1px solid #d1d5db; border-radius: 6px;
            margin-bottom: 0.75rem; font-size: 0.875rem;
          }
          .opciones-trivia {
            display: flex; flex-direction: column; gap: 0.5rem;
          }
          .opcion-trivia {
            display: flex; align-items: center; gap: 0.5rem;
          }
          .opcion-input {
            flex: 1; padding: 0.5rem;
            border: 1px solid #d1d5db; border-radius: 6px;
            font-size: 0.875rem;
          }
          
          /* Controles especiales */
          .size-inputs {
            display: flex; align-items: center; gap: 0.5rem;
          }
          .size-inputs input {
            width: 80px;
          }
          .size-inputs span {
            font-weight: 600; color: #64748b;
          }
          .checkbox-label {
            display: flex; align-items: center; gap: 0.5rem;
            font-size: 0.875rem; cursor: pointer;
            margin-top: 0.5rem;
          }
          
          /* Botones */
          .btn-eliminar {
            background: #fef2f2; color: #dc2626; border: 1px solid #fecaca;
            padding: 0.5rem; border-radius: 6px; cursor: pointer;
            transition: all 0.2s; flex-shrink: 0;
          }
          .btn-eliminar:hover {
            background: #fee2e2;
          }
          .btn-agregar {
            background: #f0f9ff; color: #0369a1; border: 1px solid #bae6fd;
            padding: 0.75rem; border-radius: 8px; cursor: pointer;
            display: flex; align-items: center; justify-content: center; gap: 0.5rem;
            font-weight: 500; transition: all 0.2s;
          }
          .btn-agregar:hover {
            background: #e0f2fe;
          }
          
          .agm-footer {
            padding: 1rem 2rem; border-top: 1px solid #e5e7eb;
            display: flex; justify-content: flex-end; gap: 0.75rem;
            background: #f8fafc;
          }
          .btn-cancel {
            background: #f3f4f6; color: #374151;
            border: 1px solid #d1d5db; padding: 0.75rem 1.5rem; 
            border-radius: 8px; cursor: pointer; font-weight: 500;
            transition: all 0.2s;
          }
          .btn-cancel:hover {
            background: #e5e7eb;
          }
          .btn-submit {
            background: #0ea5e9; color: white;
            border: none; padding: 0.75rem 1.5rem; border-radius: 8px;
            cursor: pointer; font-weight: 500; transition: all 0.2s;
            display: flex; align-items: center; gap: 0.5rem;
          }
          .btn-submit:hover {
            background: #0284c7;
          }
          
          @media (max-width: 768px) {
            .agm-content {
              margin: 0.5rem; max-width: calc(100% - 1rem);
            }
            .agm-header {
              padding: 1rem;
            }
            .agm-body {
              padding: 1rem;
            }
            .form-row {
              grid-template-columns: 1fr;
            }
            .game-selector {
              grid-template-columns: repeat(2, 1fr);
            }
            .par-item,
            .palabra-item,
            .ahorcado-item {
              flex-direction: column; align-items: stretch;
            }
            .par-numero,
            .palabra-numero,
            .ahorcado-numero {
              align-self: flex-start;
            }
          }
        `}
        </style>
      </div>
    </div >
  );
}