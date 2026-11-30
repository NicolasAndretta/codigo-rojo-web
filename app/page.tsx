import { permanentRedirect } from "next/navigation";

// Permanente (308): le dice a Google que la portada de verdad es /catalogo y le
// pasa todo lo que la dirección sola haya juntado.
export default function HomePage() {
  permanentRedirect("/catalogo");
}
