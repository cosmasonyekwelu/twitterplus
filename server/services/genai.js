// services/genai.js
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Basic backoff
async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function isNetworkError(err) {
  const msg = String(err?.message || err || "").toLowerCase();
  // Node fetch errors / proxy / DNS
  return (
    msg.includes("fetch failed") ||
    msg.includes("getaddrinfo") ||
    msg.includes("eai_again") ||
    msg.includes("socket hang up") ||
    msg.includes("self signed certificate") ||
    msg.includes("certificate") ||
    msg.includes("proxy") ||
    msg.includes("tls") ||
    msg.includes("network")
  );
}

async function genWithGemini(prompt, opts = {}) {
  const key = process.env.GOOGLE_GENAI_API_KEY;
  if (!key) throw new Error("GenAI API key not configured (GOOGLE_GENAI_API_KEY)");

  // Node 18+ required for global fetch
  const v = process.versions?.node || "0.0.0";
  const major = parseInt(v.split(".")[0], 10);
  if (!Number.isNaN(major) && major < 18) {
    throw new Error(`Node ${v} detected; Node 18+ required for fetch`);
  }

  const genAI = new GoogleGenerativeAI(key);
  const modelName = process.env.GOOGLE_GENAI_MODEL || "gemini-1.5-flash";
  const model = genAI.getGenerativeModel({ model: modelName });

  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: opts.temperature ?? opts.generationConfig?.temperature ?? 0.7,
      maxOutputTokens: opts.maxOutputTokens ?? opts.generationConfig?.maxOutputTokens ?? 2048,
    },
  };

  // Retry transient/network errors: 3 attempts, 200ms backoff
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await model.generateContent(body);
      const text = result?.response?.text?.() ||
                   result?.response?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("No text returned by the model");
      return text;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status || err?.status || 0;
      // retry on network errors or 5xx
      if (attempt < 3 && (isNetworkError(err) || (status >= 500 && status <= 599))) {
        await sleep(200 * attempt);
        continue;
      }
      break; // give up on non-retryable errors
    }
  }

  // Nice dev fallback if network is blocked
  if (
    (process.env.NODE_ENV !== "production" || process.env.MOCK_GROK === "1") &&
    isNetworkError(lastErr)
  ) {
    return `Echo (mock, network): ${prompt}`;
  }

  // Keep the original SDK error wording so you can diagnose
  throw lastErr || new Error("Unknown generation error");
}

exports.generate = async function generate(prompt, opts = {}) {
  // If you want unconditional mock in dev until you’re ready:
  if (process.env.MOCK_GROK === "1") {
    return `Echo: ${prompt}`;
  }
  return genWithGemini(prompt, opts);
};
