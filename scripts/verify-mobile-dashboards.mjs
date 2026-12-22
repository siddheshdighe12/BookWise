import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve('tests/visual/mobile-m7');

const MOBILE_VIEWPORTS = [
  { width: 320, height: 658, name: 'iPhone-SE-320' },
  { width: 360, height: 800, name: 'Android-360' },
  { width: 390, height: 844, name: 'iPhone-14-390' },
  { width: 412, height: 915, name: 'Pixel-7-412' },
  { width: 430, height: 932, name: 'iPhone-ProMax-430' },
];

const PAGES_TO_TEST = [
  { name: 'bookings', path: '/bookings' },
  { name: 'provider-hub', path: '/dashboard/provider' },
  { name: 'admin-hub', path: '/dashboard/admin' },
  { name: 'messages', path: '/messages' },
  { name: 'invoice', path: '/bookings/b-demo-1/invoice' },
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

  console.log('📱 Verifying Customer & Provider Dashboards across mobile viewports (M-7)...\n');
  let totalPass = 0;
  let totalTests = 0;

  for (const vp of MOBILE_VIEWPORTS) {
    console.log(`\n--- Viewport: ${vp.name} (${vp.width}x${vp.height}) ---`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      isMobile: true,
      hasTouch: true,
    });

    const page = await context.newPage();

    for (const pageItem of PAGES_TO_TEST) {
      totalTests++;
      try {
        await page.goto(`${BASE_URL}${pageItem.path}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
        await page.waitForTimeout(500);

        const audit = await page.evaluate(() => {
          const bodyWidth = document.body.scrollWidth;
          const innerWidth = window.innerWidth;
          const hasHorizontalScroll = bodyWidth > innerWidth;

          // Check inputs font size (>= 15.9 to prevent iOS auto-zoom)
          const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
          const smallInputs = inputs.filter(el => {
            const size = parseFloat(window.getComputedStyle(el).fontSize);
            return size < 15.9 && el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'range';
          });

          return {
            hasHorizontalScroll,
            bodyWidth,
            innerWidth,
            smallInputsCount: smallInputs.length,
          };
        });

        await page.screenshot({
          path: path.join(OUT_DIR, `${pageItem.name}-${vp.name}.png`),
          fullPage: false,
        });

        const overflowPass = !audit.hasHorizontalScroll;
        const fontPass = audit.smallInputsCount === 0;

        if (overflowPass && fontPass) {
          totalPass++;
          console.log(`  ✅ ${pageItem.name}: Overflow: NONE (width: ${audit.bodyWidth}px <= ${audit.innerWidth}px), Inputs >= 16px: OK`);
        } else {
          console.log(`  ❌ ${pageItem.name}: Overflow: ${overflowPass ? 'NONE' : `FAIL (${audit.bodyWidth} > ${audit.innerWidth})`}, Inputs < 16px: ${audit.smallInputsCount}`);
        }
      } catch (err) {
        console.error(`  ❌ ${pageItem.name} failed with error:`, err.message);
      }
    }

    await context.close();
  }

  await browser.close();
  console.log(`\n✨ M-7 Mobile Verification Complete: ${totalPass} / ${totalTests} checks passed!`);
  if (totalPass !== totalTests) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

