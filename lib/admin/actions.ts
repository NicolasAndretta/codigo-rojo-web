"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ProductSize, OrderStatus } from "@/lib/types/database";
import { cancelarPedidoReservado, confirmarTransferencia } from "@/lib/admin/cobros";
import { pedidosDeProducto } from "@/lib/admin/productos";
import { fallo, falloDeBase } from "@/lib/admin/resultado";
import { FAMILIAS } from "@/lib/tienda/talles";

// Una prenda nueva arranca con los talles en letras, en 0. Si usa números o
// talle único, se cambia en "Stock por talle".
const ALL_SIZES: readonly ProductSize[] = FAMILIAS[0].talles;
const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
];

// Los problemas se DEVUELVEN (`fallo` / `falloDeBase`), no se lanzan: en
// producción el mensaje de un error lanzado no llega al navegador. Ver
// lib/admin/resultado.ts.
//
// Antes del 29/09/2026 estas actions ignoraban el `error` de cada escritura, y
// el panel decía "Guardado" aunque no se hubiera guardado nada (migración 007).
// Por eso cada escritura se revisa y, si falla, se corta con un motivo.

// ---------- Productos ----------

export async function createProduct(formData: FormData) {
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = Number(formData.get("price") ?? 0);
  const categoryRaw = formData.get("category_id");
  const categoryId = categoryRaw ? Number(categoryRaw) : null;

  if (!name || price <= 0) {
    return fallo("Nombre y precio (mayor a 0) son obligatorios");
  }

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      name,
      description: description || null,
      price,
      category_id: categoryId,
      is_active: false,
    })
    .select("id")
    .single<{ id: number }>();

  if (error || !product) {
    return fallo("No se pudo crear el producto");
  }

  // Crear las variantes (talles) con stock 0 para gestionarlas en la edición
  const { error: variantesError } = await supabase
    .from("product_variants")
    .insert(ALL_SIZES.map((size) => ({ product_id: product.id, size, stock: 0 })));
  if (variantesError) return falloDeBase(variantesError, "El producto se creó pero no se pudieron crear los talles");

  revalidatePath("/admin/productos");
  redirect(`/admin/productos/${product.id}`);
}

export async function updateProduct(id: number, formData: FormData) {
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = Number(formData.get("price") ?? 0);
  const categoryRaw = formData.get("category_id");
  const categoryId = categoryRaw ? Number(categoryRaw) : null;

  if (!name || price <= 0) {
    return fallo("Nombre y precio (mayor a 0) son obligatorios");
  }

  // Precio por transferencia a mano (migración 012). El campo solo aparece en
  // el formulario si la columna existe; si no vino, no se toca.
  let precioTransferencia: { precio_transferencia: number | null } | Record<string, never> = {};
  if (formData.has("precio_transferencia")) {
    const crudo = String(formData.get("precio_transferencia") ?? "").trim();
    const valor = crudo === "" ? null : Number(crudo);
    if (valor !== null && (!Number.isFinite(valor) || valor <= 0)) {
      return fallo("El precio por transferencia tiene que ser mayor a 0 (o dejalo vacío)");
    }
    if (valor !== null && valor > price) {
      return fallo("El precio por transferencia no puede ser más caro que el precio normal");
    }
    precioTransferencia = { precio_transferencia: valor };
  }

  const { error } = await supabase
    .from("products")
    .update({
      name,
      description: description || null,
      price,
      category_id: categoryId,
      ...precioTransferencia,
    })
    .eq("id", id);
  if (error) return falloDeBase(error, "No se pudieron guardar los datos del producto");

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
}

/**
 * Guarda el stock de UNA familia de talles (letras, números, 1 a 5 o único) y
 * deja en 0 el de las otras: una prenda usa una sola. Las filas no se borran
 * (un pedido viejo puede apuntar a ellas); los talles nuevos se crean solo si
 * se les carga stock.
 */
