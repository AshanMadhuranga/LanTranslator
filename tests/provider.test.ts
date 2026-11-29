import { backend, valid } from '../src/translation';
const input = { text: 'Hello', source: 'en', target: 'si' } as const;
afterEach(() => { jest.restoreAllMocks(); });
test('length and direction validation', () => {
  expect(valid(input)).toBe(true);
  expect(valid({ ...input, text: ' ' })).toBe(false);
  expect(valid({ ...input, text: 'a'.repeat(2001) })).toBe(false);
  expect(valid({ ...input, target: 'en' })).toBe(false);
});
test('missing URL and network failures have actionable errors', async () => {
  await expect(backend(undefined).translate(input)).rejects.toThrow('EXPO_PUBLIC_API_URL');
  jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('network internals'));
  await expect(backend('http://localhost:3001').translate(input)).rejects.toThrow('Cannot reach');
});
test('provider failures hide response internals', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 503 } as Response);
  await expect(backend('http://localhost:3001').translate(input)).rejects.toThrow('Translation unavailable');
});
