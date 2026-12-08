/**
 * Sentence-aware chunking: split a document into overlapping chunks of at
 * most `maxChars` characters, breaking only on sentence boundaries so no
 * chunk ever cuts a sentence in half. A small overlap keeps context across
 * chunk boundaries for retrieval.
 */

export const DEFAULT_CHUNK_SIZE = 600;
export const DEFAULT_CHUNK_OVERLAP_SENTENCES = 1;

const SENTENCE_RE = /[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g;

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const matches = clean.match(SENTENCE_RE);
  if (!matches) return [clean];
  return matches.map((s) => s.trim()).filter(Boolean);
}

export function chunkText(
  text: string,
  maxChars = DEFAULT_CHUNK_SIZE,
  overlapSentences = DEFAULT_CHUNK_OVERLAP_SENTENCES
): string[] {
  const sentences = splitSentences(text);
  const chunks: string[] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (const sentence of sentences) {
    // A single very long sentence becomes its own chunk (hard-split at maxChars).
    if (sentence.length > maxChars) {
      if (current.length > 0) {
        chunks.push(current.join(" "));
        current = [];
        currentLen = 0;
      }
      for (let i = 0; i < sentence.length; i += maxChars) {
        chunks.push(sentence.slice(i, i + maxChars));
      }
      continue;
    }
    if (currentLen + sentence.length + 1 > maxChars && current.length > 0) {
      chunks.push(current.join(" "));
      const overlap = current.slice(-overlapSentences);
      current = [...overlap];
      currentLen = overlap.join(" ").length;
    }
    current.push(sentence);
    currentLen += sentence.length + 1;
  }
  if (current.length > 0) chunks.push(current.join(" "));
  return chunks.filter((c) => c.trim().length > 0);
}
