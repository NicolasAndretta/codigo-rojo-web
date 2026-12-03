import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ProductCard from "@/components/catalog/ProductCard";
import CategoryPills from "@/components/catalog/CategoryPills";
import SizeFilter from "@/components/catalog/SizeFilter";
import { fetchActiveDiscounts } from "@/lib/discounts/server";
import { effectivePrice } from "@/lib/discounts/pricing";
import { leerConfigPagos } from "@/lib/pagos/config";
import { etiquetaTransferencia } from "@/lib/pagos/precios";
import type { Category, ProductWithVariants } from "@/lib/types/database";
import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import { categoriasConPrendas, jsonLdMigas, jsonLdTienda, nombreDeCategoria } from "@/lib/seo";

import BuscarPrendas from "@/components/catalog/BuscarPrendas";
import { coincide, palabrasDeBusqueda } from "@/lib/catalogo/buscar";
import Link from "next/link";
import { ordenarTalles } from "@/lib/tienda/talles";

type SearchParams = {
  category?: string;
  size?: string;
  q?: string;
};

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Las categorías con al menos una prenda activa (las vacías no se muestran). */
async function leerCategorias(supabase: Supa) {
  const [{ data: rawCategories }, { data: activos }] = await Promise.all([
    supabase.from("categories").select("*").order("display_order"),
    supabase.from("products").select("category_id").eq("is_active", true),
  ]);
  const todas = (rawCategories ?? []) as Category[];
  const conPrendas = categoriasConPrendas(
    todas,
    ((activos ?? []) as { category_id: number | null }[]).map((p) => p.category_id)
  );
  return { todas, conPrendas };
}

const CIERRE = "Streetwear argentino de diseños limitados. Retiro en Haedo y Ramos Mejía, envíos a CABA y zona oeste.";

