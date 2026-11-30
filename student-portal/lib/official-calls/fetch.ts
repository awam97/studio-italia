// Polite fetching of official pages: identifies itself, obeys robots.txt, one request at a time,
// size and time limits, and only follows a few links on the same site that look like calls or deadlines.
import { createHash } from "node:crypto";
import { SITE_URL } from "../site";

export const USER_AGENT = `StudioItaliaBot/1.0 (+${SITE_URL})`;
const TIMEOUT_MS = 20_000;
const MAX_HTML_BYTES = 4 * 1024 * 1024;
const MAX_PDF_BYTES = 12 * 1024 * 1024;
const MAX_PAGE_CHARS = 60_000;
const MAX_LINKED_PAGE_CHARS = 25_000;
const MAX_LINKED_DOCUMENTS = 4;

export type FetchedDocument =
  | { kind: "html"; url: string; title: string; text: string }
  | { kind: "pdf"; url: string; title: string; base64: string };

export type FetchedSource = { page: FetchedDocument & { kind: "html" }; linked: FetchedDocument[]; contentHash: string };

export class RobotsBlockedError extends Error {}

// ---- robots.txt ----

const robotsCache = new Map<string, Promise<RobotsRules>>();
type RobotsRules = { allow: string[]; disallow: string[] };

function parseRobots(body: string): RobotsRules {
  // Uses the group for our user agent if there is one, otherwise the "*" group.
  const groups: Array<{ agents: string[]; allow: string[]; disallow: string[] }> = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const match = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) { current = { agents: [], allow: [], disallow: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow" && value) current.allow.push(value);
    if (field === "disallow" && value) current.disallow.push(value);
  }
  const ours = groups.find((group) => group.agents.some((agent) => agent !== "*" && "studioitaliabot".includes(agent)));
  const any = groups.find((group) => group.agents.includes("*"));
  const group = ours ?? any;
  return { allow: group?.allow ?? [], disallow: group?.disallow ?? [] };
}

function ruleMatches(rule: string, path: string) {
  const pattern = "^" + rule.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*").replace(/\\\$$/, "$");
  return new RegExp(pattern).test(path);
}

async function loadRobots(origin: string): Promise<RobotsRules> {
  try {
    const response = await fetch(`${origin}/robots.txt`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
    if (response.status === 401 || response.status === 403) return { allow: [], disallow: ["/"] };
    if (!response.ok) return { allow: [], disallow: [] };
    return parseRobots(await response.text());
  } catch {
    return { allow: [], disallow: [] };
  }
}

export async function isAllowedByRobots(url: string) {
  const parsed = new URL(url);
  let rules = robotsCache.get(parsed.origin);
  if (!rules) { rules = loadRobots(parsed.origin); robotsCache.set(parsed.origin, rules); }
  const { allow, disallow } = await rules;
  const path = parsed.pathname + parsed.search;
  // The longest matching rule wins; Allow wins a tie.
  const longest = (list: string[]) => list.filter((rule) => ruleMatches(rule, path)).reduce((max, rule) => Math.max(max, rule.length), -1);
  return longest(allow) >= longest(disallow);
}

// ---- HTML to text ----

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", egrave: "è", eacute: "é", agrave: "à", ograve: "ò", ugrave: "ù", igrave: "ì", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", euro: "€" };

function decodeEntities(text: string) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const value = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

export function htmlToText(html: string) {
  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  const text = decodeEntities(main
    .replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => `${label} [${href}]`)
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<[^>]+>/g, " "))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return { title, text };
}

type Link = { url: string; label: string };

