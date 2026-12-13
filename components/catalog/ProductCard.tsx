import Link from "next/link";
import Image from "next/image";
import type { ProductWithVariants } from "@/lib/types/database";
import type { PriceResult } from "@/lib/discounts/pricing";
import { inStockSizes as getInStockSizes, isLowStock, isSoldOut } from "@/lib/utils/stock";
import PriceTag, { DiscountBadge, type PrecioTransferenciaTag } from "./PriceTag";

type Props = {
  product: ProductWithVariants;
  price: PriceResult;
  transfer?: PrecioTransferenciaTag | null;
};

export default function ProductCard({ product, price, transfer }: Props) {
  const inStockSizes = getInStockSizes(product.variants);
  const soldOut = isSoldOut(product.variants);
  const hasStock = !soldOut;
  const lowStock = isLowStock(product.variants);
  const segunda = product.images.filter(Boolean)[1];

  return (
    <Link
      href={`/producto/${product.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-neutral-800/80 bg-neutral-900/40 transition-all duration-300 hover:border-red-700/60 hover:shadow-[0_0_40px_-12px_rgba(220,38,38,0.45)]"
    >
      {/* Imagen */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-900">
        {product.images[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-cover transition-all duration-700 ease-out ${
              soldOut
                ? "opacity-40 grayscale"
                : "group-hover:scale-110"
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-900 to-neutral-950">
            <span className="font-display text-6xl tracking-widest text-neutral-800">
              CR
            </span>
          </div>
        )}
        {/* Con más de una foto, en la compu la segunda aparece al pasar el mouse.
            En el celular no existe el "pasar el mouse": va oculta (display:none)
            y, como es lazy, ni se descarga. */}
        {product.images[0] && segunda && !soldOut && (
          <Image
            src={segunda}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="hidden object-cover opacity-0 transition-opacity duration-500 ease-out [@media(hover:hover)]:block [@media(hover:hover)]:group-hover:opacity-100"
          />
        )}

        {/* Overlay gradiente al hover (solo si hay stock) */}
        {hasStock && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/0 to-black/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        )}

        {/* CTA que aparece al hover (solo si hay stock) */}
        {hasStock && (
          <div className="absolute inset-x-0 bottom-0 translate-y-3 p-4 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <span className="inline-block rounded-md bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white">
              Ver producto
            </span>
          </div>
        )}

        {/* Carteles de arriba: descuento y "Últimas unidades", en una sola fila
            que baja de renglón si no entra. Antes iban anclados uno a cada
            costado, y en celular, con la tarjeta angosta, se pisaban. */}
        {hasStock && (price.hasDiscount || lowStock) && (
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-1.5">
            {price.hasDiscount && <DiscountBadge percentOff={price.percentOff} />}
            {lowStock && (
              <span className="rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-200 backdrop-blur-sm">
                Últimas unidades
              </span>
            )}
          </div>
        )}

        {/* Agotado */}
        {soldOut && (
          <>
            {/* Capa que apaga la tarjeta */}
            <div className="absolute inset-0 bg-neutral-950/55" />
            {/* Banner diagonal AGOTADO */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <span className="absolute left-[-34%] top-7 w-[170%] rotate-[-45deg] border-y border-red-500/40 bg-red-600/95 py-1.5 text-center text-xs font-black tracking-[0.4em] text-white shadow-lg">
                AGOTADO
              </span>
            </div>
          </>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-100 leading-tight">
          {product.name}
        </h3>

        {/* Talles disponibles / sin stock */}
        {hasStock ? (
          <div className="flex flex-wrap gap-1">
            {inStockSizes.map((size) => (
              <span
                key={size}
                className="rounded border border-neutral-700/80 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400"
              >
                {size}
              </span>
            ))}
          </div>
        ) : (
          <span className="inline-flex w-fit items-center rounded border border-red-900/60 bg-red-950/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
            Sin stock
          </span>
        )}

        <div className="mt-auto pt-1">
          <PriceTag price={price} transfer={transfer} />
        </div>
      </div>
    </Link>
  );
}
