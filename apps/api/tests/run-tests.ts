process.env.NODE_ENV = 'test';
import path from 'path';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';

const rootDir = path.resolve(__dirname, '../../..');

const testSuites: Record<string, string[]> = {
  unit: [
    path.join(rootDir, 'apps/api/tests/unit/validation-schemas.unit.test.ts'),
    path.join(rootDir, 'apps/api/tests/unit/auth-service.unit.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/analytics/analytics.engine.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/providers/availability.engine.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/payments/payments.engine.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/reviews/reviews-anti-fraud.engine.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/chat/chat-notifications.engine.test.ts'),
  ],
  security: [
    path.join(rootDir, 'apps/api/tests/security/auth-security.test.ts'),
    path.join(rootDir, 'apps/api/tests/security/authorization-rbac.test.ts'),
    path.join(rootDir, 'apps/api/tests/security/idor-security.test.ts'),
    path.join(rootDir, 'apps/api/tests/security/injection-sanitization.test.ts'),
    path.join(rootDir, 'apps/api/tests/security/production-hardening.test.ts'),
  ],
  api: [
    path.join(rootDir, 'apps/api/tests/api/public-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/auth-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/providers-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/bookings-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/payments-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/reviews-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/chat-notifications-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/admin-api.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/cancellation-pipeline.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/provider-reschedule.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/provider-experience.test.ts'),
    path.join(rootDir, 'apps/api/tests/api/provider-photo-upload.test.ts'),
  ],
  integration: [
    path.join(rootDir, 'apps/api/tests/integration/database-integrity.test.ts'),
    path.join(rootDir, 'apps/api/tests/integration/token-rotation-concurrency.test.ts'),
    path.join(rootDir, 'apps/api/tests/integration/booking-concurrency-routes.test.ts'),
    path.join(rootDir, 'apps/api/src/modules/bookings/bookings-concurrency.test.ts'),
  ],
};

const target = (process.argv[2] || 'all').toLowerCase();

let filesToRun: string[] = [];

if (target === 'all' || target === 'coverage') {
  filesToRun = [
    ...testSuites.unit,
    ...testSuites.security,
    ...testSuites.api,
    ...testSuites.integration,
  ];
} else if (testSuites[target]) {
  filesToRun = testSuites[target];
} else {
  console.error(`Unknown test target: "${target}". Expected one of: unit, security, api, integration, coverage, all`);
  process.exit(1);
}

const startTime = Date.now();
console.log(`\n======================================================================`);
console.log(`🛡️  BOOKWISE BACKEND TEST SUITE: [${target.toUpperCase()}]`);
console.log(`📁 Test Files: ${filesToRun.length} files targeted`);
console.log(`🌍 Execution Sandbox Mode: In-Memory / Zero Network Outbound`);
console.log(`======================================================================\n`);

let failedCount = 0;
let passedCount = 0;

const testStream = run({
  files: filesToRun,
  forceExit: true,
});

testStream.on('test:pass', () => {
  passedCount++;
});

testStream.on('test:fail', () => {
  failedCount++;
  process.exitCode = 1;
});

testStream.compose(new (spec as any)()).pipe(process.stdout);

testStream.on('end', () => {
  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n======================================================================`);
  if (failedCount > 0) {
    console.log(`❌ TEST RUN FAILED: ${failedCount} failures, ${passedCount} passed (${duration}s)`);
    process.exit(1);
  } else {
    console.log(`✅ TEST RUN COMPLETED SUCCESSFULLY: ${passedCount} assertions passed (${duration}s)`);
    if (target === 'coverage') {
      console.log(`\n📊 COVERAGE NOTE: Run with a V8/c8 coverage collector (e.g. \`npx c8 npm run test --workspace=apps/api\`) to compute line/branch metrics.`);
    }
    process.exit(0);
  }
});
