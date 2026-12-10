-- =============================================================================
-- PSD Color Recipe & Stock Manager - Supabase Schema & Storage Setup
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. stock_items テーブル（参考資料・自作イラストのメタデータ＆代表カラー）
create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('reference', 'artwork')),
  source_kind text not null default 'image' check (source_kind in ('image', 'psd')),
  title text not null,
  reference_url text,
  memo text not null default '',
  tags text[] not null default '{}',
  thumbnail_url text not null default '',
  thumbnail_path text,
  width integer not null default 0,
  height integer not null default 0,
  dominant_colors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 2. psd_layers テーブル（PSDレイヤー別の塗りレシピ情報・CASCADE削除）
create table if not exists public.psd_layers (
  id uuid primary key default gen_random_uuid(),
  stock_item_id uuid not null references public.stock_items(id) on delete cascade,
  layer_name text not null,
  blend_mode text not null default 'normal',
  opacity numeric(4, 3) not null default 1.000,
  visible boolean not null default true,
  is_empty boolean not null default false,
  dominant_colors jsonb not null default '[]'::jsonb,
  layer_order integer not null default 0
);

-- クエリ最適化用インデックス
create index if not exists idx_stock_items_created_at
  on public.stock_items (created_at desc);

create index if not exists idx_psd_layers_stock_item_order
  on public.psd_layers (stock_item_id, layer_order asc);

-- =============================================================================
-- 開発用RLSポリシー（認証導入前のため匿名アクセスで読み書き・削除を許可）
-- ※本番で認証導入後は auth.uid() ベースのポリシーへ差し替えること
-- =============================================================================
alter table public.stock_items enable row level security;
alter table public.psd_layers enable row level security;

drop policy if exists "Allow anonymous full access on stock_items" on public.stock_items;
create policy "Allow anonymous full access on stock_items"
  on public.stock_items
  for all
  using (true)
  with check (true);

drop policy if exists "Allow anonymous full access on psd_layers" on public.psd_layers;
create policy "Allow anonymous full access on psd_layers"
  on public.psd_layers
  for all
  using (true)
  with check (true);

-- =============================================================================
-- Supabase Storage バケット作成（thumbnails）および開発用公開ポリシー
-- =============================================================================
insert into storage.buckets (id, name, public)
values ('thumbnails', 'thumbnails', true)
on conflict (id) do update set public = true;

drop policy if exists "Allow public read on thumbnails" on storage.objects;
create policy "Allow public read on thumbnails"
  on storage.objects
  for select
  using (bucket_id = 'thumbnails');

drop policy if exists "Allow anonymous insert on thumbnails" on storage.objects;
create policy "Allow anonymous insert on thumbnails"
  on storage.objects
  for insert
  with check (bucket_id = 'thumbnails');

drop policy if exists "Allow anonymous delete on thumbnails" on storage.objects;
create policy "Allow anonymous delete on thumbnails"
  on storage.objects
  for delete
  using (bucket_id = 'thumbnails');
