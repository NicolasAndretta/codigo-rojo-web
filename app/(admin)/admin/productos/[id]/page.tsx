import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  updateProduct,
  setProductStock,
  uploadProductImage,
  removeProductImage,
  moverFoto,
  toggleProductActive,
} from "@/lib/admin/actions";
import { pedidosDeProducto } from "@/lib/admin/productos";
import CategorySelect from "@/components/admin/CategorySelect";
import PrecioProducto from "@/components/admin/PrecioProducto";
import BorrarProducto from "@/components/admin/BorrarProducto";
import { leerConfigPagos } from "@/lib/pagos/config";
import SubirFoto from "@/components/admin/SubirFoto";
import StockPorTalle from "@/components/admin/StockPorTalle";
import { ordenarTalles } from "@/lib/tienda/talles";
import SavingForm, { SubmitButton } from "@/components/ui/SavingForm";
import { totalStock as sumStock } from "@/lib/utils/stock";
import type { Category, Product, ProductVariant } from "@/lib/types/database";

export const metadata = { title: "Editar producto | Admin" };

export default async function EditarProductoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  const supabase = await createClient();

  const [{ data: productData }, { data: rawCategories }, configPagos, pedidos] = await Promise.all([
    supabase
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("id", productId)
      .single(),
    supabase.from("categories").select("*").order("display_order"),
    leerConfigPagos(supabase),
    pedidosDeProducto(productId),
  ]);

  if (!productData) notFound();

  const product = productData as Product & { variants: ProductVariant[] };
  const categories = (rawCategories ?? []) as Category[];
  // Defensivo: si por datos inconsistentes faltan variantes o el array de
  // imágenes quedó con huecos, no debe romper la página (la prima vio un
  // "server error" en una de estas rutas). Normalizamos acá.
  const variants = ordenarTalles(product.variants ?? []);
  // Las fotos en orden, sin huecos: la primera es la portada.
  const images = (product.images ?? []).filter(Boolean);
  const outOfStock = sumStock(variants) === 0;
  const canPublish = images.length > 0; // requiere al menos la portada

  return (
    <div className="max-w-3xl">
      <Link
        href="/admin/productos"
        className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-200 transition-colors"
      >
        <ArrowLeft size={16} /> Volver
      </Link>

      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="font-display text-4xl tracking-widest">{product.name.toUpperCase()}</h1>
        {!product.is_active && !canPublish ? (
          <span
            className="shrink-0 cursor-not-allowed rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-600"
            title="Subí la foto de la prenda para poder publicar"
          >
            Subí una foto para activar
          </span>
        ) : (
          <SavingForm
            action={toggleProductActive.bind(null, product.id, !product.is_active)}
            successMessage={product.is_active ? "Prenda oculta" : "Prenda publicada"}
          >
            <SubmitButton
              pendingLabel="…"
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                product.is_active
                  ? "border-green-800 bg-green-950/40 text-green-300 hover:bg-green-950/70"
                  : "border-neutral-700 bg-neutral-800 text-neutral-400 hover:bg-neutral-700"
              }`}
            >
              {product.is_active ? "Activo — ocultar" : "Oculto — activar"}
            </SubmitButton>
          </SavingForm>
        )}
      </div>

      <div className="flex flex-col gap-8">
        {/* Detalles */}
        <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-neutral-400">
            Detalles
          </h2>
          <SavingForm
            action={updateProduct.bind(null, product.id)}
            successMessage="Detalles guardados"
            className="flex flex-col gap-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Nombre
              </label>
              <input
                name="name"
                defaultValue={product.name}
                required
                className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Descripción
              </label>
              <textarea
                name="description"
                defaultValue={product.description ?? ""}
                rows={3}
                className="w-full resize-none rounded border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-red-600 focus:outline-none"
              />
            </div>
            <PrecioProducto
              config={configPagos}
              claseCampo="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 focus:border-red-600 focus:outline-none"
              categoria={<CategorySelect categories={categories} defaultValue={product.category_id} />}
              precioInicial={product.price}
              // Solo si ya se corrió la migración 012 (si no, la columna no existe
              // y guardar el producto fallaría).
              precioAManoInicial={
                "precio_transferencia" in product ? (product.precio_transferencia ?? null) : undefined
              }
            />
            <SubmitButton className="mt-1 self-start rounded-lg bg-red-600 px-5 py-2.5 text-sm font-bold tracking-wider uppercase text-white hover:bg-red-700 transition-colors">
              Guardar detalles
            </SubmitButton>
          </SavingForm>
        </section>

        {/* Stock por talle */}
        <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400">
              Stock por talle
            </h2>
            {outOfStock && (
              <span className="inline-flex items-center rounded-full border border-red-700 bg-red-950/50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-red-300">
                Sin stock — reponer
              </span>
            )}
          </div>
          <StockPorTalle
            action={setProductStock.bind(null, product.id)}
            variantes={variants.map((v) => ({ size: v.size, stock: v.stock }))}
          />
        </section>

        {/* Fotos */}
        <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-neutral-400">
            Fotos
          </h2>
          <p className="mb-5 text-xs leading-relaxed text-neutral-500">
            Hasta {MAX_FOTOS} fotos. La primera es la <span className="text-neutral-300">portada</span>: la que
            se ve en el catálogo, y la que hace falta para publicar. Con las flechas cambiás el orden.
          </p>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {images.map((url, i) => (
              <FotoCargada
                key={url}
                productId={product.id}
                url={url}
                posicion={i}
                total={images.length}
                nombre={product.name}
              />
            ))}
            {images.length < MAX_FOTOS && (
              <SubirFoto
                action={uploadProductImage.bind(null, product.id)}
                desde={images.length}
                lugares={MAX_FOTOS - images.length}
              />
            )}
          </div>
        </section>

        {/* Borrar */}
        <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-neutral-400">
            Borrar prenda
          </h2>
          {pedidos === 0 ? (
            <>
              <p className="mb-4 text-xs text-neutral-500">
                Para sacarla de la tienda por un tiempo alcanza con ocultarla (botón de arriba). Borrar es
                para lo que se cargó de más o repetido.
              </p>
              <BorrarProducto id={product.id} nombre={product.name} />
            </>
          ) : (
            <p className="text-xs text-neutral-500">
              {pedidos === null
                ? "No se pudo revisar si tiene pedidos, así que por ahora no se puede borrar. Probá recargando la página."
                : `Tiene ${pedidos === 1 ? "1 pedido" : `${pedidos} pedidos`}, así que no se puede borrar: el pedido tiene que poder mostrar qué se vendió. Si no la vendés más, ocultala; si querés usarla para otra prenda, cambiale el nombre y las fotos.`}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Igual que MAX_PRODUCT_IMAGES en lib/admin/actions.ts (el servidor también lo controla). */
const MAX_FOTOS = 10;

const botonFoto =
  "flex h-7 w-7 items-center justify-center rounded bg-neutral-950/85 sm:h-8 sm:w-8 text-neutral-200 transition-colors hover:bg-neutral-800 disabled:opacity-40";

function FotoCargada({
  productId,
  url,
  posicion,
  total,
  nombre,
}: {
  productId: number;
  url: string;
  posicion: number;
  total: number;
  nombre: string;
}) {
  const portada = posicion === 0;
  const numero = `Foto ${posicion + 1}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-xs font-semibold text-neutral-300">{numero}</span>
        {portada && (
          <span className="rounded-full border border-red-900 bg-red-600/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
            Portada
          </span>
        )}
      </div>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-neutral-700">
        <Image src={url} alt={`${nombre}, ${numero.toLowerCase()}`} fill className="object-cover" sizes="200px" />
        <SavingForm
          action={removeProductImage.bind(null, productId, posicion)}
          successMessage={`${numero} eliminada`}
          className="absolute right-2 top-2"
        >
          <SubmitButton pendingLabel="…" ariaLabel={`Eliminar la ${numero.toLowerCase()}`} className={`${botonFoto} text-red-400 hover:bg-red-950 hover:text-red-300`}>
            <Trash2 size={14} />
          </SubmitButton>
        </SavingForm>
        {total > 1 && (
          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
            {posicion > 0 ? (
              <SavingForm action={moverFoto.bind(null, productId, posicion, posicion - 1)} successMessage="Orden guardado">
                <SubmitButton pendingLabel="…" ariaLabel={`Mover la ${numero.toLowerCase()} antes`} className={botonFoto}>
                  <ArrowLeft size={14} />
                </SubmitButton>
              </SavingForm>
            ) : (
              <span />
            )}
            {!portada && (
              <SavingForm action={moverFoto.bind(null, productId, posicion, 0)} successMessage="Portada cambiada">
                <SubmitButton
                  pendingLabel="…"
                  ariaLabel={`Usar la ${numero.toLowerCase()} de portada`}
                  className="flex h-7 min-w-7 items-center justify-center gap-1 rounded sm:h-8 sm:min-w-8 bg-neutral-950/85 px-2 text-[10px] font-bold uppercase tracking-wider text-neutral-200 transition-colors hover:bg-neutral-800"
                >
                  {/* En el celu la tarjeta es angosta: solo la estrella (el nombre va en aria-label). */}
                  <Star size={12} /> <span className="hidden sm:inline">Portada</span>
                </SubmitButton>
              </SavingForm>
            )}
            {posicion < total - 1 ? (
              <SavingForm action={moverFoto.bind(null, productId, posicion, posicion + 1)} successMessage="Orden guardado">
                <SubmitButton pendingLabel="…" ariaLabel={`Mover la ${numero.toLowerCase()} después`} className={botonFoto}>
                  <ArrowRight size={14} />
                </SubmitButton>
              </SavingForm>
            ) : (
              <span />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
