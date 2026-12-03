import { Fragment, type ReactNode } from "react";

/**
 * La descripción de la prenda tal como la escribe Agustina, pero legible.
 *
 * Antes iba en un solo <p>: los renglones se pegaban ("Detalles - Material: denim
 * - Calce: mom…") y los ** que vienen de copiar de un chat se veían tal cual
 * ("Talle disponible:** 42"). Ahora:
 *  - cada renglón respeta su salto, y un renglón vacío separa párrafos;
 *  - los renglones que empiezan con "-", "*", "•" o "1." van como lista;
 *  - **texto** va en negrita y los ** sueltos se sacan.
 *
 * Arma elementos de React, nunca HTML: lo que se escriba en el panel no puede
 * meter código en la página.
 */

const VINETA = /^(?:[-*•·▪►✓✔]|\d{1,2}[.)])\s+/;

type Bloque = { tipo: "p"; lineas: string[] } | { tipo: "ul"; items: string[] };

function enLinea(texto: string, clave: string): ReactNode[] {
  // split con un grupo deja en las posiciones impares lo que iba entre ** **.
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) => {
    const limpio = parte.replace(/\*\*/g, "");
    return i % 2 === 1 ? (
      <strong key={`${clave}-${i}`} className="font-semibold text-neutral-200">
        {limpio}
      </strong>
    ) : (
      <Fragment key={`${clave}-${i}`}>{limpio}</Fragment>
    );
  });
}

export function bloquesDeDescripcion(texto: string): Bloque[] {
  const bloques: Bloque[] = [];
  let cortar = true; // el próximo renglón de texto arranca un párrafo nuevo

  for (const cruda of texto.replace(/\r\n?/g, "\n").split("\n")) {
    const linea = cruda.trim();
    if (!linea) {
      cortar = true;
      continue;
    }
    const ultimo = bloques[bloques.length - 1];
    if (VINETA.test(linea)) {
      const item = linea.replace(VINETA, "");
      if (ultimo?.tipo === "ul") ultimo.items.push(item);
      else bloques.push({ tipo: "ul", items: [item] });
      cortar = false;
    } else {
      if (!cortar && ultimo?.tipo === "p") ultimo.lineas.push(linea);
      else bloques.push({ tipo: "p", lineas: [linea] });
      cortar = false;
    }
  }
  return bloques;
}

export default function DescripcionPrenda({ texto }: { texto: string }) {
  const bloques = bloquesDeDescripcion(texto);
  if (bloques.length === 0) return null;

  return (
    <div className="space-y-3 text-sm leading-relaxed text-neutral-400">
      {bloques.map((b, i) =>
        b.tipo === "ul" ? (
          <ul key={i} className="list-disc space-y-1 pl-5 marker:text-neutral-600">
            {b.items.map((item, j) => (
              <li key={j}>{enLinea(item, `${i}-${j}`)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {b.lineas.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {enLinea(l, `${i}-${j}`)}
              </Fragment>
            ))}
          </p>
        )
      )}
    </div>
  );
}
