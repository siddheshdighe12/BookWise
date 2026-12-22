# Bookwise — "Trusted help, right in your neighbourhood."

Production-grade, animated local service booking platform tailored for Mumbai, India. Customers discover nearby vetted service providers (electricians, plumbers, home tutors, tailors, tiffin services, carpenters, appliance technicians, and cleaning specialists), book time slots with zero double-booking protection, pay securely via UPI/Razorpay, chat in real-time, and read verified reviews.

---

## 🏙️ Mumbai City Coverage & Architecture

Bookwise is architected around a single source of truth for city configuration (`CITY_CONFIG` in `packages/shared/src/config/city.ts`). The platform currently serves **18 major localities across Mumbai and MMR**:

- **Western Suburbs:** Andheri (West & East), Bandra (West & East), Juhu, Goregaon, Malad, Kandivali, Borivali
- **South Mumbai & Central:** Dadar, Worli, Lower Parel, Colaba
- **Eastern & Central Suburbs:** Powai (Hiranandani), Chembur, Ghatkopar, Mulund
- **Thane & Navi Mumbai:** Thane City, Vashi, Nerul

```typescript
// packages/shared/src/config/city.ts
export const CITY_CONFIG: CityConfig = {
  name: 'Mumbai',
  state: 'Maharashtra',
  stateCode: 'MH',
  gstStateCode: '27',
  center: { lat: 19.0760, lng: 72.8777 },
  defaultZoom: 11,
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  currencySymbol: '₹',
  areas: [ /* 18 Mumbai localities with exact coordinates and PINs */ ],
};
```

---

## 🏗️ Architecture Overview

```mermaid
graph TD
    Client["Next.js 14 Frontend<br/>(Tailwind, Framer Motion, GSAP, Leaflet)"]
    API["Express 4 REST + Socket.io Server<br/>(TypeScript, Zod, JWT)"]
    DB[("PostgreSQL 16 + PostGIS<br/>(15 Normalized Tables, GiST Exclusion)")]
    Redis[("Redis 7<br/>(BullMQ Delayed Jobs, Slot Holds, PubSub)")]
    Razorpay["Razorpay Gateway<br/>(UPI Escrow, Webhooks, HMAC SHA-256)"]

    Client -->|HTTP REST /api/v1| API
    Client -->|WebSocket /chat, /bookings| API
    API -->|Prisma ORM & Raw PostGIS SQL| DB
    API -->|10m Slot Hold / BullMQ| Redis
    API -->|Order & Signature Verification| Razorpay
    Razorpay -->|Authoritative Webhooks| API
```

---

## 🎨 Visual Identity & "Crazy" Motion Engine

Bookwise combines a bold, modern visual identity with responsive physics-based micro-interactions:
- **Design Tokens**: Indigo Primary (`#4F46E5`), Amber Accent (`#F59E0B`), Sora (Headings), Plus Jakarta Sans (Body).
- **Hero Letter-by-Letter Live Typing**: Each letter staggers in with translateY, blur, and opacity; the word *"neighbourhood."* features a sliced gradient background clip mapped across characters with a final bouncing punctuation pop.
- **Photo Category Cards**: Full-bleed background photography with multi-layer WCAG AA contrast scrims, glassmorphic icon chips, 3D mouse-tracking tilt, and ambient category glow.
- **Slot Conflict Shake**: Spring-based conflict shake animation when tapping an unavailable or locked slot.
- **Canvas Confetti Burst**: GPU canvas confetti particles triggered upon booking completion.
- **Autoplay Accessibility (WCAG 2.2.2)**: Accessible Pause/Play controls for the `TestimonialCarousel` and `InfiniteMarquee`.
- **Prefers-Reduced-Motion**: Complete CSS overrides respecting operating system motion reduction preferences.

