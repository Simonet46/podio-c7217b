-- Conector de Granito (MCP en Cloudflare, carpeta mcp/).
--
-- Se entra con el código por email de Cloudflare Access, que usa los emails
-- personales; el admin web usa los @granito.com.ar. `access_email` une los dos:
-- el conector solo atiende a quien tenga una fila acá (segundo candado, además
-- de la política "Admins granito team" de Access).
--
-- admin_team() pasa a aceptar service_role (como dashboard_traffic) para que
-- el conector pueda listar el equipo.

alter table public.admins add column if not exists access_email text;

create unique index if not exists admins_access_email_key
  on public.admins (lower(access_email)) where access_email is not null;

-- Los access_email se cargan a mano en la base (SQL editor de Supabase), nunca
-- en este archivo: el repo es público y son emails personales.
--   update public.admins set access_email = '<email de Access>' where email = '<email de admin>';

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
  where public.is_admin() or auth.role() = 'service_role'
  order by a.display_name nulls last, a.email;
$$;

revoke all on function public.admin_team() from public, anon;
grant execute on function public.admin_team() to authenticated, service_role;
