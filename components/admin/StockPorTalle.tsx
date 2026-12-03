"use client";

import { useState } from "react";
import SavingForm, { SubmitButton } from "@/components/ui/SavingForm";
import { FAMILIAS, familiaDe, familiaEnUso, type FamiliaId } from "@/lib/tienda/talles";
import type { ProductSize } from "@/lib/types/database";

type Variante = { size: ProductSize; stock: number };

/**
 * El stock por talle de una prenda. Primero se elige QUÉ talles usa (letras,
 * números, del 1 al 5 o talle único) y después cuántas hay de cada uno.
 *
 * Una prenda usa una sola familia: al guardar, el stock de las otras queda en 0.
 * Si al cambiar de familia había stock en la anterior, se avisa antes de guardar.
 */
export default function StockPorTalle({
  action,
  variantes,
}: {
  /** setProductStock ya bindeada con el id de la prenda. */
  action: (formData: FormData) => Promise<unknown>;
  variantes: Variante[];
}) {
  const enUso = familiaEnUso(variantes);
  const [elegida, setElegida] = useState<FamiliaId>(enUso);
  const familia = FAMILIAS.find((f) => f.id === elegida) ?? FAMILIAS[0];
  const stockDe = (size: string) => variantes.find((v) => v.size === size)?.stock ?? 0;

  // Lo que se va a poner en 0 si guarda con otra familia.
  const seApaga = variantes.filter((v) => v.stock > 0 && familiaDe(v.size) !== elegida);
  const totalQueSeApaga = seApaga.reduce((n, v) => n + v.stock, 0);

  return (
    <SavingForm action={action} successMessage="Stock actualizado">
      <input type="hidden" name="familia" value={elegida} />

      <fieldset>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          ¿Qué talles usa esta prenda?
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FAMILIAS.map((f) => {
            const activa = f.id === elegida;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={activa}
                onClick={() => setElegida(f.id)}
                className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                  activa
                    ? "border-red-600 bg-red-950/40 text-neutral-50"
                    : "border-neutral-700 text-neutral-300 hover:border-neutral-500"
                }`}
              >
                <span className="block text-sm font-bold">{f.nombre}</span>
                <span className="block text-[11px] leading-snug text-neutral-500">{f.ayuda}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
        ¿Cuántas hay de cada talle?
      </p>
      <div
        className={`grid gap-3 ${
          familia.talles.length === 1 ? "max-w-[8rem] grid-cols-1" : "grid-cols-3 sm:grid-cols-6"
        }`}
      >
        {familia.talles.map((size) => (
          <div key={`${size}-${stockDe(size)}`}>
            <label
              htmlFor={`stock-${size}`}
              className="mb-1 block text-center text-xs font-bold text-neutral-400"
            >
              {size}
            </label>
            <input
              id={`stock-${size}`}
              name={`stock_${size}`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              defaultValue={stockDe(size)}
              className="w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-2 text-center text-sm text-neutral-100 focus:border-red-600 focus:outline-none"
            />
          </div>
        ))}
      </div>

      {elegida === "unico" && (
        <p className="mt-3 text-xs text-neutral-500">
          Poné cuántas prendas tenés en total. Si abarca varios talles, aclaralo en la descripción
          (por ejemplo: &quot;abarca de S a L&quot;).
        </p>
      )}

      {totalQueSeApaga > 0 && (
        <p
          aria-live="polite"
          className="mt-4 rounded-lg border border-amber-800/70 bg-amber-950/30 px-3 py-2 text-xs leading-relaxed text-amber-200"
        >
          Al guardar, el stock de los talles {seApaga.map((v) => v.size).join(", ")} (
          {totalQueSeApaga === 1 ? "1 prenda" : `${totalQueSeApaga} prendas`}) queda en 0: la prenda pasa
          a usar {familia.nombre.toLowerCase()}.
        </p>
      )}

      <SubmitButton className="mt-4 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-red-700">
        Guardar stock
      </SubmitButton>
    </SavingForm>
  );
}
