"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Las fotos de la ficha. Desde el 02/12/2026 una prenda puede tener hasta 10, así
 * que en el celular se pasan deslizando con el dedo (scroll-snap, sin librerías),
 * y en la compu con flechas. Las miniaturas de abajo llevan a cada una.
 */
export default function GaleriaPrenda({
  fotos,
  nombre,
  agotado,
}: {
  fotos: string[];
  nombre: string;
  agotado: boolean;
}) {
  const pista = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState(0);
  const varias = fotos.length > 1;

  function irA(i: number) {
    const el = pista.current;
    if (!el) return;
    const destino = Math.max(0, Math.min(fotos.length - 1, i));
    el.scrollTo({ left: destino * el.clientWidth, behavior: "smooth" });
    setActiva(destino);
  }

  function alDeslizar() {
    const el = pista.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== activa) setActiva(i);
  }

  return (
    <div className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-neutral-900">
        {fotos.length > 0 ? (
          <div
            ref={pista}
            onScroll={alDeslizar}
            aria-label={`Fotos de ${nombre}`}
            className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {fotos.map((src, i) => (
              <div key={src} className="relative h-full w-full shrink-0 snap-center snap-always">
                <Image
                  src={src}
                  alt={varias ? `${nombre}, foto ${i + 1} de ${fotos.length}` : nombre}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className={`object-cover ${agotado ? "opacity-50 grayscale" : ""}`}
                  priority={i === 0}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="font-display text-7xl tracking-widest text-neutral-700">CR</span>
          </div>
        )}

        {agotado && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute left-[-30%] top-10 w-[160%] rotate-[-45deg] bg-red-600/95 py-2 text-center text-sm font-black tracking-[0.45em] text-white shadow-lg">
              AGOTADO
            </span>
          </div>
        )}

        {varias && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-neutral-100 backdrop-blur-sm"
            >
              {activa + 1} / {fotos.length}
            </span>
            <button
              type="button"
              onClick={() => irA(activa - 1)}
              disabled={activa === 0}
              aria-label="Foto anterior"
              className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950/70 text-neutral-100 backdrop-blur-sm transition-opacity hover:bg-neutral-900 disabled:opacity-0 md:flex"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              onClick={() => irA(activa + 1)}
              disabled={activa === fotos.length - 1}
              aria-label="Foto siguiente"
              className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950/70 text-neutral-100 backdrop-blur-sm transition-opacity hover:bg-neutral-900 disabled:opacity-0 md:flex"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>

      {varias && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {fotos.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => irA(i)}
              aria-label={`Ver la foto ${i + 1} de ${fotos.length}`}
              aria-current={i === activa ? "true" : undefined}
              className={`relative h-20 w-16 shrink-0 overflow-hidden rounded border transition-all ${
                i === activa ? "border-red-600" : "border-neutral-700 hover:border-neutral-500"
              }`}
            >
              <Image src={src} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
