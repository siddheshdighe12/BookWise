import { computeDayAvailability, timeToMinutes, minutesToTime, createSlotDateTime } from './availability.engine';
import { DayOfWeek } from '@bookwise/shared';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

console.log('🧪 Starting Availability Engine Test Suite...\n');

// 1. timeToMinutes and minutesToTime conversions
assert(timeToMinutes('09:00') === 540, 'timeToMinutes("09:00") === 540');
assert(timeToMinutes('18:30') === 1110, 'timeToMinutes("18:30") === 1110');
assert(minutesToTime(540) === '09:00', 'minutesToTime(540) === "09:00"');
assert(minutesToTime(1110) === '18:30', 'minutesToTime(1110) === "18:30"');

// Mock data: Monday 2026-11-02 (2026-11-02 is a Monday)
const mockRules = [
  {
    dayOfWeek: DayOfWeek.MONDAY,
    startTime: '09:00',
    endTime: '13:00',
    slotDurationMinutes: 60,
    isActive: true,
  },
  {
    dayOfWeek: DayOfWeek.TUESDAY,
    startTime: '10:00',
    endTime: '18:00',
    slotDurationMinutes: 60,
    isActive: true,
  },
];

// Test Case 2: Standard available day with 4 slots (09-10, 10-11, 11-12, 12-13)
const result1 = computeDayAvailability({
  date: '2026-11-02', // Monday
  durationMinutes: 60,
  rules: mockRules,
  exceptions: [],
  bookings: [],
  currentTime: new Date('2026-11-01T00:00:00Z'), // Past
});

assert(result1.isOpen === true, 'Provider is open on Monday');
assert(result1.dayOfWeek === DayOfWeek.MONDAY, 'Day of week correctly detected as MONDAY');
assert(result1.slots.length === 4, 'Generates exactly 4 one-hour slots between 09:00 and 13:00');
assert(result1.slots.every((s) => s.isAvailable), 'All slots available when no bookings exist');

// Test Case 3: Booking conflict
const bookingStart = createSlotDateTime('2026-11-02', '10:00');
const bookingEnd = createSlotDateTime('2026-11-02', '11:00');

const result2 = computeDayAvailability({
  date: '2026-11-02',
  durationMinutes: 60,
  rules: mockRules,
  exceptions: [],
  bookings: [
    {
      startTs: bookingStart,
      endTs: bookingEnd,
      status: 'confirmed',
    },
  ],
  currentTime: new Date('2026-11-01T00:00:00Z'),
});

assert(result2.slots[0].startTime === '09:00' && result2.slots[0].isAvailable === true, '09:00 slot is available');
assert(
  result2.slots[1].startTime === '10:00' && result2.slots[1].isAvailable === false && result2.slots[1].reason === 'Already booked',
  '10:00 slot is marked unavailable due to confirmed booking'
);
assert(result2.slots[2].startTime === '11:00' && result2.slots[2].isAvailable === true, '11:00 slot is available');

// Test Case 4: Day-off Exception (holiday/leave)
const result3 = computeDayAvailability({
  date: '2026-11-02',
  durationMinutes: 60,
  rules: mockRules,
  exceptions: [
    {
      date: '2026-11-02',
      isAvailable: false,
      reason: 'Diwali Festival Holiday',
    },
  ],
  bookings: [],
  currentTime: new Date('2026-11-01T00:00:00Z'),
});

assert(result3.isOpen === false, 'Provider is closed when exception has isAvailable=false');
assert(result3.slots.length === 0, 'No slots returned for closed day');
assert(result3.reason === 'Diwali Festival Holiday', 'Custom exception reason preserved');

// Test Case 5: Day with no rule (e.g., Sunday 2026-11-01)
const result4 = computeDayAvailability({
  date: '2026-11-01', // Sunday
  durationMinutes: 60,
  rules: mockRules,
  exceptions: [],
  bookings: [],
  currentTime: new Date('2026-10-31T00:00:00Z'),
});

assert(result4.isOpen === false, 'Closed on day with no active rule (Sunday)');

console.log('\n🎉 ALL AVAILABILITY ENGINE UNIT TESTS PASSED SUCCESSFULLY!\n');
