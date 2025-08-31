// src/pages/Ayuda.jsx
import React from 'react';
import { useParams, Link } from 'react-router-dom';

export default function Ayuda() {
  const { codigoCurso } = useParams(); // presente solo si vienes de /curso/:codigoCurso/ayuda
  return (
    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
      <h1>🆘 {codigoCurso ? `Ayuda del curso ${codigoCurso}` : 'Página de Ayuda'}</h1>
      <p>Aquí encontrarás información de ayuda{codigoCurso ? ' específica para este curso' : ''}…</p>

      {codigoCurso && (
        <div style={{ marginTop: 16 }}>
          <Link to={`/curso/${codigoCurso}`} style={{ textDecoration: 'underline' }}>
            ← Volver al curso
          </Link>
        </div>
      )}
    </div>
  );
}
