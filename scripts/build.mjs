#!/usr/bin/env node
/* בונה את index.html ואת study/index.html מתוך data/*.json.
   מקור אמת אחד לתוכן; ה־HTML נוצר ונשמר בריפו כדי ש־GitHub Pages
   יגיש קבצים סטטיים בלי שום fetch בזמן ריצה.                       */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));

const texts = read('data/texts.json');
const study = read('data/study.json');
const legal = read('data/legal.json');
const pages = read('data/pages.json');
/* עמודי התוכן, בסדר שבו הם מופיעים בניווט. המפתח הוא גם ה-here של העמוד. */
const ARTICLES = ['faq', 'elNa', 'benIshChai', 'leshonChachamim', 'bneiYissaschar'];
const commentary = (() => { try { return read('data/commentary.json'); } catch { return { refs: {} }; } })();

/* חתימת תוכן על הנכסים. בלעדיה דפדפן שכבר ביקר באתר מקבל CSS ישן
   מול HTML חדש — וזה נראה כאילו האתר נשבר.                        */
const stamp = (rel) => {
  try {
    const h = createHash('sha1').update(readFileSync(resolve(ROOT, rel))).digest('hex').slice(0, 8);
    return `${rel}?v=${h}`;
  } catch { return rel; }
};
const CSS = stamp('assets/style.css');
const OG = new URL(stamp('assets/og.png'), texts.meta.siteUrl).href;
const JS = stamp('assets/app.js');
const PDF = stamp('assets/kal-vachomer.pdf');
/* נוצר פעם אחת ומצביע על siteUrl. אם הכתובת משתנה - ליצור מחדש (README). */
const QR = readFileSync(resolve(ROOT, 'assets/qr.svg'), 'utf8').trim();
const SISTER_JS = stamp('assets/sister.js');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const html = (s) => String(s);               /* שדות שמותר בהם תגיות — נכתבים בידינו */
const join = (a, f) => (a || []).map(f).join('\n');

/* ── icons ─────────────────────────────────────────────────────── */
const ico = {
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><path d="M6 18H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>'
};

/* ── שכבת עיון מספריא ──────────────────────────────────────────
   נטענת רק אם data/commentary.json מלא. כל מפרש נפתח בנפרד,
   והראשון (ביאור שטיינזלץ) פתוח — הוא ההסבר הפשוט.
   בלי קישורים החוצה: מי שנכנס ללמוד לא צריך ללכת לאיבוד.        */
const CHEV = '<span class="chev" aria-hidden="true"></span>';

const voices = (id) => {
  const g = commentary.passages && commentary.passages[id];
  return g ? Object.values(g).filter((v) => v.items && v.items.length) : [];
};

/* כותרת המשנה אומרת מי; השורה שמתחתיה אומרת מאיפה. */
const voiceBlock = (g, i) => `            <details class="voice"${i === 0 ? ' open' : ''}>
              <summary>${CHEV}<span>${esc(g.he)}</span>${g.items.length > 1 ? `<span class="voice__n">${g.items.length}</span>` : ''}</summary>
              <div class="voice__body">
${join(g.items, (it, n) => {
  /* ציון חוזר על עצמו הוא רעש: מוצג רק כשהוא משתנה */
  const show = it.loc && it.loc !== g.items[n - 1]?.loc;
  return `                <div class="cite">${show ? `<p class="cite__loc">${esc(it.loc)}</p>` : ''}<p class="voice__t">${esc(it.text)}</p></div>`;
})}
              </div>
            </details>`;

const expandFor = (id) => {
  const list = voices(id);
  if (!list.length) return '';
  return `        <details class="expand no-print" id="x-${esc(id)}">
          <summary>
            <span class="expand__label">${CHEV}<span class="expand__word">להרחיב</span></span>
            <span class="expand__names">${list.map((g) => esc(g.he)).join(' · ')}</span>
          </summary>
          <div class="expand__body">
${list.map(voiceBlock).join('\n')}
          </div>
        </details>`;
};

