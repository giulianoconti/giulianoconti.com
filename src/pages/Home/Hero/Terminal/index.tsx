import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { getTranslations, type Locale } from "../../../../contexts/LocaleContext";
import {
  CLINIS_WEBSITE_URL,
  MERCAT_WEBSITE_URL,
  PORTALBRIDGE_WEBSITE_URL,
  XLABS_WEBSITE_URL,
  getCvAssetByLocale,
  GIANE_WEBSITE_URL,
  MATI_WEBSITE_URL,
  PORTALHQ_WEBSITE_URL,
  PROTELAB_WEBSITE_URL,
  SOCIAL_GITHUB_URL,
  SOCIAL_LINKEDIN_URL,
  SOCIAL_MAIL,
  UWIGO_WEBSITE_URL,
  WORMHOLESCAN_WEBSITE_URL,
} from "../../../../utils/constants";
import { trackCommand, trackCvDownload } from "../../../../utils/analytics";
import "./styles.scss";

const COMMANDS = ["whoami", "about", "experience", "projects", "skills", "contact", "cv", "clear"] as const;
type Source = "typed" | "chip" | "intro";
const isCommand = (cmd: string) => cmd === "help" || (COMMANDS as readonly string[]).includes(cmd);
// Commands offered as buttons under the terminal (clear and whoami are
// discoverable through `help`).
export const SUGGESTED: string[] = ["help", "about", "experience", "projects", "skills", "contact", "cv"];

export type TerminalHandle = {
  run: (cmd: string) => void;
  focus: () => void;
  // A key clicked on the 3D keyboard: a character, Enter, Backspace or Tab.
  key: (code: string) => void;
};

type Entry = { id: number; kind: "cmd"; input: string } | { id: number; kind: "cv"; answer: "pending" | "yes" | "no" };

type Props = {
  locale: Locale;
  ref?: Ref<TerminalHandle>;
  onFocusChange?: (focused: boolean) => void;
  // Starts the intro (`whoami` typed by itself) once the terminal is visible.
  autoplay?: boolean;
};

const PROMPT_USER = "giuliano@portfolio";

const autocomplete = (input: string) =>
  input ? ["help", ...COMMANDS].find(c => c.startsWith(input.toLowerCase())) : undefined;
const TYPE_MS = 55;

function Prompt() {
  return (
    <span className="terminal_prompt">
      <span className="terminal_prompt_user">{PROMPT_USER}</span> ~ %{" "}
    </span>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="terminal_link"
      href={href}
      // mailto: opens the mail app; a new tab would stay blank.
      {...(href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
    </a>
  );
}

// Many recruiters use webmail, where mailto: links do nothing: offer a copy.
function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);
  return (
    <button
      type="button"
      className="terminal_copy"
      onMouseDown={e => e.preventDefault()}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => {},
        )
      }
    >
      [{copied ? done : label}]
    </button>
  );
}

