import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS repos (
      repo_id TEXT PRIMARY KEY,
      repo_url TEXT NOT NULL,
      owner TEXT NOT NULL,
      name TEXT NOT NULL,
      sha TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      meta JSONB
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS repo_files (
      repo_id TEXT NOT NULL,
      path TEXT NOT NULL,
      content TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      PRIMARY KEY (repo_id, path)
    )
  `);
  console.log("Database tables ready");
}
