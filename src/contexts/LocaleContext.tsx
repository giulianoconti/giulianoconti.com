import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

export type Locale = "en" | "es" | "pt";

type Translations = {
  nav: {
    tooltipLight: string;
    tooltipDark: string;
    tooltipLiteOn: string;
    tooltipLiteOff: string;
  };
  home: {
    subheader: string;
    title: string;
    status: string;
    remote: string;
    tagline: string;
  };
  experience: {
    wormholescanDesc: string;
    portalDesc: string;
    xlabsDesc: string;
    xlabsRole: string;
    xlabsDate: string;
    freelancerJobRole: string;
    freelancerJobDate: string;
    clinisDesc: string;
    landingsDesc: string;
    protelabDesc: string;
    gleniRole: string;
    gleniDate: string;
    mercatDesc: string;
    portalhqDesc: string;
    uwigoDesc: string;
  };
  terminal: {
    caption: string;
    pdfPre: string;
    pdfLink: string;
    welcome: string;
    help: Record<"whoami" | "about" | "experience" | "projects" | "skills" | "contact" | "cv" | "clear", string>;
    about: string[];
    location: string;
    languages: string;
    cvPrompt: string;
    cvDone: string;
    cvCancel: string;
    notFound: string;
    tryHelp: string;
    explorer: string;
    dealership: string;
    adminPanel: string;
    bridge: string;
    landing: string;
    styling: string;
    tools: string;
    copy: string;
    copied: string;
  };
};

