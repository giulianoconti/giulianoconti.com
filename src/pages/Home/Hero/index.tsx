import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "../../../contexts/LocaleContext";
import { useLiteMode } from "../../../contexts/LiteModeContext";
import { getCvAssetByLocale } from "../../../utils/constants";
import { trackCvDownload } from "../../../utils/analytics";
import Terminal, { SUGGESTED, type TerminalHandle } from "./Terminal";
import "./styles.scss";

const Laptop = lazy(() => import("./Laptop"));

// The 3D laptop needs a mouse and room: touch devices and small screens get
// the same terminal flat, where the on-screen keyboard behaves.
const DESKTOP_QUERY = "(min-width: 1024px) and (pointer: fine)";

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

// Mounts the 3D laptop only after the page has loaded and the browser is idle,
// so three.js never competes with the content for the first paint.
function useDeferredMount(enabled: boolean) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (!enabled || mounted) return;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    const mount = () => setMounted(true);
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function")
        idleId = window.requestIdleCallback(mount, { timeout: 1500 });
      else timeoutId = window.setTimeout(mount, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [enabled, mounted]);
  return mounted;
}

export default function Hero() {
  const { t, locale } = useLocale();
  const { liteMode } = useLiteMode();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const use3D = isDesktop && !liteMode;
  const laptopMounted = useDeferredMount(use3D);
  const [laptopReady, setLaptopReady] = useState(false);
  // Leaving 3D (lite mode, narrow window) unmounts the canvas: fade it in
  // again next time.
  const [prevUse3D, setPrevUse3D] = useState(use3D);
  if (use3D !== prevUse3D) {
    setPrevUse3D(use3D);
    setLaptopReady(false);
  }
  const terminalRef = useRef<TerminalHandle>(null);
  // A chip clicked while the laptop is still loading runs once it is there.
  const queuedRef = useRef<string | null>(null);
  const run = useCallback((cmd: string) => {
    if (terminalRef.current) terminalRef.current.run(cmd);
    else queuedRef.current = cmd;
  }, []);
  const onLaptopReady = useCallback(() => {
    setLaptopReady(true);
    let tries = 0;
    const flush = () => {
      const cmd = queuedRef.current;
      if (!cmd) return;
      if (terminalRef.current) {
        queuedRef.current = null;
        terminalRef.current.run(cmd);
      } else if (++tries < 30) requestAnimationFrame(flush);
    };
    flush();
  }, []);

  return (
    <section className="hero" id="home">
      <div className="hero_head">
        <p className="hero_head_status">
          <span className="hero_head_status_dot" />
          {t.home.status}
          <span className="hero_head_status_sep" aria-hidden="true" />
          <span className="hero_head_status_muted">{t.home.remote}</span>
        </p>
        <h1 className="hero_head_title">{t.home.title}</h1>
        <h2 className="hero_head_subtitle">{t.home.subheader}</h2>
      </div>

      <div className={`hero_terminal${use3D ? "" : " hero_terminal--flat"}`}>
        <p className="hero_terminal_caption">{t.terminal.caption}</p>

        {use3D ? (
          <div className={`hero_terminal_stage${laptopReady ? " hero_terminal_stage--ready" : ""}`}>
            {laptopMounted && (
              <Suspense fallback={null}>
                <Laptop locale={locale} terminalRef={terminalRef} onReady={onLaptopReady} />
              </Suspense>
            )}
          </div>
        ) : (
          <div className="hero_terminal_flat">
            <Terminal locale={locale} ref={terminalRef} />
          </div>
        )}

        <div className="hero_terminal_chips">
          {SUGGESTED.map(cmd => (
            <button
              className={`hero_terminal_chips_chip${cmd === "cv" ? " hero_terminal_chips_chip--accent" : ""}`}
              key={cmd}
              type="button"
              // Keep focus in the terminal: otherwise the click blurs the prompt
              // and the camera zooms out and back in.
              onMouseDown={e => e.preventDefault()}
              onClick={() => run(cmd)}
            >
              {cmd === "cv" ? "cv ↓" : cmd}
            </button>
          ))}
        </div>

        <p className="hero_terminal_pdf">
          {t.terminal.pdfPre}{" "}
          <a
            href={getCvAssetByLocale(locale)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackCvDownload("link")}
          >
            {t.terminal.pdfLink} ↓
          </a>
        </p>
      </div>
    </section>
  );
}
