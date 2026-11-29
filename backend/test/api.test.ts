import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { googleTranslate } from '../src/google.js';
import { azureTranslate } from '../src/azure.js';
import type { Translate } from '../src/google.js';
async function withServer(provider: Translate, run: (url: string) => Promise<void>) {
  const server = createApp(provider);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  try { await run(`http://127.0.0.1:${address.port}/translate`); }
  finally { await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())); }
}
const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
test('Azure preserves the live API contract in all six directions', async () => {
  const samples = { en: 'Hello', si: 'ආයුබෝවන්', ta: 'வணக்கம்' };
  const pairs = Object.keys(samples).flatMap(source => Object.keys(samples).filter(target => source !== target).map(target => ({ source, target })));
  const fake: typeof fetch = async (url, request) => {
    const params = new URL(String(url)).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    assert.equal(params.get('api-version'), '3.0');
    assert.notEqual(from, to);
    assert.equal(new Headers(request?.headers).get('Ocp-Apim-Subscription-Region'), 'eastus');
    assert.equal(new Headers(request?.headers).get('Ocp-Apim-Subscription-Key'), 'test-key');
    assert.deepEqual(JSON.parse(request?.body as string), [{ text: samples[from as keyof typeof samples] }]);
    return Response.json([{ translations: [{ to, text: samples[to as keyof typeof samples] }] }]);
  };
  await withServer(azureTranslate('test-key', 'eastus', fake), async url => {
    for (const pair of pairs) {
      const input = { ...pair, text: samples[pair.source as keyof typeof samples] };
      const response = await post(url, input);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { mode: 'live', text: samples[input.target as keyof typeof samples] });
    }
  });
});
test('both directions return live results and preserve text', async () => {
  await withServer(async input => input.text, async url => {
    for (const [source, target] of [['en', 'si'], ['si', 'en']]) {
      const response = await post(url, { source, target, text: 'Hello\nආයුබෝවන්!' });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { text: 'Hello\nආයුබෝවන්!', mode: 'live' });
    }
  });
});
test('rejects blank, long, wrong type and unsupported direction before provider', async () => {
  await withServer(async () => { assert.fail('Provider must not run'); }, async url => {
    for (const input of [null, {}, { text: ' ' }, { text: 4 }, { text: 'a'.repeat(2001), source: 'en', target: 'si' }, { text: 'Hi', source: 'en', target: 'en' }, { text: 'Hi', source: 'ta', target: 'ta' }, { text: 'Hi', source: 'ta', target: 'fr' }]) {
      assert.equal((await post(url, input)).status, 400);
    }
    assert.equal((await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', body: 'hello' })).status, 415);
    assert.equal((await post(url, { text: 'a'.repeat(17000) })).status, 413);
  });
});
test('provider secrets never appear in error response', async () => {
  await withServer(async () => { throw new Error('secret key and private conversation'); }, async url => {
    const response = await post(url, { text: 'Hi', source: 'en', target: 'si' });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { error: 'Translation temporarily unavailable. Please retry.' });
  });
});
test('Google adapter uses server header, explicit languages and plain text', async () => {
  const fake: typeof fetch = async (url, init) => {
    assert.equal(url, 'https://translation.googleapis.com/language/translate/v2');
    assert.equal((init?.headers as Record<string,string>)['X-Goog-Api-Key'], 'test-key');
    assert.deepEqual(JSON.parse(init?.body as string), { q: 'Hi', source: 'en', target: 'si', format: 'text' });
    return Response.json({ data: { translations: [{ translatedText: 'ආයුබෝවන්!' }] } });
  };
  assert.equal(await googleTranslate('test-key', fake)({ text: 'Hi', source: 'en', target: 'si' }), 'ආයුබෝවන්!');
});
test('Google adapter aborts slow requests and rejects malformed responses', async () => {
  const slow: typeof fetch = async (_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
  await assert.rejects(googleTranslate('test', slow, 10)({ text: 'Hi', source: 'en', target: 'si' }));
  await assert.rejects(googleTranslate('test', async () => Response.json({}))({ text: 'Hi', source: 'en', target: 'si' }));
});
