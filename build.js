#!/usr/bin/env node
/**
 * Vakit landing page generator.
 *
 * Reads content.js (+ locales/*.js through it) and writes fully static pages
 * into docs/:
 *
 *   docs/index.html          Turkish, canonical root
 *   docs/<lang>/index.html   every other language in LANGS, each its own indexable URL
 *   docs/{,<lang>/}{privacy,terms}.html      legal pages, every language
 *   docs/{,<lang>/}android/privacy.html      the Android app's privacy policy (legal/android-privacy.js)
 *   docs/sitemap.xml         every page, cross-linked with hreflang
 *   docs/robots.txt          search + AI crawlers
 *   docs/llms.txt            plain-text summary for AI assistants
 *
 * Why a generator: crawlers that don't execute JavaScript — Googlebot's first
 * pass, GPTBot, ClaudeBot, PerplexityBot — used to see empty <div>s where the
 * features, comparison, reviews and FAQ should be. Everything is baked in now,
 * and the on-page FAQ and the FAQPage structured data come from one array, so
 * they cannot disagree.
 *
 * Usage: npm run build   (from site/)
 */

const fs = require("fs");
const path = require("path");
const C = require("./content.js");
const { validateLocale } = require("./tools/validate.js");

const { SITE, LANGS, LEGAL_LANGS, META, COPY, PRAYERS, FEATURES, SHOWCASE, SHOWCASE_MORE, FEATURE_GROUPS, FEATURE_PREVIEW, DEVICES, COMPARE, REVIEWS, FAQ, LEGAL, storeLink, playLink, clockCities } = C;
const { CITY_PAGES, CITY_COPY, METHODS, TIMES_FROM } = require("./cities.js");

// The Vakit Manifesto — the app's own text in all 25 languages (tools/import-manifesto.js).
const MANIFESTO_RAW = require("./manifesto.js");

// Long-form legal prose: the Turkish + English originals, one module per document.
const PRESS = require("./press.js");
const SUPPORT = require("./support.js");

const LEGAL_COPY = {
  privacy: require("./legal/privacy.js"),
  terms: require("./legal/terms.js"),
  // The Android app's own in-app policy, all 25 languages (tools/import-android-privacy.js).
  androidPrivacy: require("./legal/android-privacy.js"),
};

const DOCS = path.join(__dirname, "docs");
const BUILD_DATE = SITE.updated;

/**
 * The deploy's "now" (VAKIT_NOW, an ISO instant). CI sets it on every deploy and on a
 * schedule (.github/workflows/deploy.yml), so the city pages ship today's times, this
 * month's table and a description naming the times in plain HTML — what Google shows
 * in the result. Without it (a local build, CI's freshness check) the pages carry no
 * date-bound content, so the committed docs/ stay deterministic.
 */
const NOW = process.env.VAKIT_NOW ? new Date(process.env.VAKIT_NOW) : null;
if (NOW && isNaN(NOW)) throw new Error(`VAKIT_NOW is not a date: ${process.env.VAKIT_NOW}`);
/** NOW's calendar date (YYYY-MM-DD) in a time zone. */
function dateIn(tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(NOW)
      .map((x) => [x.type, x.value])
  );
  return `${p.year}-${p.month}-${p.day}`;
}
const ALL = Object.keys(LANGS);

// Every other language: all three documents translated from English, one module
// per language (legal/i18n/<lang>.js). A missing file is reported by check().
const LEGAL_ORIGINAL_LANGS = ["tr", "en"];
// The press kit is written for editors and journalists: Turkish and English only.
const PRESS_LANGS = ["tr", "en"];
const LEGAL_I18N = Object.fromEntries(
  LEGAL_LANGS.filter((l) => !LEGAL_ORIGINAL_LANGS.includes(l)).map((l) => {
    const file = path.join(__dirname, "legal", "i18n", `${l}.js`);
    return [l, fs.existsSync(file) ? require(file) : null];
  })
);
const legalCopy = (key, lang) => LEGAL_COPY[key][lang] || LEGAL_I18N[lang]?.[key];
const legalMeta = (key, lang) => LEGAL[key][lang] || LEGAL_COPY[key][lang]?.meta || LEGAL_I18N[lang]?.[key]?.meta;

const { SCRIPTS, joinsWithoutSpace } = require("./tools/fonts.js");

/* Runs before first paint so a dark-mode visitor never sees a white flash;
   script.js takes over the toggle once the page has loaded. */
const THEME_BOOT = `<script>
      (function () {
        try {
          var t = localStorage.getItem('theme') ||
            (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
          document.documentElement.setAttribute('data-theme', t);
        } catch (e) { /* storage blocked: stay on the light default */ }
      })();
    </script>`;

/* ---------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Resolve {featureCount} / {ratingCount} / {screenCount} placeholders in copy strings. */
function t(lang, key) {
  const raw = COPY[lang][key];
  if (raw === undefined) throw new Error(`Missing copy key "${key}" for "${lang}"`);
  return raw
    .replace(/\{featureCount\}/g, String(FEATURES[lang].length))
    .replace(/\{ratingCount\}/g, SITE.rating.count)
    .replace(/\{screenCount\}/g, String(SHOWCASE[lang].length + showcaseMore(lang).length));
}

/** The manifesto in one language, with its language count filled in. */
function manifesto(lang) {
  const M = MANIFESTO_RAW[lang];
  if (!M) throw new Error(`manifesto.js has no "${lang}" — run tools/import-manifesto.js`);
  const fill = (x) => x.replace(/\{languageCount\}/g, String(ALL.length));
  return { title: fill(M.title), intro: fill(M.intro), principles: M.principles.map((p) => ({ ...p, title: fill(p.title), body: fill(p.body) })) };
}

/** A number in the page's own notation ("4,8" in Turkish), always in Latin digits like the rest of the page. */
const num = (lang, v) =>
  new Intl.NumberFormat(`${LANGS[lang].htmlLang}-u-nu-latn`, { maximumFractionDigits: 1 }).format(Number(v));

/** JSON embedded in HTML: "<" must never close the script early. */
const jsonLd = (obj) => JSON.stringify(obj, null, 2).replace(/</g, "\\u003c");

const pad2 = (n) => String(n).padStart(2, "0");

/** Language-aware path for a page. */
const localUrl = (lang, file = "") => LANGS[lang].path + file;

/** Legal pages exist in Turkish and English only; everyone else reads English. */
const legalLang = (lang) => (LEGAL_LANGS.includes(lang) ? lang : "en");

/** Same rule for the press kit: Turkish and English, everyone else the English page. */
const pressLang = (lang) => (PRESS_LANGS.includes(lang) ? lang : "en");

const shotUrl = (lang, img) => `/assets/screenshots/${LANGS[lang].shots}/${img}.webp`;

/** iPad captures follow the iPhone ones; the Mac and the Watch were captured in Turkish and English only. */
const deviceUrl = (lang, device, img) =>
  `/assets/screenshots/${device === "ipad" || device === "android" ? LANGS[lang].shots : lang === "tr" ? "tr" : "en"}/${device}/${img}.webp`;

const moreUrl = (lang, img) => `/assets/screenshots/${LANGS[lang].shots}/more/${img}.webp`;

/** SHOWCASE_MORE entries this language has a capture for (the `all` ones are required, see check()). */
const showcaseMore = (lang) =>
  SHOWCASE_MORE.filter((m) => m.all || fs.existsSync(path.join(DOCS, moreUrl(lang, m.img))))
    .map((m) => ({ ...m, f: deviceCopy(lang, { feature: m.label }) }));

/** A DEVICES label → copy that already exists in every language (see content.js). */
function deviceCopy(lang, ref) {
  if (ref.feature) {
    const i = FEATURES.en.findIndex((f) => f.n === ref.feature);
    if (i < 0) throw new Error(`DEVICES: no feature named "${ref.feature}"`);
    return FEATURES[lang][i];
  }
  const s = SHOWCASE[lang].find((x) => x.img === ref.showcase);
  if (!s) throw new Error(`DEVICES: no showcase entry "${ref.showcase}"`);
  // Showcase titles are sentences ("Every tool, in one place."); a tab label drops the stop.
  return { n: s.t.replace(/[.。۔]$/u, ""), d: s.d };
}

/**
 * A hand-maintained file in docs/ with a content hash, so a changed styles.css or
 * script.js is fetched again instead of the copy Cloudflare and the browser keep
 * for hours (max-age=14400) — new HTML with old CSS dropped the Android frame.
 */
const assetHashes = {};
const asset = (name) =>
  `/${name}?v=${(assetHashes[name] ??= require("crypto").createHash("sha1").update(fs.readFileSync(path.join(DOCS, name))).digest("hex").slice(0, 10))}`;

/** Link-preview card, rendered per language by tools/make-og.js. */
const ogUrl = (lang) => `/assets/og/${lang}.jpg`;

/** <html> attributes: language, direction, and a script class for typography. */
function htmlAttrs(lang) {
  const L = LANGS[lang];
  return `lang="${L.htmlLang}"${L.rtl ? ' dir="rtl"' : ""} class="script-${L.script}"`;
}

/* ------------------------------------------------------------ structured data */

/**
 * No aggregateRating and no review here. The rating and the quotes come from the
 * App Store, and Google's review-snippet rules say "Don't aggregate reviews or
 * ratings from other websites" — marking them up risks a structured-data manual
 * action (2026-09-11). They stay on the page as plain text.
 */
function appSchema(lang) {
  return {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: META[lang].title,
    description: META[lang].description,
    url: SITE.origin + LANGS[lang].path,
    downloadUrl: SITE.play.live ? [storeLink(), playLink()] : storeLink(),
    installUrl: SITE.play.live ? [storeLink(), playLink()] : storeLink(),
    applicationCategory: "LifestyleApplication",
    operatingSystem: SITE.play.live ? `${SITE.operatingSystem}, Android` : SITE.operatingSystem,
    operatingSystemVersion: minOSText(),
    softwareVersion: SITE.appVersion,
    inLanguage: ALL.map((l) => LANGS[l].htmlLang),
    author: { "@type": "Person", name: SITE.author, url: SITE.authorUrl },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    featureList: FEATURES[lang].map((f) => f.n),
    screenshot: SHOWCASE[lang].map((s) => SITE.origin + shotUrl(lang, s.img)),
    sameAs: SITE.play.live ? [storeLink(), playLink()] : [storeLink()],
  };
}

/** "iOS 16.4+, watchOS 9+, macOS 13+" — one platform's minimum is not the others'. */
function minOSText() {
  const m = SITE.minOS;
  const android = SITE.play.live ? `, Android ${SITE.play.minAndroid}+` : "";
  return `iOS ${m.ios}+, watchOS ${m.watchos}+, macOS ${m.macos}+${android}`;
}

/** `name` is the short brand Google shows as the site name; the page title is the alternate. */
function siteSchema(lang) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.appName,
    alternateName: META[lang].title,
    url: SITE.origin + LANGS[lang].path,
    inLanguage: LANGS[lang].htmlLang,
    publisher: { "@type": "Person", name: SITE.author, url: SITE.authorUrl },
  };
}

function faqSchema(lang) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs(lang).map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/**
 * The FAQ as shown: once the Play listing is live (SITE.play.live), the Android
 * question follows "Which devices does it run on?" — page, FAQPage data and llms.txt
 * read this one function, so they stay identical.
 */
const ANDROID_FAQ_AFTER = 5;
/** "live" (public Play listing), "test" (closed testing, SITE.play.test) or null. */
const playStage = () => (SITE.play.live ? "live" : SITE.play.test ? "test" : null);
function faqs(lang) {
  const stage = playStage();
  if (!stage) return FAQ[lang];
  const list = FAQ[lang].slice();
  const a = t(lang, stage === "live" ? "faq-android-a" : "faq-android-a-test");
  list.splice(ANDROID_FAQ_AFTER + 1, 0, { q: t(lang, "faq-android-q"), a });
  return list;
}

/** The Google Play button next to an App Store one: the listing when live, the
 *  on-page "join the closed test" steps while testing, nothing otherwise. */
function playButton(lang, where) {
  const stage = playStage();
  if (!stage) return "";
  const href = stage === "live" ? playLink(`site-${where}-${lang}`) : "#android";
  return `
      <a href="${href}" class="btn-primary btn-play">
        ${PLAY_LOGO}
        <span>${esc(t(lang, stage === "live" ? "playCta" : "playTestCta"))}</span>
      </a>`;
}

/** Closed testing: the two steps (join the group, then opt in on Play). */
function androidTestSection(lang) {
  if (playStage() !== "test") return "";
  const gap = joinsWithoutSpace(LANGS[lang].script) ? "" : " ";
  return `
<!-- ========== ANDROID — CLOSED TEST ========== -->
<section class="android-test" id="android">
  <div class="at-card">
    <h2 class="sec-title"><span>${esc(t(lang, "and-h1"))}</span>${gap}<em>${esc(t(lang, "and-h2"))}</em></h2>
    <p class="at-lede">${esc(t(lang, "and-p"))}</p>
    <div class="at-steps">
      <a href="${SITE.play.test.group}" class="btn-ghost at-step" rel="noopener">${esc(t(lang, "and-s1"))} <span class="at-arrow" aria-hidden="true">→</span></a>
      <a href="${SITE.play.test.optIn}" class="btn-primary at-step" rel="noopener">
        ${PLAY_LOGO}
        <span>${esc(t(lang, "and-s2"))}</span>
      </a>
    </div>
    <p class="at-note">${esc(t(lang, "and-note"))}</p>
  </div>
</section>
`;
}

/** Everything script.js needs for the live clock, in the page's language. */
function clockData(lang) {
  return {
    lang,
    dateLocale: `${LANGS[lang].htmlLang}-u-ca-gregory-nu-latn`,
    prayers: PRAYERS[lang],
    cities: clockCities(lang).map(({ id, name, lat, lon, method }) => ({ id, name, lat, lon, method })),
  };
}

