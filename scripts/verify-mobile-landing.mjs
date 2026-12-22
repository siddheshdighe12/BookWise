import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve('tests/visual/mobile-m3');

const MOBILE_VIEWPORTS = [
  { width: 320, height: 658, name: 'iPhone-SE-320' },
  { width: 360, height: 800, name: 'Android-360' },
  { width: 390, height: 844, name: 'iPhone-14-390' },
  { width: 412, height: 915, name: 'Pixel-7-412' },
  { width: 430, height: 932, name: 'iPhone-ProMax-430' },
];

async function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch (e) {
    browser = await chromium.launch({ headless: true });
  }

  console.log('📱 Verifying Mobile Landing Page across mobile viewports...\n');
  const results = [];

  for (const vp of MOBILE_VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      isMobile: true,
      hasTouch: true,
    });

    const page = await context.newPage();
    try {
      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 10000 });
      await page.waitForTimeout(600);

      const audit = await page.evaluate(() => {
        const bodyWidth = document.body.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalScroll = bodyWidth > innerWidth;

        // Check search inputs font-size (must be >= 16px to avoid iOS auto-zoom)
        const inputs = Array.from(document.querySelectorAll('input, select'));
        const inputIssues = inputs.map(el => {
          const fs = parseFloat(window.getComputedStyle(el).fontSize);
          return { tag: el.tagName, placeholder: el.getAttribute('placeholder') || el.value, fontSize: fs, ok: fs >= 16 };
        });

        // Check primary search button height
        const searchBtn = document.querySelector('button[type="submit"]');
        const btnHeight = searchBtn ? searchBtn.getBoundingClientRect().height : 0;

        return {
          hasHorizontalScroll,
          bodyWidth,
          innerWidth,
          inputsOk: inputIssues.every(i => i.ok),
          inputIssues,
          searchBtnHeight: btnHeight,
        };
      });

      await page.screenshot({ path: path.join(OUT_DIR, `landing-${vp.name}.png`), fullPage: false });

      results.push({
        viewport: vp.name,
        overflow: !audit.hasHorizontalScroll,
        inputsOk: audit.inputsOk,
        searchBtnHeight: audit.searchBtnHeight,
      });

      console.log(`✅ ${vp.name} (${vp.width}x${vp.height}): Overflow: ${!audit.hasHorizontalScroll ? 'NONE' : 'FAIL'}, Inputs >=16px: ${audit.inputsOk ? 'YES' : 'FAIL'}, Search CTA Height: ${audit.searchBtnHeight.toFixed(1)}px`);
    } catch (err) {
      console.error(`❌ Error on ${vp.name}:`, err);
    } finally {
      await context.close();
    }
  }

  await browser.close();
  console.log('\n🎉 Mobile landing verification completed!');
}

main().catch(console.error);

