let models = [];
let activeStreams = { a: null, b: null };

async function loadModels() {
  try {
    const r = await fetch("/api/models");
    models = await r.json();
    const selA = document.getElementById("model-a");
    const selB = document.getElementById("model-b");

    models.forEach((m) => {
      selA.appendChild(new Option(m, m));
      selB.appendChild(new Option(m, m));
    });

    // Smart defaults
    const fastDefault = models.find(m => m.includes("local-fast") || m.includes("qwen2.5:7b")) || models[0];
    const smartDefault = models.find(m => m.includes("local-smart") || m.includes("14b")) || models[1] || models[0];
    if (fastDefault) selA.value = fastDefault;
    if (smartDefault) selB.value = smartDefault;

    setStatus(`${models.length} models loaded`);
  } catch (e) {
    setStatus("Failed to load models: " + e.message, true);
  }
}

async function sendPrompt() {
  const prompt = document.getElementById("prompt").value.trim();
  if (!prompt) return;

  const modelA = document.getElementById("model-a").value;
  const modelB = document.getElementById("model-b").value;
  const system = document.getElementById("system-prompt").value.trim();

  if (!modelA && !modelB) return;

  document.getElementById("send-btn").disabled = true;
  clearResponses();
  setStatus("Streaming…");

  const messages = [{ role: "user", content: prompt }];
  const runs = [];
  if (modelA) runs.push({ id: "a", model: modelA });
  if (modelB) runs.push({ id: "b", model: modelB });

  await Promise.all(runs.map(({ id, model }) => streamResponse(id, model, messages, system)));

  document.getElementById("send-btn").disabled = false;
  setStatus("Done");
}

async function streamResponse(id, model, messages, system) {
  const responseEl = document.getElementById(`response-${id}`);
  const metaEl = document.getElementById(`meta-${id}`);

  responseEl.textContent = "";
  responseEl.classList.add("streaming");
  metaEl.textContent = `${model} · running…`;
  metaEl.className = "pane-meta";

  const start = Date.now();

  try {
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, system }),
    });

    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const payload = JSON.parse(line.slice(6));
          if (payload.error) {
            responseEl.textContent += `\n[Error: ${payload.error}]`;
            metaEl.textContent = "Error";
            metaEl.className = "pane-meta error";
          } else if (payload.done) {
            const elapsed = payload.elapsed;
            const tps = (payload.tokens / elapsed).toFixed(1);
            metaEl.textContent = `${model} · ${payload.tokens} tokens · ${elapsed}s · ${tps} tok/s`;
            metaEl.className = "pane-meta done";
          } else if (payload.delta) {
            responseEl.textContent += payload.delta;
            responseEl.scrollTop = responseEl.scrollHeight;
          }
        } catch {}
      }
    }
  } catch (e) {
    responseEl.textContent = `Error: ${e.message}`;
    metaEl.textContent = "Failed";
    metaEl.className = "pane-meta error";
  }

  responseEl.classList.remove("streaming");
}

function clearResponses() {
  ["a", "b"].forEach((id) => {
    document.getElementById(`response-${id}`).textContent = "";
    document.getElementById(`meta-${id}`).textContent = "";
    document.getElementById(`meta-${id}`).className = "pane-meta";
  });
}

function clearAll() {
  document.getElementById("prompt").value = "";
  clearResponses();
  setStatus("");
}

function setStatus(msg, isError = false) {
  const el = document.getElementById("status");
  el.textContent = msg;
  el.style.color = isError ? "var(--danger)" : "var(--text-dim)";
}

// Send on Ctrl+Enter
document.addEventListener("DOMContentLoaded", () => {
  loadModels();
  document.getElementById("prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) sendPrompt();
  });
});