/* ----------------------------------------------------------------- sections */

function hreflangLinks(urlFor) {
  return (
    ALL.map((l) => `<link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${urlFor(l)}">`).join("\n    ") +
    `\n    <link rel="alternate" hreflang="x-default" href="${urlFor("en")}">`
  );
}

const GLOBE =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z"/></svg>';

/** Language picker: plain links, so crawlers can reach every language from every page. */
function langMenu(lang, file = "") {
  const items = ALL.map((l) => {
    const L = LANGS[l];
    const attrs = l === lang ? ' aria-current="page"' : ` hreflang="${L.htmlLang}"`;
    return `<li><a href="${L.path}${file}" data-lang="${l}" lang="${L.htmlLang}" dir="${L.rtl ? "rtl" : "ltr"}"${attrs}>${esc(L.name)}</a></li>`;
  }).join("\n        ");
  return `<details class="lang-menu" data-close-label="${esc(t(lang, "closeLabel"))}">
      <summary aria-label="${esc(t(lang, "langLabel"))}">${GLOBE}<span>${esc(LANGS[lang].name)}</span></summary>
      <ul class="lang-list">
        ${items}
      </ul>
    </details>`;
}

/**
 * The highlights gallery: every iPhone screen in its own phone, side by side,
 * with its title and description underneath — SHOWCASE first, then the extra
 * screens this language has a capture for (SHOWCASE_MORE, labelled with feature copy).
 */
function galleryItems(lang) {
  const items = SHOWCASE[lang]
    .map((s) => ({ src: shotUrl(lang, s.img), t: s.t, d: s.d }))
    .concat(showcaseMore(lang).map((m) => ({ src: moreUrl(lang, m.img), t: m.f.n, d: m.f.d })));
  return items
    .map((it) => `        <li class="g-item">
          <div class="phone"><div class="phone-screen"><img src="${it.src}" alt="${esc(it.t)}" width="390" height="844" loading="lazy" decoding="async"></div></div>
          <h3 class="g-title">${esc(it.t)}</h3>
          <p class="g-desc">${esc(it.d)}</p>
        </li>`)
    .join("\n");
}

/** The round arrow buttons under a gallery (pointer shortcut; script.js wires them). */
function galleryControls() {
  return `  <!-- Pointer shortcuts only: the gallery itself scrolls by swipe, trackpad or arrow keys. -->
  <div class="g-controls" aria-hidden="true">
    <button class="g-btn g-prev" tabindex="-1" disabled>${CHEVRON("prev")}</button>
    <button class="g-btn g-next" tabindex="-1">${CHEVRON("next")}</button>
  </div>`;
}

/**
 * One device of the iPad · Mac · Apple Watch section: its name and line, then
 * every captured screen side by side — the same gallery as the iPhone's.
 * Labels and descriptions reuse FEATURES/SHOWCASE copy (deviceCopy).
 */
function deviceRow(lang, device) {
  const D = DEVICES[device];
  // Android: no feature entry to borrow a caption from (FEATURES describes the
  // iOS app). While testing, the line under it is the test's own and the button
  // leads to the two steps; once live, the button is the Play badge.
  if (device === "android" && !playStage()) return "";
  const cap = device === "android"
    ? { n: "Android", d: playStage() === "test" ? t(lang, "and-p") : "" }
    : deviceCopy(lang, D.caption);
  const size = { ipad: 'width="900" height="1200"', mac: 'width="1200" height="914"', watch: 'width="396" height="484"', android: 'width="780" height="1734"' }[device];
  const items = D.shots
    .map((s, i) => {
      const label = deviceCopy(lang, s.label);
      // The Mac's menu bar extra sits over the first window, as it does on a desktop.
      const menuBar = device === "mac" && i === 0
        ? `<img class="mac-menubar" src="${deviceUrl(lang, "mac", "menu-bar")}" alt="" width="360" height="389" loading="lazy" decoding="async">`
        : "";
      return `        <li class="g-item">
          <div class="dv-frame ${device}"><div class="dv-screen"><img src="${deviceUrl(lang, device, s.img)}" alt="${esc(`${cap.n} · ${label.n}`)}" ${size} loading="lazy" decoding="async"></div>${menuBar}</div>
          <h4 class="g-title">${esc(label.n)}</h4>${device === "android" ? "" : `
          <p class="g-desc">${esc(label.d)}</p>`}
        </li>`;
    })
    .join("\n");
  return `<div class="dv-row dv-${device}">
  <div class="sec-head">
    <h3 class="dv-name">${esc(cap.n)}</h3>${cap.d ? `
    <p class="dv-desc">${esc(cap.d)}</p>` : ""}${device === "android" ? `
    <div class="dv-actions">${playButton(lang, "devices")}
    </div>` : ""}
  </div>
  <div class="gallery" tabindex="0" role="region" aria-label="${esc(cap.n)}">
    <ul class="g-track">
${items}
    </ul>
  </div>
${galleryControls()}
</div>`;
}

/** FEATURE_GROUPS as indexes into FEATURES; every feature in exactly one group. */
function featureGroupIndexes() {
  const seen = new Set();
  const groups = FEATURE_GROUPS.map((names) =>
    names.map((name) => {
      const i = FEATURES.en.findIndex((f) => f.n === name);
      if (i < 0) throw new Error(`FEATURE_GROUPS: no feature named "${name}"`);
      if (seen.has(i)) throw new Error(`FEATURE_GROUPS: "${name}" is in more than one group`);
      seen.add(i);
      return i;
    }));
  const missing = FEATURES.en.filter((_, i) => !seen.has(i)).map((f) => f.n);
  if (missing.length) throw new Error(`FEATURE_GROUPS: not in any group: ${missing.join(", ")}`);
  return groups;
}

/**
 * Features in groups. Until "show all" is tapped, each group shows its first
 * FEATURE_PREVIEW entries;
 * the rest are still in the HTML, so crawlers read every feature.
 */
function featureGroups(lang) {
  const list = FEATURES[lang];
  return featureGroupIndexes()
    .map((idxs, g) => {
      const cells = idxs
        .map((i, k) => {
          const f = list[i];
          const cls = k >= FEATURE_PREVIEW ? " f-extra" : "";
          return (
            `          <li class="f-cell${cls}">` +
            // A heading, not a div: these names are the page's keyword-bearing
            // headings (the showcase titles are poetic).
            `<h4 class="f-name">${esc(f.n)}</h4>` +
            `<p class="f-desc">${esc(f.d)}</p></li>`
          );
        })
        .join("\n");
      return `      <div class="f-group">
        <h3 class="f-group-title">${esc(t(lang, `fg-${g + 1}`))}<span class="f-group-count">${idxs.length}</span></h3>
        <ul class="f-list">
${cells}
        </ul>
      </div>`;
    })
    .join("\n");
}

/**
 * The six prayer rows, with placeholder times so the band doesn't jump when real ones
 * arrive — or, on a city page built with VAKIT_NOW, today's times (script.js redraws them).
 */
function clockRows(lang, times) {
  return ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]
    .map((k, i) => `        <div class="clock-row"><span class="clock-name"><span class="dot"></span>${esc(PRAYERS[lang][k])}</span><span class="clock-t">${times ? times[i] : "--:--"}</span></div>`)
    .join("\n");
}

function compareTable(lang) {
  const head =
    `        <div class="compare-row head">` +
    `<div class="compare-cell">${esc(t(lang, "c-head-f"))}</div>` +
    `<div class="compare-cell">${esc(t(lang, "c-head-o"))}</div>` +
    `<div class="compare-cell">${esc(t(lang, "c-head-v"))}</div></div>`;
  const rows = COMPARE[lang]
    .map(
      (r) =>
        `        <div class="compare-row">` +
        `<div class="compare-cell feat">${esc(r.f)}</div>` +
        `<div class="compare-cell other" data-label="${esc(t(lang, "c-head-o"))}">${esc(r.o)}</div>` +
        `<div class="compare-cell vakit" data-label="${esc(t(lang, "c-head-v"))}">${esc(r.v)}</div></div>`
    )
    .join("\n");
  return head + "\n" + rows;
}

function reviewGrid(lang) {
  return REVIEWS[lang]
    .map(
      (r) =>
        `        <article class="t-card">` +
        `<div class="t-stars" aria-hidden="true">★★★★★</div>` +
        `<div class="t-title">${esc(r.t)}</div>` +
        `<p class="t-body">${esc(r.b)}</p>` +
        `<div class="t-author"><span>${esc(r.n)}</span><span>App Store</span></div></article>`
    )
    .join("\n");
}

function faqList(lang) {
  return faqs(lang)
    .map(
      (f, i) =>
        `        <div class="faq-item${i === 0 ? " on" : ""}">` +
        `<button class="faq-q" aria-expanded="${i === 0}">${esc(f.q)}<span class="faq-icon">+</span></button>` +
        `<div class="faq-a"><div class="faq-a-inner">${esc(f.a)}</div></div></div>`
    )
    .join("\n");
}

const PLAY_LOGO =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.2 2.3c-.3.3-.4.7-.4 1.2v17c0 .5.1.9.4 1.2l9.5-9.7-9.5-9.7zm10.6 10.8 2.6 2.7-11.3 6.5c-.4.2-.8.3-1.1.2l9.8-9.4zm3.9-3.6 2.4 1.4c.9.5.9 1.8 0 2.3l-2.4 1.4-2.8-2.6 2.8-2.5zM6.1 1.7c.3-.1.7 0 1.1.2l11.3 6.5-2.6 2.7-9.8-9.4z"/></svg>';

const APPLE_LOGO =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.6 13.4c0-2.4 2-3.5 2.1-3.6-1.1-1.6-2.8-1.8-3.4-1.9-1.5-.1-2.8.9-3.6.9-.7 0-1.9-.9-3.1-.9-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.5.8 1.2 1.7 2.4 3 2.4 1.2 0 1.6-.8 3-.8s1.8.8 3.1.8c1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.6-3.8zm-2.5-7.1c.6-.8 1.1-1.9 1-3-.9.1-2 .6-2.7 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2-.5 2.7-1.3z"/></svg>';

/* Line icons in the SF Symbols spirit: 24 px grid, 1.6 stroke, round caps. */
const ICON = (d) => `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TRUST_ICONS = [
  // no account: a person, crossed out
  ICON('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/><path d="M4 4l16 16"/>'),
  // calculated on the phone
  ICON('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 5h3"/><path d="M12 9.5v3.2l2 1.3"/>'),
  // the exact location stays out
  ICON('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  // a short, plain policy
  ICON('<path d="M7 2.5h7l4 4v15H7a1.5 1.5 0 0 1-1.5-1.5V4A1.5 1.5 0 0 1 7 2.5z"/><path d="M14 2.5V7h4"/><path d="M9 12h6M9 15.5h6"/>'),
];
const CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SUN = '<svg class="i-sun" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
const MOON = '<svg class="i-moon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
const CHEVRON = (dir) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`;

/** Footer of the home and manifesto pages. */
function siteFooter(lang) {
  const legal = legalLang(lang);
  return `<footer>
  <div class="foot-brand">
    <img src="/assets/app-icon-24.png" alt="" class="foot-mark-img" width="26" height="26">
    ${esc(SITE.appName)}
  </div>
  <div class="foot-links">
    <a href="${localUrl(lang, "manifesto.html")}">${esc(manifesto(lang).title)}</a>
${CITY_LANGS.includes(lang) ? `    <a href="${cityHubUrl(lang)}">${esc(CITY_COPY[lang].footLink)}</a>\n` : ""}    <a href="${localUrl(legal, "privacy.html")}"${legal !== lang ? ' hreflang="en"' : ""}>${esc(t(lang, "footPrivacy"))}</a>
    <a href="${localUrl(legal, "terms.html")}"${legal !== lang ? ' hreflang="en"' : ""}>${esc(t(lang, "footTerms"))}</a>
    <a href="${localUrl(pressLang(lang), "press.html")}"${pressLang(lang) !== lang ? ' hreflang="en"' : ""}>${esc(t(lang, "footPress"))}</a>
    <a href="${SITE.repoUrl}">GitHub</a>
    <a href="mailto:${SITE.email}">${esc(t(lang, "footContact"))}</a>
    <a href="${SITE.feedbackUrl}" target="_blank" rel="noopener">${esc(t(lang, "footFeedback"))}</a>
  </div>
  <div class="foot-sig">${esc(t(lang, "footSig"))}</div>
</footer>`;
}

/* Manifesto icons, one per principle, after the SF Symbols the app uses. */
const MF_ICONS = {
  offline: ICON('<path d="M2.5 9.2a14 14 0 0 1 19 0"/><path d="M5.6 12.6a9.4 9.4 0 0 1 12.8 0"/><path d="M8.8 16a5 5 0 0 1 6.4 0"/><circle cx="12" cy="19.3" r=".6"/><path d="M3.5 3.5l17 17"/>'),
  noAds: ICON('<path d="M12 2.8l7.5 3v5.7c0 4.6-3.2 8.3-7.5 9.7-4.3-1.4-7.5-5.1-7.5-9.7V5.8z"/><path d="M4 4l16 16"/>'),
  noPaywall: ICON('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.6"/><path d="M12 14.5v2"/>'),
  accessible: ICON('<circle cx="12" cy="4.6" r="1.7"/><path d="M5 8.6l7 1.4 7-1.4"/><path d="M12 10v4.6l-3 6"/><path d="M12 14.6l3 6"/>'),
  correct: ICON('<path d="M12 2.8l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.8 2.6.8 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21.2l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.8-2.6-.8-2.6 2.2-1.6.8-2.6 2.7.1z"/><path d="M8.7 12.1l2.2 2.2 4.4-4.5"/>'),
  worldwide: ICON('<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z"/>'),
  privacy: ICON('<path d="M12 2.8l7.5 3v5.7c0 4.6-3.2 8.3-7.5 9.7-4.3-1.4-7.5-5.1-7.5-9.7V5.8z"/><rect x="9.3" y="11" width="5.4" height="4.6" rx="1"/><path d="M10.4 11V9.8a1.6 1.6 0 0 1 3.2 0V11"/>'),
  calm: ICON('<path d="M6.3 16.5h11.4l-1.7-2.3V10a4 4 0 0 0-8 0v4.2z"/><path d="M10.2 19.2a2 2 0 0 0 3.6 0"/><path d="M4 4l16 16"/>'),
  languages: ICON('<path d="M4 4.5h9.5A1.5 1.5 0 0 1 15 6v5a1.5 1.5 0 0 1-1.5 1.5H8.8L6 15v-2.5H4A1.5 1.5 0 0 1 2.5 11V6A1.5 1.5 0 0 1 4 4.5z"/><path d="M17.5 8.5H20A1.5 1.5 0 0 1 21.5 10v5a1.5 1.5 0 0 1-1.5 1.5h-1.5V19l-2.8-2.5H11"/>'),
  together: ICON('<path d="M12 20s-7.5-4.4-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.6 12 20 12 20z"/>'),
};

