import { createHash } from "crypto";
import { promises as fs } from "fs";
import { tmpdir } from "os";
import path from "path";
import simpleGit from "simple-git";
import { pool } from "./db.js";

const MAX_FILE_SIZE = 200 * 1024; // 200KB
const MAX_TOTAL_SIZE = 20 * 1024 * 1024; // 20MB

const SKIP_DIRS = new Set([".git", "node_modules", ".next", "dist", "build", "__pycache__", ".venv", "vendor"]);
const SKIP_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp",
  ".woff", ".woff2", ".ttf", ".eot",
  ".zip", ".tar", ".gz", ".bz2", ".7z",
  ".exe", ".dll", ".so", ".dylib",
  ".pdf", ".doc", ".docx",
  ".mp3", ".mp4", ".mov", ".avi",
  ".db", ".sqlite", ".sqlite3",
  ".pyc", ".class", ".o",
]);
const SKIP_FILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb"]);

function parseGitHubUrl(repoUrl: string): { owner: string; name: string } {
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/.]+)/);
  if (!match) throw new Error("Invalid GitHub URL");
  return { owner: match[1], name: match[2] };
}

async function walkFiles(dir: string, base: string): Promise<{ path: string; content: string }[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: { path: string; content: string }[] = [];
  let totalSize = 0;

  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(base, fullPath);

    if (entry.isDirectory()) {
      const subFiles = await walkFiles(fullPath, base);
      for (const f of subFiles) {
        totalSize += Buffer.byteLength(f.content);
        if (totalSize > MAX_TOTAL_SIZE) return files;
        files.push(f);
      }
    } else if (entry.isFile()) {
      if (SKIP_FILES.has(entry.name)) continue;
      if (SKIP_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;

      const stat = await fs.stat(fullPath);
      if (stat.size > MAX_FILE_SIZE) continue;

      try {
        const content = await fs.readFile(fullPath, "utf-8");
        // Skip files that look binary (contain null bytes)
        if (content.includes("\0")) continue;
        totalSize += Buffer.byteLength(content);
        if (totalSize > MAX_TOTAL_SIZE) return files;
        files.push({ path: relPath, content });
      } catch {
        // Skip unreadable files
      }
    }
  }
  return files;
}

export async function ingest(repoUrl: string) {
  const { owner, name } = parseGitHubUrl(repoUrl);
  const cloneDir = path.join(tmpdir(), `gitinsight-${Date.now()}`);

  try {
    const git = simpleGit();
    await git.clone(repoUrl, cloneDir, ["--depth", "1"]);

    const localGit = simpleGit(cloneDir);
    const log = await localGit.log(["-1"]);
    const sha = log.latest?.hash ?? "unknown";

    const repoId = createHash("sha256")
      .update(repoUrl + sha)
      .digest("hex")
      .slice(0, 12);

    const files = await walkFiles(cloneDir, cloneDir);

    // Upsert repo
    await pool.query(
      `INSERT INTO repos (repo_id, repo_url, owner, name, sha)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (repo_id) DO UPDATE SET sha = $5`,
      [repoId, repoUrl, owner, name, sha]
    );

    // Upsert files in batches
    for (const file of files) {
      const contentHash = createHash("sha256").update(file.content).digest("hex").slice(0, 16);
      await pool.query(
        `INSERT INTO repo_files (repo_id, path, content, content_hash)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (repo_id, path) DO UPDATE SET content = $3, content_hash = $4`,
        [repoId, file.path, file.content, contentHash]
      );
    }

    return { repoId, owner, name, sha, fileCount: files.length };
  } finally {
    await fs.rm(cloneDir, { recursive: true, force: true }).catch(() => {});
  }
}
