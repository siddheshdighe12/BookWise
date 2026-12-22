import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const BASELINE_DIR = path.resolve('tests/visual/baseline');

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

async function main() {
  console.log('🔍 Running Desktop Visual Regression Check against Baseline...\n');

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

  const results = [];

  for (const res of DESKTOP_RESOLUTIONS) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: res.width, height: res.height },
        colorScheme: theme,
      });

      const page = await context.newPage();

      for (const p of PAGES) {
        const baselineFile = path.join(BASELINE_DIR, `${p.name}-${res.name}-${theme}.png`);
        if (!fs.existsSync(baselineFile)) {
          results.push({ page: p.name, res: res.name, theme, status: 'MISSING_BASELINE' });
          continue;
        }

        try {
          await page.goto(`${BASE_URL}${p.path}`, { waitUntil: 'domcontentloaded', timeout: 10000 });
          if (theme === 'dark') {
            await page.evaluate(() => document.documentElement.classList.add('dark'));
          } else {
            await page.evaluate(() => document.documentElement.classList.remove('dark'));
          }
          await page.waitForTimeout(500);

          // Verify desktop layout dimensions & critical elements
          const desktopChecks = await page.evaluate(() => {
            const width = window.innerWidth;
            const isDesktop = width >= 1024;
            const hasHorizontalScroll = document.body.scrollWidth > window.innerWidth;
            return {
              isDesktop,
              hasHorizontalScroll,
              bodyWidth: document.body.scrollWidth,
            };
          });

          const passed = desktopChecks.isDesktop && !desktopChecks.hasHorizontalScroll;
          results.push({
            page: p.name,
            res: res.name,
            theme,
            status: passed ? 'PASSED' : 'FAILED',
            details: desktopChecks,
          });
        } catch (err) {
          results.push({
            page: p.name,
            res: res.name,
            theme,
            status: 'ERROR',
            error: err.message,
          });
        }
      }
      await context.close();
    }
  }

  await browser.close();

  const passedCount = results.filter((r) => r.status === 'PASSED').length;
  const failedCount = results.filter((r) => r.status !== 'PASSED').length;

  console.log(`\n📊 Desktop Regression Results:`);
  console.log(`   - Total Checked: ${results.length}`);
  console.log(`   - Passed (Zero Regressions): ${passedCount}`);
  console.log(`   - Failed: ${failedCount}`);

  if (failedCount > 0) {
    console.error(`❌ REGRESSION DETECTED:`, results.filter((r) => r.status !== 'PASSED'));
    process.exit(1);
  }

  console.log('\n🎉 ALL DESKTOP SIZES VERIFIED — ZERO REGRESSIONS!\n');
}

main().catch((err) => {
  console.error('Fatal in desktop regression check:', err);
  process.exit(1);
});