/**
 * The Vakit Manifesto: the app's ten principles, one page per language. The text is
 * the app's own (manifesto.js, imported by tools/import-manifesto.js), shown as is.
 */
function manifestoPage(lang) {
  const L = LANGS[lang];
  const M = manifesto(lang);
  const file = "manifesto.html";
  const canonical = SITE.origin + localUrl(lang, file);
  const ogImage = SITE.origin + ogUrl(lang);
  const gap = joinsWithoutSpace(L.script) ? "" : " ";
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: M.title,
    description: M.intro,
    url: canonical,
    inLanguage: L.htmlLang,
    isPartOf: { "@type": "WebSite", name: SITE.appName, url: SITE.origin + L.path },
  };
  const items = M.principles
    .map((p) => `    <li class="mf-item">
      <span class="mf-icon">${MF_ICONS[p.id]}</span>
      <div class="mf-text">
        <h2>${esc(p.title)}</h2>
        <p>${esc(p.body)}</p>
      </div>
    </li>`)
    .join("\n");

  return `<!DOCTYPE html>
<html ${htmlAttrs(lang)}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${THEME_BOOT}
    <title>${esc(M.title)}</title>
    <meta name="description" content="${esc(M.intro)}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <meta property="og:type" content="article">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${esc(M.title)}">
    <meta property="og:description" content="${esc(M.intro)}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:site_name" content="${esc(SITE.appName)}">
    <meta property="og:locale" content="${L.ogLocale}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(M.title)}">
    <meta name="twitter:description" content="${esc(M.intro)}">
    <meta name="twitter:image" content="${ogImage}">
    <meta name="theme-color" content="${SITE.themeColor}">
    <meta name="apple-itunes-app" content="app-id=${SITE.appStoreId}">
    <link rel="canonical" href="${canonical}">
    ${hreflangLinks((l) => SITE.origin + localUrl(l, file))}
    <link rel="icon" type="image/x-icon" href="/assets/favicon.ico">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png">
    <link rel="stylesheet" href="${asset("styles.css")}">
    <script type="application/ld+json">
${jsonLd(schema)}
    </script>
</head>
<body>

<nav class="nav">
  <a class="nav-brand" href="${L.path}">
    <img src="/assets/app-icon-32.png" alt="" class="nav-mark-img" width="28" height="28">
    <div class="nav-brand-text">${esc(SITE.appName)}</div>
  </a>
  <div class="nav-links">
    <a href="${L.path}#showcase">${esc(t(lang, "features"))}</a>
    <a href="${L.path}#trust">${esc(t(lang, "trust"))}</a>
    <a href="${L.path}#reviews">${esc(t(lang, "reviews"))}</a>
    <a href="${L.path}#faq">${esc(t(lang, "faq"))}</a>
  </div>
  <div class="nav-cta">
    <button class="nav-theme" id="themeToggle" aria-label="${esc(t(lang, "themeLabel"))}">${SUN}${MOON}</button>
    ${langMenu(lang, file)}
    <a href="${storeLink(`site-nav-${lang}`)}" class="nav-dl">${esc(t(lang, "download"))}</a>
  </div>
  <button class="nav-toggle" aria-label="${esc(t(lang, "menuLabel"))}">&#8801;</button>
</nav>

<main class="mf">
  <header class="mf-head">
    <p class="sec-eye">${esc(t(lang, "h1a"))}${gap}${esc(t(lang, "h1b"))}${gap}${esc(t(lang, "h1c"))}</p>
    <h1 class="mf-title">${esc(M.title)}</h1>
    <p class="mf-intro">${esc(M.intro)}</p>
  </header>
  <ol class="mf-list">
${items}
  </ol>

  <section class="final mf-final" id="download">
    <div class="final-mark"><img src="/assets/apple-touch-icon.png" alt="${esc(SITE.appName)}" width="88" height="88" loading="lazy" decoding="async"></div>
    <h2 class="sec-title"><span>${esc(t(lang, "fin-h1"))}</span>${gap}<em>${esc(t(lang, "fin-h2"))}</em></h2>
    <p>${esc(t(lang, "fin-p"))}</p>
    <div class="final-actions">
      <a href="${storeLink(`site-manifesto-${lang}`)}" class="btn-primary">
        ${APPLE_LOGO}
        <span>${esc(t(lang, "downloadCta2"))}</span>
      </a>
      <a href="${L.path}#showcase" class="btn-ghost">${esc(t(lang, "explore"))}</a>
    </div>
  </section>
</main>

${siteFooter(lang)}

<script src="${asset("script.js")}"></script>
</body>
</html>
`;
}

/* Sections shared by the home page and the city pages. */

function showcaseSection(lang) {
  const gap = joinsWithoutSpace(LANGS[lang].script) ? "" : " ";
  return `<section class="showcase" id="showcase">
  <div class="sec-head">
    <p class="sec-eye">${esc(t(lang, "sc-head"))}</p>
    <h2 class="sec-title"><span>${esc(t(lang, "sc-h2a"))}</span>${gap}<em>${esc(t(lang, "sc-h2b"))}</em></h2>
    <p class="sec-lede">${esc(t(lang, "sc-lede"))}</p>
  </div>
  <div class="gallery" tabindex="0" role="region" aria-label="${esc(t(lang, "sc-h2a") + gap + t(lang, "sc-h2b"))}">
    <ul class="g-track">
${galleryItems(lang)}
    </ul>
  </div>
${galleryControls()}
</section>`;
}

function trustSection(lang) {
  const gap = joinsWithoutSpace(LANGS[lang].script) ? "" : " ";
  return `<section class="trust" id="trust">
  <div class="trust-inner">
    <p class="sec-eye">${esc(t(lang, "trust-eye"))}</p>
    <h2 class="sec-title">
      <span>${esc(t(lang, "trust-h1"))}</span>${gap}<span>${esc(t(lang, "trust-h2"))}</span>${gap}<em>${esc(t(lang, "trust-h3"))}</em>
    </h2>
    <p class="trust-lede">${esc(t(lang, "trust-lede"))}</p>
    <div class="trust-grid">
${[1, 2, 3, 4].map((i) => `      <div class="trust-cell">
        <div class="trust-icon">${TRUST_ICONS[i - 1]}</div>
        <h3>${esc(t(lang, `t-${i}a`))}</h3>
        <p>${esc(t(lang, `t-${i}b`))}</p>
      </div>`).join("\n")}
    </div>

    <!-- What other prayer apps get wrong, line by line. Part of the trust section:
         privacy is its first answer, the rest follow. -->
    <div class="compare" id="compare">
      <p class="compare-lede">${esc(t(lang, "c-lede"))}</p>
      <div class="compare-table" id="compareTable" tabindex="0" role="region" aria-label="${esc(t(lang, "c-lede"))}">
${compareTable(lang)}
      </div>
    </div>
  </div>
</section>`;
}

function reviewsSection(lang) {
  const gap = joinsWithoutSpace(LANGS[lang].script) ? "" : " ";
  const note = t(lang, "r-note");
  return `<section class="testimonials" id="reviews">
  <div class="t-inner">
    <div class="t-head">
      <h2 class="sec-title"><span>${esc(t(lang, "r-h1"))}</span>${gap}<em>${esc(t(lang, "r-h2"))}</em></h2>
      <div class="t-meta">
        <span>${esc(t(lang, "r-m1"))}</span>
        <b>${num(lang, SITE.rating.value)} <span class="star" aria-hidden="true">★</span></b>
        <span>${esc(t(lang, "r-m2"))}</span>
      </div>
    </div>
${note ? `    <p class="t-note">${esc(note)}</p>\n` : ""}    <div class="t-grid" id="testGrid" tabindex="0" role="region" aria-label="${esc(t(lang, "r-h1") + (gap || " ") + t(lang, "r-h2"))}">
${reviewGrid(lang)}
    </div>
  </div>
</section>`;
}

/* -------------------------------------------------------------------- page */

