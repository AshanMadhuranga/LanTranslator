export const languages = ['en', 'si', 'ta'] as const;
export type Language = typeof languages[number];
export type Request = { text: string; source: Language; target: Language };
export type Result = { text: string; mode: 'demo' | 'live' };
export interface Provider { translate(request: Request): Promise<Result> }
export const MAX_TEXT = 2000;
export const names = { en: 'English', si: 'Sinhala', ta: 'Tamil' };
export function valid(value: unknown): value is Request {
  if (!value || typeof value !== 'object') return false;
  const r = value as Request;
  return typeof r.text === 'string' && r.text.trim().length > 0 && r.text.length <= MAX_TEXT &&
    languages.includes(r.source) && languages.includes(r.target) && r.source !== r.target;
}
export const samples = [
  { en: 'Hello! How are you?', si: 'ආයුබෝවන්! ඔබට කොහොමද?' },
  { en: 'I am fine. Thank you!', si: 'මම හොඳින්. ස්තූතියි!' },
] as const;
export const demo: Provider = { async translate(request) {
  await new Promise(resolve => setTimeout(resolve, 650));
  if (!valid(request)) throw new Error('Enter between 1 and 2,000 characters.');
  const { source, target } = request;
  if (source === 'ta' || target === 'ta') throw new Error('Demo supports English and Sinhala only.');
  const sample = samples.find(item => item[source] === request.text.trim());
  if (!sample) throw new Error('Demo only translates sample phrases. Load a sample, or configure the backend and select Live mode.');
  return { text: sample[target], mode: 'demo' };
} };
export function backend(url: string | undefined): Provider { return { async translate(request) {
  if (!url) throw new Error('Set EXPO_PUBLIC_API_URL and restart Expo to use Live mode.');
  if (!valid(request)) throw new Error('Enter between 1 and 2,000 characters.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/translate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), signal: controller.signal });
    if (!response.ok) throw new Error(response.status === 429 ? 'Too many requests. Wait a minute and retry.' : 'Translation unavailable. Check the backend configuration and retry.');
    const data = await response.json();
    if (typeof data.text !== 'string' || !data.text.trim() || data.mode !== 'live') throw new Error('Invalid translation response. Please retry.');
    return { text: data.text, mode: 'live' };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Translation timed out. Please retry.');
    if (error instanceof TypeError) throw new Error('Cannot reach the backend. Check your connection and API URL, then retry.');
    throw error;
  } finally { clearTimeout(timer); }
} }; }
