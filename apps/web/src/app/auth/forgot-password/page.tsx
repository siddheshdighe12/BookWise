'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Mail, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ThemeToggle } from '@/components/theme-toggle';

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('');
  const [isSubmitted, setIsSubmitted] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsSubmitted(true);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-12 bg-[#F8F6F1] dark:bg-[#0E1624]">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-md w-full mx-auto my-auto p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#141F30] border border-[#E6E8EB] dark:border-[#1E2B40] shadow-elevation-2"
      >
        {!isSubmitted ? (
          <div>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#17243A] dark:text-[#82978A] dark:hover:text-[#F8F6F1] mb-6 transition-colors min-h-[44px] touch-manipulation"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>

            <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#17243A] dark:text-[#F8F6F1]">
              Reset your password
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#64748B] dark:text-[#82978A]">
              Enter the email associated with your BookWise account, and we will guide you on resetting your password.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.in"
                leftIcon={<Mail className="w-4 h-4" />}
              />

              <Button
                type="submit"
                variant="amber"
                size="lg"
                className="w-full min-h-[48px] touch-manipulation font-bold"
                isLoading={isLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Send Reset Link
              </Button>
            </form>
          </div>
        ) : (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-[#25845A]/15 text-[#25845A] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h2 className="font-heading text-xl font-bold text-[#17243A] dark:text-[#F8F6F1]">
              Password Reset Support
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#64748B] dark:text-[#82978A]">
              Automated password-reset email delivery is not enabled yet. To recover access for{' '}
              <span className="font-semibold text-[#17243A] dark:text-[#F8F6F1]">{email}</span>, please contact BookWise Support at{' '}
              <a href="mailto:support@bookwise.in" className="text-[#9A5E08] dark:text-[#E9A23B] font-semibold hover:underline">
                support@bookwise.in
              </a>
              .
            </p>

            <Link href="/auth/login" className="block mt-6">
              <Button variant="primary" size="md" className="w-full min-h-[48px] touch-manipulation font-bold">
                Return to Sign In
              </Button>
            </Link>
          </div>
        )}
      </motion.div>

      <div className="text-center text-xs text-[#64748B] dark:text-[#82978A]">
        &copy; {new Date().getFullYear()} BookWise Technologies. All rights reserved.
      </div>
    </div>
  );
}
