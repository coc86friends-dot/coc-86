import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Smart auto-translation endpoint (preserves personal names, nicknames, and COC 86 identifiers)
app.post('/api/translate', async (req, res) => {
  try {
    const { text, sourceLang, targetLang } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for translation.' });
      return;
    }
    if (text.length > 8000) {
      res.status(400).json({ error: 'Text exceeds maximum length of 8,000 characters.' });
      return;
    }
    const target = targetLang === 'bn' ? 'Bengali (বাংলা)' : 'English';
    const source = sourceLang === 'bn' ? 'Bengali (বাংলা)' : 'English';

    if (!ai) {
      res.status(503).json({
        error: 'Translation service is not configured yet. Please enter both languages manually or check GEMINI_API_KEY in Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a dignified, accurate bilingual translator for "COC 86 (Club of Chittagong Collegiates 86)", slogan "Rhythm of Friendship" (ESTD 2011), the SSC 1986 alumni portal of Chattogram Collegiate School, Bangladesh.
Translate the provided ${source} content into natural, respectful, clear ${target}.
STRICT RULES:
1. Return ONLY the translated text without quotes, preamble, markdown fences, or explanations.
2. NEVER translate or alter abbreviations like "COC 86", "SSC 1986", URLs, email addresses, or phone numbers.
3. Preserve paragraph breaks and dignified nostalgic tone suitable for senior school alumni.
4. Keep personal proper names faithful without inventing alternate spellings.`,
      input: text.trim(),
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const translated = interaction.output_text?.trim();
    if (!translated) {
      res.status(502).json({ error: 'Translation returned empty output.' });
      return;
    }

    res.json({ translatedText: translated });
  } catch (err) {
    console.error('Translation error:', err);
    res.status(500).json({
      error: 'Unable to complete auto-translation right now. Please try again or edit manually.',
    });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // Vite 8 injects /@vite/client and unconditionally opens a WebSocket even when
    // server.hmr === false and server.ws === false. Serve a clean WS-free client shim
    // so CSS style injection and module imports work without WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/javascript');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (!url.startsWith('.') && !url.startsWith('/'))) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const search = url.includes('?') ? url.slice(url.indexOf('?') + 1).replace(/#.*$/, '') : '';
  const hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`COC 86 server listening on http://localhost:${PORT}`);
  });
}

startServer();
