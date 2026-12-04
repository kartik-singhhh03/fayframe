import { CONSENT_STORAGE_KEY, CONSENT_VERSION } from "./config";

export type ConsentCategories = {
  analytics: boolean;
  advertising: boolean;
};

export type ConsentRecord = ConsentCategories & {
  version: number;
  updatedAt: string;
  /** true once the visitor has made an explicit choice */
  decided: boolean;
};

export const DEFAULT_CONSENT: ConsentRecord = {
  analytics: false,
  advertising: false,
  version: CONSENT_VERSION,
  updatedAt: "",
  decided: false,
};

export function readConsent(): ConsentRecord {
  if (typeof window === "undefined") return { ...DEFAULT_CONSENT };
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONSENT };
    const parsed = JSON.parse(raw) as Partial<ConsentRecord>;
    const version =
      typeof parsed.version === "number" ? parsed.version : CONSENT_VERSION;
    // Material policy change → re-prompt
    if (version !== CONSENT_VERSION) {
      return { ...DEFAULT_CONSENT };
    }
    return {
      analytics: parsed.analytics === true,
      advertising: parsed.advertising === true,
      version,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      decided: parsed.decided === true,
    };
  } catch {
    return { ...DEFAULT_CONSENT };
  }
}

export function writeConsent(
  categories: ConsentCategories & { decided?: boolean }
): ConsentRecord {
  const record: ConsentRecord = {
    analytics: categories.analytics === true,
    // Advertising never auto-enabled with analytics
    advertising: categories.advertising === true,
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    decided: categories.decided !== false,
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    window.dispatchEvent(
      new CustomEvent("ff-consent-changed", { detail: record })
    );
  }
  return record;
}

export type GtagConsentState = {
  analytics_storage: "granted" | "denied";
  ad_storage: "granted" | "denied";
  ad_user_data: "granted" | "denied";
  ad_personalization: "granted" | "denied";
};

export function toGtagConsent(record: ConsentRecord): GtagConsentState {
  const analytics = record.analytics === true;
  const advertising = record.advertising === true;
  return {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: advertising ? "granted" : "denied",
    ad_user_data: advertising ? "granted" : "denied",
    ad_personalization: advertising ? "granted" : "denied",
  };
}
