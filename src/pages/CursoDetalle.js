import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useFuncion } from '../context/FuncionContext';

const CursoDetalle = () => {
  const { codigoCurso } = useParams();
  const { fetchCourses } = useFuncion(); // o getCourse si se usa ID
  const [curso, setCurso] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await fetchCourses({ search: codigoCurso });
        const matched = data.courses.find(c => c.codigo_curso === codigoCurso);
        setCurso(matched || null);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [codigoCurso, fetchCourses]);

  if (loading) return <div>Cargando curso...</div>;
  if (!curso) return <div>Curso no encontrado</div>;

  return (
    <div style={{ padding: '2rem' }}>
      <h1>{curso.nombre}</h1>
      <p><strong>Código:</strong> {curso.codigo_curso}</p>
      <p><strong>Descripción:</strong> {curso.descripcion}</p>
      {/* Agrega aquí los recursos, módulos, niveles, etc. */}
    </div>
  );
};

export default CursoDetalle;
