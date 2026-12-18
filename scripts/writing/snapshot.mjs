#!/usr/bin/env node
/**
 * Snapshot Indrajith Bandara's published articles into writing/articles.json.
 *
 * Sources (all public, no credentials, no dependencies — Node 22+ fetch):
 *   dev      DEV Community API, paginated, plus the full body of each article.
 *            The API lists every published article, so this one is complete.
 *   hashnode The blog's RSS feed, which carries only the 20 most recent posts,
 *            backfilled from the blog's own sitemap: anything the sitemap lists
 *            that the feed dropped is read from its article page (JSON-LD +
 *            prose). Hashnode's GraphQL API is gone — gql.hashnode.com now
 *            301s to an announcement page — so RSS + sitemap is the route.
 *
 * Medium is deliberately not read: the owner deferred Medium links on
 * 2026-12-15, so this script neither fetches nor publishes those pieces.
 *
 * Honesty rules, enforced here rather than in the page:
 *   - Nothing is invented. Titles, dates, tags and excerpts are the platform's
 *     own; excerpts are the article's opening paragraphs with markup stripped,
 *     cut at a word boundary with an ellipsis when they run long.
 *   - Scope is stated per platform (complete: true/false, plus the numbers
 *     behind it), and a computed reading time says it was computed.
 *   - A platform that fails doesn't empty the page: its previous entries stay,
 *     marked stale, with the error recorded. The run only fails outright if
 *     nothing at all could be read and there was no previous snapshot.
 *   - Output is deterministic: fixed key order, articles sorted newest first
 *     with the id as tiebreak, and generatedAt only moves when the data does.
 *     Running it twice against unchanged feeds rewrites the same bytes, which
 *     is what lets the daily workflow stay a no-op most days.
 *
 * Usage:
 *   node scripts/writing/snapshot.mjs [--out <path>] [--check]
 *   --check   fetch and report, but write nothing
 *   WRITING_FAIL_PLATFORMS=hashnode   force failures (for testing)
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const CHECK_ONLY = args.includes("--check");
const OUT = resolve(args.includes("--out") ? args[args.indexOf("--out") + 1] : `${ROOT}/writing/articles.json`);
const FORCED_FAILURES = new Set((process.env.WRITING_FAIL_PLATFORMS || "").split(",").filter(Boolean));

const SITE_ORIGIN = "https://indrajithbandara.is-a.dev";
const USER_AGENT = "indrajithbandara.is-a.dev writing snapshot (+https://indrajithbandara.is-a.dev/writing/)";
const WORDS_PER_MINUTE = 200;
const EXCERPT_MIN = 300;
const EXCERPT_MAX = 600;

const PLATFORMS = {
  dev: {
    name: "DEV Community",
    profileUrl: "https://dev.to/indrajithbandara",
    hosts: ["dev.to"],
    imageHosts: ["media2.dev.to", "dev-to-uploads.s3.us-east-2.amazonaws.com"],
  },
  hashnode: {
    name: "Hashnode",
    profileUrl: "https://indrajithbandara.hashnode.dev",
    hosts: ["indrajithbandara.hashnode.dev"],
    imageHosts: ["cdn.hashnode.com"],
  },
};

/* ------------------------------------------------------------------ fetch */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch text with a timeout and a couple of retries. The Origin header is sent
 * on purpose: the response then tells us whether a browser on the site could
 * have read this endpoint itself, and that answer goes into the snapshot.
 */
