'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Printer,
  ChevronLeft,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { ApiClient } from '@/lib/api';
import { formatIstDate, formatIstTimeRange } from '@/lib/dateTime';
import { CITY_CONFIG } from '@bookwise/shared';

interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  bookingNumber: string;
  bookingStatus?: string;
  serviceTitle: string;
  serviceDuration: number;
  appointmentDate: string;
  appointmentEndDate?: string;
  customer: {
    name: string;
    email?: string;
    phone?: string | null;
    serviceAddress: string;
  };
  provider: {
    businessName: string;
    address: string;
  };
  breakdown: {
    serviceFee?: number;
    totalAmount: number;
    collectedAmount?: number;
  };
  payment: {
    status: string;
    isPaid?: boolean;
    method?: string | null;
    transactionId?: string | null;
    orderId?: string | null;
    paidAt?: string | null;
  };
}

function formatInr(amount: number): string {
  return `₹${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function BookingInvoicePage() {
  const params = useParams();
  const bookingId = (params?.id as string) || '';

  const [invoice, setInvoice] = React.useState<InvoiceData | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<{
    message: string;
    isDatabaseUnavailable?: boolean;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState<number>(0);

  React.useEffect(() => {
    let isMounted = true;
    async function loadInvoice() {
      if (!bookingId) {
        setErrorState({ message: 'Invalid booking reference.' });
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorState(null);
      try {
        const res = await ApiClient.get<InvoiceData>(`/payments/${bookingId}/invoice`);
        if (!isMounted) return;
        if (res.success && res.data) {
          setInvoice(res.data);
        } else {
          setInvoice(null);
          const isDbUnavailable = res.error?.code === 'DATABASE_UNAVAILABLE';
          setErrorState({
            isDatabaseUnavailable: isDbUnavailable,
            message: isDbUnavailable
              ? 'Booking receipts are temporarily unavailable. Please try again in a few moments.'
              : res.error?.message || 'Unable to load booking receipt.',
          });
        }
      } catch {
        if (isMounted) {
          setInvoice(null);
          setErrorState({
            isDatabaseUnavailable: true,
            message: 'Unable to reach receipt service. Please check your connection.',
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadInvoice();
    return () => {
      isMounted = false;
    };
  }, [bookingId, reloadNonce]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-4 border-[#17243A] dark:border-[#E9A23B] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-[#64748B] dark:text-[#82978A]">Loading Booking Receipt...</p>
        </div>
      </div>
    );
  }

  if (errorState || !invoice) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] rounded-3xl p-8 text-center shadow-elevation-1">
          <AlertCircle className="w-9 h-9 text-[#E9A23B] mx-auto mb-3" />
          <h1 className="font-heading font-bold text-lg text-[#17243A] dark:text-[#F8F6F1] mb-1">
            {errorState?.isDatabaseUnavailable
              ? 'Receipt Temporarily Unavailable'
              : 'Receipt Not Available'}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#82978A] mb-5">
            {errorState?.message || 'Unable to load booking receipt.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link href="/bookings">
              <Button variant="outline" size="sm">Back to My Bookings</Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isPaid = invoice.payment?.isPaid === true || invoice.payment?.status === 'completed';
  const collectedAmount =
    invoice.breakdown?.collectedAmount !== undefined
      ? invoice.breakdown.collectedAmount
      : isPaid
      ? invoice.breakdown.totalAmount
      : 0;

  return (
    <div className="min-h-screen bg-[#F8F6F1] dark:bg-[#0E1624] py-8 px-4 sm:px-6">
      {/* Top Action Bar (hidden when printing) */}
      <div className="max-w-3xl mx-auto mb-6 flex items-center justify-between print:hidden">
        <Link
          href="/bookings"
          className="touch-target-min min-h-[44px] flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#82978A] hover:text-[#17243A] dark:hover:text-[#F8F6F1]"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Bookings</span>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="min-h-[44px] sm:min-h-0 touch-manipulation"
          >
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Printable Receipt / Invoice Sheet */}
      <div className="max-w-3xl mx-auto bg-white text-[#17243A] border border-[#E6E8EB] rounded-2xl sm:rounded-3xl p-5 sm:p-8 md:p-12 shadow-elevation-2 print:shadow-none print:border-none print:p-0 print:m-0 print:w-full">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-6 border-b border-[#E6E8EB] gap-4">
          <div>
            <Logo size="md" />
            <p className="text-[11px] text-[#64748B] mt-1">
              BookWise Local Services Platform &bull; {CITY_CONFIG.name}, {CITY_CONFIG.state}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <h1 className="font-heading font-bold text-lg sm:text-xl uppercase tracking-wider text-[#17243A]">
              {isPaid ? 'PAYMENT RECEIPT' : 'BOOKING RECEIPT'}
            </h1>
            <div className="text-xs font-mono font-bold text-[#9A5E08] mt-0.5">
              {invoice.invoiceNumber}
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5">
              Issued: {formatIstDate(invoice.invoiceDate)}
            </div>
          </div>
        </div>

        {/* Provider & Customer Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[#E6E8EB] text-xs">
          <div>
            <span className="font-bold uppercase tracking-wider text-[#64748B] text-[10px] block mb-1">
              Service Provider
            </span>
            <div className="font-bold text-[#17243A] text-sm">
              {invoice.provider.businessName}
            </div>
            <p className="text-[#475569] mt-0.5 leading-relaxed">
              {invoice.provider.address}
            </p>
          </div>

          <div>
            <span className="font-bold uppercase tracking-wider text-[#64748B] text-[10px] block mb-1">
              Customer Details
            </span>
            <div className="font-bold text-[#17243A] text-sm">
              {invoice.customer.name}
            </div>
            <p className="text-[#475569] mt-0.5 leading-relaxed">
              {invoice.customer.serviceAddress}
            </p>
            {invoice.customer.phone && (
              <div className="mt-1 text-[#475569]">
                Phone: {invoice.customer.phone}
              </div>
            )}
            {invoice.customer.email && (
              <div className="text-[#475569]">
                Email: {invoice.customer.email}
              </div>
            )}
          </div>
        </div>

        {/* Appointment & Service Details */}
        <div className="py-6 border-b border-[#E6E8EB]">
          <div className="overflow-x-auto -mx-1 sm:mx-0">
            <table className="w-full text-xs min-w-[420px]">
              <thead>
                <tr className="border-b border-[#E6E8EB] text-[10px] uppercase tracking-wider text-[#64748B] text-left">
                  <th className="pb-2">Service Description</th>
                  <th className="pb-2">Appointment (IST)</th>
                  <th className="pb-2 text-right">Booking Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EB] font-medium">
                <tr>
                  <td className="py-3 pr-4">
                    <div className="font-bold text-[#17243A]">{invoice.serviceTitle}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {invoice.serviceDuration}-minute doorstep service &bull; Booking Ref:{' '}
                      <span className="font-mono font-semibold text-[#17243A]">{invoice.bookingNumber}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-[#475569]">
                    <div>{formatIstDate(invoice.appointmentDate)}</div>
                    {invoice.appointmentEndDate && (
                      <div className="text-[11px] text-[#64748B] tabular-nums">
                        {formatIstTimeRange(invoice.appointmentDate, invoice.appointmentEndDate)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-right font-bold text-[#17243A] tabular-nums">
                    {formatInr(invoice.breakdown.totalAmount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment & Summary */}
        <div className="py-6 border-b border-[#E6E8EB] flex flex-col sm:flex-row justify-between gap-6 text-xs">
          <div className="space-y-1.5 max-w-sm">
            <span className="font-bold text-[#17243A] text-[11px] block">
              Payment Reconciliation Status
            </span>
            <div className="flex items-center gap-2">
              {isPaid ? (
                <span className="px-2.5 py-0.5 rounded-md bg-[#25845A]/15 text-[#25845A] font-bold text-[10px]">
                  PAID ONLINE
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-[#E9A23B]/15 text-[#9A5E08] font-bold text-[10px]">
                  PAYMENT PENDING / PAY ON SERVICE
                </span>
              )}
              {invoice.payment?.method && (
                <span className="text-[#475569]">{invoice.payment.method}</span>
              )}
            </div>
            {invoice.payment?.transactionId && (
              <div className="font-mono text-[11px] text-[#64748B]">
                Payment Ref: {invoice.payment.transactionId}
              </div>
            )}
            {invoice.payment?.orderId && (
              <div className="font-mono text-[11px] text-[#64748B]">
                Order Ref: {invoice.payment.orderId}
              </div>
            )}
            {!isPaid && (
              <p className="text-[11px] text-[#64748B]">
                No online payment has been collected yet for this booking.
              </p>
            )}
          </div>

          <div className="space-y-2 w-full sm:w-72 text-right tabular-nums">
            <div className="flex justify-between text-[#475569]">
              <span>Booking Total:</span>
              <span>{formatInr(invoice.breakdown.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[#475569]">
              <span>Payment Collected Online:</span>
              <span>{formatInr(collectedAmount)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-[#17243A] pt-2 border-t border-[#E6E8EB]">
              <span>Balance Due:</span>
              <span className="text-[#9A5E08]">
                {formatInr(Math.max(0, invoice.breakdown.totalAmount - collectedAmount))}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-6 text-[10px] text-[#64748B] leading-relaxed flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            Computer-generated booking receipt from BookWise. All amounts are in INR (₹) and appointment times are in IST (Asia/Kolkata).
          </p>
          <div className="flex items-center gap-1 font-bold text-[#17243A] shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#25845A]" />
            <span>BookWise Verified</span>
          </div>
        </div>
      </div>
    </div>
  );
}