// Cada categoría es su propia página para Google ("Body de mujer | Código Rojo"),
// con su dirección como canónica. El filtro de talle no cambia la canónica.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const { category } = await searchParams;
  const supabase = await createClient();
  const { todas, conPrendas } = await leerCategorias(supabase);
  const cat = category ? conPrendas.find((c) => c.slug === category) : undefined;

  if (cat) {
    const nombre = nombreDeCategoria(cat, todas);
    return {
      title: `${nombre} | Código Rojo`,
      description: `${nombre} en Código Rojo. ${CIERRE}`,
      alternates: { canonical: `/catalogo?category=${cat.slug}` },
      openGraph: { title: `${nombre} | Código Rojo`, url: `/catalogo?category=${cat.slug}` },
    };
  }

  // Qué vende hoy, leído de las categorías con prendas: no promete lo que no hay.
  const tipos = [
    ...new Set(conPrendas.filter((c) => c.parent_id != null).map((c) => c.name.trim().toLowerCase())),
  ].slice(0, 5);
  const lista = tipos.length > 1 ? `${tipos.slice(0, -1).join(", ")} y ${tipos[tipos.length - 1]}` : tipos[0];
  return {
    title: "Código Rojo | Streetwear y ropa urbana en zona oeste",
    description: lista
      ? `${lista.charAt(0).toUpperCase()}${lista.slice(1)}. ${CIERRE}`
      : `Ropa urbana con identidad. ${CIERRE}`,
    alternates: { canonical: "/catalogo" },
  };
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { category, size, q } = await searchParams;
  const supabase = await createClient();
  const palabras = palabrasDeBusqueda(q);
  const buscado = q?.trim().slice(0, 60) ?? "";

  const { todas: categories, conPrendas } = await leerCategorias(supabase);
  const catActiva = category ? categories.find((c) => c.slug === category) : undefined;

  // Obtener todos los productos activos con sus variantes y categoría
  let query = supabase
    .from("products")
    .select("*, category:categories(*), variants:product_variants(*)")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  // Filtro por categoría. Si es una categoría madre, incluye también
  // los productos de sus subcategorías.
  if (category && category !== "todos") {
    const cat = categories.find((c) => c.slug === category);
    if (cat) {
      const childIds = categories
        .filter((c) => c.parent_id === cat.id)
        .map((c) => c.id);
      query = query.in("category_id", [cat.id, ...childIds]);
    }
  }

  const { data: rawProducts } = await query;
  let products = (rawProducts ?? []) as ProductWithVariants[];

  // Los talles que se pueden filtrar: los que tienen stock en esta categoría.
  const tallesConStock = [
    ...new Set(ordenarTalles(products.flatMap((p) => p.variants.filter((v) => v.stock > 0))).map((v) => v.size)),
  ];

  // Filtro por talle con stock (client-side del servidor)
  if (size) {
    products = products.filter((p) =>
      p.variants.some((v) => v.size === size && v.stock > 0)
    );
  }

  // La lupa: nombre, categoría (y su madre) y descripción.
  if (palabras.length > 0) {
    products = products.filter((p) => {
      const madre = categories.find((c) => c.id === p.category?.parent_id);
      return coincide(
        [p.name, p.category?.name, madre?.name, p.description].filter(Boolean).join(" "),
        palabras
      );
    });
  }

  // Precios con descuento (producto/categoría) para cada producto
  const [discounts, configPagos] = await Promise.all([
    fetchActiveDiscounts(supabase),
    leerConfigPagos(supabase),
  ]);
  const pricedProducts = products.map((p) => {
    const price = effectivePrice(p, discounts, p.id);
    return {
      product: p,
      price,
      transfer: etiquetaTransferencia(price.final, p.precio_transferencia, configPagos),
    };
  });

  return (
    <div>
      <JsonLd
        data={
          catActiva
            ? jsonLdMigas([
                { nombre: "Catálogo", ruta: "/catalogo" },
                { nombre: nombreDeCategoria(catActiva, categories), ruta: `/catalogo?category=${catActiva.slug}` },
              ])
            : jsonLdTienda()
        }
      />
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-neutral-800/80">
        {/* Resplandor rojo sutil para dar profundidad (estático, sin costo de animación) */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-1/3 right-0 h-[120%] w-2/3 bg-[radial-gradient(ellipse_at_top_right,rgba(220,38,38,0.18),transparent_60%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:py-24">
          <span className="inline-flex items-center rounded-full border border-red-900/60 bg-red-950/30 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-red-400">
            Streetwear Argentina
          </span>
          <h1 className="mt-5 font-display text-6xl leading-[0.9] tracking-tight text-neutral-50 sm:text-8xl md:text-9xl">
            VESTÍ EL<br />
            <span className="text-red-600">CÓDIGO.</span>
          </h1>
          <p className="mt-5 font-display text-lg tracking-[0.3em] text-neutral-300 sm:text-xl">
            TU ESTILO, BAJO CONTROL.
          </p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-400">
            Prendas urbanas con identidad. Diseños limitados, hechos para la calle.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10">
        {/* Filtros */}
        <div className="mb-8 flex flex-col gap-4 border-b border-neutral-800/60 pb-6">
          <Suspense>
            <BuscarPrendas />
          </Suspense>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Suspense>
              <CategoryPills categories={conPrendas} />
            </Suspense>
            <Suspense>
              <SizeFilter talles={tallesConStock} />
            </Suspense>
          </div>
        </div>

        <p className="mb-6 text-xs font-medium uppercase tracking-widest text-neutral-500" aria-live="polite">
          {products.length} {products.length === 1 ? "producto" : "productos"}
          {buscado && (
            <span className="normal-case tracking-normal">
              {" "}para «<span className="text-neutral-300">{buscado}</span>»
            </span>
          )}
        </p>

        {/* Grid */}
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <p className="font-display text-4xl tracking-widest text-neutral-700">
              SIN RESULTADOS
            </p>
            <p className="text-sm text-neutral-500">
              {buscado
                ? "No encontramos esa prenda. Probá con otra palabra, o escribinos por WhatsApp."
                : "Probá con otro talle o categoría."}
            </p>
            {(buscado || size || category) && (
              <Link
                href="/catalogo"
                className="text-sm font-semibold text-red-500 underline underline-offset-4 transition-colors hover:text-red-400"
              >
                Ver todo el catálogo
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {pricedProducts.map(({ product, price, transfer }) => (
              <ProductCard key={product.id} product={product} price={price} transfer={transfer} />
            ))}
          </div>
        )}
      </div>

      {/* Sobre la marca */}
      <section
        id="sobre-la-marca"
        className="scroll-mt-20 border-t border-neutral-800/80 bg-neutral-950"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-red-500">
              La marca
            </p>
            <h2 className="font-display text-5xl tracking-tight text-neutral-50 sm:text-6xl">
              CÓDIGO ROJO
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-400">
              Nacimos en la calle, con la idea de que la ropa también habla. Cada
              prenda lleva una identidad: calaveras, ángeles y bandas que cuentan
              una historia. Producción limitada, calidad real, actitud urbana.
            </p>
            <a
              href="https://www.instagram.com/codigorojo.ind"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block text-sm font-semibold text-red-500 hover:text-red-400 transition-colors"
            >
              Seguinos en Instagram →
            </a>
          </div>

          {/* Envíos */}
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { t: "Retiro en estación", d: "Haedo o Ramos Mejía, sin costo. Coordinás por WhatsApp." },
              { t: "Envío a domicilio", d: "CABA y zona oeste. El envío lo coordinamos con vos." },
              { t: "Pago seguro", d: "Pagás con MercadoPago: tarjeta, débito o efectivo." },
              { t: "Atención directa", d: "Te escribimos por WhatsApp en cada compra." },
            ].map((item) => (
              <div
                key={item.t}
                className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5"
              >
                <p className="text-sm font-bold uppercase tracking-wide text-neutral-100">
                  {item.t}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                  {item.d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
