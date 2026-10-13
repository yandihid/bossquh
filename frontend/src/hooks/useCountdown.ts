// =============================================================================
// useCountdown.ts — Real-time countdown hook for CustomerQuotationView
// =============================================================================
import { useEffect, useRef, useState } from 'react';
import { formatCountdown } from '../utils/formatters';
import { COUNTDOWN_CRITICAL_MS, COUNTDOWN_WARNING_MS } from '../utils/constants';

type CountdownStatus = 'normal' | 'warning' | 'critical' | 'expired';

interface CountdownResult {
  msRemaining:  number;
  formatted:    string;
  days:         number;
  hours:        number;
  minutes:      number;
  seconds:      number;
  status:       CountdownStatus;
  isExpired:    boolean;
}

/**
 * Real-time countdown to a target ISO date string.
 * Updates every second. Cleans up on unmount.
 * Respects prefers-reduced-motion (pauses at 1-minute granularity).
 */
export function useCountdown(targetIsoString: string | null | undefined): CountdownResult {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [msRemaining, setMsRemaining] = useState<number>(() => {
    if (!targetIsoString) return 0;
    return Math.max(0, new Date(targetIsoString).getTime() - Date.now());
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!targetIsoString) return;

    const tick = () => {
      const remaining = Math.max(0, new Date(targetIsoString).getTime() - Date.now());
      setMsRemaining(remaining);
    };

    tick();
    // Reduced motion: update every minute instead of every second
    const interval = prefersReducedMotion ? 60_000 : 1_000;
    intervalRef.current = setInterval(tick, interval);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [targetIsoString, prefersReducedMotion]);

  const { days, hours, minutes, seconds, formatted } = formatCountdown(msRemaining);

  let status: CountdownStatus = 'normal';
  if (msRemaining <= 0)                  status = 'expired';
  else if (msRemaining < COUNTDOWN_CRITICAL_MS) status = 'critical';
  else if (msRemaining < COUNTDOWN_WARNING_MS)  status = 'warning';

  return {
    msRemaining,
    formatted,
    days,
    hours,
    minutes,
    seconds,
    status,
    isExpired: msRemaining <= 0,
  };
}
