#!/usr/bin/env node
/* מדפיס את index.html הבנוי ל-assets/kal-vachomer.pdf, דף A4 אחד.
   להריץ אחרי כל שינוי בנוסח או בעיצוב ההדפסה, ואז לבנות שוב:
       node scripts/build.mjs && node scripts/make-pdf.mjs && node scripts/build.mjs
   דורש playwright, כמו make-og.mjs. */
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.goto(pathToFileURL(resolve(ROOT, 'index.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: resolve(ROOT, 'assets/kal-vachomer.pdf'), preferCSSPageSize: true });
await browser.close();
console.log('נכתב assets/kal-vachomer.pdf');
