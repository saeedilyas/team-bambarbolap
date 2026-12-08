create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users can read their own roles" on public.user_roles
for select to authenticated using (user_id = auth.uid());

-- The first account ever created becomes the owner (admin).
create or replace function public.assign_first_user_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(848271);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin')
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.assign_first_user_admin() from public, anon, authenticated;
create trigger on_auth_user_created_assign_admin
after insert on auth.users
for each row execute function public.assign_first_user_admin();

create table public.team_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 2 and 80),
  email text not null check (char_length(email) between 5 and 160),
  discord text not null check (char_length(discord) between 2 and 60),
  age integer not null check (age between 13 and 99),
  country text not null check (char_length(country) between 2 and 60),
  main_game text not null check (char_length(main_game) between 2 and 60),
  rank text not null default '' check (char_length(rank) <= 60),
  hours_per_week integer not null check (hours_per_week between 1 and 120),
  message text not null check (char_length(message) between 10 and 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected'))
);
grant insert on public.team_applications to anon, authenticated;
grant select, update, delete on public.team_applications to authenticated;
grant all on public.team_applications to service_role;
alter table public.team_applications enable row level security;

create policy "Anyone can send an application" on public.team_applications
for insert to anon, authenticated with check (status = 'pending');
create policy "Owner can view applications" on public.team_applications
for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Owner can update applications" on public.team_applications
for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Owner can delete applications" on public.team_applications
for delete to authenticated using (public.has_role(auth.uid(), 'admin'));