import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Provider Uploaded Business Photos & Dummy Image Removal', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('homepage, providers listing, and provider detail page do not fall back to dummy stock photos', () => {
    const homeSrc = fs.readFileSync(path.join(webRoot, 'app/page.tsx'), 'utf8');
    const listSrc = fs.readFileSync(path.join(webRoot, 'app/providers/page.tsx'), 'utf8');
    const detailSrc = fs.readFileSync(path.join(webRoot, 'app/providers/[id]/page.tsx'), 'utf8');

    assert.equal(homeSrc.includes('/providers/provider-'), false, 'homepage must not use dummy /providers/provider-* stock photos');
    assert.equal(listSrc.includes('/providers/provider-'), false, 'providers listing must not use dummy /providers/provider-* stock photos');
    assert.equal(detailSrc.includes('/categories/${provider.category.slug}.jpg'), false, 'provider detail must not use dummy category stock photo');
  });

  it('ProviderPhotoCard preserves card layout and renders neutral BookWise placeholder when image is missing', () => {
    const cardSrc = fs.readFileSync(path.join(webRoot, 'components/cards/provider-photo-card.tsx'), 'utf8');
    assert.ok(cardSrc.includes('BookWise Verified'), 'ProviderPhotoCard must render neutral BookWise branded placeholder');
    assert.ok(cardSrc.includes('h-[390px] sm:h-[410px]'), 'ProviderPhotoCard must preserve exact card height');
  });

  it('Provider Hub Profile Settings supports uploading and removing business photos', () => {
    const hubSrc = fs.readFileSync(path.join(webRoot, 'app/dashboard/provider/page.tsx'), 'utf8');
    assert.ok(hubSrc.includes('/providers/me/photo'), 'Provider Hub must call /providers/me/photo');
    assert.ok(hubSrc.includes('image/jpeg,image/png,image/webp'), 'Provider Hub must restrict file picker to JPEG, PNG, WebP');
  });
});