export async function setProductStock(id: number, formData: FormData) {
  const supabase = await createClient();

  const familia = FAMILIAS.find((f) => f.id === formData.get("familia"));
  if (!familia) return fallo("Elegí qué talles usa la prenda");

  const nuevos: { size: ProductSize; stock: number }[] = [];
  for (const size of familia.talles) {
    const raw = String(formData.get(`stock_${size}`) ?? "").trim();
    const stock = raw === "" ? 0 : Number(raw);
    if (!Number.isInteger(stock) || stock < 0 || stock > 9999) {
      return fallo(`El stock del talle ${size} tiene que ser un número entero, 0 o más`);
    }
    nuevos.push({ size, stock });
  }

  const { data: existentes, error: leerError } = await supabase
    .from("product_variants")
    .select("id, size, stock")
    .eq("product_id", id)
    .returns<{ id: number; size: ProductSize; stock: number }[]>();
  if (leerError) return falloDeBase(leerError, "No se pudieron leer los talles del producto");

  const porTalle = new Map((existentes ?? []).map((v) => [v.size, v]));

  // 1. La familia elegida: actualizar los que ya existen, crear los que tienen stock.
  for (const { size, stock } of nuevos) {
    const actual = porTalle.get(size);
    if (actual) {
      if (actual.stock === stock) continue;
      const { error } = await supabase.from("product_variants").update({ stock }).eq("id", actual.id);
      if (error) return falloDeBase(error, `No se pudo guardar el stock del talle ${size}`);
    } else if (stock > 0) {
      const { error } = await supabase.from("product_variants").insert({ product_id: id, size, stock });
      if (error) return falloDeBase(error, `No se pudo agregar el talle ${size}`);
    }
  }

  // 2. Las otras familias, en 0.
  const otros = (existentes ?? [])
    .filter((v) => v.stock > 0 && !(familia.talles as readonly string[]).includes(v.size))
    .map((v) => v.id);
  if (otros.length > 0) {
    const { error } = await supabase.from("product_variants").update({ stock: 0 }).in("id", otros);
    if (error) return falloDeBase(error, "No se pudo poner en 0 el stock de los otros talles");
  }

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath(`/producto/${id}`);
  revalidatePath("/catalogo");
}

// Fotos de cada prenda (02/12/2026: de 2 a 10, lo pidió Agustina para mostrar
// detalles). Van en orden en products.images[]: la primera es la PORTADA (la del
// catálogo, y la obligatoria para publicar). Se agregan al final y se reordenan
// con moverFoto. Antes eran dos lugares fijos (prenda / con modelo).
const MAX_PRODUCT_IMAGES = 10;

/** Las fotos de la prenda, sin huecos (datos viejos podían tener ""). */
async function leerFotos(supabase: Awaited<ReturnType<typeof createClient>>, id: number) {
  const { data, error } = await supabase
    .from("products")
    .select("images")
    .eq("id", id)
    .single<{ images: string[] | null }>();
  return { fotos: (data?.images ?? []).filter(Boolean), error };
}

function storagePathFromUrl(url: string): string | null {
  const marker = "/product-images/";
  const idx = url.indexOf(marker);
  return idx === -1 ? null : url.slice(idx + marker.length);
}

/**
 * Formatos que aceptamos, y la extensión con la que se guarda cada uno.
 *
 * La extensión sale del TIPO REAL del archivo, no de `file.name`. Confiar en el
 * nombre traía dos problemas: el iPad manda HEIC con `accept="image/*"` y
 * next/image no lo puede renderizar (el mismo tipo de bug que el placeholder
 * SVG que ya rompió una vez), y un nombre cualquiera terminaba de extensión.
 * En la práctica casi todo llega como JPEG porque `lib/image-client.ts` lo
 * convierte al achicarlo; esto cubre el caso en que la foto ya venía chica y
 * se sube tal cual.
 */
const FORMATOS_ACEPTADOS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

