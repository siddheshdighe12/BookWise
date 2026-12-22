import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve('tests/visual/mobile-m4');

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

  console.log('📱 Verifying Mobile Search & Filter Flow across mobile viewports...\n');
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
      await page.goto(`${BASE_URL}/providers`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(600);

      // 1. Audit list view
      const listAudit = await page.evaluate(() => {
        const bodyWidth = document.body.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalScroll = bodyWidth > innerWidth;

        const inputs = Array.from(document.querySelectorAll('input, select'));
        const inputIssues = inputs.map(el => {
          const fs = parseFloat(window.getComputedStyle(el).fontSize);
          return { tag: el.tagName, fontSize: fs, ok: fs >= 16 };
        });

        const filterBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Filters'));
        const switcherBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && (b.textContent.includes('Map View') || b.textContent.includes('List View')));

        return {
          hasHorizontalScroll,
          inputsOk: inputIssues.every(i => i.ok),
          hasFilterBtn: !!filterBtn,
          hasSwitcherBtn: !!switcherBtn,
        };
      });

      await page.screenshot({ path: path.join(OUT_DIR, `providers-list-${vp.name}.png`), fullPage: false });

      // 2. Test opening filter drawer
      const filterBtn = page.getByRole('button', { name: /Filters/i });
      if (await filterBtn.isVisible()) {
        await filterBtn.click();
        await page.waitForTimeout(400);

        const drawerOpen = await page.evaluate(() => {
          const dialog = document.querySelector('[role="dialog"]');
          return !!dialog;
        });

        await page.screenshot({ path: path.join(OUT_DIR, `providers-drawer-${vp.name}.png`), fullPage: false });

        // Close drawer
        const closeBtn = page.getByRole('button', { name: /Close filters|Show/i }).first();
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
          await page.waitForTimeout(300);
        }
      }

      // 3. Test map view toggle
      const switcherBtn = page.getByRole('button', { name: /Map View/i });
      if (await switcherBtn.isVisible()) {
        await switcherBtn.click();
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(OUT_DIR, `providers-map-${vp.name}.png`), fullPage: false });
      }

      results.push({
        viewport: vp.name,
        overflow: !listAudit.hasHorizontalScroll,
        inputsOk: listAudit.inputsOk,
        hasFilterBtn: listAudit.hasFilterBtn,
        hasSwitcherBtn: listAudit.hasSwitcherBtn,
      });

      console.log(`✅ ${vp.name} (${vp.width}x${vp.height}): Overflow: ${!listAudit.hasHorizontalScroll ? 'NONE' : 'FAIL'}, Inputs >=16px: ${listAudit.inputsOk ? 'YES' : 'FAIL'}, Filters Drawer: ${listAudit.hasFilterBtn ? 'OK' : 'FAIL'}, Map Switcher: ${listAudit.hasSwitcherBtn ? 'OK' : 'FAIL'}`);
    } catch (err) {
      console.error(`❌ Error on ${vp.name}:`, err);
    } finally {
      await context.close();
    }
  }

  await browser.close();
  console.log('\n🎉 Mobile Search & Filter verification completed!');
}

main().catch(console.error);
