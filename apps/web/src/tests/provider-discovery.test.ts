import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Phase 2: Frontend Provider Discovery & Mock Removal', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('homepage, providers listing, provider details, and filter drawer must not import or fall back to MOCK_PROVIDERS or MOCK_CATEGORIES', () => {
    const filesToCheck = [
      'app/page.tsx',
      'app/providers/page.tsx',
      'app/providers/[id]/page.tsx',
      'components/search/mobile-filter-drawer.tsx',
    ];

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.join(webRoot, relPath), 'utf8');
      assert.equal(
        content.includes('MOCK_PROVIDERS'),
        false,
        `${relPath} must not reference MOCK_PROVIDERS`
      );
      assert.equal(
        content.includes('MOCK_CATEGORIES'),
        false,
        `${relPath} must not reference MOCK_CATEGORIES`
      );
    }
  });

  it('providers listing and details pages handle DATABASE_UNAVAILABLE (503) distinctly from empty results', () => {
    const listSrc = fs.readFileSync(path.join(webRoot, 'app/providers/page.tsx'), 'utf8');
    const detailSrc = fs.readFileSync(path.join(webRoot, 'app/providers/[id]/page.tsx'), 'utf8');

    assert.ok(listSrc.includes('DATABASE_UNAVAILABLE'), 'providers/page.tsx must check DATABASE_UNAVAILABLE');
    assert.ok(listSrc.includes('errorState'), 'providers/page.tsx must render dedicated error state');
    assert.ok(listSrc.includes('/categories'), 'providers/page.tsx must load real categories from /categories');

    assert.ok(detailSrc.includes('DATABASE_UNAVAILABLE'), 'providers/[id]/page.tsx must check DATABASE_UNAVAILABLE');
    assert.ok(detailSrc.includes('errorState'), 'providers/[id]/page.tsx must render dedicated error state');
  });
});
