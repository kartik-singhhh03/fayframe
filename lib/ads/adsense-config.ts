/**
 * Typed re-export of the shared AdSense config module.
 * Implementation lives in adsense-config.mjs (importable from Node tests).
 */

export type AdSenseEnvInput = {
  NEXT_PUBLIC_ADSENSE_ENABLED?: string;
  NEXT_PUBLIC_ADSENSE_CLIENT?: string;
  NEXT_PUBLIC_ADSENSE_SLOT?: string;
  NEXT_PUBLIC_ADSENSE_ACCOUNT?: string;
  NEXT_PUBLIC_ADSENSE_CMP_READY?: string;
};

export type AdSenseConfig = {
  enabledFlag: boolean;
  client: string | null;
  slot: string | null;
  account: string | null;
  cmpReady: boolean;
  canServeAds: boolean;
  canVerifySite: boolean;
  adsTxtPublisher: string | null;
};

export {
  ADSENSE_SITE_VERIFICATION_ACCOUNT,
  normalizeAdSenseClient,
  normalizeAdSenseSlot,
  toAdsTxtPublisher,
  parseAdSenseConfig,
  getAdSenseConfig,
} from "./adsense-config.mjs";
