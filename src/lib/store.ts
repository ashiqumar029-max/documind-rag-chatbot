import { chunkText } from "./chunking";
import { cosineSimilarity, embedText } from "./embeddings";
import type { DocChunk, DocumentRecord, Source } from "./types";

/**
 * In-memory document store (demo mode).
 *
 * Documents and their chunk embeddings live in module-level memory, so they
 * survive across requests while the server is running and disappear on
 * restart — exactly like a fresh demo session. For persistence, replace this
 * store with Supabase pgvector using `supabase/schema.sql` (tables
 * `documents` / `chunks` + the `match_chunks` RPC). The public API of this
 * module mirrors that schema on purpose.
 */

const documents = new Map<string, DocumentRecord>();
const chunks: DocChunk[] = [];

function uid(): string {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
  );
}

export function addDocument(
  title: string,
  filename: string,
  mimeType: string,
  size: number,
  text: string
): DocumentRecord {
  const clean = text.replace(/\u0000/g, "").trim();
  const docId = uid();
  const chunkTexts = chunkText(clean);
  const record: DocumentRecord = {
    id: docId,
    title,
    filename,
    mimeType,
    size,
    charCount: clean.length,
    chunkCount: chunkTexts.length,
    uploadedAt: new Date().toISOString(),
  };
  documents.set(docId, record);
  chunkTexts.forEach((chunk, index) => {
    chunks.push({
      id: `${docId}:${index}`,
      docId,
      docTitle: title,
      index,
      text: chunk,
      embedding: embedText(chunk),
    });
  });
  return record;
}

export function listDocuments(): DocumentRecord[] {
  return Array.from(documents.values()).sort((a, b) =>
    b.uploadedAt.localeCompare(a.uploadedAt)
  );
}

export function getDocument(id: string): DocumentRecord | undefined {
  return documents.get(id);
}

export function deleteDocument(id: string): boolean {
  if (!documents.has(id)) return false;
  documents.delete(id);
  for (let i = chunks.length - 1; i >= 0; i--) {
    if (chunks[i].docId === id) chunks.splice(i, 1);
  }
  return true;
}

export function getChunksForDocument(docId: string): DocChunk[] {
  return chunks.filter((c) => c.docId === docId);
}

export function search(
  query: string,
  topK = 5
): { chunk: DocChunk; score: number }[] {
  if (chunks.length === 0) return [];
  const queryEmbedding = embedText(query);
  return chunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryEmbedding, chunk.embedding),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function toSource(result: { chunk: DocChunk; score: number }): Source {
  return {
    chunkId: result.chunk.id,
    docId: result.chunk.docId,
    docTitle: result.chunk.docTitle,
    chunkIndex: result.chunk.index,
    text: result.chunk.text,
    score: Number(result.score.toFixed(3)),
  };
}

export function stats() {
  return {
    documents: documents.size,
    chunks: chunks.length,
    totalChars: Array.from(documents.values()).reduce((s, d) => s + d.charCount, 0),
  };
}