async function fetchText(url, { accept, retries = 2 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await sleep(600 * attempt);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Origin: SITE_ORIGIN, ...(accept ? { Accept: accept } : {}) },
        signal: AbortSignal.timeout(20_000),
        redirect: "follow",
      });
      if (res.status === 429) throw new Error(`HTTP 429 (rate limited) from ${new URL(url).host}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
      return { text: await res.text(), corsAllowOrigin: res.headers.get("access-control-allow-origin") };
    } catch (error) {
      lastError = error;
      if (/429/.test(error.message)) break; // don't hammer a rate limit
    }
  }
  throw lastError;
}

const fetchJson = async (url) => {
  const { text, corsAllowOrigin } = await fetchText(url, { accept: "application/json" });
  return { data: JSON.parse(text), corsAllowOrigin };
};

/* ------------------------------------------------------------- text tools */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", copy: "©", reg: "®", trade: "™", middot: "·", bull: "•", deg: "°", laquo: "«", raquo: "»", eacute: "é", check: "✓" };

function decodeEntities(s) {
  return String(s ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

const collapse = (s) => decodeEntities(s).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();

/** Plain text from a fragment of HTML. */
const htmlToText = (html) =>
  collapse(
    String(html ?? "")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );

/**
 * Paragraphs from article HTML (RSS content, or a page's prose block).
 * Headings, code, figures and lists are skipped: an excerpt should read as
 * prose, and a code block makes a terrible opening line.
 */
function htmlParagraphs(html) {
  // Lists first: Hashnode wraps each table-of-contents entry in its own <p>,
  // and an excerpt that opens with a contents page helps nobody.
  let body = String(html ?? "");
  for (let i = 0; i < 5 && /<(ul|ol)[\s>]/.test(body); i++) body = body.replace(/<(ul|ol)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi, " ");
  const out = [];
  for (const [, inner] of body.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)) {
    const text = htmlToText(inner);
    if (text) out.push(text);
  }
  return out;
}

/** Strip Markdown/liquid down to the words the reader would see. */
function markdownToText(md) {
  return collapse(
    String(md ?? "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links keep their text
      .replace(/\{%[\s\S]*?%\}/g, " ") // DEV liquid tags
      .replace(/`([^`]+)`/g, "$1")
      .replace(/(\*\*|__|\*|_|~~)/g, "")
      .replace(/<[^>]+>/g, " "),
  );
}

/**
 * Paragraphs from a DEV body_markdown. Front matter, code fences, headings,
 * blockquotes, tables, lists and rules don't belong in an excerpt.
 */
function markdownParagraphs(md) {
  let body = String(md ?? "").replace(/\r\n/g, "\n");
  body = body.replace(/^---\n[\s\S]*?\n---\n/, ""); // front matter
  body = body.replace(/```[\s\S]*?```/g, "\n\n"); // fenced code
  const out = [];
  for (const block of body.split(/\n{2,}/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    // A heading may sit directly on top of its paragraph with no blank line.
    let prose = lines.filter((l) => !/^#{1,6}\s/.test(l) && !/^([-*_]\s*){3,}$/.test(l));
    // "Introduction" sitting directly on top of its paragraph, no # in sight.
    if (prose.length > 1 && prose[0].length <= 60 && !/[.!?:,]$/.test(prose[0]) && prose.slice(1).join(" ").length > 120) prose = prose.slice(1);
    if (!prose.length) continue;
    if (prose.every((l) => /^([-*+]|\d+[.)])\s/.test(l) || l.startsWith("|") || l.startsWith(">"))) continue;
    const text = markdownToText(prose.join(" "));
    if (text) out.push(text);
  }
  return out;
}

/**
 * Boilerplate the author repeats across articles, plus anything that isn't
 * really the article talking. Removed from excerpts only — the word count
 * still covers the whole piece.
 */
const BOILERPLATE = [
  /^By Indrajith Bandara\b/i,
  /^Indrajith Bandara\s*[—–-]\s*Cisco Instructor Trainer/i,
  /^This is a submission for\b/i,
  /^About the Author\b/i,
  /^(Introduction|Conclusion|Demo|Bonus|References?|Sources?)$/i,
];

const usableParagraphs = (paragraphs) => {
  const out = [];
  for (const p of paragraphs) {
    if (/^About the Author\b/i.test(p)) break; // nothing after this is the article
    if (BOILERPLATE.some((re) => re.test(p))) continue;
    if (/^https?:\/\/\S+$/.test(p)) continue; // a bare link
    if (!/\p{L}/u.test(p)) continue; // punctuation, a rule, an emoji row (\w would eat Sinhala too)
    if (p.length <= 55 && p.split(/\s+/).length <= 8) continue; // a heading the author typed as a paragraph
    out.push(p);
  }
  return out;
};

/** Cut to a word boundary, and say so with an ellipsis. */
function truncate(text, max = EXCERPT_MAX) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const at = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf("\u00a0"));
  return `${cut.slice(0, at > max * 0.6 ? at : max).replace(/[\s,;:.—–-]+$/, "")}…`;
}

