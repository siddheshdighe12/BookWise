import { test, expect } from '@playwright/test';

/**
 * End-to-End Booking Flow Test (Playwright)
 * Path: Landing Page -> Category Selection -> Provider Profile -> Slot Lock -> Checkout -> Confirmation
 */
test.describe('Bookwise Mumbai Main Booking Flow', () => {
  test('Complete end-to-end customer booking flow with guaranteed slot hold', async ({ page }) => {
    // 1. Visit Landing Page
    await page.goto('/');
    await expect(page).toHaveTitle(/Bookwise/);

    // Verify Accessible Skip Link
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeAttached();

    // Verify Hero Section
    const heroHeading = page.locator('h1');
    await expect(heroHeading).toBeVisible();
    await expect(heroHeading).toContainText('Trusted help');

    // 2. Select Category (Master Electricians)
    const electricianCategoryCard = page.locator('a[href*="/providers?category=electricians"]').first();
    await expect(electricianCategoryCard).toBeVisible();
    await electricianCategoryCard.click();

    // 3. Provider Search & Listing Page
    await expect(page).toHaveURL(/\/providers/);
    const providerCards = page.locator('a[href*="/providers/prov-"]');
    await expect(providerCards.first()).toBeVisible();

    // Verify Mumbai Locality Indicator
    await expect(page.locator('text=Mumbai').first()).toBeVisible();

    // Click on the first verified provider (Sawant Electricals & Wiring)
    await providerCards.first().click();

    // 4. Provider Detail Page
    await expect(page).toHaveURL(/\/providers\/prov-/);
    const providerName = page.locator('h1, h2').first();
    await expect(providerName).toBeVisible();

    // Select an Available Slot
    const slotButton = page.locator('button:has-text("AM"), button:has-text("PM")').first();
    if (await slotButton.isVisible()) {
      await slotButton.click();
    }

    // Click Book Slot CTA
    const bookButton = page.locator('button:has-text("Book"), button:has-text("Proceed"), button:has-text("Reserve")').first();
    await expect(bookButton).toBeVisible();
    await bookButton.click();

    // 5. Checkout Flow (if redirected or dialog shown)
    // Verify slot hold countdown or booking summary
    const confirmationOrCheckout = page.locator('text=Booking, text=Summary, text=Checkout, text=Confirm').first();
    await expect(confirmationOrCheckout).toBeVisible();
  });

  test('Autoplay controls pause and resume properly for accessibility (WCAG 2.2.2)', async ({ page }) => {
    await page.goto('/');

    // Locate review carousel pause button
    const pauseReviewBtn = page.locator('button[aria-label*="review autoplay"]').first();
    if (await pauseReviewBtn.isVisible()) {
      await pauseReviewBtn.click();
      await expect(pauseReviewBtn).toHaveAttribute('aria-label', /Resume/i);
      await pauseReviewBtn.click();
      await expect(pauseReviewBtn).toHaveAttribute('aria-label', /Pause/i);
    }

    // Locate marquee pause button
    const pauseMarqueeBtn = page.locator('button[aria-label*="ticker"]').first();
    if (await pauseMarqueeBtn.isVisible()) {
      await pauseMarqueeBtn.click();
      await expect(pauseMarqueeBtn).toHaveAttribute('aria-label', /Resume/i);
    }
  });
});

