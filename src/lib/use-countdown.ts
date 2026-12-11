import { useEffect, useState } from "react";

export function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const t = () => setLeft(Math.max(0, end.getTime() - Date.now()));
    t();
    const id = setInterval(t, 1000);
    return () => clearInterval(id);
  }, []);
  const h = Math.floor(left / 3.6e6),
    m = Math.floor((left % 3.6e6) / 6e4),
    s = Math.floor((left % 6e4) / 1000);
  return [h, m, s].map((x) => String(x).padStart(2, "0"));
}
