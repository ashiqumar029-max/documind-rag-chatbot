import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import { addDocument, listDocuments, stats } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function titleFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function GET() {
  return NextResponse.json({
    documents: listDocuments(),
    stats: stats(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No file uploaded. Send a multipart 'file' field." },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File is too large. Maximum size is 10 MB." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    const name = file.name.toLowerCase();

    if (name.endsWith(".pdf")) {
      const { text: pages } = await extractText(new Uint8Array(buffer));
      text = Array.isArray(pages) ? pages.join("\n") : pages;
    } else if (
      name.endsWith(".txt") ||
      name.endsWith(".md") ||
      name.endsWith(".markdown")
    ) {
      text = buffer.toString("utf-8");
    } else {
      return NextResponse.json(
        { error: "Unsupported file type. Upload a PDF, .txt or .md file." },
        { status: 415 }
      );
    }

    if (!text.trim()) {
      return NextResponse.json(
        { error: "No readable text found in this file." },
        { status: 422 }
      );
    }

    const doc = addDocument(
      titleFromFilename(file.name),
      file.name,
      file.type || "application/octet-stream",
      file.size,
      text
    );
    return NextResponse.json({ document: doc, stats: stats() }, { status: 201 });
  } catch (err) {
    console.error("Upload failed:", err);
    return NextResponse.json(
      { error: "Failed to process the file. Make sure it is a valid PDF or text file." },
      { status: 500 }
    );
  }
}
