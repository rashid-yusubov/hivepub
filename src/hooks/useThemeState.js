import { useCallback, useEffect, useRef, useState } from "react";

const THEME_STORAGE_KEY = "pidr-theme-v1";

/** Manages user theme preference ("dark" | "light" | "system") and root dataset sync. */
export function useThemeState() {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === "light" || saved === "dark" || saved === "system" ? saved : "dark";
    } catch {
      return "dark";
    }
  });

  const [systemTheme, setSystemTheme] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    return "dark";
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const update = () => setSystemTheme(media.matches ? "light" : "dark");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const resolvedTheme = theme === "system" ? systemTheme : theme;
  const themeInitializedRef = useRef(false);
  const themeTimerRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    if (themeInitializedRef.current) {
      window.clearTimeout(themeTimerRef.current);
      root.classList.add("theme-transitioning");
      themeTimerRef.current = window.setTimeout(() => {
        root.classList.remove("theme-transitioning");
      }, 320);
    } else {
      themeInitializedRef.current = true;
    }

    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    return () => {
      window.clearTimeout(themeTimerRef.current);
    };
  }, [resolvedTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === "light" || nextTheme === "system" ? nextTheme : "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      if (prev === "dark") return "light";
      if (prev === "light") return "system";
      return "dark";
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
