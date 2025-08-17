// controllers/grokController.js
const { generate } = require("../services/genai");

function pickPrompt(req) {
  const b = req.body || {};
  const cands = [
    b.q, b.prompt, b.text, b.message, b.content, b.query,
    req.query?.q, req.query?.prompt
  ];
  const first = cands.find((v) => typeof v === "string" && v.trim());
  return first ? first.trim() : "";
}

function withTimeout(promise, ms, label = "Operation") {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} timeout`)), ms)),
  ]);
}

exports.ask = async (req, res) => {
  try {
    const q = pickPrompt(req);
    if (!q) return res.status(400).json({ ok: false, message: "Missing prompt (q)" });
    if (q.length > 8000) return res.status(413).json({ ok: false, message: "Prompt too long" });

    // Fast path for local/dev
    const text = await withTimeout(
      generate(q, { temperature: 0.7 }),
      20000,
      "Generation"
    );

    return res.json({ ok: true, text });
  } catch (err) {
    const raw = String(err?.message || err || "");
    let status = 500;
    let msg = raw || "Generation failed. Check your API key/model.";

    if (/timeout/i.test(raw)) status = 504;
    else if (/unauthorized|invalid api key|forbidden|permission/i.test(raw)) status = 401;
    else if (/quota|rate|429/.test(raw)) status = 429;
    else if (/bad request|400/.test(raw)) status = 400;

    console.error("Grok ask error:", err);
    return res.status(status).json({ ok: false, message: msg });
  }
};
