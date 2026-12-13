import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { SITE_URL } from "@/lib/site";

// La tienda vive en un solo dominio: el de NEXT_PUBLIC_SITE_URL. Quien entra
// por "www." se manda ahí. No es solo prolijidad: la sesión y la conexión con
// Mercado Pago guardan cookies por dominio, y la vuelta de MP llega siempre al
// de SITE_URL. Empezar en www y volver sin www rompía "Conectar Mercado Pago".
function redireccionAlDominio(request: NextRequest): NextResponse | null {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (!host.startsWith("www.")) return null;
  let destino: URL;
  try {
    destino = new URL(SITE_URL);
  } catch {
    return null;
  }
  if (destino.hostname.toLowerCase() !== host.slice(4)) return null;
  const { pathname, search } = request.nextUrl;
  // 308: permanente y conserva el método (un POST sigue siendo POST).
  return NextResponse.redirect(`${destino.origin}${pathname}${search}`, 308);
}

// Las direcciones viejas de las prendas (/producto/47) van a la nueva, con
// nombre (/producto/baby-tee-bear-metalic), con un 301: Google le pasa a la
// nueva lo que tenía la vieja, y los links ya compartidos siguen andando
// (migración 017). Si la base no contesta, sigue de largo: la página de la
// prenda tiene su propia red y redirige igual.
async function redireccionDeProducto(request: NextRequest): Promise<NextResponse | null> {
  const numero = request.nextUrl.pathname.match(/^\/producto\/(\d+)\/?$/)?.[1];
  if (!numero) return null;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  try {
    const r = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/products?id=eq.${numero}&is_active=eq.true&select=slug`,
      {
        headers: { apikey: clave, Authorization: `Bearer ${clave}` },
        signal: AbortSignal.timeout(3000),
        cache: "no-store",
      }
    );
    if (!r.ok) return null;
    const slug = ((await r.json()) as { slug?: string }[])[0]?.slug;
    if (!slug) return null;
    return NextResponse.redirect(new URL(`/producto/${slug}${request.nextUrl.search}`, SITE_URL), 301);
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const alDominio = redireccionAlDominio(request);
  if (alDominio) return alDominio;

  const aLaPrenda = await redireccionDeProducto(request);
  if (aLaPrenda) return aLaPrenda;

  if (request.nextUrl.pathname.startsWith("/admin")) {
    return await updateSession(request);
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos los archivos estáticos que arma Next.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
