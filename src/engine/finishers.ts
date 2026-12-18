const COUNTER_URL = 'https://api.counterapi.dev/v1/dalga-kirici-wave100/finishers/up';
const LOCAL_KEY = 'dalga_kirici_finishers_count_v1';

/**
 * Increments the global 100-Wave finisher counter and returns which finisher number
 * this player is (#1, #2, #3, ...). Falls back cleanly to localStorage if offline.
 */
export async function registerGameFinisher(): Promise<number> {
  const readLocal = (): number => {
    try {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  };

  const writeLocal = (val: number): void => {
    try {
      window.localStorage.setItem(LOCAL_KEY, String(val));
    } catch {
      // Ignore storage quota errors
    }
  };

  try {
    const ctrl = new AbortController();
    const timeoutId = window.setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(COUNTER_URL, {
      method: 'GET',
      signal: ctrl.signal,
    });
    window.clearTimeout(timeoutId);
    if (res.ok) {
      const data = (await res.json()) as { count?: number };
      if (typeof data.count === 'number' && data.count >= 1) {
        const count = Math.floor(data.count);
        writeLocal(count);
        return count;
      }
    }
  } catch {
    // Offline or blocked — fall back to local counter
  }

  const next = readLocal() + 1;
  writeLocal(next);
  return next;
}
