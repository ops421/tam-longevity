#!/usr/bin/env node
// TAM Longevity / CPI Longevity static site builder. Zero dependencies.
// Edit _src/site.json (this site's links, CTA target, contact), _src/categories.json, _src/products.json (products)
// and _src/pricing.json (Remedora costs and the price multiplier), then run:
//   node _src/build.mjs            live build into the site root, ready for GitHub Pages
//   node _src/build.mjs --preview  review build into _preview/, including "status": "draft" products
//   add --hide-notes to leave the internal review notes out of the draft banners
// Draft products are never written to the site root, so they cannot be pushed live by accident.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SRC, '..');
const PREVIEW = process.argv.includes('--preview');
// --hide-notes keeps the draft banner but leaves out the internal review notes (for a team review site).
const HIDE_NOTES = process.argv.includes('--hide-notes');
// --site <folder> builds another brand from the same catalog (for example ../cpi-longevity).
// That folder holds its own site.json, legal/*.md, assets/ (theme CSS, logo, photos) and output.
const siteArg = process.argv.indexOf('--site');
const SITE_DIR = siteArg > 0 ? path.resolve(process.argv[siteArg + 1]) : ROOT;
const OTHER_SITE = SITE_DIR !== ROOT;
const OUT = PREVIEW ? path.join(SITE_DIR, '_preview') : SITE_DIR;
const site = JSON.parse(fs.readFileSync(OTHER_SITE ? path.join(SITE_DIR, 'site.json') : path.join(SRC, 'site.json'), 'utf8'));
const LEGAL_DIR = OTHER_SITE ? path.join(SITE_DIR, 'legal') : path.join(SRC, 'legal');
// A site with its own catalog/ folder uses any catalog file found there (CPI's own products and categories)
// instead of the shared one in _src.
const catalog = (name) => {
  const own = path.join(SITE_DIR, 'catalog', name);
  return JSON.parse(fs.readFileSync(OTHER_SITE && fs.existsSync(own) ? own : path.join(SRC, name), 'utf8'));
};
const sharedCategories = catalog('categories.json');
const allProducts = catalog('products.json');
const pricing = catalog('pricing.json');
const faqData = catalog('faq.json');
const YEAR = new Date().getFullYear();

// A site can set "liveProducts" (a list of slugs) to choose its own live products; otherwise products.json decides.
const statusOf = (p) => (site.liveProducts ? (site.liveProducts.includes(p.slug) ? 'live' : 'draft') : p.status);
allProducts.forEach((p) => { p.status = statusOf(p); });
// A site can describe its own photos ("photoAlts": { "<photo>": "alt text" }).
const alt = (photo, fallback) => site.photoAlts?.[photo] ?? fallback;
// Intake forms belong to one company: a site with "intakeUrls" ({ slug: url }) uses only its own, never products.json's.
const intake = (p) => (site.intakeUrls ? site.intakeUrls[p.slug] || '' : p.assessmentUrl || '');
const products = allProducts.filter((p) => PREVIEW || p.status !== 'draft');
// A product with "parent" was split out of a shared page; the shared page ("overview": true) stays as a
// comparison page that links to each product, but category lists show the products themselves.
// Children match their formula card by Bask id (CPI) or, without one, by pricingKey (TAM).
const childOf = (p, f) => products.find((x) => x.parent === p.slug && (f.baskId != null ? x.baskIds?.[0] === f.baskId : x.pricingKey === f.pricingKey));
const parentOf = (p) => (p.parent ? products.find((x) => x.slug === p.parent) : null);
const categories = sharedCategories
  .map((c) => ({ ...c, items: products.filter((p) => p.group === c.slug && !p.overview) }))
  .filter((c) => c.items.length);
const catOf = (p) => categories.find((c) => c.slug === p.group);

// Dosage forms: which blank container photo to use and the default title suffix.
const FORMS = {
  injection: { img: 'vial', suffix: 'Injection' },
  rdt: { img: 'bottle', suffix: 'Oral Rapid Dissolving Tablets' },
  tablet: { img: 'bottle', suffix: 'Tablets' },
  cream: { img: 'jar', suffix: 'Cream' },
  capsule: { img: 'bottle', suffix: 'Capsules' },
  // The nasal, troche, patch and pen photos exist in CPI's assets only.
  nasal: { img: 'nasal', suffix: 'Nasal Spray' },
  troche: { img: 'troche', suffix: 'Troches' },
  patch: { img: 'patch', suffix: 'Patches' },
  pen: { img: 'pen', suffix: 'Pens' },
  // Topical pages (several forms on one page) use the jar.
  topical: { img: 'jar', suffix: '' }
};
const formName = (p) => p.formName ?? FORMS[p.form || 'injection'].suffix;
const title = (p) => `${p.fullName} ${formName(p)}`.trim();
// "commercial": true marks a manufactured (brand-name or generic) product rather than a compounded one.
const isAre = (p) => (p.plural ? 'are' : 'is');
const statusLine = (p) => (p.commercial ? `${p.fullName} ${p.plural ? 'are manufactured prescription medications, not compounded preparations' : 'is a manufactured prescription medication, not a compounded preparation'}.` : `${p.fullName} ${isAre(p)} not FDA-approved.`);
// A category whose only product shares its slug (Hair Loss) has no hub page: its links go straight to the product.
const isSingle = (c) => c.items.length === 1 && c.items[0].slug === c.slug;

// ---------- icons (Lucide, MIT) ----------
const ICONS = {
  stethoscope: '<path d="M11 2v2"/><path d="M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
  clipboardList: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  clipboardCheck: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  package: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="m7.5 4.27 9 5.15"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  provider: '<circle cx="12" cy="7" r="4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/><path d="M9.5 15.5 12 19l2.5-3.5"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>'
};
const icon = (name, cls = '') =>
  `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// ---------- helpers ----------
const money = (n) => '$' + n.toLocaleString('en-US');
const plans = (p) => {
  const base = p.pricing.find((x) => x.months === 1)?.perMonth ?? p.pricing[0].perMonth;
  return p.pricing.map((x) => ({ ...x, save: (base - x.perMonth) * x.months }));
};
// Strength-based pricing from pricing.json: cost x multiplier, rounded up, unless a row sets "price".
// Rows with a null cost are skipped until the cost is filled in.
const strengths = (p) => {
  // No pricingKey at all means the price has not been set yet; a key with no entry is a typo.
  if (!p.pricingKey) return { unit: '', all: [], rows: [] };
  const e = pricing.products[p.pricingKey];
  if (!e) throw new Error(`${p.slug || p.name}: no pricing.json entry "${p.pricingKey}"`);
  const all = e.rows.map((x) => ({ ...x, price: x.price ?? (x.cost == null ? null : Math.ceil(x.cost * pricing.multiplier)) }));
  return { ...e, all, rows: all.filter((x) => x.price != null) };
};
const fromPrice = (keys) => {
  const prices = keys.flatMap((k) => strengths({ pricingKey: k }).rows.map((x) => x.price));
  return prices.length ? Math.min(...prices) : null;
};

// Pack-size pricing: strengths down the side, pack sizes across the top.
// Rows in pricing.json with no cost yet are left off: a pack size or strength with no prices disappears,
// and a single missing price is left blank.
function priceTable(s, caption) {
  const packs = [...new Set(s.rows.map((x) => x.pack))].sort((a, b) => a - b);
  const labels = [...new Set(s.rows.map((x) => x.label))];
  const unit = s.packUnit || "tablets";
  const cell = (l, k) => {
    const x = s.rows.find((y) => y.label === l && y.pack === k);
    return x ? `<td><strong>${money(x.price)}</strong></td>` : "<td class=\"na\">&nbsp;</td>";
  };
  return `<table class="price-table">
        <caption class="sr-only">${caption}</caption>
        <thead><tr><th scope="col">${labels.length > 1 ? "Strength" : "Pack"}</th>${packs.map((k) => `<th scope="col">${k} ${unit}</th>`).join("")}</tr></thead>
        <tbody>${labels.map((l) => `<tr><th scope="row">${labels.length > 1 ? l : "Price"}</th>${packs.map((k) => cell(l, k)).join("")}</tr>`).join("")}</tbody>
      </table>`;
}
// url: a product's own intake form (absolute https link); defaults to the site's assessment page.
const cta = (r, label = site.assessmentLabel, cls = '', url = '') =>
  `<a class="btn btn-gold ${cls}" href="${url || r + site.assessmentUrl}">${label}${icon('arrow')}</a>`;
const write = (rel, html) => {
  html = html.split('{brand}').join(site.siteName);
  const out = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log('wrote', rel);
};

// ---------- shared chrome ----------
function head({ title, desc, r, canonical }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>document.documentElement.className="js"</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
${site.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="canonical" href="${site.baseUrl}/${canonical}">
<meta name="theme-color" content="${site.themeColor}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${site.siteName}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${site.baseUrl}/assets/brand/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${r}assets/brand/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}assets/brand/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${r}assets/brand/apple-touch-icon.png">
<link rel="manifest" href="${r}site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${site.fontsHref || 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Montserrat:wght@600;700;800&display=swap'}" rel="stylesheet">
<link rel="stylesheet" href="${r}assets/css/site.css">${site.themeCss ? `\n<link rel="stylesheet" href="${r}assets/css/${site.themeCss}">` : ''}
<script src="${r}assets/js/site.js" defer></script>${site.siteSearch ? `\n<script src="${r}assets/js/search.js" defer></script>` : ''}
</head>`;
}

