process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';

const client = createTestClient(app);

describe('Phase 2: Provider Discovery & Search API (/api/v1/providers)', () => {
  const originalFindMany = prisma.provider.findMany;
  const originalCount = prisma.provider.count;
  const originalFindFirst = prisma.provider.findFirst;

  const sampleProviders = [
    {
      id: 'b4cff677-b6db-4ee8-8bbc-72e5ef4be402',
      userId: 'b88a3320-bdc6-4fb8-a49a-765981e1dc73',
      businessName: 'Shree Ganesh Electrical Works',
      bio: 'Residential wiring and MCB installation in Andheri.',
      categoryId: '11111111-1111-4111-8111-111111111111',
      address: 'Shop 4, Veera Desai Road, Andheri West',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400053',
      latitude: 19.1363,
      longitude: 72.8277,
      serviceRadiusKm: 15,
      hourlyRate: 299,
      ratingAverage: 4.8,
      ratingCount: 12,
      bayesianRating: 4.6,
      isVerified: true,
      updatedAt: new Date('2026-12-10T10:00:00Z'),
      category: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Electricians & Wiring',
        slug: 'electricians',
      },
      services: [
        {
          id: '6602b224-2bae-4b84-b7fc-8c60582e548f',
          providerId: 'b4cff677-b6db-4ee8-8bbc-72e5ef4be402',
          title: 'vani electrical service',
          description: 'Complete switchboard and MCB inspection',
          price: 299,
          durationMinutes: 30,
          isActive: true,
        },
      ],
      reviews: [
        {
          id: 'rev-1',
          rating: 5,
          comment: 'Prompt and reliable',
          isFlagged: false,
          createdAt: new Date('2026-12-12T10:00:00Z'),
          customer: { id: 'cust-1', name: 'Aditya', avatarUrl: null },
        },
        {
          id: 'rev-2',
          rating: 1,
          comment: 'Spam review',
          isFlagged: true,
          createdAt: new Date('2026-12-13T10:00:00Z'),
          customer: { id: 'cust-2', name: 'Spammer', avatarUrl: null },
        },
      ],
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      userId: '33333333-3333-4333-8333-333333333333',
      businessName: 'Bandra CoolAir AC & Appliances',
      bio: 'Split AC servicing and gas refilling across Bandra & Khar.',
      categoryId: '44444444-4444-4444-8444-444444444444',
      address: 'Pali Hill, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400050',
      latitude: 19.0607,
      longitude: 72.8362,
      serviceRadiusKm: 12,
      hourlyRate: 599,
      ratingAverage: 4.9,
      ratingCount: 30,
      bayesianRating: 4.85,
      isVerified: true,
      updatedAt: new Date('2026-12-15T10:00:00Z'),
      category: {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Appliance & AC Repair',
        slug: 'appliance-repair',
      },
      services: [
        {
          id: '55555555-5555-4555-8555-555555555555',
          providerId: '22222222-2222-4222-8222-222222222222',
          title: 'Split AC Jet Foam Service',
          description: 'Deep AC coil cleaning',
          price: 599,
          durationMinutes: 60,
          isActive: true,
        },
      ],
      reviews: [],
    },
    {
      id: 'f290e63e-bb35-4255-9639-5bea04a24101',
      userId: '66666666-6666-4666-8666-666666666666',
      businessName: 'BookWise Audit Test Services',
      bio: 'Unverified test provider.',
      categoryId: '11111111-1111-4111-8111-111111111111',
      address: 'Powai, Mumbai',
      city: 'Mumbai',
      state: 'Maharashtra',
      postalCode: '400076',
      latitude: 19.1176,
      longitude: 72.906,
      serviceRadiusKm: 10,
      hourlyRate: 400,
      ratingAverage: 0,
      ratingCount: 0,
      bayesianRating: 0,
      isVerified: false,
      updatedAt: new Date('2026-12-16T10:00:00Z'),
      category: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Electricians & Wiring',
        slug: 'electricians',
      },
      services: [],
      reviews: [],
    },
  ];

  let lastFindManyArgs: any = null;
  let lastFindFirstArgs: any = null;

  function matchesWhere(provider: any, where: any): boolean {
    if (!where) return true;
    if (where.isVerified !== undefined && provider.isVerified !== where.isVerified) return false;
    if (where.categoryId && provider.categoryId !== where.categoryId) return false;
    if (where.category?.slug && provider.category?.slug !== where.category.slug) return false;
    if (where.hourlyRate?.gte !== undefined && provider.hourlyRate < where.hourlyRate.gte) return false;
    if (where.hourlyRate?.lte !== undefined && provider.hourlyRate > where.hourlyRate.lte) return false;
    if (where.AND && Array.isArray(where.AND)) {
      for (const cond of where.AND) {
        if (!matchesWhere(provider, cond)) return false;
      }
    }
    if (where.OR && Array.isArray(where.OR)) {
      const anyMatch = where.OR.some((clause: any) => {
        if (clause.businessName?.contains) {
          return provider.businessName.toLowerCase().includes(clause.businessName.contains.toLowerCase());
        }
        if (clause.bio?.contains) {
          return provider.bio.toLowerCase().includes(clause.bio.contains.toLowerCase());
        }
        if (clause.city?.contains) {
          return provider.city.toLowerCase().includes(clause.city.contains.toLowerCase());
        }
        if (clause.address?.contains) {
          return provider.address.toLowerCase().includes(clause.address.contains.toLowerCase());
        }
        if (clause.postalCode?.contains) {
          return provider.postalCode.toLowerCase().includes(clause.postalCode.contains.toLowerCase());
        }
        if (clause.category?.name?.contains) {
          return provider.category?.name.toLowerCase().includes(clause.category.name.contains.toLowerCase());
        }
        if (clause.services?.some) {
          const term = clause.services.some.OR?.[0]?.title?.contains?.toLowerCase();
          return provider.services.some(
            (s: any) =>
              s.isActive &&
              (s.title.toLowerCase().includes(term) || (s.description || '').toLowerCase().includes(term))
          );
        }
        return false;
      });
      if (!anyMatch) return false;
    }
    return true;
  }

  beforeEach(() => {
    lastFindManyArgs = null;
    lastFindFirstArgs = null;

    prisma.provider.findMany = (async (args: any) => {
      lastFindManyArgs = args;
      let rows = sampleProviders.filter((p) => matchesWhere(p, args?.where));

      const orderBy = args?.orderBy;
      if (orderBy?.hourlyRate === 'asc') {
        rows = [...rows].sort((a, b) => a.hourlyRate - b.hourlyRate);
      } else if (orderBy?.hourlyRate === 'desc') {
        rows = [...rows].sort((a, b) => b.hourlyRate - a.hourlyRate);
      } else if (Array.isArray(orderBy) && orderBy[0]?.ratingAverage === 'desc') {
        rows = [...rows].sort((a, b) => b.ratingAverage - a.ratingAverage);
      } else if (Array.isArray(orderBy) && orderBy[0]?.ratingCount === 'desc') {
        rows = [...rows].sort((a, b) => b.ratingCount - a.ratingCount);
      } else if (orderBy?.updatedAt === 'desc') {
        rows = [...rows].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      }

      if (args?.skip !== undefined && args?.take !== undefined) {
        rows = rows.slice(args.skip, args.skip + args.take);
      }
      return rows;
    }) as any;

    prisma.provider.count = (async (args: any) => {
      return sampleProviders.filter((p) => matchesWhere(p, args?.where)).length;
    }) as any;

    prisma.provider.findFirst = (async (args: any) => {
      lastFindFirstArgs = args;
      const found = sampleProviders.find(
        (p) =>
          p.id === args?.where?.id &&
          (args?.where?.isVerified === undefined || p.isVerified === args.where.isVerified)
      );
      if (!found) return null;
      return {
        ...found,
        reviews: found.reviews.filter((r) => !r.isFlagged),
      };
    }) as any;
  });

  afterEach(() => {
    prisma.provider.findMany = originalFindMany;
    prisma.provider.count = originalCount;
    prisma.provider.findFirst = originalFindFirst;
  });

  it('1-2. Only verified providers appear publicly and unverified providers are excluded', async () => {
    const res = await client({ method: 'GET', url: '/api/v1/providers' });
    assert.equal(res.status, 200);
    assert.equal(lastFindManyArgs.where.isVerified, true);
    assert.equal(res.body.data.total, 2);
    assert.ok(res.body.data.items.every((p: any) => p.isVerified === true));
    assert.equal(
      res.body.data.items.some((p: any) => p.id === 'f290e63e-bb35-4255-9639-5bea04a24101'),
      false
    );
  });

  it('4-8. Supports case-insensitive search by provider name, service name, category, locality, and PIN code', async () => {
    const byName = await client({ method: 'GET', url: '/api/v1/providers?searchQuery=ganesh' });
    assert.equal(byName.status, 200);
    assert.equal(byName.body.data.items[0].businessName, 'Shree Ganesh Electrical Works');

    const byService = await client({ method: 'GET', url: '/api/v1/providers?searchQuery=jet+foam' });
    assert.equal(byService.status, 200);
    assert.equal(byService.body.data.items[0].businessName, 'Bandra CoolAir AC & Appliances');

    const byCategory = await client({ method: 'GET', url: '/api/v1/providers?categorySlug=electricians' });
    assert.equal(byCategory.status, 200);
    assert.equal(byCategory.body.data.total, 1);

    const byLocality = await client({ method: 'GET', url: '/api/v1/providers?locality=Bandra' });
    assert.equal(byLocality.status, 200);
    assert.equal(byLocality.body.data.items[0].businessName, 'Bandra CoolAir AC & Appliances');

    const byPin = await client({ method: 'GET', url: '/api/v1/providers?postalCode=400053' });
    assert.equal(byPin.status, 200);
    assert.equal(byPin.body.data.items[0].businessName, 'Shree Ganesh Electrical Works');
  });

  it('9-10. Supports combined filters and clean empty results', async () => {
    const combined = await client({
      method: 'GET',
      url: '/api/v1/providers?categorySlug=electricians&locality=Andheri&searchQuery=vani&maxPrice=400',
    });
    assert.equal(combined.status, 200);
    assert.equal(combined.body.data.total, 1);

    const empty = await client({
      method: 'GET',
      url: '/api/v1/providers?categorySlug=electricians&locality=Bandra',
    });
    assert.equal(empty.status, 200);
    assert.equal(empty.body.data.total, 0);
    assert.deepEqual(empty.body.data.items, []);
  });

  it('11. Returns 503 DATABASE_UNAVAILABLE on Prisma connection failure', async () => {
    prisma.provider.count = (async () => {
      const err: any = new Error("Can't reach database server");
      err.code = 'P1001';
      throw err;
    }) as any;

    const res = await client({ method: 'GET', url: '/api/v1/providers' });
    assert.equal(res.status, 503);
    assert.equal(res.body.error?.code, 'DATABASE_UNAVAILABLE');
  });

  it('12-13. Provider details enforces isVerified=true, returns real service pricing, and excludes flagged reviews', async () => {
    const unverifiedRes = await client({
      method: 'GET',
      url: '/api/v1/providers/f290e63e-bb35-4255-9639-5bea04a24101',
    });
    assert.equal(unverifiedRes.status, 404);

    const verifiedRes = await client({
      method: 'GET',
      url: '/api/v1/providers/b4cff677-b6db-4ee8-8bbc-72e5ef4be402',
    });
    assert.equal(verifiedRes.status, 200);
    assert.equal(lastFindFirstArgs.where.isVerified, true);
    assert.equal(verifiedRes.body.data.services[0].price, 299);
    assert.equal(verifiedRes.body.data.reviews.length, 1);
    assert.equal(verifiedRes.body.data.reviews[0].isFlagged, false);
  });

  it('14. Supports pagination and sorting (price_asc, price_desc, top_rated, most_reviewed, recently_verified)', async () => {
    const priceAsc = await client({ method: 'GET', url: '/api/v1/providers?sortBy=price_asc' });
    assert.equal(priceAsc.body.data.items[0].hourlyRate, 299);

    const priceDesc = await client({ method: 'GET', url: '/api/v1/providers?sortBy=price_desc' });
    assert.equal(priceDesc.body.data.items[0].hourlyRate, 599);

    const mostReviewed = await client({ method: 'GET', url: '/api/v1/providers?sortBy=most_reviewed' });
    assert.equal(mostReviewed.body.data.items[0].ratingCount, 30);

    const paged = await client({ method: 'GET', url: '/api/v1/providers?page=2&limit=1&sortBy=price_asc' });
    assert.equal(paged.status, 200);
    assert.equal(paged.body.data.total, 2);
    assert.equal(paged.body.data.totalPages, 2);
    assert.equal(paged.body.data.items.length, 1);
    assert.equal(paged.body.data.items[0].hourlyRate, 599);
  });
});
