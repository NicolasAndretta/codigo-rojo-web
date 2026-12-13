import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import type { Category, ProductWithVariants } from "@/lib/types/database";
import { effectivePrice } from "@/lib/discounts/pricing";
import { configDesdeFila, etiquetaTransferencia } from "@/lib/pagos/precios";
import { tallesParaMostrar } from "@/lib/tienda/talles";
import { datosTienda } from "@/lib/tienda/datos-publicos";
import ProductDetail from "./ProductDetail";
import JsonLd from "@/components/seo/JsonLd";
import {
  descripcionParaBuscadores,
  jsonLdMigas,
  jsonLdProducto,
  nombreDeCategoria,
} from "@/lib/seo";

type Props = {
  params: Promise<{ slug: string }>;
};

/**
 * La prenda de esta dirección (/producto/baby-tee-bear-metalic). Sale de los
 * datos guardados de la tienda (lib/tienda/datos-publicos.ts), que tienen solo
 * las prendas activas: una oculta da "no encontrada", como antes.
 */
async function buscarPrenda(slug: string) {
  const datos = await datosTienda();
  const prenda = datos.productos.find((p) => p.slug === slug) ?? null;
  return { datos, prenda };
}

/** "Body de mujer", "Buzos de hombre"… a partir de la categoría de la prenda. */
function etiquetaDeCategoria(todas: Category[], categoryId: number | null) {
  if (categoryId == null) return null;
  const cat = todas.find((c) => c.id === categoryId);
  return cat ? { cat, nombre: nombreDeCategoria(cat, todas) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { datos, prenda } = await buscarPrenda(slug);
  if (!prenda) return { title: "Producto no encontrado" };

  // Corta y sin viñetas: Google muestra ~155 letras. La ficha sigue mostrando
  // el texto completo de Agustina.
  const descripcion = descripcionParaBuscadores(prenda.name, prenda.description);
  // La foto de la prenda es lo que se ve cuando alguien comparte el link por
  // WhatsApp o Instagram. Sin foto, queda la imagen general de la marca.
  const foto = (prenda.images ?? []).find(Boolean);
  // "Body Venus · Body de mujer | Código Rojo": suma lo que la gente busca, si entra.
  const categoria = etiquetaDeCategoria(datos.categorias, prenda.category_id);
  const conCategoria = categoria ? `${prenda.name} · ${categoria.nombre} | Código Rojo` : null;
  const titulo = conCategoria && conCategoria.length <= 65 ? conCategoria : `${prenda.name} | Código Rojo`;

  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: `/producto/${prenda.slug}` },
    openGraph: {
      title: `${prenda.name} | Código Rojo`,
      type: "website",
      description: descripcion,
      url: `/producto/${prenda.slug}`,
      ...(foto ? { images: [{ url: foto, alt: prenda.name }] } : {}),
    },
  };
}

export default async function ProductoPage({ params }: Props) {
  const { slug } = await params;
  const { datos, prenda } = await buscarPrenda(slug);

  if (!prenda) {
    // Una dirección vieja con número (/producto/47). Normalmente ya la mandó
    // proxy.ts a la nueva con un 301; esto es la red por si no pudo.
    const vieja = /^\d+$/.test(slug) ? datos.productos.find((p) => p.id === Number(slug)) : undefined;
    if (vieja) permanentRedirect(`/producto/${vieja.slug}`);
    notFound();
  }

  // Los talles de la familia que usa la prenda (letras, números, 1 a 5 o único),
  // ordenados. Los de otras familias quedaron en 0 y no se ofrecen.
  const sorted: ProductWithVariants = {
    ...prenda,
    variants: tallesParaMostrar(prenda.variants),
  };

  const price = effectivePrice(sorted, datos.descuentos, sorted.id);
  const transfer = etiquetaTransferencia(price.final, sorted.precio_transferencia, configDesdeFila(datos.config));

  // Para Google: la prenda con precio y stock, y el camino Catálogo › Categoría › Prenda.
  const categoria = etiquetaDeCategoria(datos.categorias, sorted.category_id);
  const migas = [{ nombre: "Catálogo", ruta: "/catalogo" }];
  if (categoria) migas.push({ nombre: categoria.nombre, ruta: `/catalogo?category=${categoria.cat.slug}` });
  migas.push({ nombre: sorted.name, ruta: `/producto/${sorted.slug}` });

  return (
    <>
      <JsonLd
        data={[
          jsonLdProducto({
            id: sorted.id,
            slug: sorted.slug,
            name: sorted.name,
            description: sorted.description,
            images: sorted.images,
            precio: price.final,
            hayStock: sorted.variants.some((v) => v.stock > 0),
            categoria: categoria?.nombre ?? null,
          }),
          jsonLdMigas(migas),
        ]}
      />
      <ProductDetail product={sorted} price={price} transfer={transfer} />
    </>
  );
}
