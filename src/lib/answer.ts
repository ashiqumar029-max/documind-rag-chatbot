import { splitSentences } from "./chunking";
import { tokenize } from "./embeddings";
import type { Source } from "./types";

/**
 * Grounded, extractive answering.
 *
 * In demo mode there is no LLM API key, so answers are composed from the
 * retrieved chunks themselves: the sentences most relevant to the question
 * are selected, deduplicated and quoted, each with a citation marker [n]
 * that maps to a source chunk. Nothing is ever invented — if the documents
 * do not contain an answer, the bot says so.
 *
 * With an LLM key, swap `composeAnswer` for a call that sends the same
 * retrieved chunks as context (see README "Production mode"). Retrieval,
 * ranking and citations stay identical.
 */

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "what", "which", "who", "whom", "whose", "when", "where", "why", "how",
  "does", "do", "did", "can", "could", "should", "would", "will", "shall",
  "may", "might", "must", "of", "in", "on", "at", "to", "for", "with",
  "by", "from", "and", "or", "but", "not", "no", "yes", "if", "then",
  "than", "so", "such", "as", "it", "its", "this", "that", "these", "those",
  "there", "here", "i", "you", "he", "she", "we", "they", "me", "him",
  "her", "us", "them", "my", "your", "his", "our", "their", "about",
  "please", "tell", "give", "show", "list", "explain", "describe",
]);

const GREETING_RE = /^(hi|hello|hey|hiya|salam|aoa|good\s+(morning|afternoon|evening))\b/i;
const CAPABILITY_RE = /(what can you do|how do you work|help|who are you|what are you)/i;

export interface ComposedAnswer {
  answer: string;
  sources: Source[];
}

/** Score a sentence by how many meaningful question words it contains.
 *  Returns null when the sentence shares no meaningful word with the
 *  question — such sentences must never be quoted as an answer. */
function sentenceScore(
  sentence: string,
  questionWords: Set<string>
): { score: number; matched: boolean } | null {
  const words = tokenize(sentence);
  let score = 0;
  const seen = new Set<string>();
  for (const w of words) {
    if (questionWords.has(w) && !seen.has(w)) {
      // Longer / rarer words count more than short generic ones.
      score += 1 + Math.min(w.length, 8) / 8;
      seen.add(w);
    }
  }
  if (seen.size === 0) return null;
  // Prefer informative sentences over fragments.
  if (words.length >= 8) score += 0.5;
  return { score, matched: true };
}

export function composeAnswer(
  question: string,
  results: { chunk: { text: string }; score: number }[],
  sources: Source[]
): ComposedAnswer {
  const q = question.trim();

  if (GREETING_RE.test(q) || CAPABILITY_RE.test(q)) {
    return {
      answer:
        "Hello! I'm DocuMind — upload a PDF or text document and ask me anything about it. " +
        "I'll answer using only what your documents say, and show you the exact passage each fact comes from. " +
        "Try the sample documents first, then ask e.g. \"What is the refund policy?\" or \"How many days of annual leave do employees get?\"",
      sources: [],
    };
  }

  if (results.length === 0) {
    return {
      answer:
        "I couldn't find anything about that in your documents. Upload a PDF or text file first — or load the sample documents — and then ask a question covered by them.",
      sources: [],
    };
  }

  const questionWords = new Set(
    tokenize(q).filter((w) => !STOPWORDS.has(w))
  );

  // Rank every sentence inside the retrieved chunks.
  const ranked: { sentence: string; score: number; sourceIndex: number }[] = [];
  results.forEach((r, sourceIndex) => {
    for (const sentence of splitSentences(r.chunk.text)) {
      const scored = sentenceScore(sentence, questionWords);
      if (!scored) continue;
      ranked.push({ sentence, score: scored.score + r.score, sourceIndex });
    }
  });
  ranked.sort((a, b) => b.score - a.score);

  // If no sentence shares a meaningful word with the question, the retrieval
  // matched only on noise — say so honestly instead of guessing.
  if (ranked.length === 0 || ranked[0].score < 1.5) {
    return {
      answer:
        "Your documents don't seem to cover that question — the closest passages I found don't actually answer it. " +
        "Try rephrasing, or ask about a topic that appears in the uploaded files.",
      sources: sources.slice(0, 3),
    };
  }

  // Pick the best sentences, deduplicated, at most one extra per source so
  // citations stay meaningful. Cap at 4 sentences for readability.
  const picked: { sentence: string; sourceIndex: number }[] = [];
  const usedSentences = new Set<string>();
  const perSourceCount = new Map<number, number>();
  for (const item of ranked) {
    if (picked.length >= 4) break;
    const key = item.sentence.toLowerCase();
    if (usedSentences.has(key)) continue;
    if ((perSourceCount.get(item.sourceIndex) ?? 0) >= 2) continue;
    usedSentences.add(key);
    perSourceCount.set(
      item.sourceIndex,
      (perSourceCount.get(item.sourceIndex) ?? 0) + 1
    );
    picked.push({ sentence: item.sentence, sourceIndex: item.sourceIndex });
  }

  // Order picked sentences by their source's retrieval rank for a coherent read.
  picked.sort((a, b) => a.sourceIndex - b.sourceIndex);

  // Renumber citations in the order the sources are first used.
  const citationOrder: number[] = [];
  for (const p of picked) {
    if (!citationOrder.includes(p.sourceIndex)) citationOrder.push(p.sourceIndex);
  }
  const citationOf = (sourceIndex: number) => citationOrder.indexOf(sourceIndex) + 1;

  const answer =
    picked
      .map((p) => `${p.sentence.trim()} [${citationOf(p.sourceIndex)}]`)
      .join(" ") +
    "\n\n— Answer grounded in your uploaded documents. Click a source below to read the full passage.";

  return {
    answer,
    sources: citationOrder.map((i) => sources[i]),
  };
}
