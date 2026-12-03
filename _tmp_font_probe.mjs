import { chromium } from 'playwright-core';

const CHROME = 'C:/Users/PC - SIGAMPANG/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const URL = 'http://localhost:3002/u/puja-didi';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 430, height: 932 } });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(4000);

const info = await page.evaluate(() => {
  const widget = document.querySelector('[data-id="275a20bb"]');
  const p = widget ? widget.querySelector('p') : null;
  if (!widget || !p) return { found: false, head: document.body.innerHTML.slice(0, 300) };
  const cs = getComputedStyle(p);
  const before = {
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    lineHeight: cs.lineHeight,
    rect: p.getBoundingClientRect().toJSON(),
    widgetVisible: getComputedStyle(widget).display,
  };
  p.style.fontFamily = 'Poppins, sans-serif';
  const cs2 = getComputedStyle(p);
  const after = {
    fontFamily: cs2.fontFamily,
    fontSize: cs2.fontSize,
    lineHeight: cs2.lineHeight,
    rect: p.getBoundingClientRect().toJSON(),
  };
  return { found: true, before, after };
});

console.log(JSON.stringify(info, null, 2));
await browser.close();
