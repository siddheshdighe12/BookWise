'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Clock, FileCheck2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CITY_CONFIG } from '@bookwise/shared';

interface Step {
  number: string;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight: string;
}

const STEPS: Step[] = [
  {
    number: '01',
    title: 'Choose a Verified Local Specialist',
    subtitle: `${CITY_CONFIG.name} Neighbourhood Coverage`,
    desc: `Search by service or area across ${CITY_CONFIG.areas.length} ${CITY_CONFIG.name} localities. Compare upfront rates and genuine reviews before booking.`,
    badge: 'Admin-Reviewed',
    icon: ShieldCheck,
    highlight: 'Verified local listings',
  },
  {
    number: '02',
    title: 'Reserve an Exact Time Slot',
    subtitle: 'No Double Bookings',
    desc: 'Pick a date and open IST time window directly from the provider schedule. Selected slots are held exclusively for 10 minutes during checkout.',
    badge: 'Exclusive Hold',
    icon: Clock,
    highlight: '10-minute checkout lock',
  },
  {
    number: '03',
    title: 'Confirm & Track Your Visit',
    subtitle: 'Direct In-App Coordination',
    desc: 'Receive an instant booking confirmation, view your itemized receipt, and message your specialist directly inside BookWise.',
    badge: 'In-App Chat',
    icon: FileCheck2,
    highlight: 'Transparent INR pricing',
  },
];

export function HowItWorksSteps() {
  const [activeStep, setActiveStep] = React.useState(0);

  return (
    <div id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
        <div className="max-w-2xl">
          <Badge variant="sage" size="sm" className="mb-3">
            Simple 3-Step Process
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-heading font-extrabold tracking-tight text-[#17243A] dark:text-white">
            How BookWise works for your household
          </h2>
          <p className="text-sm sm:text-base text-[#566173] dark:text-[#A9B4C6] mt-2 leading-relaxed">
            Built for dependable home visits without phone tag, double bookings, or surprise fees.
          </p>
        </div>

        <Link href="/providers" className="shrink-0">
          <Button variant="amber" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
            Browse Services
          </Button>
        </Link>
      </div>

      {/* 3 Step Architectural Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {STEPS.map((st, i) => {
          const Icon = st.icon;
          const isCurrent = activeStep === i;
          return (
            <motion.div
              key={st.number}
              onClick={() => setActiveStep(i)}
              whileHover={{ y: -2 }}
              className={`p-6 sm:p-8 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                isCurrent
                  ? 'bg-[#F8F6F1] dark:bg-[#17243A] border-[#17243A] dark:border-[#E9A23B] shadow-elevation-2'
                  : 'bg-white dark:bg-[#141F30] border-[#E6E8EB] dark:border-[#233B5D] hover:border-[#233B5D]/40'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="text-2xl font-extrabold text-[#17243A] dark:text-[#E9A23B] font-heading tracking-tight">
                    {st.number}
                  </span>
                  <Badge variant={isCurrent ? 'navy' : 'default'} size="sm">
                    {st.badge}
                  </Badge>
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isCurrent
                        ? 'bg-[#E9A23B] text-[#17243A]'
                        : 'bg-[#F8F6F1] dark:bg-[#233B5D] text-[#17243A] dark:text-white border border-[#E6E8EB] dark:border-white/10'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-heading font-bold text-[#17243A] dark:text-white text-lg">
                    {st.title}
                  </h3>
                </div>

                <div className="text-xs font-semibold text-[#8A5A10] dark:text-[#E9A23B] mb-2">
                  {st.subtitle}
                </div>
                <p className="text-sm text-[#566173] dark:text-[#A9B4C6] leading-relaxed">
                  {st.desc}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E6E8EB] dark:border-[#233B5D] flex items-center justify-between text-xs">
                <span className="font-medium text-[#566173] dark:text-[#A9B4C6]">
                  {st.highlight}
                </span>
                <span className="font-bold text-[#17243A] dark:text-[#F8F6F1]">
                  Step {i + 1} of 3
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

