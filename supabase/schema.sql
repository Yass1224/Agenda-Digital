create table if not exists public.tasks (
  user_id uuid not null references auth.users (id) on delete cascade,
  id bigint not null check (id > 0),
  title text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  completed boolean not null default false,
  scheduled_date date,
  start_time text,
  end_time text,
  primary key (user_id, id)
);

alter table public.tasks enable row level security;

drop policy if exists "Users can manage their own tasks" on public.tasks;
create policy "Users can manage their own tasks"
  on public.tasks
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.tasks to authenticated;

create table if not exists public.availability_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb not null
);

alter table public.availability_profiles enable row level security;

drop policy if exists "Users can manage their own availability profile"
  on public.availability_profiles;
create policy "Users can manage their own availability profile"
  on public.availability_profiles
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.availability_profiles to authenticated;