// Header: logo, page links and CTA, then a bar with one button per treatment category.
// "active" is the category slug of the current page, highlighted in the bar.
function header(r, localAnchors, active = '') {
  // Full URLs (CPI: the Bask patient portal) are used as-is.
  const link = (n) =>
    /^https?:/.test(n.href) ? n.href : n.href.startsWith('#') ? (localAnchors ? n.href : `${r}${n.href}`) : `${r}${n.href}`;
  const catBar = categories
    .map((c) => `<a href="${r}${c.slug}/"${c.slug === active ? ' aria-current="page"' : ''}>${c.navLabel || c.name}</a>`)
    .join('');
  // site.json "announcement": a one-line bar above the header on every page (CPI: free shipping).
  return `<a class="skip" href="#main">Skip to content</a>
${site.announcement ? `<div class="announce" role="note">${icon('truck')}<span>${site.announcement}</span></div>\n` : ''}<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="${r}" aria-label="{brand} home"><img src="${r}assets/brand/${site.logo}" alt="{brand}" width="${site.logoWidth}" height="${site.logoHeight}"></a>
    <nav class="nav" id="site-nav" aria-label="Main">
      ${site.nav.map((n) => `<a href="${link(n)}">${n.label}</a>`).join('\n      ')}
    </nav>
    ${site.siteSearch ? `<button class="search-btn" type="button" aria-label="Search the site" aria-expanded="false" aria-controls="site-search">${icon('search')}</button>\n    ` : ''}<a class="btn btn-gold btn-sm header-cta" href="${r}${site.assessmentUrl}">Get Started${icon('arrow')}</a>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav">${icon('menu', 'i-open')}${icon('close', 'i-close')}</button>
  </div>
  <nav class="cat-bar" aria-label="Treatments"><div class="wrap cat-bar-row">${catBar}</div></nav>
${site.siteSearch ? `  <div class="site-search" id="site-search" role="search" hidden><div class="wrap">
    <label class="sr-only" for="site-search-input">Search the site</label>
    <input id="site-search-input" type="search" placeholder="Search treatments, questions and pages" autocomplete="off">
    <ul class="site-search-results" aria-live="polite"></ul>
  </div></div>
` : ''}</header>`;
}

function waves() {
  // Decorative gold light waves for the closing banner.
  const lines = [
    ['M-100 210 C 200 120, 420 260, 700 170 S 1150 60, 1500 150', 0.9, 2.2],
    ['M-100 240 C 220 160, 460 290, 720 200 S 1160 100, 1500 190', 0.55, 1.4],
    ['M-100 270 C 240 200, 480 320, 740 230 S 1170 140, 1500 230', 0.35, 1],
    ['M-100 160 C 180 60, 400 220, 680 120 S 1140 20, 1500 110', 0.4, 1.2],
    ['M-100 300 C 260 250, 500 350, 760 270 S 1180 190, 1500 270', 0.25, 0.8]
  ];
  return `<svg class="waves" viewBox="0 0 1400 340" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="wg" x1="0" x2="1"><stop offset="0" stop-color="#7a4f00" stop-opacity="0"/><stop offset=".35" stop-color="#f5b915"/><stop offset=".7" stop-color="#ffe28a"/><stop offset="1" stop-color="#c98908" stop-opacity=".2"/></linearGradient></defs>
  ${lines.map(([d, o, w], i) => `<path class="wave w${i}" d="${d}" stroke="url(#wg)" stroke-width="${w}" fill="none" opacity="${o}"/>`).join('\n  ')}
</svg>`;
}

function ctaBand(r, title, sub, label, fine = '', url = '', extra = '') {
  return `<section class="cta-band">
  ${waves()}
  <div class="wrap cta-inner reveal">
    <h2>${title}</h2>
    <p>${sub}</p>
    ${cta(r, label, '', url)}
    ${fine ? `<p class="cta-fine">${fine}</p>` : ''}${extra}
  </div>
</section>`;
}

// HealthProtect verification seal (site.json "healthProtect": { "domain", "theme" }), embed as issued by HealthProtect.
// variant: "lockup" (compact), "medallion" or "medallion-dated". The script swaps itself for a sandboxed iframe.
function healthProtectSeal(variant) {
  const hp = site.healthProtect;
  if (!hp) return '';
  return `<div class="hp-seal hp-${variant}"><script src="https://www.healthprotect.ai/badge.js" data-domain="${hp.domain}" data-variant="${variant}" data-theme="${hp.theme || 'auto'}" async></script></div>`;
}

// LegitScript certification seal (site.json "legitScript": { "domain", "sealId" }), markup as issued by LegitScript.
function legitScriptSeal() {
  const ls = site.legitScript;
  if (!ls) return '';
  return `<div class="legitscript-seal"><a href="https://www.legitscript.com/websites/?checker_keywords=${ls.domain}" target="_blank" title="Verify LegitScript Approval for www.${ls.domain}">
  <img src="https://static.legitscript.com/seals/${ls.sealId}.png" alt="Verify Approval for www.${ls.domain}" width="73" height="79" />
</a></div>`;
}

