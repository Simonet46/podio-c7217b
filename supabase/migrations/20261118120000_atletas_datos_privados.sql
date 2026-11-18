-- Cierra dos agujeros que se podían usar con la clave pública de la web (anon),
-- que viaja en el JavaScript del sitio y la puede ver cualquiera.
--
-- 1. La tabla `athletes` se leía entera. La política `athletes_public_read`
--    filtraba por fila (verified = true), pero el SELECT de anon/authenticated
--    cubre todas las columnas: salían el DNI, el email, el PayPal y el user_id
--    de cada atleta publicado. Ahora el sitio lee de la vista `public_athletes`,
--    que trae solo lo que se muestra en el perfil. La tabla queda para el admin
--    (`athletes_admin_all`) y para cada atleta, que ve solo su propia fila
--    (`athletes_self_read`, la que usan Mi perfil y las políticas de novedades).
--
-- 2. Las vistas simples (`public_teams`, `application_mp_status`) son
--    actualizables y Supabase les da a anon y authenticated todos los permisos
--    por defecto. La vista corre con los permisos de su dueño, así que el RLS de
--    la tabla no frena nada: con la clave pública se podía editar o borrar una
--    campaña. Ninguna vista se escribe desde el código: quedan solo de lectura.
--    OJO al crear una vista nueva: correr el mismo revoke.
--
-- Idempotente. El sitio estático tiene que leer de `public_athletes` antes del
-- próximo build (src/lib/data/athletes.ts); si no, el build sale sin atletas.

create or replace view public.public_athletes as
  select
    id, slug, full_name, first_name, sport, discipline, city, province, bio,
    goal_amount, show_goal, raised_amount,
    photo_url, photo_secondary_url, photo_credit,
    stats, fund_items, next_competition, socials, supporter_message,
    team, role, scope, gender, card_tag, hero_badge,
    mp_connected, verified, created_at
  from public.athletes
  where verified = true;

drop policy if exists athletes_public_read on public.athletes;

do $$
declare v record;
begin
  for v in select viewname from pg_views where schemaname = 'public' loop
    execute format(
      'revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated',
      v.viewname);
    execute format('grant select on public.%I to anon, authenticated', v.viewname);
  end loop;
end $$;
