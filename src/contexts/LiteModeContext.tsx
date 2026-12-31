import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

type LiteModeContextValue = {
  liteMode: boolean;
  toggleLiteMode: () => void;
};

const LiteModeContext = createContext<LiteModeContextValue>({
  liteMode: false,
  toggleLiteMode: () => {},
});

// Only an explicit choice (the navbar toggle) is stored. Without one, lite
// mode is decided per visit from the device, so a later visit on a better
// device still gets the 3D scene.
const PREF_KEY = "liteModePref";
const LEGACY_KEY = "liteMode";

type NavigatorHints = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
  deviceMemory?: number;
};

function shouldAutoLite(): boolean {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;

  const nav = navigator as NavigatorHints;
  if (nav.connection?.saveData) return true;
  if (nav.connection?.effectiveType && /2g|3g/.test(nav.connection.effectiveType)) return true;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return true;
  if (nav.hardwareConcurrency && nav.hardwareConcurrency < 4) return true;

  try {
    const canvas = document.createElement("canvas");
    if (!(canvas.getContext("webgl2") || canvas.getContext("webgl"))) return true;
  } catch {
    return true;
  }
  return false;
}

function getInitialLiteMode(): boolean {
  if (typeof window === "undefined") return false;
  localStorage.removeItem(LEGACY_KEY);
  const pref = localStorage.getItem(PREF_KEY);
  if (pref === "true" || pref === "false") return pref === "true";
  return shouldAutoLite();
}

export function LiteModeProvider({ children }: { children: ReactNode }) {
  const [liteMode, setLiteMode] = useState<boolean>(getInitialLiteMode);

  useEffect(() => {
    document.documentElement.setAttribute("data-lite", liteMode ? "true" : "false");
  }, [liteMode]);

  const toggleLiteMode = useCallback(() => {
    setLiteMode(v => {
      localStorage.setItem(PREF_KEY, String(!v));
      return !v;
    });
  }, []);

  return <LiteModeContext.Provider value={{ liteMode, toggleLiteMode }}>{children}</LiteModeContext.Provider>;
}

export function useLiteMode() {
  return useContext(LiteModeContext);
}
