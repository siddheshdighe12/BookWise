'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Flag, X, AlertTriangle } from 'lucide-react';
import { ApiClient } from '@/lib/api';
import { Button } from '@/components/ui/button';

interface FlagReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviewId: string;
  onFlagSubmitted?: () => void;
}

const FLAG_REASONS = [
  { id: 'spam', label: 'Spam or Advertising', desc: 'Promotional links, phone numbers, or commercial spam' },
  { id: 'offensive', label: 'Offensive or Abusive', desc: 'Profanity, harassment, hate speech, or derogatory slurs' },
  { id: 'inappropriate', label: 'Inappropriate or Off-Topic', desc: 'Irrelevant to the actual service visit performed' },
  { id: 'fraudulent', label: 'Fraudulent / Fake Review', desc: 'Fabricated customer experience or dishonest claims' },
  { id: 'conflict_of_interest', label: 'Conflict of Interest', desc: 'Provider self-review or competitor smear attempt' },
];

export function FlagReviewModal({
  isOpen,
  onClose,
  reviewId,
  onFlagSubmitted,
}: FlagReviewModalProps) {
  const [reason, setReason] = React.useState<string>('spam');
  const [details, setDetails] = React.useState<string>('');
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await ApiClient.post(`/reviews/${reviewId}/flag`, {
        reason,
        details: details.trim() || undefined,
      });

      if (res.success) {
        if (onFlagSubmitted) onFlagSubmitted();
        onClose();
      } else {
        setError(res.error?.message || 'Failed to report review.');
      }
    } catch (err: any) {
      setError(err.message || 'Error submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600">
              <Flag className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
              Report Review
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Why are you reporting this review?
            </label>
            <div className="space-y-2">
              {FLAG_REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                    reason === r.id
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="flagReason"
                    value={r.id}
                    checked={reason === r.id}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-0.5 text-brand-600 focus:ring-brand-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {r.label}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {r.desc}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Additional Details (Optional)
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide any context that will assist the moderation team..."
              maxLength={500}
              className="w-full bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-brand-500 focus:outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={submitting}
              className="bg-rose-600 hover:bg-rose-700 font-bold text-white shadow-sm"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

