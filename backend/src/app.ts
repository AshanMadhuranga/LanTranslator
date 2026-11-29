import { createServer, ServerResponse } from 'node:http';
import type { Language, Translate, TranslationInput } from './google.js';
const languages: readonly Language[] = ['en', 'si', 'ta'];
function send(res: ServerResponse, status: number, value: object) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(value));
}
export function createApp(translate: Translate) {
  // Local-development safeguard; no message bodies or provider errors are logged.
  let windowStart = Date.now();
  let requests = 0;
  return createServer(async (req, res) => {
    if (req.url === '/health' && req.method === 'GET') return send(res, 200, { status: 'ok' });
    if (req.url !== '/translate') return send(res, 404, { error: 'Not found' });
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
    if (Date.now() - windowStart > 60000) { windowStart = Date.now(); requests = 0; }
    if (++requests > 60) return send(res, 429, { error: 'Too many requests. Retry in one minute.' });
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(res, 415, { error: 'Use application/json' });
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16384) { send(res, 413, { error: 'Request is too large' }); return; }
        chunks.push(Buffer.from(chunk));
      }
      let input: TranslationInput;
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { return send(res, 400, { error: 'Invalid JSON' }); }
      if (!input || typeof input.text !== 'string' || !input.text.trim() || input.text.length > 2000 ||
        !languages.includes(input.source) || !languages.includes(input.target) || input.source === input.target) {
        return send(res, 400, { error: 'Use 1–2,000 characters and two different languages: English, Sinhala or Tamil.' });
      }
      try {
        const text = await translate({ text: input.text, source: input.source, target: input.target });
        send(res, 200, { text, mode: 'live' });
      } catch { send(res, 503, { error: 'Translation temporarily unavailable. Please retry.' }); }
    } catch { if (!res.headersSent) send(res, 400, { error: 'Could not read request' }); }
  });
}
