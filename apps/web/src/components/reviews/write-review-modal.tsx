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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div>
            <h3 className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
              Write a Verified Review
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-sm">
              {serviceTitle} &bull; {providerName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors touch-manipulation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2 border border-rose-200 dark:border-rose-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Star Rating Selector */}
          <div className="text-center py-2">
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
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
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200 dark:text-slate-700'
                    }`}
                  />
                </button>
              ))}
            </div>
            <div className="text-xs font-bold text-brand-600 dark:text-brand-400 mt-2 h-4">
              {RATING_LABELS[activeRating]}
            </div>
          </div>

          {/* Comment Area */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Detailed Feedback
              </label>
              <span className="text-[11px] text-slate-400">{comment.length}/1000</span>
            </div>
            <textarea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the punctuality, quality of work, and service behavior? (min 5 characters)"
              maxLength={1000}
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-base sm:text-sm p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 focus:border-brand-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all placeholder:text-slate-400 leading-relaxed touch-manipulation"
            />
          </div>

          {/* Photo URLs */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Service Photos (Optional URLs, comma separated)</span>
            </label>
            <input
              type="text"
              value={photosInput}
              onChange={(e) => setPhotosInput(e.target.value)}
              placeholder="https://example.com/repair-work.jpg"
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-base sm:text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-brand-500 focus:outline-none transition-all placeholder:text-slate-400 min-h-[44px] touch-manipulation"
            />
          </div>

          {/* Anti-Fraud Notice */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <strong>Verified Purchase:</strong> Reviews are permanently attached to this booking. Self-reviews and toxic language are automatically filtered.
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="ghost"
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting || comment.trim().length < 5}
              className="bg-brand-600 hover:bg-brand-700 font-bold w-full sm:w-auto min-h-[44px] touch-manipulation"
            >
              {submitting ? 'Submitting Review...' : 'Publish Verified Review'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

