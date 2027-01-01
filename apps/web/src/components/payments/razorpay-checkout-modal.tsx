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

  // Live Razorpay checkout.js integration is not yet implemented; never allow client-side
  // fake payment submission even if a public env var is flipped.
  const onlinePaymentsEnabled = false;

  if (!isOpen) return null;

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(
      'Online payments are not active yet. Please pay the provider directly at the time of service.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E1624]/75 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-2xl sm:rounded-3xl shadow-elevation-2 overflow-hidden flex flex-col pb-safe"
      >
        {/* Top Bar */}
        <div className="bg-[#17243A] text-[#F8F6F1] p-4 sm:p-5 flex items-center justify-between border-b border-[#233B5D]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#E9A23B]/20 border border-[#E9A23B]/40 flex items-center justify-center text-[#E9A23B] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#E9A23B]">
                Razorpay Secure Checkout
              </div>
              <h3 className="font-heading font-bold text-sm sm:text-base text-white">
                BookWise Service Payment
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right tabular-nums">
              <div className="text-lg sm:text-xl font-extrabold text-white">₹{amount}</div>
              <span className="text-[10px] text-[#CBD5E1]">Ref: {bookingNumber}</span>
            </div>
            <button
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center p-1.5 rounded-xl text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors touch-manipulation"
              aria-label="Close payment modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Service Mini Info */}
        <div className="bg-[#F8F6F1] dark:bg-[#0E1624] px-5 py-3 border-b border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">{serviceTitle}</span>
            <span className="text-[#64748B] dark:text-[#82978A] block text-[11px]">Provider: {providerName}</span>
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
                  ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] font-bold'
                  : 'border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A] font-semibold'
              }`}
            >
              <Smartphone className="w-4 h-4 mx-auto mb-1 text-[#25845A]" />
              <span className="text-xs">UPI / QR</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('card')}
              className={`p-2.5 sm:p-3 min-h-[50px] rounded-2xl border text-center transition-all touch-manipulation ${
                paymentMethod === 'card'
                  ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] font-bold'
                  : 'border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A] font-semibold'
              }`}
            >
              <CreditCard className="w-4 h-4 mx-auto mb-1 text-[#17243A] dark:text-[#E9A23B]" />
              <span className="text-xs">Cards</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('netbanking')}
              className={`p-2.5 sm:p-3 min-h-[50px] rounded-2xl border text-center transition-all touch-manipulation ${
                paymentMethod === 'netbanking'
                  ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] font-bold'
                  : 'border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A] font-semibold'
              }`}
            >
              <Building2 className="w-4 h-4 mx-auto mb-1 text-[#E9A23B]" />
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

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-xs">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#64748B]" />
                  <span className="text-[#17243A] dark:text-[#F8F6F1] font-semibold">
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
              <label className="text-xs font-semibold text-[#17243A] dark:text-[#F8F6F1]">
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
                        ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#E9A23B]'
                        : 'border-[#E6E8EB] dark:border-[#1E2B40] text-[#64748B] dark:text-[#82978A]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Footer CTA */}
          {!onlinePaymentsEnabled && (
            <div className="p-3 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 text-xs text-[#9A5E08] dark:text-[#E9A23B] font-medium">
              Online payments are not active yet. Please complete payment directly with your provider at the time of service.
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#C94C4C]/10 border border-[#C94C4C]/30 text-[#C94C4C] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full min-h-[48px] touch-manipulation"
              disabled={processing || !onlinePaymentsEnabled}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {!onlinePaymentsEnabled
                ? 'Online Payment Not Enabled Yet'
                : processing
                ? 'Verifying with Razorpay...'
                : `Pay ₹${amount} Securely`}
            </Button>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#64748B] dark:text-[#82978A] mt-2.5">
              <Lock className="w-3 h-3 text-[#25845A]" />
              <span>Secure checkout powered by Razorpay</span>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
