// Los talles de la tienda (migración 015).
//
// Hasta el 02/12/2026 solo existían XS a XXL, y Agustina cargaba los jeans
// ("talle 42"), los bodies ("talles 2 y 3") y las prendas de talle único como
// si fueran M o L: la ficha decía una cosa y el botón otra, y una prenda única
// cargada en S, M y L se podía vender tres veces.
//
// Cada prenda usa UNA familia de talles. Al guardar el stock de una familia, el
// de las otras queda en 0 (las filas no se borran: un pedido viejo puede apuntar
// a ellas).
import type { ProductSize } from "@/lib/types/database";

export type FamiliaId = "letras" | "numeros" | "chicos" | "unico";

export type Familia = {
  id: FamiliaId;
  /** Cómo se llama en el panel. */
  nombre: string;
  /** La aclaración debajo, para que ella sepa cuál elegir. */
  ayuda: string;
  talles: readonly ProductSize[];
};

export const FAMILIAS: readonly Familia[] = [
  { id: "letras", nombre: "Letras", ayuda: "XS a XXL", talles: ["XS", "S", "M", "L", "XL", "XXL"] },
  {
    id: "numeros",
    nombre: "Números",
    ayuda: "34 a 50: jeans, bermudas, pantalones",
    talles: ["34", "36", "38", "40", "42", "44", "46", "48", "50"],
  },
  { id: "chicos", nombre: "Del 1 al 5", ayuda: "bodies, vestidos", talles: ["1", "2", "3", "4", "5"] },
  { id: "unico", nombre: "Talle único", ayuda: "una sola medida", talles: ["Único"] },
];

/** Todos los talles, en el orden en que se muestran. */
export const ORDEN_TALLES: readonly ProductSize[] = FAMILIAS.flatMap((f) => f.talles);

export function esTalle(valor: string): valor is ProductSize {
  return (ORDEN_TALLES as readonly string[]).includes(valor);
}

export function familiaDe(talle: string): FamiliaId {
  return FAMILIAS.find((f) => (f.talles as readonly string[]).includes(talle))?.id ?? "letras";
}

export function ordenarTalles<T extends { size: string }>(variantes: readonly T[]): T[] {
  const pos = (s: string) => {
    const i = (ORDEN_TALLES as readonly string[]).indexOf(s);
    return i === -1 ? ORDEN_TALLES.length : i;
  };
  return [...variantes].sort((a, b) => pos(a.size) - pos(b.size));
}

/**
 * La familia que usa la prenda: la de los talles con stock (si por datos viejos
 * hubiera stock en dos, gana la que tiene más). Sin stock en ninguna (agotada):
 * la de números, 1 a 5 o único si tiene filas de esas, porque esas se crean solo
 * cuando ella las elige; las de letras se crean solas con cada prenda nueva.
 */
export function familiaEnUso(variantes: readonly { size: string; stock: number }[]): FamiliaId {
  const stockPorFamilia = new Map<FamiliaId, number>();
  for (const v of variantes) {
    if (v.stock > 0) {
      const f = familiaDe(v.size);
      stockPorFamilia.set(f, (stockPorFamilia.get(f) ?? 0) + v.stock);
    }
  }
  let mejor: FamiliaId = "letras";
  let max = 0;
  for (const [f, n] of stockPorFamilia) {
    if (n > max) {
      mejor = f;
      max = n;
    }
  }
  if (max === 0) {
    const otra = variantes.find((v) => familiaDe(v.size) !== "letras");
    if (otra) return familiaDe(otra.size);
  }
  return mejor;
}

/**
 * Los talles que ve el cliente en la ficha: los de la familia en uso, ordenados
 * (con stock o tachados). Los de las otras familias quedaron en 0 al cambiar y
 * no se muestran: una bermuda en 42 no tiene que ofrecer XS tachado.
 */
export function tallesParaMostrar<T extends { size: string; stock: number }>(variantes: readonly T[]): T[] {
  const familia = familiaEnUso(variantes);
  return ordenarTalles(variantes.filter((v) => familiaDe(v.size) === familia));
}
