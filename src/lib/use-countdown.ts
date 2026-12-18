import { useEffect, useState } from "react";

export function useCountdown(endsAt?: string) {
  const [left, setLeft] = useState(0);

  useEffect(() => {
    const getTarget = () => {
      if (endsAt) {
        const parsed = new Date(endsAt).getTime();
        if (!Number.isNaN(parsed)) return parsed;
      }
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return end.getTime();
    };

    const tick = () => setLeft(Math.max(0, getTarget() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const d = Math.floor(left / 86400000);
  const h = Math.floor((left % 86400000) / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);

  return {
    days: String(d).padStart(2, "0"),
    hours: String(h).padStart(2, "0"),
    minutes: String(m).padStart(2, "0"),
    seconds: String(s).padStart(2, "0"),
    hasDays: d > 0,
  };
}
