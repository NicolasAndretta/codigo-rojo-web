/**
 * SEO: lo que Google lee de cada página y no ve el cliente.
 *
 * - `descripcionParaBuscadores`: la descripción que Agustina escribe para la ficha
 *   tiene saltos, viñetas ("-", "*", ">") y puede pasar las 600 letras. Google
 *   muestra unas 155 y no interpreta esos símbolos. Acá se arma una versión corta y
 *   prolija SOLO para el buscador y para la vista previa al compartir: la ficha
 *   sigue mostrando el texto de ella tal cual.
 * - Los datos estructurados (JSON-LD, schema.org): le dicen a Google qué es cada
 *   cosa (una tienda, un producto con precio y stock, el camino de migas). Con eso
 *   puede mostrar precio y disponibilidad en los resultados, y Google Merchant
 *   Center puede leer las prendas para la pestaña Shopping.
 */
import type { Category } from "@/lib/types/database";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const INSTAGRAM_URL = "https://www.instagram.com/codigorojo.ind";
export const LOGO_PATH = "/images/branding/logo-codigo-rojo.png";

// Días del botón de arrepentimiento (Disp. 954/2025): el mismo plazo que dice
// /arrepentimiento. Va en la política de devolución que lee Google.
const DIAS_ARREPENTIMIENTO = 10;

/** Texto plano, sin viñetas ni símbolos de formato, en una sola línea. */
export function textoPlano(texto: string): string {
  const lineas = texto
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^[\s\-*>#•·_~]+/, "") // viñetas y citas al principio
        .replace(/[\s\-*_~]+$/, "") // guiones o asteriscos sueltos al final
        .replace(/[*_~`]+/g, "") // negritas / cursivas
        .trim()
    )
    .filter(Boolean);
  return lineas
    .map((l) => (/[.!?:;…]$/.test(l) ? l : `${l}.`))
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\.{2,}/g, ".")
    .trim();
}

/** Corta en una palabra entera, sin pasar `max` letras. */
export function recortar(texto: string, max = 155): string {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max - 1);
  const ultimoEspacio = corte.lastIndexOf(" ");
  const base = (ultimoEspacio > max * 0.6 ? corte.slice(0, ultimoEspacio) : corte).replace(/[\s.,;:\-]+$/, "");
  return `${base}…`;
}

/** Descripción para Google y para la vista previa de WhatsApp/Instagram. */
export function descripcionParaBuscadores(nombre: string, descripcion: string | null): string {
  const limpia = descripcion ? textoPlano(descripcion) : "";
  return recortar(limpia || `${nombre}. Streetwear argentino en ${SITE_NAME}.`);
}

/**
 * Cómo se nombra una categoría para el buscador: "Remeras de mujer", "Buzos de
 * hombre", "Ropa de mujer". Las categorías raíz se llaman HOMBRE y MUJERES.
 */
export function nombreDeCategoria(cat: Category, todas: Category[]): string {
  const genero = (slug: string | undefined) =>
    slug === "mujeres" || slug === "mujer" ? "mujer" : slug === "hombre" || slug === "hombres" ? "hombre" : null;
  if (cat.parent_id == null) {
    const g = genero(cat.slug);
    return g ? `Ropa de ${g}` : capitalizar(cat.name);
  }
  const padre = todas.find((c) => c.id === cat.parent_id);
  const g = genero(padre?.slug);
  return g ? `${capitalizar(cat.name)} de ${g}` : capitalizar(cat.name);
}

function capitalizar(s: string): string {
  const t = s.trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** URL absoluta a partir de una ruta del sitio. */
export const absoluta = (ruta: string) => (ruta.startsWith("http") ? ruta : `${SITE_URL}${ruta}`);

/**
 * Categorías que tienen al menos una prenda activa. Una raíz cuenta lo suyo y lo
 * de sus hijas. Así no se muestra ni se le ofrece a Google una categoría vacía, y
 * el día que Agustina carga una prenda ahí, aparece sola.
 */
export function categoriasConPrendas(categorias: Category[], idsDeCategoriaActivos: (number | null)[]): Category[] {
  const conteo = new Map<number, number>();
  for (const id of idsDeCategoriaActivos) {
    if (id != null) conteo.set(id, (conteo.get(id) ?? 0) + 1);
  }
  const tiene = (c: Category): boolean =>
    (conteo.get(c.id) ?? 0) > 0 || categorias.some((h) => h.parent_id === c.id && (conteo.get(h.id) ?? 0) > 0);
  return categorias.filter(tiene);
}

// ─── Datos estructurados (JSON-LD) ────────────────────────────────────────────

/** La tienda: nombre, logo e Instagram. Va en el catálogo (la portada). */
export function jsonLdTienda() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      "@id": `${SITE_URL}/#tienda`,
      name: SITE_NAME,
      url: `${SITE_URL}/catalogo`,
      logo: absoluta(LOGO_PATH),
      image: absoluta(LOGO_PATH),
      description:
        "Streetwear argentino con diseños limitados. Retiro en las estaciones Haedo y Ramos Mejía, y envíos a CABA y zona oeste.",
      sameAs: [INSTAGRAM_URL],
      areaServed: [
        { "@type": "City", name: "Haedo" },
        { "@type": "City", name: "Ramos Mejía" },
        { "@type": "AdministrativeArea", name: "Ciudad Autónoma de Buenos Aires" },
      ],
      currenciesAccepted: "ARS",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#sitio`,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "es-AR",
      publisher: { "@id": `${SITE_URL}/#tienda` },
    },
  ];
}

type ProductoParaGoogle = {
  id: number;
  /** La dirección de la ficha: /producto/<slug>. */
  slug: string;
  name: string;
  description: string | null;
  images: string[] | null;
  /** Precio que paga cualquiera que compra por la web (con Mercado Pago). */
  precio: number;
  hayStock: boolean;
  categoria: string | null;
};

/**
 * La prenda: nombre, fotos, precio y stock. El precio es el de Mercado Pago, que
 * es el que vale para cualquier comprador de la web. El de transferencia es un
 * descuento por medio de pago y Google pide no informarlo como precio.
 */
export function jsonLdProducto(p: ProductoParaGoogle) {
  const url = `${SITE_URL}/producto/${p.slug}`;
  const fotos = (p.images ?? []).filter(Boolean).map(absoluta);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#producto`,
    name: p.name,
    description: p.description ? recortar(textoPlano(p.description), 5000) : undefined,
    image: fotos.length ? fotos : undefined,
    sku: `CR-${p.id}`,
    url,
    category: p.categoria ?? undefined,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "ARS",
      price: p.precio.toFixed(2),
      availability: p.hayStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "AR",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: DIAS_ARREPENTIMIENTO,
        returnFees: "https://schema.org/FreeReturn",
      },
    },
  };
}

/** El camino de migas: Catálogo › Categoría › Prenda. */
export function jsonLdMigas(items: { nombre: string; ruta: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.nombre,
      item: absoluta(it.ruta),
    })),
  };
}
