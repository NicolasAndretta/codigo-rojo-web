-- 015 — Talles en números y talle único (02/12/2026).
--
-- Hasta ahora solo había XS a XXL. Los jeans ("talle 42"), los bodies ("talles 2
-- y 3") y las prendas de talle único se cargaban como M o L: la ficha decía una
-- cosa y el botón otra, y una prenda única cargada en S, M y L figuraba con stock
-- 3 (se podía vender tres veces).
--
-- Solo se agregan valores al tipo: no se toca ninguna fila ni ninguna prenda. Lo
-- que ya está cargado sigue igual hasta que Agustina lo cambie en el panel.
--
-- Se corre ANTES de subir el código que los usa. Se puede correr dos veces: no
-- hace nada la segunda.

alter type public.product_size add value if not exists '34';
alter type public.product_size add value if not exists '36';
alter type public.product_size add value if not exists '38';
alter type public.product_size add value if not exists '40';
alter type public.product_size add value if not exists '42';
alter type public.product_size add value if not exists '44';
alter type public.product_size add value if not exists '46';
alter type public.product_size add value if not exists '48';
alter type public.product_size add value if not exists '50';
alter type public.product_size add value if not exists '1';
alter type public.product_size add value if not exists '2';
alter type public.product_size add value if not exists '3';
alter type public.product_size add value if not exists '4';
alter type public.product_size add value if not exists '5';
alter type public.product_size add value if not exists 'Único';

-- Para comprobar que quedó (tiene que listar los 21):
-- select unnest(enum_range(null::public.product_size));
