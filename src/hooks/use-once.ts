// Owned by agent B. Runs an effect once per key while `when` is true (e.g. "once per month view").
import { useEffect, useRef } from 'react';

export function useOncePerKey(key: string, when: boolean, run: () => void): void {
  const done = useRef<string | null>(null);
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (done.current !== null && done.current !== key) done.current = null;
    if (!when || done.current === key) return;
    done.current = key;
    runRef.current();
  }, [key, when]);
}