/** Tope del lado del servidor. El navegador ya achica a ~300 KB; esto es red. */
const MAX_FOTO_BYTES = 4 * 1024 * 1024;

export async function uploadProductImage(id: number, slot: number, formData: FormData) {
  const file = formData.get("image") as File | null;
  // Antes esto hacía `return` a secas: la action terminaba bien, SavingForm
  // mostraba el toast verde, y no se había subido nada.
  if (!file || file.size === 0) {
    return fallo("No llegó ninguna foto. Probá elegirla de nuevo.");
  }
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PRODUCT_IMAGES) {
    return fallo(`Cada prenda puede tener hasta ${MAX_PRODUCT_IMAGES} fotos`);
  }

  const ext = FORMATOS_ACEPTADOS[file.type];
  if (!ext) {
    return fallo(
      "Ese formato de imagen no se puede publicar. Sacá la foto de nuevo o elegí un JPG o PNG."
    );
  }
  if (file.size > MAX_FOTO_BYTES) {
    const mb = Math.round(file.size / 1024 / 1024);
    return fallo(`La foto pesa ${mb} MB y es demasiado. Probá con otra.`);
  }

  const supabase = await createClient();

  const path = `${id}/${Date.now()}-${slot}.${ext}`;

  const { error: upErr } = await supabase.storage
    .from("product-images")
    .upload(path, file, { upsert: false, contentType: file.type });

  if (upErr) {
    console.error(`[admin] No se pudo subir la foto — ${upErr.message}`);
    return fallo("No se pudo subir la imagen");
  }

  const { data: pub } = supabase.storage.from("product-images").getPublicUrl(path);

  const { fotos: images, error: leerError } = await leerFotos(supabase, id);
  if (leerError) return falloDeBase(leerError, "La foto se subió pero no se pudo leer el producto");

  // Un lugar ocupado se reemplaza; uno más allá del final se agrega al final (sin
  // huecos: un array con huecos ya rompió la ficha una vez).
  let previousUrl: string | undefined;
  if (slot < images.length) {
    previousUrl = images[slot];
    images[slot] = pub.publicUrl;
  } else if (images.length >= MAX_PRODUCT_IMAGES) {
    await supabase.storage.from("product-images").remove([path]);
    return fallo(`La prenda ya tiene ${MAX_PRODUCT_IMAGES} fotos, que es el máximo. Borrá una para subir otra.`);
  } else {
    images.push(pub.publicUrl);
  }
  const { error: guardarError } = await supabase
    .from("products")
    .update({ images })
    .eq("id", id);
  if (guardarError) return falloDeBase(guardarError, "La foto se subió pero no se pudo asociar al producto");

  // Si reemplazamos una foto, borramos la anterior del storage (best-effort)
  if (previousUrl) {
    const prevPath = storagePathFromUrl(previousUrl);
    if (prevPath) await supabase.storage.from("product-images").remove([prevPath]);
  }

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath(`/producto/${id}`);
  revalidatePath("/catalogo");
}

export async function removeProductImage(id: number, slot: number) {
  const supabase = await createClient();

  const { fotos: images, error: leerError } = await leerFotos(supabase, id);
  if (leerError) return falloDeBase(leerError, "No se pudo leer el producto");

  const url = images[slot];
  if (!url) return fallo("Esa foto ya no está. Recargá la página.");

  images.splice(slot, 1); // si era la portada, la siguiente pasa a ser la portada
  const { error } = await supabase.from("products").update({ images }).eq("id", id);
  if (error) return falloDeBase(error, "No se pudo eliminar la foto");

  const path = storagePathFromUrl(url);
  if (path) await supabase.storage.from("product-images").remove([path]);

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath(`/producto/${id}`);
  revalidatePath("/catalogo");
}

