import type { Locale } from "../contexts/LocaleContext.tsx";

export const SOCIAL_LINKEDIN_URL = "https://www.linkedin.com/in/giulianoconti";
export const SOCIAL_GITHUB_URL = "https://github.com/giulianoconti";
export const SOCIAL_MAIL = "giuliconti1@gmail.com";

export const WORMHOLESCAN_WEBSITE_URL = "https://wormholescan.io";
export const PORTALBRIDGE_WEBSITE_URL = "https://portalbridge.com";
export const XLABS_WEBSITE_URL = "https://xlabs.xyz";
export const CLINIS_WEBSITE_URL = "https://clinis.com.ar";
export const MATI_WEBSITE_URL = "https://estudiojuridicorrg.com.ar";
export const GIANE_WEBSITE_URL = "https://kinegiane.com.ar";
export const PORTALHQ_WEBSITE_URL = "https://www.portalhq.io";
export const UWIGO_WEBSITE_URL = "https://app.uwigo.com";
export const MERCAT_WEBSITE_URL = "https://mercat.food";
export const PROTELAB_WEBSITE_URL = "https://protelab.com.ar";

export function getCvAssetByLocale(locale: Locale) {
  return `/assets/Giuliano_Conti_CV-${locale}.pdf`;
}
