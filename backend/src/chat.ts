import OpenAI from "openai";
import { pool } from "./db.js";

const openai = new OpenAI();

const MAX_CONTEXT_CHARS = 60_000;

function buildDirectoryTree(paths: string[]): string {
  return "Directory structure:\n" + paths.map((p) => `  ${p}`).join("\n");
}

function prioritize(files: { path: string; content: string }[]): { path: string; content: string }[] {
  const readme: typeof files = [];
  const src: typeof files = [];
  const rest: typeof files = [];

  for (const f of files) {
    const lower = f.path.toLowerCase();
    if (lower.startsWith("readme")) readme.push(f);
    else if (lower.startsWith("src/") || lower.startsWith("lib/") || lower.startsWith("app/")) src.push(f);
    else rest.push(f);
  }

  return [...readme, ...src, ...rest];
}

export async function chat(repoId: string, message: string) {
  const { rows: repoRows } = await pool.query("SELECT * FROM repos WHERE repo_id = $1", [repoId]);
  if (repoRows.length === 0) throw new Error("Repo not found");

  const { rows: fileRows } = await pool.query(
    "SELECT path, content FROM repo_files WHERE repo_id = $1",
    [repoId]
  );

  const allPaths = fileRows.map((r) => r.path);
  const tree = buildDirectoryTree(allPaths);
  const sorted = prioritize(fileRows);

  let context = tree + "\n\n";
  const sources: string[] = [];

  for (const file of sorted) {
    const block = `--- ${file.path} ---\n${file.content}\n\n`;
    if (context.length + block.length > MAX_CONTEXT_CHARS) break;
    context += block;
    sources.push(file.path);
  }

  const repo = repoRows[0];
  const systemPrompt = `You are a helpful code assistant. You are answering questions about the GitHub repository "${repo.owner}/${repo.name}".
Use the provided codebase context to answer the user's question. If you reference specific files, mention them by path.
Be concise and accurate.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: `Codebase context:\n${context}\n\nQuestion: ${message}` },
    ],
    max_tokens: 2048,
  });

  return {
    answer: response.choices[0]?.message?.content ?? "No response generated.",
    sources,
  };
}
