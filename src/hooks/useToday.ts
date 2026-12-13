import { useEffect, useState } from "react";
import { dayKey } from "../lib/date";

/** Өнөөдрийн түлхүүр. Шөнө дунд өнгөрөхөд автоматаар шинэчлэгдэнэ. */
export function useToday() {
  const [key, setKey] = useState(() => dayKey());
  useEffect(() => {
    const tick = () => setKey(dayKey());
    const id = window.setInterval(tick, 30_000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return key;
}
