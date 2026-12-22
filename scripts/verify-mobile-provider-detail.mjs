import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve('tests/visual/mobile-m5');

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

  console.log('📱 Verifying Mobile Provider Detail Page across mobile viewports...\n');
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
      await page.goto(`${BASE_URL}/providers/prov-1`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(600);

      // Audit elements and overflow
      const audit = await page.evaluate(() => {
        const bodyWidth = document.body.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalScroll = bodyWidth > innerWidth;

        // Check sticky booking bar
        const stickyBar = document.querySelector('.fixed.bottom-0');
        const stickyBtn = stickyBar ? stickyBar.querySelector('button') : null;
        const stickyBtnHeight = stickyBtn ? stickyBtn.getBoundingClientRect().height : 0;

        // Check back button in MobileBackHeader
        const backBtn = document.querySelector('button[aria-label="Back to previous page"]');
        const backBtnBox = backBtn ? backBtn.getBoundingClientRect() : null;

        // Check date buttons
        const dateBtns = Array.from(document.querySelectorAll('button')).filter(b => b.textContent && (b.textContent.includes('Today') || b.textContent.includes('Tmrw')));
        const dateBtnHeights = dateBtns.map(b => b.getBoundingClientRect().height);

        return {
          hasHorizontalScroll,
          bodyWidth,
          innerWidth,
          hasStickyBar: !!stickyBar,
          stickyBtnHeight,
          hasBackBtn: !!backBtn,
          backBtnOk: backBtnBox ? (backBtnBox.width >= 40 && backBtnBox.height >= 40) : false,
          dateBtnsOk: dateBtnHeights.length > 0 && dateBtnHeights.every(h => h >= 44),
        };
      });

      await page.screenshot({ path: path.join(OUT_DIR, `provider-detail-${vp.name}.png`), fullPage: false });

      // Click a slot to test slot reservation feedback
      const slotBtn = page.getByRole('button', { name: /to \d+:\d+/i }).first();
      if (await slotBtn.isVisible()) {
        await slotBtn.click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT_DIR, `provider-detail-selected-${vp.name}.png`), fullPage: false });
      }

      results.push({
        viewport: vp.name,
        overflow: !audit.hasHorizontalScroll,
        hasStickyBar: audit.hasStickyBar,
        stickyBtnHeight: audit.stickyBtnHeight,
        backBtnOk: audit.backBtnOk,
        dateBtnsOk: audit.dateBtnsOk,
      });

      console.log(`✅ ${vp.name} (${vp.width}x${vp.height}): Overflow: ${!audit.hasHorizontalScroll ? 'NONE' : 'FAIL'}, Sticky Book Bar: ${audit.hasStickyBar ? 'OK' : 'FAIL'} (${audit.stickyBtnHeight.toFixed(1)}px), Back Button: ${audit.backBtnOk ? 'OK' : 'FAIL'}, Date Carousel: ${audit.dateBtnsOk ? 'OK' : 'FAIL'}`);
    } catch (err) {
      console.error(`❌ Error on ${vp.name}:`, err);
    } finally {
      await context.close();
    }
  }

  await browser.close();
  console.log('\n🎉 Mobile Provider Detail verification completed!');
}

main().catch(console.error);

