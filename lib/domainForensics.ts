/**
 * lib/domainForensics.ts
 * Safe RDAP & Homograph Forensics Module.
 * Never opens, fetches, or resolves any user-submitted or AI-extracted URL.
 * Only queries the fixed public RDAP registry: https://rdap.org/domain/<rootDomain>
 */

export interface DomainForensicsEntry {
  domain: string;
  rootDomain: string;
  status: "ok" | "unavailable";
  ageDays?: number;
  registeredAt?: string;
  registrar?: string;
  isPunycode: boolean;
  isLookalike: boolean;
  matchedBrand?: string;
  note?: string;
}

const MAX_DOMAINS_PER_SCAN = 3;
const RDAP_TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const STRICT_HOSTNAME_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const MULTI_PART_SUFFIXES = new Set([
  "co.in",
  "org.in",
  "net.in",
  "gov.in",
  "ac.in",
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "com.au",
  "net.au",
  "org.au",
  "com.br",
  "com.sg",
  "co.jp",
]);

const BRAND_OFFICIAL_DOMAINS: Array<{
  tokens: string[];
  officialRoots: string[];
}> = [
  { tokens: ["paypal", "paypa1"], officialRoots: ["paypal.com", "paypal.me"] },
  { tokens: ["hdfc"], officialRoots: ["hdfcbank.com", "hdfc.com"] },
  { tokens: ["icici"], officialRoots: ["icicibank.com"] },
  { tokens: ["sbi"], officialRoots: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in"] },
  { tokens: ["axis"], officialRoots: ["axisbank.com"] },
  { tokens: ["paytm"], officialRoots: ["paytm.com", "paytm.in"] },
  { tokens: ["phonepe"], officialRoots: ["phonepe.com"] },
  { tokens: ["gpay"], officialRoots: ["google.com", "pay.google.com"] },
  { tokens: ["amazon"], officialRoots: ["amazon.com", "amazon.in", "amazon.co.uk"] },
  { tokens: ["dhl"], officialRoots: ["dhl.com", "dhl.de", "dhl.co.uk"] },
  { tokens: ["fedex"], officialRoots: ["fedex.com"] },
  { tokens: ["usps"], officialRoots: ["usps.com"] },
  { tokens: ["apple"], officialRoots: ["apple.com", "icloud.com"] },
  { tokens: ["microsoft"], officialRoots: ["microsoft.com", "live.com", "outlook.com"] },
  { tokens: ["whatsapp"], officialRoots: ["whatsapp.com", "whatsapp.net"] },
  { tokens: ["rbi"], officialRoots: ["rbi.org.in"] },
  { tokens: ["cbi"], officialRoots: ["cbi.gov.in"] },
  { tokens: ["gov"], officialRoots: [] },
];

// In-memory 10-minute TTL cache keyed by rootDomain
const rdapCache = new Map<
  string,
  { expiresAt: number; entry: Omit<DomainForensicsEntry, "domain"> }
>();

export function clearDomainForensicsCache(): void {
  rdapCache.clear();
}

/**
 * Extracts a normalized hostname from a raw URL or domain string.
 * Strips protocol, credentials, port, path, query, fragment; lowercases; trims trailing dots.
 */
export function extractHostname(rawUrl: string): string | null {
  if (typeof rawUrl !== "string") return null;
  let cleaned = rawUrl.trim();
  if (!cleaned) return null;

  // Strip protocol
  cleaned = cleaned.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  // Strip path, query, fragment
  cleaned = cleaned.split(/[/?#]/)[0] ?? "";
  // Strip userinfo@
  if (cleaned.includes("@")) {
    cleaned = cleaned.split("@").pop() ?? "";
  }
  // Reject IPv6 bracket literals
  if (cleaned.startsWith("[") || cleaned.includes("]")) {
    return null;
  }
  // Strip :port
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx !== -1) {
    cleaned = cleaned.slice(0, colonIdx);
  }

  cleaned = cleaned.toLowerCase().replace(/\.+$/, "");
  if (!cleaned || cleaned.length > 253) return null;
  return cleaned;
}

/**
 * Returns true if the hostname is a private/reserved IP, localhost, .local, .internal, or bare IP literal.
 */
export function isBlockedHostname(hostname: string): boolean {
  if (!hostname) return true;
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".arpa")
  ) {
    return true;
  }
  if (IPV4_RE.test(hostname)) return true;
  if (hostname.includes(":")) return true; // IPv6 literal
  return false;
}

