/**
 * Datos estructurados para Google (JSON-LD). No se ven en la página.
 * El "<" se escapa para que un texto cargado en el panel no pueda cerrar el
 * <script> y meter HTML en la página.
 */
export default function JsonLd({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