function extractLinks(html: string, base: string): Link[] {
  const links: Link[] = [];
  for (const match of html.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(decodeEntities(match[1]), base);
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      url.hash = "";
      links.push({ url: url.toString(), label: decodeEntities(match[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() });
    } catch { /* not a URL */ }
  }
  return links;
}

/** The registrable part of a host name, e.g. corsi.unibo.it → unibo.it. Good enough for Italian university sites. */
function siteOf(host: string) {
  return host.split(".").slice(-2).join(".");
}

const LINK_WORDS = /\b(call|calls|bando|bandi|avvis[oi]|admission|admissions|ammission[ei]|deadline|deadlines|scadenz[ae]|application|apply|how to apply|requirements|requisiti|scholarships?|borse?|benefici|notice|regulations?|timeline|pre-?enrol+ment|guide)\b/i;
const SKIP_WORDS = /\b(results?|risultati|graduatori[ae]|ranking|erasmus|phd|dottorato|exchange|staff|login|privacy|cookie|jobs?|lavora|tenders?|gar[ae]|contracts?|contratti|albo|trasparenza)\b/i;

/** Links on the same site that most likely hold this year's calls, best first. */
export function pickCallLinks(links: Link[], pageUrl: string, now = new Date()) {
  const page = new URL(pageUrl);
  const year = now.getFullYear();
  const yearTokens = [`${year}`, `${year + 1}`, `${String(year).slice(2)}-${String(year + 1).slice(2)}`, `${String(year + 1).slice(2)}-${String(year + 2).slice(2)}`, `${year}-${year + 1}`, `${year + 1}-${year + 2}`, `${year}/${String(year + 1).slice(2)}`, `${year + 1}/${String(year + 2).slice(2)}`];
  const seen = new Set<string>([page.toString()]);
  const scored: Array<Link & { score: number }> = [];
  for (const link of links) {
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    const url = new URL(link.url);
    if (siteOf(url.hostname) !== siteOf(page.hostname)) continue;
    const haystack = `${link.label} ${decodeURIComponent(url.pathname)}`;
    if (!LINK_WORDS.test(haystack) || SKIP_WORDS.test(haystack)) continue;
    let score = 1;
    if (/\.pdf($|\?)/i.test(url.pathname)) score += 2;
    if (yearTokens.some((token) => haystack.includes(token))) score += 3;
    if (/\b(international|non-?eu|foreign|stranieri|internazional)/i.test(haystack)) score += 2;
    if (/\b(call|bando|deadline|scadenz)/i.test(haystack)) score += 1;
    if (new RegExp(`\\b(${year - 2}|${year - 3})\\b`).test(haystack) && !yearTokens.some((token) => haystack.includes(token))) score -= 4;
    scored.push({ ...link, score });
  }
  return scored.filter((link) => link.score > 0).sort((a, b) => b.score - a.score).slice(0, MAX_LINKED_DOCUMENTS);
}

// ---- fetching ----

async function readLimited(response: Response, limit: number) {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > limit) throw new Error(`File too large (${Math.round(declared / 1024 / 1024)} MB)`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > limit) throw new Error(`File too large (${Math.round(buffer.length / 1024 / 1024)} MB)`);
  return buffer;
}

async function fetchDocument(url: string, label = ""): Promise<FetchedDocument & { html?: string }> {
  if (!(await isAllowedByRobots(url))) throw new RobotsBlockedError(`robots.txt does not allow ${url}`);
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/pdf;q=0.9,*/*;q=0.5", "Accept-Language": "en,it;q=0.8" }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("pdf") || /\.pdf($|\?)/i.test(new URL(response.url).pathname)) {
    const buffer = await readLimited(response, MAX_PDF_BYTES);
    if (buffer.subarray(0, 5).toString() !== "%PDF-") throw new Error(`Not a PDF: ${url}`);
    return { kind: "pdf", url: response.url, title: label || decodeURIComponent(new URL(response.url).pathname.split("/").pop() ?? "document.pdf"), base64: buffer.toString("base64") };
  }
  if (!type.includes("html") && type) throw new Error(`Unsupported content type ${type} for ${url}`);
  const html = (await readLimited(response, MAX_HTML_BYTES)).toString("utf8");
  const { title, text } = htmlToText(html);
  return { kind: "html", url: response.url, title: title || label, text, html };
}

/** Fetches a source page and the few linked calls it points to. Linked documents that fail are skipped. */
export async function fetchSource(url: string): Promise<FetchedSource> {
  const main = await fetchDocument(url);
  if (main.kind !== "html") throw new Error("A source must be an HTML page");
  const page = { kind: "html" as const, url: main.url, title: main.title, text: main.text.slice(0, MAX_PAGE_CHARS) };
  const linked: FetchedDocument[] = [];
  // Links inside <main> only, so the site menu and footer are ignored.
  const body = main.html?.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? main.html ?? "";
  for (const link of pickCallLinks(extractLinks(body, main.url), main.url)) {
    try {
      const document = await fetchDocument(link.url, link.label);
      linked.push(document.kind === "html" ? { kind: "html", url: document.url, title: document.title, text: document.text.slice(0, MAX_LINKED_PAGE_CHARS) } : document);
    } catch { /* a broken or blocked link does not stop the source */ }
  }
  const hash = createHash("sha256");
  hash.update(page.text);
  for (const document of linked) hash.update(document.url).update(document.kind === "html" ? document.text : document.base64);
  return { page, linked, contentHash: hash.digest("hex") };
}
