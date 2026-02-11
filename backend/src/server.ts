import "dotenv/config";
import express from "express";
import cors from "cors";
import { initDb } from "./db.js";
import { ingest } from "./ingest.js";
import { chat } from "./chat.js";

const app = express();
const port = parseInt(process.env.PORT || "3001", 10);

app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "*" }));
app.use(express.json());

app.post("/api/ingest", async (req, res) => {
  try {
    const { repoUrl } = req.body;
    if (!repoUrl || typeof repoUrl !== "string") {
      res.status(400).json({ error: "repoUrl is required" });
      return;
    }
    const result = await ingest(repoUrl);
    res.json(result);
  } catch (err: any) {
    console.error("Ingest error:", err);
    res.status(500).json({ error: err.message || "Ingest failed" });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { repoId, message } = req.body;
    if (!repoId || !message) {
      res.status(400).json({ error: "repoId and message are required" });
      return;
    }
    const result = await chat(repoId, message);
    res.json(result);
  } catch (err: any) {
    console.error("Chat error:", err);
    res.status(500).json({ error: err.message || "Chat failed" });
  }
});

async function start() {
  await initDb();
  app.listen(port, () => {
    console.log(`GitInsight backend listening on port ${port}`);
  });
}

start();
