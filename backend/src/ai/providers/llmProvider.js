import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { ChatGroq } from '@langchain/groq';
import { env } from '../../config/env.js';

let geminiDisabledUntil = 0;

/**
 * Invokes Primary LLM (Gemini), falls back to Groq (GPT-OSS 120B),
 * and gracefully falls back to Demo Mode if keys are absent or quota is exceeded.
 */
export async function invokeLLMWithFallback({ systemPrompt, userPrompt, demoResponder }) {
  const start = Date.now();

  // 1. Primary: Gemini
  if (env.geminiApiKey && Date.now() > geminiDisabledUntil) {
    try {
      const gemini = new ChatGoogleGenerativeAI({
        apiKey: env.geminiApiKey,
        model: env.geminiModel,
        temperature: 0.2,
      });
      const res = await gemini.invoke([
        ['system', systemPrompt],
        ['human', userPrompt],
      ]);
      return {
        text: typeof res.content === 'string' ? res.content : JSON.stringify(res.content),
        provider: 'gemini',
        model: env.geminiModel,
        status: 'SUCCESS',
        isDemoFallback: false,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      geminiDisabledUntil = Date.now() + 5 * 60 * 1000;
      console.warn('[LLM] Gemini primary failed (skipping for 5m), trying Groq fallback:', err.message);
    }
  }

  // 2. Fallback: GPT-OSS 120B via Groq
  if (env.groqApiKey) {
    try {
      const groq = new ChatGroq({
        apiKey: env.groqApiKey,
        model: env.groqModel,
        temperature: 0.2,
      });
      const res = await groq.invoke([
        ['system', systemPrompt],
        ['human', userPrompt],
      ]);
      return {
        text: typeof res.content === 'string' ? res.content : JSON.stringify(res.content),
        provider: 'groq',
        model: env.groqModel,
        status: 'FALLBACK',
        isDemoFallback: false,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[LLM] Groq fallback failed, using Demo Mode:', err.message);
    }
  }

  // 3. Clearly labeled Demo Fallback Mode
  if (!env.enableAiDemoFallback) {
    throw new Error('All AI providers failed and demo fallback is disabled.');
  }

  const demoText = demoResponder ? demoResponder() : 'Demo AI response generated.';
  return {
    text: demoText,
    provider: 'demo',
    model: 'workzen-demo-fallback-v1',
    status: 'FALLBACK',
    isDemoFallback: true,
    latencyMs: Date.now() - start,
  };
}

export function extractJsonFromText(text) {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    return JSON.parse(text);
  } catch {
    return null;
  }
}