function page(lang) {
  const L = LANGS[lang];
  const m = META[lang];
  const canonical = SITE.origin + L.path;
  const ogImage = SITE.origin + ogUrl(lang);
  // Split headings join with a space — except in Chinese and Japanese, which don't space words.
  const gap = joinsWithoutSpace(L.script) ? "" : " ";

  return `<!DOCTYPE html>
<html ${htmlAttrs(lang)}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${THEME_BOOT}

    <!-- Primary Meta Tags -->
    <title>${esc(m.title)}</title>
    <meta name="description" content="${esc(m.description)}">
    <meta name="keywords" content="${esc(m.keywords)}">
    <meta name="author" content="${esc(SITE.author)}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">

    <!-- Open Graph -->
    <meta property="og:type" content="website">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${esc(m.title)}">
    <meta property="og:description" content="${esc(m.description)}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(m.title)}">
    <meta property="og:site_name" content="${esc(SITE.appName)}">
    <meta property="og:locale" content="${L.ogLocale}">
${ALL.filter((l) => l !== lang).map((l) => `    <meta property="og:locale:alternate" content="${LANGS[l].ogLocale}">`).join("\n")}

    <!-- Twitter -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:url" content="${canonical}">
    <meta name="twitter:title" content="${esc(m.title)}">
    <meta name="twitter:description" content="${esc(m.description)}">
    <meta name="twitter:image" content="${ogImage}">
    <meta name="twitter:creator" content="@hakancelikdev">

    <!-- Apple / theme -->
    <meta name="theme-color" content="${SITE.themeColor}">
    <meta name="msapplication-TileColor" content="${SITE.themeColor}">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="light-content">
    <meta name="apple-mobile-web-app-title" content="${esc(SITE.appName)}">
    <meta name="application-name" content="${esc(SITE.appName)}">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-itunes-app" content="app-id=6748356813">

    <!-- Canonical + hreflang -->
    <link rel="canonical" href="${canonical}">
    ${hreflangLinks((l) => SITE.origin + LANGS[l].path)}

    <!-- Favicon -->
    <link rel="icon" type="image/x-icon" href="/assets/favicon.ico">
    <link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16x16.png">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48x48.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png">
    <link rel="icon" type="image/png" sizes="192x192" href="/assets/android-chrome-192x192.png">
    <link rel="icon" type="image/png" sizes="512x512" href="/assets/android-chrome-512x512.png">
    <link rel="manifest" href="/assets/site.webmanifest">

    <!-- The live clock's first request; opening the connection early saves its handshake. -->
    <link rel="preconnect" href="https://api.aladhan.com" crossorigin>
    <link rel="stylesheet" href="${asset("styles.css")}">

    <!-- Structured Data -->
    <script type="application/ld+json">
${jsonLd(appSchema(lang))}
    </script>
    <script type="application/ld+json">
${jsonLd(siteSchema(lang))}
    </script>
    <script type="application/ld+json">
${jsonLd(faqSchema(lang))}
    </script>

    <script src="${asset("language-detection.js")}"></script>
</head>
<body>

<!-- ========== NAV ========== -->
<nav class="nav">
  <div class="nav-brand">
    <img src="/assets/app-icon-32.png" alt="" class="nav-mark-img" width="28" height="28">
    <div class="nav-brand-text">${esc(SITE.appName)}</div>
  </div>
  <div class="nav-links">
    <a href="#showcase">${esc(t(lang, "features"))}</a>
    <a href="#trust">${esc(t(lang, "trust"))}</a>
    <a href="#reviews">${esc(t(lang, "reviews"))}</a>
    <a href="#faq">${esc(t(lang, "faq"))}</a>
  </div>
  <div class="nav-cta">
    <button class="nav-theme" id="themeToggle" aria-label="${esc(t(lang, "themeLabel"))}">${SUN}${MOON}</button>
    ${langMenu(lang)}
    <a href="${storeLink(`site-nav-${lang}`)}" class="nav-dl">${esc(t(lang, "download"))}</a>
  </div>
  <button class="nav-toggle" aria-label="${esc(t(lang, "menuLabel"))}">&#8801;</button>
</nav>

<main>

<!-- ========== HERO ========== -->
<section class="hero">
  <div class="hero-left">
    <div class="eyebrow">${esc(t(lang, "eyebrow"))}</div>
    <!-- The headline is the manifesto's question answered in one line; tapping it
         opens the manifesto, as the same sentence does in the app's Support Center. -->
    <h1><a class="h1-link" href="${localUrl(lang, "manifesto.html")}">
      <span>${esc(t(lang, "h1a"))}</span><br>
      <span>${esc(t(lang, "h1b"))}</span>${gap}<em>${esc(t(lang, "h1c"))}</em><span class="h1-go" aria-hidden="true">${CHEVRON("next")}</span>
    </a></h1>
    <p class="hero-sub">${esc(t(lang, "heroSub"))}</p>
    <div class="hero-actions">
      <a href="${storeLink(`site-hero-${lang}`)}" class="btn-primary">
        ${APPLE_LOGO}
        <span>${esc(t(lang, "downloadCta"))}</span>
      </a>${playButton(lang, "hero")}
      <a href="#showcase" class="btn-ghost">${esc(t(lang, "seeScreens"))}</a>
    </div>
    <!-- The four promises, as small print under the button. -->
    <ul class="hero-pillars">
${t(lang, "pillars").split(" · ").map((p) => `      <li>${CHECK}${esc(p)}</li>`).join("\n")}
    </ul>

    <div class="hero-proof">
      <div class="proof">
        <div class="proof-val">${num(lang, SITE.rating.value)}<span class="star"> ★</span></div>
        <div class="proof-lbl">${esc(t(lang, "p1"))}</div>
      </div>
      <div class="proof">
        <div class="proof-val">${SITE.calcMethods}</div>
        <div class="proof-lbl">${esc(t(lang, "p3"))}</div>
      </div>
      <div class="proof">
        <div class="proof-val">${ALL.length}</div>
        <div class="proof-lbl">${esc(t(lang, "p4"))}</div>
      </div>
    </div>
  </div>

  <!-- The app itself, first thing on the page: the prayer screen's sky. It starts
       after the page has loaded (script.js), so it never competes with the text. -->
  <div class="hero-phone">
    <div class="phone">
      <div class="phone-screen">
        <video class="phone-video" id="heroVideo" src="/assets/video/sky-${L.video}.mp4" poster="/assets/video/sky-${L.video}-poster.webp" width="390" height="844" muted loop playsinline preload="none" aria-label="${esc(t(lang, "videoLabel"))}"></video>
      </div>
    </div>
  </div>
</section>

<!-- ========== LIVE CLOCK ========== -->
<section class="clock" id="clock" data-state="loading" aria-label="${esc(t(lang, "nextPrayer"))}">
  <div class="clock-inner">
    <div class="clock-top">
      <span class="clock-loc" id="loc">${esc(C.CITIES[lang][L.city])}</span>
      <span class="clock-date" id="date">&nbsp;</span>
    </div>
    <div class="city-selector" id="citySelector"></div>
    <div class="clock-next">
      <div class="clock-next-lbl">${esc(t(lang, "nextPrayer"))}</div>
      <div class="clock-next-name" id="nextName">&nbsp;</div>
      <div class="clock-countdown" id="countdown">00<span class="sep">:</span>00<span class="sep">:</span>00</div>
      <div class="clock-bar-wrap"><div class="clock-bar" id="clockBar" style="width:0%"></div></div>
    </div>
    <div class="clock-list" id="clockList">
${clockRows(lang)}
    </div>
  </div>
</section>

<!-- ========== SHOWCASE: every screen, side by side ========== -->
${showcaseSection(lang)}

<!-- ========== IPAD · MAC · APPLE WATCH (· ANDROID): one gallery per device ========== -->
<section class="devices" id="devices">
  <div class="sec-head">
    <p class="sec-eye">iPad · Mac · Apple Watch${playStage() ? " · Android" : ""}</p>
  </div>
${deviceRow(lang, "ipad")}
${deviceRow(lang, "mac")}
${deviceRow(lang, "watch")}
${deviceRow(lang, "android")}
</section>

<!-- ========== TRUST / EMANET ========== -->
${trustSection(lang)}

<!-- ========== FEATURES ========== -->
<section class="feats" id="features">
  <div class="f-inner">
    <div class="f-head">
      <p class="sec-eye">${esc(t(lang, "f-eye"))}</p>
      <h2 class="sec-title"><span>${esc(t(lang, "f-h1"))}</span>${gap}<em>${esc(t(lang, "f-h2"))}</em></h2>
    </div>
    <div class="f-groups is-collapsed" id="featGroups">
${featureGroups(lang)}
    </div>
    <button class="f-all" id="featAll" aria-controls="featGroups" aria-expanded="false">${esc(t(lang, "f-all"))}</button>
  </div>
</section>

<!-- ========== TESTIMONIALS ========== -->
${reviewsSection(lang)}

<!-- ========== FAQ ========== -->
<section class="faq" id="faq">
  <div class="faq-inner">
    <h2 class="sec-title"><span>${esc(t(lang, "q-h1"))}</span>${gap}<em>${esc(t(lang, "q-h2"))}</em></h2>
    <div class="faq-list" id="faqList">
${faqList(lang)}
    </div>
  </div>
</section>

${androidTestSection(lang)}
<!-- ========== FINAL CTA ========== -->
<section class="final" id="download">
  <div class="final-mark"><img src="/assets/apple-touch-icon.png" alt="${esc(SITE.appName)}" width="88" height="88" loading="lazy" decoding="async"></div>
  <h2 class="sec-title"><span>${esc(t(lang, "fin-h1"))}</span>${gap}<em>${esc(t(lang, "fin-h2"))}</em></h2>
  <p>${esc(t(lang, "fin-p"))}</p>
  <div class="final-actions">
    <a href="${storeLink(`site-final-${lang}`)}" class="btn-primary">
      ${APPLE_LOGO}
      <span>${esc(t(lang, "downloadCta2"))}</span>
    </a>${playButton(lang, "final")}
    <a href="#showcase" class="btn-ghost">${esc(t(lang, "explore"))}</a>
  </div>
</section>

</main>

${siteFooter(lang)}

<!-- Phones only: a download button that stays in reach on a long page. Hidden
     while the hero's or the closing section's own button is on screen (script.js). -->
<aside class="dock" id="dock" aria-label="${esc(t(lang, "download"))}">
  <a href="${storeLink(`site-dock-${lang}`)}" class="btn-primary">
    ${APPLE_LOGO}
    <span>${esc(t(lang, "downloadCta"))}</span>
  </a>${playButton(lang, "dock")}
</aside>

<script id="vakit-data" type="application/json">${jsonLd(clockData(lang))}</script>
<script src="${asset("script.js")}"></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------- legal pages */

/* Shared by all three legal documents — kept identical to the inline block the
   hand-written pages used, so their appearance is unchanged. */
const LEGAL_STYLE = `      .legal-page { padding: 96px 40px 80px; max-width: 820px; margin: 0 auto }
      .legal-page h1 { font-size: clamp(40px, 5vw, 64px); font-weight: 700; line-height: 1.06; letter-spacing: -0.03em; margin-bottom: 16px }
      .legal-page h1 em { font-style: normal; color: var(--ink-3) }
      .legal-notice { font-size: 14px; line-height: 1.6; color: var(--ink-3); border-inline-start: 2px solid var(--accent-ink); padding-inline-start: 14px; margin-bottom: 28px }
      .legal-notice a { color: var(--accent-ink); text-decoration: underline }
      .legal-desc { font-size: 19px; line-height: 1.55; color: var(--ink-2); margin-bottom: 40px; white-space: pre-line }
      .legal-card { background: var(--bg-2); border-radius: 22px; padding: 32px 34px; margin-bottom: 16px }
      .legal-card h2 { font-size: 21px; font-weight: 600; letter-spacing: -0.01em; margin-bottom: 12px }
      .legal-card p { font-size: 15px; line-height: 1.7; color: var(--ink-2); white-space: pre-line }
      .legal-contact { margin-top: 48px; text-align: center; font-size: 14px; color: var(--ink-3) }
      .legal-contact a { color: var(--accent-ink); transition: color .2s }
      .legal-contact a:hover { color: var(--ink) }
      :where(html:not(.script-latin):not(.script-cyrillic)) .legal-page h1 { line-height: 1.25 }
      @media (max-width: 734px) { .legal-page { padding: 56px 20px 60px } .legal-card { padding: 24px 22px } }`;

/* Only on documents whose sections list data items (the Android policy's
   "Information We Collect"): each item a bold name over its three lines. */
const LEGAL_ITEM_STYLE = `
      .legal-item { margin-bottom: 16px }
      .legal-item h3 { font-size: 15px; font-weight: 700; line-height: 1.5; margin-bottom: 4px }`;

/** Heading markup: documents ship it as HTML; some as two parts. */
function legalHeading(doc) {
  if (doc.title) return doc.title; // trusted authored HTML, contains <em>
  return esc(doc.titleBefore) + "<em>" + esc(doc.titleEm) + "</em>";
}

function legalPage(key, lang) {
  const L = LANGS[lang];
  const meta = legalMeta(key, lang);
  const doc = legalCopy(key, lang);
  const file = LEGAL[key].file;
  const nav = doc.nav || {};
  const canonical = SITE.origin + localUrl(lang, file);
  const home = localUrl(lang);
  const isOriginal = LEGAL_ORIGINAL_LANGS.includes(lang);
  // A translation says so, and points at the English text that applies.
  const notice = isOriginal
    ? ""
    : `\n  <p class="legal-notice">${esc(LEGAL_I18N[lang].notice)} <a href="${localUrl("en", file)}" hreflang="en" lang="en">English</a></p>`;
  const alternates = LEGAL_LANGS.map(
    (l) => `<link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${SITE.origin}${localUrl(l, file)}">`
  ).join("\n    ");
  const currentLang = isOriginal ? "" : `<a class="on" aria-current="page">${esc(lang.toUpperCase())}</a>\n      `;

  const items = (s) =>
    (s.items || []).map((i) => `<div class="legal-item"><h3>${esc(i.name)}</h3><p>${esc(i.lines.join("\n"))}</p></div>`).join("");
  const sections = doc.sections
    .map((s) => `  <div class="legal-card"><h2>${esc(s.t)}</h2>${items(s)}<p>${esc(s.b)}</p></div>`)
    .join("\n");
  const style = LEGAL_STYLE + (doc.sections.some((s) => s.items) ? LEGAL_ITEM_STYLE : "");

  return `<!DOCTYPE html>
<html ${htmlAttrs(lang)}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(meta.title)}</title>
    <meta name="description" content="${esc(meta.description)}">
    <meta name="robots" content="index, follow">
    <meta name="author" content="${esc(SITE.author)}">
    <meta property="og:type" content="article">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${esc(meta.title)}">
    <meta property="og:description" content="${esc(meta.description)}">
    <meta property="og:image" content="${SITE.origin}${ogUrl(lang)}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:locale" content="${L.ogLocale}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(meta.title)}">
    <meta name="twitter:description" content="${esc(meta.description)}">
    <link rel="canonical" href="${canonical}">
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${SITE.origin}${localUrl("en", file)}">
    <link rel="icon" type="image/x-icon" href="/assets/favicon.ico">
    <link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16x16.png">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
    <link rel="stylesheet" href="${asset("styles.css")}">
    <style>
${style}
    </style>
    ${THEME_BOOT}
</head>
<body>

<nav class="nav">
  <a href="${home}" class="nav-brand">
    <img src="/assets/app-icon-32.png" alt="" class="nav-mark-img" width="28" height="28">
    <div class="nav-brand-text">${esc(SITE.appName)}</div>
  </a>
  <div class="nav-links">
    <a href="${home}#showcase">${esc(nav.features || t(lang, "features"))}</a>
    <a href="${home}#trust">${esc(nav.trust || t(lang, "trust"))}</a>
    <a href="${home}#faq">${esc(nav.faq || t(lang, "faq"))}</a>
  </div>
  <div class="nav-cta">
    <div class="nav-lang">
      ${currentLang}<a href="${localUrl("en", file)}" data-lang="en"${lang === "en" ? ' class="on" aria-current="page"' : ' hreflang="en"'}>EN</a>
      <a href="${localUrl("tr", file)}" data-lang="tr"${lang === "tr" ? ' class="on" aria-current="page"' : ' hreflang="tr"'}>TR</a>
    </div>
    <a href="${storeLink(`site-nav-${lang}`)}" class="nav-dl">${esc(nav.download || t(lang, "download"))}</a>
  </div>
  <button class="nav-toggle" aria-label="${esc(t(lang, "menuLabel"))}">&#8801;</button>
</nav>

<main class="legal-page">
  <h1>${legalHeading(doc)}</h1>${notice}
  <p class="legal-desc">${esc(doc.desc)}</p>
${sections}
  <div class="legal-contact">
    <a href="mailto:${SITE.email}">${SITE.email}</a>
  </div>
</main>

<footer>
  <div class="foot-brand">
    <img src="/assets/app-icon-24.png" alt="" class="foot-mark-img" width="26" height="26">
    ${esc(SITE.appName)}
  </div>
  <div class="foot-links">
    <a href="${localUrl(lang, "privacy.html")}">${esc(t(lang, "footPrivacy"))}</a>
    <a href="${localUrl(lang, "terms.html")}">${esc(t(lang, "footTerms"))}</a>
    <a href="${localUrl(pressLang(lang), "press.html")}">${esc(t(lang, "footPress"))}</a>
    <a href="${SITE.repoUrl}">GitHub</a>
  </div>
  <div class="foot-sig">${esc(t(lang, "footSig"))}</div>
</footer>

<script>
  // Remember the chosen language, and drive the mobile menu.
  document.querySelectorAll('.nav-lang a[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () { localStorage.setItem('preferredLanguage', a.dataset.lang); });
  });
  (function () {
    var toggle = document.querySelector('.nav-toggle');
    var links = document.querySelector('.nav-links');
    if (!toggle || !links) return;
    toggle.addEventListener('click', function () {
      links.classList.toggle('open');
      toggle.textContent = links.classList.contains('open') ? '\\u00D7' : '\\u2261';
    });
  })();
</script>
</body>
</html>
`;
}

/* ------------------------------------------------------------- press kit */

/* Press kit exists in Turkish and English only, like the legal pages; it reuses
   their page frame and adds two blocks of its own — the fact table and the
   asset list (the only place on the site that links raw media files). */
