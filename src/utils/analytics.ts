import type { Locale } from "../contexts/LocaleContext";

declare global {
  function gtag(...args: unknown[]): void;
}

function track(event: string, params: Record<string, string>): void {
  if (typeof gtag === "undefined") return;
  gtag("event", event, params);
}

export function trackLanguageChange(language: Locale): void {
  track("language_change", { language });
}

export function trackSocialClick(platform: string, location: "nav"): void {
  track("social_click", { platform, location });
}

// Only known command names are sent, never what the visitor typed.
export function trackCommand(command: string, source: "typed" | "chip"): void {
  track("terminal_command", { command, source });
}

export function trackCvDownload(source: "terminal" | "link"): void {
  track("cv_download", { source });
}
