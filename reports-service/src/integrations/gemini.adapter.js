const env = require('../config/env');

async function generateText(prompt) {
  if (!env.geminiApiKey) return null;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 350 }
    }),
    signal: AbortSignal.timeout(12_000)
  });
  if (!response.ok) throw new Error(`Gemini respondió HTTP ${response.status}`);
  const payload = await response.json();
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n').trim();
  return text || null;
}

async function suggest(prompt, fallback) {
  try {
    const text = await generateText(prompt);
    return text || fallback;
  } catch (error) {
    console.error('Fallo al solicitar texto a Gemini:', error.message);
    return fallback;
  }
}

module.exports = { suggest };
