import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUT_DIR = path.resolve('tests/visual/mobile-m6');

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

  console.log('📱 Verifying Mobile Checkout & Confirmation across mobile viewports...\n');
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
      // 1. Checkout Page
      await page.goto(`${BASE_URL}/bookings/checkout?providerId=prov-1`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForTimeout(600);

      const checkoutAudit = await page.evaluate(() => {
        const bodyWidth = document.body.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalScroll = bodyWidth > innerWidth;

        // Check stepper
        const stepper = document.querySelector('nav[aria-label="Checkout Progress"]');

        // Check back button in MobileBackHeader
        const backBtn = document.querySelector('button[aria-label="Back to previous page"]');
        const backBtnBox = backBtn ? backBtn.getBoundingClientRect() : null;

        // Check inputs (font-size >= 16px to prevent iOS auto-zoom)
        const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
        const inputFontSizes = inputs.map(el => parseFloat(window.getComputedStyle(el).fontSize));
        const inputsOk = inputFontSizes.length > 0 && inputFontSizes.every(size => size >= 15.9);

        // Check submit button
        const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Confirm & Book Appointment'));
        const submitBtnBox = submitBtn ? submitBtn.getBoundingClientRect() : null;

        return {
          hasHorizontalScroll,
          bodyWidth,
          innerWidth,
          hasStepper: !!stepper,
          hasBackBtn: !!backBtn,
          backBtnOk: backBtnBox ? (backBtnBox.width >= 40 && backBtnBox.height >= 40) : false,
          inputsOk,
          inputFontSizes,
          submitBtnOk: submitBtnBox ? (submitBtnBox.height >= 44 && submitBtnBox.width >= 200) : false,
          submitBtnHeight: submitBtnBox ? submitBtnBox.height : 0,
        };
      });

      await page.screenshot({ path: path.join(OUT_DIR, `checkout-${vp.name}.png`), fullPage: false });

      // 2. Confirmation Page
      await page.goto(`${BASE_URL}/bookings/confirmation/bw-mock-1`, { waitUntil: 'domcontentloaded', timeout: 12000 });
      await page.waitForSelector('text=Booking Confirmed!', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(400);

      const confirmAudit = await page.evaluate(() => {
        const bodyWidth = document.body.scrollWidth;
        const innerWidth = window.innerWidth;
        const hasHorizontalScroll = bodyWidth > innerWidth;

        // Check action buttons
        const actionBtns = Array.from(document.querySelectorAll('button, a')).filter(el => {
          const text = el.textContent || '';
          return text.includes('Google Calendar') || text.includes('Chat with Provider') || text.includes('GST Invoice') || text.includes('View My Bookings');
        });
        const actionBtnBoxes = actionBtns.map(b => b.getBoundingClientRect());
        const actionBtnsOk = actionBtnBoxes.length > 0 && actionBtnBoxes.every(box => box.height >= 40);

        return {
          hasHorizontalScroll,
          actionBtnsCount: actionBtns.length,
          actionBtnsOk,
        };
      });

      await page.screenshot({ path: path.join(OUT_DIR, `confirmation-${vp.name}.png`), fullPage: false });

      results.push({
        viewport: vp.name,
        checkoutOverflow: !checkoutAudit.hasHorizontalScroll,
        confirmationOverflow: !confirmAudit.hasHorizontalScroll,
        inputsPreventZoom: checkoutAudit.inputsOk,
        submitBtnOk: checkoutAudit.submitBtnOk,
        confirmBtnsOk: confirmAudit.actionBtnsOk,
      });

      console.log(`✅ ${vp.name} (${vp.width}x${vp.height}):
   - Checkout Overflow: ${!checkoutAudit.hasHorizontalScroll ? 'NONE' : 'FAIL'}
   - Stepper: ${checkoutAudit.hasStepper ? 'OK' : 'FAIL'}
   - Inputs >= 16px (no iOS zoom): ${checkoutAudit.inputsOk ? 'OK' : 'FAIL'} (${checkoutAudit.inputFontSizes.slice(0, 3).join(', ')}px)
   - Back Button: ${checkoutAudit.backBtnOk ? 'OK' : 'FAIL'}
   - Submit Button: ${checkoutAudit.submitBtnOk ? 'OK' : 'FAIL'} (${checkoutAudit.submitBtnHeight.toFixed(1)}px)
   - Confirmation Overflow: ${!confirmAudit.hasHorizontalScroll ? 'NONE' : 'FAIL'}
   - Confirmation Buttons: ${confirmAudit.actionBtnsOk ? 'OK' : 'FAIL'} (${confirmAudit.actionBtnsCount} btns)`);
    } catch (err) {
      console.error(`❌ Error on ${vp.name}:`, err);
    } finally {
      await context.close();
    }
  }

  await browser.close();
  console.log('\n✨ M-6 Mobile Verification complete!');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