const PRESS_STYLE = `      .press-block { background: var(--bg-2); border-radius: 22px; padding: 32px 34px; margin-bottom: 16px }
      .press-block h2 { font-size: 21px; font-weight: 600; letter-spacing: -0.01em; margin-bottom: 12px }
      .press-block p { font-size: 15px; line-height: 1.7; color: var(--ink-2); white-space: pre-line }
      .press-boiler { margin-bottom: 18px }
      .press-boiler:last-child { margin-bottom: 0 }
      .press-boiler span { display: block; font-size: 13px; font-weight: 600; color: var(--ink-3); margin-bottom: 4px }
      .press-facts { width: 100%; border-collapse: collapse; font-size: 15px }
      .press-facts td { padding: 10px 0; border-bottom: 1px solid var(--rule-2); color: var(--ink-2); line-height: 1.6; vertical-align: top }
      .press-facts tr:last-child td { border-bottom: 0 }
      .press-facts td:first-child { width: 38%; color: var(--ink-3); padding-inline-end: 16px }
      .press-video { width: 100%; max-width: 320px; display: block; margin: 0 auto; border-radius: 22px; background: #0b1020 }
      .press-assets { list-style: none; padding: 0; margin: 0 }
      .press-assets li { padding: 10px 0; border-bottom: 1px solid var(--rule); font-size: 15px }
      .press-assets li:last-child { border-bottom: 0 }
      .press-assets a { color: var(--accent-ink); text-decoration: underline }
      .press-note { font-size: 13px; color: var(--ink-3); margin-top: 14px; line-height: 1.6 }
      @media (max-width: 768px) { .press-facts td:first-child { width: 46% } }`;

/** Shared frame of the Turkish + English sub-pages (press kit, support board): head, nav, footer. */
function subPage({ lang, file, langs, meta, campaign, style, main, script = "" }) {
  const L = LANGS[lang];
  const canonical = SITE.origin + localUrl(lang, file);
  const home = localUrl(lang);
  const alternates = langs.map(
    (l) => `<link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${SITE.origin}${localUrl(l, file)}">`
  ).join("\n    ");
  return `<!DOCTYPE html>
<html ${htmlAttrs(lang)}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(meta.title)}</title>
    <meta name="description" content="${esc(meta.description)}">
    <meta name="robots" content="index, follow">
    <meta name="author" content="${esc(SITE.author)}">
    <meta property="og:type" content="article">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${esc(meta.title)}">
    <meta property="og:description" content="${esc(meta.description)}">
    <meta property="og:image" content="${SITE.origin}${ogUrl(lang)}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:locale" content="${L.ogLocale}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(meta.title)}">
    <meta name="twitter:description" content="${esc(meta.description)}">
    <link rel="canonical" href="${canonical}">
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${SITE.origin}${localUrl("en", file)}">
    <link rel="icon" type="image/x-icon" href="/assets/favicon.ico">
    <link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16x16.png">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
    <link rel="stylesheet" href="${asset("styles.css")}">
    <style>
${LEGAL_STYLE}
${style}
    </style>
    ${THEME_BOOT}
</head>
<body>

<nav class="nav">
  <a href="${home}" class="nav-brand">
    <img src="/assets/app-icon-32.png" alt="" class="nav-mark-img" width="28" height="28">
    <div class="nav-brand-text">${esc(SITE.appName)}</div>
  </a>
  <div class="nav-links">
    <a href="${home}#showcase">${esc(t(lang, "features"))}</a>
    <a href="${home}#trust">${esc(t(lang, "trust"))}</a>
    <a href="${home}#faq">${esc(t(lang, "faq"))}</a>
  </div>
  <div class="nav-cta">
    <div class="nav-lang">
      <a href="${localUrl("en", file)}" data-lang="en"${lang === "en" ? ' class="on" aria-current="page"' : ' hreflang="en"'}>EN</a>
      <a href="${localUrl("tr", file)}" data-lang="tr"${lang === "tr" ? ' class="on" aria-current="page"' : ' hreflang="tr"'}>TR</a>
    </div>
    <a href="${storeLink(campaign)}" class="nav-dl">${esc(t(lang, "download"))}</a>
  </div>
  <button class="nav-toggle" aria-label="${esc(t(lang, "menuLabel"))}">&#8801;</button>
</nav>

${main}<footer>
  <div class="foot-brand">
    <img src="/assets/app-icon-24.png" alt="" class="foot-mark-img" width="26" height="26">
    ${esc(SITE.appName)}
  </div>
  <div class="foot-links">
    <a href="${localUrl(lang, "privacy.html")}">${esc(t(lang, "footPrivacy"))}</a>
    <a href="${localUrl(lang, "terms.html")}">${esc(t(lang, "footTerms"))}</a>
    <a href="${localUrl(pressLang(lang), "press.html")}">${esc(t(lang, "footPress"))}</a>
    <a href="${SITE.repoUrl}">GitHub</a>
  </div>
  <div class="foot-sig">${esc(t(lang, "footSig"))}</div>
</footer>

<script>
  document.querySelectorAll('.nav-lang a[data-lang]').forEach(function (a) {
    a.addEventListener('click', function () { localStorage.setItem('preferredLanguage', a.dataset.lang); });
  });
  (function () {
    var toggle = document.querySelector('.nav-toggle');
    var links = document.querySelector('.nav-links');
    if (!toggle || !links) return;
    toggle.addEventListener('click', function () {
      links.classList.toggle('open');
      toggle.textContent = links.classList.contains('open') ? '\\u00D7' : '\\u2261';
    });
  })();
</script>
${script}</body>
</html>
`;
}

function pressPage(lang) {
  const doc = PRESS[lang];
  const facts = doc.facts
    .map(([k, v]) => `      <tr><td>${esc(k)}</td><td>${esc(String(v))}</td></tr>`)
    .join("\n");
  const assets = PRESS.assets
    .map((a) => `    <li><a href="${a.href}" download>${esc(a[lang])}</a></li>`)
    .join("\n");
  const sections = doc.sections
    .map((s) => `  <div class="press-block"><h2>${esc(s.t)}</h2><p>${esc(s.b)}</p></div>`)
    .join("\n");
  return subPage({
    lang, file: "press.html", langs: PRESS_LANGS, meta: doc.meta, campaign: `site-press-${lang}`, style: PRESS_STYLE,
    main: `<main class="legal-page">
  <h1>${doc.title}</h1>
  <p class="legal-desc">${esc(doc.desc)}</p>

  <div class="press-block">
    <h2>${esc(doc.oneLiner.t)}</h2>
    <p>${esc(doc.oneLiner.b)}</p>
  </div>

  <div class="press-block">
    <h2>${esc(doc.videoTitle)}</h2>
    <video class="press-video" controls preload="none" playsinline
           poster="/assets/video/walkthrough-poster.jpg">
      <source src="/assets/video/walkthrough.mp4" type="video/mp4">
    </video>
    <p class="press-note">${esc(doc.videoNote)}</p>
  </div>

  <div class="press-block">
    <h2>${esc(doc.boiler.t)}</h2>
    <div class="press-boiler"><span>25</span><p>${esc(doc.boiler.short)}</p></div>
    <div class="press-boiler"><span>50</span><p>${esc(doc.boiler.medium)}</p></div>
    <div class="press-boiler"><span>100</span><p>${esc(doc.boiler.long)}</p></div>
  </div>

  <div class="press-block">
    <h2>${esc(doc.factsTitle)}</h2>
    <table class="press-facts">
${facts}
    </table>
  </div>

${sections}

  <div class="press-block">
    <h3>${esc(doc.assetsTitle)}</h3>
    <ul class="press-assets">
${assets}
    </ul>
    <p class="press-note">${esc(doc.assetsNote)}</p>
  </div>

  <div class="press-block">
    <h3>${esc(doc.contactTitle)}</h3>
    <p>${esc(doc.contactNote)} <a href="mailto:${SITE.email}">${SITE.email}</a></p>
  </div>
</main>

`,
  });
}

/* ---------------------------------------------------------- support board */

/* "Vakit'i Yaşat" public board (Turkish + English): live numbers from the server's
   get_support_live() RPC (aggregates only), the cost basis, organization support.
   `?overlay` turns the same page into a large-type board for a live stream (OBS
   browser source): only the live block, transparent-friendly dark background, and a
   toast whenever a new support arrives. */
const SUPPORT_STYLE = `      .sp-block { background: var(--bg-2); border-radius: 22px; padding: 28px 30px; margin-bottom: 16px }
      .sp-block h2 { font-size: 21px; font-weight: 600; letter-spacing: -0.01em; margin-bottom: 12px }
      .sp-block p { font-size: 15px; line-height: 1.7; color: var(--ink-2) }
      .sp-goal-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-weight: 600 }
      .sp-pct { font-variant-numeric: tabular-nums; font-size: 22px }
      .sp-bar { height: 12px; border-radius: 6px; background: var(--rule); overflow: hidden; margin: 10px 0 8px }
      .sp-bar > span { display: block; height: 100%; width: 0; background: #c0475a; border-radius: 6px; transition: width .8s ease }
      .sp-stage { font-size: 14px; font-weight: 600; color: var(--ink) }
      .sp-note { font-size: 13px; color: var(--ink-3); margin-top: 4px }
      .sp-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 14px; margin-top: 20px }
      .sp-stat b { display: block; font-size: 28px; font-variant-numeric: tabular-nums; letter-spacing: -0.02em }
      .sp-stat span { font-size: 13px; color: var(--ink-3) }
      .sp-latest { margin-top: 16px; font-size: 14px; color: var(--ink-2) }
      .sp-table { width: 100%; border-collapse: collapse; font-size: 15px }
      .sp-table td { padding: 10px 0; border-bottom: 1px solid var(--rule-2); color: var(--ink-2); vertical-align: top }
      .sp-table tr:last-child td { border-bottom: 0 }
      .sp-table td:last-child { text-align: end; white-space: nowrap; padding-inline-start: 16px; font-variant-numeric: tabular-nums }
      .sp-cta { display: inline-block; margin-top: 14px; padding: 10px 18px; border-radius: 999px; background: var(--ink); color: var(--bg); font-weight: 600; text-decoration: none }
      .sp-toast { position: fixed; inset-inline: 0; bottom: 24px; margin: 0 auto; width: fit-content; max-width: 90vw; padding: 14px 22px; border-radius: 16px; background: #c0475a; color: #fff; font-weight: 600; opacity: 0; transform: translateY(12px); transition: opacity .4s, transform .4s; pointer-events: none }
      .sp-toast.on { opacity: 1; transform: none }
      body.overlay { background: #0b1020; color: #fff }
      body.overlay nav, body.overlay footer, body.overlay .sp-static, body.overlay .legal-desc, body.overlay h1 { display: none }
      body.overlay .legal-page { max-width: 1100px; padding-top: 32px }
      body.overlay .sp-block { background: rgba(255,255,255,.06) }
      body.overlay .sp-pct { font-size: 48px }
      body.overlay .sp-bar { height: 22px }
      body.overlay .sp-stat b { font-size: 56px }
      body.overlay .sp-stat span, body.overlay .sp-note, body.overlay .sp-latest, body.overlay .sp-stage { font-size: 20px; color: rgba(255,255,255,.8) }
      body.overlay .sp-toast { font-size: 28px; bottom: 48px }
      @media (prefers-reduced-motion: reduce) { .sp-bar > span, .sp-toast { transition: none } }`;

