import { useCallback, useEffect, useRef, useState } from 'react';
import { Provider, Request, Result } from './translation';
export function useTranslation() {
  const version = useRef(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const invalidate = useCallback(() => {
    version.current++; setResult(null); setLoading(false); setError('');
  }, []);
  useEffect(() => () => { version.current++; }, []);
  async function run(provider: Provider, request: Request) {
    const id = ++version.current;
    setResult(null); setError(''); setLoading(true);
    try {
      const value = await provider.translate(request);
      if (id === version.current) setResult(value);
    } catch (e) {
      if (id === version.current) setError(e instanceof Error ? e.message : 'Translation failed. Please retry.');
    } finally { if (id === version.current) setLoading(false); }
  }
  return { result, loading, error, invalidate, run };
}
