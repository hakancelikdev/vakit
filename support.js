/**
 * "Vakit'i Yaşat" public support page copy — /support.html and /en/support.html.
 *
 * Three readers: a user who wants to see where the app stands this month, a company or
 * association that wants to sponsor it, and a live-stream audience (the same page with
 * `?overlay` turns into a large-type board for OBS). Turkish and English only, like the
 * press kit.
 *
 * Numbers come live from the server (`get_support_live()` RPC — aggregates only). The cost
 * basis below must match the app (`VakitApp-Swift/vakit/Infrastructure/Config/AppConfig.swift`
 * → `SupportImpactBasis`): change both together. Ad spend is deliberately NOT in the basis
 * (owner, 2026-12-07) — it grows with donations; what is left after the fixed costs funds it.
 * Per-user ad cost is not published while the ad channel is running (vakit-x-ads §0).
 */

const BASIS = {
  netShare: 0.85 / 1.2, // gross → developer: VAT 20 %, Apple 15 %
  tryPerUSD: 48.7,
  operatingUSD: 150, // server, tools, developer accounts — ads excluded
  laborUSD: 3565, // 6 h/day × 182.5 h/month × ₺951/h ÷ 48.7
};

module.exports = {
  BASIS,
  rpcUrl: "https://postgrest-vakit.hakancelik.dev/rpc/get_support_live",
  tr: {
    meta: {
      title: "Vakit'i Yaşat — Canlı Destek Panosu",
      description:
        "Vakit reklamsız ve kilitsiz; yalnız desteklerle ayakta. Bu ayın hedefi, bu ay destek olanlar, düzenli destekçiler ve giderlerin dökümü — canlı.",
    },
    title: "Vakit'i <em>Yaşat</em>",
    desc: "Vakit'te reklam yok, kilitli özellik yok. Ayakta kalması yalnız desteklere bağlı. Bu sayfa her şeyi açıkça gösterir: bu ayın hedefi, kaç kişinin destek olduğu ve paranın nereye gittiği.",
    live: {
      t: "Bu ay",
      goal: "Bu ayın hedefi",
      stageOperating: "Sunucu ve araç giderleri",
      stageLabor: "Geliştiricinin emeği",
      stageNote: "Destekler önce sunucu ve araç giderlerini, ardından geliştiricinin emeğini karşılar.",
      donors: "bu ay destek olan",
      recurring: "düzenli destekçi",
      users: "son 30 günde kullanan",
      countries: "ülke",
      latest: "Son destek",
      cadence: { one_time: "tek seferlik", monthly: "aylık", yearly: "yıllık" },
      toast: { one_time: "Bir kardeşimiz az önce destek oldu", monthly: "Bir kardeşimiz az önce aylık destekçi oldu", yearly: "Bir kardeşimiz az önce yıllık destekçi oldu" },
      offline: "Canlı sayılar şu an yüklenemedi.",
      updated: "Her dakika yenilenir.",
    },
    how: {
      t: "Nasıl destek olunur",
      b: "Vakit'i App Store'dan indirin, Namaz ekranındaki kalbe ya da Ayarlar → Hakkında → Vakit'i Yaşat'a dokunun. Tek seferlik, aylık ya da yıllık destek olabilirsiniz; hiçbir destek özellik açmaz, çünkü hiçbir şey kilitli değil. Para vermeden de destek olabilirsiniz: dua etmek, değerlendirmek, paylaşmak.",
      cta: "Vakit'i indir",
    },
    costs: {
      t: "Para nereye gidiyor",
      rows: [
        ["Sunucu, geliştirme araçları, geliştirici hesapları", "~150 $ / ay"],
        ["Geliştiricinin emeği (günde en az 6 saat)", "~3.565 $ / ay"],
        ["Vakit'i yeni Müslümanlara ulaştırmak (tanıtım)", "Sabit giderin üstünde kalan destekle"],
      ],
      note: "Destek tutarından önce vergi (KDV) ve mağaza payı düşülür; geliştiriciye brütün yaklaşık %71'i ulaşır. Emeğin değeri Türkiye'deki yazılım geliştirici maaşından, yasal aylık çalışma saatine bölünerek hesaplanır. Tanıtım sabit gidere katılmaz: para yokken tanıtım yapılmaz.",
    },
    sponsor: {
      t: "Kurumsal destek",
      b: "Vakit'in her gün kullanılmasına ortak olmak isteyen kurum ve dernekler için. Destek, uygulamanın içeriğini ve hesaplamalarını hiçbir şekilde etkilemez.",
      units: [
        ["Bir gün ayakta tutmak", "~125 $"],
        ["Bir hafta ayakta tutmak", "~870 $"],
        ["Bir ay ayakta tutmak", "~3.715 $"],
        ["Tanıtım desteği — Vakit'i yeni Müslümanlara ulaştırmak", "Dilediğiniz tutar"],
      ],
      gets: "Karşılığında: adınız bu sayfadaki Destekçi Kurumlar listesinde ve uygulamadaki Vakit'i Yaşat sayfasında (yalnız ad; ibadet ekranlarında, bildirimlerde ve widget'larda hiçbir zaman), ayrıca sosyal medyada bir teşekkür paylaşımı. Ramazan'da yeni aylık destekleri eşleştirmek de mümkün: desteğiniz bağışçıların katkısını iki katına çıkarır.",
      rules: "Kabul edilmeyenler: uygulamanın içinde seçenek olarak listelenen kurumlar (fitre/zekât kurumları, vakit hesaplama kurumları — uygulama hiçbir ölçüyü dayatmaz), faiz, kumar, alkol ve benzeri işlerle uğraşan kuruluşlar, siyasi yapılar.",
      contact: "Görüşmek için yazın:",
      listTitle: "Destekçi kurumlar",
      listEmpty: "İlk destekçi kurum siz olabilirsiniz.",
    },
  },
  en: {
    meta: {
      title: "Keep Vakit Alive — Live Support Board",
      description:
        "Vakit has no ads and no locked features; it runs on support alone. This month's goal, who supported this month, regular supporters and where the money goes — live.",
    },
    title: "Keep Vakit <em>Alive</em>",
    desc: "Vakit has no ads and no locked features. It stays alive only through support. This page shows everything openly: this month's goal, how many people supported it and where the money goes.",
    live: {
      t: "This month",
      goal: "This month's goal",
      stageOperating: "Server and tool costs",
      stageLabor: "The developer's work",
      stageNote: "Support first covers server and tool costs, then the developer's work.",
      donors: "supported this month",
      recurring: "regular supporters",
      users: "used it in the last 30 days",
      countries: "countries",
      latest: "Latest support",
      cadence: { one_time: "one-time", monthly: "monthly", yearly: "yearly" },
      toast: { one_time: "Someone just supported Vakit", monthly: "Someone just became a monthly supporter", yearly: "Someone just became a yearly supporter" },
      offline: "Live numbers couldn't be loaded right now.",
      updated: "Refreshes every minute.",
    },
    how: {
      t: "How to support",
      b: "Download Vakit from the App Store and tap the heart on the Prayer screen, or Settings → About → Keep Vakit Alive. You can give once, monthly or yearly; no support unlocks a feature, because nothing is locked. You can also support without money: pray for it, rate it, share it.",
      cta: "Download Vakit",
    },
    costs: {
      t: "Where the money goes",
      rows: [
        ["Server, development tools, developer accounts", "~$150 / month"],
        ["The developer's work (at least 6 hours a day)", "~$3,565 / month"],
        ["Bringing Vakit to more Muslims (promotion)", "From what's left above fixed costs"],
      ],
      note: "Tax (VAT) and the store's share come off first; about 71% of the gross reaches the developer. The value of the work is a software developer's salary in Türkiye divided by legal monthly working hours. Promotion is not part of the fixed costs: when there's no money, there's no promotion.",
    },
    sponsor: {
      t: "Support as an organization",
      b: "For companies and associations who want to be part of Vakit being used every day. Support never affects the app's content or calculations.",
      units: [
        ["Keep Vakit going for a day", "~$125"],
        ["Keep Vakit going for a week", "~$870"],
        ["Keep Vakit going for a month", "~$3,715"],
        ["Promotion support — bringing Vakit to more Muslims", "Any amount"],
      ],
      gets: "In return: your name on the Supporting Organizations list on this page and on the app's Keep Vakit Alive page (name only; never on worship screens, notifications or widgets), plus a thank-you post on social media. During Ramadan you can also match new monthly supporters: your support doubles theirs.",
      rules: "Not accepted: institutions listed as options inside the app (fitra/zakat institutions, prayer-time authorities — the app imposes no single measure), organizations dealing in interest, gambling, alcohol and the like, and political organizations.",
      contact: "Write to talk it through:",
      listTitle: "Supporting organizations",
      listEmpty: "You could be the first supporting organization.",
    },
  },
  /** Supporting organizations — names only, added by hand after an agreement. */
  sponsors: [],
};