> Detailed design tokens and animation constants: [docs/design-system.md](file:///d:/projects/Bookwise/docs/design-system.md)  
> Image licenses and photographic attribution: [CREDITS.md](file:///d:/projects/Bookwise/CREDITS.md)

---

## 📁 Monorepo Structure

```text
bookwise/
├── apps/
│   ├── api/                 # Express 4 + TypeScript + Prisma Modular Monolith
│   │   ├── prisma/          # schema.prisma, custom_extensions.sql, seed.ts
│   │   ├── src/             # modules/ (auth, providers, bookings, etc.)
│   │   └── Dockerfile
│   └── web/                 # Next.js 14 App Router + Tailwind CSS + Framer Motion
│       ├── src/app/         # App router pages, layouts, globals.css
│       ├── src/components/  # UI components, photo cards, animation primitives
│       ├── e2e/             # Playwright end-to-end booking flow test
│       └── Dockerfile
├── packages/
│   └── shared/              # Shared Zod schemas, TypeScript types, city config, and enums
├── docs/                    # Architecture diagrams, decisions, design system spec
├── CREDITS.md               # Asset licenses, Unsplash image source links
├── docker-compose.yml       # PostGIS 16, Redis 7, API, and Web orchestration
├── .env.example             # Comprehensive environment variable template
└── package.json             # Root npm workspaces configuration
```

---

## ⚙️ Quickstart & Setup

### 1. Prerequisites
- Node.js >= 20.x
- Docker & Docker Compose (or local PostgreSQL 16 with PostGIS & Redis 7)

### 2. Environment Variables
```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

### 3. Start Database & Redis via Docker
```bash
docker compose up -d postgres redis
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Build Shared Package & Generate Prisma Client
```bash
npm run build:shared
npm run db:generate
```

### 6. Run Database Migrations & Seed Mumbai Providers
```bash
npm run db:migrate
npm run db:seed
```

### 7. Run Development Servers
- **Web App** (Next.js on `http://localhost:3000`):
  ```bash
  npm run dev:web
  ```
- **API Server** (Express on `http://localhost:5000`):
  ```bash
  npm run dev:api
  ```

---

## 🧪 Automated Testing Suite

Bookwise includes a comprehensive automated test suite spanning unit algorithms, concurrency race conditions, visual smoke tests, and Playwright E2E flows:

```bash
# 1. 50-Request Concurrency & GiST Exclusion Conflict Test
npx tsx apps/api/src/modules/bookings/bookings-concurrency.test.ts

# 2. Visual Smoke & WCAG AA Contrast Test
npx tsx apps/web/src/tests/visual-smoke.test.ts

# 3. Analytics & 18% GST Reconciliation Test
npx tsx apps/api/src/modules/analytics/analytics.engine.test.ts

# 4. Razorpay HMAC Payments & Webhook Verification Test
npx tsx apps/api/src/modules/payments/payments.engine.test.ts

# 5. Bayesian Ratings & Anti-Fraud Review Test
npx tsx apps/api/src/modules/reviews/reviews-anti-fraud.engine.test.ts

# 6. Provider Availability & Schedule Rules Test
npx tsx apps/api/src/modules/providers/availability.engine.test.ts

# 7. Chat, Push Notifications & 2-Hour Reminders Test
npx tsx apps/api/src/modules/chat/chat-notifications.engine.test.ts
```

---

## 👥 Demo Environment

Bookwise includes seeded demo data for local development and testing.

Demo login credentials are intentionally not published in this repository. Contact the project maintainer for demo access.
---

## 🛡️ Key Architectural Guarantees

1. **PostgreSQL GiST Exclusion Constraint**: Guarantees zero double-booking at the database engine level via `EXCLUDE USING gist (provider_id WITH =, tstzrange(start_ts, end_ts) WITH &&)`.
2. **Bayesian Weighted Average Rating**: Small-sample providers cannot manipulate top ranking with a single 5-star review ($v/(v+m) \cdot R + m/(v+m) \cdot C$).
3. **Razorpay Webhooks as Authoritative Truth**: Signature verification with timing-safe HMAC SHA-256 prevents client drop-off discrepancies.
4. **PostGIS Geo Engine**: Millisecond proximity queries across Mumbai localities using `ST_DWithin` and spatial indexing.
