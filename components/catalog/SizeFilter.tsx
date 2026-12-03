"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * El filtro de talle del catálogo. Muestra solo los talles que hay en stock
 * (los calcula el servidor): con números y talle único, una lista fija ofrecía
 * talles que no existían y mandaba a "Sin resultados".
 */
export default function SizeFilter({ talles }: { talles: string[] }) {
  const searchParams = useSearchParams();
  const activeSize = searchParams.get("size");
  const activeCategory = searchParams.get("category");
  const busqueda = searchParams.get("q");

  function buildUrl(size: string) {
    const params = new URLSearchParams();
    if (activeCategory) params.set("category", activeCategory);
    if (busqueda) params.set("q", busqueda);
    // Toggle: si ya está activo ese talle, lo quita
    if (size !== activeSize) params.set("size", size);
    const qs = params.toString();
    return `/catalogo${qs ? `?${qs}` : ""}`;
  }

  // Si se entró con un talle que ya no está (link viejo), igual se muestra para
  // poder sacarlo.
  const lista = activeSize && !talles.includes(activeSize) ? [...talles, activeSize] : talles;
  if (lista.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold tracking-widest uppercase text-neutral-500 mr-1">
        Talle
      </span>
      {lista.map((size) => {
        const isActive = size === activeSize;
        return (
          <Link
            key={size}
            href={buildUrl(size)}
            aria-current={isActive ? "true" : undefined}
            className={`h-9 min-w-9 px-2 flex items-center justify-center rounded border text-xs font-bold tracking-wider transition-all ${
              isActive
                ? "border-red-600 bg-red-600 text-white"
                : "border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200"
            }`}
          >
            {size}
          </Link>
        );
      })}
      {activeSize && (
        <Link
          href={buildUrl("")}
          className="ml-1 text-xs text-neutral-500 hover:text-red-500 underline underline-offset-2 transition-colors"
        >
          Limpiar
        </Link>
      )}
    </div>
  );
}
