import { createApp } from './app.js';
import { googleTranslate } from './google.js';
import { azureTranslate } from './azure.js';
import type { Translate } from './google.js';
const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const provider = process.env.TRANSLATION_PROVIDER || 'google';
let translate: Translate;
switch (provider) {
  case 'azure': {
    const key = process.env.AZURE_TRANSLATOR_KEY?.trim();
    if (!key) throw new Error('Set AZURE_TRANSLATOR_KEY in backend/.env.');
    translate = azureTranslate(key, process.env.AZURE_TRANSLATOR_REGION?.trim());
    break;
  }
  case 'google': {
    const key = process.env.GOOGLE_TRANSLATE_API_KEY;
    if (!key) throw new Error('Set GOOGLE_TRANSLATE_API_KEY in backend/.env.');
    translate = googleTranslate(key);
    break;
  }
  default:
    throw new Error('TRANSLATION_PROVIDER must be azure or google');
}
const server = createApp(translate);
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(port, process.env.HOST || '127.0.0.1', () => console.info(`LanTransate API listening on port ${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { server.close(); });
