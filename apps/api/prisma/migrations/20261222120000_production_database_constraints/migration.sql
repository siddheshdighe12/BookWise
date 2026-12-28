-- Production Database Integrity, Geospatial PostGIS & Booking Exclusion Constraints
-- Safe to run on Neon PostgreSQL after 20261116135329_init without dropping any existing data.

-- 1. Enable required PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Add PostGIS geometry(Point, 4326) location column on providers and backfill safely
ALTER TABLE "providers"
ADD COLUMN IF NOT EXISTS "location" geometry(Point, 4326);

UPDATE "providers"
SET "location" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)
WHERE "location" IS NULL
  AND "latitude" IS NOT NULL
  AND "longitude" IS NOT NULL;

CREATE OR REPLACE FUNCTION sync_provider_location()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW."latitude" IS NOT NULL AND NEW."longitude" IS NOT NULL THEN
    NEW."location" := ST_SetSRID(ST_MakePoint(NEW."longitude", NEW."latitude"), 4326);
  ELSE
    NEW."location" := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_provider_location ON "providers";
CREATE TRIGGER trg_sync_provider_location
BEFORE INSERT OR UPDATE OF "latitude", "longitude" ON "providers"
FOR EACH ROW
EXECUTE FUNCTION sync_provider_location();

CREATE INDEX IF NOT EXISTS "providers_location_gist_idx"
ON "providers" USING GIST ("location");

-- 3. Enforce valid booking time range ("endTs" strictly after "startTs")
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'bookings_valid_time_range'
      AND conrelid = 'bookings'::regclass
  ) THEN
    ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_valid_time_range"
    CHECK ("endTs" > "startTs");
  END IF;
END $$;

-- 4. Enforce non-overlapping active bookings (confirmed or in_progress) per provider.
-- Note: "startTs" and "endTs" are Prisma TIMESTAMP(3) without time zone storing UTC,
-- so tsrange("startTs", "endTs", '[)') is IMMUTABLE and permits adjacent back-to-back slots.
-- Cancelled, completed, expired, and rejected bookings do not block future slots.
-- Pending hold expiration uses heldUntil > NOW() inside transactional advisory-locked queries
-- rather than NOW() in an index predicate (which PostgreSQL forbids as non-immutable).
ALTER TABLE "bookings"
DROP CONSTRAINT IF EXISTS "no_overlapping_bookings";

ALTER TABLE "bookings"
ADD CONSTRAINT "no_overlapping_bookings"
EXCLUDE USING gist (
  "providerId" WITH =,
  tsrange("startTs", "endTs", '[)') WITH &&
)
WHERE ("status" IN ('confirmed', 'in_progress'));

-- 5. Partial supporting index for fast active pending-hold conflict checks
CREATE INDEX IF NOT EXISTS "bookings_pending_held_until_idx"
ON "bookings" ("providerId", "startTs", "endTs", "heldUntil")
WHERE ("status" = 'pending');
