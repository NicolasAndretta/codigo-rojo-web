// ============================================================
// Lo que ve cualquier visitante, guardado armado. — SOLO SERVIDOR
//
// POR QUÉ: cada visita al catálogo hacía 4 consultas seguidas a la base, de
// casi medio segundo cada una desde el hosting (medido el 08/12/2026: el
// catálogo tardaba 1,3 a 1,6 s en empezar a responder). Lo que ve un
// visitante es igual para todos, así que se lee una vez, en una sola vuelta,
// y se guarda.
//
// CUÁNDO SE RENUEVA (lib/tienda/cache.ts):
//   - En el momento, cuando Agustina cambia algo desde el panel.
//   - En el momento, cuando un pedido, un pago o una devolución mueven stock.
//   - Y como red, al minuto de haberse leído.
// El stock que se muestra acá es para mirar: el checkout y la base revisan el
// stock real antes de reservar o cobrar, así que nunca se vende lo que no hay.
//
// Usa la clave pública y sin sesión a propósito: guarda solo lo que la base
// le muestra a cualquiera, aunque quien entre sea la dueña con su sesión.
// ============================================================
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { PricingDiscount } from "@/lib/discounts/pricing";
import type { Category, Database, ProductWithVariants, TiendaConfig } from "@/lib/types/database";
import { TAG_TIENDA } from "@/lib/tienda/cache";

export type DatosTienda = {
  /** Todas las categorías, en el orden del panel. */
  categorias: Category[];
  /** Las prendas activas con su categoría y sus talles, de la más nueva a la más vieja. */
  productos: ProductWithVariants[];
  /** Descuentos de prenda y de categoría vigentes. */
  descuentos: PricingDiscount[];
  /** La fila de configuración (cobros y franja de anuncios), o null. */
  config: TiendaConfig | null;
};

const VACIO: DatosTienda = { categorias: [], productos: [], descuentos: [], config: null };

async function leerDeLaBase(): Promise<DatosTienda> {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const [categorias, productos, descuentos, config] = await Promise.all([
    supabase.from("categories").select("*").order("display_order"),
    supabase
      .from("products")
      .select("*, category:categories(*), variants:product_variants(*)")
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("discounts")
      .select("scope, value_type, value, target_product_id, target_category_id")
      .in("scope", ["product", "category"]),
    supabase.from("tienda_config").select("*").eq("id", 1).maybeSingle<TiendaConfig>(),
  ]);

  // Un error NO se guarda: si se guardara, la tienda quedaría vacía un minuto
  // entero por una consulta que falló una vez. Tirando, se vuelve a intentar
  // en la próxima visita.
  const fallo = categorias.error ?? productos.error ?? descuentos.error;
  if (fallo) throw new Error(fallo.message);
  // Sin la tabla de configuración (migración 012 sin correr) se sigue sin ella.
  const sinTabla = config.error?.code === "42P01" || config.error?.code === "PGRST205";
  if (config.error && !sinTabla) throw new Error(config.error.message);

  return {
    categorias: (categorias.data ?? []) as Category[],
    productos: (productos.data ?? []) as ProductWithVariants[],
    descuentos: (descuentos.data ?? []) as PricingDiscount[],
    config: config.data ?? null,
  };
}

const guardado = unstable_cache(leerDeLaBase, ["tienda-publica-v1"], {
  revalidate: 60,
  tags: [TAG_TIENDA],
});

/**
 * Los datos de la tienda para mostrar. Una sola lectura por visita aunque lo
 * pidan el layout, los metadatos y la página. Si la base no responde, devuelve
 * todo vacío (como antes: la tienda muestra "sin resultados", no se cae).
 */
export const datosTienda = cache(async (): Promise<DatosTienda> => {
  try {
    return await guardado();
  } catch (e) {
    console.error("[tienda] No se pudieron leer los datos de la tienda:", e instanceof Error ? e.message : e);
    return VACIO;
  }
});