function footer(r) {
  const c = site.contact;
  const contact = [c.address, c.phone && `<a href="tel:${c.phone.replace(/[^0-9+]/g, '')}">${c.phone}</a>`, c.email && `<a href="mailto:${c.email}">${c.email}</a>`]
    .filter(Boolean)
    .map((x) => `<li>${x}</li>`)
    .join('');
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <img src="${r}assets/brand/${site.logo}" alt="{brand}" width="${site.footerLogoWidth || 150}" height="${site.footerLogoHeight || 64}" loading="lazy">
      <p>Personalized online care with licensed healthcare providers.</p>
      ${contact ? `<ul class="footer-contact">${contact}</ul>` : ''}
      ${legitScriptSeal()}${healthProtectSeal('lockup')}
    </div>
    <div>
      <h3>Treatments</h3>
      <ul>${categories.map((c) => `<li><a href="${r}${c.slug}/">${c.name}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h3>Company</h3>
      <ul><li><a href="${r}about/">About</a></li><li><a href="${r}faq/">FAQ</a></li><li><a href="${r}${site.assessmentUrl}">Get Started</a></li>${site.portalUrl ? `<li><a href="${site.portalUrl}">${site.portalLabel}</a></li>` : ''}</ul>
    </div>
    <div>
      <h3>Legal</h3>
      <ul>${site.legal.map((l) => `<li><a href="${r}${l.slug}/">${l.label}</a></li>`).join('')}</ul>
    </div>
  </div>
  <div class="wrap footer-legal">
    <p>${site.legalName} is not the prescribing clinician or dispensing pharmacy. Independent licensed healthcare providers make all medical decisions, and licensed pharmacies dispense prescriptions in accordance with applicable law. Compounded medications are not FDA-approved; the FDA does not review compounded medications for safety, effectiveness, or quality before marketing. A prescription is required, and treatment is available only when medically appropriate. This website does not provide medical advice. In an emergency, call 911.</p>
    <p>&copy; ${YEAR} ${site.legalName}. All rights reserved.</p>
  </div>
</footer>`;
}

function page({ title, desc, depth, canonical, body, localAnchors = false, extra = '', draft = false, reviewNote = '', active = '' }) {
  const r = '../'.repeat(depth);
  return `${head({ title, desc, r, canonical })}
<body>
${header(r, localAnchors, active)}
${draft ? `<div class="draft-ribbon" role="note"><strong>Draft for review.</strong> This page is not on the live site.${reviewNote ? `<span class="review-note"><strong>Review note:</strong> ${reviewNote}</span>` : ''}</div>\n` : ''}<main id="main">
${body}
</main>
${footer(r)}
${extra}
</body>
</html>
`;
}

// ---------- reusable sections ----------
// One blank-label photo per container type; the product name is live HTML on the label.
function vial(p, sizes = '(max-width: 760px) 60vw, 360px') {
  // "\n" in a label line breaks it; names longer than 11 characters shrink to fit the label.
  const [l1, l2] = p.vialLabel;
  const img = FORMS[p.form || 'injection'].img;
  const longest = Math.max(...[l1, l2].flatMap((t) => t.split('\n')).map((t) => t.length));
  const fit = longest > 13 ? ` style="--lfs: ${(84 / longest).toFixed(2)}cqw"` : '';
  const br = (t) => t.split('\n').join('<br>');
  return `<figure class="vial vial-${img}" aria-label="${l1.replace('\n', ' ')} ${l2} ${img} illustration">
  <img src="../assets/img/${img}-600.webp" srcset="../assets/img/${img}-300.webp 300w, ../assets/img/${img}-600.webp 600w, ../assets/img/${img}-900.webp 900w" sizes="${sizes}" alt="" width="600" height="920" fetchpriority="high">
  <span class="vial-label${longest > 11 ? ' long' : ''}"${fit}><b>${br(l1)}</b><span>${br(l2)}</span><i>Rx Only</i></span>
</figure>`;
}

function howItWorks(stepCopy, eyebrow = '') {
  const icons = ['laptop', 'provider', 'clipboardCheck', 'truck'];
  const steps = stepCopy.map(([h, t], i) => [icons[i], h, t]);
  return `<section class="section how" id="how-it-works">
  <div class="wrap">
    <div class="section-head reveal">
      ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
      <h2>${eyebrow ? 'Your Health Journey, Simplified.' : 'How It Works'}</h2>
      <p>Get started in four simple steps, all online.</p>
    </div>
    <ol class="steps">
      ${steps
        .map(
          ([ic, h, t], i) => `<li class="step reveal">
        <div class="step-top"><span class="step-num">${i + 1}</span><span class="step-ico">${icon(ic)}</span></div>
        <h3>${h}</h3>
        <p>${t}</p>
      </li>`
        )
        .join('\n      ')}
    </ol>
  </div>
</section>`;
}

function faqList(items) {
  return `<div class="faq-list">
      ${items
        .map(
          (f) => `<details class="faq">
        <summary>${f.q}${icon('chevron')}</summary>
        <div class="faq-a"><p>${f.a}</p></div>
      </details>`
        )
        .join('\n      ')}
    </div>`;
}

function isiBody(p) {
  const i = p.isi;
  return `<p class="isi-lede"><strong>${statusLine(p)}</strong> The information below summarizes important risks associated with ${i.subject || p.name.toLowerCase()}. It does not include all possible risks. Discuss your full medical history and all medications with your healthcare provider.</p>
      ${i.boxed ? `<div class="boxed"><h3>${i.boxedTitle}</h3><p>${i.boxed}</p></div>` : ''}
      <h3>Do not use ${i.subject || p.name.toLowerCase()} if:</h3>
      <ul>${i.doNotUse.map((x) => `<li>${x}</li>`).join('')}</ul>
      <h3>Possible serious side effects include:</h3>
      <ul>${i.serious.map((x) => `<li>${x}</li>`).join('')}</ul>
      <h3>Common side effects</h3>
      <p>Common side effects may include ${i.common}</p>
      <h3>Pregnancy and breastfeeding</h3>
      <p>${i.pregnancy}</p>
      ${i.tellProvider ? `<p>${i.tellProvider}</p>` : ''}
      <p>This is a summary, not a complete list of risks. Your prescribing provider and dispensing pharmacist should review the full safety information relevant to your treatment.</p>
      <p class="isi-report"><strong>To report a side effect,</strong> contact your care team or call {brand} at <a href="tel:${site.contact.phone.replace(/[^0-9]/g, '')}">${site.contact.phone}</a>. For a medical emergency, call 911.</p>
      <p>${i.closing ? i.closing + ' ' : ''}You are encouraged to report negative side effects of prescription drugs to the FDA. Visit <a href="https://www.fda.gov/medwatch" rel="noopener">www.fda.gov/medwatch</a> or call 1-800-FDA-1088.</p>`;
}

// ---------- product page ----------
// site.json "longerPlan": {"months": 3, "discount": 0.15} shows the longer-plan price next to each monthly price.
// A pricing.json entry can list its own "plans": [{"months": 6, "total": 600}], or "plans": [] for monthly only.
const cents = (n) => '$' + n.toLocaleString('en-US', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function longerPlans(s) {
  if (!site.longerPlan || s.unit !== 'per month' || s.rows.length !== 1) return [];
  const m = s.rows[0].price;
  const lp = site.longerPlan;
  return (s.plans ?? [{ months: lp.months, total: Math.round(m * lp.months * (1 - lp.discount) * 100) / 100 }]).map((x) => {
    const perMonth = Math.round((x.total / x.months) * 100) / 100;
    return { ...x, perMonth, pct: Math.round((1 - perMonth / m) * 100) };
  });
}
const planLine = (s) => longerPlans(s).map((x) => `<span class="formula-long">or <strong>${cents(x.perMonth)}</strong>/mo on a ${x.months}-month plan (${cents(x.total)} every ${x.months} months, save ${x.pct}%)</span>`).join('');
function priceBlock(p) {
  if (p.pricing) {
    const cells = plans(p)
      .map(
        (x) => `<li class="plan">
          <span class="plan-term">${x.months} Month${x.months > 1 ? 's' : ''}</span>
          <span class="plan-price"><strong>${money(x.perMonth)}</strong>/mo</span>
          <span class="plan-save">${x.save > 0 ? `(Save ${money(x.save)})` : '&nbsp;'}</span>
        </li>`
      )
      .join('\n        ');
    return { list: `<ul class="pricing" aria-label="Pricing">\n        ${cells}\n      </ul>`, note: `${p.priceNote ? p.priceNote + ' ' : ''}${site.pricingNote}`, states: '' };
  }
  if (p.formulas) {
    const from = fromPrice(p.formulas.map((f) => f.pricingKey));
    if (from == null) return { list: '', note: 'Pricing for this treatment is being finalized.', states: '' };
    return {
      list: `<ul class="pricing pricing-strengths n1" aria-label="Pricing"><li class="plan"><span class="plan-term">${p.formulas.length} formulas</span><span class="plan-price">from <strong>${money(from)}</strong></span><span class="plan-save"><a href="#formulas">Compare formulas and pricing</a></span></li></ul>`,
      note: `${p.heroPriceNote || 'Price depends on the formula and pack size your provider prescribes.'} ${site.pricingNote}.`,
      states: ""
    };
  }
  const s = strengths(p);
  if (!s.rows.length) return { list: '', note: 'Pricing for this treatment is being finalized.', states: s.states || '' };
  if (s.rows.some((x) => x.pack)) {
    return { list: priceTable(s, `${title(p)} pricing by strength and pack size`), note: `Price per pack, by prescribed strength. Your provider determines the strength and quantity that are appropriate for you. ${site.pricingNote}.`, states: s.states || "" };
  }
  const cells = s.rows
    .map(
      (x) => `<li class="plan">
          <span class="plan-term">${x.label}${x.pack ? ` &middot; ${x.pack} ct` : ''}</span>
          <span class="plan-price"><strong>${money(x.price)}</strong></span>
          <span class="plan-save">${s.unit}</span>
        </li>`
    )
    .join('\n        ');
  const lps = longerPlans(s);
  const planCells = lps
    .map(
      (x) => `\n        <li class="plan plan-long">
          <span class="plan-term">${x.months}-Month Plan</span>
          <span class="plan-price"><strong>${cents(x.perMonth)}</strong>/mo</span>
          <span class="plan-save">${cents(x.total)} every ${x.months} months &middot; save ${x.pct}%</span>
        </li>`
    )
    .join('');
  return {
    list: `<ul class="pricing pricing-strengths n${Math.min(s.rows.length + lps.length, 4)}" aria-label="Pricing by strength">\n        ${cells}${planCells}\n      </ul>`,
    note: `${s.rows.length > 1 ? site.pricingNoteStrength : 'Your provider determines whether this treatment and dosage are appropriate for you.'}${lps.length && site.longerPlanNote ? ` ${site.longerPlanNote}` : ''} ${site.pricingNote}.`,
    states: s.states || ''
  };
}

function formulaSection(p) {
  return `<section class="section formulas" id="formulas">
  <div class="wrap">
    <div class="section-head reveal">
      <h2>Available Formulas</h2>
      <p>${p.formulasIntro}</p>
    </div>
    <ul class="formula-list">
      ${p.formulas.map((f) => {
        const s = strengths(f);
        const ch = childOf(p, f);
        return `<li class="formula reveal">
        <h3>${ch ? `<a href="../${ch.slug}/">${f.name}</a>` : f.name}</h3>
        ${ch?.aka ? `<p class="formula-aka">Also known as ${ch.aka.join(' or ')}</p>\n        ` : ''}<p class="formula-ing">${f.ingredients}</p>
        <p>${f.blurb}</p>
        ${!s.rows.length ? '' : s.rows.some((x) => x.pack) ? priceTable(s, `${f.name} pricing`) : `<p class="formula-price">${s.rows.map((x) => `<strong>${money(x.price)}</strong> ${s.unit}`).join(' &middot; ')}${planLine(s)}</p>`}
        ${s.states ? (site.stateNotice ? `<p class="formula-states state-alert">${icon('info')}<span><strong>${s.states}.</strong></span></p>` : `<p class="formula-states">${s.states}.</p>`) : ""}${site.intakeUrls && site.intakeUrls[`${p.slug}#${f.baskId}`] ? `\n        <a class="btn btn-gold btn-sm formula-cta" href="${site.intakeUrls[`${p.slug}#${f.baskId}`]}">${site.assessmentLabel}${icon('arrow')}</a>` : ''}${ch ? `\n        <a class="formula-more" href="../${ch.slug}/">Full details${icon('arrow')}</a>` : ''}
      </li>`;
      }).join("\n      ")}
    </ul>
    <p class="formula-note">${p.formulasNote || 'Price per pack. Your provider determines whether a formula is appropriate for you, and which strength and quantity to prescribe.'}</p>
  </div>
</section>`;
}

// site.json "stateNotice": true puts any state limits in a highlighted box next to the Start button
// (and in each limited formula), instead of only in the small eligibility line.
const statesOf = (txt) => (txt || '').replace(/^Not available in\s*/i, '').replace(/\.$/, '').split(/,\s*(?:or\s+)?|\s+or\s+/).map((x) => x.trim()).filter(Boolean);
const orList = (a) => (a.length < 3 ? a.join(' or ') : `${a.slice(0, -1).join(', ')}, or ${a[a.length - 1]}`);
function stateAlert(p) {
  if (!site.stateNotice) return '';
  if (p.formulas) {
    const per = p.formulas.map((f) => statesOf(strengths(f).states));
    const all = [...new Set(per.flat())].sort();
    if (!all.length) return '';
    const everywhere = all.filter((st) => per.every((l) => l.includes(st)));
    const msg = everywhere.length === all.length
      ? `Not available in ${orList(all)}.`
      : `Some formulas are not available in ${orList(all)}. If you live there, check the formula below before you start.`;
    return `<p class="state-alert">${icon('info')}<span><strong>State availability.</strong> ${msg}</span></p>`;
  }
  const all = statesOf(strengths(p).states);
  return all.length ? `<p class="state-alert">${icon('info')}<span><strong>State availability.</strong> Not available in ${orList(all)}. Patients in ${all.length > 1 ? 'these states' : 'this state'} cannot order this treatment at this time.</span></p>` : '';
}

function productPage(p) {
  const price = priceBlock(p);
  const included = p.included;
  const body = `
<section class="product-hero">
  <div class="wrap hero-grid">
    <div class="hero-media reveal">${vial(p)}</div>
    <div class="hero-copy">
      <p class="eyebrow">{brand}</p>
      <h1>${title(p)}</h1>${p.aka ? `\n      <p class="aka">Also known as ${p.aka.join(' or ')}</p>` : ''}
      <p class="hero-sub">${p.category}</p>
      <p class="hero-intro">${p.heroIntro}</p>
      ${p.ingredients ? `<p class="hero-ing"><strong>Formula:</strong> ${p.ingredients}</p>\n      ` : ''}${price.list}
      ${site.stateNotice ? stateAlert(p) : ''}<div class="hero-cta">${cta('../', site.assessmentLabel, '', intake(p))}<p class="price-note">${price.note}</p>${site.priceShippingNote ? `<p class="ship-note">${icon('truck')}${site.priceShippingNote}</p>` : ''}</div>
      <p class="elig-note">${p.eligibilityNote}${price.states && !site.stateNotice ? ` ${price.states}.` : ''}</p>
${parentOf(p) ? `      <p class="family-note"><a href="../${p.parent}/">Compare all ${parentOf(p).formulas.length} formulas on the ${parentOf(p).name} page${icon('arrow')}</a></p>\n` : ''}    </div>
  </div>
  <div class="wrap">
    <div class="notice reveal">${icon('info')}<p><strong>${statusLine(p)}</strong> ${p.commercial ? '' : 'The FDA has not reviewed this compounded medication for safety, effectiveness, or quality before marketing. '}A prescription is required, and treatment is available only when medically appropriate.</p></div>
    <p class="img-note">Product image is an illustration and does not represent the actual packaging from the dispensing pharmacy.</p>
  </div>
</section>

<section class="section what">
  <div class="wrap what-grid reveal">
    <h2>What ${p.plural ? 'Are' : 'Is'} ${p.fullName}?</h2>
    <div class="what-copy">${p.what.map((t) => `<p>${t}</p>`).join('')}</div>
  </div>
</section>

${p.formulas ? formulaSection(p) : ""}
<section class="section included">
  <div class="wrap">
    <h2 class="center reveal">What&rsquo;s Included With {brand}</h2>
    <ul class="cards4">
      ${included.map(([ic, h, t]) => `<li class="card reveal">${icon(ic, 'card-ico')}<div><h3>${h}</h3><p>${t}</p></div></li>`).join('\n      ')}
    </ul>
  </div>
</section>

${howItWorks(p.steps)}

${p.administration ? `<section class="section admin">
  <div class="wrap what-grid reveal">
    <h2>How ${p.plural ? 'Are' : 'Is'} ${p.fullName} Administered?</h2>
    <div class="what-copy">${p.administration.map((t) => `<p>${t}</p>`).join('')}</div>
  </div>
</section>` : ''}

<section class="section why">
  <div class="wrap">
    <div class="why-card reveal">
      <picture class="why-img"><img src="../assets/img/${p.photo}-1024.webp" srcset="../assets/img/${p.photo}-640.webp 640w, ../assets/img/${p.photo}-1024.webp 1024w, ../assets/img/${p.photo}-1600.webp 1600w" sizes="(max-width: 860px) 100vw, 50vw" alt="${alt(p.photo, p.photoAlt)}" width="1024" height="576" loading="lazy"></picture>
      <div class="why-copy">
        <p class="eyebrow">Why {brand}</p>
        <h2>A Trusted Partner in Your Health Journey.</h2>
        <ul class="checks">
          <li>${icon('check')}Care from licensed U.S. healthcare providers</li>
          <li>${icon('check')}Personalized treatment plans and dosing</li>
          <li>${icon('check')}Convenient online care, with delivery from licensed U.S. pharmacy partners</li>
          <li>${icon('check')}Clear pricing and ongoing support</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section isi" id="isi" aria-labelledby="isi-title">
  <div class="wrap">
    <div class="isi-card">
      <div class="isi-head">${icon('shield')}<h2 id="isi-title">Important Safety Information</h2></div>
      <div class="isi-body">
      ${isiBody(p)}
      </div>
    </div>
  </div>
</section>

<section class="section faq-sec" id="faq">
  <div class="wrap narrow">
    <div class="section-head reveal">
      <h2>Frequently Asked Questions</h2>
      <p>Get answers to common questions about ${p.fullName.toLowerCase()} and our program.</p>
    </div>
    ${faqList(p.faqs)}
  </div>
</section>

${ctaBand('../', 'Your Care Starts Here.', p.ctaSub, site.assessmentLabel, 'Prescription eligibility and medication availability are subject to medical evaluation and applicable law.', intake(p))}
`;
  const tray = `<aside class="isi-tray" id="isi-tray" aria-label="Important Safety Information summary">
  <button class="isi-tray-toggle" aria-expanded="false" aria-controls="isi-tray-body"><span><strong>Important Safety Information</strong><em>${statusLine(p)}${p.isi.traySummary ? ' ' + p.isi.traySummary : ''}</em></span>${icon('chevron')}</button>
  <div class="isi-tray-body" id="isi-tray-body" hidden>${isiBody(p)}</div>
</aside>`;
  write(`${p.slug}/index.html`, page({
    title: `${title(p)} | {brand}`,
    desc: p.desc || `Explore ${title(p).toLowerCase()} for ${catOf(p).descPhrase} with a licensed healthcare provider.${p.aka ? ` Also known as ${p.aka.join(' or ')}.` : ''} Prescription required.${p.commercial ? '' : ' Not FDA-approved.'}`,
    depth: 1,
    canonical: `${p.slug}/`,
    body,
    localAnchors: true,
    extra: tray,
    draft: p.status === 'draft',
    reviewNote: HIDE_NOTES ? '' : p.reviewNote || '',
    active: p.group
  }));
}

// ---------- shared hub pieces ----------
const listOf = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1) : xs[0]);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function card(href, figure, h, blurb, cta = 'Learn More') {
  return `<li class="prod-card reveal">
        <a class="prod-media" href="${href}" tabindex="-1" aria-hidden="true">${figure}</a>
        <div class="prod-copy">
          <h2><a href="${href}">${h}</a></h2>
          <p>${blurb}</p>
          <a class="btn btn-gold btn-sm" href="${href}">${cta}${icon('arrow')}</a>
        </div>
      </li>`;
}
// vial() writes ../assets paths for depth-1 pages; rewrite them for the page depth.
const fig = (p, r) => vial(p, '160px').replaceAll('../assets', `${r}assets`).replace(' fetchpriority="high"', '');

const STEPS = [
  ['Complete Your Health Assessment', 'Provide information about your medical history, current medications, and health concerns.'],
  ['Connect With a Provider', 'A licensed healthcare provider reviews your information and determines whether treatment is appropriate.'],
  ['Receive Your Treatment Plan', 'Your provider discusses available options, potential risks, and recommended follow-up care.'],
  ['Receive Your Medication', 'If prescribed, medication is dispensed by a licensed pharmacy and shipped where permitted by law.']
];
// A site can replace this answer with its own (site.json "shipFaq").
const SHIP_FAQ = site.shipFaq || { q: 'Where is my medication shipped from?', a: 'If prescribed, your medication is dispensed by a licensed U.S. pharmacy partner, including Rush Pharmacy and Epiq Scripts, and shipped to your address where permitted by law. Typical pharmacy processing is 24 to 48 hours after prescription approval; carrier delivery times vary.' };
const RX_FAQ = { q: 'How is the medication prescribed?', a: 'You complete a secure online health assessment. A licensed healthcare provider reviews your information and, if treatment is appropriate, issues a prescription written for you.' };
const SUPPORT_FAQ = { q: 'What kind of support will I receive during treatment?', a: 'Your care team is available for treatment-related questions and follow-up care throughout your program, and your provider can adjust your plan as needed.' };

function whyBlock(r, heading, photo = 'couple-hub', photoAlt = 'Smiling active middle-aged couple outdoors') {
  return `<section class="section why hub-why">
  <div class="wrap">
    <div class="why-card reveal">
      <picture class="why-img"><img src="${r}assets/img/${photo}-1024.webp" srcset="${r}assets/img/${photo}-640.webp 640w, ${r}assets/img/${photo}-1024.webp 1024w, ${r}assets/img/${photo}-1600.webp 1600w" sizes="(max-width: 860px) 100vw, 40vw" alt="${alt(photo, photoAlt)}" width="1024" height="576" loading="lazy"></picture>
      <div class="why-copy">
        <p class="eyebrow">Why {brand}</p>
        <h2>${heading}</h2>
      </div>
      <ul class="checks checks-detail">
        <li>${icon('check')}<span><strong>Licensed U.S. Providers</strong>Care from experienced, licensed healthcare professionals.</span></li>
        <li>${icon('check')}<span><strong>Personalized Treatment</strong>Treatment plans based on your health history and goals.</span></li>
        <li>${icon('check')}<span><strong>National Access</strong>${site.nationalAccess || 'Patients served in all 50 states through licensed U.S. pharmacy partners, including Rush Pharmacy and Epiq Scripts.'}</span></li>
        <li>${icon('check')}<span><strong>Transparent and Simple</strong>Clear pricing with no hidden fees. No insurance required.</span></li>
        <li>${icon('check')}<span><strong>Ongoing Support</strong>Guidance from your care team throughout your program.</span></li>
      </ul>
    </div>
  </div>
</section>`;
}

// A site can add a story section after the homepage's "why" block ("homeStory" in site.json):
// { eyebrow, heading, paras: [], points: [[title, text]], logo, logoAlt, logoWidth, logoHeight, note }.
function storyBlock(st) {
  if (!st) return '';
  return `<section class="section story" id="our-story">
  <div class="wrap">
    <div class="story-card reveal">
      <div class="story-copy">
        <p class="eyebrow">${st.eyebrow}</p>
        <h2>${st.heading}</h2>
        ${st.paras.map((t) => `<p>${t}</p>`).join('\n        ')}
      </div>
      <div class="story-side">
        <ul class="checks checks-detail">
          ${st.points.map(([h, t]) => `<li>${icon('check')}<span><strong>${h}</strong>${t}</span></li>`).join('\n          ')}
        </ul>
        ${st.logo ? `<figure class="story-logo"><img src="assets/brand/${st.logo}" alt="${st.logoAlt}" width="${st.logoWidth}" height="${st.logoHeight}" loading="lazy">${st.note ? `<figcaption>${st.note}</figcaption>` : ''}</figure>` : ''}
      </div>
    </div>
  </div>
</section>`;
}

function faqBlock(r, faqs) {
  return `<section class="section faq-sec" id="faq">
  <div class="wrap faq-grid">
    <picture class="faq-img reveal"><img src="${r}assets/img/faq-woman-400.webp" srcset="${r}assets/img/faq-woman-400.webp 400w, ${r}assets/img/faq-woman-800.webp 800w" sizes="(max-width: 860px) 0px, 280px" alt="Smiling woman with silver curly hair" width="400" height="400" loading="lazy"></picture>
    <div>
      <div class="section-head reveal">
        <p class="eyebrow">FAQ</p>
        <h2>Frequently Asked Questions</h2>
        <p>Get answers to common questions about our treatments, process, and care.</p>
      </div>
      ${faqList(faqs)}
      <p class="faq-more"><a href="${r}faq/">See all frequently asked questions${icon('arrow')}</a></p>
    </div>
  </div>
</section>`;
}

// A category's "tagline" (a short list) shows as a row of check badges on its page and homepage section.
const tagRow = (c, cls = '') => (c.tagline ? `<ul class="cat-tags ${cls}">${c.tagline.map((t) => `<li>${icon('check')}${t}</li>`).join('')}</ul>` : '');

// ---------- home (every treatment, grouped by category) ----------
// Starting price for a product tile: plan pricing, strength/pack pricing, or the cheapest formula.
function priceFrom(p) {
  if (p.pricing) return { amt: Math.min(...p.pricing.map((x) => x.perMonth)), unit: 'per month', many: p.pricing.length > 1 };
  const keys = p.formulas ? p.formulas.map((f) => f.pricingKey) : [p.pricingKey];
  const rows = keys.flatMap((k) => strengths({ pricingKey: k }).rows);
  if (!rows.length) return null;
  const amt = Math.min(...rows.map((x) => x.price));
  const unit = strengths({ pricingKey: keys[0] }).unit;
  return { amt, unit: unit === 'per pack' ? 'per pack' : unit, many: new Set(rows.map((x) => x.price)).size > 1 };
}

function tile(p) {
  const pf = priceFrom(p);
  const price = pf ? `<p class="tile-price">${p.formulas ? `${p.formulas.length} formulas &middot; ` : ''}${pf.many ? 'From ' : ''}<strong>${money(pf.amt)}</strong> ${pf.unit}</p>` : '<p class="tile-price tile-price-tbd">Pricing coming soon</p>';
  return `<li class="tile reveal">
          <a class="tile-media" href="${p.slug}/" tabindex="-1" aria-hidden="true">${fig(p, '')}</a>
          <div class="tile-copy">
            <h4><a href="${p.slug}/">${title(p)}</a></h4>
            <p class="tile-blurb">${p.cardBlurb}</p>
            ${price}
          </div>
        </li>`;
}

function homePage() {
  const count = products.filter((p) => !p.overview).length;
  const jump = categories
    .map((c) => `<a href="#cat-${c.slug}">${c.name}<span>${isSingle(c) ? (c.items[0].formulas || []).length || 1 : c.items.length}</span></a>`)
    .join('');
  const sections = categories
    .map((c) => {
      const n = isSingle(c) ? (c.items[0].formulas || []).length : c.items.length;
      const more = isSingle(c) ? `<a class="cat-more" href="${c.slug}/">Compare ${n} formulas${icon('arrow')}</a>` : `<a class="cat-more" href="${c.slug}/">View ${c.name}${icon('arrow')}</a>`;
      return `<section class="cat-sec" id="cat-${c.slug}" aria-labelledby="cat-${c.slug}-h">
      <div class="cat-head reveal">
        <div>
          <p class="eyebrow">${n} ${isSingle(c) ? 'formulas' : n === 1 ? 'treatment' : 'treatments'}</p>
          <h3 id="cat-${c.slug}-h">${c.name}</h3>
          <p>${c.blurb}</p>
          ${tagRow(c)}
        </div>
        ${more}
      </div>
      <ul class="tiles">
        ${c.items.map(tile).join('\n        ')}
      </ul>
    </section>`;
    })
    .join('\n    ');
  const names = categories.map((c) => c.name.toLowerCase());
  const faqs = [
    { q: 'What treatments does {brand} offer?', a: `{brand} offers online evaluations for prescription treatment options in ${listOf(names)}. Every treatment requires a prescription from a licensed healthcare provider, who determines whether it is appropriate for you.` },
    { q: 'Are compounded medications FDA-approved?', a: 'No. Compounded medications are not FDA-approved, and the FDA does not review compounded medications for safety, effectiveness, or quality before they are marketed. Compounded medications are prepared by a licensed pharmacy for an individual patient based on a valid prescription.' },
    RX_FAQ,
    SHIP_FAQ,
    { q: 'Which states do you serve?', a: '{brand} serves patients in all 50 U.S. states through its network of licensed healthcare providers and pharmacy partners. Some treatments are not available in every state; any state limits are shown on the treatment page.' },
    { q: 'How much does it cost?', a: 'Starting prices are shown above and on each treatment page. Final pricing is confirmed with you before you are charged. No insurance is required.' },
    SUPPORT_FAQ
  ];
  const body = `
<section class="home-hero" data-sticky-after>
  <div class="wrap home-hero-grid">
    <div class="home-hero-copy">
      <p class="eyebrow">${site.homeEyebrow || '{brand}'}</p>
      <h1>${site.homeTitle || 'Personalized Care.'}<span>${site.homeTitleSpan || 'Licensed Providers.'}</span></h1>
      <p class="hero-intro">${site.homeIntroLead ? site.homeIntroLead + ' ' : ''}Explore ${names.length > 1 ? `${count} prescription treatment options across ${names.length} areas of care` : `prescription treatment options for ${names[0]}`}${site.homeIntroLead ? ', with personalized care and ongoing support, all online' : ', with licensed healthcare providers, personalized care, and ongoing support, all online'}.</p>
      <div class="home-hero-cta">${cta('', 'Get Started')}<a class="btn btn-ghost" href="#treatments">Browse Treatments</a></div>
      <ul class="hero-points">
        ${(site.heroPoints || ['Licensed U.S. providers', 'No insurance required', 'American-owned, U.S.-based pharmacies']).map((t) => `<li>${icon('check')}${t}</li>`).join('\n        ')}
      </ul>
    </div>
    <picture class="home-hero-img reveal"><img src="assets/img/home-hero-1024.webp" srcset="assets/img/home-hero-640.webp 640w, assets/img/home-hero-1024.webp 1024w, assets/img/home-hero-1600.webp 1600w" sizes="(max-width: 860px) 100vw, 50vw" alt="${alt('home-hero', site.homeHeroAlt)}" width="1024" height="768" fetchpriority="high"></picture>
  </div>
</section>

<section class="section treatments" id="treatments">
  <div class="wrap">
    <div class="section-head reveal">
      <p class="eyebrow">Our Treatments</p>
      <h2>Find the Care That Fits You.</h2>
      <p>Every treatment starts with an online health assessment and a licensed provider&rsquo;s review.</p>
    </div>
    <nav class="cat-jump" aria-label="Treatment categories">${jump}</nav>
    <div class="notice reveal">${icon('info')}<p><strong>Important Medication Information:</strong> Compounded medications are not FDA-approved. The FDA has not reviewed these products for safety, effectiveness, or quality before marketing. A prescription is required, and treatment is available only when medically appropriate. Prices shown are starting prices; your provider determines the treatment, strength, and quantity that are appropriate for you.</p></div>
    ${sections}
  </div>
</section>

${howItWorks(STEPS, 'How It Works')}

${whyBlock('', 'A Trusted Partner in Your Health Journey.')}
${storyBlock(site.homeStory)}
${faqBlock('', faqs)}

${ctaBand('', 'Start Your Journey Today.', 'Complete a medical assessment to explore your treatment options with a licensed healthcare provider.', 'Get Started', '', '', healthProtectSeal('medallion-dated'))}
`;
  const bar = `<div class="sticky-cta" id="sticky-cta" aria-hidden="true">${cta('', site.assessmentLabel, 'btn-block')}</div>`;
  write('index.html', page({
    title: '{brand} | Personalized Care With Licensed Providers',
    desc: `Prescription treatment options in ${listOf(names)}, with licensed healthcare providers, personalized care, and ongoing support. Prescription required.`,
    depth: 0,
    canonical: '',
    body,
    localAnchors: true,
    extra: bar
  }));
}

// ---------- category hub ----------
function categoryPage(c) {
  const r = '../';
  const cards = c.items.map((p) => card(`${r}${p.slug}/`, fig(p, r), title(p), p.cardBlurb)).join('\n      ');
  const compList = c.compList || listOf([...new Set(c.items.map((p) => p.fullName.toLowerCase()))]);
  const faqs = [
    { q: `Are ${compList} FDA-approved?`, a: `No. ${cap(compList)} are not FDA-approved, and the FDA does not review compounded medications for safety, effectiveness, or quality before they are marketed. Compounded medications are prepared by a licensed pharmacy for an individual patient based on a valid prescription.` },
    ...(c.faqs || []),
    RX_FAQ,
    SHIP_FAQ,
    SUPPORT_FAQ
  ];
  const planned = c.items.find((p) => p.pricing);
  if (planned) {
    const sentence = plans(planned).slice().reverse().map((x) => `${money(x.perMonth)} per month with a ${x.months}-month plan`).join(', ');
    faqs.splice(faqs.length - 1, 0, { q: 'How much does it cost?', a: `Illustrative pricing for ${planned.fullName.toLowerCase()} injection is ${sentence}. Pricing for other options is shown on each treatment page. Final pricing is confirmed with you before you are charged. No insurance is required.` });
  }
  const body = `
<section class="hub-hero">
  <div class="wrap center">
    <p class="eyebrow">{brand}</p>
    <h1>${c.heroTitle}<span>${c.heroSpan}</span></h1>
    <p class="hero-intro">${c.intro}</p>
    ${tagRow(c, 'cat-tags-hero')}
  </div>
  <div class="wrap">
    <ul class="prod-cards">
      ${cards}
    </ul>
    <div class="notice reveal">${icon('info')}<p><strong>Important Medication Information:</strong> ${cap(compList)} are not FDA-approved medications. The FDA has not reviewed these products for safety, effectiveness, or quality before marketing. A prescription is required, and treatment is available only when medically appropriate.</p></div>
  </div>
</section>

${howItWorks(STEPS, 'How It Works')}

${whyBlock(r, `A Trusted Partner in Your ${c.name} Journey.`, c.photo, c.photoAlt)}

${faqBlock(r, faqs)}

${ctaBand(r, 'Start Your Journey Today.', 'Complete a medical assessment to explore your treatment options with a licensed healthcare provider.', 'Get Started')}
`;
  const bar = `<div class="sticky-cta" id="sticky-cta" aria-hidden="true">${cta(r, site.assessmentLabel, 'btn-block')}</div>`;
  write(`${c.slug}/index.html`, page({
    title: `${c.name} | {brand}`,
    desc: `${c.intro} Prescription required.`,
    depth: 1,
    canonical: `${c.slug}/`,
    body,
    localAnchors: true,
    extra: bar,
    draft: c.items.every((p) => p.status === 'draft'),
    active: c.slug
  }));
}

// ---------- simple content pages ----------
function simplePage(slug, title, eyebrow, html, desc) {
  write(`${slug}/index.html`, page({
    title: `${title} | {brand}`,
    desc,
    depth: 1,
    canonical: `${slug}/`,
    body: `
<section class="simple">
  <div class="wrap narrow">
    <p class="eyebrow">${eyebrow}</p>
    <h1>${title}</h1>
    ${html}
  </div>
</section>
${ctaBand('../', 'Your Care Starts Here.', 'Explore treatment options with a licensed healthcare provider.', 'Get Started')}`
  }));
}

const soon = (what) => `<div class="placeholder"><p>${what}</p></div>`;

// Another brand shares this site's base stylesheet and script; its theme CSS layers on top.
if (OTHER_SITE) for (const f of ['assets/css/site.css', 'assets/js/site.js']) fs.cpSync(path.join(ROOT, f), path.join(SITE_DIR, f));
if (PREVIEW) {
  // The review build is self-contained: copy the static files next to the generated pages.
  // Empty the folder rather than deleting it, so a local server running inside it keeps working.
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
  for (const f of ["assets", "site.webmanifest"]) fs.cpSync(path.join(SITE_DIR, f), path.join(OUT, f), { recursive: true });
}
homePage();
categories.filter((c) => !isSingle(c)).forEach(categoryPage);
products.forEach(productPage);
// site.json "startByCategory": true turns Get Started into a search box plus one card per category,
// each opening that category's intake flow (the product URL without its ?product= part).
function startByCategory() {
  const flowOf = (c) => {
    const u = c.items.map((p) => intake(p)).find(Boolean);
    return u ? u.split('?')[0] : '';
  };
  const data = products.map((p) => ({
    t: title(p),
    c: catOf(p).name,
    k: [p.name, p.fullName, ...(p.aka || []), ...(p.searchTerms || []), ...(p.formulas || []).map((f) => f.name)].join(' ').toLowerCase(),
    a: intake(p),
    p: `../${p.slug}/`
  }));
  const cards = categories.map((c) => {
    const flow = flowOf(c);
    const n = c.items.length;
    return `<li class="start-card">
        <a class="start-media" href="${flow || `../${c.slug}/`}" tabindex="-1" aria-hidden="true"><img src="../assets/img/${c.photo || c.items[0].photo}-640.webp" alt="" width="640" height="360" loading="lazy"></a>
        <div class="start-copy">
          <h2>${c.name}</h2>
          <p>${n} ${n === 1 ? 'treatment' : 'treatments'} &middot; <a href="../${c.slug}/">View treatments</a></p>
          ${flow ? `<a class="btn btn-gold btn-sm" href="${flow}">Start Assessment${icon('arrow')}</a>` : `<a class="btn btn-ghost btn-sm" href="../${c.slug}/">Learn More${icon('arrow')}</a><p class="start-soon">Online assessment coming soon</p>`}
        </div>
      </li>`;
  }).join('\n      ');
  return `<p class="lead">Search for a treatment, or choose a health goal to start your secure online assessment.</p>
    <div class="start-search">
      <label class="sr-only" for="tx-search">Search treatments</label>
      <input id="tx-search" type="search" placeholder="Search treatments, for example ${site.searchExample || 'NAD+, testosterone or semaglutide'}" autocomplete="off">
      <ul id="tx-results" class="start-results" hidden></ul>
    </div>
    <ul class="start-grid">
      ${cards}
    </ul>
    <p>You will answer questions about your medical history, current medications, and health goals. A licensed healthcare provider will review your information and determine whether treatment is appropriate.</p>
    <p class="chooser-more">Want to learn more first? <a href="../#treatments">Browse all treatments</a>.</p>
    <script>
    (() => {
      const data = ${JSON.stringify(data).replace(/</g, '\\u003c')};
      const box = document.getElementById('tx-search');
      const out = document.getElementById('tx-results');
      const esc = (t) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
      box.addEventListener('input', () => {
        const words = box.value.toLowerCase().split(/\\s+/).filter(Boolean);
        if (!words.length) { out.hidden = true; out.innerHTML = ''; return; }
        const hits = data.filter((d) => words.every((w) => (d.k + ' ' + d.t.toLowerCase() + ' ' + d.c.toLowerCase()).includes(w))).slice(0, 8);
        out.innerHTML = hits.length
          ? hits.map((d) => '<li><div><strong>' + esc(d.t) + '</strong><span>' + esc(d.c) + '</span></div><div class="start-links">'
              + (d.a ? '<a class="btn btn-gold btn-sm" href="' + d.a + '">Start Assessment</a>' : '')
              + '<a href="' + d.p + '">Learn more</a></div></li>').join('')
          : '<li class="none">No treatments match. <a href="../#treatments">Browse all treatments</a>.</li>';
        out.hidden = false;
      });
    })();
    </script>`;
}
simplePage('get-started', 'Online Assessment', 'Get Started', site.startByCategory ? startByCategory() :
  // Each treatment opens this site's intake form for it when there is one, otherwise its product page.
  `<p class="lead">Choose a treatment below to start your secure online health assessment.</p>
    <p>You will answer questions about your medical history, current medications, and health goals. A licensed healthcare provider will review your information and determine whether treatment is appropriate.</p>
    <div class="chooser">${products.map((p) => `<a class="chooser-item" href="${(site.intakeUrls ? '' : p.chooserUrl) || intake(p) || `../${p.slug}/`}"><span>${p.chooserLabel || title(p)}</span>${icon('arrow')}</a>`).join('')}</div>
    <p class="chooser-more">Want to learn more first? ${products.length <= 3 ? `Read about ${products.map((p) => `<a href="../${p.slug}/">${p.fullName.toLowerCase()}</a>`).join(' and ')}.` : `<a href="../#treatments">Browse all treatments</a>.`}</p>`,
  'Start your {brand} online health assessment.');
// A site can supply its own About intro and network list (site.json "about": { paras: [], network: [[title, html]] }).
const ABOUT_DEFAULT = `<p class="lead">{brand} is an online healthcare platform that connects patients with licensed medical providers for personalized medical evaluations, treatment options, and ongoing care.</p>
    <p>When medically appropriate, prescription medications may be dispensed and shipped directly to patients by licensed U.S. pharmacies.</p>
    <h2>Our Network</h2>
    <ul class="about-list">
      <li><strong>Provider network.</strong> {brand} works with <a href="https://locumtele.org/" rel="noopener" target="_blank">LocumTele</a>, a healthcare provider network that connects patients with licensed medical professionals for telehealth evaluations and treatment planning. Prescribing decisions are made independently by licensed healthcare providers based on each patient's medical needs.</li>
      <li><strong>Pharmacy partners.</strong> Prescriptions are fulfilled by licensed U.S. pharmacy partners, including <a href="https://rushpharmacy.com/" rel="noopener" target="_blank">Rush Pharmacy</a> and <a href="https://epiqscripts.com/" rel="noopener" target="_blank">Epiq Scripts</a>. The dispensing pharmacy may vary based on your location, medication availability, and applicable state requirements.</li>
      <li><strong>Where we serve.</strong> {brand} serves patients in all 50 U.S. states through its network of licensed healthcare providers and pharmacy partners. Specific treatments and medications may not be available in every state.</li>
    </ul>
    `;
function aboutCustom() {
  return `${site.about.paras.map((t, k) => (k ? `<p>${t}</p>` : `<p class="lead">${t}</p>`)).join('\n    ')}
    <h2>Our Network</h2>
    <ul class="about-list">
      ${site.about.network.map(([h, t]) => `<li><strong>${h}</strong> ${t}</li>`).join('\n      ')}
    </ul>
    `;
}
simplePage('about', 'About {brand}', 'About',
  `${site.about ? aboutCustom() : ABOUT_DEFAULT}<h2>Contact</h2>
    <p>${site.legalName}<br>${site.contact.address}<br><a href="tel:${site.contact.phone.replace(/[^0-9]/g, '')}">${site.contact.phone}</a><br><a href="mailto:${site.contact.email}">${site.contact.email}</a></p>${healthProtectSeal('medallion-dated')}`,
  'About {brand}: online medical evaluations with licensed providers and licensed U.S. pharmacy partners.');
// Legal pages from _src/legal/<slug>.md
//   "## " heading, "- " bullet, "!! " draft banner, "@@ a | b" address block,
//   [BRACKETED NOTES] shown as highlighted draft notes while site.draft is true, removed otherwise.
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Legal markdown: **bold** and [text](url) links (mailto:, tel:, https: or a site path), then [draft notes].
function inline(t) {
  t = esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:mailto:|tel:|https:\/\/|\.\.\/)[^)\s]+)\)/g, '<a href="$2">$1</a>');
  return t.replace(/\s*\[([^\]]+)\]/g, (_, n) => (site.draft ? ` <mark class="draft-note">Draft note: ${n}</mark>` : ''));
}
function legalHtml(md) {
  const out = [];
  let list = null;
  const flush = () => { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } };
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('- ')) { (list ||= []).push(`<li>${inline(line.slice(2))}</li>`); continue; }
    flush();
    if (line.startsWith('## ')) out.push(`<h2>${esc(line.slice(3))}</h2>`);
    else if (line.startsWith('### ')) out.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (line.startsWith('!! ')) { if (site.draft) out.push(`<div class="draft-banner"><strong>Draft</strong><p>${esc(line.slice(3))}</p></div>`); }
    else if (line.startsWith('@@ ')) out.push(`<p class="address">${line.slice(3).split(' | ').map(esc).join('<br>')}</p>`);
    else if (line.startsWith('Last Updated')) out.push(`<p class="updated">${esc(line)}</p>`);
    else { const html = inline(line).trim(); if (html) out.push(`<p>${html}</p>`); }
  }
  flush();
  return out.join('\n    ');
}
// HTML policies (copied verbatim from Bask) list their sections near the top as plain paragraphs and
// repeat each title later in capitals. Link each list entry to its section, give the section an id,
// and drop the blank paragraphs inside the list. The policy text itself is not changed.
function linkLegalToc(html) {
  const plain = (t) => t.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const paras = [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)];
  const slug = (t) => t.toLowerCase().replace(/&amp;/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const headings = new Map();
  paras.forEach((m) => {
    const t = plain(m[1]);
    if (t.length > 3 && /[A-Z]/.test(t) && t === t.toUpperCase() && !headings.has(t)) headings.set(t, m);
  });
  const toc = paras.filter((m) => {
    const t = plain(m[1]);
    const h = headings.get(t.toUpperCase());
    return t !== t.toUpperCase() && h && h.index > m.index;
  });
  if (toc.length < 2) return html;
  let out = '';
  let last = 0;
  const first = toc[0].index;
  const end = toc[toc.length - 1].index + toc[toc.length - 1][0].length;
  const edits = [];
  toc.forEach((m) => {
    const t = plain(m[1]);
    edits.push([m.index, m[0].length, `<p class="toc-item"><a href="#${slug(t)}">${m[1].trim()}</a></p>`]);
    const h = headings.get(t.toUpperCase());
    edits.push([h.index, 3, `<p id="${slug(t)}">`]);
  });
  // blank paragraphs between the first and last list entry
  paras.forEach((m) => { if (m.index > first && m.index < end && !plain(m[1])) edits.push([m.index, m[0].length, '']); });
  edits.sort((a, b) => a[0] - b[0]).forEach(([i, n, rep]) => { out += html.slice(last, i) + rep; last = i + n; });
  return out + html.slice(last);
}

