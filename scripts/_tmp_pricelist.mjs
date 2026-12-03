import { chromium } from 'playwright-core';

const CHROME = 'C:/Users/PC - SIGAMPANG/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';
const base = process.env.BASE || 'http://localhost:3003';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
page.setDefaultTimeout(25000);

async function run(vp) {
  await page.setViewportSize(vp);
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#sp-catalog #tab-pricelist', { timeout: 25000 });
  await page.waitForTimeout(600);
  await page.click('#sp-catalog #tab-pricelist');
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const r = (el) => (el ? { w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height), x: Math.round(el.getBoundingClientRect().x) } : null);
    const panel = document.getElementById('e-n-tab-content-1262917636');
    const carousel = panel.querySelector('.pricelist');
    const realSlides = Array.from(panel.querySelectorAll('.swiper-slide')).filter((s) => !s.classList.contains('swiper-slide-duplicate'));
    const dup = panel.querySelectorAll('.swiper-slide-duplicate').length;
    const container = panel.firstElementChild;
    return {
      vp: window.innerWidth,
      docScrollW: document.documentElement.scrollWidth,
      docClientW: document.documentElement.clientWidth,
      panel: r(panel),
      container: r(container),
      carousel: r(carousel),
      dup,
      realSlideCount: realSlides.length,
      realSlides: realSlides.map((s) => ({ ...r(s), title: (s.querySelector('h4') || {}).textContent })),
      addons: r(panel.querySelector('[data-id="8a258bc"]')),
    };
  });
  console.log(JSON.stringify(info, null, 2));
}

await run({ width: 1500, height: 950 });
await run({ width: 390, height: 844 });
await browser.close();