/* ── shell ─────────────────────────────────────────────────────── */
function page({ title, desc, base = '', path = '', bodyClass = '', body, jsonld, share }) {
  /* מה שרואים בגוגל ומה שרואים בוואטסאפ יכולים להיות שונים */
  const og = share || { title, desc };
  const canonical = new URL(path, texts.meta.siteUrl).href;
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FAF9F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0E1013" media="(prefers-color-scheme: dark)">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(og.title)}">
<meta property="og:description" content="${esc(og.desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="he_IL">
<meta property="og:image" content="${OG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(texts.meta.share.imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${base}${CSS}">
<link rel="preload" as="font" type="font/woff2" href="${base}assets/fonts/assistant-hebrew-400-normal.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="${base}assets/fonts/assistant-hebrew-600-normal.woff2" crossorigin>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%233B6675'/%3E%3Cpath d='M11 22V10m0 6h10m0-6v12' stroke='%23FAF9F6' stroke-width='2' stroke-linecap='round' fill='none'/%3E%3C/svg%3E">
<script>
/* מונע הבזק לבן במצב לילה ומחיל את מדרגת הגופן לפני הציור הראשון */
(function(){try{var r=document.documentElement,d=localStorage;
var s=d.getItem('kv:size');r.setAttribute('data-size',/^[123]$/.test(s)?s:'2');
var t=d.getItem('kv:theme');if(t==='night'||t==='day')r.setAttribute('data-theme',t);}catch(e){}})();
</script>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003C')}</script>\n` : ''}</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<a class="skip" href="#main">דילוג לתוכן</a>
${body}
<script src="${base}${JS}" defer></script>
</body>
</html>
`;
}

/* ── עוד אתרים שלי ──────────────────────────────────────────────
   אותו פס כמו בשאר האתרים של נדב (המקור ב-dronexam.co.il, ריפו RATA).
   קישורים בלבד: שום דבר לא נטען מהאתרים האלה. הרשימה כתובה פעמיים:
   העותק השני רק כדי ש-assets/sister.js יגלול בלולאה רציפה; הוא מוסתר
   מקורא המסך ומהמקלדת, וב-CSS נעלם לגמרי במצב "בלי תנועה".
   [אימוג'י, כתובת, טקסט הקישור, המשך שאינו קישור]               */
const SISTER_INVITE = 'https://chat.whatsapp.com/JPkp1hyk4J938apVTFu6J1';
const SISTER_SITES = [
  ['🔭', SISTER_INVITE, 'קבוצת ווטסאפ · עדכוני אסטרונומיה יומיים (קבוצה שקטה)', ''],
  ['🩻', 'https://roentgen.co.il/', 'רנטגן · לראות מבפנים', ''],
  ['☀️', 'https://sunspots.co.il/', 'השמש היום · כתמי שמש בזמן אמת', ''],
  ['📜', 'https://geniza.co.il/', 'הגניזה הקהירית', ''],
  ['🛠️', 'https://making-il.co.il/', 'מייקינג', ' · יצירה טכנולוגית'],
  ['💶', 'https://banknote.co.il/', 'Banknote · שטרות ומטבעות', ''],
  ['🛩️', 'https://dronexam.co.il/', 'לעוף לשמיים · מבחן רת"א לרחפנים', ''],
  ['🌱', 'https://holisticcenter.co.il/', 'מעט צרי · רפואה משלימה', ''],
  ['🛸', 'https://pursue.co.il/', 'PURSUE · ארכיון עב"מים', ''],
  ['🌍', 'https://quake.co.il/', 'רעידת אדמה · רעידות היסטוריות', ''],
  ['📅', 'https://heb-cal.co.il/', 'לוח עברי', ''],
  ['🧠', 'https://cranialnerves.co.il/', 'עצבי הגולגולת · 12 זוגות העצבים', '']
];
function sister(base = '') {
  const items = (clone) => SISTER_SITES.map(([e, url, text, tail]) => {
    const tab = clone ? ' tabindex="-1"' : '';
    const icon = `<span aria-hidden="true">${e}</span>`;
    if (tail) return `          <span class="sister-item">${icon} <a href="${esc(url)}" rel="noopener"${tab}>${esc(text)}</a>${esc(tail)}</span>`;
    const cls = url === SISTER_INVITE ? ' class="sister-invite"' : '';
    return `          <a href="${esc(url)}" rel="noopener"${cls}${tab}>${icon} ${esc(text)}</a>`;
  }).join('\n');
  return `      <nav class="sister no-print" aria-label="האתרים הנוספים שלי">
        <span class="sister-lbl">עוד אתרים שלי</span>
        <div class="sister-view">
          <div class="sister-track">
        <div class="sister-set">
${items(false)}
        </div>
        <div class="sister-set sister-clone" aria-hidden="true">
${items(true)}
        </div>
          </div>
        </div>
      </nav>
      <script src="${base}${SISTER_JS}" defer></script>`;
}

/* ── תחתית ───────────────────────────────────────────────────────
   הקישורים לנגישות ולפרטיות יושבים בכל עמוד: הצהרת נגישות שאי
   אפשר להגיע אליה מכל מקום אינה שווה הרבה.                      */
function foot({ base = '', here }) {
  const link = (href, label) => `<a href="${href}">${esc(label)}</a>`;
  const nav = [
    here === 'pray' ? null : link(`${base}`, 'הלימוד והתפילה'),
    here === 'study' ? null : link(`${base}study/`, 'העמקה'),
    ...ARTICLES.map((k) => (here === k ? null : link(`${base}${pages[k].slug}`, pages[k].nav))),
    here === 'accessibility' ? null : link(`${base}${legal.accessibility.slug}`, legal.accessibility.navLabel),
    here === 'privacy' ? null : link(`${base}${legal.privacy.slug}`, legal.privacy.navLabel)
  ].filter(Boolean).join('\n        ');

  return `  <footer class="foot">
    <div class="wrap">
      <nav class="foot__nav no-print" aria-label="קישורי האתר">
        ${nav}
      </nav>
${join(texts.footer.lines, (l) => `      <p>${html(l)}</p>`)}
${sister(base)}
    </div>
  </footer>`;
}

function topbar({ base = '', here }) {
  const other = here === 'pray'
    ? `<a class="btn btn--ghost" href="${base}study/">העמקה</a>`
    : `<a class="btn btn--ghost" href="${base}">להתפלל</a>`;
  const crumb = { study: 'העמקה', accessibility: legal.accessibility.title, privacy: legal.privacy.title }[here]
    || (pages[here] && pages[here].nav);
  return `<header class="topbar no-print">
  <div class="wrap topbar__in">
    <a class="brand" href="${base || './'}">סגולת הקל וחומר${crumb ? `<span> · ${esc(crumb)}</span>` : ''}</a>
    <div class="topbar__sp"></div>
    <!-- שלוש קבוצות. בדסקטופ הן שקופות (display:contents) והפקדים
         יושבים בשורה אחת כמו קודם; בטלפון הן שלושת האזורים של הפס. -->
    <div class="tools">
      <div class="tools__grp tools__start">
        ${here === 'pray' ? `<button class="btn" type="button" data-print title="הדפסה">${ico.print}<span class="sr">הדפסה</span></button>` : ''}
        <div class="sizes" role="group" aria-label="גודל טקסט">
          <button class="btn" type="button" data-size-btn="1" title="קטן"><span aria-hidden="true" style="font-size:.78rem">א</span><span class="sr">גופן קטן</span></button>
          <button class="btn" type="button" data-size-btn="2" title="בינוני"><span aria-hidden="true" style="font-size:.95rem">א</span><span class="sr">גופן בינוני</span></button>
          <button class="btn" type="button" data-size-btn="3" title="גדול"><span aria-hidden="true" style="font-size:1.15rem">א</span><span class="sr">גופן גדול</span></button>
        </div>
      </div>
      <div class="tools__grp tools__mid">
        <button class="btn" type="button" data-theme-btn aria-pressed="false" title="מצב לילה">${ico.moon}<span class="sr" data-theme-label>מצב לילה</span></button>
      </div>
      <div class="tools__grp tools__end">${other}</div>
    </div>
  </div>
</header>`;
}

/* ══ עמוד "להתפלל" ═════════════════════════════════════════════ */
function renderPray() {
  const t = texts;
  /* קישור רגיל: עד שלוחצים אין שום פנייה לוואטסאפ, ושם החולה אינו נכנס אליו.
     הכתובת קודמת לשורת השם, כדי שהסמן יעמוד בסוף ההודעה. */
  const [ask, what, name] = t.ask.message.split('\n');
  const waLink = `https://wa.me/?text=${encodeURIComponent([ask, what, t.meta.siteUrl, '', name].join('\n'))}`;

  const passages = join(t.passages, (p) => `
      <article class="passage" id="p-${esc(p.id)}">
        <header class="passage__head">
          <span class="num" aria-hidden="true">${p.n}</span>
          <h3 class="passage__label">${esc(p.label)}</h3>
          <p class="passage__lead">${esc(p.lead)}</p>
          <p class="passage__ref">${esc(p.ref)}</p>
        </header>
        <div class="text">
${join(p.lines, (l) => `          <p>${html(l)}</p>`)}
        </div>
${expandFor(p.id)}
      </article>`);

  const reqVariant = (key) => `
        <div class="text" data-request="${key}"${key === 'female' ? ' hidden' : ''}>
${join(t.request[key], (l) => `          <p>${html(l)}</p>`)}
${key === 'female' ? `          <p class="note" style="margin-top:.4rem">${esc(t.request.femaleNote)}</p>` : ''}
        </div>`;

  const body = `
${topbar({ here: 'pray' })}
<main id="main">
  <div class="wrap">

    <section class="hero">
      <div class="print-qr" aria-hidden="true">${QR}<span>${esc(t.ask.scan)}</span></div>
      <p class="hero__kicker">${esc(t.meta.source)}</p>
      <h1>${esc(t.meta.title)}</h1>
      <p class="hero__sub">${esc(t.meta.subtitle)}</p>
      <div class="hero__rule"></div>
      <div class="lede">
${join(t.intro.lines, (l) => `        <p>${html(l)}</p>`)}
        <p>${esc(t.ask.hint)} <a href="#ask">${esc(t.ask.hintLink)}</a>.</p>
      </div>
    </section>

    <section class="section no-print" aria-labelledby="name-h">
      <div class="card namebox">
        <h2 id="name-h">${esc(t.namePrompt.title)}</h2>
        <div class="fields">
          <div class="field">
            <label for="patient-name">${esc(t.namePrompt.fieldName)}</label>
            <input id="patient-name" type="text" autocomplete="off" spellcheck="false"
                   enterkeyhint="done" placeholder="${esc(t.namePrompt.placeholderName)}">
          </div>
          <div class="field">
            <label for="mother-name">${esc(t.namePrompt.fieldMother)}</label>
            <input id="mother-name" type="text" autocomplete="off" spellcheck="false"
                   enterkeyhint="done" placeholder="${esc(t.namePrompt.placeholderMother)}">
          </div>
        </div>
        <div class="namebox__row">
          <div class="field">
            <span class="sr" id="gender-h">${esc(t.namePrompt.genderLabel)}</span>
            <div class="seg" role="group" aria-labelledby="gender-h">
              <button type="button" data-gender="male" aria-pressed="true">${esc(t.namePrompt.genderMale)}</button>
              <button type="button" data-gender="female" aria-pressed="false">${esc(t.namePrompt.genderFemale)}</button>
            </div>
          </div>
        </div>
        <p class="note namebox__hint">${esc(t.namePrompt.hint)}</p>
      </div>
    </section>

    <section class="section" aria-labelledby="texts-h">
      <div class="eyebrow"><h2 id="texts-h">${esc(t.passagesTitle)}</h2></div>
      <div class="passages">${passages}
      </div>
    </section>

    <section class="section" id="request" aria-labelledby="req-h">
      <div class="eyebrow"><h2 id="req-h">${esc(t.request.title)}</h2></div>
      <p class="request-lead">${html(t.requestLead)}</p>
      <div class="passage request">
${reqVariant('male')}
${reqVariant('female')}
      </div>
    </section>

    <section class="section ask no-print" id="ask" aria-labelledby="ask-h">
      <div class="eyebrow"><h2 id="ask-h">${esc(t.ask.title)}</h2></div>
      <p>${esc(t.ask.text)}</p>
      <p><a class="ask__btn ask__btn--main" href="${waLink}" target="_blank" rel="noopener">${esc(t.ask.button)}</a></p>
      <p>${esc(t.ask.printNote)}</p>
      <p><a class="ask__btn" href="${PDF}">${esc(t.ask.print)}</a></p>
    </section>

${related({ here: 'pray' })}
  </div>

${foot({ here: 'pray' })}
</main>`;

  const site = new URL('', texts.meta.siteUrl).href;
  return page({
    title: texts.meta.search.title,
    desc: texts.meta.search.desc,
    share: texts.meta.share,
    bodyClass: 'pray',
    body,
    jsonld: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${site}#website`,
          url: site,
          name: t.meta.titlePlain,
          description: t.meta.share.desc,
          inLanguage: 'he'
        },
        {
          '@type': 'WebPage',
          '@id': site,
          url: site,
          name: t.meta.share.title,
          description: t.meta.share.desc,
          inLanguage: 'he',
          isPartOf: { '@id': `${site}#website` },
          primaryImageOfPage: { '@type': 'ImageObject', url: OG },
          about: { '@type': 'CreativeWork', name: 'לשון חכמים, חלק ב, סימן טז', author: { '@type': 'Person', name: 'הבן איש חי' } }
        }
      ]
    }
  });
}

