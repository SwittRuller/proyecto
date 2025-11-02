// src/utils/formFieldRules.js
// Reglas centralizadas de longitud y validación de campos de texto.

export const FIELD_LIMITS = {
  codigo_curso: {
    max: 10,
    min: 3,
    requiredMsg: "El código es obligatorio",
    tooShortMsg: "Muy corto",
    tooLongMsg: "Máximo 10 caracteres",
  },
  nombre: {
    max: 40,
    min: 3,
    requiredMsg: "El nombre es obligatorio",
    tooShortMsg: "Muy corto",
    tooLongMsg: "Máximo 40 caracteres",
  },
  descripcion: {
    max: 100,
    min: 1,
    requiredMsg: "La descripción es obligatoria",
    tooShortMsg: "", // puedes dejar vacío si no quieres mostrar "Muy corto" aquí
    tooLongMsg: "Máximo 100 caracteres",
  },
};

/**
 * Recorta el valor si excede el máximo permitido y devuelve error si aplica.
 * @param {string} field - "codigo_curso" | "nombre" | "descripcion"
 * @param {string} rawValue - valor ingresado por el usuario
 * @returns {{ value: string, error: string }}
 */
export function limitAndValidate(field, rawValue) {
  const rule = FIELD_LIMITS[field];
  if (!rule) {
    // campo sin reglas centrales
    return { value: rawValue, error: "" };
  }

  let value = rawValue ?? "";

  // 1. recortar si supera el máximo
  if (typeof value === "string" && value.length > rule.max) {
    value = value.slice(0, rule.max);
  }

  // 2. validar
  let error = "";
  if (!value.trim()) {
    error = rule.requiredMsg;
  } else if (value.length < rule.min) {
    if (rule.tooShortMsg) error = rule.tooShortMsg;
  } else if (value.length > rule.max) {
    error = rule.tooLongMsg;
  }

  return { value, error };
}

/**
 * Valida varios campos comunes de un formulario usando las reglas.
 * Retorna objeto con errores (key = nombreCampo, value = mensaje).
 * No modifica los valores.
 */
export function validateTextFields(fieldsObj /* {codigo_curso?, nombre?, descripcion?} */) {
  const errors = {};
  for (const key of Object.keys(fieldsObj)) {
    if (!FIELD_LIMITS[key]) continue;
    const { error } = limitAndValidate(key, fieldsObj[key] ?? "");
    if (error) errors[key] = error;
  }
  return errors;
}
