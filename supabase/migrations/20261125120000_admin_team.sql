-- Lista real del equipo para la pantalla Ajustes del admin.
--
-- Antes la lista estaba escrita a mano en BackofficeApp.tsx y el primer lugar
-- lo pisaba el email logueado (por eso "desaparecía" Pablo). Ahora sale de
-- public.admins + auth.users.
--
-- public.admins no tiene policies (cerrada a propósito): se lee solo con
-- `admin_team()`, que devuelve vacío si quien llama no es admin.

alter table public.admins add column if not exists display_name text;

-- Los nombres de cada admin se cargaron a mano en la base, no acá: el repo es
-- público y no publicamos quiénes son los admins ni sus emails.

create or replace function public.admin_team()
returns table (
  email           text,
  display_name    text,
  created_at      timestamptz,
  last_sign_in_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(a.email, u.email::text), a.display_name, a.created_at, u.last_sign_in_at
  from public.admins a
  left join auth.users u on u.id = a.user_id
  where public.is_admin()
  order by a.display_name nulls last, a.email;
$$;

revoke all on function public.admin_team() from public, anon;
grant execute on function public.admin_team() to authenticated;