/* ══ עמוד "להבין" ═══════════════════════════════════════════════
   ארבעה חלקים, כל אחד נפתח ונסגר בפני עצמו.                     */
function renderStudy() {
  const s = study;

  const part = ({ n, title, lead, body, open }) => `
    <details class="part"${open ? ' open' : ''} id="part-${esc(n)}">
      <summary>
        <span class="part__n" aria-hidden="true">${esc(n)}</span>
        <span class="part__head">
          <span class="part__title">${CHEV}${esc(title)}</span>
${lead ? `          <span class="part__lead">${esc(lead)}</span>
` : ''}        </span>
      </summary>
      <div class="part__body">
${body}
      </div>
    </details>`;

  /* ציטוט: מקור מעל, טקסט מתחת — כמו בשכבת העיון שבעמוד הראשי */
  const quote = (lines, source) => `        <blockquote class="say">
          ${source ? `<p class="say__src">${esc(source)}</p>` : ''}
${join(lines, (l) => `          <p>${html(l)}</p>`)}
        </blockquote>`;

  const prose = (lines) => join(lines, (l) => `        <p class="prose">${html(l)}</p>`);

  const more = (title, lines) => `        <details class="more">
          <summary>${CHEV}<span>${esc(title)}</span></summary>
          <div class="more__body">
${join(lines, (l) => `            <p class="prose prose--quote">${html(l)}</p>`)}
          </div>
        </details>`;

  /* ── א ── */
  const inst = s.instructions;
  const partA = part({ n: inst.n, title: inst.title, lead: inst.lead, body:
    join(inst.items, (it) => `        <section class="instr">
          <p class="kicker">${esc(it.kicker)}</p>
${it.quote ? quote([it.quote], it.source) : ''}
${it.raw ? `        <p class="micro">${esc(it.raw)}</p>` : ''}
${prose(it.body)}
${it.status ? `        <p class="flag">${esc(it.status)}</p>` : ''}
        </section>`) });

  /* ── ב ── */
  const idea = s.idea;
  const partB = part({ n: idea.n, title: idea.title, lead: idea.lead, body: [
    prose(idea.explain),
    quote(idea.core, idea.source),
    `        <p class="micro">${html(idea.maggid)}</p>`,
    more(idea.fullTitle, idea.full),
    `        <p class="kicker" style="margin-top:1.6rem">${esc(idea.pairsTitle)}</p>`,
    `        <div class="pairs">
${join(idea.pairs, (pr) => `          <div class="pair">
            <p class="pair__top"><span class="pair__d">${html(pr.derash)}</span><span class="pair__arrow" aria-hidden="true">←</span><span class="pair__r">${html(pr.rachamim)}</span></p>
            <p class="pair__why">${html(pr.why)}</p>
          </div>`)}
        </div>`,
    `        <details class="more">
          <summary>${CHEV}<span>${esc(idea.listTitle)}</span></summary>
          <div class="more__body">
            <p class="micro" style="margin-bottom:.8rem">${esc(idea.listNote)}</p>
            <ol class="midlist">
${join(idea.list, (x, i) => `              <li${i < 3 ? ' class="is-paired"' : ''}>${html(x)}</li>`)}
            </ol>
          </div>
        </details>`
  ].filter(Boolean).join('\n') });

  /* ── ג ── */
  const demo = s.demo;
  const partC = part({ n: demo.n, title: demo.title, lead: demo.lead, body: [
    prose(demo.intro),
    quote(demo.gemara, demo.gemaraSource),
    prose(demo.explain),
    quote(demo.core, demo.source)
  ].join('\n') });

  /* ── ד ── פירוק הלימודים ירד בינתיים (breakdown.hidden). */
  const om = s.omission;
  const partD = part({ n: om.n, title: om.title, lead: om.lead, body: [
    prose(om.explain.slice(0, 2)),
    quote(om.quote, om.source),
    prose(om.explain.slice(2))
  ].join('\n') });

  const body = `
${topbar({ base: '../', here: 'study' })}
<main id="main" class="study">
  <div class="wrap">

    <section class="hero">
      <p class="hero__kicker">${esc(texts.meta.source)}</p>
      <h1>${esc(s.meta.title)}</h1>
      <p class="hero__sub">${esc(s.meta.subtitle)}</p>
      <div class="hero__rule"></div>
    </section>

    <section class="parts">
${partA}
${partB}
${partC}
${partD}
    </section>

${related({ base: '../', here: 'study' })}
  </div>

${foot({ base: '../', here: 'study' })}
</main>`;

  const site = new URL('', texts.meta.siteUrl).href;
  const url = new URL('study/', texts.meta.siteUrl).href;
  const desc = 'מי לומד ומתי, למה דווקא קל וחומר לפי הבני יששכר בשם המגיד ממעזריטש, מה המקור של הבן איש חי, ולמה הקל וחומר של מרים לא נכלל.';
  return page({
    title: `${s.meta.searchTitle} - ${texts.meta.titlePlain}`,
    desc,
    base: '../',
    path: 'study/',
    bodyClass: 'study',
    body,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      url,
      name: `${s.meta.searchTitle} - ${texts.meta.titlePlain}`,
      description: desc,
      inLanguage: 'he',
      isPartOf: { '@id': `${site}#website` }
    }
  });
}

