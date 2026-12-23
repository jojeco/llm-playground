# LLM Playground

Side-by-side LLM comparison tool for testing and benchmarking self-hosted models. Pick any two models from the lab, send a prompt, and see streaming responses with per-model token count and speed metrics.

Built as part of the [JojeCo home lab](https://jojeco.github.io) AI infrastructure.

## Features

- **Side-by-side comparison** — two models respond in parallel to the same prompt
- **Streaming output** — responses appear token-by-token as they generate
- **Performance metrics** — elapsed time, token count, tokens/second per model
- **System prompt** — configurable system instruction shared across both models
- **Model selector** — dynamically loads all models from LiteLLM at startup
- **Dark theme** — command-centre aesthetic, keyboard shortcut (Ctrl+Enter to send)

## Stack

- **Frontend** — Vanilla JS + CSS (no framework, fast cold start)
- **Backend** — Node.js + Express proxy to LiteLLM
- **LLM routing** — LiteLLM (supports Ollama, OpenAI, Anthropic, Gemini)
- **Deployment** — Docker container on CT100 LXC

## Setup

```bash
# With Docker: put your LiteLLM key in a private .env file first
echo "LITELLM_KEY=your-key" > .env
docker compose up -d

# Local dev
npm install
LITELLM_URL=http://your-litellm:4000 LITELLM_KEY=your-key node server.js
```

Open http://localhost:3500

## API

```
GET  /api/models      List available models from LiteLLM
POST /api/chat        Stream a completion (SSE)
  Body: { model, messages, system }
  Response: text/event-stream  →  { delta } | { done, tokens, elapsed }
```

## Screenshot

Two models side-by-side, streaming responses with speed metrics in the header.
