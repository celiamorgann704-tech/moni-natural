-- =====================================================================
-- Moni Natural — database schema, security (RLS) and image storage
-- Run this ONCE in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- It is safe to run again (it will not delete any data).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Administrators
--    Only users listed here can change products. Rows are added by you
--    in the SQL Editor (see 03_make_admin.sql) — never from the website.
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admins: a user can see only their own row" on public.admins;
create policy "admins: a user can see only their own row"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

-- No insert/update/delete policies on purpose: nobody can add admins through the API.
revoke all on table public.admins from anon, authenticated;
grant select on table public.admins to authenticated;

-- Helper used by every security policy below.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Shared "updated_at" helper
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Collections (sub-categories) of Skin / Hair / Body care
-- ---------------------------------------------------------------------
create table if not exists public.subcategories (
  id          text primary key,
  category    text not null check (category in ('skin', 'hair', 'body')),
  name        text not null check (btrim(name) <> ''),
  description text not null default '',
  image_url   text not null default '',
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists subcategories_set_updated_at on public.subcategories;
create trigger subcategories_set_updated_at
  before update on public.subcategories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. Products
--    category = 'skin' | 'hair' | 'body' | 'baby' | NULL (NULL = shown only in Best Sellers)
--    subcategory_ids = the collections the product appears in (one product
--    can be in several collections without being duplicated)
--    sizes = [{"label": "250 مل", "price": 110}, ...]  (empty = single price)
--    discount_percent = the red "-50%" badge; the crossed-out old price is
--    calculated from it (50 → old price = price × 2, exactly like before)
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  legacy_key       text unique,
  name             text not null,
  description      text not null default '',
  image_url        text not null default '',
  image_contain    boolean not null default false,
  category         text check (category in ('skin', 'hair', 'body', 'baby')),
  subcategory_ids  text[] not null default '{}',
  price            numeric check (price is null or price >= 0),
  sizes            jsonb not null default '[]'::jsonb,
  discount_percent integer not null default 50 check (discount_percent between 0 and 90),
  is_best_seller   boolean not null default false,
  is_active        boolean not null default true,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category);
create index if not exists products_sort_idx on public.products (sort_order);

-- Data checks done by the database itself, so bad data can never be saved.
create or replace function public.validate_product()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  s   jsonb;
  sid text;
begin
  if btrim(coalesce(new.name, '')) = '' then
    raise exception 'Product name is required';
  end if;

  if new.sizes is null then
    new.sizes := '[]'::jsonb;
  end if;
  if jsonb_typeof(new.sizes) <> 'array' then
    raise exception 'Sizes must be a list';
  end if;
  for s in select value from jsonb_array_elements(new.sizes) loop
    if coalesce(jsonb_typeof(s -> 'label'), '') <> 'string' or btrim(s ->> 'label') = '' then
      raise exception 'Every size needs a name (for example: 250 مل)';
    end if;
    if coalesce(jsonb_typeof(s -> 'price'), '') <> 'number' or (s ->> 'price')::numeric < 0 then
      raise exception 'Every size needs a valid price';
    end if;
  end loop;

  if new.price is null and jsonb_array_length(new.sizes) = 0 then
    raise exception 'Add a price or at least one size';
  end if;

  if new.category is null or new.category = 'baby' then
    new.subcategory_ids := '{}';
  else
    foreach sid in array coalesce(new.subcategory_ids, '{}') loop
      if not exists (
        select 1 from public.subcategories c where c.id = sid and c.category = new.category
      ) then
        raise exception 'Collection "%" does not belong to the selected category', sid;
      end if;
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists products_validate on public.products;
create trigger products_validate
  before insert or update on public.products
  for each row execute function public.validate_product();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. Row Level Security
--    Visitors: can only READ active products / collections.
--    Admins:   can read everything and create / edit / delete.
-- ---------------------------------------------------------------------
alter table public.products      enable row level security;
alter table public.subcategories enable row level security;

drop policy if exists "products: public reads active, admins read all" on public.products;
create policy "products: public reads active, admins read all"
  on public.products for select to anon, authenticated
  using (is_active or (select public.is_admin()));

drop policy if exists "products: admins insert" on public.products;
create policy "products: admins insert"
  on public.products for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "products: admins update" on public.products;
create policy "products: admins update"
  on public.products for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "products: admins delete" on public.products;
create policy "products: admins delete"
  on public.products for delete to authenticated
  using ((select public.is_admin()));

drop policy if exists "subcategories: public reads active, admins read all" on public.subcategories;
create policy "subcategories: public reads active, admins read all"
  on public.subcategories for select to anon, authenticated
  using (is_active or (select public.is_admin()));

drop policy if exists "subcategories: admins insert" on public.subcategories;
create policy "subcategories: admins insert"
  on public.subcategories for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "subcategories: admins update" on public.subcategories;
create policy "subcategories: admins update"
  on public.subcategories for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "subcategories: admins delete" on public.subcategories;
create policy "subcategories: admins delete"
  on public.subcategories for delete to authenticated
  using ((select public.is_admin()));

-- Explicit API access (new Supabase projects no longer grant this automatically).
-- RLS above still decides which rows each role can actually touch.
revoke all on table public.products, public.subcategories from anon, authenticated;
grant select on table public.products, public.subcategories to anon, authenticated;
grant insert, update, delete on table public.products, public.subcategories to authenticated;

-- ---------------------------------------------------------------------
-- 6. Image storage: bucket "product-images"
--    Public can view images (needed by the shop). Only admins can
--    upload, replace or delete. Max 5 MB, images only.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product-images: admins read" on storage.objects;
create policy "product-images: admins read"
  on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "product-images: admins upload" on storage.objects;
create policy "product-images: admins upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "product-images: admins update" on storage.objects;
create policy "product-images: admins update"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "product-images: admins delete" on storage.objects;
create policy "product-images: admins delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
