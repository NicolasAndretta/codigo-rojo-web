-- 016 — Nadie se puede dar permisos de administrador (03/12/2026).
--
-- La 001 dejaba que cada usuario con sesión editara su propia fila de
-- `profiles` entera, incluida la columna `role`. Con el registro de cuentas
-- abierto en Supabase, cualquiera podía crearse una cuenta, ponerse
-- role = 'admin' y entrar al panel. Se encontró con una prueba de seguridad el
-- 03/12: no lo usó nadie (los dos admins son la cuenta de la tienda y la de
-- pruebas de Nico).
--
-- La tienda nunca escribe en `profiles`: solo la lee para saber si alguien es
-- admin. La fila la crea el trigger handle_new_user (security definer), que no
-- depende de estos permisos. Así que se saca toda escritura desde afuera, y un
-- admin nuevo se da de alta desde el SQL Editor, como siempre:
--   update public.profiles set role = 'admin' where email = '<mail>';
--
-- Se puede correr dos veces: no hace nada la segunda.

revoke insert, update, delete on public.profiles from anon, authenticated;
drop policy if exists "profiles_self_update" on public.profiles;

-- Para comprobar que quedó (tiene que dar false en las dos):
-- select has_table_privilege('authenticated', 'public.profiles', 'update'),
--        has_table_privilege('anon', 'public.profiles', 'insert');
