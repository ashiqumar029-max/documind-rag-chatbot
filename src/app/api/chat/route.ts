import { NextRequest } from "next/server";
import { composeAnswer } from "@/lib/answer";
import { search, stats, toSource } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat — ask a question, get a streamed grounded answer.
 *
 * The response is a Server-Sent Events stream:
 *   data: {"token": "word "}        — answer tokens, streamed word by word
 *   data: {"done": true, "sources": [...]} — end of stream, with citations
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const question = typeof body?.message === "string" ? body.message.trim() : "";

    if (!question) {
      return new Response(JSON.stringify({ error: "Message is required." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (question.length > 1000) {
      return new Response(
        JSON.stringify({ error: "Message is too long (max 1000 characters)." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (stats().documents === 0) {
      const answer =
        "No documents yet. Upload a PDF or text file — or click “Load sample documents” — and then ask me anything about them.";
      return streamAnswer(answer, []);
    }

    const results = search(question, 5);
    const sources = results.map((r) => toSource(r));
    const { answer, sources: usedSources } = composeAnswer(question, results, sources);
    return streamAnswer(answer, usedSources);
  } catch (err) {
    console.error("Chat failed:", err);
    return new Response(JSON.stringify({ error: "Failed to answer. Try again." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

function streamAnswer(answer: string, sources: unknown): Response {
  const encoder = new TextEncoder();
  const words = answer.split(/(\s+)/).filter((w) => w.length > 0);

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      try {
        for (const word of words) {
          send({ token: word });
          // Small pacing delay so the UI streams like a live answer.
          await new Promise((r) => setTimeout(r, 14));
        }
        send({ done: true, sources });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
