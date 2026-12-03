import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import type { ProductWithVariants } from "@/lib/types/database";
import { fetchActiveDiscounts } from "@/lib/discounts/server";
import { effectivePrice } from "@/lib/discounts/pricing";
import { leerConfigPagos } from "@/lib/pagos/config";
import { etiquetaTransferencia } from "@/lib/pagos/precios";
import { tallesParaMostrar } from "@/lib/tienda/talles";
import ProductDetail from "./ProductDetail";
import JsonLd from "@/components/seo/JsonLd";
import {
  descripcionParaBuscadores,
  jsonLdMigas,
  jsonLdProducto,
  nombreDeCategoria,
} from "@/lib/seo";
import type { Category } from "@/lib/types/database";

type Props = {
  params: Promise<{ id: string }>;
};

type Supa = Awaited<ReturnType<typeof createClient>>;

/** "Body de mujer", "Buzos de hombre"… a partir de la categoría de la prenda. */
async function etiquetaDeCategoria(supabase: Supa, categoryId: number | null) {
  if (categoryId == null) return null;
  const { data } = await supabase.from("categories").select("*");
  const todas = (data ?? []) as Category[];
  const cat = todas.find((c) => c.id === categoryId);
  return cat ? { cat, nombre: nombreDeCategoria(cat, todas) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  // Solo productos activos: antes esto devolvía el nombre de un producto oculto
  // a cualquiera que probara su número en la URL.
  const { data } = await supabase
    .from("products")
    .select("name, description, images, category_id")
    .eq("id", Number(id))
    .eq("is_active", true)
    .single<{ name: string; description: string | null; images: string[] | null; category_id: number | null }>();

  if (!data) return { title: "Producto no encontrado" };

  // Corta y sin viñetas: Google muestra ~155 letras. La ficha sigue mostrando
  // el texto completo de Agustina.
  const descripcion = descripcionParaBuscadores(data.name, data.description);
  // La foto de la prenda es lo que se ve cuando alguien comparte el link por
  // WhatsApp o Instagram. Sin foto, queda la imagen general de la marca.
  const foto = (data.images ?? []).find(Boolean);
  // "Body Venus · Body de mujer | Código Rojo": suma lo que la gente busca, si entra.
  const categoria = await etiquetaDeCategoria(supabase, data.category_id);
  const conCategoria = categoria ? `${data.name} · ${categoria.nombre} | Código Rojo` : null;
  const titulo = conCategoria && conCategoria.length <= 65 ? conCategoria : `${data.name} | Código Rojo`;

  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: `/producto/${id}` },
    openGraph: {
      title: `${data.name} | Código Rojo`,
      type: "website",
      description: descripcion,
      url: `/producto/${id}`,
      ...(foto ? { images: [{ url: foto, alt: data.name }] } : {}),
    },
  };
}

export default async function ProductoPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select("*, category:categories(*), variants:product_variants(*)")
    .eq("id", Number(id))
    .eq("is_active", true)
    .single();

  if (!product) notFound();

  // Los talles de la familia que usa la prenda (letras, números, 1 a 5 o único),
  // ordenados. Los de otras familias quedaron en 0 y no se ofrecen.
  const sorted = {
    ...(product as ProductWithVariants),
    variants: tallesParaMostrar((product as ProductWithVariants).variants),
  };

  const [discounts, configPagos] = await Promise.all([
    fetchActiveDiscounts(supabase),
    leerConfigPagos(supabase),
  ]);
  const price = effectivePrice(sorted, discounts, sorted.id);
  const transfer = etiquetaTransferencia(price.final, sorted.precio_transferencia, configPagos);

  // Para Google: la prenda con precio y stock, y el camino Catálogo › Categoría › Prenda.
  const categoria = await etiquetaDeCategoria(supabase, sorted.category_id);
  const migas = [{ nombre: "Catálogo", ruta: "/catalogo" }];
  if (categoria) migas.push({ nombre: categoria.nombre, ruta: `/catalogo?category=${categoria.cat.slug}` });
  migas.push({ nombre: sorted.name, ruta: `/producto/${sorted.id}` });

  return (
    <>
      <JsonLd
        data={[
          jsonLdProducto({
            id: sorted.id,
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
