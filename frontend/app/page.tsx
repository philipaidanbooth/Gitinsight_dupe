"use client";

import { useState, FormEvent } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface Message {
  role: "user" | "assistant";
  text: string;
}

export default function Home() {
  const [repoUrl, setRepoUrl] = useState("");
  const [repoId, setRepoId] = useState<string | null>(null);
  const [repoInfo, setRepoInfo] = useState("");
  const [ingesting, setIngesting] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  async function handleIngest(e: FormEvent) {
    e.preventDefault();
    if (!repoUrl.trim()) return;
    setIngesting(true);
    setRepoId(null);
    setRepoInfo("");
    setMessages([]);
    try {
      const res = await fetch(`${API}/api/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: repoUrl.trim() }),
      });
      if (!res.ok) throw new Error(`Ingest failed: ${res.status}`);
      const data = await res.json();
      setRepoId(data.repoId);
      setRepoInfo(`${data.owner}/${data.name} — ${data.fileCount} files ingested`);
    } catch (err) {
      setRepoInfo(`Error: ${(err as Error).message}`);
    } finally {
      setIngesting(false);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!input.trim() || !repoId) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setSending(true);
    try {
      const res = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoId, message: userMsg }),
      });
      if (!res.ok) throw new Error(`Chat failed: ${res.status}`);
      const data = await res.json();
      setMessages((prev) => [...prev, { role: "assistant", text: data.answer }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: `Error: ${(err as Error).message}` },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">GitInsight</h1>

      {/* Ingest form */}
      <form onSubmit={handleIngest} className="flex gap-2">
        <input
          type="text"
          placeholder="https://github.com/owner/repo"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          className="flex-1 px-3 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500"
        />
        <button
          type="submit"
          disabled={ingesting}
          className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-500 disabled:opacity-50"
        >
          {ingesting ? "Ingesting…" : "Ingest"}
        </button>
      </form>

      {repoInfo && (
        <p className="text-sm text-gray-400">{repoInfo}</p>
      )}

      {/* Chat area */}
      {repoId && (
        <div className="space-y-4">
          <div className="border border-gray-700 rounded p-4 min-h-[200px] max-h-[400px] overflow-y-auto space-y-3">
            {messages.length === 0 && (
              <p className="text-gray-500 text-sm">Ask a question about the repo…</p>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={msg.role === "user" ? "text-blue-300" : "text-gray-200"}>
                <span className="font-semibold">{msg.role === "user" ? "You" : "AI"}:</span>{" "}
                {msg.text}
              </div>
            ))}
            {sending && <p className="text-gray-500 text-sm">Thinking…</p>}
          </div>

          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              placeholder="Ask about the codebase…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-500 disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
