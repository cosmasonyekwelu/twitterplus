// services/genai.js
const { pipeline } = require('@xenova/transformers');

class LocalAIService {
  constructor() {
    this.generator = null;
    this.initializationPromise = null;
    this.isInitialized = false;
  }

  async initialize() {
    // If already initialized, return immediately
    if (this.isInitialized && this.generator) {
      return this.generator;
    }

    // If initialization is in progress, return that promise
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    console.log('🚀 Loading local AI model... (first time may take 2-5 minutes)');
    console.log('📥 This will download about 500MB of model data...');

    this.initializationPromise = (async () => {
      try {
        // Use the smallest model for fastest loading
        this.generator = await pipeline(
          'text-generation', 
          'Xenova/distilgpt2', // Very small model ~250MB
          {
            progress_callback: (data) => {
              if (data.status === 'downloading') {
                console.log(`📦 Downloading: ${data.file} (${(data.progress * 100).toFixed(1)}%)`);
              } else if (data.status === 'ready') {
                console.log('✅ Model loaded successfully!');
              }
            }
          }
        );
        
        this.isInitialized = true;
        return this.generator;
      } catch (error) {
        this.initializationPromise = null; // Reset on error
        console.error('❌ Failed to load AI model:', error);
        throw error;
      }
    })();

    return this.initializationPromise;
  }

  async generateContent(prompt, opts = {}) {
    // Mock mode for development - always return immediately
    if (process.env.MOCK_GROK === "1") {
      return `Echo (mock): ${prompt}`;
    }

    try {
      const generator = await this.initialize();
      
      const result = await generator(prompt, {
        max_new_tokens: opts.maxOutputTokens || 150, // Reduced for faster response
        temperature: opts.temperature ?? 0.7,
        do_sample: true,
        top_p: 0.9,
        repetition_penalty: 1.1,
        ...opts
      });
      
      return result[0].generated_text;
    } catch (error) {
      console.error('Local AI generation error:', error);
      
      // Always return fallback in production
      return `Echo (fallback): ${prompt}`;
    }
  }
}

// Create singleton instance
const localAI = new LocalAIService();

// Export the generate function with same signature as before
exports.generate = async function generate(prompt, opts = {}) {
  return localAI.generateContent(prompt, opts);
};