/* ══ נגישות ופרטיות ═════════════════════════════════════════════
   שני עמודי טקסט רצוף מאותו תבנית. עמודה אחת, בלי פס צד: אין כאן
   לאן לקפוץ, וזה מה שקוראים מלמעלה למטה.                        */
function renderLegal(key) {
  const d = legal[key];
  const mail = legal.contact.email;

  const contactBlock = `        <p class="prose"><strong>${esc(legal.contact.label)}:</strong> <a href="mailto:${esc(mail)}">${esc(mail)}</a></p>`;

  const section = (s) => [
    `        <h2>${esc(s.h)}</h2>`,
    join(s.p, (l) => `        <p class="prose">${html(l)}</p>`),
    s.list ? `        <ul>\n${join(s.list, (l) => `          <li>${html(l)}</li>`)}\n        </ul>` : '',
    join(s.after, (l) => `        <p class="prose" style="margin-top:.9rem">${html(l)}</p>`),
    s.contact ? contactBlock : ''
  ].filter(Boolean).join('\n');

  const body = `
${topbar({ base: '../', here: key })}
<main id="main">
  <div class="wrap">

    <section class="hero">
      <p class="hero__kicker">${esc(texts.meta.titlePlain)}</p>
      <h1>${esc(d.title)}</h1>
      <p class="hero__sub">${esc(d.subtitle)}</p>
      <div class="hero__rule"></div>
    </section>

    <section class="section">
${join(d.sections, section)}
      <p class="note legal__updated">העמוד עודכן ב-${esc(d.updated)}.</p>
    </section>

  </div>

${foot({ base: '../', here: key })}
</main>`;

  const site = new URL('', texts.meta.siteUrl).href;
  const url = new URL(d.slug, texts.meta.siteUrl).href;
  const title = `${d.title} - ${texts.meta.titlePlain}`;
  return page({
    title,
    desc: d.desc,
    base: '../',
    path: d.slug,
    bodyClass: 'legal',
    body,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      url,
      name: title,
      description: d.desc,
      inLanguage: 'he',
      isPartOf: { '@id': `${site}#website` }
    }
  });
}

