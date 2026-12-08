/**
 * Offline demo embeddings.
 *
 * DocuMind ships with a dependency-free, deterministic embedding so the app
 * works out of the box with no API keys and no paid services. Text is hashed
 * into a fixed-size vector (bag-of-words + bigrams, FNV-1a hashing, L2
 * normalised) and ranked with cosine similarity.
 *
 * For production, swap `embedText` for a real embedding model (e.g. OpenAI
 * text-embedding-3-small) and store vectors in Supabase pgvector — see
 * `supabase/schema.sql`. The rest of the RAG pipeline (chunking, retrieval,
 * answering) is model-agnostic and does not change.
 */

export const EMBEDDING_DIM = 384;

/** FNV-1a 32-bit hash — small, fast, deterministic. */
function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/** Hash a token stream into a normalised vector. Bigrams get half weight. */
export function embedText(text: string): number[] {
  const vec = new Float32Array(EMBEDDING_DIM);
  const tokens = tokenize(text);

  for (const token of tokens) {
    vec[fnv1a(token) % EMBEDDING_DIM] += 1;
  }
  for (let i = 0; i < tokens.length - 1; i++) {
    vec[fnv1a(tokens[i] + " " + tokens[i + 1]) % EMBEDDING_DIM] += 0.5;
  }

  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const out: number[] = new Array(EMBEDDING_DIM);
  for (let i = 0; i < EMBEDDING_DIM; i++) out[i] = vec[i] / norm;
  return out;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot; // vectors are L2-normalised, so dot product == cosine similarity
}
