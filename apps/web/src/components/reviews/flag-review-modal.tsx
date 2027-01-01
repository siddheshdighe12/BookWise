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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1624]/70 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-md bg-white dark:bg-[#141F30] rounded-3xl shadow-elevation-2 border border-[#E6E8EB] dark:border-[#1E2B40] overflow-hidden"
      >
        <div className="p-5 border-b border-[#E6E8EB] dark:border-[#1E2B40] flex items-center justify-between bg-[#F8F6F1]/70 dark:bg-[#0E1624]/70">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#C94C4C]/10 text-[#C94C4C]">
              <Flag className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-bold text-base text-[#17243A] dark:text-[#F8F6F1]">
              Report Review
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#C94C4C]/10 text-[#C94C4C] text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] mb-2">
              Why are you reporting this review?
            </label>
            <div className="space-y-2">
              {FLAG_REASONS.map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                    reason === r.id
                      ? 'border-[#17243A] dark:border-[#E9A23B] bg-[#F8F6F1] dark:bg-[#0E1624]'
                      : 'border-[#E6E8EB] dark:border-[#1E2B40] hover:bg-[#F8F6F1]/60 dark:hover:bg-[#0E1624]/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="flagReason"
                    value={r.id}
                    checked={reason === r.id}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-0.5 text-[#17243A] focus:ring-[#E9A23B] accent-[#17243A]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] block">
                      {r.label}
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-[#82978A] block mt-0.5">
                      {r.desc}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#17243A] dark:text-[#F8F6F1] mb-1.5">
              Additional Details (Optional)
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide any context that will assist the moderation team..."
              maxLength={500}
              className="w-full bg-[#F8F6F1] dark:bg-[#0E1624] text-[#17243A] dark:text-[#F8F6F1] text-xs p-3 rounded-xl border border-[#E6E8EB] dark:border-[#1E2B40] focus:border-[#17243A] dark:focus:border-[#E9A23B] focus:outline-none placeholder:text-[#94A3B8]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E8EB] dark:border-[#1E2B40]">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              type="submit"
              disabled={submitting}
              className="font-bold"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

