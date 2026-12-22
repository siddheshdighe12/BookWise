# Bookwise Architecture & Design Decisions

## System Architecture Diagram

```mermaid
graph TD
    Client["Next.js 14 Frontend<br/>(Tailwind, Framer Motion, Leaflet)"]
    API["Express 4 REST + Socket.io Server<br/>(TypeScript, Zod, JWT)"]
    DB[("PostgreSQL 16 + PostGIS<br/>(15 Tables, GiST Indexes, Constraints)")]
    Redis[("Redis 7<br/>(BullMQ Delayed Jobs, Slot Holds, PubSub)")]
    Razorpay["Razorpay Gateway<br/>(Test Mode, UPI, Webhooks)"]

    Client -->|HTTP REST /api/v1| API
    Client -->|WebSocket /chat, /bookings| API
    API -->|Prisma ORM & Raw PostGIS SQL| DB
    API -->|10m Slot Hold / BullMQ| Redis
    API -->|Order & Signature Verification| Razorpay
    Razorpay -->|Webhook Callbacks| API
```

## Key Technical Decisions & Justifications

### 1. PostgreSQL GiST Exclusion Constraint vs. Application-Level Locking
- **The Problem:** In local service bookings, double-booking is a catastrophic user experience. Distributed locks or `SELECT FOR UPDATE` suffer from race conditions under network latency or server restarts.
- **The Solution:** We enforce atomic double-booking prevention in the database engine itself using PostgreSQL's `btree_gist` and `tstzrange`:
  ```sql
  ALTER TABLE "bookings" 
  ADD CONSTRAINT "no_overlapping_bookings" 
  EXCLUDE USING gist (
    provider_id WITH =,
    tstzrange(start_ts, end_ts) WITH &&
  ) 
  WHERE (status IN ('pending', 'confirmed', 'in_progress'));
  ```
- **Result:** Even if 100 concurrent requests hit the API simultaneously, the PostgreSQL storage engine strictly accepts the first transaction and throws violation `23P01` for the rest, which our API translates into an instantaneous friendly error: `"This time slot has already been booked"`.

### 2. Bayesian Average Rating Calculation
- **The Problem:** A provider with one 5-star review (5.0 average) should not rank above a veteran provider with 120 reviews and a 4.9 average.
- **The Solution:** We calculate a Bayesian weighted score:
  $$\text{Score} = \frac{v}{v + m} \cdot R + \frac{m}{v + m} \cdot C$$
  where:
  - $R$ = Provider's arithmetic average rating
  - $v$ = Provider's total review count
  - $m$ = Minimum threshold of reviews needed to establish confidence (set to 3)
  - $C$ = Mean rating across the entire marketplace platform (set to 4.5)
- **Result:** New providers begin stabilized around the platform mean and organically earn higher placement as they accumulate verified reviews.

### 3. Razorpay Webhooks as Source of Truth
- **The Problem:** Browser drops, tab closures, and UPI app switching can prevent client-side redirect callbacks from reaching the frontend.
- **The Solution:** Webhook signatures (`X-Razorpay-Signature`) are verified server-side with HMAC SHA256 and treated as the authoritative state-machine transition trigger.

### 4. PostGIS Spatial Indexing
- High-efficiency `ST_DWithin` queries using GiST spatial indexes allow lightning-fast "find providers within 15 km" queries without expensive Euclidean math in application memory.
