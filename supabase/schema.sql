-- DocuMind — Supabase (Postgres + pgvector) schema
-- Production persistence for documents and chunk embeddings.
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- The demo in-memory store in src/lib/store.ts mirrors this schema on purpose,
-- so swapping the store for Supabase is a drop-in change.

-- 1. pgvector extension -------------------------------------------------------
create extension if not exists vector;

-- 2. Documents ----------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  filename text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  char_count integer not null default 0,
  chunk_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Chunks -------------------------------------------------------------------
-- embedding dimension: 384 for the offline demo hasher, 1536 for OpenAI
-- text-embedding-3-small. Change the vector size to match your model.
create table if not exists public.chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  title text not null,
  chunk_index integer not null,
  content text not null,
  embedding vector(384),
  created_at timestamptz not null default now()
);

create index if not exists chunks_document_id_idx
  on public.chunks (document_id, chunk_index);

-- IVFFlat index for fast approximate nearest-neighbour search.
-- (Create AFTER loading a reasonable amount of data for best results.)
create index if not exists chunks_embedding_idx
  on public.chunks using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- 4. Similarity search RPC ----------------------------------------------------
create or replace function public.match_chunks(
  query_embedding vector(384),
  match_count integer default 5
)
returns table (
  id uuid,
  document_id uuid,
  title text,
  chunk_index integer,
  content text,
  similarity float
)
language sql stable
as $$
  select
    c.id,
    c.document_id,
    c.title,
    c.chunk_index,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.chunks c
  where c.embedding is not null
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- 5. Row Level Security (demo: open; tighten for multi-user use) --------------
alter table public.documents enable row level security;
alter table public.chunks enable row level security;

create policy "Allow all for demo"
  on public.documents for all using (true) with check (true);
create policy "Allow all for demo"
  on public.chunks for all using (true) with check (true);
