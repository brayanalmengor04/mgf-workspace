-- Lista de acceso: solo correos activos en public.users (Google OAuth + sesiones).
-- Los hooks se activan con: just supabase-google-auth (config push en el proyecto remoto).

grant usage on schema public to supabase_auth_admin;

grant select (id, email, role, is_active)
  on table public.users
  to supabase_auth_admin;

drop policy if exists auth_admin_read_crm_users on public.users;
create policy auth_admin_read_crm_users
  on public.users
  for select
  to supabase_auth_admin
  using (true);

-- Rechaza signups que no sean Google con correo en public.users activo.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  provider text;
  email text;
begin
  provider := coalesce(event->'user'->'app_metadata'->>'provider', '');
  email := coalesce(event->'user'->>'email', '');

  if provider = 'google'
     and exists (
       select 1
       from public.users u
       where lower(u.email) = lower(email)
         and u.is_active
     ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error',
    jsonb_build_object(
      'http_code', 403,
      'message', 'Este correo no tiene acceso a QUOTIX. Pide a un administrador que te agregue en Usuarios.'
    )
  );
end;
$$;

-- Al crear fila en auth.users (primer login Google): role + legacy_user_id.
create or replace function public.sync_crm_user_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  crm record;
begin
  select u.id, u.role
    into crm
  from public.users u
  where lower(u.email) = lower(new.email)
    and u.is_active;

  if found then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object(
        'role', crm.role,
        'legacy_user_id', crm.id
      );
  end if;

  return new;
end;
$$;

drop trigger if exists sync_crm_user_metadata on auth.users;
create trigger sync_crm_user_metadata
  before insert on auth.users
  for each row
  execute function public.sync_crm_user_metadata();

-- En cada token (login + refresh): solo usuarios activos en public.users.
create or replace function public.hook_custom_access_token(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.users u
    where lower(u.email) = lower(event->'claims'->>'email')
      and u.is_active
  ) then
    return event;
  end if;

  return jsonb_build_object(
    'error',
    jsonb_build_object(
      'http_code', 403,
      'message', 'Este correo no tiene acceso a QUOTIX.'
    )
  );
end;
$$;

grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.hook_custom_access_token(jsonb) to supabase_auth_admin;

revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;
revoke execute on function public.hook_custom_access_token(jsonb) from authenticated, anon, public;
revoke execute on function public.sync_crm_user_metadata() from authenticated, anon, public;