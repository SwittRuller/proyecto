import { useSearchParams } from "react-router-dom"

const VerRecurso = () => {
  const [searchParams] = useSearchParams()
  const url = searchParams.get("url")
  const nombre = searchParams.get("nombre")

  if (!url) return <p>Error: recurso no válido</p>

  return (
    <div style={{ padding: "20px" }}>
      <h2>📄 Visualizando recurso: {decodeURIComponent(nombre)}</h2>
      <div style={{ marginTop: "20px", border: "1px solid #ccc" }}>
        <iframe
          src={decodeURIComponent(url)}
          width="100%"
          height="600px"
          style={{ border: "none" }}
          title="Recurso"
        />
      </div>
    </div>
  )
}

export default VerRecurso
