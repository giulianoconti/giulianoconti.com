import { Locale, useLocale } from "../../../contexts/LocaleContext";
import { useTheme } from "../../../contexts/ThemeContext";
import { useLiteMode } from "../../../contexts/LiteModeContext";
import { trackLanguageChange, trackSocialClick } from "../../../utils/analytics";
import { getCvAssetByLocale, SOCIAL_GITHUB_URL, SOCIAL_LINKEDIN_URL, SOCIAL_MAIL } from "../../../utils/constants";
import { CurriculumIcon, GithubIcon, LinkedInIcon, MailIcon, RayIcon, SunIcon, ZapIcon } from "../../../icons";
import "./styles.scss";

const LANGS: [Locale, string][] = [
  ["en", "English"],
  ["es", "Español"],
  ["pt", "Português"],
];

export default function Navbar() {
  const { locale, setLocale, t } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const { liteMode, toggleLiteMode } = useLiteMode();

  const setLang = (lang: Locale) => () => {
    setLocale(lang);
    trackLanguageChange(lang);
  };

  return (
    <nav className="nav">
      <div className="nav_inner">
        <a href={locale === "en" ? "/" : `/?lang=${locale}`} className="nav_inner_logo">
          <img
            alt="Giuliano Conti"
            className="nav_inner_logo_img"
            src={theme === "light" ? "/assets/favicon_light.svg" : "/assets/favicon_dark.svg"}
            height={32}
            width={32}
          />
        </a>

        {/* Contact lives here, so the page fits in one screen without a footer. */}
        <div className="nav_social">
          {[
            { id: "linkedin", label: "LinkedIn", href: SOCIAL_LINKEDIN_URL, icon: <LinkedInIcon /> },
            { id: "github", label: "GitHub", href: SOCIAL_GITHUB_URL, icon: <GithubIcon /> },
            { id: "mail", label: "Email", href: `mailto:${SOCIAL_MAIL}`, icon: <MailIcon /> },
            { id: "cv", label: "CV", href: getCvAssetByLocale(locale), icon: <CurriculumIcon /> },
          ].map(({ id, label, href, icon }) => (
            <a
              key={id}
              className="nav_social_link nav_tooltip"
              href={href}
              {...(id === "mail" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
              aria-label={label}
              data-tooltip={label}
              onClick={() => trackSocialClick(id, "nav")}
            >
              {icon}
            </a>
          ))}
        </div>

        <div className="nav_right">
          <button
            className="nav_theme nav_tooltip"
            onClick={e => {
              const r = e.currentTarget.getBoundingClientRect();
              toggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
            aria-label={theme === "dark" ? t.nav.tooltipLight : t.nav.tooltipDark}
            data-tooltip={theme === "dark" ? t.nav.tooltipLight : t.nav.tooltipDark}
            type="button"
          >
            {theme === "dark" ? <SunIcon /> : <RayIcon />}
          </button>

          <div className="nav_lang">
            {LANGS.map(([code, name]) => (
              <button
                key={code}
                aria-current={locale === code ? "true" : undefined}
                // Starts with the visible text, so voice control ("click EN")
                // still finds it.
                aria-label={`${code.toUpperCase()}, ${name}`}
                className={`nav_lang_link ${locale === code ? "nav_lang_current" : ""}`}
                lang={code}
                onClick={setLang(code)}
                type="button"
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            className={`nav_lite nav_tooltip${liteMode ? " nav_lite--active" : ""}`}
            onClick={toggleLiteMode}
            aria-label={liteMode ? t.nav.tooltipLiteOff : t.nav.tooltipLiteOn}
            aria-pressed={liteMode}
            data-tooltip={liteMode ? t.nav.tooltipLiteOff : t.nav.tooltipLiteOn}
            type="button"
          >
            <ZapIcon width={16} height={16} />
          </button>
        </div>
      </div>
    </nav>
  );
}
