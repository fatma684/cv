import { AtsProvider, OpportunityType } from '@prisma/client';

/**
 * Public job-board APIs that companies publish so their postings can be reused.
 * Verified live 2026-12-02 (see docs/RESEARCH_AND_TECHNOLOGY_SELECTION.md §2).
 */
export const ATS_ENDPOINTS: Record<AtsProvider, (slug: string) => string> = {
  GREENHOUSE: (s) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(s)}/jobs?content=true`,
  LEVER: (s) => `https://api.lever.co/v0/postings/${encodeURIComponent(s)}?mode=json`,
  ASHBY: (s) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(s)}`,
};

/** Unknown country (ISO 3166 user-assigned code). */
export const UNKNOWN_COUNTRY = 'ZZ';

export interface NormalizedOffer {
  externalId: string;
  title: string;
  company: string;
  city: string | null;
  countryCode: string;
  remote: boolean;
  type: OpportunityType;
  url: string;
  description: string | null;
  postedAt: Date | null;
  deadline: Date | null;
}

// shortcut: covers our target markets plus the usual hiring hubs; extend the list when admins add boards elsewhere.
const COUNTRIES: Array<[RegExp, string]> = [
  [/\b(tunisia|tunisie|tunis|sfax|sousse|ariana)\b/i, 'TN'],
  [/\b(morocco|maroc|casablanca|rabat|marrakech|tangier|tanger)\b/i, 'MA'],
  [/\b(algeria|alg[ée]rie|algiers|alger|oran)\b/i, 'DZ'],
  [/\b(germany|deutschland|berlin|munich|m[üu]nchen|hamburg|frankfurt|k[öo]ln|cologne|stuttgart|d[üu]sseldorf)\b/i, 'DE'],
  [/\b(france|paris|lyon|marseille|toulouse|lille|nantes|bordeaux)\b/i, 'FR'],
  [/\b(spain|espa[ñn]a|madrid|barcelona)\b/i, 'ES'],
  [/\b(italy|italia|milan|milano|rome|roma)\b/i, 'IT'],
  [/\b(netherlands|amsterdam|rotterdam)\b/i, 'NL'],
  [/\b(belgium|belgique|brussels|bruxelles)\b/i, 'BE'],
  [/\b(switzerland|suisse|schweiz|zurich|z[üu]rich|geneva|gen[èe]ve)\b/i, 'CH'],
  [/\b(austria|[öo]sterreich|vienna|wien)\b/i, 'AT'],
  [/\b(portugal|lisbon|lisboa|porto)\b/i, 'PT'],
  [/\b(ireland|dublin)\b/i, 'IE'],
  [/\b(poland|warsaw|krak[óo]w)\b/i, 'PL'],
  [/\b(united kingdom|uk|england|london|manchester)\b/i, 'GB'],
  [/\b(united arab emirates|uae|dubai|abu dhabi)\b/i, 'AE'],
  [/\b(saudi arabia|riyadh|jeddah)\b/i, 'SA'],
  [/\b(qatar|doha)\b/i, 'QA'],
  [/\b(egypt|cairo)\b/i, 'EG'],
  [/\b(canada|toronto|montr[ée]al|vancouver)\b/i, 'CA'],
  [/\b(australia|aus|sydney|melbourne)\b/i, 'AU'],
  [/\b(japan|tokyo)\b/i, 'JP'],
  [/\b(india|bangalore|bengaluru|mumbai|hyderabad|pune)\b/i, 'IN'],
  [/\b(singapore)\b/i, 'SG'],
  [/\b(brazil|brasil|s[ãa]o paulo)\b/i, 'BR'],
  [/\b(mexico|m[ée]xico)\b/i, 'MX'],
  [/\b(united states|usa|u\.s\.|new york|san francisco|seattle|austin|boston|chicago)\b/i, 'US'],
];

export function detectCountry(...texts: Array<string | null | undefined>): string {
  const text = texts.filter(Boolean).join(' ');
  if (/^[A-Z]{2}$/.test(text.trim())) return text.trim();
  return COUNTRIES.find(([re]) => re.test(text))?.[1] ?? UNKNOWN_COUNTRY;
}

export function detectType(title: string): OpportunityType {
  if (/\b(intern|internship|stage|stagiaire|praktikum|praktikant|werkstudent|working student|pfe)\b/i.test(title)) {
    return OpportunityType.INTERNSHIP;
  }
  if (/\b(ausbildung|apprentice|apprenticeship|alternance|alternant|azubi)\b/i.test(title)) {
    return OpportunityType.AUSBILDUNG;
  }
  return OpportunityType.JOB;
}

const isRemote = (...texts: Array<string | null | undefined>) =>
  /\bremote\b|home.?office|t[ée]l[ée]travail|anywhere/i.test(texts.filter(Boolean).join(' '));

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
const decodeEntities = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITIES[e]);

/** HTML (possibly entity-escaped, as Greenhouse sends it) to readable plain text. */
export function htmlToText(html: string | null | undefined): string | null {
  if (!html) return null;
  const text = decodeEntities(decodeEntities(html))
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
  return text.slice(0, 20000) || null;
}

const date = (v: unknown): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
};

const cityOf = (location: string | null | undefined) =>
  location?.split(/[;,|(]/)[0]?.replace(/\bremote\b/i, '').trim() || null;

/* eslint-disable @typescript-eslint/no-explicit-any -- untyped third-party JSON, validated field by field */

export function parseGreenhouse(json: any, slug: string, companyName: string): NormalizedOffer[] {
  return (json?.jobs ?? [])
    .filter((j: any) => j?.id && j?.title && j?.absolute_url)
    .map((j: any) => {
      const location: string = j.location?.name ?? '';
      const offices = (j.offices ?? []).map((o: any) => o?.name).join(' ');
      return {
        externalId: `${slug}:${j.id}`,
        title: String(j.title),
        company: j.company_name || companyName,
        city: cityOf(location),
        countryCode: detectCountry(location, offices),
        remote: isRemote(location),
        type: detectType(j.title),
        url: String(j.absolute_url),
        description: htmlToText(j.content),
        postedAt: date(j.first_published ?? j.updated_at),
        deadline: date(j.application_deadline),
      };
    });
}

export function parseLever(json: any, slug: string, companyName: string): NormalizedOffer[] {
  return (Array.isArray(json) ? json : [])
    .filter((j: any) => j?.id && j?.text && j?.hostedUrl)
    .map((j: any) => {
      const location: string = j.categories?.location ?? '';
      return {
        externalId: `${slug}:${j.id}`,
        title: String(j.text),
        company: companyName,
        city: cityOf(location),
        countryCode: /^[A-Z]{2}$/.test(j.country ?? '') ? j.country : detectCountry(location),
        remote: j.workplaceType === 'remote' || isRemote(location),
        type: detectType(`${j.text} ${j.categories?.commitment ?? ''}`),
        url: String(j.hostedUrl),
        description: j.descriptionPlain ? String(j.descriptionPlain).trim() || null : htmlToText(j.description),
        postedAt: date(j.createdAt),
        deadline: null,
      };
    });
}

export function parseAshby(json: any, slug: string, companyName: string): NormalizedOffer[] {
  return (json?.jobs ?? [])
    .filter((j: any) => j?.id && j?.title && j?.jobUrl && j.isListed !== false)
    .map((j: any) => {
      const addr = j.address?.postalAddress ?? {};
      return {
        externalId: `${slug}:${j.id}`,
        title: String(j.title),
        company: companyName,
        city: addr.addressLocality || cityOf(j.location),
        countryCode: detectCountry(addr.addressCountry, j.location),
        // Ashby sets isRemote on hybrid roles too; workplaceType is the precise field when present.
        remote: j.workplaceType ? j.workplaceType === 'Remote' : j.isRemote === true,
        type: detectType(`${j.title} ${j.employmentType ?? ''}`),
        url: String(j.jobUrl),
        description: j.descriptionPlain ? String(j.descriptionPlain).trim() || null : htmlToText(j.descriptionHtml),
        postedAt: date(j.publishedAt),
        deadline: null,
      };
    });
}

/* eslint-enable @typescript-eslint/no-explicit-any */

export const ATS_PARSERS: Record<AtsProvider, (json: unknown, slug: string, company: string) => NormalizedOffer[]> = {
  GREENHOUSE: parseGreenhouse,
  LEVER: parseLever,
  ASHBY: parseAshby,
};

/** Fetches and normalizes one company board. Throws on HTTP errors (404 = wrong slug). */
export async function fetchBoard(provider: AtsProvider, slug: string, company: string): Promise<NormalizedOffer[]> {
  const res = await fetch(ATS_ENDPOINTS[provider](slug), {
    headers: { Accept: 'application/json', 'User-Agent': 'CareerPilot-JobWatcher/1.0' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${provider} board "${slug}" returned HTTP ${res.status}`);
  return ATS_PARSERS[provider](await res.json(), slug, company);
}
