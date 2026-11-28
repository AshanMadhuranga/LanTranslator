import { createApp } from './app.js';
import { googleTranslate } from './google.js';
const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
if (!process.env.GOOGLE_TRANSLATE_API_KEY) {
  console.error('Set GOOGLE_TRANSLATE_API_KEY in backend/.env before starting.');
  process.exit(1);
}
const server = createApp(googleTranslate(process.env.GOOGLE_TRANSLATE_API_KEY));
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(port, process.env.HOST || '127.0.0.1', () => console.info(`LanTransate API listening on port ${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { server.close(); });