/* ══ עמודי תוכן: שאלות ותשובות, הבן איש חי, לשון חכמים, הבני יששכר ══
   כולם מ-data/pages.json. ציטוט מקור מסומן כמו בעמוד ההעמקה, וכל עמוד
   נחתם ברשימת מקורות עם קישור לספריא - שם אפשר לבדוק כל מילה.     */

/* "להמשך קריאה": קישורים פנימיים. href יחסי לשורש האתר. */
const bridges = (links, base) => (links && links.length) ? `        <p class="bridges no-print">
${join(links, ([href, label]) => `          <a class="bridge" href="${base}${esc(href)}">${esc(label)}${ico.arrow}</a>`)}
        </p>` : '';

const sourceList = (list) => (list && list.length) ? `        <ul class="srcs">
${join(list, ([label, url]) => `          <li><a href="${esc(url)}" rel="noopener">${esc(label)}</a></li>`)}
        </ul>` : '';

/* המשך קריאה: משפט או שניים בסוף העמוד, שונים בכל עמוד (data/pages.json, more).
   הרשימה המלאה של העמודים נמצאת ממילא בתחתית. {נתיב|טקסט} הופך לקישור,
   והנתיב יחסי לשורש האתר; נתיב ריק הוא העמוד הראשי. */
function related({ base = '', here }) {
  const text = esc(pages.more[here]).replace(/\{([^|}]*)\|([^}]+)\}/g, (_, href, label) => `<a href="${base}${href}">${label}</a>`);
  return `    <p class="more-read no-print">${text}</p>`;
}