function supportPage(lang) {
  const doc = SUPPORT[lang];
  const live = doc.live;
  const rows = (list) => list.map(([k, v]) => `      <tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("\n");
  const sponsors = SUPPORT.sponsors.length
    ? `<ul>${SUPPORT.sponsors.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
    : `<p>${esc(doc.sponsor.listEmpty)}</p>`;
  const config = JSON.stringify({ rpc: SUPPORT.rpcUrl, basis: SUPPORT.BASIS, live, lang: LANGS[lang].htmlLang });
  const script = `<script>
  (function () {
    var C = ${config.replace(/</g, "\\u003c")};
    if (/[?&]overlay(?:[=&]|$)/.test(location.search)) document.body.classList.add('overlay');
    var $ = function (id) { return document.getElementById(id); };
    var nf = new Intl.NumberFormat(C.lang);
    var pf = new Intl.NumberFormat(C.lang, { style: 'percent', maximumFractionDigits: 0 });
    var rf = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat(C.lang, { numeric: 'auto' }) : null;
    var lastSeen = null;
    function rel(at) {
      var s = Math.round((new Date(at) - Date.now()) / 1000);
      if (!rf) return new Date(at).toLocaleString(C.lang);
      var a = Math.abs(s);
      if (a < 60) return rf.format(s, 'second');
      if (a < 3600) return rf.format(Math.round(s / 60), 'minute');
      if (a < 86400) return rf.format(Math.round(s / 3600), 'hour');
      return rf.format(Math.round(s / 86400), 'day');
    }
    function toast(cadence) {
      var t = $('sp-toast');
      t.textContent = (C.live.toast[cadence] || C.live.toast.one_time) + ' \\uD83E\\uDD32';
      t.classList.add('on');
      setTimeout(function () { t.classList.remove('on'); }, 8000);
    }
    function render(d) {
      var b = C.basis;
      var net = Math.max(0, d.month_donation_try) * b.netShare / b.tryPerUSD;
      var stageLabor = net >= b.operatingUSD;
      var frac = stageLabor ? Math.min(1, (net - b.operatingUSD) / b.laborUSD) : Math.min(1, net / b.operatingUSD);
      $('sp-pct').textContent = pf.format(frac);
      $('sp-bar').style.width = (frac * 100).toFixed(1) + '%';
      $('sp-stage').textContent = stageLabor ? C.live.stageLabor : C.live.stageOperating;
      $('sp-donors').textContent = nf.format(d.month_donor_count);
      $('sp-recurring').textContent = nf.format(d.recurring_supporters);
      $('sp-users').textContent = nf.format(d.active_users_30d);
      $('sp-countries').textContent = nf.format(d.countries_30d);
      var latest = (d.recent || [])[0];
      if (latest) {
        $('sp-latest').textContent = C.live.latest + ': ' + (C.live.cadence[latest.cadence] || '') + ' \\u00B7 ' + rel(latest.at);
        if (lastSeen && latest.at > lastSeen) toast(latest.cadence);
        lastSeen = latest.at;
      }
      $('sp-live').hidden = false;
      $('sp-offline').hidden = true;
    }
    function load() {
      fetch(C.rpc, { headers: { Accept: 'application/json' }, cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(render)
        .catch(function () { if ($('sp-live').hidden) $('sp-offline').hidden = false; });
    }
    load();
    setInterval(load, 60000);
  })();
</script>
`;
  return subPage({
    lang, file: "support.html", langs: PRESS_LANGS, meta: doc.meta, campaign: `site-support-${lang}`, style: SUPPORT_STYLE, script,
    main: `<main class="legal-page">
  <h1>${doc.title}</h1>
  <p class="legal-desc">${esc(doc.desc)}</p>

  <div class="sp-block" id="sp-live" hidden>
    <div class="sp-goal-head"><span>${esc(live.goal)}</span><span class="sp-pct" id="sp-pct"></span></div>
    <div class="sp-bar" aria-hidden="true"><span id="sp-bar"></span></div>
    <div class="sp-stage" id="sp-stage"></div>
    <div class="sp-note">${esc(live.stageNote)}</div>
    <div class="sp-stats">
      <div class="sp-stat"><b id="sp-donors"></b><span>${esc(live.donors)}</span></div>
      <div class="sp-stat"><b id="sp-recurring"></b><span>${esc(live.recurring)}</span></div>
      <div class="sp-stat"><b id="sp-users"></b><span>${esc(live.users)}</span></div>
      <div class="sp-stat"><b id="sp-countries"></b><span>${esc(live.countries)}</span></div>
    </div>
    <div class="sp-latest" id="sp-latest"></div>
    <div class="sp-note">${esc(live.updated)}</div>
  </div>
  <div class="sp-block" id="sp-offline" hidden><p>${esc(live.offline)}</p></div>

  <div class="sp-block sp-static">
    <h2>${esc(doc.how.t)}</h2>
    <p>${esc(doc.how.b)}</p>
    <a class="sp-cta" href="${storeLink(`site-support-${lang}`)}">${esc(doc.how.cta)}</a>
  </div>

  <div class="sp-block sp-static">
    <h2>${esc(doc.costs.t)}</h2>
    <table class="sp-table">
${rows(doc.costs.rows)}
    </table>
    <p class="sp-note">${esc(doc.costs.note)}</p>
  </div>

  <div class="sp-block sp-static" id="kurumsal">
    <h2>${esc(doc.sponsor.t)}</h2>
    <p>${esc(doc.sponsor.b)}</p>
    <table class="sp-table">
${rows(doc.sponsor.units)}
    </table>
    <p class="sp-note">${esc(doc.sponsor.gets)}</p>
    <p class="sp-note">${esc(doc.sponsor.rules)}</p>
    <p>${esc(doc.sponsor.contact)} <a href="mailto:${SITE.email}">${SITE.email}</a></p>
  </div>

  <div class="sp-block sp-static">
    <h2>${esc(doc.sponsor.listTitle)}</h2>
    ${sponsors}
  </div>
  <div class="sp-toast" id="sp-toast" role="status" aria-live="polite"></div>
</main>
`,
  });
}

/* -------------------------------------------------------------- city pages */

const cityUrl = (id, lang) => localUrl(lang, `${CITY_COPY[lang].seg}/${id}.html`);
const cityHubUrl = (lang) => localUrl(lang, `${CITY_COPY[lang].seg}/`);
const fastUrl = (lang, year) => localUrl(lang, `${CITY_COPY[lang].seg}/${CITY_COPY[lang].fastSlug.replace("{year}", year)}.html`);

function cityTimes(id) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "cities", "times", `${id}.json`), "utf8"));
}

/** Turkish locative after an apostrophe, by vowel harmony and the last sound: Berlin'de, Paris'te, Londra'da. */
function trLocative(name) {
  const lower = name.toLocaleLowerCase("tr");
  const vowel = [...lower].reverse().find((ch) => "aıoueiöü".includes(ch)) || "e";
  const v = "aıou".includes(vowel) ? "a" : "e";
  const c = "fstkçşhp".includes(lower.slice(-1)) ? "t" : "d";
  return `${name}'${c}${v}`;
}

