// ============================================================
// Cuándo se renueva lo que la tienda guarda armado. — SOLO SERVIDOR
//
// El catálogo, los descuentos y la configuración de la tienda se guardan
// armados (lib/tienda/datos-publicos.ts) para no consultar la base en cada
// visita. Cualquier cosa que los cambie tiene que avisar acá, o la tienda
// muestra lo viejo hasta que pase el minuto de margen.
// ============================================================
import { revalidatePath, revalidateTag, updateTag } from "next/cache";

export const TAG_TIENDA = "tienda-publica";

/**
 * Desde el panel (una Server Action): Agustina cambió una prenda, un precio,
 * una foto, un descuento o la configuración. La próxima visita ya lo ve.
 */
export function tiendaCambio() {
  revalidatePath("/catalogo");
  try {
    updateTag(TAG_TIENDA);
  } catch {
    vencer();
  }
}

/**
 * Desde un pedido, un pago, una devolución o la conciliación: cambió el stock.
 * Si se llama mientras se arma una página (la conciliación corre al abrir
 * Pedidos), Next no deja invalidar: queda el minuto de margen, y el checkout
 * igual revisa el stock real antes de cobrar.
 */
export function stockCambio() {
  vencer();
}

function vencer() {
  try {
    revalidateTag(TAG_TIENDA, { expire: 0 });
  } catch {
    // Durante el armado de una página no se puede. Ver arriba.
  }
}
