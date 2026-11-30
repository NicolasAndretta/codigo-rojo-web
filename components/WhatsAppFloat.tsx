"use client";

import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { formatWhatsAppUrl } from "@/lib/utils/format";

export default function WhatsAppFloat() {
  const pathname = usePathname();
  const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  if (!number) return null;

  // En el checkout, en celu y tablet, el botón flotante tapaba los precios de las
  // formas de pago (a la derecha de cada opción). Ahí se oculta: en computadora
  // queda, porque hay lugar de sobra.
  const enCheckout = pathname?.startsWith("/checkout") ?? false;

  const url = formatWhatsAppUrl(number, "Hola! Tengo una consulta sobre Código Rojo.");

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      className={`fixed bottom-5 right-5 z-50 h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white shadow-lg shadow-green-900/40 transition-transform hover:scale-110 active:scale-95 ${
        enCheckout ? "hidden lg:flex" : "flex"
      }`}
    >
      <MessageCircle size={26} />
    </a>
  );
}
