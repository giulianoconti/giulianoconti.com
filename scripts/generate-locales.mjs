import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const dist = resolve(process.cwd(), "dist");

const locales = {
  es: {
    htmlLang: "es-AR",
    title: "Giuliano Conti - Ingeniero de Software",
    description:
      "Ingeniero de Software en Gleni, en Resistencia, Argentina. Construyo apps web, mobile y SDKs con React, Next.js y React Native.",
    ogDescription:
      "Ingeniero de Software con React, Next.js y React Native: SDKs de wallets, un ERP contable y apps web. Explorá mi experiencia desde una terminal.",
    ogImage: "https://giulianoconti.com/assets/og-image-es.jpg",
    ogLocale: "es_AR",
    ogAlt: "Giuliano Conti - Ingeniero de Software: vista previa del portfolio",
    jobTitle: "Ingeniero de Software",
    jsonLdDescription:
      "Ingeniero de Software en Gleni, en Resistencia, Argentina. Construyo apps web, mobile y SDKs con React, Next.js y React Native.",
  },
  pt: {
    htmlLang: "pt-BR",
    title: "Giuliano Conti - Engenheiro de Software",
    description:
      "Engenheiro de Software na Gleni, em Resistência, Argentina. Construo apps web, mobile e SDKs com React, Next.js e React Native.",
    ogDescription:
      "Engenheiro de Software com React, Next.js e React Native: SDKs de wallets, um ERP contábil e apps web. Explore minha experiência a partir de um terminal.",
    ogImage: "https://giulianoconti.com/assets/og-image-pt.jpg",
    ogLocale: "pt_BR",
    ogAlt: "Giuliano Conti - Engenheiro de Software — prévia do portfólio",
    jobTitle: "Engenheiro de Software",
    jsonLdDescription:
      "Engenheiro de Software na Gleni, em Resistência, Argentina. Construo apps web, mobile e SDKs com React, Next.js e React Native.",
  },
};

const base = readFileSync(resolve(dist, "index.html"), "utf-8");

for (const [lang, m] of Object.entries(locales)) {
  let html = base;

  const pageUrl = `https://giulianoconti.com/?lang=${lang}`;

  // Tags may be split over several lines by Prettier, hence \s+ between
  // attributes. Every replacement must match: a silent miss would ship the
  // English text in a localized page.
  const set = (pattern, value) => {
    if (!pattern.test(html)) throw new Error(`generate-locales: no match for ${pattern} (${lang})`);
    html = html.replace(pattern, `$1${value}`);
  };
  const meta = (attr, key, value) => set(new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*`), value);

  set(/(<html[^>]*lang=")[^"]*/, m.htmlLang);
  // Self-referencing canonical/URLs so Google indexes each locale separately (hreflang requires it)
  set(/(<link\s+rel="canonical"\s+href=")[^"]*/, pageUrl);
  set(/(<title>)[^<]*/, m.title);
  meta("property", "og:url", pageUrl);
  meta("name", "twitter:url", pageUrl);
  meta("name", "description", m.description);
  meta("property", "og:title", m.title);
  meta("property", "og:description", m.ogDescription);
  meta("property", "og:image", m.ogImage);
  meta("property", "og:image:alt", m.ogAlt);
  meta("property", "og:locale", m.ogLocale);
  meta("name", "twitter:title", m.title);
  meta("name", "twitter:description", m.ogDescription);
  meta("name", "twitter:image", m.ogImage);
  meta("name", "twitter:image:alt", m.ogAlt);
  // JSON-LD
  set(/("jobTitle": ")[^"]*/, m.jobTitle);
  set(/("description": ")[^"]*Resistencia[^"]*/, m.jsonLdDescription);
  set(/("image": "https:\/\/giulianoconti\.com\/assets\/og-image)[^"]*/, `-${lang}.jpg`);

  writeFileSync(resolve(dist, `index-${lang}.html`), html);
  console.log(`✓ dist/index-${lang}.html`);
}

console.log("✓ locale HTML files generated");
