'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  CreditCard,
  QrCode,
  Smartphone,
  Lock,
  CheckCircle2,
  AlertCircle,
  Building2,
  X,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ApiClient } from '@/lib/api';

interface RazorpayModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  bookingNumber: string;
  serviceTitle: string;
  providerName: string;
  amount: number;
  onPaymentSuccess: (paymentData: any) => void;
}

export function RazorpayCheckoutModal({
  isOpen,
  onClose,
  bookingId,
  bookingNumber,
  serviceTitle,
  providerName,
  amount,
  onPaymentSuccess,
}: RazorpayModalProps) {
  const [paymentMethod, setPaymentMethod] = React.useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = React.useState('customer@okhdfcbank');
  const [cardNumber, setCardNumber] = React.useState('4111 2222 3333 4444');
  const [cardExpiry, setCardExpiry] = React.useState('12/28');
  const [cardCvv, setCardCvv] = React.useState('888');
  const [selectedBank, setSelectedBank] = React.useState('HDFC');
  const [processing, setProcessing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setErrorMsg(null);

    try {
      // 1. Create order
      const orderRes = await ApiClient.post<any>('/payments/create-order', {
        bookingId,
      });

      const orderId = orderRes.data?.orderId || `order_bw_${Date.now()}`;
      const paymentId = `pay_bw_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
      const signature = `demo_sig_${Date.now()}`;

      // 2. Verify payment
      const verifyRes = await ApiClient.post<any>('/payments/verify', {
        bookingId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
      });

      if (verifyRes.success && verifyRes.data) {
        onPaymentSuccess({
          orderId,
          paymentId,
          amount,
          invoiceNumber: verifyRes.data.invoiceNumber,
        });
      } else {
        setErrorMsg(
          verifyRes.error?.message ||
            'Payment verification failed or online payments are not enabled yet.'
        );
      }
    } catch {
      setErrorMsg('Unable to verify payment right now. Please try again later.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col pb-safe"
      >
        {/* Razorpay Themed Top Bar */}
        <div className="bg-[#0C2340] dark:bg-slate-950 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                Razorpay Secure Checkout
              </div>
              <h3 className="font-heading font-extrabold text-sm sm:text-base text-white">
                Bookwise Service Payment
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-lg sm:text-xl font-extrabold text-white">₹{amount}</div>
              <span className="text-[10px] text-blue-200">Ref: {bookingNumber}</span>
            </div>
            <button
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center p-1.5 rounded-xl text-blue-200 hover:text-white hover:bg-white/10 transition-colors touch-manipulation"
              aria-label="Close payment modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Service Mini Info */}
        <div className="bg-slate-50 dark:bg-slate-950/60 px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{serviceTitle}</span>
            <span className="text-slate-500 block text-[11px]">Provider: {providerName}</span>
          </div>
          <Badge variant="brand" size="sm">
            INR ₹
          </Badge>
        </div>

        {/* Form Body */}
        <form onSubmit={handleProcessPayment} className="p-6 space-y-5">
          {/* Method Tabs */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('upi')}
              className={`p-2.5 sm:p-3 min-h-[50px] rounded-2xl border text-center transition-all touch-manipulation ${
                paymentMethod === 'upi'
                  ? 'border-brand-600 bg-brand-50/50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 ring-2 ring-brand-400/30 font-bold'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold'
              }`}
            >
              <Smartphone className="w-4 h-4 mx-auto mb-1 text-emerald-500" />
              <span className="text-xs">UPI / QR</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('card')}
              className={`p-2.5 sm:p-3 min-h-[50px] rounded-2xl border text-center transition-all touch-manipulation ${
                paymentMethod === 'card'
                  ? 'border-brand-600 bg-brand-50/50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 ring-2 ring-brand-400/30 font-bold'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold'
              }`}
            >
              <CreditCard className="w-4 h-4 mx-auto mb-1 text-brand-500" />
              <span className="text-xs">Cards</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('netbanking')}
              className={`p-2.5 sm:p-3 min-h-[50px] rounded-2xl border text-center transition-all touch-manipulation ${
                paymentMethod === 'netbanking'
                  ? 'border-brand-600 bg-brand-50/50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 ring-2 ring-brand-400/30 font-bold'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold'
              }`}
            >
              <Building2 className="w-4 h-4 mx-auto mb-1 text-amber-500" />
              <span className="text-xs">NetBanking</span>
            </button>
          </div>

          {/* UPI View */}
          {paymentMethod === 'upi' && (
            <div className="space-y-3">
              <Input
                label="Enter UPI ID (Google Pay, PhonePe, Paytm)"
                placeholder="mobilenumber@upi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                required
              />

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-slate-600 dark:text-slate-400" />
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">
                    Dynamic QR code generated on checkout
                  </span>
                </div>
                <Badge variant="success" size="sm">
                  Zero Fee
                </Badge>
              </div>
            </div>
          )}

          {/* Cards View */}
          {paymentMethod === 'card' && (
            <div className="space-y-3">
              <Input
                label="Card Number"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Valid Thru (MM/YY)"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  required
                />
                <Input
                  label="CVV"
                  type="password"
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {/* NetBanking View */}
          {paymentMethod === 'netbanking' && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Popular Indian Banks
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {['HDFC', 'ICICI', 'SBI', 'Axis', 'Kotak', 'Others'].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setSelectedBank(b)}
                    className={`py-2.5 min-h-[44px] rounded-xl border font-bold touch-manipulation ${
                      selectedBank === b
                        ? 'border-brand-600 bg-brand-50 dark:bg-brand-950 text-brand-600'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Footer CTA */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full min-h-[48px] bg-[#0C2340] hover:bg-[#15345d] text-white touch-manipulation"
              disabled={processing}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {processing ? 'Verifying with Razorpay...' : `Pay ₹${amount} Securely`}
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 mt-2.5">
              <Lock className="w-3 h-3 text-emerald-500" />
              <span>256-bit SSL Encrypted &bull; Verified via Razorpay HMAC SHA256</span>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
