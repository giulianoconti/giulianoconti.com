import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";

export type Theme = "dark" | "light";

type ThemeContextValue = {
  theme: Theme;
  /** `origin`: where the new theme spreads from (the toggle's center). */
  toggleTheme: (origin?: { x: number; y: number }) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem("theme") : null;
    return stored === "light" || stored === "dark" ? stored : "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const transition = useRef<ViewTransition | null>(null);
  const toggleTheme = useCallback((origin?: { x: number; y: number }) => {
    // Read the theme when the change is applied, not when clicked: with a
    // view transition that happens later, and a second click in between
    // would otherwise toggle to the same theme again.
    const apply = () => {
      const next: Theme = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      flushSync(() => setTheme(next));
      document.documentElement.setAttribute("data-theme", next);
    };
    // Finish any reveal still running before starting the next one.
    transition.current?.skipTransition();
    if (
      !origin ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      apply();
      return;
    }
    // The new theme grows as a circle from the toggle until it covers the
    // farthest corner of the screen.
    const { x, y } = origin;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(apply);
    transition.current = t;
    t.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      // Skipped by a quicker click: the theme still changed, just no reveal.
      .catch(() => {});
    const done = () => {
      if (transition.current === t) transition.current = null;
    };
    t.finished.then(done, done);
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
