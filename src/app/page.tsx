"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ChatMessage,
  ChatSession,
  DocChunk,
  DocumentRecord,
  Source,
} from "@/lib/types";

const STORAGE_KEY = "documind:sessions";

const SAMPLE_QUESTIONS = [
  "What is the refund policy?",
  "How many days of annual leave do employees get?",
  "What does the Pro plan cost?",
  "How much is the home-office allowance?",
];

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function newSession(): ChatSession {
  return {
    id: uid(),
    title: "New chat",
    messages: [],
    createdAt: new Date().toISOString(),
  };
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Render "[1]" markers as clickable citation buttons. */
function CitedText({
  text,
  sources,
  onCite,
}: {
  text: string;
  sources?: Source[];
  onCite: (s: Source) => void;
}) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (m && sources) {
          const idx = Number(m[1]) - 1;
          const src = sources[idx];
          if (!src) return <span key={i}>{part}</span>;
          return (
            <button
              key={i}
              onClick={() => onCite(src)}
              title={`${src.docTitle} — chunk ${src.chunkIndex + 1}`}
              className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-emerald-500/20 px-1 align-middle text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/40"
            >
              {m[1]}
            </button>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export default function Home() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [docStats, setDocStats] = useState({ documents: 0, chunks: 0, totalChars: 0 });
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [viewingDoc, setViewingDoc] = useState<{
    doc: DocumentRecord;
    chunks: DocChunk[];
  } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const active = sessions.find((s) => s.id === activeId) ?? null;

  const refreshDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/documents");
      const data = await res.json();
      setDocuments(data.documents ?? []);
      setDocStats(
        data.stats ?? { documents: 0, chunks: 0, totalChars: 0 }
      );
    } catch {
      /* server not reachable yet — sidebar stays empty */
    }
  }, []);

  useEffect(() => {
    refreshDocuments();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatSession[];
        if (parsed.length > 0) {
          setSessions(parsed);
          setActiveId(parsed[0].id);
          return;
        }
      }
    } catch {
      /* corrupted history — start fresh */
    }
    const first = newSession();
    setSessions([first]);
    setActiveId(first.id);
  }, [refreshDocuments]);

  useEffect(() => {
    if (sessions.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
      } catch {
        /* storage full — history just won't persist */
      }
    }
  }, [sessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, sending]);

  const updateSession = useCallback(
    (id: string, fn: (s: ChatSession) => ChatSession) => {
      setSessions((prev) => prev.map((s) => (s.id === id ? fn(s) : s)));
    },
    []
  );

  const startNewChat = () => {
    const s = newSession();
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setUploading(true);
    setUploadError(null);
    for (const file of list) {
      const form = new FormData();
      form.append("file", file);
      try {
        const res = await fetch("/api/documents", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) {
          setUploadError(data.error ?? "Upload failed.");
        }
      } catch {
        setUploadError("Upload failed — is the server running?");
      }
    }
    setUploading(false);
    await refreshDocuments();
  };

  const loadSamples = async () => {
    setSeeding(true);
    try {
      await fetch("/api/seed", { method: "POST" });
      await refreshDocuments();
    } finally {
      setSeeding(false);
    }
  };

  const deleteDoc = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    await refreshDocuments();
  };

  const viewDoc = async (doc: DocumentRecord) => {
    const res = await fetch(`/api/documents/${doc.id}`);
    const data = await res.json();
    if (res.ok) setViewingDoc({ doc: data.document, chunks: data.chunks });
  };

  const sendMessage = async (text: string) => {
    const question = text.trim();
    if (!question || sending || !active) return;
    setSending(true);
    setInput("");

    const userMsg: ChatMessage = {
      id: uid(),
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };
    const assistantId = uid();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    updateSession(active.id, (s) => {
      const messages = [...s.messages, userMsg, assistantMsg];
      const title =
        s.messages.length === 0
          ? question.slice(0, 48) + (question.length > 48 ? "…" : "")
          : s.title;
      return { ...s, title, messages };
    });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Chat request failed.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let done = false;
      while (!done) {
        const { value, done: streamDone } = await reader.read();
        done = streamDone;
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";
          for (const event of events) {
            const line = event.trim();
            if (!line.startsWith("data:")) continue;
            const payload = JSON.parse(line.slice(5).trim());
            if (payload.token) {
              const token = payload.token as string;
              updateSession(active.id, (s) => ({
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + token }
                    : m
                ),
              }));
            }
            if (payload.done) {
              updateSession(active.id, (s) => ({
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantId
                    ? { ...m, sources: payload.sources ?? [] }
                    : m
                ),
              }));
            }
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      updateSession(active.id, (s) => ({
        ...s,
        messages: s.messages.map((m) =>
          m.id === assistantId
            ? { ...m, content: `Sorry — ${message}` }
            : m
        ),
      }));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Sidebar */}
      {sidebarOpen && (
        <aside className="flex w-80 shrink-0 flex-col border-r border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-xl font-black text-slate-950">
              D
            </div>
            <div>
              <p className="text-lg font-bold leading-tight">DocuMind</p>
              <p className="text-xs text-slate-400">RAG chatbot for your docs</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3">
            <button
              onClick={startNewChat}
              className="w-full rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              + New chat
            </button>

            {/* Documents */}
            <div className="mt-5">
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Documents ({documents.length})
              </p>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  uploadFiles(e.dataTransfer.files);
                }}
                onClick={() => fileRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed px-3 py-4 text-center text-sm transition ${
                  dragOver
                    ? "border-emerald-400 bg-emerald-500/10 text-emerald-200"
                    : "border-slate-700 text-slate-400 hover:border-slate-500"
                }`}
              >
                {uploading ? "Uploading…" : "Drop a PDF / .txt / .md here or click to upload"}
              </div>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,.markdown"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) uploadFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              {uploadError && (
                <p className="mt-2 rounded-lg bg-red-500/10 px-2 py-1.5 text-xs text-red-300">
                  {uploadError}
                </p>
              )}
              <button
                onClick={loadSamples}
                disabled={seeding}
                className="mt-2 w-full rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                {seeding ? "Loading…" : "Load sample documents"}
              </button>

              <ul className="mt-3 space-y-2">
                {documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="group rounded-lg border border-slate-800 bg-slate-900 px-3 py-2"
                  >
                    <button
                      onClick={() => viewDoc(doc)}
                      className="block w-full text-left"
                    >
                      <p className="truncate text-sm font-medium text-slate-100">
                        {doc.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {doc.chunkCount} chunks · {doc.charCount.toLocaleString()} chars ·{" "}
                        {formatBytes(doc.size)}
                      </p>
                    </button>
                    <button
                      onClick={() => deleteDoc(doc.id)}
                      className="mt-1 text-xs text-red-400 opacity-0 transition group-hover:opacity-100 hover:underline"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
              {documents.length === 0 && (
                <p className="mt-3 px-1 text-xs leading-relaxed text-slate-500">
                  No documents yet. Upload your own, or load the samples to try it
                  instantly.
                </p>
              )}
              {documents.length > 0 && (
                <p className="mt-3 px-1 text-xs text-slate-500">
                  {docStats.chunks} chunks indexed ·{" "}
                  {docStats.totalChars.toLocaleString()} characters
                </p>
              )}
            </div>

            {/* History */}
            <div className="mt-6">
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Chat history
              </p>
              <ul className="space-y-1">
                {sessions.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setActiveId(s.id)}
                      className={`w-full truncate rounded-lg px-3 py-2 text-left text-sm transition ${
                        s.id === activeId
                          ? "bg-slate-800 text-white"
                          : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                      }`}
                    >
                      {s.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="border-t border-slate-800 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
            Demo mode: offline hashed embeddings, extractive answers. No data leaves
            your machine. See README for the Supabase pgvector production setup.
          </p>
        </aside>
      )}

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-sm text-slate-300 hover:bg-slate-800"
            aria-label="Toggle sidebar"
          >
            ☰
          </button>
          <h1 className="truncate text-base font-semibold">
            {active?.title ?? "DocuMind"}
          </h1>
          <span className="ml-auto hidden items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {docStats.documents} doc{docStats.documents === 1 ? "" : "s"} indexed
          </span>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-6">
            {(!active || active.messages.length === 0) && (
              <div className="pt-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-3xl font-black text-slate-950">
                  D
                </div>
                <h2 className="mt-4 text-2xl font-bold">
                  Ask questions about your documents
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
                  Upload a PDF or text file — DocuMind chunks it, indexes it, and
                  answers only from what your documents actually say, with a
                  citation for every fact.
                </p>
                {documents.length > 0 && (
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {SAMPLE_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        onClick={() => sendMessage(q)}
                        disabled={sending}
                        className="rounded-full border border-slate-700 px-3 py-1.5 text-sm text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-200 disabled:opacity-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
                {documents.length === 0 && (
                  <button
                    onClick={loadSamples}
                    disabled={seeding}
                    className="mt-6 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {seeding ? "Loading…" : "Load sample documents to try it"}
                  </button>
                )}
              </div>
            )}

            {active?.messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                    m.role === "user"
                      ? "bg-emerald-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-100"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <CitedText
                      text={m.content}
                      sources={m.sources}
                      onCite={setSelectedSource}
                    />
                  ) : (
                    m.content
                  )}
                  {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                    <div className="mt-3 border-t border-slate-800 pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Sources
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.sources.map((s, i) => (
                          <button
                            key={s.chunkId}
                            onClick={() => setSelectedSource(s)}
                            className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300 ring-1 ring-slate-700 transition hover:ring-emerald-500/50"
                          >
                            [{i + 1}] {s.docTitle} · chunk {s.chunkIndex + 1} ·{" "}
                            {Math.round(s.score * 100)}% match
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && active?.messages.at(-1)?.content === "" && (
              <p className="text-sm text-slate-400">Thinking…</p>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="border-t border-slate-800 px-4 py-4 sm:px-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="mx-auto flex max-w-3xl gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                documents.length === 0
                  ? "Upload a document first…"
                  : "Ask a question about your documents…"
              }
              maxLength={1000}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-[15px] outline-none placeholder:text-slate-500 focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="shrink-0 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              Send
            </button>
          </form>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-500">
            Answers are grounded in your uploaded documents only — DocuMind never
            invents facts.
          </p>
        </div>
      </main>

      {/* Source viewer modal */}
      {selectedSource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelectedSource(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{selectedSource.docTitle}</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Chunk {selectedSource.chunkIndex + 1} ·{" "}
                  {Math.round(selectedSource.score * 100)}% match
                </p>
              </div>
              <button
                onClick={() => setSelectedSource(null)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-sm hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
              {selectedSource.text}
            </p>
          </div>
        </div>
      )}

      {/* Document chunks modal */}
      {viewingDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setViewingDoc(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{viewingDoc.doc.title}</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {viewingDoc.doc.filename} · {viewingDoc.chunks.length} chunks ·{" "}
                  {viewingDoc.doc.charCount.toLocaleString()} characters
                </p>
              </div>
              <button
                onClick={() => setViewingDoc(null)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-sm hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="mt-4 space-y-3 overflow-y-auto pr-1">
              {viewingDoc.chunks.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Chunk {c.index + 1}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-200">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
