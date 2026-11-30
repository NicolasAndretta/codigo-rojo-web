/**
 * La lupa del catálogo. Busca en el nombre de la prenda, su categoría (y la
 * categoría madre: "mujeres", "hombre") y su descripción. No le importan las
 * mayúsculas, los acentos ni el plural: "remeras" encuentra "Remera Boxy",
 * "bebe" encuentra "bebé". Si se escriben varias palabras, tienen que estar todas.
 *
 * Se filtra en el servidor sobre las prendas activas que ya se leyeron (son
 * decenas, no miles): no hace falta otra consulta ni armar texto para la base.
 */

/** Minúsculas y sin acentos: "Cálido" → "calido". */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Las palabras de la búsqueda, ya normalizadas (máx. 8, para no abusar). */
export function palabrasDeBusqueda(q: string | undefined | null): string[] {
  if (!q) return [];
  return normalizar(q)
    .split(/[^a-z0-9ñ]+/)
    .filter((p) => p.length > 0)
    .slice(0, 8);
}

/** ¿El texto contiene la palabra, o la palabra en singular? */
function contiene(texto: string, palabra: string): boolean {
  if (texto.includes(palabra)) return true;
  if (palabra.length > 3 && palabra.endsWith("es") && texto.includes(palabra.slice(0, -2))) return true;
  if (palabra.length > 3 && palabra.endsWith("s") && texto.includes(palabra.slice(0, -1))) return true;
  return false;
}

/** ¿La prenda coincide con todas las palabras buscadas? */
export function coincide(textoDeLaPrenda: string, palabras: string[]): boolean {
  if (palabras.length === 0) return true;
  const texto = normalizar(textoDeLaPrenda);
  return palabras.every((p) => contiene(texto, p));
}
