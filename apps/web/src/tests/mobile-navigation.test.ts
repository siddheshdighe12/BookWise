import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Mobile Navigation Drawer, Verified Providers Carousel & Role Bottom Bar', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('MobileDrawer contains exact primary items and no Dashboard or Profile entries', () => {
    const drawerSrc = fs.readFileSync(path.join(webRoot, 'components/layout/mobile-drawer.tsx'), 'utf8');

    assert.ok(drawerSrc.includes("label: 'Home'"), 'must include Home menu item');
    assert.ok(drawerSrc.includes("label: 'Find Services / Explore'"), 'must include Find Services / Explore menu item');
    assert.ok(drawerSrc.includes("label: 'My Bookings'"), 'must include My Bookings menu item');
    assert.ok(drawerSrc.includes("label: 'Messages'"), 'must include Messages menu item');
    assert.ok(drawerSrc.includes('Sign Out'), 'must include Sign Out action for authenticated users');
    assert.ok(drawerSrc.includes('Login') && drawerSrc.includes('Sign Up'), 'must show Login / Sign Up when logged out');

    assert.equal(drawerSrc.includes('/dashboard/provider'), false, 'must not include Provider Dashboard link');
    assert.equal(drawerSrc.includes('/dashboard/admin'), false, 'must not include Admin Dashboard link');
    assert.equal(drawerSrc.includes('/profile'), false, 'must not include Profile link');
    assert.equal(drawerSrc.includes('How Bookwise Works'), false, 'must not include extra menu links');
  });

  it('Navbar renders MobileDrawer outside backdrop-blur header with memoized close handler', () => {
    const navbarSrc = fs.readFileSync(path.join(webRoot, 'components/layout/navbar.tsx'), 'utf8');
    const drawerIdx = navbarSrc.indexOf('<MobileDrawer');
    const headerCloseIdx = navbarSrc.indexOf('</header>');

    assert.ok(drawerIdx > headerCloseIdx && headerCloseIdx !== -1, 'MobileDrawer must render outside sticky glass-nav header');
    assert.ok(navbarSrc.includes('closeMobileDrawer'), 'Navbar must pass memoized close handler to MobileDrawer');
    assert.ok(navbarSrc.includes('aria-controls="mobile-navigation-drawer"'), 'Hamburger button must reference drawer via aria-controls');
  });

  it('MobileBottomBar removes duplicate Dashboard/Profile tab for providers and enforces single active highlight', () => {
    const barSrc = fs.readFileSync(path.join(webRoot, 'components/layout/mobile-bottom-bar.tsx'), 'utf8');

    const providerBlockMatch = barSrc.match(/if \(user\.role === 'PROVIDER'\) \{[\s\S]*?\n    \}/);
    assert.ok(providerBlockMatch, 'PROVIDER tab configuration must exist');
    const providerBlock = providerBlockMatch[0];

    assert.ok(providerBlock.includes("label: 'Dashboard'"), 'PROVIDER tabs must keep Dashboard');
    assert.equal(providerBlock.includes("label: 'Profile'"), false, 'PROVIDER tabs must not duplicate Profile');

    const dashboardOccurrences = providerBlock.match(/\/dashboard\/provider/g) || [];
    assert.equal(dashboardOccurrences.length, 1, 'PROVIDER bottom bar must reference /dashboard/provider exactly once');

    assert.ok(barSrc.includes("href: '/profile', label: 'Profile'"), 'CUSTOMER/ADMIN bottom bar preserves /profile route');
    assert.ok(barSrc.includes('activeTabHref'), 'must compute single most-specific active tab href');
  });

  it('Homepage verified providers section uses horizontal swipeable carousel on mobile and filters verified only', () => {
    const homeSrc = fs.readFileSync(path.join(webRoot, 'app/page.tsx'), 'utf8');

    assert.ok(homeSrc.includes('Meet Top Providers in Mumbai'), 'verified providers section heading preserved');
    assert.ok(homeSrc.includes('View All Providers'), 'must render View All Providers link');
    assert.ok(homeSrc.includes('featuredProviders\n                  .filter((prov) => prov.isVerified)'), 'must filter verified providers only');
    assert.ok(homeSrc.includes('aria-label="Verified top providers in Mumbai"'), 'must render verified providers carousel container');
    assert.ok(homeSrc.includes('snap-x snap-mandatory'), 'carousel must enable touch snap scrolling on mobile');
  });

  it('Provider listing cards enforce mobile width containment and keep prices inside bounds', () => {
    const providersSrc = fs.readFileSync(path.join(webRoot, 'app/providers/page.tsx'), 'utf8');
    const photoCardSrc = fs.readFileSync(path.join(webRoot, 'components/cards/provider-photo-card.tsx'), 'utf8');

    assert.ok(providersSrc.includes('w-full max-w-full box-border overflow-hidden'), 'split cards must enforce box-border and overflow containment');
    assert.ok(providersSrc.includes('flex items-start gap-2.5 flex-1 min-w-0'), 'name/address column must shrink cleanly inside flex header');
    assert.ok(providersSrc.includes('whitespace-nowrap') && providersSrc.includes('[overflow-wrap:anywhere]'), 'price must stay non-wrapping while long text wraps safely');
    assert.ok(photoCardSrc.includes('w-full max-w-full box-border') && photoCardSrc.includes('whitespace-nowrap shrink-0'), 'grid photo cards must keep price pill inside card bounds');
  });
});
