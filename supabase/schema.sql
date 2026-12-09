-- Brixo Computers — Supabase PostgreSQL Schema
-- Run this SQL in your Supabase Dashboard -> SQL Editor

create table if not exists public.products (
  id text primary key,
  name text not null,
  brand text not null default 'Brixo Computers',
  category text not null,
  sub_category text not null default 'General',
  regular_price integer not null default 0,
  cash_price integer not null,
  badge text not null default '',
  badge_type text not null default 'sale',
  in_stock boolean not null default true,
  stock_count integer not null default 5,
  condition text not null default 'Brand New',
  warranty text not null default '2 Years Official Warranty',
  rating double precision not null default 5.0,
  review_count integer not null default 1,
  specs jsonb not null default '{}'::jsonb,
  images jsonb not null default '[]'::jsonb,
  colors jsonb not null default '["Black"]'::jsonb,
  options jsonb,
  short_desc text not null default '',
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_deal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for common storefront & admin queries
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_in_stock on public.products (in_stock);
create index if not exists idx_products_created_at on public.products (created_at desc);

-- Auto-update updated_at on row modifications
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

-- Enable Row Level Security (Express backend uses SUPABASE_SERVICE_ROLE_KEY)
alter table public.products enable row level security;

-- Grant explicit PostgreSQL table privileges for Supabase Data API roles
grant usage on schema public to anon, authenticated, service_role;
grant select on table public.products to anon, authenticated;
grant all on table public.products to service_role;

-- Allow public read-only access (optional, useful if frontend queries directly later)
drop policy if exists "Allow public read access on products" on public.products;
create policy "Allow public read access on products"
on public.products
for select
to anon, authenticated
using (true);