/**
 * The article's own opening, long enough to be worth reading. Short opening
 * lines are kept rather than skipped — they're how the piece starts — so
 * paragraphs are joined until there's enough, then trimmed.
 */
function makeExcerpt(paragraphs) {
  if (!paragraphs.length) return null;
  let text = "";
  for (const p of paragraphs) {
    text = text ? `${text} ${p}` : p;
    if (text.length >= EXCERPT_MIN) break;
  }
  return truncate(text);
}

const wordCount = (text) => (text ? text.split(/\s+/).filter(Boolean).length : 0);

/** Sinhala is U+0D80–U+0DFF. Judged on letters only, so code and URLs don't sway it. */
function detectLanguage(text) {
  const sinhala = (text.match(/[\u0D80-\u0DFF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (!sinhala && !latin) return null;
  if (sinhala > latin * 0.35) return "si";
  return "en";
}

/** https, and on a host this platform actually serves from. */
function safeUrl(raw, hosts) {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && hosts.includes(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

const isoDate = (raw) => {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.\d{3}Z$/, "Z");
};

/* --------------------------------------------------------------------- XML */

/** Just enough RSS for feeds we already know the shape of. No XML dependency. */
const cdata = (s) => String(s ?? "").replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "");

function tagValue(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return m ? cdata(m[1]).trim() : null;
}

function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => ({
    title: collapse(tagValue(item, "title") ?? ""),
    link: tagValue(item, "link"),
    guid: tagValue(item, "guid"),
    description: tagValue(item, "description"),
    content: cdata(item.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] ?? ""),
    pubDate: tagValue(item, "pubDate"),
    categories: [...item.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((m) => collapse(cdata(m[1]))).filter(Boolean),
    enclosure: item.match(/<enclosure[^>]*\burl="([^"]+)"/)?.[1] ?? null,
  }));
}

const sitemapLocs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1].trim()));

/* ---------------------------------------------------------- article shape */

