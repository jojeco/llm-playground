import express from "express";
import fetch from "node-fetch";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3500;
const LITELLM = process.env.LITELLM_URL || "http://192.168.50.13:4000";
const LITELLM_KEY = process.env.LITELLM_KEY || "sk-Lmpz0ooB3bB5V2JC2S5lRQ";

app.use(express.json());
app.use(express.static(join(__dirname, "public")));

// List available models
app.get("/api/models", async (req, res) => {
  try {
    const r = await fetch(`${LITELLM}/v1/models`, {
      headers: { Authorization: `Bearer ${LITELLM_KEY}` },
    });
    const data = await r.json();
    const models = (data.data || [])
      .map((m) => m.id)
      .filter((id) => !id.includes("embed") && !id.includes("nomic"))
      .sort();
    res.json(models);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Proxy chat completion with streaming
app.post("/api/chat", async (req, res) => {
  const { model, messages, system } = req.body;
  if (!model || !messages) return res.status(400).json({ error: "model and messages required" });

  const payload = {
    model,
    messages: system ? [{ role: "system", content: system }, ...messages] : messages,
    stream: true,
    temperature: 0.7,
    max_tokens: 2048,
  };

  try {
    const upstream = await fetch(`${LITELLM}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LITELLM_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const startTime = Date.now();
    let tokenCount = 0;

    for await (const chunk of upstream.body) {
      const text = chunk.toString();
      const lines = text.split("\n").filter((l) => l.startsWith("data: "));
      for (const line of lines) {
        const data = line.slice(6);
        if (data === "[DONE]") {
          const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
          res.write(`data: {"done":true,"tokens":${tokenCount},"elapsed":${elapsed}}\n\n`);
          res.end();
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            tokenCount++;
            res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          }
        } catch {}
      }
    }
    res.end();
  } catch (e) {
    res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
    res.end();
  }
});

app.listen(PORT, () => console.log(`LLM Playground on :${PORT}`));
