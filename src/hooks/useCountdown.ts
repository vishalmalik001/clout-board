import { useEffect, useState } from "react";
import { formatCountdown, msUntilNextUtcMidnight } from "../utils/format";

/** Ticks once a second; drives the "resets at midnight UTC" label. */
export function useCountdownToUtcMidnight(active: boolean): string {
  const [label, setLabel] = useState(() => formatCountdown(msUntilNextUtcMidnight()));

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setLabel(formatCountdown(msUntilNextUtcMidnight()));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  return label;
}