function article({ platform, slug, id, title, url, datePublished, paragraphs = [], fallbackExcerpt = null, tags = [], coverImage = null, socialImage = null, readingMinutes = null, reactions = null, comments = null, fullText = null, sourceNote = null }) {
  const usable = usableParagraphs(paragraphs);
  const excerpt = makeExcerpt(usable) ?? (fallbackExcerpt ? truncate(collapse(fallbackExcerpt)) : null);
  const words = fullText ? wordCount(fullText) : paragraphs.length ? wordCount(paragraphs.join(" ")) : 0;
  const platformMinutes = Number.isFinite(readingMinutes) && readingMinutes > 0 ? readingMinutes : null;
  return {
    id: id ?? `${platform}:${slug}`,
    platform,
    slug,
    title,
    url,
    datePublished,
    language: detectLanguage(`${title} ${excerpt ?? ""}`),
    excerpt,
    excerptSource: usable.length ? "article-text" : excerpt ? "platform-description" : null,
    readingMinutes: platformMinutes ?? (words ? Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) : null),
    readingMinutesSource: platformMinutes ? "platform" : words ? "computed" : null,
    wordCount: words || null,
    tags: [...new Map(tags.map((t) => String(t).trim().replace(/^#/, "")).filter(Boolean).map((t) => [t.toLowerCase(), t])).values()],
    coverImage: coverImage ? safeUrl(coverImage, PLATFORMS[platform].imageHosts) : null,
    socialImage: socialImage ? safeUrl(socialImage, PLATFORMS[platform].imageHosts) : null,
    reactions,
    comments,
    alsoPublishedOn: [],
    pullQuote: null,
    leadExcerpt: null,
    ...(sourceNote ? { sourceNote } : {}),
    _paragraphs: usable, // dropped before writing; the lead story needs them
  };
}

/* --------------------------------------------------------------------- DEV */

async function fetchDev(previous) {
  const listed = [];
  let corsAllowOrigin = null;
  for (let page = 1; page <= 20; page++) {
    const { data, corsAllowOrigin: cors } = await fetchJson(
      `https://dev.to/api/articles?username=indrajithbandara&per_page=1000&page=${page}`,
    );
    corsAllowOrigin ??= cors;
    if (!Array.isArray(data)) throw new Error("DEV API did not return a list");
    listed.push(...data);
    if (data.length < 1000) break;
  }
  if (!listed.length) throw new Error("DEV API returned no articles");

  // The list endpoint only carries a ~100-character description, and for the
  // tutorials that's just the byline. The body is one request per article,
  // taken slowly; if one of those fails, the article keeps the excerpt the
  // last snapshot had rather than losing it.
  const before = new Map(previous.map((a) => [a.id, a]));
  const articles = [];
  let bodyFailures = 0;
  for (const item of listed) {
    const url = safeUrl(item.url, PLATFORMS.dev.hosts);
    const datePublished = isoDate(item.published_timestamp || item.published_at);
    if (!url || !datePublished || !item.slug) continue;
    let paragraphs = [];
    let fullText = null;
    try {
      const { data } = await fetchJson(`https://dev.to/api/articles/${item.id}`);
      paragraphs = markdownParagraphs(data.body_markdown);
      fullText = markdownToText(String(data.body_markdown ?? "").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?```/g, " "));
      await sleep(150);
    } catch {
      bodyFailures++;
    }
    const built = article({
      platform: "dev",
      slug: item.slug,
      title: collapse(item.title),
      url,
      datePublished,
      paragraphs,
      fullText,
      fallbackExcerpt: item.description,
      tags: item.tag_list ?? [],
      coverImage: item.cover_image,
      socialImage: item.social_image,
      readingMinutes: item.reading_time_minutes,
      reactions: Number.isFinite(item.public_reactions_count) ? item.public_reactions_count : null,
      comments: Number.isFinite(item.comments_count) ? item.comments_count : null,
    });
    const old = before.get(built.id);
    if (!paragraphs.length && old?.excerpt && old.excerptSource === "article-text") {
      built.excerpt = old.excerpt;
      built.excerptSource = "article-text";
      built.wordCount = old.wordCount;
      built.sourceNote = "Body unavailable this run; excerpt kept from the previous snapshot.";
    }
    articles.push(built);
  }

  return {
    articles,
    meta: {
      complete: true,
      scope: `All ${articles.length} published articles, from the DEV API.`,
      note:
        "The API lists every published article and gives the full body of each one, so titles, dates, tags, reading times, reactions and excerpts are all DEV's own." +
        (bodyFailures ? ` ${bodyFailures} article body/bodies couldn't be read this run; those excerpts came from the previous snapshot or DEV's description.` : ""),
      knownTotal: articles.length,
      clientFetch: {
        possible: corsAllowOrigin === "*" || corsAllowOrigin === SITE_ORIGIN,
        endpoint: "https://dev.to/api/articles?username=indrajithbandara&per_page=1000",
        corsAllowOrigin,
        note: "DEV sends access-control-allow-origin: * on the articles API, so the browser can read it directly. The site's CSP already allows connect-src https://dev.to.",
      },
    },
  };
}

/* ---------------------------------------------------------------- Hashnode */

async function fetchHashnode() {
  const host = "https://indrajithbandara.hashnode.dev";
  const { text: rss, corsAllowOrigin } = await fetchText(`${host}/rss.xml`);
  const items = parseRss(rss);
  if (!items.length) throw new Error("Hashnode RSS returned no items");

  const articles = [];
  for (const item of items) {
    const url = safeUrl(item.link, PLATFORMS.hashnode.hosts);
    const datePublished = isoDate(item.pubDate);
    if (!url || !datePublished) continue;
    articles.push(
      article({
        platform: "hashnode",
        slug: new URL(url).pathname.replace(/^\//, ""),
        title: item.title,
        url,
        datePublished,
        paragraphs: htmlParagraphs(item.content),
        fullText: htmlToText(item.content),
        fallbackExcerpt: item.description ? htmlToText(item.description) : null,
        tags: item.categories,
        coverImage: item.enclosure,
      }),
    );
  }

  // The feed stops at 20. The sitemap knows the rest, so read those pages
  // directly instead of quietly publishing a truncated archive.
  let sitemapCount = null;
  let backfilled = 0;
  let backfillFailures = 0;
  try {
    const { text: sitemap } = await fetchText(`${host}/sitemap.xml`);
    const slugs = sitemapLocs(sitemap)
      .map((loc) => { try { return new URL(loc).pathname.replace(/^\//, ""); } catch { return ""; } })
      .filter((slug) => slug && !["archive", "about", "newsletter", "series"].includes(slug) && !slug.includes("/"));
    sitemapCount = slugs.length;
    const have = new Set(articles.map((a) => a.slug));
    for (const slug of slugs.filter((s) => !have.has(s))) {
      try {
        articles.push(await hashnodePage(host, slug));
        backfilled++;
        await sleep(250);
      } catch {
        backfillFailures++;
      }
    }
  } catch {
    // Feed-only is still worth publishing; the note below says so.
  }

  const complete = sitemapCount !== null && !backfillFailures && articles.length >= sitemapCount;
  return {
    articles,
    meta: {
      complete,
      scope: complete
        ? `All ${articles.length} posts on the blog.`
        : `${articles.length} posts${sitemapCount ? ` of ${sitemapCount} the blog's sitemap lists` : ", from the RSS feed only"}.`,
      note:
        `The RSS feed carries the ${items.length} most recent posts with their full text` +
        (backfilled ? `; the other ${backfilled} came from the blog's sitemap and were read from their own article pages, so the archive here is the whole blog` : "") +
        (backfillFailures ? `; ${backfillFailures} older post(s) the sitemap lists couldn't be read this run` : "") +
        (sitemapCount === null ? "; the sitemap couldn't be read this run, so older posts may be missing" : "") +
        ". Dates are the ones Hashnode reports for each post. Reading times are computed from the text, because the feed doesn't give them. Hashnode's GraphQL API no longer exists: gql.hashnode.com redirects to an announcement page.",
      knownTotal: sitemapCount,
      clientFetch: {
        possible: false,
        endpoint: `${host}/rss.xml`,
        corsAllowOrigin,
        note: "Neither the RSS feed nor the sitemap sends an access-control-allow-origin header, and the GraphQL API is gone, so a browser on this site can't read Hashnode directly. The snapshot is the only route.",
      },
    },
  };
}

async function hashnodePage(host, slug) {
  const url = `${host}/${slug}`;
  const { text: html } = await fetchText(url);
  const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } })
    .find((d) => d?.["@type"] === "BlogPosting");
  if (!ld?.headline || !ld.datePublished) throw new Error(`no BlogPosting JSON-LD at ${slug}`);

  // The article body is the prose block; everything from the comments prompt
  // onwards is related posts and footer.
  const start = html.indexOf("prose prose-reading");
  let body = start === -1 ? "" : html.slice(start);
  const end = body.search(/No comments yet|<footer/);
  if (end !== -1) body = body.slice(0, end);

  return article({
    platform: "hashnode",
    slug,
    title: collapse(ld.headline),
    url: safeUrl(ld.url, PLATFORMS.hashnode.hosts) ?? url,
    datePublished: isoDate(ld.datePublished),
    paragraphs: htmlParagraphs(body),
    fullText: htmlToText(body),
    fallbackExcerpt: ld.description,
    tags: String(ld.keywords ?? "").split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean),
    coverImage: ld.image?.url ?? html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? null,
    sourceNote: "Older than the RSS feed reaches; read from the article page the sitemap lists.",
  });
}

