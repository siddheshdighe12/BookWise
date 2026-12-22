-- ==============================================================================
-- BOOKWISE CUSTOM POSTGRESQL EXTENSIONS & ADVANCED CONSTRAINTS
-- ==============================================================================

-- 1. Enable btree_gist extension (needed for multicolumn exclusion constraints with UUID + tstzrange)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Enable PostGIS extension for spatial queries (ST_DWithin, ST_MakePoint, etc.)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 3. Add PostGIS geometry column to providers table for high-performance spatial indexing
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "location" geometry(Point, 4326);

-- 4. Create trigger to automatically populate geometry "location" from latitude and longitude on INSERT/UPDATE
CREATE OR REPLACE FUNCTION update_provider_location()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_provider_location ON "providers";
CREATE TRIGGER trg_update_provider_location
BEFORE INSERT OR UPDATE OF latitude, longitude ON "providers"
FOR EACH ROW
EXECUTE FUNCTION update_provider_location();

-- 5. Create GiST index on spatial location
CREATE INDEX IF NOT EXISTS "idx_providers_location_gist" ON "providers" USING GIST ("location");

-- 6. DOUBLE-BOOKING PREVENTION: PostgreSQL Exclusion Constraint
-- Ensures no two overlapping bookings can exist for the same provider during active statuses
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "no_overlapping_bookings";
ALTER TABLE "bookings" 
ADD CONSTRAINT "no_overlapping_bookings" 
EXCLUDE USING gist (
  provider_id WITH =,
  tstzrange(start_ts, end_ts) WITH &&
) 
WHERE (status IN ('pending', 'confirmed', 'in_progress'));