/** Great-circle bearing (degrees from north) and distance (km) to the Kaaba. */
function qibla(lat, lon) {
  const rad = (d) => (d * Math.PI) / 180;
  const [k1, k2] = [rad(21.4225), rad(39.8262)];
  const [p1, l1] = [rad(lat), rad(lon)];
  const dl = k2 - l1;
  const deg = (Math.atan2(Math.sin(dl), Math.cos(p1) * Math.tan(k1) - Math.sin(p1) * Math.cos(dl)) * 180) / Math.PI;
  const a = Math.sin((k1 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(k1) * Math.sin(dl / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return { deg: Math.round((deg + 360) % 360), km: Math.round(km / 10) * 10 };
}

const CITY_STYLE = `      .city-head { padding: 88px var(--gutter) 28px; max-width: 980px; margin: 0 auto }
      .city-head h1 { font-size: clamp(40px, 5.4vw, 68px); font-weight: 700; line-height: 1.05; letter-spacing: -0.03em; margin-bottom: 14px }
      .city-head p { font-size: 19px; line-height: 1.5; color: var(--ink-2); max-width: 640px }
      .city-clock .clock-inner { max-width: calc(980px - 2 * var(--gutter)) }
      .city-clock .clock-top { grid-column: 1 / -1 }
      .city-body { max-width: 980px; margin: 0 auto; padding: 40px var(--gutter) 24px; display: grid; gap: 16px }
      .city-card { background: var(--bg-2); border-radius: var(--radius-tile); padding: 32px 34px }
      .city-card h2 { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 10px }
      .city-card > p { font-size: 15px; line-height: 1.65; color: var(--ink-2); margin-bottom: 18px }
      .city-card > p:last-child { margin-bottom: 0 }
      .city-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 15px }
      .city-table th { text-align: start; font-size: 13px; font-weight: 600; color: var(--ink-3); padding: 8px 10px; border-bottom: 1px solid var(--rule) }
      .city-table td { padding: 9px 10px; border-bottom: 1px solid var(--rule-2) }
      .city-table td:nth-child(3), .city-table td:nth-child(4) { font-weight: 600 }
      .city-table td:nth-child(2) { white-space: nowrap }
      .city-table tr.today td { background: var(--bg-3) }
      .city-app { display: grid; grid-template-columns: 1fr auto; gap: 32px; align-items: center }
      .city-app h2 { font-size: 30px }
      .city-app .final-actions { justify-content: flex-start; margin-top: 4px }
      .city-app .hero-pillars { margin-top: 18px }
      .city-shots { display: flex; gap: 14px }
      .city-shots .phone { width: 150px }
      .city-note { font-size: 13px; line-height: 1.6; color: var(--ink-3) }
      .city-links { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 15px }
      .city-crumb { font-size: 15px; font-weight: 600; margin-bottom: 10px }
      .city-crumb a { color: var(--accent-ink) }
      .city-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px }
      .city-grid a { display: block; padding: 14px 18px; border-radius: 16px; background: var(--bg-3); font-size: 17px; font-weight: 600; transition: background .15s }
      .city-grid a:hover { background: color-mix(in srgb, var(--accent) 14%, var(--bg-3)) }
      :where(html:not(.script-latin):not(.script-cyrillic)) .city-head h1 { line-height: 1.3 }
      .script-urdu .city-head h1 { line-height: 2; font-size: clamp(30px, 3.6vw, 50px) }
      .script-urdu :is(.city-head p, .city-card h2, .city-card > p, .city-crumb) { line-height: 2 }
      .city-links a, .city-note a, .city-more a, .city-fast td a { color: var(--accent-ink) }
      .city-more { margin-top: 16px; font-size: 15px; font-weight: 600 }
      .city-fast td:nth-child(4), .city-fast td:nth-child(5) { font-weight: 600; white-space: nowrap }
      .city-fast td:nth-child(2), .city-fast td:nth-child(3) { font-weight: 400 }
      .city-card > .city-note { margin-top: 16px; margin-bottom: 0 }
      .city-scroll { overflow-x: auto; margin: 0 -10px; padding: 0 10px }
      .city-table.city-month td { font-weight: 400; white-space: nowrap }
      .city-table.city-month td:nth-child(2), .city-table.city-month td:nth-child(6) { font-weight: 600 }
      @media (max-width: 734px) {
        .city-head { padding: 56px 20px 16px } .city-body { padding: 24px 20px }
        .city-card { padding: 24px 18px } .city-app { grid-template-columns: 1fr } .city-shots .phone { width: 128px }
        .city-table { font-size: 14px } .city-table th, .city-table td { padding: 8px 6px }
      }`;

/** The app card: why install, both stores, the four promises and two screens. */
function cityAppCard(lang, campaign) {
  const K = CITY_COPY[lang];
  return `    <section class="city-card city-app" id="download">
      <div>
        <h2>${esc(K.appH)}</h2>
        <p>${esc(K.appP)}</p>
        <div class="final-actions">
          <a href="${storeLink(`site-${campaign}-${lang}`)}" class="btn-primary">
            ${APPLE_LOGO}
            <span>${esc(t(lang, "downloadCta"))}</span>
          </a>${playButton(lang, campaign)}
        </div>
        <ul class="hero-pillars">
${t(lang, "pillars").split(" · ").map((p) => `          <li>${CHECK}${esc(p)}</li>`).join("\n")}
        </ul>
      </div>
      <div class="city-shots" aria-hidden="true">
        <div class="phone"><div class="phone-screen"><img src="${shotUrl(lang, "prayer-times")}" alt="" width="390" height="844" loading="lazy" decoding="async"></div></div>
        <div class="phone"><div class="phone-screen"><img src="${shotUrl(lang, "qibla")}" alt="" width="390" height="844" loading="lazy" decoding="async"></div></div>
      </div>
    </section>`;
}

/** The closing download section, as on the home page. */
function cityFinal(lang, campaign) {
  const L = LANGS[lang];
  const gap = joinsWithoutSpace(L.script) ? "" : " ";
  return `  <section class="final" id="get">
    <div class="final-mark"><img src="/assets/apple-touch-icon.png" alt="${esc(SITE.appName)}" width="88" height="88" loading="lazy" decoding="async"></div>
    <h2 class="sec-title"><span>${esc(t(lang, "fin-h1"))}</span>${gap}<em>${esc(t(lang, "fin-h2"))}</em></h2>
    <p>${esc(t(lang, "fin-p"))}</p>
    <div class="final-actions">
      <a href="${storeLink(`site-${campaign}-final-${lang}`)}" class="btn-primary">
        ${APPLE_LOGO}
        <span>${esc(t(lang, "downloadCta2"))}</span>
      </a>${playButton(lang, `${campaign}-final`)}
      <a href="${L.path}" class="btn-ghost">${esc(CITY_COPY[lang].homeLink)}</a>
    </div>
  </section>`;
}

/** <head>, nav, footer and scripts shared by the city pages and their index. */
function cityShell(lang, { title, description, url, langs, schema, campaign, data }, main) {
  const L = LANGS[lang];
  const canonical = SITE.origin + url(lang);
  const ogImage = SITE.origin + ogUrl(lang);
  const hreflang =
    langs.map((l) => `<link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${SITE.origin + url(l)}">`).join("\n    ") +
    `\n    <link rel="alternate" hreflang="x-default" href="${SITE.origin + url(langs.includes("en") ? "en" : langs[0])}">`;

  return `<!DOCTYPE html>
<html ${htmlAttrs(lang)}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${THEME_BOOT}
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:site_name" content="${esc(SITE.appName)}">
    <meta property="og:locale" content="${L.ogLocale}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(title)}">
    <meta name="twitter:description" content="${esc(description)}">
    <meta name="twitter:image" content="${ogImage}">
    <meta name="theme-color" content="${SITE.themeColor}">
    <meta name="apple-itunes-app" content="app-id=${SITE.appStoreId}">
    <link rel="canonical" href="${canonical}">
    ${hreflang}
    <link rel="icon" type="image/x-icon" href="/assets/favicon.ico">
    <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32x32.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png">
    <link rel="stylesheet" href="${asset("styles.css")}">
    <style>
${CITY_STYLE}
    </style>
    <script type="application/ld+json">
${jsonLd(schema)}
    </script>
</head>
<body>

<nav class="nav">
  <a class="nav-brand" href="${L.path}">
    <img src="/assets/app-icon-32.png" alt="" class="nav-mark-img" width="28" height="28">
    <div class="nav-brand-text">${esc(SITE.appName)}</div>
  </a>
  <div class="nav-links">
    <a href="${L.path}#showcase">${esc(t(lang, "features"))}</a>
    <a href="${L.path}#trust">${esc(t(lang, "trust"))}</a>
    <a href="${L.path}#reviews">${esc(t(lang, "reviews"))}</a>
    <a href="${L.path}#faq">${esc(t(lang, "faq"))}</a>
  </div>
  <div class="nav-cta">
    <button class="nav-theme" id="themeToggle" aria-label="${esc(t(lang, "themeLabel"))}">${SUN}${MOON}</button>
    <a href="${storeLink(`site-${campaign}-nav-${lang}`)}" class="nav-dl">${esc(t(lang, "download"))}</a>
  </div>
  <button class="nav-toggle" aria-label="${esc(t(lang, "menuLabel"))}">&#8801;</button>
</nav>

<main>
${main}
</main>

${siteFooter(lang)}
${data ? `\n<script id="vakit-data" type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` : ""}
<script src="${asset("script.js")}"></script>
</body>
</html>
`;
}

const cityName = (id, lang) => CITY_PAGES[id].names[lang];
const cityIn = (id, lang) =>
  CITY_PAGES[id].in[lang] || (lang === "tr" ? trLocative(cityName(id, lang)) : CITY_COPY[lang].inPattern.replace("{city}", cityName(id, lang)));
const citiesIn = (lang) => Object.keys(CITY_PAGES).filter((id) => CITY_PAGES[id].langs.includes(lang));
const CITY_LANGS = Object.keys(CITY_COPY).filter((l) => citiesIn(l).length);

/** A date in the page's language, spelled out from CITY_COPY (never Intl — see cities.js). */
function cityDate(lang, iso, pattern) {
  const K = CITY_COPY[lang];
  const d = new Date(`${iso}T12:00:00Z`);
  return pattern
    .replace("{d}", d.getUTCDate())
    .replace("{M}", K.months[d.getUTCMonth()])
    .replace("{y}", d.getUTCFullYear())
    .replace("{w}", K.days[d.getUTCDay()]);
}

const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
const duration = (lang, mins) => CITY_COPY[lang].durFmt.replace("{h}", Math.floor(mins / 60)).replace("{m}", mins % 60);

/** Ramadan of the window's first full year (Hijri month 9) and Eid, the day after it ends. */
function ramadanOf(T) {
  const days = T.days.filter((d) => d[2] === 9 && d[0] >= `${TIMES_FROM}-01`);
  return { days, year: days[0][0].slice(0, 4), eid: T.days[T.days.indexOf(days[days.length - 1]) + 1][0] };
}

function cityPage(id, lang) {
  const L = LANGS[lang];
  const K = CITY_COPY[lang];
  const P = CITY_PAGES[id];
  const T = cityTimes(id);
  const name = cityName(id, lang);

  const date = (iso, pattern) => cityDate(lang, iso, pattern);
  const longDate = (iso) => date(iso, K.dateLong);

  const R = ramadanOf(T);
  // Built with VAKIT_NOW: today's row and this month, by the city's own calendar date.
  const todayIso = NOW && dateIn(T.tz);
  const today = todayIso && T.days.find((d) => d[0] === todayIso);
  const month = today ? T.days.filter((d) => d[0].slice(0, 7) === todayIso.slice(0, 7)) : [];
  const q = qibla(P.lat, P.lon);
  const method = METHODS[P.method][lang] || METHODS[P.method].en;
  const fill = (s) =>
    s
      .replaceAll("{cityIn}", cityIn(id, lang))
      .replaceAll("{city}", name)
      .replaceAll("{year}", R.year)
      .replaceAll("{deg}", q.deg)
      .replaceAll("{dir}", K.dirs[Math.round(q.deg / 45) % 8])
      .replaceAll("{km}", num(lang, q.km))
      .replaceAll("{method}", method)
      .replaceAll("{start}", longDate(R.days[0][0]))
      .replaceAll("{end}", longDate(R.days[R.days.length - 1][0]))
      .replaceAll("{eid}", longDate(R.eid));
  const todayFill = (s) =>
    fill(s)
      .replaceAll("{date}", longDate(todayIso))
      .replaceAll("{month}", `${(K.monthsNom || K.months)[+todayIso.slice(5, 7) - 1]} ${todayIso.slice(0, 4)}`)
      .replace(/\{(fajr|sunrise|dhuhr|asr|maghrib|isha)\}/g, (_, k) => today[4 + ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].indexOf(k)]);

  const title = fill(K.title);
  const description = today ? todayFill(K.todayDesc) : fill(K.description);
  const faq = K.faq.map((f) => ({ q: fill(f.q), a: fill(f.a) }));
  const others = citiesIn(lang).filter((o) => o !== id);
  const isToday = (iso) => (iso === todayIso ? ' class="today"' : "");
  const rows = R.days
    .map((d) => `          <tr data-date="${d[0]}"${isToday(d[0])}><td>${d[1]}</td><td>${esc(date(d[0], K.dateRow))}</td><td>${d[4]}</td><td>${d[8]}</td></tr>`)
    .join("\n");
  const monthCard = today ? `

    <section class="city-card" id="month">
      <h2>${esc(todayFill(K.monthH))}</h2>
      <div class="city-scroll">
        <table class="city-table city-month">
          <thead><tr><th scope="col">${esc(K.cols[1])}</th>${["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].map((k) => `<th scope="col">${esc(PRAYERS[lang][k])}</th>`).join("")}</tr></thead>
          <tbody>
${month.map((d) => `            <tr data-date="${d[0]}"${isToday(d[0])}><td>${esc(date(d[0], K.dateRow))}</td>${d.slice(4).map((x) => `<td>${x}</td>`).join("")}</tr>`).join("\n")}
          </tbody>
        </table>
      </div>
    </section>` : "";

  // The clock reads today's row from here (script.js) — no API call, works offline.
  const data = {
    lang,
    dateLocale: `${L.htmlLang}-u-ca-gregory-nu-latn`,
    prayers: PRAYERS[lang],
    cities: [{ id, name, tz: T.tz, days: Object.fromEntries(T.days.map((d) => [d[0], d.slice(4)])) }],
  };
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: SITE.origin + cityUrl(id, lang),
      inLanguage: L.htmlLang,
      about: { "@type": "City", name, geo: { "@type": "GeoCoordinates", latitude: P.lat, longitude: P.lon } },
      isPartOf: { "@type": "WebSite", name: SITE.appName, url: SITE.origin + L.path },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  // From Mecca itself there is no direction to show.
  const qiblaCard = q.km < 50 ? "" : `
  <div class="city-body">
    <section class="city-card" id="qibla">
      <h2>${esc(K.qiblaH)}</h2>
      <p>${esc(fill(K.qiblaP))}</p>
    </section>
  </div>
`;

  const main = `  <header class="city-head">
    <p class="city-crumb"><a href="${cityHubUrl(lang)}">${esc(K.footLink)}</a></p>
    <h1>${esc(fill(K.h1))}</h1>
    <p>${esc(fill(K.lede))}</p>
  </header>

<section class="clock city-clock" id="clock" data-state="loading" aria-label="${esc(t(lang, "nextPrayer"))}">
  <div class="clock-inner">
    <div class="clock-top">
      <span class="clock-loc" id="loc">${esc(name)}</span>
      <span class="clock-date" id="date">${today ? esc(longDate(todayIso)) : "&nbsp;"}</span>
    </div>
    <div class="clock-next">
      <div class="clock-next-lbl">${esc(t(lang, "nextPrayer"))}</div>
      <div class="clock-next-name" id="nextName">&nbsp;</div>
      <div class="clock-countdown" id="countdown">00<span class="sep">:</span>00<span class="sep">:</span>00</div>
      <div class="clock-bar-wrap"><div class="clock-bar" id="clockBar" style="width:0%"></div></div>
    </div>
    <div class="clock-list" id="clockList">
${clockRows(lang, today && today.slice(4))}
    </div>
  </div>
</section>

  <div class="city-body">
${cityAppCard(lang, `city-${id}`)}${monthCard}

    <section class="city-card" id="ramadan">
      <h2>${esc(fill(K.ramadanH))}</h2>
      <p>${esc(fill(K.ramadanP))}</p>
      <table class="city-table">
        <thead><tr>${K.cols.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      <p class="city-more"><a href="${fastUrl(lang, R.year)}">${esc(fill(K.fastLink))}</a></p>
    </section>
  </div>

${showcaseSection(lang)}
${qiblaCard}
${trustSection(lang)}

${reviewsSection(lang)}

  <div class="city-body">
    <section class="faq city-faq">
      <div class="faq-list" id="faqList">
${faq.map((f, i) => `        <div class="faq-item${i === 0 ? " on" : ""}"><button class="faq-q" aria-expanded="${i === 0}">${esc(f.q)}<span class="faq-icon">+</span></button><div class="faq-a"><div class="faq-a-inner">${esc(f.a)}</div></div></div>`).join("\n")}
      </div>
    </section>
${others.length ? `
    <section class="city-card">
      <h2>${esc(K.otherH)}</h2>
      <div class="city-links">${others.map((o) => `<a href="${cityUrl(o, lang)}">${esc(cityName(o, lang))}</a>`).join("")}</div>
    </section>
` : ""}
  </div>

${cityFinal(lang, `city-${id}`)}

  <div class="city-body">
    <p class="city-note">${esc(fill(K.methodNote))}</p>
  </div>`;

  return cityShell(lang, { title, description, url: (l) => cityUrl(id, l), langs: P.langs, schema, campaign: `city-${id}`, data }, main);
}

/**
 * Ramadan fasting hours: every city (not only this language's), Fajr to Maghrib on the
 * first and last day, longest first. Cities without a page in this language link to
 * the English one under their English name.
 */
function fastPage(lang) {
  const K = CITY_COPY[lang];
  const ids = Object.keys(CITY_PAGES);
  const rows = ids.map((id) => {
    const R = ramadanOf(cityTimes(id));
    const [a, b] = [R.days[0], R.days[R.days.length - 1]];
    const own = CITY_PAGES[id].langs.includes(lang);
    return {
      id, own, R,
      name: CITY_PAGES[id].names[lang] || CITY_PAGES[id].names.en,
      href: cityUrl(id, own ? lang : "en"),
      fajr: a[4], iftar: a[8],
      first: minutes(a[8]) - minutes(a[4]),
      last: minutes(b[8]) - minutes(b[4]),
    };
  }).sort((x, y) => y.last - x.last || y.first - x.first);
  const R = rows[0].R;
  const all = rows.flatMap((r) => [[r, r.first], [r, r.last]]);
  const longest = all.reduce((m, x) => (x[1] > m[1] ? x : m));
  const shortest = all.reduce((m, x) => (x[1] < m[1] ? x : m));
  const fill = (s) =>
    s
      .replaceAll("{year}", R.year)
      .replaceAll("{count}", num(lang, ids.length))
      .replaceAll("{start}", cityDate(lang, R.days[0][0], K.dateLong))
      .replaceAll("{end}", cityDate(lang, R.days[R.days.length - 1][0], K.dateLong))
      .replaceAll("{longest}", longest[0].name)
      .replaceAll("{longestH}", duration(lang, longest[1]))
      .replaceAll("{shortest}", shortest[0].name)
      .replaceAll("{shortestH}", duration(lang, shortest[1]));
  const title = fill(K.fastTitle);
  const description = fill(K.fastDescription);
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url: SITE.origin + fastUrl(lang, R.year),
    inLanguage: LANGS[lang].htmlLang,
    isPartOf: { "@type": "WebSite", name: SITE.appName, url: SITE.origin + LANGS[lang].path },
  };

  const main = `  <header class="city-head">
    <p class="city-crumb"><a href="${cityHubUrl(lang)}">${esc(K.footLink)}</a></p>
    <h1>${esc(fill(K.fastH1))}</h1>
    <p>${esc(fill(K.fastLede))}</p>
  </header>

  <div class="city-body">
    <section class="city-card">
      <table class="city-table city-fast">
        <thead><tr>${K.fastCols.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>
${rows.map((r) => `          <tr><td><a href="${r.href}"${r.own ? "" : ' hreflang="en"'}>${esc(r.name)}</a></td><td>${r.fajr}</td><td>${r.iftar}</td><td>${esc(duration(lang, r.first))}</td><td>${esc(duration(lang, r.last))}</td></tr>`).join("\n")}
        </tbody>
      </table>
      <p class="city-note">${esc(fill(K.fastNote))}</p>
    </section>
${cityAppCard(lang, "fasting")}
  </div>

${showcaseSection(lang)}

${trustSection(lang)}

${cityFinal(lang, "fasting")}`;

  return cityShell(lang, { title, description, url: (l) => fastUrl(l, R.year), langs: CITY_LANGS, schema, campaign: "fasting" }, main);
}

/** One index per language: every city page in it, then why Vakit. */
function cityHubPage(lang) {
  const K = CITY_COPY[lang];
  const ids = citiesIn(lang);
  const year = ramadanOf(cityTimes(ids[0])).year;
  const fill = (s) => s.replaceAll("{year}", year).replaceAll("{count}", num(lang, ids.length));
  const title = fill(K.hubTitle);
  const description = fill(K.hubDescription);
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: SITE.origin + cityHubUrl(lang),
    inLanguage: LANGS[lang].htmlLang,
    hasPart: ids.map((id) => ({ "@type": "WebPage", name: fill(K.h1.replaceAll("{cityIn}", cityIn(id, lang)).replaceAll("{city}", cityName(id, lang))), url: SITE.origin + cityUrl(id, lang) })),
  };

  const main = `  <header class="city-head">
    <h1>${esc(K.hubH1)}</h1>
    <p>${esc(fill(K.hubLede))}</p>
  </header>

  <div class="city-body">
    <section class="city-card">
      <div class="city-grid">
${ids.map((id) => `        <a href="${cityUrl(id, lang)}">${esc(cityName(id, lang))}</a>`).join("\n")}
      </div>
      <p class="city-more"><a href="${fastUrl(lang, year)}">${esc(fill(K.fastLink))}</a></p>
    </section>
${cityAppCard(lang, "cities")}
  </div>

${showcaseSection(lang)}

${trustSection(lang)}

${reviewsSection(lang)}

${cityFinal(lang, "cities")}`;

  return cityShell(lang, { title, description, url: cityHubUrl, langs: CITY_LANGS, schema, campaign: "cities" }, main);
}

/* ------------------------------------------------------------ sitemap/robots */