export default function Terminal({ locale, ref, onFocusChange, autoplay = true }: Props) {
  const t = getTranslations(locale);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [value, setValueRaw] = useState("");
  const hasInputRef = useRef(false);
  hasInputRef.current = value.length > 0;
  // Caret position for keys that arrive without the prompt focused (with
  // focus the native input keeps its own caret, synced on focus/blur).
  const [cursor, setCursor] = useState(0);
  const cursorRef = useRef(0);
  cursorRef.current = cursor;
  const setValue = useCallback((next: string) => {
    setValueRaw(next);
    setCursor(next.length);
  }, []);
  const [busy, setBusyState] = useState(false);
  // Mirrored in a ref: timers scheduled earlier (the intro, a chip) must see
  // the current value, not the one from when they were scheduled.
  const busyRef = useRef(false);
  // A command asked for while busy (a chip clicked during the intro or
  // another command) runs as soon as the terminal is free.
  const queuedRef = useRef<{ cmd: string; source: Source } | null>(null);
  const setBusy = useCallback((b: boolean) => {
    busyRef.current = b;
    setBusyState(b);
    if (!b && queuedRef.current) {
      const next = queuedRef.current;
      queuedRef.current = null;
      window.setTimeout(() => typeAndRunRef.current(next.cmd, next.source), 250);
    }
  }, []);
  const [focused, setFocused] = useState(false);
  const [progress, setProgress] = useState(0);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const idRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);
  const playedRef = useRef(false);

  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => () => timersRef.current.forEach(id => window.clearTimeout(id)), []);

  const pendingCv = entries.some(e => e.kind === "cv" && e.answer === "pending");

  const downloadCv = useCallback(() => {
    trackCvDownload("terminal");
    setProgress(0);
    setBusy(true);
    const steps = 20;
    for (let i = 1; i <= steps; i++) later(() => setProgress(i / steps), i * 45);
    later(
      () => {
        const a = document.createElement("a");
        a.href = getCvAssetByLocale(locale);
        a.download = `Giuliano_Conti_CV-${locale}.pdf`;
        a.click();
        setBusy(false);
      },
      steps * 45 + 120,
    );
  }, [later, locale, setBusy]);

  // source: who ran it. The intro's automatic whoami is not tracked.
  const execute = useCallback(
    (raw: string, source: Source = "typed") => {
      const input = raw.trim();
      if (input) {
        historyRef.current.push(input);
        historyIndexRef.current = -1;
      }

      if (pendingCv) {
        // A chip clicked while [Y/n] waits cancels the prompt and still runs.
        const yes = source !== "chip" && (input === "" || /^y(es)?$|^s(i|í)?$/i.test(input));
        const answer = yes ? "yes" : "no";
        setEntries(list => list.map(e => (e.kind === "cv" && e.answer === "pending" ? { ...e, answer } : e)));
        if (yes) downloadCv();
        if (source !== "chip") return;
      }

      const cmd = input.toLowerCase();
      if (cmd && source !== "intro") trackCommand(isCommand(cmd) ? cmd : "unknown", source);
      if (cmd === "clear") {
        setEntries([]);
        return;
      }
      const next: Entry[] = [{ id: ++idRef.current, kind: "cmd", input }];
      if (cmd === "cv") next.push({ id: ++idRef.current, kind: "cv", answer: "pending" });
      setEntries(list => [...list, ...next]);
    },
    [downloadCv, pendingCv],
  );

  const executeRef = useRef(execute);
  useEffect(() => {
    executeRef.current = execute;
  }, [execute]);

  // Types a command character by character, then runs it: used by the intro
  // and by the suggestion buttons, so clicking reads like someone typing.
  const typeAndRun = useCallback(
    (cmd: string, source: Source) => {
      if (busyRef.current) {
        if (source !== "intro") queuedRef.current = { cmd, source };
        return;
      }
      setBusy(true);
      setValue("");
      [...cmd].forEach((_, i) => later(() => setValue(cmd.slice(0, i + 1)), (i + 1) * TYPE_MS));
      later(
        () => {
          setValue("");
          setBusy(false);
          executeRef.current(cmd, source);
        },
        (cmd.length + 1) * TYPE_MS + 120,
      );
    },
    [later, setBusy, setValue],
  );

  const typeAndRunRef = useRef(typeAndRun);
  useEffect(() => {
    typeAndRunRef.current = typeAndRun;
  }, [typeAndRun]);

  const focus = useCallback(() => inputRef.current?.focus({ preventScroll: true }), []);

  // Keys that arrive without the prompt focused: clicks on the 3D keyboard,
  // and typing while the terminal is on screen but not focused.
  const historyStep = useCallback(
    (dir: -1 | 1) => {
      const history = historyRef.current;
      if (!history.length) return;
      if (dir === -1) {
        const i = historyIndexRef.current === -1 ? history.length - 1 : Math.max(0, historyIndexRef.current - 1);
        historyIndexRef.current = i;
        setValue(history[i]);
      } else if (historyIndexRef.current !== -1) {
        const i = historyIndexRef.current + 1;
        historyIndexRef.current = i >= history.length ? -1 : i;
        setValue(i >= history.length ? "" : history[i]);
      }
    },
    [setValue],
  );

  // Keys that arrive without the prompt focused: clicks on the 3D keyboard,
  // and typing while the terminal is on screen but not focused. Edits apply
  // at the caret, like in a shell.
  const virtualKey = useCallback(
    (code: string) => {
      if (busy) return;
      const before = value.slice(0, cursor);
      const after = value.slice(cursor);
      const edit = (next: string, caret: number) => {
        setValueRaw(next);
        setCursor(caret);
      };
      switch (code) {
        case "Enter":
          execute(value);
          setValue("");
          break;
        case "Backspace":
          if (cursor > 0) edit(before.slice(0, -1) + after, cursor - 1);
          break;
        case "Delete":
          edit(before + after.slice(1), cursor);
          break;
        case "DeleteLine":
          edit(after, 0);
          break;
        case "DeleteWord": {
          const kept = before.replace(/\S*\s*$/, "");
          edit(kept + after, kept.length);
          break;
        }
        case "Tab": {
          const match = autocomplete(value);
          if (match) setValue(match);
          break;
        }
        case "ArrowLeft":
          setCursor(Math.max(0, cursor - 1));
          break;
        case "ArrowRight":
          setCursor(Math.min(value.length, cursor + 1));
          break;
        case "LineStart":
          setCursor(0);
          break;
        case "LineEnd":
          setCursor(value.length);
          break;
        case "WordLeft": {
          const i = before.replace(/\s+$/, "").search(/\S+$/);
          setCursor(i < 0 ? 0 : i);
          break;
        }
        case "WordRight": {
          const m = after.match(/^\s*\S+/);
          setCursor(cursor + (m ? m[0].length : after.length));
          break;
        }
        case "ArrowUp":
          historyStep(-1);
          break;
        case "ArrowDown":
          historyStep(1);
          break;
        default:
          if (code.length === 1) edit(before + code + after, cursor + 1);
      }
    },
    [busy, cursor, execute, historyStep, setValue, value],
  );

  useImperativeHandle(
    ref,
    () => ({
      run: cmd => {
        typeAndRun(cmd, "chip");
        // On touch screens focusing would pop up the keyboard for a click.
        if (window.matchMedia("(pointer: fine)").matches) focus();
      },
      focus,
      key: virtualKey,
    }),
    [focus, typeAndRun, virtualKey],
  );

  // Typing anywhere on the page goes to the terminal while it is visible,
  // without zooming in (so the 3D keys can be seen moving). Tab is left alone
  // for keyboard navigation, and so are shortcuts and other text fields.
  const visibleRef = useRef(false);
  useEffect(() => {
    if (!rootRef.current) return;
    const observer = new IntersectionObserver(([entry]) => (visibleRef.current = entry.isIntersecting), {
      threshold: 0.3,
    });
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onWindowKey = (e: globalThis.KeyboardEvent) => {
      if (focused || !visibleRef.current || e.defaultPrevented) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      // Line editing shortcuts, as in a real shell (a focused prompt already
      // gets the macOS ones natively).
      const shortcut =
        (e.metaKey && e.key === "Backspace") || (e.ctrlKey && e.key.toLowerCase() === "u")
          ? "DeleteLine"
          : e.altKey && e.key === "Backspace"
            ? "DeleteWord"
            : null;
      if (shortcut) {
        e.preventDefault();
        virtualKey(shortcut);
        return;
      }
      const arrows: Record<string, [plain: string, word: string, line: string]> = {
        ArrowLeft: ["ArrowLeft", "WordLeft", "LineStart"],
        ArrowRight: ["ArrowRight", "WordRight", "LineEnd"],
      };
      if (arrows[e.key] && !e.ctrlKey) {
        e.preventDefault();
        const [plain, word, line] = arrows[e.key];
        virtualKey(e.metaKey ? line : e.altKey ? word : plain);
        return;
      }
      // Option (Mac) and AltGr (Windows reports ctrl+alt) type characters
      // like @ # | [ ] on many layouts: let those through.
      const altGr = e.getModifierState("AltGraph");
      if (e.metaKey || (e.ctrlKey && !altGr)) return;
      if ((e.altKey || altGr) && e.key.length !== 1) return;
      // Tab completes what was typed; with an empty prompt it keeps moving
      // keyboard focus through the page.
      if (e.key === "Tab" && !e.shiftKey && hasInputRef.current) {
        e.preventDefault();
        virtualKey("Tab");
        return;
      }
      const named = ["Enter", "Backspace", "Delete", "ArrowUp", "ArrowDown", "Home", "End"];
      if (!named.includes(e.key) && e.key.length !== 1) return;
      // A focused button or link keeps its own Enter/Space behaviour.
      if ((e.key === "Enter" || e.key === " ") && target?.closest("button, a")) return;
      e.preventDefault();
      virtualKey(e.key === "Home" ? "LineStart" : e.key === "End" ? "LineEnd" : e.key);
    };
    window.addEventListener("keydown", onWindowKey);
    return () => window.removeEventListener("keydown", onWindowKey);
  }, [focused, virtualKey]);

  useEffect(() => {
    if (!autoplay || playedRef.current || !rootRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || playedRef.current) return;
        playedRef.current = true;
        observer.disconnect();
        later(() => {
          // Skip the intro if the visitor already typed or ran something.
          if (historyRef.current.length || hasInputRef.current) return;
          typeAndRunRef.current("whoami", "intro");
        }, 600);
      },
      { threshold: 0.5 },
    );
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [autoplay, later]);

  // Keep the latest output in view.
  useEffect(() => {
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [entries, progress, value]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Enter that confirms an IME composition is not a command.
    if (e.nativeEvent.isComposing) return;
    if (busy) {
      // Tab and Escape still work, so keyboard users can always leave.
      if (e.key === "Escape") inputRef.current?.blur();
      else if (e.key !== "Tab") e.preventDefault();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      execute(value);
      setValue("");
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      historyStep(e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "Tab" && !e.shiftKey && value) {
      // Only with something typed: an empty prompt lets Tab leave the
      // terminal, so keyboard users are never trapped in it.
      e.preventDefault();
      const match = autocomplete(value);
      if (match) setValue(match);
    } else if (e.key === "u" && e.ctrlKey) {
      e.preventDefault();
      setValue("");
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setEntries([]);
    } else if (e.key === "Escape") {
      inputRef.current?.blur();
    }
  };

  const output = (cmd: string): ReactNode => {
    switch (cmd) {
      case "":
        return null;
      case "help":
        return (
          <div className="terminal_grid">
            {COMMANDS.map(c => (
              <div className="terminal_grid_row" key={c}>
                <span className="terminal_accent">{c}</span>
                <span className="terminal_muted">{t.terminal.help[c]}</span>
              </div>
            ))}
          </div>
        );
      case "whoami":
        return (
          <>
            <p>
              {/* The role stays on one line: on phones "@ Gleni" wrapped alone. */}
              <span className="terminal_strong">Giuliano Conti</span> ·{" "}
              <span className="terminal_nowrap">{t.home.subheader} @ Gleni</span>
            </p>
            <p className="terminal_muted">{t.home.tagline}</p>
          </>
        );
      case "about":
        return (
          <>
            {t.terminal.about.map(line => (
              <p key={line}>{line}</p>
            ))}
            <p className="terminal_muted">{t.terminal.location}</p>
            <p className="terminal_muted">{t.terminal.languages}</p>
          </>
        );
      case "experience":
        return (
          <>
            {[
              [
                `${t.experience.gleniRole} · Gleni`,
                t.experience.gleniDate,
                [t.experience.portalhqDesc, t.experience.uwigoDesc, t.experience.mercatDesc],
              ],
              [
                `${t.experience.freelancerJobRole} · Freelance`,
                t.experience.freelancerJobDate,
                [t.experience.protelabDesc, t.experience.clinisDesc, t.experience.landingsDesc],
              ],
              [
                `${t.experience.xlabsRole} · xLabs`,
                t.experience.xlabsDate,
                [t.experience.wormholescanDesc, t.experience.portalDesc, t.experience.xlabsDesc],
              ],
            ].map(([role, date, items]) => (
              <div className="terminal_block" key={role as string}>
                <p className="terminal_spread">
                  <span className="terminal_strong">{role}</span>
                  <span className="terminal_muted">{date}</span>
                </p>
                {(items as string[]).map(item => (
                  <p className="terminal_bullet" key={item}>
                    {item}
                  </p>
                ))}
              </div>
            ))}
          </>
        );
      case "projects":
        return (
          <div className="terminal_grid">
            {[
              ["portalhq.io", PORTALHQ_WEBSITE_URL, "Wallet SDKs · React Native"],
              ["uwigo.com", UWIGO_WEBSITE_URL, "ERP · Next.js + Django"],
              ["mercat.food", MERCAT_WEBSITE_URL, `${t.terminal.adminPanel} · TypeScript`],
              ["wormholescan.io", WORMHOLESCAN_WEBSITE_URL, t.terminal.explorer],
              ["portalbridge.com", PORTALBRIDGE_WEBSITE_URL, t.terminal.bridge],
              ["xlabs.xyz", XLABS_WEBSITE_URL, "Staking · Web3"],
              ["protelab.com.ar", PROTELAB_WEBSITE_URL, "E-commerce · Mercado Pago"],
              ["clinis.com.ar", CLINIS_WEBSITE_URL, `${t.terminal.dealership} · Supabase`],
              ["kinegiane.com.ar", GIANE_WEBSITE_URL, t.terminal.landing],
              ["estudiojuridicorrg.com.ar", MATI_WEBSITE_URL, t.terminal.landing],
            ].map(([name, url, what]) => (
              <div className="terminal_grid_row" key={name}>
                <A href={url}>{name} ↗</A>
                <span className="terminal_muted">{what}</span>
              </div>
            ))}
          </div>
        );
      case "skills":
        return (
          <div className="terminal_grid">
            {[
              ["Frontend", "React, React Native, Next.js, TypeScript, JavaScript, Web3"],
              [t.terminal.styling, "CSS, Sass, Tailwind"],
              ["Backend", "Node.js, Python, Django REST Framework, Express, Supabase"],
              ["Testing", "Jest, Vitest, Playwright"],
              [t.terminal.tools, "Git, Docker, Vite, pnpm, Figma, Vercel"],
            ].map(([k, v]) => (
              <div className="terminal_grid_row" key={k}>
                <span className="terminal_accent">{k}</span>
                <span>{v}</span>
              </div>
            ))}
          </div>
        );
      case "contact":
        return (
          <div className="terminal_grid">
            <div className="terminal_grid_row">
              <span className="terminal_accent">Email</span>
              <span>
                <A href={`mailto:${SOCIAL_MAIL}`}>{SOCIAL_MAIL}</A>{" "}
                <CopyButton text={SOCIAL_MAIL} label={t.terminal.copy} done={t.terminal.copied} />
              </span>
            </div>
            <div className="terminal_grid_row">
              <span className="terminal_accent">LinkedIn</span>
              <A href={SOCIAL_LINKEDIN_URL}>linkedin.com/in/giulianoconti ↗</A>
            </div>
            <div className="terminal_grid_row">
              <span className="terminal_accent">GitHub</span>
              <A href={SOCIAL_GITHUB_URL}>github.com/giulianoconti ↗</A>
            </div>
          </div>
        );
      case "cv":
        return null;
      default:
        return (
          <>
            <p>
              zsh: {t.terminal.notFound}: {cmd}
            </p>
            <p className="terminal_muted">{t.terminal.tryHelp}</p>
          </>
        );
    }
  };

  const cvFile = `Giuliano_Conti_CV-${locale}.pdf`;
  const lastCvId = [...entries].reverse().find(e => e.kind === "cv")?.id;

  return (
    <div
      className="terminal"
      ref={rootRef}
      onMouseUp={() => {
        // Clicking anywhere focuses the prompt, unless the user is selecting text.
        if (!window.getSelection()?.toString()) focus();
      }}
    >
      <div className="terminal_bar">
        <span className="terminal_bar_dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="terminal_bar_title">giuliano — zsh</span>
      </div>

      <div className="terminal_body" ref={bodyRef} aria-live="polite">
        <p className="terminal_muted">{t.terminal.welcome}</p>

        {entries.map(entry =>
          entry.kind === "cmd" ? (
            <div className="terminal_entry" key={entry.id}>
              <p>
                <Prompt />
                {entry.input}
              </p>
              {output(entry.input.toLowerCase())}
            </div>
          ) : (
            <div className="terminal_entry" key={entry.id}>
              <p>
                {t.terminal.cvPrompt} <span className="terminal_file">{cvFile}</span>?{" "}
                <span className="terminal_muted">[Y/n]</span>
              </p>
              {entry.answer === "no" && <p className="terminal_muted">{t.terminal.cvCancel}</p>}
              {entry.answer === "yes" && (
                <>
                  <p className="terminal_progress">
                    <span className="terminal_progress_bar">
                      <span style={{ width: `${(entry.id === lastCvId ? progress : 1) * 100}%` }} />
                    </span>
                    {Math.round((entry.id === lastCvId ? progress : 1) * 100)}%
                  </p>
                  {(entry.id !== lastCvId || progress === 1) && (
                    <p>
                      <span className="terminal_accent">✓</span> <A href={getCvAssetByLocale(locale)}>{cvFile} ↗</A>{" "}
                      <span className="terminal_muted">· {t.terminal.cvDone}</span>
                    </p>
                  )}
                </>
              )}
            </div>
          ),
        )}

        <label className="terminal_input">
          {pendingCv ? <span className="terminal_muted">&gt; </span> : <Prompt />}
          <span className="terminal_input_field">
            <input
              ref={inputRef}
              value={value}
              onChange={e => {
                if (busy) return;
                setValueRaw(e.target.value);
                setCursor(e.target.selectionStart ?? e.target.value.length);
              }}
              onSelect={e => setCursor(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
              onKeyDown={onKeyDown}
              onFocus={e => {
                // Carry the caret over from typing without focus.
                e.target.setSelectionRange(cursorRef.current, cursorRef.current);
                setFocused(true);
                onFocusChange?.(true);
              }}
              onBlur={e => {
                setCursor(e.target.selectionStart ?? e.target.value.length);
                setFocused(false);
                // A click elsewhere inside the terminal blurs the prompt for an
                // instant before it is focused again: only report a blur (which
                // zooms the camera out) once focus has really left, and keep the
                // zoom while text in the terminal is selected.
                window.setTimeout(() => {
                  const root = rootRef.current;
                  if (!root || root.contains(document.activeElement)) return;
                  const selected = () => {
                    const selection = window.getSelection();
                    return !!selection && !selection.isCollapsed && root.contains(selection.anchorNode);
                  };
                  if (!selected()) {
                    onFocusChange?.(false);
                    return;
                  }
                  // Zoom is kept while text is selected: release it once the
                  // selection is gone and focus is still outside the terminal.
                  const check = () => {
                    if (selected()) return;
                    document.removeEventListener("selectionchange", check);
                    if (!root.contains(document.activeElement)) onFocusChange?.(false);
                  };
                  document.addEventListener("selectionchange", check);
                }, 150);
              }}
              aria-label="Terminal"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
            />
            {/* What you see is this mirror, not the (invisible) input: it wraps
                long lines like a real terminal and draws a block cursor, also
                when typing without focus (e.g. on the 3D keyboard). */}
            <span className="terminal_input_text" aria-hidden="true">
              {value.slice(0, cursor)}
              <span className={`terminal_cursor${focused ? " terminal_cursor--focused" : ""}`}>
                {value[cursor] ?? " "}
              </span>
              {value.slice(cursor + 1)}
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}
