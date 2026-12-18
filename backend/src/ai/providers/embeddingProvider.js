import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { env } from '../../config/env.js';

export function deterministicEmbedding(text, dims = 64) {
  const vec = new Array(dims).fill(0);
  const normalized = (text || '').toLowerCase();
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    const idx = (code * (i + 1)) % dims;
    vec[idx] += 1;
  }
  const buckets = [
    ['payroll', 'salary', 'direct deposit', 'overtime', 'paycheck', 'bonus', 'stipend'],
    ['remote', 'wfh', 'hybrid', 'home office', 'stipend', 'vpn', 'desk'],
    ['leave', 'pto', 'vacation', 'sick', 'parental', 'fmla', 'time off'],
    ['benefits', 'insurance', 'health', 'dental', '401k', 'enrollment'],
    ['harassment', 'conduct', 'compliance', 'ethics', 'safety', 'manager'],
    ['onboarding', 'laptop', 'badge', 'access', 'it', 'equipment', 'okta', 'sso'],
  ];
  buckets.forEach((keywords, bIdx) => {
    keywords.forEach((kw) => {
      if (normalized.includes(kw)) {
        vec[(bIdx * 9) % dims] += 5;
        vec[(bIdx * 9 + 1) % dims] += 3;
      }
    });
  });
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

let geminiEmbedDisabledUntil = 0;

export async function embedText(text) {
  if (env.geminiApiKey && Date.now() > geminiEmbedDisabledUntil) {
    try {
      const embedder = new GoogleGenerativeAIEmbeddings({
        apiKey: env.geminiApiKey,
        model: env.geminiEmbeddingModel,
      });
      const vector = await embedder.embedQuery(text);
      return {
        vector,
        model: env.geminiEmbeddingModel,
        isDemoFallback: false,
      };
    } catch (err) {
      geminiEmbedDisabledUntil = Date.now() + 5 * 60 * 1000;
      console.warn('[Embedding] Gemini embedding failed (skipping for 5m), using deterministic fallback:', err.message);
    }
  }
  return {
    vector: deterministicEmbedding(text),
    model: 'workzen-semantic-hash-64',
    isDemoFallback: true,
  };
}
