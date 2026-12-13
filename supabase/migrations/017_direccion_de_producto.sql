-- 017 — Cada prenda con su dirección con nombre (13/12/2026).
--
-- Antes: /producto/47. Ahora: /producto/baby-tee-bear-metalic. Un número no le
-- dice nada a Google ni a quien ve el link; el nombre sí.
--
-- La dirección se guarda en la base (columna `slug`) y no se recalcula con el
-- nombre: si Agustina le cambia el nombre a una prenda, la dirección queda
-- igual y ningún link compartido ni lo que Google ya tiene se rompe. Las
-- direcciones viejas con número siguen andando: la tienda las manda a la nueva
-- con una redirección permanente (proxy.ts).
--
-- Una prenda nueva recibe su dirección sola al crearse (el trigger de abajo).
-- Si dos se llamaran igual, la segunda lleva "-2" al final.
--
-- Se puede correr dos veces: no hace nada la segunda.

-- "Baby Tee Ñandú 08" → "baby-tee-nandu-08". Nunca vacía ni solo números (un
-- número se confundiría con una dirección vieja).
create or replace function public.slug_de_texto(t text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when s = '' then 'prenda'
    when s ~ '^[0-9]+$' then 'prenda-' || s
    else s
  end
  from (
    select trim(both '-' from regexp_replace(
      translate(lower(coalesce(t, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
      '[^a-z0-9]+', '-', 'g'
    )) as s
  ) x
$$;

alter table public.products add column if not exists slug text;

-- Las que ya existen: la más vieja se queda con la dirección limpia. Sin tocar
-- updated_at (lo usa el sitemap para decirle a Google qué cambió).
alter table public.products disable trigger set_updated_at_products;
update public.products p
set slug = s.slug
from (
  select id, case when n = 1 then base else base || '-' || n end as slug
  from (
    select id, base, row_number() over (partition by base order by id) as n
    from (select id, public.slug_de_texto(name) as base from public.products) a
  ) b
) s
where p.id = s.id and p.slug is null;
alter table public.products enable trigger set_updated_at_products;

alter table public.products alter column slug set not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_slug_unico') then
    alter table public.products add constraint products_slug_unico unique (slug);
  end if;
end $$;

-- Una prenda nueva (o una a la que se le borra la dirección) recibe la suya.
-- security definer: para no repetir una dirección tiene que ver todas las
-- prendas, también las ocultas.
create or replace function public.productos_slug()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  base text;
  candidato text;
  n int := 1;
begin
  if new.slug is not null and new.slug <> '' then
    new.slug := public.slug_de_texto(new.slug);
    return new;
  end if;
  base := public.slug_de_texto(new.name);
  candidato := base;
  while exists (select 1 from public.products where slug = candidato and id is distinct from new.id) loop
    n := n + 1;
    candidato := base || '-' || n;
  end loop;
  new.slug := candidato;
  return new;
end $$;

drop trigger if exists productos_slug on public.products;
create trigger productos_slug
  before insert or update of slug on public.products
  for each row execute function public.productos_slug();

-- Para comprobar que quedó (tiene que dar 0 y después la lista con direcciones):
-- select count(*) from public.products where slug is null;
-- select id, name, slug from public.products order by id;
