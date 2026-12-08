import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuMind — RAG Chatbot for Your Documents",
  description:
    "Upload PDFs and text files, ask questions, and get grounded answers with source citations. Next.js + TypeScript + Tailwind.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