site.legal.forEach((l) => {
  const htmlFile = path.join(LEGAL_DIR, `${l.slug}.html`);
  const body = fs.existsSync(htmlFile)
    ? linkLegalToc(fs.readFileSync(htmlFile, 'utf8'))
    : legalHtml(fs.readFileSync(path.join(LEGAL_DIR, `${l.slug}.md`), 'utf8'));
  simplePage(l.slug, l.label, 'Legal', `<div class="legal">${body}</div>`, `${site.legalName} ${l.label}.`);
});

// Full FAQ page from _src/faq.json
simplePage('faq', 'Frequently Asked Questions', 'FAQ',
  `<p class="lead">Find answers to common questions about {brand}, our medical services, prescriptions, shipping, and patient support.</p>
    <nav class="faq-jump" aria-label="FAQ topics">${faqData.map((c, i) => `<a href="#topic-${i + 1}">${c.title}</a>`).join('')}</nav>
    ${faqData.map((c, i) => `<section class="faq-topic" id="topic-${i + 1}"><h2>${c.title}</h2>
    <div class="faq-list">${c.items.map((f) => `<details class="faq"><summary>${f.q}${icon('chevron')}</summary><div class="faq-a">${f.a.map((x) => (x.startsWith('<ol') ? x : `<p>${x}</p>`)).join('').replaceAll('{r}', '../')}</div></details>`).join('')}</div></section>`).join('\n    ')}`,
  'Answers to common questions about {brand}, prescriptions, shipping, billing, and our provider and pharmacy network.');

