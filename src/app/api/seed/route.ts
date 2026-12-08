import { NextResponse } from "next/server";
import { SAMPLE_DOCS } from "@/lib/seed";
import { addDocument, listDocuments, stats } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/seed — load the two built-in sample documents (idempotent). */
export async function POST() {
  const existing = new Set(listDocuments().map((d) => d.title));
  const added = [];
  for (const sample of SAMPLE_DOCS) {
    if (existing.has(sample.title)) continue;
    const doc = addDocument(
      sample.title,
      sample.filename,
      "text/plain",
      Buffer.byteLength(sample.text, "utf-8"),
      sample.text
    );
    added.push(doc);
  }
  return NextResponse.json({
    added,
    documents: listDocuments(),
    stats: stats(),
  });
}
