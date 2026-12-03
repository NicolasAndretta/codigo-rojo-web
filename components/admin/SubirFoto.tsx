"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { ImagenInvalida, prepararFoto } from "@/lib/image-client";
import { useToast } from "@/components/ui/Toast";
import { esFallo, textoDeError } from "@/lib/admin/resultado";

/**
 * Subida de una foto de producto desde el panel.
 *
 * POR QUÉ ESTO NO ES UN <form> CON SERVER ACTION Y LISTO
 *
 * Antes era exactamente eso, y por eso Agustina no podía cargar productos
 * desde la tablet. Tres cosas fallaban a la vez:
 *
 *  1. Las Server Actions de Next tienen un tope de 1 MB por defecto. Una foto
 *     de cámara pesa entre 3 y 8 MB → la pedía y volvía 413 ANTES de que la
 *     action llegara a ejecutarse. Por eso funcionaba con una captura de
 *     pantalla (liviana) y no con una foto de verdad.
 *  2. El <form> era pelado, sin SavingForm: no había toast de error ni estado
 *     "subiendo". Ella apretaba y no pasaba absolutamente nada.
 *  3. No había achique en el navegador.
 *
 * Acá la foto se prepara ANTES de mandarla (`prepararFoto` la achica a 1920px
 * y ~300 KB), así que lo que viaja entra holgado en el límite. Y cada estado
 * —preparando, subiendo, error— se ve en pantalla.
 *
 * Es de un solo paso a propósito: se eligen las fotos y suben solas. En una
 * tablet, cada toque extra es una oportunidad más de que algo salga mal.
 *
 * Desde el 02/12/2026 se pueden elegir VARIAS de una vez (hasta llenar los
 * lugares libres): se preparan y suben de a una, en orden, y cada una va al
 * final de la galería. Si una falla, las demás siguen.
 */
export default function SubirFoto({
  action,
  desde,
  lugares,
}: {
  /** Server action ya bindeada con el productId: recibe (lugar, formData). */
  action: (slot: number, formData: FormData) => Promise<unknown>;
  /** El primer lugar libre (la cantidad de fotos que ya tiene). */
  desde: number;
  /** Cuántas fotos más entran. */
  lugares: number;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [estado, setEstado] = useState<"quieto" | "preparando" | "subiendo">("quieto");
  const [progreso, setProgreso] = useState<{ va: number; de: number } | null>(null);

  const ocupado = estado !== "quieto";
  const cuantas = progreso && progreso.de > 1 ? ` ${progreso.va} de ${progreso.de}` : "";
  const etiqueta =
    estado === "preparando"
      ? `Preparando la foto${cuantas}…`
      : estado === "subiendo"
        ? `Subiendo${cuantas}…`
        : desde === 0
          ? "Elegir fotos"
          : "Agregar fotos";

  async function subir(elegidos: File[]) {
    const tanda = elegidos.slice(0, lugares);
    const sobran = elegidos.length - tanda.length;
    let subidas = 0;
    let lugar = desde;

    for (let i = 0; i < tanda.length; i++) {
      setProgreso({ va: i + 1, de: tanda.length });
      setEstado("preparando");
      let listo: File;
      try {
        listo = await prepararFoto(tanda[i]);
      } catch (err) {
        toast.error(
          err instanceof ImagenInvalida
            ? err.message
            : `No se pudo preparar la foto ${i + 1}. Probá con otra.`
        );
        continue;
      }

      setEstado("subiendo");
      try {
        const fd = new FormData();
        fd.append("image", listo);
        const resultado = await action(lugar, fd);
        if (esFallo(resultado)) {
          toast.error(resultado.motivo);
          continue;
        }
        subidas++;
        lugar++;
      } catch (err) {
        // `redirect()` lanza a propósito: dejarlo pasar, no es un error.
        if (
          err &&
          typeof err === "object" &&
          "digest" in err &&
          String((err as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
        ) {
          throw err;
        }
        toast.error(textoDeError(err, `No se pudo subir la foto ${i + 1}. Probá de nuevo.`));
      }
    }

    setEstado("quieto");
    setProgreso(null);
    if (subidas > 0) {
      toast.success(subidas === 1 ? "Foto subida" : `${subidas} fotos subidas`);
      router.refresh();
    }
    if (sobran > 0) {
      toast.error(
        `Entraban ${tanda.length} más y elegiste ${elegidos.length}: ${sobran === 1 ? "una quedó afuera" : `${sobran} quedaron afuera`}.`
      );
    }
  }

  return (
    <label
      htmlFor={id}
      aria-busy={ocupado}
      className={`flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-neutral-700 p-4 text-center transition-colors ${
        ocupado ? "cursor-wait opacity-60" : "hover:border-red-600 hover:bg-neutral-900"
      }`}
    >
      <Upload size={22} className="text-neutral-500" />
      <span className="text-xs font-semibold text-neutral-300">{etiqueta}</span>
      <span className="text-[10px] text-neutral-500">
        {ocupado
          ? "No cierres esta pantalla"
          : lugares === 1
            ? "Entra 1 más"
            : `Podés elegir varias (entran ${lugares} más)`}
      </span>

      <input
        id={id}
        type="file"
        accept="image/*"
        multiple
        disabled={ocupado}
        className="sr-only"
        onChange={(e) => {
          const elegidos = Array.from(e.target.files ?? []);
          // Se limpia enseguida para poder volver a elegir el MISMO archivo si
          // falló: sin esto, el onChange no vuelve a dispararse y parece colgado.
          e.target.value = "";
          if (elegidos.length > 0) void subir(elegidos);
        }}
      />
    </label>
  );
}