/** Cambia una foto de lugar. Mover a la posición 0 la hace portada. */
export async function moverFoto(id: number, desde: number, hacia: number) {
  const supabase = await createClient();

  const { fotos: images, error: leerError } = await leerFotos(supabase, id);
  if (leerError) return falloDeBase(leerError, "No se pudo leer el producto");

  if (
    !Number.isInteger(desde) ||
    !Number.isInteger(hacia) ||
    desde < 0 ||
    hacia < 0 ||
    desde >= images.length ||
    hacia >= images.length
  ) {
    return fallo("Esa foto ya no está en ese lugar. Recargá la página.");
  }
  if (desde === hacia) return;

  const [foto] = images.splice(desde, 1);
  images.splice(hacia, 0, foto);
  const { error } = await supabase.from("products").update({ images }).eq("id", id);
  if (error) return falloDeBase(error, "No se pudo cambiar el orden de las fotos");

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath(`/producto/${id}`);
  revalidatePath("/catalogo");
}

export async function toggleProductActive(id: number, next: boolean) {
  const supabase = await createClient();

  // Guardia: no se puede publicar sin la foto de la prenda (slot 0).
  if (next) {
    const { data: product, error: leerError } = await supabase
      .from("products")
      .select("images")
      .eq("id", id)
      .single<{ images: string[] }>();
    if (leerError) return falloDeBase(leerError, "No se pudo leer el producto");
    // La UI ya lo impide; esto es defensa extra. Antes hacía `return` y el
    // panel decía "Guardado" sin haber publicado nada.
    if (!(product?.images ?? []).some(Boolean)) {
      return fallo("Para publicar el producto falta la foto de la prenda");
    }
  }

  const { error } = await supabase
    .from("products")
    .update({ is_active: next })
    .eq("id", id);
  if (error) return falloDeBase(error, next ? "No se pudo publicar el producto" : "No se pudo ocultar el producto");

  revalidatePath(`/admin/productos/${id}`);
  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
}

export type ResultadoBorrar = { ok: true } | { ok: false; motivo: string };

const MOTIVO_CON_PEDIDOS =
  "Esta prenda ya tiene pedidos, así que no se puede borrar: el pedido tiene que poder mostrar qué se vendió. Ocultala, o cambiale el nombre y las fotos para usarla con otra prenda.";

/**
 * Borra una prenda que nunca se vendió. Sus talles (product_variants) y sus
 * descuentos se van solos (on delete cascade); las fotos se borran del storage.
 *
 * Una con pedidos NO se borra: order_items la referencia con on delete
 * restrict. Para ese caso está "ocultar".
 *
 * Devuelve el resultado en vez de lanzar: el motivo es para Agustina, y el
 * mensaje de un error lanzado desde una action no llega al navegador en
 * producción.
 */
export async function borrarProducto(id: number): Promise<ResultadoBorrar> {
  const supabase = await createClient();

  const pedidos = await pedidosDeProducto(id);
  if (pedidos === null) {
    return { ok: false, motivo: "No se pudo revisar si la prenda tiene pedidos. Probá de nuevo." };
  }
  if (pedidos > 0) return { ok: false, motivo: MOTIVO_CON_PEDIDOS };

  const { data: producto, error: leerError } = await supabase
    .from("products")
    .select("images")
    .eq("id", id)
    .maybeSingle<{ images: string[] | null }>();
  if (leerError) {
    console.error(`[admin] No se pudo leer el producto ${id} — ${leerError.message}`);
    return { ok: false, motivo: "No se pudo leer la prenda. Probá de nuevo." };
  }
  if (!producto) return { ok: false, motivo: "Esa prenda ya no existe." };

  const { data: borrados, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) {
    // 23503: la compraron entre el chequeo de arriba y este borrado.
    if (error.code === "23503") return { ok: false, motivo: MOTIVO_CON_PEDIDOS };
    console.error(`[admin] No se pudo borrar el producto ${id} — ${error.message}`);
    return { ok: false, motivo: "No se pudo borrar la prenda. Probá de nuevo." };
  }
  // Sin error y sin filas: los permisos (RLS) no la dejaron borrar.
  if (!borrados?.length) {
    return { ok: false, motivo: "No se pudo borrar la prenda: tu cuenta no tiene permiso." };
  }

  // Las fotos, al final y sin frenar nada: la prenda ya no existe, y una foto
  // que quede huérfana en el storage no se ve en ningún lado.
  const rutas = (producto.images ?? [])
    .map((url) => (url ? storagePathFromUrl(url) : null))
    .filter((p): p is string => Boolean(p));
  if (rutas.length) {
    const { error: fotosError } = await supabase.storage.from("product-images").remove(rutas);
    if (fotosError) {
      console.error(`[admin] Prenda ${id} borrada, pero no sus fotos — ${fotosError.message}`);
    }
  }

  revalidatePath("/admin/productos");
  revalidatePath("/catalogo");
  revalidatePath(`/producto/${id}`);
  return { ok: true };
}