function articleShell({ key, d, inner, jsonld }) {
  const base = '../';
  const body = `
${topbar({ base, here: key })}
<main id="main" class="article">
  <div class="wrap">

    <section class="hero">
      <p class="hero__kicker">${esc(d.kicker)}</p>
      <h1>${esc(d.title)}</h1>
      <p class="hero__sub">${esc(d.subtitle)}</p>
      <div class="hero__rule"></div>
    </section>

${inner}

${related({ base, here: key })}
  </div>

${foot({ base, here: key })}
</main>`;
  const site = new URL('', texts.meta.siteUrl).href;
  const url = new URL(d.slug, texts.meta.siteUrl).href;
  const title = `${d.searchTitle || d.title} - ${texts.meta.titlePlain}`;
  return page({
    title, desc: d.desc, share: d.share, base, path: d.slug, bodyClass: 'article', body,
    jsonld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', '@id': url, url, name: title, description: d.desc, inLanguage: 'he',
          isPartOf: { '@id': `${site}#website` },
          breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: texts.meta.titlePlain, item: site },
            { '@type': 'ListItem', position: 2, name: d.title, item: url }] } },
        ...(jsonld ? [jsonld] : [])
      ]
    }
  });
}

const quoteBlock = (q) => q ? `        <blockquote class="say">
          <p class="say__src">${esc(q.source)}</p>
${join(q.lines, (l) => `          <p>${html(l)}</p>`)}
        </blockquote>` : '';

