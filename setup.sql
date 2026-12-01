-- 1. Таблиця ролей
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin'))
);

alter table public.user_roles enable row level security;
revoke all on table public.user_roles from anon, authenticated;

-- 2. Подивитись UUID створених користувачів
select id, email from auth.users order by created_at;

-- 3. Призначити ролі (підставити свої UUID з кроку 2)
-- insert into public.user_roles (user_id, role)
-- values
--   ('UUID_ЗВИЧАЙНОГО_КОРИСТУВАЧА', 'user'),
--   ('UUID_АДМІНІСТРАТОРА', 'admin');

-- Перевірка ролей
-- select u.email, r.role
-- from public.user_roles as r
-- join auth.users as u on u.id = r.user_id
-- order by u.email;

-- 4. Функція перевірки адміна для RLS
create schema if not exists private;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- 5. Оновлення привілеїв та політик RLS для public.books
drop policy if exists "Public can add books" on public.books;
drop policy if exists "Public can read books" on public.books;
drop policy if exists "Books can be read" on public.books;
drop policy if exists "Admins can insert books" on public.books;
drop policy if exists "Admins can update books" on public.books;
drop policy if exists "Admins can delete books" on public.books;

revoke all on table public.books from anon, authenticated;
grant select on table public.books to anon, authenticated;
grant insert (title, author) on table public.books to authenticated;
grant update (title, author) on table public.books to authenticated;
grant delete on table public.books to authenticated;

create policy "Books can be read"
on public.books for select
to anon, authenticated
using (true);

create policy "Admins can insert books"
on public.books for insert
to authenticated
with check ((select private.is_admin()));

create policy "Admins can update books"
on public.books for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "Admins can delete books"
on public.books for delete
to authenticated
using ((select private.is_admin()));

-- 6. Функція перевірки ролі для інтерфейсу
create or replace function public.check_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_admin();
$$;

revoke all on function public.check_admin() from public, anon, authenticated;
grant execute on function public.check_admin() to authenticated;
