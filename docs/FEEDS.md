# Feed infrastructure

RSS 2.0, Atom 1.0 (RFC 4287) and JSON Feed 1.1 for https://indrajithbandara.is-a.dev — generated, validated, no backend, no tracking, no dependencies.

## Endpoints

| Path | Format | Contents |
| --- | --- | --- |
| `/rss.xml` | RSS 2.0 | All published public entries |
| `/atom.xml` | Atom 1.0 | All published public entries |
| `/feed.json` | JSON Feed 1.1 | All published public entries |
| `/feeds/research.xml` | RSS 2.0 | Research publications |
| `/feeds/projects.xml` | RSS 2.0 | Featured projects |
| `/feeds/technology.xml` | RSS 2.0 | Research + projects |
| `/feeds/changelog.xml` | RSS 2.0 | Site changelog (parsed from `CHANGELOG.md`) |
| `/feeds/en.xml` | RSS 2.0 | English entries |
| `/feeds/` | HTML | Subscription center |
| `/feeds/feeds-manifest.json` | JSON | Machine-readable feed list, counts, skipped feeds |

Category/language feeds for blog, books, transparency, Sinhala (`si`) and Tamil (`ta`) are
generated automatically **only when matching published public content exists**; they are
currently skipped because the site has no such content (no public RTI records are published
on the site, and no private RTI correspondence is ever syndicated). Stale feed files are
removed by the generator when their content disappears.

## Architecture

- `content/publications.json` — single source of truth for research/project entries.
  Only `status: "published"` and `visibility: "public"` entries syndicate.
- `CHANGELOG.md` — parsed automatically into changelog entries.
- `scripts/feeds/lib.mjs` — rendering (escaping, HTML sanitisation, Unicode, stable GUIDs
  of the form `https://indrajithbandara.is-a.dev/feeds/entries/<id>`, Dublin Core metadata
  for DOI/type/licence when present — never invented).
- `scripts/feeds/generate.mjs` — deterministic generation of feeds, `/feeds/` page and manifest.
- `scripts/feeds/validate.mjs` — fails on stale/malformed feeds, duplicate IDs, bad dates,
  non-HTTPS URLs, unsafe summaries, missing autodiscovery.
- `scripts/feeds/feeds.test.mjs` — unit tests (`node --test scripts/feeds/feeds.test.mjs`).

## Adding a publication

1. Add an entry to `content/publications.json` with a permanent unique `id`, real
   `datePublished`, canonical HTTPS `url`, `categories`, `language`, and only metadata that
   is actually public (DOI/ORCID/licence only when real).
2. Run `node scripts/feeds/generate.mjs`.
3. Run `node scripts/feeds/validate.mjs` and `node tools/validate.mjs`.
4. Commit the source change **and** the regenerated feed files together.

Never change an existing entry `id` — it is the permanent GUID subscribers deduplicate on.
Use `dateModified` for updates.

## CI

`docs/ci/feeds.yml` is a ready-to-copy workflow (least-privilege `contents: read`) that runs
the feed tests, regenerates, fails if committed feeds are stale, validates, and runs the
existing site validator. Copy it to `.github/workflows/feeds.yml` (the Muse GitHub App
cannot write workflow files), then delete `docs/ci/`. Deployment is unchanged; feeds are
static files served with the site.

## Troubleshooting

- "…is stale" — run the generator and commit the result.
- A category feed is missing — no published public entry has that category/language yet.
- After deploy, verify endpoints return 200 and check one feed in a reader/W3C validator.

## Maintenance

Keep entry summaries factual and public. Project entry dates are site-listing dates, not
launch claims (see `_note` in `content/publications.json`). Research entries must keep
their status wording (e.g. preliminary / not peer reviewed) accurate.
