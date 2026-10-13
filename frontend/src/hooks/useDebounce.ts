// =============================================================================
// useDebounce.ts — Generic debounce hook
// =============================================================================
import { useEffect, useState } from 'react';

/**
 * Returns a debounced value that updates only after `delay` ms of inactivity.
 * Used in AdvancedDataTable search to prevent query-per-keystroke.
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
