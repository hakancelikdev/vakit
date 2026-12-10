---
name: seo-baseline-2026-11
description: Search Console baseline before the 2026-11-25 title/description/heroSub SEO change — compare after 2026-12-09
metadata:
  node_type: memory
  type: project
  originSessionId: 6c86ab28-a478-48bc-9f74-9e3cbb8fda06
  modified: 2026-11-25T14:21:10.183Z
---

On 2026-11-25 the tr/en/ur `META` title+description and `heroSub` were rewritten for search (commits 6c6a598, then the heroSub one); indexing was requested in Search Console for `/`, `/en/`, `/ur/`.

Baseline (Search Console, property `sc-domain:hakancelik.dev`, page filter contains `vakit.hakancelik.dev`, 2026-08-24 → 2026-11-23):
- total 41 clicks · ~2.9K impressions · CTR 1.4% · avg position 7.2
- `/` 15 clicks / 487 impr / 3.1% / pos 5.7 · `/en/` 5 / 659 / 0.8% / 4.5 · `/ur/` 1 / 465 / 0.2% / 7.6
- Türkiye: 33 impr, avg pos 12.6 · query "vakit": 618 impr, CTR 0.6%, pos 5.1
- Indexing: all 127 sitemap URLs indexed; mobile CWV 15/15 good

Checkpoint 2026-12-03 (same filter, 2026-11-26 → 12-01, 6 days) — the jump came mostly from the city pages (7db117f, same day):
- 18 clicks · 2,020 impr (~340/day, was ~15) · 560 queries · 104 pages · avg pos 19.5 (new low-ranked queries, not a loss)
- "vakit" CTR 0.6% → 2.4% · `/en/` 2.9% · `/ur/` home only 2 impr (its queries likely moved to Urdu city pages — watch)
- city pages on page 1 with ~0 clicks: en lahore 147 impr pos 15.7, en dubai 126 / 10.8, ms mecca 103 / 10.9, `/th/` 197 / 8.9
- sitemap 227/244 indexed
Then shipped (188b4ce): today's times + month table + time-bearing description baked at deploy (VAKIT_NOW, 6-hourly redeploy) and Thai city pages; sitemap resubmitted 2026-12-03; indexing requested for /th/wela-lamat/bangkok.html and mecca.html (GSC errored at first, went through on a later try).

**Why:** the change only means something against these numbers.
**How to apply:** from 2026-12-10 on, compare city-page CTR (Dubai, Lahore, Mecca at pos ~10) against the checkpoint, plus Türkiye position and `/en/` + `/ur/` CTR; check `/th/wela-lamat/` got indexed. Urdu copy was checked by a native speaker (2026-11-25); the Thai copy has not been.

**API access (2026-12-10):** the Search Console API works from the terminal: `gcloud auth application-default print-access-token` (hakancelikdev@gmail.com, has the `webmasters` scope) + header `x-goog-user-project: vakitapp-10deb` (API enabled there). POST `https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Ahakancelik.dev/searchAnalytics/query` with a page filter `contains vakit.hakancelik.dev`; `"scope":"generativeAi"` gives the AI Overviews / AI Mode share (no position, no query dimension).
AI baseline 2026-05-18 → 12-09: 24 clicks / 681 impr / CTR 3.5% (whole site 95 / 9.8K / 1.0%); monthly clicks Sep 4 · Oct 4 · Nov 9 · Dec 1–9 6. Clicks come from language home pages (`/` 6, `/de/` 4, `/ar/` 3, `/ru/` 3); city pages ~absent from AI; `/en/` 106 AI impr, 0 clicks; Discover AI 0.
