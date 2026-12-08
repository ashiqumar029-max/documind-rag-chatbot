export interface DocChunk {
  id: string;
  docId: string;
  docTitle: string;
  index: number;
  text: string;
  embedding: number[];
}

export interface DocumentRecord {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  size: number;
  charCount: number;
  chunkCount: number;
  uploadedAt: string;
}

export interface Source {
  chunkId: string;
  docId: string;
  docTitle: string;
  chunkIndex: number;
  text: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
}
