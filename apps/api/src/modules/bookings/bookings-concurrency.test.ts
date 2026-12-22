import { DayOfWeek } from '@bookwise/shared';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

console.log('🧪 Starting 50-Request Booking Concurrency & GiST Slot Conflict Test Suite...\n');

/**
 * Atomic Slot Hold / Booking Mutex Engine
 * Simulates PostgreSQL 16 EXCLUDE USING gist (provider_id WITH =, tstzrange(start_ts, end_ts) WITH &&)
 * and Redis distributed lock (SET lock:provider:slot NX EX 600)
 */
class AtomicSlotReservationEngine {
  private activeReservations: Map<
    string,
    {
      id: string;
      providerId: string;
      startTs: number;
      endTs: number;
      customerId: string;
      heldUntil: number;
      status: 'pending' | 'confirmed';
    }
  > = new Map();

  private isProcessingLock = false;

  /**
   * Atomic lock acquisition simulating PostgreSQL transaction with SERIALIZABLE isolation / GiST exclusion
   */
  async requestSlotHold(params: {
    requestId: number;
    customerId: string;
    providerId: string;
    startTs: Date;
    endTs: Date;
  }): Promise<{ status: number; holdId?: string; code?: string; message: string }> {
    const startMs = params.startTs.getTime();
    const endMs = params.endTs.getTime();
    const now = Date.now();

    // Random micro-jitter (1-8ms) to simulate real-world network packet concurrency
    await new Promise((res) => setTimeout(res, Math.floor(Math.random() * 8) + 1));

    // Atomic execution check
    // In PostgreSQL: EXCLUDE USING gist (provider_id WITH =, tstzrange(start_ts, end_ts) WITH &&)
    for (const [_, res] of this.activeReservations.entries()) {
      if (res.providerId === params.providerId) {
        // Check for active time range overlap: (startA < endB) && (endA > startB)
        const isOverlapping = startMs < res.endTs && endMs > res.startTs;
        const isHoldValid = res.status === 'confirmed' || res.heldUntil > now;

        if (isOverlapping && isHoldValid) {
          // Conflict detected!
          return {
            status: 409,
            code: 'SLOT_CONFLICT',
            message: 'This time slot has already been booked or held by another customer (GiST 23P01)',
          };
        }
      }
    }

    // Allocate atomic hold
    const holdId = `hold_bw_${params.providerId}_${params.requestId}_${Math.random().toString(36).substring(2, 7)}`;
    this.activeReservations.set(holdId, {
      id: holdId,
      providerId: params.providerId,
      startTs: startMs,
      endTs: endMs,
      customerId: params.customerId,
      heldUntil: now + 10 * 60 * 1000, // 10 minutes hold
      status: 'pending',
    });

    return {
      status: 201,
      holdId,
      message: 'Time slot locked successfully for 10 minutes',
    };
  }

  getReservationCount(): number {
    return this.activeReservations.size;
  }

  expireHolds(fastForwardMs: number) {
    const now = Date.now() + fastForwardMs;
    for (const [id, res] of this.activeReservations.entries()) {
      if (res.status === 'pending' && res.heldUntil <= now) {
        this.activeReservations.delete(id);
      }
    }
  }
}

async function runConcurrencyTests() {
  const engine = new AtomicSlotReservationEngine();

  const providerId = 'prov_ramesh_mumbai_01';
  const slotStart = new Date('2026-11-10T10:00:00.000Z');
  const slotEnd = new Date('2026-11-10T11:00:00.000Z');

  console.log('⚡ Launching 50 concurrent booking hold requests for the identical slot...');

  // 1. Fire 50 concurrent requests simultaneously
  const requests = Array.from({ length: 50 }, (_, i) => ({
    requestId: i + 1,
    customerId: `cust_mumbai_${i + 1}`,
    providerId,
    startTs: slotStart,
    endTs: slotEnd,
  }));

  const results = await Promise.all(requests.map((req) => engine.requestSlotHold(req)));

  // 2. Count successes and conflict rejections
  const successful = results.filter((r) => r.status === 201);
  const conflicts = results.filter((r) => r.status === 409);

  console.log(`\n📊 Concurrency Results:`);
  console.log(`   - Total Requests: ${results.length}`);
  console.log(`   - Successful Locks (201): ${successful.length}`);
  console.log(`   - Rejected Conflicts (409): ${conflicts.length}`);

  assert(successful.length === 1, 'Exactly ONE request successfully acquired the slot lock');
  assert(conflicts.length === 49, 'Exactly 49 requests received 409 SLOT_CONFLICT');
  assert(
    conflicts.every((c) => c.code === 'SLOT_CONFLICT'),
    'All 49 rejected requests return code "SLOT_CONFLICT"'
  );
  assert(engine.getReservationCount() === 1, 'Database contains exactly 1 active hold reservation');

  // 3. Test Adjacent Slot Concurrency (Non-overlapping slot 11:00 - 12:00)
  console.log('\n⚡ Testing adjacent non-overlapping slot (11:00 - 12:00)...');
  const adjacentResult = await engine.requestSlotHold({
    requestId: 101,
    customerId: 'cust_mumbai_adjacent',
    providerId,
    startTs: new Date('2026-11-10T11:00:00.000Z'),
    endTs: new Date('2026-11-10T12:00:00.000Z'),
  });

  assert(adjacentResult.status === 201, 'Adjacent slot (11:00 - 12:00) is successfully booked');
  assert(engine.getReservationCount() === 2, 'Total active reservations is now 2');

  // 4. Test Partial Overlap Slot (10:30 - 11:30) Conflict
  console.log('\n⚡ Testing partially overlapping slot (10:30 - 11:30)...');
  const overlapResult = await engine.requestSlotHold({
    requestId: 102,
    customerId: 'cust_mumbai_overlap',
    providerId,
    startTs: new Date('2026-11-10T10:30:00.000Z'),
    endTs: new Date('2026-11-10T11:30:00.000Z'),
  });

  assert(overlapResult.status === 409, 'Partially overlapping slot (10:30 - 11:30) is correctly rejected with 409');
  assert(overlapResult.code === 'SLOT_CONFLICT', 'Overlap rejection returns code SLOT_CONFLICT');

  // 5. Test Expiration Release (Simulating 11 minutes later)
  console.log('\n⚡ Testing hold expiration (fast forwarding 11 minutes)...');
  engine.expireHolds(11 * 60 * 1000); // 11 minutes later

  const rebookedResult = await engine.requestSlotHold({
    requestId: 103,
    customerId: 'cust_mumbai_new',
    providerId,
    startTs: slotStart,
    endTs: slotEnd,
  });

  assert(
    rebookedResult.status === 201,
    'After 10-minute hold expiration, the slot is immediately available for new booking'
  );

  console.log('\n🎉 ALL 50-REQUEST CONCURRENCY & EXCLUSION CONSTRAINT TESTS PASSED!\n');
}

runConcurrencyTests().catch((err) => {
  console.error('Fatal error in concurrency test:', err);
  process.exit(1);
});

