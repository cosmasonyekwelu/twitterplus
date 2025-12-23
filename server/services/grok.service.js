const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

if (!process.env.GROK_API_KEY) {
  throw new Error("GROK_API_KEY is not set");
}

async function askGrok(prompt, opts = {}) {
  const res = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROK_API_KEY}`,
    },
    body: JSON.stringify({
      model: opts.model || "openai/gpt-oss-120b",
      messages: [
        { role: "user", content: prompt }
      ],
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxOutputTokens ?? 300,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

module.exports = { askGrok };
