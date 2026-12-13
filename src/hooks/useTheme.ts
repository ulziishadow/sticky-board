import { useEffect, useState } from "react";
import type { Theme } from "../lib/types";

const query = () => window.matchMedia?.("(prefers-color-scheme: dark)");

/**
 * Сонгосон горимыг <html data-theme="light|dark"> болгон тавина.
 * "system" бол Mac-ийн тохиргоог дагаж, тэр нь өөрчлөгдөхөд шууд солигдоно.
 */
export function useTheme(theme: Theme): "light" | "dark" {
  const [systemDark, setSystemDark] = useState(() => !!query()?.matches);

  useEffect(() => {
    const mq = query();
    if (!mq) return;
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolved = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  return resolved;
}
