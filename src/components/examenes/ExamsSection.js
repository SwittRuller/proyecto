import { useState, useEffect, useCallback } from "react";
import { useFuncion } from "../../context/FuncionContext";
import ExamFormModal from "./exams/ExamFormModal";
import ExamsTable from "./exams/ExamsTable";
import ManageQuestionsModal from "./exams/ManageQuestionsModal";

export default function ExamsSection() {
  const { fetchExams, createExam, updateExam, deleteExam } = useFuncion();

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  const [showQuestions, setShowQuestions] = useState(false);
  const [examForQuestions, setExamForQuestions] = useState(null);

  const loadExams = useCallback(async () => {
    try {
      setLoading(true);
      setErr(null);
      const data = await fetchExams?.();
      setExams(Array.isArray(data) ? data : (data?.exams || []));
    } catch (e) {
      setErr(e?.message || "No se pudieron cargar los exámenes");
      setExams([]);
    } finally {
      setLoading(false);
    }
  }, [fetchExams]);

  useEffect(() => { loadExams(); }, [loadExams]);

  const handleCreate = async (payload) => {
    await createExam(payload);
    setShowForm(false);
    await loadExams();
  };

  const handleUpdate = async (id, payload) => {
    await updateExam(id, payload);
    setEditingExam(null);
    setShowForm(false);
    await loadExams();
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar este examen?")) return;
    await deleteExam(id);
    await loadExams();
  };

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ background: "white", padding: 24, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,.08)", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ margin: 0, color: "#2c3e50" }}>Exámenes</h2>
          <p style={{ margin: "4px 0 0", color: "#6c757d" }}>Crea exámenes y administra sus preguntas</p>
        </div>
        <button
          onClick={() => { setEditingExam(null); setShowForm(true); }}
          style={{ background: "linear-gradient(135deg,#4CAF50,#2E7D32)", color: "#fff", border: "none", padding: "10px 16px", borderRadius: 10, fontWeight: 600, cursor: "pointer" }}>
          + Nuevo Examen
        </button>
      </div>

      <ExamsTable
        loading={loading}
        error={err}
        exams={exams}
        onEdit={(exam) => { setEditingExam(exam); setShowForm(true); }}
        onDelete={handleDelete}
        onManageQuestions={(exam) => { setExamForQuestions(exam); setShowQuestions(true); }}
      />

      {showForm && (
        <ExamFormModal
          exam={editingExam}
          onClose={() => { setShowForm(false); setEditingExam(null); }}
          onSubmit={(values) => editingExam ? handleUpdate(editingExam.id, values) : handleCreate(values)}
        />
      )}

      {showQuestions && examForQuestions && (
        <ManageQuestionsModal
          exam={examForQuestions}
          onClose={() => { setShowQuestions(false); setExamForQuestions(null); }}
        />
      )}
    </div>
  );
}
