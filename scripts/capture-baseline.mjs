import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUTPUT_DIR = path.resolve('tests/visual/baseline');

const DESKTOP_RESOLUTIONS = [
  { width: 1280, height: 800, name: '1280x800' },
  { width: 1440, height: 900, name: '1440x900' },
  { width: 1920, height: 1080, name: '1920x1080' },
];

const PAGES = [
  { name: 'landing', path: '/' },
  { name: 'providers-search', path: '/providers' },
  { name: 'provider-detail', path: '/providers/prov-1' },
  { name: 'checkout', path: '/bookings/checkout' },
  { name: 'confirmation', path: '/bookings/confirmation/mock-1' },
  { name: 'my-bookings', path: '/bookings' },
  { name: 'messages', path: '/messages' },
  { name: 'dashboard-provider', path: '/dashboard/provider' },
  { name: 'dashboard-admin', path: '/dashboard/admin' },
  { name: 'auth-login', path: '/auth/login' },
  { name: 'auth-signup', path: '/auth/signup' },
  { name: 'auth-forgot-password', path: '/auth/forgot-password' },
];

const MOBILE_WIDTHS = [360, 390];

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  console.log('🚀 Launching Chromium / Edge for Desktop Baseline Capture & Mobile Audit...');
  let browser;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
  } catch (err) {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (err2) {
      browser = await chromium.launch({ headless: true });
    }
  }

  // =========================================================================
  // 1. DESKTOP BASELINE CAPTURE (1280x800, 1440x900, 1920x1080 in Light & Dark)
  // =========================================================================
  console.log('\n📸 Capturing Desktop Baseline Screenshots (M-1)...');
  let baselineCount = 0;

  for (const res of DESKTOP_RESOLUTIONS) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: res.width, height: res.height },
        colorScheme: theme,
      });

      const page = await context.newPage();

      for (const p of PAGES) {
        const url = `${BASE_URL}${p.path}`;
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
          // Ensure theme attribute on html tag
          if (theme === 'dark') {
            await page.evaluate(() => document.documentElement.classList.add('dark'));
          } else {
            await page.evaluate(() => document.documentElement.classList.remove('dark'));
          }
          await page.waitForTimeout(600); // Allow animations & layout to settle

          const filename = `${p.name}-${res.name}-${theme}.png`;
          const filePath = path.join(OUTPUT_DIR, filename);
          await page.screenshot({ path: filePath, fullPage: true });
          baselineCount++;
          process.stdout.write(`.`);
        } catch (e) {
          console.error(`\n⚠️ Failed screenshot for ${p.name} at ${res.name} (${theme}): ${e.message}`);
        }
      }
      await context.close();
    }
  }

  console.log(`\n✅ Saved ${baselineCount} baseline screenshots to ${OUTPUT_DIR}`);

  // =========================================================================
  // 2. MOBILE AUDIT (360px & 390px)
  // =========================================================================
  console.log('\n🔍 Running Automated Mobile Audit at 360px & 390px...');
  const auditFindings = [];

  for (const width of MOBILE_WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    for (const p of PAGES) {
      const url = `${BASE_URL}${p.path}`;
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
        await page.waitForTimeout(500);

        // Check horizontal overflow
        const overflow = await page.evaluate(() => {
          const docWidth = document.documentElement.clientWidth;
          const bodyWidth = document.body.scrollWidth;
          const overflowingElements = [];

          document.querySelectorAll('*').forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.right > docWidth + 2) {
              overflowingElements.push({
                tag: el.tagName.toLowerCase(),
                className: (el.className || '').toString().slice(0, 50),
                right: Math.round(rect.right),
                docWidth,
              });
            }
          });

          return {
            hasOverflow: bodyWidth > docWidth + 2,
            docWidth,
            bodyWidth,
            overflowingElements: overflowingElements.slice(0, 3),
          };
        });

        // Check tap target sizes below 44px
        const smallTargets = await page.evaluate(() => {
          const smalls = [];
          document.querySelectorAll('button, a, input, select').forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && (rect.width < 40 || rect.height < 40)) {
              smalls.push({
                tag: el.tagName.toLowerCase(),
                text: (el.innerText || el.getAttribute('aria-label') || '').slice(0, 30),
                w: Math.round(rect.width),
                h: Math.round(rect.height),
              });
            }
          });
          return smalls.slice(0, 4);
        });

        auditFindings.push({
          page: p.name,
          width,
          overflow,
          smallTargets,
        });
      } catch (err) {
        auditFindings.push({ page: p.name, width, error: err.message });
      }
    }
    await context.close();
  }

  // Write audit report to JSON
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'mobile-audit-report.json'),
    JSON.stringify(auditFindings, null, 2)
  );

  console.log('✅ Mobile audit complete. Report written to tests/visual/baseline/mobile-audit-report.json');
  await browser.close();
}

main().catch((err) => {
  console.error('Fatal in capture-baseline:', err);
  process.exit(1);
});