/**
 * Strictly validates an ASCII domain suitable for RDAP lookup.
 */
export function isValidPublicHostname(hostname: string): boolean {
  if (isBlockedHostname(hostname)) return false;
  if (hostname.length > 253) return false;
  if (!STRICT_HOSTNAME_RE.test(hostname)) return false;
  const labels = hostname.split(".");
  if (labels.some((l) => l.length === 0 || l.length > 63 || l.startsWith("-") || l.endsWith("-"))) {
    return false;
  }
  return true;
}

/**
 * Derives the registrable root domain, handling multi-part public suffixes.
 */
export function getRegistrableRootDomain(hostname: string): string {
  const parts = hostname.split(".").filter(Boolean);
  if (parts.length <= 2) return hostname;
  const lastTwo = parts.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

/**
 * Detects punycode labels (`xn--`) or non-ASCII / mixed-script confusable characters.
 */
export function detectPunycodeOrHomograph(hostname: string): boolean {
  const labels = hostname.split(".");
  if (labels.some((label) => label.startsWith("xn--"))) {
    return true;
  }
  // Non-ASCII characters (e.g. Cyrillic а, е, о, р, с)
  if (/[^\x00-\x7F]/.test(hostname)) {
    return true;
  }
  return false;
}

/**
 * Detects brand lookalike / typosquatting domains when the root domain is not official.
 */
export function detectBrandLookalike(
  hostname: string,
  rootDomain: string,
): { isLookalike: boolean; matchedBrand?: string } {
  for (const brand of BRAND_OFFICIAL_DOMAINS) {
    if (brand.officialRoots.includes(rootDomain)) {
      continue;
    }
    // Check "gov" only as a standalone label/prefix lookalike, not inside normal words
    for (const token of brand.tokens) {
      if (token === "gov") {
        // e.g. gov-in-verify.com or fake-gov.xyz (not .gov or .gov.in itself)
        if (
          !rootDomain.endsWith(".gov") &&
          !rootDomain.endsWith(".gov.in") &&
          !rootDomain.endsWith(".gov.uk") &&
          /(?:^|[.-])gov(?:[.-]|$)/i.test(hostname)
        ) {
          return { isLookalike: true, matchedBrand: "gov" };
        }
        continue;
      }

      if (hostname.includes(token)) {
        return { isLookalike: true, matchedBrand: token };
      }
    }
  }
  return { isLookalike: false };
}

function extractRegistrarFromRdap(rdapJson: unknown): string | undefined {
  if (!rdapJson || typeof rdapJson !== "object") return undefined;
  const entities = (rdapJson as { entities?: unknown[] }).entities;
  if (!Array.isArray(entities)) return undefined;

  for (const entity of entities) {
    if (!entity || typeof entity !== "object") continue;
    const roles = (entity as { roles?: unknown[] }).roles;
    if (!Array.isArray(roles) || !roles.includes("registrar")) continue;
    const vcard = (entity as { vcardArray?: unknown[] }).vcardArray;
    if (!Array.isArray(vcard) || !Array.isArray(vcard[1])) continue;
    for (const prop of vcard[1]) {
      if (Array.isArray(prop) && prop[0] === "fn" && typeof prop[3] === "string") {
        const fn = prop[3].trim();
        if (fn) return fn;
      }
    }
  }
  return undefined;
}

function extractRegistrationDateFromRdap(rdapJson: unknown): string | undefined {
  if (!rdapJson || typeof rdapJson !== "object") return undefined;
  const events = (rdapJson as { events?: unknown[] }).events;
  if (!Array.isArray(events)) return undefined;

  for (const ev of events) {
    if (!ev || typeof ev !== "object") continue;
    const action = (ev as { eventAction?: unknown }).eventAction;
    const date = (ev as { eventDate?: unknown }).eventDate;
    if (
      (action === "registration" || action === "created") &&
      typeof date === "string" &&
      !Number.isNaN(Date.parse(date))
    ) {
      return date;
    }
  }
  return undefined;
}

export interface InspectDomainsOptions {
  fetchImpl?: typeof fetch;
  nowMs?: number;
  bypassCache?: boolean;
}

/**
 * Inspects up to 3 unique registrable root domains using the public RDAP registry.
 * Never fetches suspect URLs; always fails soft on timeout/error.
 */
export async function inspectDomains(
  urls: string[],
  options: InspectDomainsOptions = {},
): Promise<DomainForensicsEntry[]> {
  if (!Array.isArray(urls) || urls.length === 0) return [];

  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();

  // Extract unique domains keyed by rootDomain (or raw hostname for non-ASCII homographs)
  const candidates: Array<{
    domain: string;
    rootDomain: string;
    isValidForRdap: boolean;
    isPunycode: boolean;
    isLookalike: boolean;
    matchedBrand?: string;
  }> = [];
  const seenKeys = new Set<string>();

  for (const rawUrl of urls) {
    const hostname = extractHostname(rawUrl);
    if (!hostname) continue;
    if (isBlockedHostname(hostname)) continue;

    const isPunycode = detectPunycodeOrHomograph(hostname);
    const isValidForRdap = isValidPublicHostname(hostname);
    const rootDomain = getRegistrableRootDomain(hostname);
    const dedupeKey = isValidForRdap ? rootDomain : hostname;

    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const lookalike = detectBrandLookalike(hostname, rootDomain);
    candidates.push({
      domain: hostname,
      rootDomain,
      isValidForRdap,
      isPunycode,
      isLookalike: lookalike.isLookalike,
      matchedBrand: lookalike.matchedBrand,
    });

    if (candidates.length >= MAX_DOMAINS_PER_SCAN) break;
  }

  if (candidates.length === 0) return [];

  const results = await Promise.all(
    candidates.map(async (c): Promise<DomainForensicsEntry> => {
      if (!c.isValidForRdap) {
        return {
          domain: c.domain,
          rootDomain: c.rootDomain,
          status: "unavailable",
          isPunycode: c.isPunycode,
          isLookalike: c.isLookalike,
          ...(c.matchedBrand ? { matchedBrand: c.matchedBrand } : {}),
          note: "Registry age couldn't be checked",
        };
      }

      if (!options.bypassCache) {
        const cached = rdapCache.get(c.rootDomain);
        if (cached && cached.expiresAt > nowMs) {
          return {
            domain: c.domain,
            ...cached.entry,
          };
        }
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), RDAP_TIMEOUT_MS);

      try {
        const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(c.rootDomain)}`;
        const res = await fetchImpl(rdapUrl, {
          method: "GET",
          headers: { Accept: "application/rdap+json" },
          signal: controller.signal,
        });

        if (!res.ok) {
          const unavailableEntry: Omit<DomainForensicsEntry, "domain"> = {
            rootDomain: c.rootDomain,
            status: "unavailable",
            isPunycode: c.isPunycode,
            isLookalike: c.isLookalike,
            ...(c.matchedBrand ? { matchedBrand: c.matchedBrand } : {}),
            note: "Registry age couldn't be checked",
          };
          return { domain: c.domain, ...unavailableEntry };
        }

        const data = await res.json();
        const registeredAt = extractRegistrationDateFromRdap(data);
        const registrar = extractRegistrarFromRdap(data);

        if (!registeredAt) {
          return {
            domain: c.domain,
            rootDomain: c.rootDomain,
            status: "unavailable",
            ...(registrar ? { registrar } : {}),
            isPunycode: c.isPunycode,
            isLookalike: c.isLookalike,
            ...(c.matchedBrand ? { matchedBrand: c.matchedBrand } : {}),
            note: "Registry age couldn't be checked",
          };
        }

        const ageDays = Math.max(
          0,
          Math.floor((nowMs - Date.parse(registeredAt)) / 86_400_000),
        );

        const okEntry: Omit<DomainForensicsEntry, "domain"> = {
          rootDomain: c.rootDomain,
          status: "ok",
          ageDays,
          registeredAt,
          ...(registrar ? { registrar } : {}),
          isPunycode: c.isPunycode,
          isLookalike: c.isLookalike,
          ...(c.matchedBrand ? { matchedBrand: c.matchedBrand } : {}),
        };

        if (!options.bypassCache) {
          rdapCache.set(c.rootDomain, {
            expiresAt: nowMs + CACHE_TTL_MS,
            entry: okEntry,
          });
        }

        return { domain: c.domain, ...okEntry };
      } catch {
        return {
          domain: c.domain,
          rootDomain: c.rootDomain,
          status: "unavailable",
          isPunycode: c.isPunycode,
          isLookalike: c.isLookalike,
          ...(c.matchedBrand ? { matchedBrand: c.matchedBrand } : {}),
          note: "Registry age couldn't be checked",
        };
      } finally {
        clearTimeout(timeoutId);
      }
    }),
  );

  return results;
}
