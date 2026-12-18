# Writing snapshot

`snapshot.mjs` reads Indrajith's published articles from DEV Community and
Hashnode, and writes one file the `/writing/` page can render without asking
anyone else's server for permission: `writing/articles.json`.

Node 22 or newer, no dependencies, no accounts or tokens. Everything it reads
is public.

```bash
node scripts/writing/snapshot.mjs           # fetch and write writing/articles.json
node scripts/writing/snapshot.mjs --check   # fetch and report, write nothing
node scripts/writing/snapshot.mjs --out /tmp/test.json
WRITING_FAIL_PLATFORMS=hashnode node scripts/writing/snapshot.mjs   # rehearse an outage
```

Medium is deliberately not read. The owner deferred Medium links on
2026-12-15, so the script neither fetches nor publishes those pieces, and
the daily workflow can't bring them back by accident.

## How much of each platform this holds

Both archives are complete, which is why the page can say so plainly:

| Platform | What the snapshot holds |
| --- | --- |
| DEV Community | Every published article (24 when this was written), from the paginated API, plus each article's full body |
| Hashnode | Every post on the blog (22). The RSS feed stops at the 20 most recent, so the script checks the blog's sitemap and reads whatever the feed dropped from its own article page |

A few pieces live on both platforms under the same title. `alsoPublishedOn`
links those copies, and the page prints each piece once with a link to the
other copy rather than pretending they're different articles.

Hashnode's GraphQL API is gone, by the way. `gql.hashnode.com` now redirects
to an announcement page, which is why this uses RSS and the sitemap instead
of the API every tutorial still describes.

## What the browser can refresh by itself

Only DEV. Its articles API sends `access-control-allow-origin: *`, so
`/writing/` renders this snapshot first, then quietly asks DEV whether
anything newer exists and merges it in if so. Hashnode's feed and sitemap
send no CORS header, so Hashnode arrives with the next snapshot run. The
page's colophon says exactly that, with the snapshot date.

Cover images come from `media2.dev.to` and `cdn.hashnode.com`; both hosts
are in the site's CSP (`_headers` and the page's own meta tag).

## What's in the JSON

Each article carries a stable `id` (`dev:<slug>` or `hashnode:<slug>`), the
title, URL, publication date, language, tags, cover image where the author
set one, and an excerpt. Excerpts are the article's own opening paragraphs
with markup stripped, cut at a word boundary with an ellipsis — nothing is
summarised or rewritten.

A few fields deserve a note:

- `readingMinutesSource` is `platform` for DEV, which reports it, and
  `computed` for Hashnode (word count at 200 words a minute).
- `coverImage` is the cover the author chose. `socialImage` is DEV's
  generated card, kept separate because it isn't the same thing, though
  it's the only image some articles have.
- The newest article (`leadId`) also gets `leadExcerpt`, two or three real
  opening paragraphs, and `pullQuote`, one sentence lifted verbatim from
  its opening. The script picks that sentence; it never writes one.

## When a platform is down

It keeps its previous entries. The run marks that platform `stale`, records
the error, and carries on. Output is deterministic, and `generatedAt` only
moves when the data does, so the daily workflow is a no-op most days instead
of a commit a day.

## Turning on the daily run

`docs/ci/writing.yml` is ready, but it can't install itself: the GitHub App
that pushes this repository doesn't have the workflows permission. Copy it
to `.github/workflows/writing.yml` and commit that once, the same way as the
feeds and link-check workflows. It runs at 01:20 UTC (06:50 in Sri Lanka)
and commits `writing/articles.json` only when the file changed.