const translations: Record<Locale, Translations> = {
  en: {
    nav: {
      tooltipLight: "Light mode",
      tooltipDark: "Dark mode",
      tooltipLiteOn: "Enable lite mode",
      tooltipLiteOff: "Disable lite mode",
    },
    home: {
      subheader: "Software Engineer",
      title: "Giuliano Conti",
      status: "Open to new roles",
      remote: "Remote · UTC−3",
      tagline: "I build web and mobile apps and SDKs with React, Next.js and React Native.",
    },
    experience: {
      wormholescanDesc:
        "Co-built WormholeScan's UI, a cross-chain explorer for millions of transactions and analytics.",
      portalDesc: "Improved the reliability of Portal Bridge by testing cross-chain transactions and fixing bugs.",
      xlabsDesc:
        "Built the xLabs website for staking (e.g. SOL), collaborating on improving its features and interface.",
      xlabsRole: "Frontend Engineer",
      xlabsDate: "2023 - 2026",
      freelancerJobRole: "Software Engineer",
      freelancerJobDate: "2026",
      clinisDesc:
        "Built a catalog website for used and new vehicles for sale, boosting the dealer's visibility and sales.",
      landingsDesc:
        "Static sites for local professionals: instant loading, local SEO and bookings straight via WhatsApp.",
      protelabDesc:
        "Built ProteLab's online store for sports supplements, with Mercado Pago checkout and an admin panel.",
      gleniRole: "Software Engineer",
      gleniDate: "2026 - Present",
      mercatDesc: "Migrated Mercat's admin panel to TypeScript, adding role-based permissions and 7.5x faster deploys.",
      portalhqDesc: "Maintaining Portal's React Native and Web wallet SDKs: MPC signing, passkeys and on/off-ramps.",
      uwigoDesc: "Modernizing UWIGO, a Chilean accounting ERP: Django REST API and a new Next.js frontend.",
    },
    terminal: {
      caption: "Type help to look around, or pick a command below.",
      pdfPre: "Just want the CV?",
      pdfLink: "Download the PDF",
      welcome: "Welcome. Type help to see what you can do.",
      help: {
        whoami: "who is behind this terminal",
        about: "a short intro",
        experience: "where I've worked and what I built",
        projects: "live projects you can open",
        skills: "the stack I work with",
        contact: "how to reach me",
        cv: "download my CV as PDF",
        clear: "clear the screen",
      },
      about: [
        "3+ years building web and mobile apps and SDKs with React, Next.js and React Native.",
        "Today I maintain Portal's wallet SDKs at Gleni: MPC signing, passkeys and on/off-ramps.",
      ],
      location: "Resistencia, Argentina · remote",
      languages: "Spanish (native) · English · Portuguese",
      cvPrompt: "Download",
      cvDone: "printing a copy for you",
      cvCancel: "Cancelled.",
      notFound: "command not found",
      tryHelp: "Type help to see the available commands.",
      explorer: "Cross-chain explorer",
      dealership: "Car dealership",
      adminPanel: "Admin panel",
      bridge: "Cross-chain bridge",
      landing: "Landing · local SEO",
      styling: "Styling",
      tools: "Tools",
      copy: "copy",
      copied: "copied ✓",
    },
  },
  es: {
    nav: {
      tooltipLight: "Modo claro",
      tooltipDark: "Modo oscuro",
      tooltipLiteOn: "Activar modo lite",
      tooltipLiteOff: "Desactivar modo lite",
    },
    home: {
      subheader: "Ingeniero de Software",
      title: "Giuliano Conti",
      status: "Abierto a propuestas",
      remote: "Remoto · UTC−3",
      tagline: "Construyo apps web, mobile y SDKs con React, Next.js y React Native.",
    },
    experience: {
      wormholescanDesc: "Co-desarrollé la UI del explorador WormholeScan: millones de transacciones y métricas.",
      portalDesc: "Mejoré la confiabilidad de Portal Bridge testeando transacciones cross-chain y corrigiendo errores.",
      xlabsDesc: "Desarrollé la web de staking de xLabs (ej. SOL), mejorando sus funcionalidades y su interfaz.",
      xlabsRole: "Ingeniero Frontend",
      xlabsDate: "2023 - 2026",
      freelancerJobRole: "Ingeniero de Software",
      freelancerJobDate: "2026",
      clinisDesc: "Creé un catálogo web de vehículos usados y 0km a la venta, generando mayor visibilidad y ventas.",
      landingsDesc: "Sitios estáticos para profesionales locales: carga instantánea, SEO local y turnos por WhatsApp.",
      protelabDesc: "Creé la tienda online de suplementos de ProteLab, con pagos por Mercado Pago y panel de admin.",
      gleniRole: "Ingeniero de Software",
      gleniDate: "2026 - Presente",
      mercatDesc: "Migré el panel admin de Mercat a TypeScript, con permisos por rol y deploys 7,5x más rápidos.",
      portalhqDesc: "Mantengo los SDKs de wallet de Portal (React Native y Web): firma MPC, passkeys y on/off-ramps.",
      uwigoDesc: "Modernizo UWIGO, un ERP contable chileno: backend Django a API REST y nuevo front en Next.js.",
    },
    terminal: {
      caption: "Escribí help para explorar, o elegí un comando abajo.",
      pdfPre: "¿Solo querés el CV?",
      pdfLink: "Descargá el PDF",
      welcome: "Bienvenido. Escribí help para ver qué podés hacer.",
      help: {
        whoami: "quién está detrás de esta terminal",
        about: "una presentación corta",
        experience: "dónde trabajé y qué construí",
        projects: "proyectos en producción para abrir",
        skills: "el stack con el que trabajo",
        contact: "cómo contactarme",
        cv: "descargar mi CV en PDF",
        clear: "limpiar la pantalla",
      },
      about: [
        "+3 años construyendo apps web, mobile y SDKs con React, Next.js y React Native.",
        "Hoy mantengo los SDKs de wallet de Portal en Gleni: firma MPC, passkeys y on/off-ramps.",
      ],
      location: "Resistencia, Argentina · remoto",
      languages: "Español (nativo) · Inglés · Portugués",
      cvPrompt: "¿Descargar",
      cvDone: "imprimiendo una copia para vos",
      cvCancel: "Cancelado.",
      notFound: "comando no encontrado",
      tryHelp: "Escribí help para ver los comandos disponibles.",
      explorer: "Explorador cross-chain",
      dealership: "Concesionaria",
      adminPanel: "Panel admin",
      bridge: "Bridge cross-chain",
      landing: "Landing · SEO local",
      styling: "Estilos",
      tools: "Herramientas",
      copy: "copiar",
      copied: "copiado ✓",
    },
  },
  pt: {
    nav: {
      tooltipLight: "Modo claro",
      tooltipDark: "Modo escuro",
      tooltipLiteOn: "Ativar modo lite",
      tooltipLiteOff: "Desativar modo lite",
    },
    home: {
      subheader: "Engenheiro de Software",
      title: "Giuliano Conti",
      status: "Aberto a propostas",
      remote: "Remoto · UTC−3",
      tagline: "Construo apps web, mobile e SDKs com React, Next.js e React Native.",
    },
    experience: {
      wormholescanDesc: "Co-desenvolvi a UI do WormholeScan, explorador de milhões de transações e análises.",
      portalDesc: "Melhorei a confiabilidade do Portal Bridge testando transações cross-chain e corrigindo erros.",
      xlabsDesc: "Desenvolvi o site de staking da xLabs (ex. SOL), melhorando suas funcionalidades e a interface.",
      xlabsRole: "Engenheiro Frontend",
      xlabsDate: "2023 - 2026",
      freelancerJobRole: "Engenheiro de Software",
      freelancerJobDate: "2026",
      clinisDesc: "Criei um catálogo web de veículos usados e 0km à venda, gerando maior visibilidade e vendas.",
      landingsDesc: "Sites estáticos para profissionais: carga instantânea, SEO local e agendamentos por WhatsApp.",
      protelabDesc: "Criei a loja online de suplementos da ProteLab, com pagamentos via Mercado Pago e painel admin.",
      gleniRole: "Engenheiro de Software",
      gleniDate: "2026 - Presente",
      mercatDesc: "Migrei o painel admin da Mercat para TypeScript, com permissões e deploys 7,5x mais rápidos.",
      portalhqDesc:
        "Mantenho os SDKs de wallet da Portal (React Native e Web): assinatura MPC, passkeys e on/off-ramps.",
      uwigoDesc: "Modernizo o UWIGO, um ERP contábil chileno: backend Django em API REST e novo front em Next.js.",
    },
    terminal: {
      caption: "Digite help para explorar, ou escolha um comando abaixo.",
      pdfPre: "Só quer o CV?",
      pdfLink: "Baixe o PDF",
      welcome: "Bem-vindo. Digite help para ver o que você pode fazer.",
      help: {
        whoami: "quem está por trás deste terminal",
        about: "uma apresentação curta",
        experience: "onde trabalhei e o que construí",
        projects: "projetos no ar para abrir",
        skills: "o stack com que trabalho",
        contact: "como falar comigo",
        cv: "baixar meu CV em PDF",
        clear: "limpar a tela",
      },
      about: [
        "+3 anos construindo apps web, mobile e SDKs com React, Next.js e React Native.",
        "Hoje mantenho os SDKs de wallet da Portal na Gleni: assinatura MPC, passkeys e on/off-ramps.",
      ],
      location: "Resistencia, Argentina · remoto",
      languages: "Espanhol (nativo) · Inglês · Português",
      cvPrompt: "Baixar",
      cvDone: "imprimindo uma cópia para você",
      cvCancel: "Cancelado.",
      notFound: "comando não encontrado",
      tryHelp: "Digite help para ver os comandos disponíveis.",
      explorer: "Explorador cross-chain",
      dealership: "Concessionária",
      adminPanel: "Painel admin",
      bridge: "Bridge cross-chain",
      landing: "Landing · SEO local",
      styling: "Estilos",
      tools: "Ferramentas",
      copy: "copiar",
      copied: "copiado ✓",
    },
  },
};

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translations;
};