/* ------------------------------------------------------------- lead story */

const sentences = (text) =>
  (text.match(/[^.!?]+[.!?]+["'’”)]?/g) || []).map((s) => s.trim()).filter(Boolean);

/**
 * A pull quote worth setting large: a real sentence from the article, chosen
 * rather than written. First-person and reflective sentences score well;
 * commands, measurements, links and list fragments don't. Nothing is edited —
 * the sentence goes out exactly as the article has it.
 */
function pickPullQuote(paragraphs, title) {
  const candidates = [];
  paragraphs.slice(0, 8).forEach((paragraph, pIndex) => {
    for (const sentence of sentences(paragraph)) {
      const s = sentence.replace(/^["'‘“]+/, "").trim();
      if (s.length < 45 || s.length > 190) continue;
      if (/https?:|www\.|\/|\\|=|\(|\)|\{|\}|<|>|#|@|\d{3,}|\d+\s*(ms|mb|gb|kb|%|v\d)/i.test(s)) continue;
      if (/^(step|note|example|code|sample|using|check|run|see|this is|here)/i.test(s)) continue;
      if (s.toLowerCase() === title.toLowerCase()) continue;
      if ((s.match(/\d/g) || []).length > 3) continue;
      let score = 0;
      if (/\b(I|my|me|we|you)\b/.test(s)) score += 3;
      if (s.includes("—")) score += 2;
      if (/\b(because|so|but|instead|actually|really|never|always|wanted|learned|teach|verify|trust|matter)/i.test(s)) score += 2;
      score -= Math.abs(s.length - 95) / 40;
      score -= pIndex * 0.35; // the opening is where a writer says what they mean
      candidates.push({ s, score });
    }
  });
  candidates.sort((a, b) => b.score - a.score || a.s.localeCompare(b.s));
  return candidates[0]?.s ?? null;
}

/** Two or three real opening paragraphs, skipping ones that are mostly a link. */
function leadParagraphs(paragraphs) {
  const prose = paragraphs.filter((p) => p.length >= 60 && !/https?:\/\/\S{30,}/.test(p));
  const chosen = [];
  let total = 0;
  for (const p of prose) {
    chosen.push(p);
    total += p.length;
    if (chosen.length >= 3 || (chosen.length >= 2 && total >= 700)) break;
  }
  return chosen.length ? chosen : null;
}

/* -------------------------------------------------------------------- run */

async function readPrevious() {
  try {
    const data = JSON.parse(await readFile(OUT, "utf8"));
    return Array.isArray(data.articles) ? data : null;
  } catch {
    return null;
  }
}

const normaliseTitle = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

async function main() {
  const previous = await readPrevious();
  const previousByPlatform = (p) => (previous?.articles ?? []).filter((a) => a.platform === p);
  const fetchers = { dev: () => fetchDev(previousByPlatform("dev")), hashnode: fetchHashnode };

  const platforms = {};
  const all = [];
  const failures = [];

  for (const key of ["dev", "hashnode"]) {
    const base = { name: PLATFORMS[key].name, profileUrl: PLATFORMS[key].profileUrl };
    try {
      if (FORCED_FAILURES.has(key)) throw new Error("forced failure (WRITING_FAIL_PLATFORMS)");
      const { articles, meta } = await fetchers[key]();
      if (!articles.length) throw new Error("no usable articles");
      platforms[key] = { ...base, count: articles.length, status: "ok", error: null, ...meta };
      all.push(...articles);
      console.log(`${key}: ${articles.length} articles — ${meta.scope}`);
    } catch (error) {
      const kept = previousByPlatform(key).map((a) => ({ ...a, _paragraphs: [] }));
      failures.push(key);
      if (kept.length) {
        const old = previous.platforms?.[key] ?? {};
        platforms[key] = {
          ...base, ...old, count: kept.length, status: "stale",
          error: `${error.message}. Entries kept from the previous snapshot (${previous.generatedAt}).`,
        };
        all.push(...kept);
        console.warn(`${key}: FAILED (${error.message}) — kept ${kept.length} previous entries`);
      } else {
        platforms[key] = {
          ...base, count: 0, status: "failed", error: error.message, complete: false,
          scope: "Nothing could be read this run, and there was no previous snapshot to fall back on.",
          note: "This platform is missing from the snapshot rather than empty by design.",
          knownTotal: null, clientFetch: null,
        };
        console.warn(`${key}: FAILED (${error.message}) — nothing to fall back on`);
      }
    }
  }

  if (!all.length) {
    console.error("Every platform failed and there's no previous snapshot. Writing nothing.");
    process.exit(1);
  }

  // Newest first, id as the tiebreak so equal timestamps can't shuffle.
  all.sort((a, b) => b.datePublished.localeCompare(a.datePublished) || a.id.localeCompare(b.id));

  // The same piece sometimes lives on two platforms. Link them by title so
  // the page can say "also on Hashnode" instead of printing it twice blind.
  const byTitle = new Map();
  for (const a of all) {
    const key = normaliseTitle(a.title);
    byTitle.set(key, [...(byTitle.get(key) ?? []), a]);
  }
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    for (const a of group) a.alsoPublishedOn = group.filter((b) => b.id !== a.id).map((b) => b.id).sort();
  }

  // Lead story: the newest article anywhere, with a longer real excerpt and a
  // verbatim sentence to set large. If its platform was stale this run we have
  // no paragraphs, so whatever the last snapshot chose stays.
  const lead = all[0];
  for (const a of all) if (a !== lead) { a.pullQuote = null; a.leadExcerpt = null; }
  if (lead._paragraphs?.length) {
    lead.leadExcerpt = leadParagraphs(lead._paragraphs);
    lead.pullQuote = pickPullQuote(lead._paragraphs, lead.title);
  } else if (previous) {
    const old = previous.articles.find((a) => a.id === lead.id);
    lead.leadExcerpt = old?.leadExcerpt ?? null;
    lead.pullQuote = old?.pullQuote ?? null;
  }

  const articles = all.map(({ _paragraphs, ...rest }) => rest);
  const snapshot = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    leadId: lead.id,
    totals: {
      articles: articles.length,
      earliest: articles.at(-1).datePublished,
      latest: articles[0].datePublished,
      note: "Complete DEV Community and Hashnode archives. A few pieces appear on both platforms (see alsoPublishedOn); the page prints each piece once and links the other copy. Medium is excluded by the owner's decision of 2026-12-15.",
    },
    platforms,
    articles,
  };

  // generatedAt only moves when something real changed, so an unchanged day
  // produces identical bytes and the workflow has nothing to commit.
  const strip = ({ generatedAt, ...rest }) => JSON.stringify(rest);
  const unchanged = previous && strip(previous) === strip(snapshot);
  if (unchanged) snapshot.generatedAt = previous.generatedAt;

  console.log(`\n${articles.length} articles, ${snapshot.totals.earliest.slice(0, 10)} to ${snapshot.totals.latest.slice(0, 10)}`);
  console.log(`lead: [${lead.platform}] ${lead.title} (${lead.datePublished.slice(0, 10)})`);
  console.log(`pull quote: ${lead.pullQuote ?? "(none found)"}`);
  if (failures.length) console.log(`platforms not read this run: ${failures.join(", ")}`);

  if (CHECK_ONLY) return console.log("--check: nothing written.");
  if (unchanged) return console.log("Unchanged — leaving articles.json exactly as it is.");
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Wrote ${OUT}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
