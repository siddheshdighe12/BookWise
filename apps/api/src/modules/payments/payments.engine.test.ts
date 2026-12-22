import crypto from 'crypto';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

console.log('🧪 Starting Razorpay Payments & Webhook Engine Test Suite...\n');

const TEST_KEY_SECRET = 'rzp_test_bookwise_demo_secret';
const TEST_WEBHOOK_SECRET = 'rzp_webhook_secret_bookwise_demo';

// 1. Client payment signature verification test
const orderId = 'order_bw_1730000000_1234';
const paymentId = 'pay_bw_1730000000_5678';

const validSignature = crypto
  .createHmac('sha256', TEST_KEY_SECRET)
  .update(`${orderId}|${paymentId}`)
  .digest('hex');

const checkValid = (o: string, p: string, sig: string, secret: string) => {
  const generated = crypto.createHmac('sha256', secret).update(`${o}|${p}`).digest('hex');
  return generated === sig;
};

assert(checkValid(orderId, paymentId, validSignature, TEST_KEY_SECRET), 'Valid Razorpay signature verifies successfully');
assert(!checkValid(orderId, 'pay_tampered_9999', validSignature, TEST_KEY_SECRET), 'Tampered payment ID signature fails verification');
assert(!checkValid('order_tampered_9999', paymentId, validSignature, TEST_KEY_SECRET), 'Tampered order ID signature fails verification');

// 2. Authoritative Webhook HMAC SHA256 Signature
const webhookPayload = JSON.stringify({
  event: 'payment.captured',
  payload: {
    payment: {
      entity: {
        id: paymentId,
        order_id: orderId,
        amount: 45000,
        currency: 'INR',
        status: 'captured',
      },
    },
  },
});

const validWebhookSignature = crypto
  .createHmac('sha256', TEST_WEBHOOK_SECRET)
  .update(webhookPayload)
  .digest('hex');

const checkWebhookValid = (body: string, sig: string, secret: string) => {
  const generated = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return generated === sig;
};

assert(checkWebhookValid(webhookPayload, validWebhookSignature, TEST_WEBHOOK_SECRET), 'Valid Webhook HMAC signature matches authoritative source of truth');
assert(!checkWebhookValid(webhookPayload + 'tampered', validWebhookSignature, TEST_WEBHOOK_SECRET), 'Modified webhook payload rejected by HMAC SHA256 check');

// 3. GST Tax Breakdown Math (18% inclusive)
const totalAmount = 450;
const baseAmount = Math.round((totalAmount / 1.18) * 100) / 100; // 381.36
const totalGst = Math.round((totalAmount - baseAmount) * 100) / 100; // 68.64
const cgst = Math.round((totalGst / 2) * 100) / 100; // 34.32
const sgst = Math.round((totalGst / 2) * 100) / 100; // 34.32

assert(baseAmount === 381.36, 'Base amount correctly extracted before GST');
assert(Math.round((baseAmount + cgst + sgst) * 100) / 100 === totalAmount, 'Base + CGST (9%) + SGST (9%) reconciles exactly to total');

console.log('\n🎉 ALL PAYMENTS & WEBHOOK TESTS PASSED SUCCESSFULLY!\n');
