"use client";

import { Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/**
 * La lupa del catálogo. Busca mientras se escribe (con una pausa corta para no
 * recargar en cada letra) y deja la búsqueda en la dirección (`?q=`), así se puede
 * compartir y los filtros de categoría y talle la respetan.
 * La lupa de la cabecera lleva a `/catalogo#buscar` y enfoca este campo.
 */
export default function BuscarPrendas() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const enLaUrl = searchParams.get("q") ?? "";
  const [texto, setTexto] = useState(enLaUrl);
  const [vistoEnLaUrl, setVistoEnLaUrl] = useState(enLaUrl);
  const [enviado, setEnviado] = useState(enLaUrl);
  const [, startTransition] = useTransition();
  const campo = useRef<HTMLInputElement>(null);

  // Si la búsqueda de la dirección cambia por otra cosa (atrás del navegador,
  // un link), el campo la sigue. Si el cambio lo hizo este mismo campo, no lo pisa.
  if (enLaUrl !== vistoEnLaUrl) {
    setVistoEnLaUrl(enLaUrl);
    if (enLaUrl !== enviado) setTexto(enLaUrl);
  }

  useEffect(() => {
    const buscado = texto.trim();
    if (buscado === enLaUrl) return;
    const espera = setTimeout(() => {
      setEnviado(buscado);
      const params = new URLSearchParams(searchParams.toString());
      if (buscado) params.set("q", buscado.slice(0, 60));
      else params.delete("q");
      const qs = params.toString();
      startTransition(() => router.replace(`/catalogo${qs ? `?${qs}` : ""}`, { scroll: false }));
    }, 350);
    return () => clearTimeout(espera);
  }, [texto, enLaUrl, router, searchParams]);

  // La lupa de la cabecera: /catalogo#buscar → foco en el campo.
  useEffect(() => {
    const enfocar = () => {
      if (window.location.hash === "#buscar") campo.current?.focus();
    };
    enfocar();
    window.addEventListener("hashchange", enfocar);
    return () => window.removeEventListener("hashchange", enfocar);
  }, []);

  return (
    <form
      id="buscar"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        campo.current?.blur(); // en el celu, "Buscar" cierra el teclado
      }}
      className="relative w-full scroll-mt-24 sm:w-72"
    >
      <label htmlFor="buscar-prenda" className="sr-only">
        Buscar prenda
      </label>
      <Search
        aria-hidden
        size={16}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500"
      />
      <input
        ref={campo}
        id="buscar-prenda"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={60}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar prenda…"
        className="h-11 w-full rounded-full border border-neutral-700 bg-neutral-900/60 pl-11 pr-11 text-base text-neutral-100 outline-none transition-colors placeholder:text-neutral-500 focus:border-red-600 sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
      />
      {texto && (
        <button
          type="button"
          onClick={() => {
            setTexto("");
            campo.current?.focus();
          }}
          aria-label="Borrar la búsqueda"
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:text-neutral-100"
        >
          <X size={16} />
        </button>
      )}
    </form>
  );
}
