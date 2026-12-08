# DocuMind — RAG Chatbot for Your Documents

Upload PDFs and text files, ask questions in plain English, and get answers **grounded in your documents** — every fact carries a clickable source citation. No API keys needed: the demo runs fully offline.

![Next.js](https://img.shields.io/badge/Next.js-14-black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue) ![Tailwind](https://img.shields.io/badge/Tailwind-3-38bdf8) ![License](https://img.shields.io/badge/license-MIT-green)

## Features

- **Document upload** — drag & drop PDF, `.txt` and `.md` files (up to 10 MB each). PDFs are parsed with `unpdf` (modern pdf.js, bundler-safe); text files are read as-is.
- **Smart chunking** — sentence-aware chunking (600 chars, 1-sentence overlap) so no sentence is ever cut in half.
- **Offline embeddings** — a deterministic hashed embedding (384-dim, bag-of-words + bigrams, FNV-1a) with cosine-similarity retrieval. Works with zero keys and zero cost.
- **Grounded answers** — extractive answering: the most relevant sentences from the retrieved chunks are quoted with `[1]`, `[2]` citation markers. If the documents don't cover a question, the bot says so instead of inventing an answer.
- **Streaming chat** — answers stream word-by-word over Server-Sent Events, like a live assistant.
- **Source citations** — click any citation or source chip to read the exact passage it came from. Click a document to browse all of its chunks.
- **Chat history** — multiple sessions, auto-titled from your first question, persisted in `localStorage`.
- **Sample documents** — one click loads two fact-dense sample docs (a cloud-storage user guide and a remote-work policy) so you can try it instantly.
- **Supabase-ready** — `supabase/schema.sql` gives you Postgres + pgvector tables and a `match_chunks` similarity-search RPC for the production path.

## Screenshots

> Screenshots coming soon — run it locally and try the sample documents.

| Chat with citations | Documents sidebar |
|---|---|
| _Ask a question, get a quoted answer with sources_ | _Upload, inspect chunks, delete_ |

## Quick start

```bash
git clone https://github.com/ashiqumar029-max/documind-rag-chatbot.git
cd documind-rag-chatbot
npm install
npm run dev
```

Open http://localhost:3000, click **Load sample documents**, then ask:

- "What is the refund policy?"
- "How many days of annual leave do employees get?"
- "What does the Pro plan cost?"
- "How much is the home-office allowance?"

## How it works

```
PDF / .txt / .md
      │  upload (POST /api/documents)
      ▼
 text extraction (unpdf / UTF-8)
      │  sentence-aware chunking (600 chars, overlap 1)
      ▼
 hashed embedding (384-dim, offline) ──► in-memory vector store
      │  cosine similarity search (top 5)
      ▼
 extractive answer composer ──► streamed SSE answer + citations
```

| Layer | Demo (default) | Production |
|---|---|---|
| Embeddings | Offline hashed vectors | OpenAI `text-embedding-3-small` |
| Vector store | In-memory (per server run) | Supabase pgvector (`match_chunks`) |
| Answering | Extractive sentence selection | LLM with retrieved chunks as context |
| Storage | None (demo session) | Supabase tables `documents` / `chunks` |

The retrieval, ranking and citation code is model-agnostic — only `embedText()` and `composeAnswer()` change between modes.

## API

| Endpoint | Method | Description |
|---|---|---|
| `/api/documents` | GET | List documents + index stats |
| `/api/documents` | POST | Upload a file (`multipart/form-data`, field `file`) |
| `/api/documents/[id]` | GET | Document detail + all its chunks |
| `/api/documents/[id]` | DELETE | Delete a document and its chunks |
| `/api/seed` | POST | Load the two sample documents (idempotent) |
| `/api/chat` | POST | `{ "message": "..." }` → SSE stream of `{token}` events, then `{done, sources}` |

## Production mode (Supabase + OpenAI)

1. Create a Supabase project, enable the `vector` extension, and run `supabase/schema.sql` in the SQL editor.
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `OPENAI_API_KEY`.
3. Swap the store: point `src/lib/store.ts` at the `documents`/`chunks` tables and `match_chunks`, use OpenAI embeddings in `src/lib/embeddings.ts`, and call the OpenAI chat API with the retrieved chunks as context in `src/lib/answer.ts`.

## Project structure

```
src/
  app/
    api/
      chat/route.ts          # SSE streaming chat endpoint
      documents/route.ts     # upload + list
      documents/[id]/route.ts# detail + delete
      seed/route.ts          # sample documents
    page.tsx                 # chat UI (sidebar, streaming, citations)
    layout.tsx               # metadata
  lib/
    answer.ts                # extractive grounded answering
    chunking.ts              # sentence-aware chunking
    embeddings.ts            # offline hashed embeddings + cosine similarity
    seed.ts                  # sample documents
    store.ts                 # in-memory document/chunk store + search
    types.ts                 # shared types
supabase/
  schema.sql                 # pgvector schema + match_chunks RPC
```

## Tech stack

- **Next.js 14** (App Router, Route Handlers) + **React 18**
- **TypeScript 5** (strict)
- **Tailwind CSS 3**
- **unpdf** for PDF text extraction
- **Supabase pgvector** (production schema included)

## License

MIT — see [LICENSE](LICENSE).
