export type Language = 'en' | 'si' | 'ta';
export type TranslationInput = { text: string; source: Language; target: Language };
export type Translate = (input: TranslationInput) => Promise<string>;
export function googleTranslate(apiKey: string, fetcher: typeof fetch = fetch, timeout = 8000): Translate {
  return async input => {
    if (!apiKey) throw new Error('Provider unavailable');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetcher('https://translation.googleapis.com/language/translate/v2', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
        body: JSON.stringify({ q: input.text, source: input.source, target: input.target, format: 'text' }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Provider unavailable');
      const body = await response.json() as { data?: { translations?: { translatedText?: string }[] } };
      const text = body.data?.translations?.[0]?.translatedText;
      if (typeof text !== 'string' || !text.trim()) throw new Error('Provider unavailable');
      return text;
    } finally { clearTimeout(timer); }
  };
}