// 404 uses absolute paths because it can be served from any depth.
write('404.html', page({
  title: 'Page Not Found | {brand}',
  desc: 'Page not found.',
  depth: 0,
  canonical: '404.html',
  body: `<section class="simple"><div class="wrap narrow center"><p class="eyebrow">404</p><h1>Page Not Found</h1><p class="lead">The page you are looking for does not exist or has moved.</p><a class="btn btn-gold" href="/">Back to Home${icon('arrow')}</a></div></section>`
}));

// site.json "siteSearch": true writes assets/js/search.js: a small index of treatments, categories,
// FAQ questions and pages, plus the header search box that uses it. Links are relative to the site root.
if (site.siteSearch) {
  const strip = (t) => String(t).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const idx = [
    ...products.map((p) => ({ t: title(p), c: catOf(p).name, u: `${p.slug}/`, a: intake(p),
      k: [p.name, p.fullName, p.cardBlurb, ...(p.aka || []), ...(p.searchTerms || []), ...(p.formulas || []).map((f) => f.name)].join(' ') })),
    ...categories.map((c) => ({ t: c.name, c: 'Category', u: `${c.slug}/`, k: c.blurb || '' })),
    ...faqData.flatMap((c, i) => c.items.map((f) => ({ t: f.q, c: 'FAQ', u: `faq/#topic-${i + 1}`, k: strip(f.a.join(' ')).slice(0, 300) }))),
    { t: 'About {brand}', c: 'Page', u: 'about/', k: 'about provider pharmacy contact' },
    { t: 'Get Started', c: 'Page', u: 'get-started/', k: 'online assessment start' },
    { t: 'Frequently Asked Questions', c: 'Page', u: 'faq/', k: 'faq help questions' },
    ...site.legal.map((l) => ({ t: l.label, c: 'Policy', u: `${l.slug}/`, k: 'legal policy' }))
  ].map((d) => ({ ...d, t: d.t.split('{brand}').join(site.siteName), k: (d.k || '').split('{brand}').join(site.siteName).toLowerCase() }));
  const js = `// Generated by build.mjs: header site search.
(() => {
  const IDX = ${JSON.stringify(idx)};
  const base = new URL('../../', document.currentScript.src);
  const btn = document.querySelector('.search-btn');
  const panel = document.getElementById('site-search');
  if (!btn || !panel) return;
  const input = panel.querySelector('input');
  const out = panel.querySelector('ul');
  const esc = (t) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const open = (on) => {
    panel.hidden = !on; btn.setAttribute('aria-expanded', on);
    if (on) input.focus(); else { input.value = ''; out.innerHTML = ''; }
  };
  btn.addEventListener('click', () => open(panel.hidden));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) open(false);
    if (e.key === '/' && panel.hidden && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); open(true); }
  });
  input.addEventListener('input', () => {
    const words = input.value.toLowerCase().split(/\\s+/).filter(Boolean);
    if (!words.length) { out.innerHTML = ''; return; }
    const hits = IDX.filter((d) => { const h = (d.t + ' ' + d.c).toLowerCase() + ' ' + d.k; return words.every((w) => h.includes(w)); })
      .map((d) => ({ d, s: words.every((w) => d.t.toLowerCase().includes(w)) ? 0 : 1 }))
      .sort((x, y) => x.s - y.s).slice(0, 10).map((x) => x.d);
    out.innerHTML = hits.length
      ? hits.map((d) => '<li><a href="' + new URL(d.u, base) + '"><strong>' + esc(d.t) + '</strong><span>' + esc(d.c) + '</span></a>'
          + (d.a ? '<a class="btn btn-gold btn-sm" href="' + d.a + '">Start Assessment</a>' : '') + '</li>').join('')
      : '<li class="none">No results. Try a medication name, for example NAD+ or semaglutide.</li>';
  });
})();
`;
  fs.mkdirSync(path.join(OUT, 'assets/js'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'assets/js/search.js'), js);
  console.log('wrote assets/js/search.js');
}

// sitemap
const urls = ['', ...categories.filter((c) => !isSingle(c)).map((c) => c.slug + '/'), ...products.map((p) => p.slug + '/'), 'get-started/', 'about/', 'faq/', ...site.legal.map((l) => l.slug + '/')];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site.baseUrl}/${u}</loc></url>`).join('\n')}
</urlset>
`);
write('robots.txt', site.noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);
