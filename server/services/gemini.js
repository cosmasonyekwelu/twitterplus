const { GoogleGenAI } = require("@google/genai");

// Use Gemini Developer API (API key) or Vertex AI depending on your setup
const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_API_KEY,
  // vertexai: true, project: "...", location: "..."
  // Optional: apiVersion: "v1"
});

module.exports = ai;
