const { askGrok } = require("../services/grok.service");

function pickPrompt(req) {
  const b = req.body || {};
  const cands = [
    b.q,
    b.prompt,
    b.text,
    b.message,
    b.content,
    b.query,
    req.query?.q,
    req.query?.prompt,
  ];
  const first = cands.find((v) => typeof v === "string" && v.trim());
  return first ? first.trim() : "";
}

function withTimeout(promise, ms, label = "Operation") {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout`)), ms)
    ),
  ]);
}

exports.ask = async (req, res) => {
  try {
    const q = pickPrompt(req);

    if (!q) {
      return res.status(400).json({ ok: false, message: "Missing prompt" });
    }

    if (q.length > 8000) {
      return res.status(413).json({ ok: false, message: "Prompt too long" });
    }

    const text = await withTimeout(
      askGrok(q, { temperature: 0.7 }),
      20000,
      "Grok request"
    );

    return res.json({ ok: true, text });
  } catch (err) {
    console.error("Grok error:", err);

    let status = 500;
    let message = "Grok request failed";

    if (/timeout/i.test(err.message)) status = 504;
    else if (/401|unauthorized|invalid api key/i.test(err.message))
      status = 401;
    else if (/429|rate/i.test(err.message)) status = 429;

    return res.status(status).json({ ok: false, message });
  }
};