const prosePs = (lines) => join(lines, (l) => `        <p class="prose">${html(l)}</p>`);

function renderArticle(key) {
  const d = pages[key];
  const section = (s) => [
    s.h ? `        <h2>${esc(s.h)}</h2>` : '',
    s.facts ? `        <dl class="facts">
${join(s.facts, ([k, v]) => `          <div class="fact"><dt>${esc(k)}</dt><dd>${html(v)}</dd></div>`)}
        </dl>` : '',
    prosePs(s.p),
    s.list ? `        <ul class="bul">\n${join(s.list, (l) => `          <li>${html(l)}</li>`)}\n        </ul>` : '',
    quoteBlock(s.quote),
    prosePs(s.after),
    s.table ? `        <div class="tbl-wrap">
          <table class="tbl">
            <caption class="sr">${esc(s.table.caption)}</caption>
            <thead><tr>${s.table.head.map((h, i) => `<th scope="col"${i === 0 ? ' class="tbl__n"' : ''}>${h ? esc(h) : '<span class="sr">מספר</span>'}</th>`).join('')}</tr></thead>
            <tbody>
${join(s.table.rows, (r) => `              <tr><th scope="row" class="tbl__n">${esc(r[0])}</th>${r.slice(1).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)}
            </tbody>
          </table>
        </div>
        <p class="micro">${esc(s.table.note)}</p>` : '',
    bridges(s.links, '../')
  ].filter(Boolean).join('\n');

  const inner = `    <section class="section article__body">
${join(d.sections, section)}
        <h2>מקורות</h2>
${sourceList(d.sources)}
    </section>`;

  return articleShell({ key, d, inner });
}

/* שאלות ותשובות: כל שאלה נפתחת בנפרד, כמו חלקי עמוד ההעמקה. הטקסט
   כולו נמצא ב-HTML גם כשהשאלה סגורה, וזוחלים קוראים אותו. */
function renderFaq() {
  const d = pages.faq;
  const strip = (s) => String(s).replace(/<[^>]+>/g, '');
  const items = join(d.items, (it, i) => `
    <details class="part qa" id="${esc(it.id)}"${i === 0 ? ' open' : ''}>
      <summary>
        <span class="part__n" aria-hidden="true">${i + 1}</span>
        <span class="part__head"><h2 class="part__title">${CHEV}${esc(it.q)}</h2></span>
      </summary>
      <div class="part__body">
${prosePs(it.a)}
${bridges(it.links, '../')}
        <p class="qa__src"><span>מקורות:</span> ${(it.sources || []).map(([l, u]) => `<a href="${esc(u)}" rel="noopener">${esc(l)}</a>`).join(' · ')}</p>
      </div>
    </details>`);

  const inner = `    <section class="section" style="padding-block:0 1.8rem">
      <div class="lede">
${join(d.intro, (l) => `        <p>${html(l)}</p>`)}
      </div>
    </section>

    <section class="parts">${items}
    </section>`;

  const url = new URL(d.slug, texts.meta.siteUrl).href;
  return articleShell({ key: 'faq', d, inner, jsonld: {
    '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: 'he',
    mainEntity: d.items.map((it) => ({
      '@type': 'Question', name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a.map(strip).join(' ') }
    }))
  } });
}

/* ── robots + sitemap ──────────────────────────────────────────
   מה שאין לו נתיב מוצהר, מנוע חיפוש צריך לנחש. שני הקבצים נוצרים
   מ־siteUrl כדי שלא ייווצר פער בין הכתובת שבמטא לכתובת שבמפה.
   בלי lastmod: תאריך שמשתנה בכל build הוא רעש בהיסטוריה, וגוגל
   ממילא הולך אחרי מה שהוא רואה בעמוד.                           */
const PAGES = ['', 'study/', ...ARTICLES.map((k) => pages[k].slug), legal.accessibility.slug, legal.privacy.slug];
const abs = (rel) => new URL(rel, texts.meta.siteUrl).href;

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((rel) => `  <url><loc>${esc(abs(rel))}</loc></url>`).join('\n')}
</urlset>
`;

/* זוחלים קוראים רק את robots.txt שבשורש הדומיין. מאז ש-CNAME מפנה
   את האתר ל-kal-vachomer.co.il, השורש של הריפו הוא שורש הדומיין,
   והקובץ הזה אכן נקרא.                                          */
const robots = () => `User-agent: *
Allow: /

Sitemap: ${abs('sitemap.xml')}
`;

/* ── write ─────────────────────────────────────────────────────── */
const out = [
  ['index.html', renderPray()],
  ['study/index.html', renderStudy()],
  ['faq/index.html', renderFaq()],
  ...ARTICLES.filter((k) => k !== 'faq').map((k) => [`${pages[k].slug}index.html`, renderArticle(k)]),
  [`${legal.accessibility.slug}index.html`, renderLegal('accessibility')],
  [`${legal.privacy.slug}index.html`, renderLegal('privacy')],
  ['sitemap.xml', sitemap()],
  ['robots.txt', robots()]
];
for (const [rel, content] of out) {
  const dest = resolve(ROOT, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, content, 'utf8');
  console.log(`נכתב ${rel}  (${(content.length / 1024).toFixed(1)} KB)`);
}
