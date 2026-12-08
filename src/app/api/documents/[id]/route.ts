import { NextResponse } from "next/server";
import { deleteDocument, getChunksForDocument, getDocument } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const doc = getDocument(params.id);
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  const chunks = getChunksForDocument(params.id).map((c) => ({
    id: c.id,
    index: c.index,
    text: c.text,
  }));
  return NextResponse.json({ document: doc, chunks });
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const ok = deleteDocument(params.id);
  if (!ok) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  return NextResponse.json({ deleted: params.id });
}
