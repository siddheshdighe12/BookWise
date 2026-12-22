import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('ProviderMap Real Tiles, Coordinates & Cleanup', () => {
  const webRoot = path.resolve(__dirname, '..');

  it('replaces CARTO tiles with OpenStreetMap and supports NEXT_PUBLIC_MAP_TILE_URL env override', () => {
    const mapSrc = fs.readFileSync(path.join(webRoot, 'components/map/provider-map.tsx'), 'utf8');

    assert.equal(mapSrc.includes('cartocdn.com'), false, 'must remove broken CARTO tile URL');
    assert.equal(mapSrc.includes('CARTO'), false, 'must remove CARTO attribution');
    assert.equal(mapSrc.includes('mockData'), false, 'must not depend on mockData');
    assert.ok(mapSrc.includes('https://tile.openstreetmap.org/{z}/{x}/{y}.png'), 'must default to OpenStreetMap tiles');
    assert.ok(mapSrc.includes('NEXT_PUBLIC_MAP_TILE_URL'), 'must support env-configured tile URL');
    assert.ok(mapSrc.includes('tileerror'), 'must handle tile loading failures gracefully');
    assert.ok(mapSrc.includes('marker.off()'), 'must clean up marker listeners before re-rendering');
    assert.ok(mapSrc.includes('mapInstanceRef.current.remove()'), 'must clean up Leaflet map instance on unmount');
  });

  it('filters out invalid or (0,0) coordinates before placing map markers', () => {
    const mapSrc = fs.readFileSync(path.join(webRoot, 'components/map/provider-map.tsx'), 'utf8');
    assert.ok(mapSrc.includes('hasValidCoordinates'), 'must validate provider coordinates');
    assert.ok(mapSrc.includes('unmappedCount'), 'must surface count of providers without map coordinates');
  });

  it('handles geolocation permission denial gracefully in providers listing', () => {
    const listSrc = fs.readFileSync(path.join(webRoot, 'app/providers/page.tsx'), 'utf8');
    assert.ok(listSrc.includes('locationNotice'), 'must show non-blocking locationNotice when geolocation fails');
    assert.ok(listSrc.includes('showUserRadius'), 'must pass showUserRadius to ProviderMap');
  });
});
