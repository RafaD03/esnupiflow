import { useEffect, useState } from 'react';
import { toLocalDateStr } from '../utils/date';

function msUntilNextMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

/**
 * Returns the current local calendar date (YYYY-MM-DD) safely during render
 * without invoking `new Date()` in the render body. Automatically rolls over
 * at local midnight and when the tab regains visibility.
 */
export function useToday(): string {
  const [today, setToday] = useState<string>(() => toLocalDateStr());

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const syncToday = () => {
      const next = toLocalDateStr();
      setToday((prev) => (prev === next ? prev : next));
    };

    const scheduleMidnight = () => {
      timeoutId = setTimeout(() => {
        syncToday();
        scheduleMidnight();
      }, msUntilNextMidnight());
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };

    scheduleMidnight();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return today;
}
