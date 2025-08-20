// src/utils/taskSnapshot.js
const KEY = "taskSnapshots:v1";

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
  catch { return {}; }
}
function writeAll(obj) {
  localStorage.setItem(KEY, JSON.stringify(obj));
}

export function saveTaskSnapshot({
  cursoId,
  tareaId,
  actividades = [],
  answersByActivity = {}, 
  score = 0,
  passed = false,
  completedAt = Date.now(),
}) {
  const all = readAll();
  const k = `${cursoId}:${tareaId}`;
  all[k] = {
    cursoId,
    tareaId,
    actividades,
    answersByActivity,
    score,
    passed,
    completedAt,
    version: 1,
  };
  writeAll(all);
  return all[k];
}

export function loadTaskSnapshot(cursoId, tareaId) {
  const all = readAll();
  return all[`${cursoId}:${tareaId}`] || null;
}

export function isTaskCompleted(cursoId, tareaId) {
  const snap = loadTaskSnapshot(cursoId, tareaId);
  return !!(snap && snap.passed);
}
