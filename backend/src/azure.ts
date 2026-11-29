import type { Translate } from './google.js';

export function azureTranslate(key: string, region?: string, fetcher: typeof fetch = fetch): Translate {
  return async ({ text, source, target }) => {
    const url = new URL('https://api.cognitive.microsofttranslator.com/translate');
    url.search = new URLSearchParams({ 'api-version': '3.0', from: source, to: target }).toString();
    const headers = { 'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': key };
    const response = await fetcher(url, {
      method: 'POST',
      headers: region ? { ...headers, 'Ocp-Apim-Subscription-Region': region } : headers,
      body: JSON.stringify([{ text }]),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Azure Translator unavailable');
    const body = await response.json() as { translations?: { to: string; text: unknown }[] }[];
    const translated = body?.[0]?.translations?.find(item => item.to === target)?.text;
    if (typeof translated !== 'string' || !translated.trim()) throw new Error('Invalid Azure translation response');
    return translated;
  };
}