// ---------- Categorías ----------

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // sacar acentos (marcas combinantes)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createCategory(formData: FormData) {
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const parentRaw = formData.get("parent_id");
  const parentId = parentRaw ? Number(parentRaw) : null;

  if (!name) {
    return fallo("El nombre es obligatorio");
  }

  // Slug único: si choca, le agregamos un sufijo numérico.
  const base = slugify(name) || "categoria";
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const { data: existing } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!existing) break;
    slug = `${base}-${i}`;
  }

  // display_order: al final dentro de su nivel (raíz o hijas de un padre)
  const siblingsQuery = supabase
    .from("categories")
    .select("display_order")
    .order("display_order", { ascending: false })
    .limit(1);
  const { data: siblings } =
    parentId === null
      ? await siblingsQuery.is("parent_id", null)
      : await siblingsQuery.eq("parent_id", parentId);
  const nextOrder = ((siblings?.[0]?.display_order as number | undefined) ?? 0) + 1;

  const { error } = await supabase.from("categories").insert({
    name,
    slug,
    parent_id: parentId,
    display_order: nextOrder,
  });
  if (error) return falloDeBase(error, "No se pudo crear la categoría");

  revalidatePath("/admin/categorias");
  revalidatePath("/catalogo");
}

export async function deleteCategory(id: number) {
  const supabase = await createClient();
  // ON DELETE CASCADE borra subcategorías; los productos quedan sin categoría.
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return falloDeBase(error, "No se pudo eliminar la categoría");

  revalidatePath("/admin/categorias");
  revalidatePath("/catalogo");
}

// ---------- Órdenes ----------

export async function updateOrderStatus(id: number, formData: FormData) {
  const supabase = await createClient();
  const status = String(formData.get("status") ?? "") as OrderStatus;

  if (!ORDER_STATUSES.includes(status)) {
    return fallo("Estado inválido");
  }

  // Pedidos por transferencia (migración 012) con las prendas reservadas: si
  // se cancelan o se marcan pagados desde el desplegable, pasan por el mismo
  // camino que los botones. Si no, cancelar dejaba las prendas descontadas
  // para siempre, y pagar salteaba el cupón y el mail al cliente.
  // "*" porque las columnas de la 012 pueden no existir todavía.
  const { data: actual } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (actual?.status === "pending" && actual.medio_pago && actual.medio_pago !== "mercadopago") {
    if (status === "cancelled" && actual.stock_reservado) {
      return cancelarPedidoReservado(id);
    }
    if (status === "paid") {
      return confirmarTransferencia(id);
    }
  }

  // Este es EL caso que documenta la migración 007: fallaba en silencio por un
  // permiso faltante y el panel decía "actualizado" igual.
  const { error } = await supabase.from("orders").update({ status }).eq("id", id);
  if (error) return falloDeBase(error, "No se pudo cambiar el estado del pedido");

  revalidatePath(`/admin/ordenes/${id}`);
  revalidatePath("/admin/ordenes");
}
