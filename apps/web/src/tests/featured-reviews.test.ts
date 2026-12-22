import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Homepage Verified Customer Reviews (Fake Testimonials Removal)', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('TestimonialCarousel removes all fabricated sample testimonials and dates', () => {
    const src = fs.readFileSync(path.join(webRoot, 'components/cards/testimonial-carousel.tsx'), 'utf8');

    assert.equal(src.includes('Priya Narayanan'), false, 'must remove fake customer Priya Narayanan');
    assert.equal(src.includes('Karthik Ramanathan'), false, 'must remove fake customer Karthik Ramanathan');
    assert.equal(src.includes('Ananya Deshmukh'), false, 'must remove fake customer Ananya Deshmukh');
    assert.equal(src.includes('Ramesh Sawant'), false, 'must remove fake provider Ramesh Sawant');
    assert.equal(src.includes('3 days ago'), false, 'must remove hardcoded relative dates');
    assert.equal(src.includes('2 weeks ago'), false, 'must remove hardcoded relative dates');
  });

  it('TestimonialCarousel fetches real /reviews/featured, gates verified badge, and renders empty/error states', () => {
    const src = fs.readFileSync(path.join(webRoot, 'components/cards/testimonial-carousel.tsx'), 'utf8');

    assert.ok(src.includes('/reviews/featured'), 'must fetch /reviews/featured from backend API');
    assert.ok(src.includes('active.isVerifiedVisit'), 'must gate Verified Customer Visit badge on real backend flag');
    assert.ok(
      src.includes('Be among the first to share your BookWise experience.'),
      'must render empty state when 0 genuine reviews exist'
    );
    assert.ok(src.includes('DATABASE_UNAVAILABLE'), 'must distinguish 503 error from empty state');
    assert.ok(src.includes('formatIstDate'), 'must format review dates in Asia/Kolkata IST');
  });
});
