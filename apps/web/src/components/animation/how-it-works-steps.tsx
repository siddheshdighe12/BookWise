'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ShieldCheck, Clock, CreditCard, CheckCircle2, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Step {
  number: string;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  icon: any;
  highlight: string;
}

const STEPS: Step[] = [
  {
    number: '01',
    title: 'Find Verified Pros in Your Neighbourhood',
    subtitle: 'Verified Mumbai Experts',
    desc: 'Browse certified electricians, plumbers, tutors, tailors, and tiffin providers across Bandra, Andheri, Powai, Juhu, and all 18 Mumbai localities. Real ratings calculated via Bayesian spam-proof scoring.',
    badge: '100% Background-Checked',
    icon: ShieldCheck,
    highlight: '60+ Verified Pros across 18 Localities',
  },
  {
    number: '02',
    title: 'Pick Your Guaranteed Time Slot',
    subtitle: 'Zero Double-Booking Guarantee',
    desc: 'Select a 60-minute appointment window. Your time slot is reserved immediately for 10 minutes in PostgreSQL with zero double-booking risk.',
    badge: 'Guaranteed Slot Reservation',
    icon: Clock,
    highlight: 'PostgreSQL GiST Conflict-Free Lock',
  },
  {
    number: '03',
    title: 'Pay Securely & Track Live',
    subtitle: 'Transparent Pricing + In-App Chat',
    desc: 'Check out seamlessly with UPI escrow. Receive an official 18% GST tax invoice and message your pro with live typing indicators and read receipts.',
    badge: '18% GST Invoice & Escrow',
    icon: CreditCard,
    highlight: '30-Day Post-Service Guarantee',
  },
];

export function HowItWorksSteps() {
  const [activeStep, setActiveStep] = React.useState(0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <Badge variant="brand" size="sm" className="mb-2">
          Effortless 3-Step Experience
        </Badge>
        <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-slate-900 dark:text-white">
          How Bookwise works for you
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Zero double-booking anxiety. Transparent GST billing. Doorstep craftsmanship.
        </p>
      </div>

      {/* SVG Connecting Progress Line (Desktop) */}
      <div className="relative mb-8 hidden lg:block">
        <svg
          className="w-full h-8 text-slate-200 dark:text-slate-800"
          fill="none"
          viewBox="0 0 1000 32"
          preserveAspectRatio="none"
        >
          {/* Background Track */}
          <line
            x1="160"
            y1="16"
            x2="840"
            y2="16"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="6 6"
          />
          {/* Active Animated SVG Fill Line */}
          <motion.line
            x1="160"
            y1="16"
            x2={activeStep === 0 ? '160' : activeStep === 1 ? '500' : '840'}
            y2="16"
            stroke="url(#lineGradient)"
            strokeWidth="4"
            initial={false}
            animate={{
              x2: activeStep === 0 ? 160 : activeStep === 1 ? 500 : 840,
            }}
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          />
          <defs>
            <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* 3 Step Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {STEPS.map((st, i) => {
          const Icon = st.icon;
          const isCurrent = activeStep === i;
          return (
            <motion.div
              key={st.number}
              onClick={() => setActiveStep(i)}
              whileHover={{ y: -4 }}
              className={`p-6 sm:p-7 rounded-3xl border transition-all cursor-pointer relative overflow-hidden ${
                isCurrent
                  ? 'bg-brand-50/60 dark:bg-brand-950/40 border-brand-500 ring-2 ring-brand-500/20 shadow-elevation-2'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* Active Step Glow Pill */}
              {isCurrent && (
                <div className="absolute top-0 right-0 w-32 h-32 bg-brand-500/10 rounded-full blur-2xl pointer-events-none -mr-8 -mt-8" />
              )}

              <div className="flex items-center justify-between mb-4">
                <span className="text-3xl font-extrabold text-brand-600 dark:text-brand-400 font-heading">
                  {st.number}
                </span>
                <Badge variant={isCurrent ? 'brand' : 'default'} size="sm">
                  {st.badge}
                </Badge>
              </div>

              <div className="flex items-center gap-2 mb-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isCurrent ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-heading font-bold text-slate-900 dark:text-white text-base">
                  {st.title}
                </h3>
              </div>

              <div className="text-[11px] font-bold text-accent-500 mb-2">{st.subtitle}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {st.desc}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  {st.highlight}
                </span>
                <span className={`font-bold flex items-center gap-0.5 ${isCurrent ? 'text-brand-600' : 'text-slate-400'}`}>
                  Step {i + 1} of 3
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-10 text-center">
        <Link href="/providers">
          <Button variant="primary" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
            Start Booking Now
          </Button>
        </Link>
      </div>
    </div>
  );
}

