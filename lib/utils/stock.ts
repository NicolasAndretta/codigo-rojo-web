import type { ProductVariant } from "@/lib/types/database";
import { ordenarTalles } from "@/lib/tienda/talles";

/**
 * Lógica de stock única para todo el sitio (catálogo, producto y admin),
 * para que "agotado" signifique lo mismo en todos lados.
 * Es 100% data-driven: cuando la prima repone stock, todo vuelve solo a normal.
 */

export function totalStock(variants: Pick<ProductVariant, "stock">[] | null | undefined): number {
  return (variants ?? []).reduce((sum, v) => sum + (v.stock ?? 0), 0);
}

export function inStockSizes(
  variants: Pick<ProductVariant, "size" | "stock">[] | null | undefined
) {
  return ordenarTalles((variants ?? []).filter((v) => (v.stock ?? 0) > 0)).map((v) => v.size);
}

/** true si NO queda ningún talle con stock. */
export function isSoldOut(variants: Pick<ProductVariant, "stock">[] | null | undefined): boolean {
  return totalStock(variants) <= 0;
}

/**
 * Pocas unidades (2 o menos en total) pero todavía hay. Antes contaba TALLES con
 * stock, y una prenda de talle único con 5 unidades decía "Últimas unidades".
 */
export function isLowStock(
  variants: Pick<ProductVariant, "size" | "stock">[] | null | undefined
): boolean {
  const unidades = totalStock(variants);
  return unidades > 0 && unidades <= 2;
}