const LOCALE_PARAM = "lang";
const DEFAULT_LOCALE: Locale = "en";
const VALID_LOCALES: Locale[] = ["en", "es", "pt"];
const HTML_LANG: Record<Locale, string> = { en: "en", es: "es-AR", pt: "pt-BR" };

function getLocaleFromUrl(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const lang = new URLSearchParams(window.location.search).get(LOCALE_PARAM)?.toLowerCase();
  return VALID_LOCALES.includes(lang as Locale) ? (lang as Locale) : DEFAULT_LOCALE;
}

function setLocaleInUrl(locale: Locale) {
  const url = new URL(window.location.href);
  if (locale === DEFAULT_LOCALE) {
    url.searchParams.delete(LOCALE_PARAM);
  } else {
    url.searchParams.set(LOCALE_PARAM, locale);
  }
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getLocaleFromUrl);
  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    setLocaleInUrl(next);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const rawLang = url.searchParams.get(LOCALE_PARAM);
    if (!rawLang) return;

    const normalizedLang = rawLang.toLowerCase();
    if (!VALID_LOCALES.includes(normalizedLang as Locale) || normalizedLang === DEFAULT_LOCALE) {
      url.searchParams.delete(LOCALE_PARAM);
    } else if (rawLang !== normalizedLang) {
      url.searchParams.set(LOCALE_PARAM, normalizedLang);
    } else {
      return;
    }

    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }, []);

  // Keep <html lang> and the tab title in sync on client-side switches (the
  // server only sets them on first load via the pre-rendered locale HTML).
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
    document.title = `Giuliano Conti - ${translations[locale].home.subheader}`;
  }, [locale]);

  const t = translations[locale];
  return <LocaleContext.Provider value={{ locale, setLocale, t }}>{children}</LocaleContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- context hook is used with LocaleProvider
export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider");
  return ctx;
}

// For trees rendered outside LocaleProvider (e.g. drei's <Html>, which mounts
// its children in a separate React root without the app's contexts).
// eslint-disable-next-line react-refresh/only-export-components -- plain helper next to the provider
export function getTranslations(locale: Locale): Translations {
  return translations[locale];
}
