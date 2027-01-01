'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, X, ShieldCheck, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { ApiClient } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface WriteReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  providerName: string;
  serviceTitle: string;
  onReviewSubmitted: (review: any) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor experience',
  2: 'Fair / Below average',
  3: 'Good / Satisfactory',
  4: 'Very Good / Impressed',
  5: 'Excellent / Highly recommended!',
};

export function WriteReviewModal({
  isOpen,
  onClose,
  bookingId,
  providerName,
  serviceTitle,
  onReviewSubmitted,
}: WriteReviewModalProps) {
  const [rating, setRating] = React.useState<number>(5);
  const [hoverRating, setHoverRating] = React.useState<number>(0);
  const [comment, setComment] = React.useState<string>('');
  const [photosInput, setPhotosInput] = React.useState<string>('');
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setError('Please write at least 5 characters sharing your experience.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const photos = photosInput
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.startsWith('http://') || p.startsWith('https://'));

    try {
      const res = await ApiClient.post('/reviews', {
        bookingId,
        rating,
        comment: comment.trim(),
        photos,
      });

      if (res.success && res.data) {
        onReviewSubmitted(res.data);
        onClose();
      } else {
        setError(res.error?.message || 'Failed to submit review.');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong while submitting.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeRating = hoverRating || rating;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1624]/70 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-lg bg-white dark:bg-[#141F30] rounded-2xl sm:rounded-3xl shadow-elevation-2 border border-[#E6E8EB] dark:border-[#1E2B40] overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between bg-[#F8F6F1]/70 dark:bg-[#0E1624]/70">
          <div>
            <h3 className="font-heading font-bold text-base text-[#17243A] dark:text-[#F8F6F1]">
              Write a Verified Review
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#82978A] mt-0.5 truncate max-w-sm">
              {serviceTitle} &bull; {providerName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] hover:bg-[#17243A]/5 dark:hover:bg-white/10 transition-colors touch-manipulation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#C94C4C]/10 text-[#C94C4C] text-xs font-semibold flex items-center gap-2 border border-[#C94C4C]/30">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Star Rating Selector */}
          <div className="text-center py-2">
            <label className="block text-xs font-bold text-[#64748B] dark:text-[#82978A] uppercase tracking-wider mb-2">
              Select Your Rating
            </label>
            <div className="flex items-center justify-center gap-1 sm:gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center p-1 focus:outline-none transition-transform hover:scale-110 touch-manipulation"
                >
                  <Star
                    className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                      star <= activeRating
                        ? 'text-[#E9A23B] fill-[#E9A23B]'
                        : 'text-[#CBD5E1] dark:text-[#334155]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="text-xs font-bold text-[#9A5E08] dark:text-[#E9A23B] mt-2 h-4">
              {RATING_LABELS[activeRating]}
            </div>
          </div>

          {/* Comment Area */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1]">
                Detailed Feedback
              </label>
              <span className="text-[11px] text-[#64748B] dark:text-[#82978A] tabular-nums">{comment.length}/1000</span>
            </div>
            <textarea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the punctuality, quality of work, and service behavior? (min 5 characters)"
              maxLength={1000}
              className="w-full bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-base sm:text-sm p-3.5 rounded-2xl border border-[#E6E8EB] dark:border-[#1E2B40] focus:border-[#17243A] dark:focus:border-[#E9A23B] focus:outline-none transition-all placeholder:text-[#94A3B8] leading-relaxed touch-manipulation"
            />
          </div>

          {/* Photo URLs */}
          <div>
            <label className="block text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Service Photos (Optional URLs, comma separated)</span>
            </label>
            <input
              type="text"
              value={photosInput}
              onChange={(e) => setPhotosInput(e.target.value)}
              placeholder="https://example.com/repair-work.jpg"
              className="w-full bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-base sm:text-xs p-3 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] focus:border-[#17243A] dark:focus:border-[#E9A23B] focus:outline-none transition-all placeholder:text-[#94A3B8] min-h-[44px] touch-manipulation"
            />
          </div>

          {/* Anti-Fraud Notice */}
          <div className="p-3 rounded-2xl bg-[#F8F6F1] dark:bg-[#0E1624] border border-[#E6E8EB] dark:border-[#1E2B40] text-[11px] text-[#64748B] dark:text-[#82978A] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#25845A] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#17243A] dark:text-[#F8F6F1]">Verified Visit:</strong> Reviews are permanently attached to this completed booking.
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
            <Button
              variant="ghost"
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              variant="amber"
              type="submit"
              disabled={submitting || comment.trim().length < 5}
              className="font-bold w-full sm:w-auto min-h-[44px] touch-manipulation"
            >
              {submitting ? 'Submitting Review...' : 'Publish Verified Review'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