function sitemap() {
  const block = (loc, langs, urlFor, changefreq, priority, lastmod = BUILD_DATE) => `  <url>
    <loc>${loc}</loc>
${langs.map((l) => `    <xhtml:link rel="alternate" hreflang="${LANGS[l].htmlLang}" href="${urlFor(l)}"/>`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor("en")}"/>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;

  const homeUrl = (l) => SITE.origin + LANGS[l].path;
  const home = ALL.map((l) => block(homeUrl(l), ALL, homeUrl, "weekly", l === "tr" ? "1.0" : l === "en" ? "0.9" : "0.8")).join("\n");

  const legal = Object.values(LEGAL)
    .map((d) => {
      const url = (l) => SITE.origin + localUrl(l, d.file);
      return LEGAL_LANGS.map((l) => block(url(l), LEGAL_LANGS, url, d.changefreq, d.priority)).join("\n");
    })
    .join("\n");

  const mfUrl = (l) => SITE.origin + localUrl(l, "manifesto.html");
  const mf = ALL.map((l) => block(mfUrl(l), ALL, mfUrl, "monthly", "0.6")).join("\n");

  const pressUrl = (l) => SITE.origin + localUrl(l, "press.html");
  const press = PRESS_LANGS.map((l) => block(pressUrl(l), PRESS_LANGS, pressUrl, "monthly", "0.4")).join("\n");
  const supportUrl = (l) => SITE.origin + localUrl(l, "support.html");
  const support = PRESS_LANGS.map((l) => block(supportUrl(l), PRESS_LANGS, supportUrl, "daily", "0.5")).join("\n");

  const cities = Object.entries(CITY_PAGES)
    .map(([id, { langs }]) => {
      const url = (l) => SITE.origin + cityUrl(id, langs.includes(l) ? l : langs[0]);
      // Built with VAKIT_NOW the city pages change every day (today's times, the month).
      return langs.map((l) => (NOW ? block(url(l), langs, url, "daily", "0.7", NOW.toISOString().slice(0, 10)) : block(url(l), langs, url, "monthly", "0.7"))).join("\n");
    })
    .join("\n");
  const hubUrl = (l) => SITE.origin + cityHubUrl(l);
  const hubs = CITY_LANGS.map((l) => block(hubUrl(l), CITY_LANGS, hubUrl, "monthly", "0.7")).join("\n");
  const fastYear = ramadanOf(cityTimes(Object.keys(CITY_PAGES)[0])).year;
  const fUrl = (l) => SITE.origin + fastUrl(l, fastYear);
  const fasts = CITY_LANGS.map((l) => block(fUrl(l), CITY_LANGS, fUrl, "monthly", "0.8")).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${home}
${mf}
${legal}
${press}
${support}
${hubs}
${fasts}
${cities}
</urlset>
`;
}

function robots() {
  // AI assistants are welcome: the app gets real referrals from them, and the
  // page is now readable without JavaScript. Listed explicitly so the intent
  // is on the record rather than merely implied by "User-agent: *".
  const aiBots = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-User",
    "Claude-SearchBot",
    "PerplexityBot",
    "Perplexity-User",
    "Google-Extended",
    "Applebot-Extended",
    "CCBot",
    "Bingbot",
    "Googlebot",
  ];

  // Never disallow /assets/favicon*: Google shows a site's favicon in results only if Googlebot may fetch it.
  // Not for search: Google Play review material (foreground-service demo videos linked only from the
  // Play Console declaration). Every group repeats it — a crawler obeys only its own group.
  const hidden = ["/assets/video/play-review/"].map((p) => `Disallow: ${p}`).join("\n");

  return `# https://vakit.hakancelik.dev
User-agent: *
Allow: /
${hidden}

# Search and AI assistants are explicitly welcome to read and cite this page.
${aiBots.map((b) => `User-agent: ${b}\nAllow: /\n${hidden}`).join("\n\n")}

Sitemap: ${SITE.origin}/sitemap.xml
`;
}

function llms() {
  const feats = FEATURES.en.map((f) => `- **${f.n}** — ${f.d}`).join("\n");
  const faqText = faqs("en").map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n");
  const langs = ALL.map((l) => `- [${LANGS[l].name}](${SITE.origin}${LANGS[l].path})`).join("\n");

  return `# ${META.en.title}

> ${META.en.description}

Vakit is a free, ad-free Islamic prayer times and worship app for iPhone, iPad,
Apple Watch and Mac${SITE.play.live ? " — and Android" : ""}, built by ${SITE.author}. Current release: ${SITE.appVersion}; requires
${minOSText()}. App Store rating ${SITE.rating.value} from
${SITE.rating.count} ratings. Download: ${storeLink('llms-txt')}${SITE.play.live ? `
Android: ${playLink('llms-txt')}` : playStage() === "test" ? `
Android (closed testing): join ${SITE.play.test.group}, then install from ${SITE.play.test.optIn}` : ""}

## What makes it different

- **Free, with no paywall.** No "premium" tier, no locked features. Optional one-time or
  monthly donations unlock nothing.
- **Completely ad-free.** No screen shows an ad, and there is no opt-in ad either.
- **Offline-first.** Prayer times are calculated on the device from your coordinates
  using one of 23 calculation methods — not fetched from a server. Quran, qibla,
  dhikr and the calendar all work with no connection.
- **Private by design.** Coordinates never reach Vakit's servers — only country, city
  and district do. To show the place name and nearby mosques, the device sends
  coordinates to Apple (its place-name service and MapKit). Worship tracking, qada
  and hatim progress, bookmarks and favourite mosques stay on-device and in the
  user's own private iCloud. What reaches the server is usage statistics, the dhikr list
  and in-app search terms, tied to a persistent code that carries no identity (a
  pseudonym, not anonymous) — see the privacy policy.
- **No account.** Nothing to sign up for.
- **${ALL.length} interface languages**, right-to-left in Arabic, Urdu, Persian and Uyghur.
  Content translations (Quran translation, hadith translations) are Turkish and English.

## Features

${feats}

## Frequently asked questions

${faqText}

## The Vakit Manifesto

The ten principles the app is built on, in the app's own words
(${SITE.origin}${localUrl("en", "manifesto.html")}, in every interface language):

${manifesto("en").principles.map((p) => `- **${p.title}.** ${p.body}`).join("\n")}

## Pages

The home page exists in every interface language:

${langs}

- [Prayer times by city](${SITE.origin}${cityHubUrl("en")}) — today's times, the Ramadan timetable and the Qibla for ${Object.keys(CITY_PAGES).length} cities
- [Privacy policy](${SITE.origin}${localUrl("en", "privacy.html")}) ([Turkish](${SITE.origin}${localUrl("tr", "privacy.html")}))
- [Terms of use](${SITE.origin}${localUrl("en", "terms.html")}) ([Turkish](${SITE.origin}${localUrl("tr", "terms.html")}))
- [Website source](${SITE.repoUrl})

Last updated: ${BUILD_DATE}
`;
}

/* -------------------------------------------------------------------- main */

function write(rel, body) {
  const file = path.join(DOCS, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body, "utf8");
  console.log(`  ${rel.padEnd(24)} ${String(Buffer.byteLength(body, "utf8")).padStart(7)} bytes`);
}

/** Fail loudly rather than shipping a page with a missing string, feature or image. */
function check() {
  const errors = [];
  for (const lang of ALL) {
    if (lang === "en") continue;
    const copy = { META: META[lang], COPY: COPY[lang], PRAYERS: PRAYERS[lang], CITIES: C.CITIES[lang],
      FEATURES: FEATURES[lang], SHOWCASE: SHOWCASE[lang], COMPARE: COMPARE[lang], REVIEWS: REVIEWS[lang], FAQ: FAQ[lang] };
    const { errors: e, warnings } = validateLocale(C, lang, copy);
    errors.push(...e.map((x) => `${lang}: ${x}`));
    warnings.forEach((w) => console.warn(`  warning ${lang}: ${w}`));
  }
  for (const lang of ALL) {
    const L = LANGS[lang];
    for (const s of SHOWCASE[lang].slice(1)) {
      if (!fs.existsSync(path.join(DOCS, shotUrl(lang, s.img)))) errors.push(`${lang}: missing ${shotUrl(lang, s.img)}`);
    }
    for (const m of SHOWCASE_MORE.filter((x) => x.all)) {
      if (!fs.existsSync(path.join(DOCS, moreUrl(lang, m.img)))) errors.push(`${lang}: missing ${moreUrl(lang, m.img)}`);
    }
    for (const device of Object.keys(DEVICES)) {
      const imgs = [...DEVICES[device].shots.map((s) => s.img), ...(device === "mac" ? ["menu-bar"] : [])];
      for (const img of imgs) {
        if (!fs.existsSync(path.join(DOCS, deviceUrl(lang, device, img)))) errors.push(`${lang}: missing ${deviceUrl(lang, device, img)}`);
      }
    }
    for (const f of [`sky-${L.video}.mp4`, `sky-${L.video}-poster.webp`]) {
      if (!fs.existsSync(path.join(DOCS, "assets", "video", f))) errors.push(`${lang}: missing /assets/video/${f}`);
    }
    if (!fs.existsSync(path.join(DOCS, ogUrl(lang)))) errors.push(`${lang}: missing ${ogUrl(lang)} — run node tools/make-og.js`);
    if (!SCRIPTS[L.script]) errors.push(`${lang}: unknown script "${L.script}"`);
  }
  for (const [lang, mod] of Object.entries(LEGAL_I18N)) {
    if (!mod) errors.push(`legal/i18n/${lang}.js is missing`);
    else if (!mod.notice) errors.push(`legal/i18n/${lang}.js has no "notice"`);
  }
  for (const key of Object.keys(LEGAL)) {
    const copy = LEGAL_COPY[key];
    if (!copy) errors.push(`No legal copy module for "${key}"`);
    for (const lang of LEGAL_LANGS) {
      const doc = legalCopy(key, lang);
      const src = LEGAL_ORIGINAL_LANGS.includes(lang) ? `legal/${key}.js` : `legal/i18n/${lang}.js`;
      if (!doc) errors.push(`${src} is missing "${key}" for "${lang}"`);
      else if (doc.sections.length !== copy.tr.sections.length) {
        errors.push(`${src}: ${key} has ${doc.sections.length} sections, tr has ${copy.tr.sections.length}`);
      }
      const meta = legalMeta(key, lang);
      if (!meta || !meta.title || !meta.description) errors.push(`${src}: ${key} has no <head> title/description`);
    }
  }
  for (const a of PRESS.assets) {
    if (!fs.existsSync(path.join(DOCS, a.href.replace(/^\//, "")))) errors.push(`press: missing ${a.href}`);
  }
  for (const lang of PRESS_LANGS) {
    const doc = PRESS[lang];
    if (!doc || !doc.meta || !doc.meta.title) errors.push(`press.js has no "${lang}" metadata`);
    else if (doc.facts.length !== PRESS.tr.facts.length) errors.push(`press.js: ${lang} has ${doc.facts.length} facts, tr has ${PRESS.tr.facts.length}`);
  }
  for (const [id, P] of Object.entries(CITY_PAGES)) {
    if (!fs.existsSync(path.join(__dirname, "cities", "times", `${id}.json`))) {
      errors.push(`cities/times/${id}.json missing — run node tools/import-city-times.js ${id}`);
      continue;
    }
    const T = cityTimes(id);
    if (T.method !== P.method) errors.push(`cities/times/${id}.json uses method ${T.method}, cities.js says ${P.method} — re-import`);
    if (!T.days.some((d) => d[2] === 9 && d[0] >= `${TIMES_FROM}-01`)) errors.push(`cities/times/${id}.json has no Ramadan`);
    if ((Date.parse(T.until) - Date.parse(BUILD_DATE)) / 864e5 < 60) console.warn(`  warning: cities/times/${id}.json ends ${T.until} — run node tools/import-city-times.js`);
    if (!METHODS[P.method]) errors.push(`cities.js: no METHODS name for method ${P.method} (${id})`);
    for (const l of P.langs) {
      if (!CITY_COPY[l]) errors.push(`cities.js: no CITY_COPY for "${l}" (${id})`);
      if (!P.names[l]) errors.push(`cities.js: ${id} has no name in "${l}"`);
    }
    if (!P.langs.includes("en")) errors.push(`cities.js: ${id} has no English page (x-default)`);
  }
  for (const [l, K] of Object.entries(CITY_COPY)) {
    for (const key of Object.keys(CITY_COPY.en)) if (K[key] === undefined) errors.push(`cities.js: CITY_COPY.${l} misses "${key}"`);
    if (K.dirs.length !== 8 || K.cols.length !== 4 || K.months.length !== 12 || K.days.length !== 7 || K.faq.length !== CITY_COPY.en.faq.length) errors.push(`cities.js: CITY_COPY.${l} list lengths differ from en`);
  }
  if (errors.length) throw new Error("Build check failed:\n  " + errors.join("\n  "));
}

function main() {
  check();
  if (NOW) console.log(`Date-bound city content for ${NOW.toISOString()} (VAKIT_NOW)`);

  console.log("Building Vakit landing page...");
  for (const lang of ALL) write(path.join(LANGS[lang].dir, "index.html"), page(lang));
  for (const lang of ALL) write(path.join(LANGS[lang].dir, "manifesto.html"), manifestoPage(lang));

  for (const key of Object.keys(LEGAL)) {
    for (const lang of LEGAL_LANGS) write(path.join(LANGS[lang].dir, LEGAL[key].file), legalPage(key, lang));
  }

  for (const lang of PRESS_LANGS) write(path.join(LANGS[lang].dir, "press.html"), pressPage(lang));
  for (const lang of PRESS_LANGS) write(path.join(LANGS[lang].dir, "support.html"), supportPage(lang));

  for (const [id, { langs }] of Object.entries(CITY_PAGES)) {
    for (const lang of langs) write(path.join(LANGS[lang].dir, CITY_COPY[lang].seg, `${id}.html`), cityPage(id, lang));
  }
  for (const lang of CITY_LANGS) write(path.join(LANGS[lang].dir, CITY_COPY[lang].seg, "index.html"), cityHubPage(lang));
  const fastYear = ramadanOf(cityTimes(Object.keys(CITY_PAGES)[0])).year;
  for (const lang of CITY_LANGS) write(fastUrl(lang, fastYear).slice(1), fastPage(lang));

  write("sitemap.xml", sitemap());
  write("robots.txt", robots());
  write("llms.txt", llms());
  console.log(
    `Done — ${ALL.length} languages, ${FEATURES.tr.length} features, ${FAQ.tr.length} FAQ entries, ` +
      `${Object.keys(LEGAL).length} legal documents.`
  );
}

// Required (test-build.js renders a city page with VAKIT_NOW set) → no files written.
if (require.main === module) main();
else module.exports = { cityPage, sitemap };
